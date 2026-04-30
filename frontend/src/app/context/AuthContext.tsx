/**
 * AuthContext - Authentication State Management
 *
 * Supports two modes:
 * 1. Supabase mode - Full auth via Supabase
 * 2. Demo mode - Fallback with mock users when Supabase not configured
 */

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { supabase, isDemoMode, handleSupabaseError } from '../config/supabase';
import { auth as firebaseAuth, isDemoMode as isFirebaseDemoMode } from '../config/firebase';
import api, { removeToken, setToken } from '../config/api';
import type { User as SupabaseUser } from '@supabase/supabase-js';

const AUTH_TIMEOUT_MS = 15000;
const DEMO_USER_SESSION_KEY = 'aura_user';
const DEMO_USERS_KEY = 'aura_demo_users';

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: 'buyer' | 'seller' | 'admin';
  verificationStatus: 'verified' | 'pending' | 'unverified';
  trustScore: number;
  mfaEnabled: boolean;
  createdAt: Date;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isDemoMode: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  role: 'buyer' | 'seller';
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Convert Supabase user + profile to our User type
async function supabaseUserToUser(supabaseUser: SupabaseUser): Promise<User> {
  if (!supabase) {
    throw new Error('Supabase not configured');
  }

  // Fetch profile data
  let { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', supabaseUser.id)
    .single();

  // Auto-create missing profile rows for existing auth users.
  if (!profile) {
    const fallbackName =
      (supabaseUser.user_metadata?.name as string | undefined) ||
      (supabaseUser.email ? supabaseUser.email.split('@')[0] : 'User');
    const fallbackRole =
      (supabaseUser.user_metadata?.role as 'buyer' | 'seller' | 'admin' | undefined) ||
      'buyer';

    console.warn('[Auth] Profile missing for user:', supabaseUser.id, '— attempting to create...');

    // Try the SECURITY DEFINER RPC first (bypasses RLS)
    const { error: rpcError } = await supabase.rpc('ensure_profile_exists');

    if (!rpcError) {
      // Re-fetch the created profile
      const result = await supabase
        .from('profiles')
        .select('*')
        .eq('id', supabaseUser.id)
        .single();
      profile = result.data;
    } else {
      console.warn('[Auth] ensure_profile_exists RPC failed:', rpcError.message);

      // Fallback: try direct upsert
      const { error: insertError } = await supabase
        .from('profiles')
        .upsert(
          {
            id: supabaseUser.id,
            email: supabaseUser.email || '',
            name: fallbackName,
            role: fallbackRole,
          },
          { onConflict: 'id' }
        );

      if (!insertError) {
        const result = await supabase
          .from('profiles')
          .select('*')
          .eq('id', supabaseUser.id)
          .single();
        profile = result.data;
      } else {
        console.warn('[Auth] Direct upsert also failed:', insertError.message);
      }
    }

    // If profile STILL doesn't exist, build User from auth metadata instead of crashing
    if (!profile) {
      console.warn('[Auth] Using auth metadata as fallback for user:', supabaseUser.id);
      return {
        id: supabaseUser.id,
        email: supabaseUser.email || '',
        name: fallbackName,
        role: fallbackRole,
        verificationStatus: 'pending',
        trustScore: 50,
        mfaEnabled: false,
        createdAt: new Date(supabaseUser.created_at),
      };
    }
  }

  return {
    id: supabaseUser.id,
    email: supabaseUser.email || '',
    name: profile?.name || supabaseUser.user_metadata?.name || 'User',
    avatar: profile?.avatar,
    role: profile?.role || 'buyer',
    verificationStatus: profile?.verification_status || 'pending',
    trustScore: profile?.trust_score || 50,
    mfaEnabled: profile?.mfa_enabled || false,
    createdAt: new Date(profile?.created_at || supabaseUser.created_at),
  };
}

type DemoStoredUserRecord = { user: User; password: string };

function createDefaultDemoUsers(): DemoStoredUserRecord[] {
  return [
    {
      user: {
        id: 'admin-1',
        email: 'admin@aura.com',
        name: 'Admin User',
        role: 'admin',
        verificationStatus: 'verified',
        trustScore: 100,
        mfaEnabled: true,
        createdAt: new Date('2024-01-01'),
      },
      password: 'admin123',
    },
    {
      user: {
        id: 'user-1',
        email: 'demo@aura.com',
        name: 'Alex Rivera',
        role: 'buyer',
        verificationStatus: 'verified',
        trustScore: 85,
        mfaEnabled: false,
        createdAt: new Date('2024-06-15'),
      },
      password: 'demo123',
    },
    {
      user: {
        id: 'seller-1',
        email: 'seller@aura.com',
        name: 'TimeCollector Pro',
        role: 'seller',
        verificationStatus: 'verified',
        trustScore: 95,
        mfaEnabled: false,
        createdAt: new Date('2024-03-01'),
      },
      password: 'seller123',
    },
  ];
}

function serializeDemoUsers(records: DemoStoredUserRecord[]): string {
  return JSON.stringify(
    records.map((record) => ({
      ...record,
      user: {
        ...record.user,
        createdAt: record.user.createdAt.toISOString(),
      },
    }))
  );
}

function parseDemoUsers(raw: string | null): DemoStoredUserRecord[] | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Array<DemoStoredUserRecord & { user: User & { createdAt: string } }>;
    return parsed.map((record) => ({
      ...record,
      user: {
        ...record.user,
        createdAt: new Date(record.user.createdAt),
      },
    }));
  } catch {
    return null;
  }
}

