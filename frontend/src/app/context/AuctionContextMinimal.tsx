/**
 * Minimal AuctionContext - Basic functionality without DSA features
 */

import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { supabase, isDemoMode } from '../config/supabase';
import { useAuth } from './AuthContext';
import type { Auction, Bid } from '../types';
import type { AppliedRule, FraudAlert, SignedAuditEntry } from '../dsa';
import api, { getAuthToken } from '../config/api';

export interface CreateAuctionData {
  title: string;
  description: string;
  category: string;
  condition: string;
  images: string[];
  startingPrice: number;
  reservePrice: number;
  buyNowPrice: number;
  minIncrement: number;
  duration: string;
  startTime: 'now' | 'scheduled';
  scheduledDate?: string;
  scheduledTime?: string;
  endTime?: string;
  customDurationValue?: number;
  customDurationUnit?: 'minutes' | 'hours';
  enableAntiSnipe: boolean;
  isLiveStream: boolean;
}

interface AuctionContextType {
  auctions: Auction[];
  liveAuctions: Auction[];
  fraudAlerts: FraudAlert[];
  appliedRules: AppliedRule[];
  auditEntries: SignedAuditEntry[];
  getAuction: (id: string) => Auction | undefined;
  createAuction: (data: CreateAuctionData) => Promise<Auction>;
  placeBid: (auctionId: string, amount: number) => Promise<{ success: boolean; error?: string }>;
  endAuction: (auctionId: string) => Promise<{ success: boolean; error?: string }>;
  getBidsForAuction: (auctionId: string) => Bid[];
  getHighestBid: (auctionId: string) => Bid | null;
  getFraudAlertsForAuction: (auctionId: string) => FraudAlert[];
  getAppliedRulesForAuction: (auctionId: string) => AppliedRule[];
  getTrustScoreForUser: (userId: string) => number;
  verifyAuditTrail: () => Promise<{ valid: boolean; totalEntries: number; errorMessage?: string }>;
  getUserAuctions: (userId: string) => Auction[];
  getUserBids: (userId: string) => Bid[];
  getUserWatchlist: (userId: string) => Auction[];
  toggleWatchlist: (auctionId: string) => void;
  isWatching: (auctionId: string) => boolean;
  refreshAuctions: () => Promise<void>;
  isLoading: boolean;
}

const AuctionContext = createContext<AuctionContextType | null>(null);

export function useAuctions() {
  const context = useContext(AuctionContext);
  if (!context) {
    throw new Error('useAuctions must be used within an AuctionProvider');
  }
  return context;
}

// Demo data
const createInitialAuctions = (): Auction[] => [
  {
    id: 'demo-1',
    title: 'Vintage Rolex Submariner',
    description: '1965 Rolex Submariner in excellent condition',
    category: 'Watches',
    condition: 'Excellent',
    images: ['https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=400'],
    startingPrice: 15000,
    currentBid: 18500,
    reservePrice: 20000,
    buyNowPrice: 25000,
    minIncrement: 500,
    sellerId: 'seller-1',
    sellerName: 'John Doe',
    startTime: new Date(Date.now() - 2 * 60 * 60 * 1000),
    endTime: new Date(Date.now() + 2 * 60 * 60 * 1000),
    status: 'live',
    bidCount: 12,
    watchers: ['user-1', 'user-2'],
    enableAntiSnipe: true,
    reserveMet: false,
    isLiveStream: false,
  },
  {
    id: 'demo-2',
    title: 'Modern Art Canvas',
    description: 'Abstract painting by emerging artist',
    category: 'Art',
    condition: 'New',
    images: ['https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=400'],
    startingPrice: 5000,
    currentBid: 6500,
    reservePrice: 6000,
    buyNowPrice: 8000,
    minIncrement: 250,
    sellerId: 'seller-2',
    sellerName: 'Jane Smith',
    startTime: new Date(Date.now() - 1 * 60 * 60 * 1000),
    endTime: new Date(Date.now() + 4 * 60 * 60 * 1000),
    status: 'live',
    bidCount: 8,
    watchers: ['user-3'],
    enableAntiSnipe: false,
    reserveMet: true,
    isLiveStream: false,
  }
];

