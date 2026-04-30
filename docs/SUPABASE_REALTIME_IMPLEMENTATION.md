# Supabase Realtime Implementation - Real-Time Bidding

## Overview

This document describes the migration from Socket.IO to Supabase Realtime for real-time bidding updates in the AURA Auction System.

## Changes Made

### 1. Removed Socket.IO

#### Frontend Dependencies
- **Removed**: `socket.io-client` from `frontend/package.json`
- **Command**: `npm install` in frontend directory (will fetch updated packages)

#### Frontend Configuration
- **Deleted**: `frontend/src/app/config/socket.ts` - Socket.IO configuration file
- **Removed**: All imports of `getSocket()` and `resetSocketAuth()`
- **Updated**: `frontend/src/app/context/AuthContext.tsx`
  - Removed import of `resetSocketAuth` from socket config
  - Removed calls to `resetSocketAuth()` in login and logout functions

### 2. Implemented Supabase Realtime

#### AuctionContextMinimal.tsx
The Socket.IO useEffect (lines 304-344) has been replaced with a Supabase Realtime subscription:

```typescript
useEffect(() => {
  if (isDemoMode || !supabase || auctions.length === 0) {
    return;
  }

  // Subscribe to INSERT events on the bids table
  const channel = supabase
    .channel('realtime:bids')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'bids',
      },
      async (payload) => {
        const newBidData = payload.new;
        if (!newBidData) return;

        // Map the new bid to our Bid type
        const incomingBid = mapBid(newBidData);

        // Check if this bid belongs to one of our auctions
        const auctionIndex = auctions.findIndex(a => a.id === incomingBid.auctionId);
        if (auctionIndex === -1) return;

        // Update bids list: add new bid and mark previous winning bid as outbid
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

        // Fetch updated auction to get the current bid amount
        try {
          const { data: updatedAuction, error } = await supabase
            .from('auctions')
            .select('*')
            .eq('id', incomingBid.auctionId)
            .single();

          if (!error && updatedAuction) {
            const auctionUpdated = mapAuction(updatedAuction);
            setAuctions(prev => prev.map(a => a.id === auctionUpdated.id ? auctionUpdated : a));
          }
        } catch (err) {
          console.error('Error fetching updated auction:', err);
        }
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('Subscribed to bids realtime updates');
      } else if (status === 'CLOSED') {
        console.log('Bids subscription closed');
      }
    });

  return () => {
    // Unsubscribe when component unmounts
    supabase.removeChannel(channel);
  };
}, [auctions.map(a => a.id).join('|'), user?.id]);
```

## How It Works

### Real-Time Flow

1. **User A places a bid** on Auction 1
   - Bid is inserted into `bids` table via Supabase
   - Supabase trigger validates the bid

2. **Supabase publishes INSERT event**
   - All subscribed clients receive the event immediately
   - Event includes the new bid data

3. **User B receives the update** (real-time, no polling)
   - AuctionContextMinimal detects the new bid
   - Frontend updates:
     - Bids list is updated
     - Previous winning bid marked as "outbid"
     - Auction data refreshed to show new current bid
   - UI re-renders automatically

4. **No page refresh required**
   - React state updates trigger re-renders
   - Users see live bid updates

## Supabase Prerequisites

### Ensure Realtime is Enabled

1. Go to Supabase Dashboard
2. Navigate to **Database > Replication**
3. Enable replication for the `bids` table
4. Verify the `auctions` table is also enabled

### RLS Policies Verification

The bids table RLS policies should be:

```sql
-- Public read access
CREATE POLICY "Bids are viewable by everyone"
  ON bids FOR SELECT
  USING (true);

-- Authenticated users can place bids
CREATE POLICY "Authenticated users can place bids"
  ON bids FOR INSERT
  WITH CHECK (auth.uid() = bidder_id);
```

These policies ensure:
- ✅ All users can see all bids
- ✅ Only authenticated users can insert bids
- ✅ Users can only insert bids with their own ID

## Validation

Bid validation is handled by the Supabase function `place_bid()`:

```sql
CREATE OR REPLACE FUNCTION place_bid(
  p_auction_id UUID,
  p_amount DECIMAL
)
```