function loadDemoUsers(): Map<string, DemoStoredUserRecord> {
  const storedUsers = parseDemoUsers(localStorage.getItem(DEMO_USERS_KEY));
  const records = storedUsers && storedUsers.length > 0 ? storedUsers : createDefaultDemoUsers();

  if (!storedUsers || storedUsers.length === 0) {
    localStorage.setItem(DEMO_USERS_KEY, serializeDemoUsers(records));
  }

  return new Map(records.map((record) => [record.user.email.toLowerCase(), record]));
}

function saveDemoUsers(users: Map<string, DemoStoredUserRecord>): void {
  localStorage.setItem(DEMO_USERS_KEY, serializeDemoUsers(Array.from(users.values())));
}

function backendUserToUser(raw: any): User {
  return {
    id: raw.id || raw._id,
    email: raw.email || '',
    name: raw.name || 'User',
    avatar: raw.avatar,
    role: raw.role || 'buyer',
    verificationStatus: raw.verificationStatus || 'pending',
    trustScore: raw.trustScore ?? 50,
    mfaEnabled: Boolean(raw.mfaEnabled),
    createdAt: new Date(raw.createdAt || Date.now()),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state
  useEffect(() => {
    if (isDemoMode) {
      loadDemoUsers();
      // Demo mode: restore from localStorage
      const savedUser = localStorage.getItem(DEMO_USER_SESSION_KEY);
      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          parsed.createdAt = new Date(parsed.createdAt);
          setUser(parsed);
        } catch {
          localStorage.removeItem(DEMO_USER_SESSION_KEY);
        }
      }
      setIsLoading(false);
      return;
    }

    // Supabase mode: listen for auth changes
    const client = supabase;

    if (!client) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    let subscription: any;

    const initAuth = async () => {
      try {
        // Get initial session
        const { data: { session } } = await withTimeout(
          client.auth.getSession(),
          AUTH_TIMEOUT_MS,
          'Session initialization timed out.'
        );
        if (mounted && session?.user) {
          const userData = await withTimeout(
            supabaseUserToUser(session.user),
            AUTH_TIMEOUT_MS,
            'Initial profile load timed out.'
          );
          setUser(userData);
        }
      } catch (error) {
        console.error('Session error:', error);
      }

      if (mounted) {
        setIsLoading(false);
      }
    };

    // Listen for auth changes
    const { data } = client.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      try {
        if (event === 'SIGNED_IN' && session?.user) {
          const userData = await withTimeout(
            supabaseUserToUser(session.user),
            AUTH_TIMEOUT_MS,
            'Profile load timed out after sign in.'
          );
          setUser(userData);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      } catch (error) {
        console.error('Auth state change error:', error);
      } finally {
        // Ensure auth transitions never leave UI in loading state.
        setIsLoading(false);
      }
    });

    subscription = data.subscription;

    initAuth();

    return () => {
      mounted = false;
      if (subscription) {
        subscription.unsubscribe().catch(() => {});
      }
    };
  }, []);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);

    // Demo mode
    if (isDemoMode) {
      await new Promise(resolve => setTimeout(resolve, 800));

      const demoUsers = loadDemoUsers();
      const userData = demoUsers.get(email.toLowerCase());

      if (!userData) {
        setIsLoading(false);
        return { success: false, error: 'No account found with this email' };
      }

      if (userData.password !== password) {
        setIsLoading(false);
        return { success: false, error: 'Incorrect password' };
      }

      setUser(userData.user);
      localStorage.setItem(DEMO_USER_SESSION_KEY, JSON.stringify(userData.user));
      setIsLoading(false);
      return { success: true };
    }

    // Supabase mode
    if (!supabase) {
      setIsLoading(false);
      return { success: false, error: 'Authentication not configured' };
    }

    try {
      const { data, error } = await withTimeout(
        supabase.auth.signInWithPassword({
          email,
          password,
        }),
        AUTH_TIMEOUT_MS,
        'Sign in timed out. Please check your internet connection and Supabase settings.'
      );

      if (error) {
        console.error('Login error:', error);
        return { success: false, error: handleSupabaseError(error) };
      }

      if (data.user) {
        try {
          const userData = await withTimeout(
            supabaseUserToUser(data.user),
            AUTH_TIMEOUT_MS,
            'Profile load timed out. Please try again.'
          );
          setUser(userData);
        } catch (profileError) {
          console.error('Profile fetch error:', profileError);
          // Still allow login even if profile fetch fails
          setUser({
            id: data.user.id,
            email: data.user.email || '',
            name: data.user.user_metadata?.name || 'User',
            role: 'buyer',
            verificationStatus: 'pending',
            trustScore: 50,
            mfaEnabled: false,
            createdAt: new Date(data.user.created_at),
          });
        }
      }

      return { success: true };
    } catch (error) {
      console.error('Login exception:', error);
      return { success: false, error: handleSupabaseError(error) };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);

    if (isFirebaseDemoMode) {
      setIsLoading(false);
      return {
        success: false,
        error: 'Google login needs Firebase environment variables and Google provider enabled.',
      };
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const credential = await signInWithPopup(firebaseAuth, provider);
      const googleUser = credential.user;

      const response = await api.auth.google({
        email: googleUser.email || '',
        name: googleUser.displayName || googleUser.email?.split('@')[0] || 'Google User',
        avatar: googleUser.photoURL || undefined,
        firebaseUid: googleUser.uid,
      });

      setToken(response.token);
      const nextUser = backendUserToUser(response.user);
      setUser(nextUser);
      localStorage.setItem(DEMO_USER_SESSION_KEY, JSON.stringify(nextUser));

      return { success: true };
    } catch (error) {
      return { success: false, error: handleSupabaseError(error) };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);

    // Demo mode
    if (isDemoMode) {
      await new Promise(resolve => setTimeout(resolve, 1000));

      const demoUsers = loadDemoUsers();

      if (demoUsers.has(data.email.toLowerCase())) {
        setIsLoading(false);
        return { success: false, error: 'An account with this email already exists' };
      }

      const newUser: User = {
        id: `user-${Date.now()}`,
        email: data.email.toLowerCase(),
        name: data.name,
        role: data.role,
        verificationStatus: 'pending',
        trustScore: 50,
        mfaEnabled: false,
        createdAt: new Date(),
      };

      demoUsers.set(data.email.toLowerCase(), { user: newUser, password: data.password });
      saveDemoUsers(demoUsers);
      setUser(newUser);
      localStorage.setItem(DEMO_USER_SESSION_KEY, JSON.stringify(newUser));
      setIsLoading(false);
      return { success: true };
    }

    // Supabase mode
    if (!supabase) {
      setIsLoading(false);
      return { success: false, error: 'Authentication not configured' };
    }

    try {
      const { data: authData, error } = await withTimeout(
        supabase.auth.signUp({
          email: data.email,
          password: data.password,
          options: {
            data: {
              name: data.name,
              role: data.role,
            },
          },
        }),
        AUTH_TIMEOUT_MS,
        'Sign up timed out. Please check your internet connection and Supabase settings.'
      );

      if (error) {
        console.error('Signup error:', error);
        return { success: false, error: handleSupabaseError(error) };
      }

      if (authData.user) {
        try {
          // Profile is auto-created via database trigger
          const userData = await supabaseUserToUser(authData.user);
          setUser(userData);
        } catch (profileError) {
          console.error('Profile fetch after signup:', profileError);
          // Still allow signup to complete
          setUser({
            id: authData.user.id,
            email: authData.user.email || '',
            name: data.name,
            role: data.role,
            verificationStatus: 'pending',
            trustScore: 50,
            mfaEnabled: false,
            createdAt: new Date(authData.user.created_at),
          });
        }
      }

      return { success: true };
    } catch (error) {
      console.error('Signup exception:', error);
      return { success: false, error: handleSupabaseError(error) };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    removeToken();
    if (isDemoMode) {
      setUser(null);
      localStorage.removeItem(DEMO_USER_SESSION_KEY);
    } else if (supabase) {
      await supabase.auth.signOut();
      setUser(null);
    }
  };

  const updateUser = async (updates: Partial<User>) => {
    if (!user) return;

    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);

    if (isDemoMode) {
      localStorage.setItem(DEMO_USER_SESSION_KEY, JSON.stringify(updatedUser));

      const demoUsers = loadDemoUsers();
      const record = demoUsers.get(user.email.toLowerCase());
      if (record) {
        demoUsers.set(user.email.toLowerCase(), { ...record, user: updatedUser });
        saveDemoUsers(demoUsers);
      }
    } else if (supabase) {
      // Update profile in Supabase
      await supabase
        .from('profiles')
        .update({
          name: updates.name,
          avatar: updates.avatar,
          role: updates.role,
        })
        .eq('id', user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isDemoMode,
        login,
        loginWithGoogle,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
