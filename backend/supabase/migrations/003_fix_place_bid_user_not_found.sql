-- ============================================
-- FIX: place_bid "User not found" error
-- ============================================
-- Root cause: auth.uid() is valid but no row exists in profiles table
-- (trigger handle_new_user may have failed silently during signup)
--
-- Fix: Add auth null check + auto-create profile from auth.users as fallback
--
-- Run this in Supabase SQL Editor to update the live function
-- ============================================

CREATE OR REPLACE FUNCTION public.place_bid(
  p_auction_id UUID,
  p_amount DECIMAL
)
RETURNS JSON AS $$
DECLARE
  v_auction auctions%ROWTYPE;
  v_user profiles%ROWTYPE;
  v_auth_user RECORD;
  v_min_bid DECIMAL;
  v_new_end_time TIMESTAMPTZ;
BEGIN
  -- Check authentication first
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User not authenticated. Please log in.');
  END IF;

  -- Get auction
  SELECT * INTO v_auction FROM auctions WHERE id = p_auction_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Auction not found');
  END IF;

  -- Check auction status
  IF v_auction.status NOT IN ('live', 'ending_soon') THEN
    RETURN json_build_object('success', false, 'error', 'Auction is not accepting bids');
  END IF;

  -- Get user profile
  SELECT * INTO v_user FROM profiles WHERE id = auth.uid();

  -- Auto-create profile if missing (handles trigger failure edge case)
  IF NOT FOUND THEN
    SELECT id, email, raw_user_meta_data INTO v_auth_user
    FROM auth.users WHERE id = auth.uid();

    IF NOT FOUND THEN
      RETURN json_build_object('success', false, 'error', 'User not found in auth system');
    END IF;

    INSERT INTO profiles (id, email, name, role)
    VALUES (
      auth.uid(),
      COALESCE(v_auth_user.email, ''),
      COALESCE(v_auth_user.raw_user_meta_data->>'name', split_part(COALESCE(v_auth_user.email, 'user'), '@', 1)),
      COALESCE(v_auth_user.raw_user_meta_data->>'role', 'buyer')
    )
    ON CONFLICT (id) DO NOTHING;

    -- Re-fetch the profile
    SELECT * INTO v_user FROM profiles WHERE id = auth.uid();

    IF NOT FOUND THEN
      RETURN json_build_object('success', false, 'error', 'Failed to create user profile. Please contact support.');
    END IF;
  END IF;

  -- Check if user is seller
  IF v_auction.seller_id = auth.uid() THEN
    RETURN json_build_object('success', false, 'error', 'Cannot bid on your own auction');
  END IF;

  -- Check minimum bid
  v_min_bid := v_auction.current_bid + v_auction.min_increment;
  IF p_amount < v_min_bid THEN
    RETURN json_build_object('success', false, 'error', 'Bid must be at least ' || v_min_bid);
  END IF;

  -- Update previous winning bid to outbid
  UPDATE bids
  SET status = 'outbid'
  WHERE auction_id = p_auction_id AND status = 'winning';

  -- Insert new bid
  INSERT INTO bids (auction_id, bidder_id, bidder_name, amount, status)
  VALUES (p_auction_id, auth.uid(), v_user.name, p_amount, 'winning');

  -- Anti-snipe: extend auction if bid in last 2 minutes
  v_new_end_time := v_auction.end_time;
  IF v_auction.enable_anti_snipe AND
     v_auction.end_time - NOW() < INTERVAL '2 minutes' THEN
    v_new_end_time := v_auction.end_time + INTERVAL '2 minutes';
  END IF;

  -- Update auction
  UPDATE auctions SET
    current_bid = p_amount,
    bid_count = bid_count + 1,
    end_time = v_new_end_time,
    reserve_met = p_amount >= reserve_price,
    updated_at = NOW()
  WHERE id = p_auction_id;

  RETURN json_build_object('success', true, 'bid_amount', p_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