const createInitialBids = (): Bid[] => [
  {
    id: 'bid-1',
    auctionId: 'demo-1',
    bidderId: 'user-1',
    bidderName: 'Alice Johnson',
    amount: 18500,
    timestamp: new Date(Date.now() - 30 * 60 * 1000),
    status: 'winning',
  },
  {
    id: 'bid-2',
    auctionId: 'demo-2',
    bidderId: 'user-3',
    bidderName: 'Bob Wilson',
    amount: 6500,
    timestamp: new Date(Date.now() - 15 * 60 * 1000),
    status: 'winning',
  }
];

const durationToMs: Record<string, number> = {
  '1h': 60 * 60 * 1000,
  '3h': 3 * 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '3d': 3 * 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

function mapAuction(row: any): Auction {
  return {
    id: row.id || row._id,
    title: row.title,
    description: row.description,
    category: row.category,
    condition: row.condition,
    images: row.images || [],
    startingPrice: row.startingPrice ?? row.starting_price,
    currentBid: row.currentBid ?? row.current_bid,
    reservePrice: row.reservePrice ?? row.reserve_price ?? 0,
    buyNowPrice: row.buyNowPrice ?? row.buy_now_price ?? 0,
    minIncrement: row.minIncrement ?? row.min_increment ?? 10,
    sellerId: String(row.sellerId || row.seller || row.seller_id || ''),
    sellerName: row.sellerName || row.seller_name || 'Unknown Seller',
    startTime: new Date(row.startTime || row.start_time),
    endTime: new Date(row.endTime || row.end_time),
    status: row.status,
    bidCount: row.bidCount ?? row.bid_count ?? 0,
    watchers: (row.watchers || []).map(String),
    winnerId: row.winnerId ? String(row.winnerId) : undefined,
    winnerName: row.winnerName,
    enableAntiSnipe: row.enableAntiSnipe ?? row.enable_anti_snipe ?? true,
    reserveMet: row.reserveMet ?? row.reserve_met ?? false,
    isLiveStream: row.isLiveStream ?? row.is_live_stream ?? false,
  };
}

function mapBid(row: any): Bid {
  return {
    id: row.id || row._id,
    auctionId: String(row.auctionId || row.auction_id || row.auction),
    bidderId: String(row.bidderId || row.bidder_id || row.user_id || row.bidder),
    bidderName: row.bidderName || row.bidder_name || 'Unknown',
    amount: row.amount,
    timestamp: new Date(row.timestamp || row.created_at || Date.now()),
    status: row.status,
  };
}

function resolveTimes(data: CreateAuctionData): { startTime: Date; endTime: Date } {
  const startTime = data.startTime === 'scheduled' && data.scheduledDate && data.scheduledTime
    ? new Date(`${data.scheduledDate}T${data.scheduledTime}`)
    : new Date();

  const endTime = data.endTime
    ? new Date(data.endTime)
    : new Date(startTime.getTime() + (
        data.duration === 'custom'
          ? (data.customDurationValue || 1) * (data.customDurationUnit === 'hours' ? 60 * 60 * 1000 : 60 * 1000)
          : durationToMs[data.duration] || durationToMs['1d']
      ));

  if (endTime <= startTime) {
    throw new Error('End time must be after start time');
  }

  return { startTime, endTime };
}

// Helper function to convert Supabase row to Auction
const rowToAuction = (row: any): Auction => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  condition: row.condition,
  images: row.images || [],
  startingPrice: row.starting_price,
  currentBid: row.current_bid,
  reservePrice: row.reserve_price,
  buyNowPrice: row.buy_now_price,
  minIncrement: row.min_increment,
  sellerId: row.seller_id,
  sellerName: row.seller_name,
  startTime: new Date(row.start_time),
  endTime: new Date(row.end_time),
  status: row.status,
  bidCount: row.bid_count || 0,
  watchers: row.watchers || [],
  enableAntiSnipe: row.enable_anti_snipe || false,
  reserveMet: row.reserve_met || true,
  isLiveStream: row.is_live_stream || false,
});