Validation checks:
- ✅ Auction exists
- ✅ Auction is in 'live' or 'ending_soon' status
- ✅ User is not the seller
- ✅ Bid amount >= current_bid + min_increment
- ✅ Anti-snipe protection enabled

## Testing

### Prerequisites

- 2 browser windows/tabs or 2 devices
- Both logged in as different users
- Same auction open in both

### Test Procedure

1. **User A**: Open auction "Vintage Rolex Submariner" (demo-1)
   - Current bid: $18,500

2. **User B**: Open the same auction in a different browser/tab
   - Should see current bid: $18,500

3. **User A**: Place a bid for $19,000
   - Click "Place Bid" button
   - Confirm bid amount

4. **User B**: Observe real-time update
   - Current bid updates to $19,000 instantly
   - **NO page refresh required**
   - Bid history shows new bid immediately

5. **User B**: Place a bid for $20,000
   - User A should see the update instantly

6. **Monitor Console** (Optional)
   - Open DevTools (F12)
   - Check console for subscription status:
     - "Subscribed to bids realtime updates"
     - "Bids subscription closed" (on unmount)

### Expected Results

- ✅ Multiple users see updates instantly
- ✅ No page refresh needed
- ✅ Bid history updates in real-time
- ✅ Current bid amount updates immediately
- ✅ Bid validation works correctly

### Troubleshooting

#### Realtime not working?

1. **Check Supabase Console**
   - Open Supabase Dashboard
   - Check Database > Realtime
   - Verify `bids` table is enabled

2. **Check RLS Policies**
   - Ensure "Bids are viewable by everyone" policy exists for SELECT
   - Ensure authenticated users can INSERT

3. **Check Network**
   - Open Browser DevTools
   - Go to Network tab
   - Look for WebSocket connections to `supabase.*`
   - Should see active WebSocket connection

4. **Check Console Logs**
   - Open DevTools Console
   - Should see: "Subscribed to bids realtime updates"
   - Check for any error messages

5. **Verify Authentication**
   - Ensure users are logged in
   - Check that `auth.uid()` matches bidder_id

## Architecture Comparison

### Socket.IO (Previous)
```
User A → Places Bid → Backend Server
                          ↓
                    Socket.IO Emit
                          ↓
User B ← Receives Update ← Backend Server
```

### Supabase Realtime (Current)
```
User A → Places Bid → Supabase (Insert into bids)
                          ↓
                    Realtime Broadcast
                          ↓
User B ← Receives Update ← Supabase
(Direct database connection via WebSocket)
```

### Benefits of Supabase Realtime

1. **No Backend Server Required**
   - Reduces infrastructure costs
   - Eliminates single point of failure
   - Supabase handles scaling

2. **Database-Level Subscriptions**
   - Real-time updates directly from database
   - No middleware layer needed
   - Lower latency

3. **Built-in Security**
   - RLS policies enforce access control
   - No additional auth layer needed

4. **Simpler Codebase**
   - Less configuration
   - Fewer dependencies
   - Easier to maintain

## Migration Summary

| Component | Before | After |
|-----------|--------|-------|
| Real-time Library | socket.io-client | @supabase/supabase-js |
| Configuration | socket.ts | Supabase config |
| Connection Type | TCP Socket | WebSocket (native) |
| Updates Trigger | Server events | Database changes |
| Scale | Requires server | Automatic (Supabase) |
| Dependencies | +1 package | 0 new packages |

## Files Modified

1. ✅ `frontend/package.json` - Removed socket.io-client
2. ✅ `frontend/src/app/config/socket.ts` - Deleted
3. ✅ `frontend/src/app/context/AuctionContextMinimal.tsx` - Implemented Supabase Realtime
4. ✅ `frontend/src/app/context/AuthContext.tsx` - Removed socket imports and calls

## Next Steps

1. **Install dependencies**: `npm install` in frontend directory
2. **Test real-time bidding** with 2 users following the test procedure above
3. **Monitor Supabase metrics** in the dashboard
4. **Optional**: Add auction update realtime subscriptions for more comprehensive real-time sync
