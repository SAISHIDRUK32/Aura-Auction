/**
 * Shared types for AURA-Auction application
 */

export interface Bid {
  id: string;
  auctionId: string;
  bidderId: string;
  bidderName: string;
  amount: number;
  timestamp: Date;
  status: 'winning' | 'outbid' | 'cancelled';
}

export interface Auction {
  id: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  images: string[];
  startingPrice: number;
  currentBid: number;
  reservePrice: number;
  buyNowPrice: number;
  minIncrement: number;
  sellerId: string;
  sellerName: string;
  startTime: Date;
  endTime: Date;
  status: 'draft' | 'scheduled' | 'live' | 'ending_soon' | 'ended' | 'sold' | 'cancelled';
  bidCount: number;
  watchers: string[];
  winnerId?: string;
  winnerName?: string;
  enableAntiSnipe: boolean;
  reserveMet: boolean;
  isLiveStream: boolean;
}