export function AuctionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [watchlistIds, setWatchlistIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [fraudAlerts] = useState<FraudAlert[]>([]);
  const [appliedRules] = useState<AppliedRule[]>([]);
  const [auditEntries] = useState<SignedAuditEntry[]>([]);

  // Initialize data based on mode
  useEffect(() => {
    const client = supabase;

    if (isDemoMode || !client) {
      setAuctions(createInitialAuctions());
      setBids(createInitialBids());
      setIsLoading(false);
      return;
    }

    // Supabase mode: fetch auctions
    const fetchData = async () => {
      try {
        const { data, error } = await client
          .from('auctions')
          .select('*')
          .in('status', ['live', 'ending_soon', 'scheduled'])
          .order('start_time', { ascending: false });

        if (error) {
          console.error('[Supabase] Error fetching auctions:', error);
          setAuctions(createInitialAuctions());
          setBids(createInitialBids());
        } else {
          const fetchedAuctions = data.map(rowToAuction);
          setAuctions(fetchedAuctions);

          // Fetch bids for all active auctions
          const auctionIds = fetchedAuctions.map(a => a.id);
          if (auctionIds.length > 0) {
            const { data: bidsData, error: bidsError } = await client
              .from('bids')
              .select('*')
              .in('auction_id', auctionIds)
              .order('created_at', { ascending: false });

            if (!bidsError && bidsData) {
              console.log(`[Supabase] Fetched ${bidsData.length} bids for ${auctionIds.length} auctions`);
              setBids(bidsData.map(mapBid));
            } else if (bidsError) {
              console.error('[Supabase] Error fetching bids:', bidsError);
            }
          }
        }
      } catch (err) {
        console.error('[Supabase] Error in fetchData:', err);
        setAuctions(createInitialAuctions());
        setBids(createInitialBids());
      }
      setIsLoading(false);
    };

    fetchData();
  }, []);

  // Keep local auction state moving even when users log out or reload.
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setAuctions(prev => prev.map(auction => {
        if (!['live', 'ending_soon', 'scheduled'].includes(auction.status)) return auction;
        if (auction.startTime.getTime() > now) return auction;
        if (auction.endTime.getTime() > now) {
          const nextStatus = auction.endTime.getTime() - now <= 2 * 60 * 1000 ? 'ending_soon' : 'live';
          return auction.status === nextStatus ? auction : { ...auction, status: nextStatus as Auction['status'] };
        }
        const winner = bids.find(b => b.auctionId === auction.id && b.status === 'winning');
        return {
          ...auction,
          status: winner ? 'sold' : 'ended',
          winnerId: winner?.bidderId,
          winnerName: winner?.bidderName,
        };
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, [bids]);

  // Supabase Realtime: Subscribe to bids INSERT + auctions UPDATE
  useEffect(() => {
    if (isDemoMode || !supabase) {
      return;
    }

    // Handle new bid from realtime
    const handleNewBid = async (payload: any) => {
      const newBidData = payload.new;
      if (!newBidData) return;

      console.log('[Realtime] New bid received:', JSON.stringify(newBidData));

      const incomingBid = mapBid(newBidData);

      // Update bids list using functional updater (no stale closure)
      setBids(prev => [
        incomingBid,
        ...prev
          .filter(b => b.id !== incomingBid.id)
          .map(b =>
            b.auctionId === incomingBid.auctionId && b.status === 'winning'
              ? { ...b, status: 'outbid' as const }
              : b
          ),
      ]);

      // Fetch updated auction to sync current_bid, bid_count, reserve_met
      try {
        const { data: updatedAuction, error } = await supabase!
          .from('auctions')
          .select('*')
          .eq('id', incomingBid.auctionId)
          .single();

        if (!error && updatedAuction) {
          console.log('[Realtime] Refreshed auction after bid:', updatedAuction.id);
          const mapped = rowToAuction(updatedAuction);
          setAuctions(prev => prev.map(a => a.id === mapped.id ? mapped : a));
        }
      } catch (err) {
        console.error('[Realtime] Error fetching updated auction:', err);
      }
    };

    // Handle auction update from realtime
    const handleAuctionUpdate = (payload: any) => {
      const updatedData = payload.new;
      if (!updatedData) return;

      console.log('[Realtime] Auction updated:', updatedData.id);
      const mapped = rowToAuction(updatedData);
      setAuctions(prev => prev.map(a => a.id === mapped.id ? mapped : a));
    };

    // Subscribe to both bids INSERT and auctions UPDATE
    const channel = supabase
      .channel('realtime:bids-and-auctions')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bids' },
        handleNewBid
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'auctions' },
        handleAuctionUpdate
      )
      .subscribe((status) => {
        console.log('[Realtime] Subscription status:', status);
        if (status === 'SUBSCRIBED') {
          console.log('[Realtime] ✓ Subscribed to bids + auctions realtime updates');
        } else if (status === 'CLOSED') {
          console.log('[Realtime] ✗ Subscription closed');
        }
      });

    return () => {
      supabase!.removeChannel(channel);
    };
  }, [user?.id]);

  // Get live auctions
  const liveAuctions = auctions.filter(
    a => a.status === 'live' || a.status === 'ending_soon' || a.status === 'scheduled'
  );

  // Get single auction
  const getAuction = useCallback((id: string) => {
    return auctions.find(a => a.id === id);
  }, [auctions]);

  // Create new auction
  const createAuction = useCallback(async (data: CreateAuctionData): Promise<Auction> => {
    const { startTime, endTime } = resolveTimes(data);

    const auctionData = {
      title: data.title,
      description: data.description,
      category: data.category,
      condition: data.condition,
      images: data.images.length > 0 ? data.images : ['https://images.unsplash.com/photo-1523170335258-f5ed11844a49?w=400'],
      startingPrice: data.startingPrice,
      currentBid: data.startingPrice,
      reservePrice: data.reservePrice || 0,
      buyNowPrice: data.buyNowPrice || 0,
      minIncrement: data.minIncrement || 10,
      sellerId: user?.id || 'unknown',
      sellerName: user?.name || 'Unknown Seller',
      startTime,
      endTime,
      status: (startTime <= new Date() ? 'live' : 'scheduled') as Auction['status'],
      bidCount: 0,
      watchers: [],
      enableAntiSnipe: data.enableAntiSnipe,
      reserveMet: data.reservePrice ? data.startingPrice >= data.reservePrice : true,
      isLiveStream: data.isLiveStream || false,
    };

    if (getAuthToken()) {
      const response = await api.auctions.create({
        ...data,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
      });
      const createdAuction = mapAuction(response.auction);
      setAuctions(prev => [createdAuction, ...prev.filter(a => a.id !== createdAuction.id)]);
      return createdAuction;
    }

    if (isDemoMode || !supabase) {
      const newAuction: Auction = {
        id: `auction-${Date.now()}`,
        ...auctionData,
      };
      setAuctions(prev => [newAuction, ...prev]);
      return newAuction;
    }

    // Supabase mode
    const client = supabase;
    if (!client) {
      throw new Error('Supabase is not configured');
    }

    try {
      const { data: insertedAuction, error } = await client
        .from('auctions')
        .insert({
          title: auctionData.title,
          description: auctionData.description,
          category: auctionData.category,
          condition: auctionData.condition,
          images: auctionData.images,
          starting_price: auctionData.startingPrice,
          current_bid: auctionData.currentBid,
          reserve_price: auctionData.reservePrice,
          buy_now_price: auctionData.buyNowPrice,
          min_increment: auctionData.minIncrement,
          seller_id: auctionData.sellerId,
          seller_name: auctionData.sellerName,
          start_time: auctionData.startTime.toISOString(),
          end_time: auctionData.endTime.toISOString(),
          status: auctionData.status,
          enable_anti_snipe: auctionData.enableAntiSnipe,
          is_live_stream: auctionData.isLiveStream,
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      const createdAuction = rowToAuction(insertedAuction);
      setAuctions(prev => [createdAuction, ...prev]);
      return createdAuction;
    } catch (error) {
      throw error;
    }
  }, [user]);

  // Helper: refresh bids for a specific auction from Supabase
  const refreshBidsForAuction = useCallback(async (auctionId: string) => {
    if (isDemoMode || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('bids')
        .select('*')
        .eq('auction_id', auctionId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        const fetchedBids = data.map(mapBid);
        setBids(prev => {
          const otherBids = prev.filter(b => b.auctionId !== auctionId);
          return [...fetchedBids, ...otherBids];
        });
      }
    } catch (err) {
      console.error('[Supabase] Error refreshing bids:', err);
    }
  }, []);

  // Helper: refresh a single auction from Supabase
  const refreshSingleAuction = useCallback(async (auctionId: string) => {
    if (isDemoMode || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('auctions')
        .select('*')
        .eq('id', auctionId)
        .single();

      if (!error && data) {
        const mapped = rowToAuction(data);
        setAuctions(prev => prev.map(a => a.id === mapped.id ? mapped : a));
      }
    } catch (err) {
      console.error('[Supabase] Error refreshing auction:', err);
    }
  }, []);

  // Place a bid
  const placeBid = useCallback(async (auctionId: string, amount: number): Promise<{ success: boolean; error?: string }> => {
    if (!user) {
      return { success: false, error: 'You must be logged in to bid' };
    }

    const auction = auctions.find(a => a.id === auctionId);
    if (!auction) {
      return { success: false, error: 'Auction not found' };
    }

    if (auction.status !== 'live' && auction.status !== 'ending_soon') {
      return { success: false, error: 'This auction is not accepting bids' };
    }

    if (auction.sellerId === user.id) {
      return { success: false, error: 'You cannot bid on your own auction' };
    }

    const minBid = auction.currentBid + auction.minIncrement;
    if (amount < minBid) {
      return { success: false, error: `Minimum bid is $${minBid.toLocaleString()}` };
    }

    if (getAuthToken()) {
      try {
        const response = await api.bids.place(auctionId, amount);
        const createdBid = mapBid(response.bid);
        setBids(prev => [createdBid, ...prev.filter(b => b.id !== createdBid.id)]);
        return { success: true };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : 'Failed to place bid' };
      }
    }

    // Supabase mode: use the place_bid RPC function
    if (supabase) {
      try {
        // Step 1: Verify Supabase auth session is active
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();

        if (authError || !authUser) {
          console.error('[Supabase] Auth check failed:', authError);
          return { success: false, error: 'Please log in to place a bid. Your session may have expired.' };
        }

        console.log('[Supabase] Auth verified, user:', authUser.id);

        // Step 2: Ensure profile exists (handles trigger failure edge case)
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', authUser.id)
          .single();

        if (profileError || !profile) {
          console.warn('[Supabase] Profile missing for auth user, creating via RPC...');
          // Use ensure_profile_exists RPC — runs as SECURITY DEFINER, bypasses RLS
          const { data: ensureResult, error: ensureError } = await supabase.rpc('ensure_profile_exists');

          if (ensureError) {
            // Non-fatal: place_bid RPC also auto-creates profiles server-side
            console.warn('[Supabase] ensure_profile_exists RPC failed (place_bid will handle it):', ensureError.message);
          } else {
            console.log('[Supabase] Profile ensure result:', ensureResult);
          }
        }

        // Step 3: Call the RPC
        console.log('[Supabase] Placing bid via RPC:', { auctionId, amount, userId: authUser.id });
        const { data: result, error } = await supabase.rpc('place_bid', {
          p_auction_id: auctionId,
          p_amount: amount,
        });

        if (error) {
          console.error('[Supabase] RPC place_bid error:', error);
          return { success: false, error: error.message };
        }

        if (result && !result.success) {
          return { success: false, error: result.error || 'Failed to place bid' };
        }

        console.log('[Supabase] Bid placed successfully, refreshing data...');
        // Refresh BOTH bids and auction for immediate UI update
        // (Realtime will also fire, but this prevents flicker)
        await refreshBidsForAuction(auctionId);
        await refreshSingleAuction(auctionId);

        return { success: true };
      } catch (err) {
        console.error('[Supabase] Error placing bid:', err);
        return { success: false, error: err instanceof Error ? err.message : 'Failed to place bid' };
      }
    }

    // Demo mode fallback
    const newBid: Bid = {
      id: `bid-${Date.now()}`,
      auctionId,
      bidderId: user.id,
      bidderName: user.name || user.email?.split('@')[0] || 'Anonymous',
      amount,
      timestamp: new Date(),
      status: 'winning',
    };

    // Update previous winning bid to outbid
    setBids(prev => prev.map(b => 
      b.auctionId === auctionId && b.status === 'winning' 
        ? { ...b, status: 'outbid' } 
        : b
    ));

    // Add new bid
    setBids(prev => [newBid, ...prev]);

    // Update auction current bid
    setAuctions(prev => prev.map(a => 
      a.id === auctionId 
        ? { ...a, currentBid: amount, bidCount: a.bidCount + 1 } 
        : a
    ));

    return { success: true };
  }, [user, auctions]);

  const endAuction = useCallback(async (auctionId: string): Promise<{ success: boolean; error?: string }> => {
    const auction = auctions.find(a => a.id === auctionId);
    if (!auction) return { success: false, error: 'Auction not found' };
    if (!user || auction.sellerId !== user.id) return { success: false, error: 'Only the auction owner can end this auction' };

    if (getAuthToken()) {
      try {
        const response = await api.auctions.end(auctionId);
        const ended = mapAuction(response.auction);
        setAuctions(prev => prev.map(a => a.id === auctionId ? ended : a));
        return { success: true };
      } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : 'Failed to end auction' };
      }
    }

    // Supabase mode: update auction status directly
    if (supabase) {
      try {
        const winner = bids.find(b => b.auctionId === auctionId && b.status === 'winning');
        const { error } = await supabase
          .from('auctions')
          .update({
            status: winner ? 'sold' : 'ended',
            winner_id: winner?.bidderId || null,
            winner_name: winner?.bidderName || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', auctionId);

        if (error) {
          console.error('[Supabase] Error ending auction:', error);
          return { success: false, error: error.message };
        }

        await refreshSingleAuction(auctionId);
        return { success: true };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Failed to end auction' };
      }
    }

    // Demo mode fallback
    const winner = bids.find(b => b.auctionId === auctionId && b.status === 'winning');
    setAuctions(prev => prev.map(a => a.id === auctionId ? {
      ...a,
      status: winner ? 'sold' : 'ended',
      winnerId: winner?.bidderId,
      winnerName: winner?.bidderName,
    } : a));
    return { success: true };
  }, [auctions, bids, user]);

  // Get bids for auction
  const getBidsForAuction = useCallback((auctionId: string) => {
    return bids.filter(b => b.auctionId === auctionId).sort((a, b) => b.amount - a.amount);
  }, [bids]);

  // Get highest bid
  const getHighestBid = useCallback((auctionId: string) => {
    return bids.find(b => b.auctionId === auctionId && b.status === 'winning') || null;
  }, [bids]);

  const getFraudAlertsForAuction = useCallback((auctionId: string) => {
    return fraudAlerts.filter((alert: any) => alert.auctionId === auctionId);
  }, [fraudAlerts]);

  const getAppliedRulesForAuction = useCallback((auctionId: string) => {
    return appliedRules.filter((rule: any) => rule.auctionId === auctionId || rule.changes?.auctionId === auctionId);
  }, [appliedRules]);

  const getTrustScoreForUser = useCallback((_userId: string) => 85, []);

  const verifyAuditTrail = useCallback(async () => ({
    valid: true,
    totalEntries: auditEntries.length,
  }), [auditEntries]);

  // Get user's auctions
  const getUserAuctions = useCallback((userId: string) => {
    return auctions.filter(a => a.sellerId === userId);
  }, [auctions]);

  // Get user's bids
  const getUserBids = useCallback((userId: string) => {
    return bids.filter(b => b.bidderId === userId);
  }, [bids]);

  // Get user's watchlist
  const getUserWatchlist = useCallback((userId: string) => {
    void userId;
    return auctions.filter(a => watchlistIds.has(a.id));
  }, [auctions, watchlistIds]);

  // Toggle watchlist
  const toggleWatchlist = useCallback((auctionId: string) => {
    setWatchlistIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(auctionId)) {
        newSet.delete(auctionId);
      } else {
        newSet.add(auctionId);
      }
      return newSet;
    });
  }, []);

  // Check if watching
  const isWatching = useCallback((auctionId: string) => {
    return watchlistIds.has(auctionId);
  }, [watchlistIds]);

  // Refresh auctions and their bids
  const refreshAuctions = useCallback(async () => {
    const client = supabase;

    if (isDemoMode || !client) {
      setAuctions(prev => [...prev]);
      return;
    }

    try {
      const { data } = await client
        .from('auctions')
        .select('*')
        .in('status', ['live', 'ending_soon', 'scheduled'])
        .order('start_time', { ascending: false });

      if (data) {
        const fetchedAuctions = data.map(rowToAuction);
        setAuctions(fetchedAuctions);

        // Also refresh bids for all auctions
        const auctionIds = fetchedAuctions.map(a => a.id);
        if (auctionIds.length > 0) {
          const { data: bidsData, error: bidsError } = await client
            .from('bids')
            .select('*')
            .in('auction_id', auctionIds)
            .order('created_at', { ascending: false });

          if (!bidsError && bidsData) {
            setBids(bidsData.map(mapBid));
          }
        }
      }
    } catch (error) {
      console.error('[Supabase] Error refreshing auctions:', error);
      setAuctions(createInitialAuctions());
    }
  }, []);

  return (
    <AuctionContext.Provider
      value={{
        auctions,
        liveAuctions,
        fraudAlerts,
        appliedRules,
        auditEntries,
        getAuction,
        createAuction,
        placeBid,
        endAuction,
        getBidsForAuction,
        getHighestBid,
        getFraudAlertsForAuction,
        getAppliedRulesForAuction,
        getTrustScoreForUser,
        verifyAuditTrail,
        getUserAuctions,
        getUserBids,
        getUserWatchlist,
        toggleWatchlist,
        isWatching,
        refreshAuctions,
        isLoading,
      }}
    >
      {children}
    </AuctionContext.Provider>
  );
}
