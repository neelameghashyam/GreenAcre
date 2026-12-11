import mongoose from "mongoose";
import Bidder from "../models/biddersModel.js";
import Auction from "../models/auctionModel.js";
import Payment from "../models/paymentModel.js";
import { rejectIfInvalid, isStaff } from "../utils/helpers.js";

const bidderCntrl = {};

// Checks whether a bid amount is acceptable for an auction right now.
// Returns an error message, or null if the bid is allowed.
const checkBid = async (auction, amount, { ignoreBidId } = {}) => {
  if (!auction || !auction.approved) return "Auction not found";

  const now = new Date();
  if (auction.startDate && now < auction.startDate) return "This auction has not started yet";
  if (auction.endDate && now > auction.endDate) return "This auction has already ended";

  const others = { auction: auction._id };
  if (ignoreBidId) others._id = { $ne: ignoreBidId };
  const highest = await Bidder.findOne(others).sort({ bid: -1 });

  const minimum = Math.max(auction.startBid || 0, highest ? highest.bid : 0);
  if (!(amount > minimum)) return `Your bid must be greater than ₹${minimum}`;
  return null;
};

const hasPaidSubscription = (userId) => Payment.exists({ user: userId, paymentStatus: 'success' });

// Place a bid
bidderCntrl.create = async (req, res) => {
  if (rejectIfInvalid(req, res)) return;

  const { auction: auctionId } = req.body;
  const amount = Number(req.body.bid);

  if (!mongoose.isValidObjectId(auctionId)) {
    return res.status(400).json({ error: "Invalid auction id" });
  }

  const auction = await Auction.findById(auctionId);
  if (auction && String(auction.user) === String(req.userId)) {
    return res.status(400).json({ error: "You can't bid on your own auction" });
  }

  if (!(await hasPaidSubscription(req.userId))) {
    return res.status(402).json({ error: "An active subscription is required to bid" });
  }

  const problem = await checkBid(auction, amount);
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  const bidder = await Bidder.create({ user: req.userId, auction: auction._id, bid: amount });
  res.status(201).json(bidder);
};

// Change a bid (staff: any bid, users: their own) - same rules as placing one
bidderCntrl.edit = async (req, res) => {
  if (rejectIfInvalid(req, res)) return;

  const filter = isStaff(req) ? { _id: req.params.id } : { _id: req.params.id, user: req.userId };
  const bidder = await Bidder.findOne(filter);
  if (!bidder) {
    return res.status(404).json({ error: "Bidder not found or you're not authorized to edit" });
  }

  const amount = Number(req.body.bid);
  const auction = await Auction.findById(bidder.auction);
  const problem = await checkBid(auction, amount, { ignoreBidId: bidder._id });
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  bidder.bid = amount;
  await bidder.save();
  res.status(200).json("Edited successfully");
};

// Delete a bid (admin / moderator - enforced by the route)
bidderCntrl.delete = async (req, res) => {
  const bidder = await Bidder.findByIdAndDelete(req.params.id);
  if (!bidder) {
    return res.status(404).json({ error: "Bidder not found" });
  }
  res.status(200).json("Deleted successfully");
};

// Get all bids of one auction
bidderCntrl.getAllOfAuction = async (req, res) => {
  const bidders = await Bidder.find({ auction: req.params.id });
  res.status(200).json(bidders);
};

// Get one bid (owner or staff)
bidderCntrl.getOne = async (req, res) => {
  const filter = isStaff(req) ? { _id: req.params.id } : { _id: req.params.id, user: req.userId };
  const bidder = await Bidder.findOne(filter).populate('auction').populate('user', '-password');
  if (!bidder) {
    return res.status(404).json({ message: "Bidder not found" });
  }
  res.status(200).json(bidder);
};

// Check if the logged-in user has bid in an auction
bidderCntrl.bidded = async (req, res) => {
  const bidder = await Bidder.findOne({ auction: req.params.id, user: req.userId });
  if (!bidder) {
    return res.status(404).json({ message: "Bidder not found" });
  }
  res.status(200).json(bidder);
};

export default bidderCntrl;
