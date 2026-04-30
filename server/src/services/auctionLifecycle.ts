import { Server } from 'socket.io';
import Auction, { IAuction } from '../models/Auction';
import Bid from '../models/Bid';

export async function endAuctionById(
  auctionId: string,
  io?: Server
): Promise<{ auction: IAuction | null; winner: any | null }> {
  const auction = await Auction.findById(auctionId);
  if (!auction) return { auction: null, winner: null };
  if (auction.status === 'ended' || auction.status === 'sold' || auction.status === 'cancelled') {
    const winner = await Bid.findOne({ auction: auctionId, status: 'winning' }).sort({ amount: -1 });
    return { auction, winner };
  }

  const winner = await Bid.findOne({ auction: auctionId, status: 'winning' }).sort({ amount: -1 });
  auction.status = winner ? 'sold' : 'ended';
  if (winner) {
    auction.winnerId = winner.bidder;
    auction.winnerName = winner.bidderName;
  }
  await auction.save();

  const payload = {
    auction: auction.toJSON(),
    winner: winner ? winner.toJSON() : null,
  };

  io?.to(`auction:${auctionId}`).emit('auction_ended', payload);
  io?.to(`auction:${auctionId}`).emit('auction-ended', payload);
  io?.to(`auction:${auctionId}`).emit('auction_update', auction.toJSON());
  io?.to(`auction:${auctionId}`).emit('auction-update', auction.toJSON());

  return { auction, winner };
}

export function startAuctionLifecycle(io: Server): NodeJS.Timeout {
  return setInterval(async () => {
    const now = new Date();

    try {
      await Auction.updateMany(
        { status: 'scheduled', startTime: { $lte: now } },
        { $set: { status: 'live' } }
      );

      const expired = await Auction.find({
        status: { $in: ['live', 'ending_soon', 'scheduled'] },
        endTime: { $lte: now },
      }).select('_id');

      for (const auction of expired) {
        await endAuctionById(auction._id.toString(), io);
      }
    } catch (error) {
      console.error('Auction lifecycle job failed:', error);
    }
  }, 15_000);
}
