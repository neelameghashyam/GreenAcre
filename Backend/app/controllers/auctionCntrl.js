import path from "path";
import { fileURLToPath } from "url";
import Auction from "../models/auctionModel.js";
import Bidder from "../models/biddersModel.js";
import User from "../models/userModel.js";
import { sendMail } from "../utils/mailer.js";
import { rejectIfInvalid, pick, assignDefined, ownedFilter, isStaff, canView } from "../utils/helpers.js";
import { removeUpload } from "../utils/files.js";

const LOGO_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/Green_Acre.png');

const auctionCntrl = {};

const EDITABLE_FIELDS = ['title', 'description', 'category', 'startDate', 'endDate', 'startBid'];

// Create an auction
auctionCntrl.create = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const auction = new Auction({ ...pick(req.body, EDITABLE_FIELDS), user: req.userId });
    if (req.file) auction.file = `/uploads/${req.file.filename}`;
    await auction.save();
    res.status(201).json(auction);
};

// Edit an auction (staff: any auction, users: their own, and only before bidding starts)
auctionCntrl.edit = async (req, res) => {
    if (rejectIfInvalid(req, res)) return;

    const discardUpload = () => req.file && removeUpload(`/uploads/${req.file.filename}`);

    const auction = await Auction.findOne(ownedFilter(req, req.params.id));
    if (!auction) {
        discardUpload();
        return res.status(404).json({ error: "Auction not found or you're not authorized to edit" });
    }

    if (!isStaff(req) && (await Bidder.exists({ auction: auction._id }))) {
        discardUpload();
        return res.status(400).json({ error: "This auction already has bids and can no longer be edited" });
    }

    assignDefined(auction, req.body, EDITABLE_FIELDS);
    if (auction.endDate <= auction.startDate) {
        discardUpload();
        return res.status(400).json({ error: "End Date must be greater than Start Date" });
    }
    if (req.file) {
        removeUpload(auction.file);
        auction.file = `/uploads/${req.file.filename}`;
    }

    await auction.save();
    res.status(200).json("Auction edited successfully");
};

// Delete an auction (staff: any auction, users: their own)
auctionCntrl.delete = async (req, res) => {
    const auction = await Auction.findOneAndDelete(ownedFilter(req, req.params.id));
    if (!auction) {
        return res.status(404).json({ message: "Auction not found or you're not authorized" });
    }
    await Bidder.deleteMany({ auction: auction._id });
    removeUpload(auction.file);
    res.status(200).json({ message: "Auction deleted successfully" });
};

// Get all auctions: the public sees approved auctions, staff see everything
auctionCntrl.getAll = async (req, res) => {
    const filter = isStaff(req) ? {} : { approved: true };
    const auctions = await Auction.find(filter);
    res.status(200).json(auctions);
};

// Get auctions created by the logged-in user
auctionCntrl.getMyAuctions = async (req, res) => {
    const auctions = await Auction.find({ user: req.userId });
    res.status(200).json(auctions);
};

// Get a specific auction by ID
auctionCntrl.get = async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction || !canView(req, auction)) {
        return res.status(404).json({ message: "Auction not found" });
    }
    res.status(200).json(auction);
};

// Finalize the auction: the winner is determined here, from the stored bids,
// never from values sent by the client.
auctionCntrl.finalResults = async (req, res) => {
    const auction = await Auction.findById(req.params.id);
    if (!auction) {
        return res.status(404).json({ message: "Auction not found" });
    }

    if (new Date() < auction.endDate) {
        return res.status(400).json({ message: "Auction has not ended yet" });
    }

    if (auction.finalBid) {
        return res.status(409).json({ message: "Auction result already finalized", auction });
    }

    // Highest bid wins; on a tie the earliest bid wins.
    const winningBid = await Bidder.findOne({ auction: auction._id }).sort({ bid: -1, createdAt: 1 });
    if (!winningBid || winningBid.bid <= auction.startBid) {
        return res.status(400).json({ message: "No valid bids above the starting bid" });
    }

    const winner = await User.findById(winningBid.user);
    auction.finalBid = winningBid.bid;
    auction.bidderName = winner ? winner.name : 'Unknown bidder';
    auction.winner = winningBid.user;
    await auction.save();

    let emailSent = false;
    if (winner) {
        const formattedDate = new Date(auction.endDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        try {
            await sendMail({
                to: winner.email,
                subject: 'Congratulations! You’ve Won the Auction!',
                html: `
                    <div>
                        <img src="cid:green_acre_image" alt="Green Acre"
                             style="max-width: 100%; height: auto; display: block; margin: 0 auto;" />
                        <p>Dear ${winner.name},</p>
                        <p>Congratulations! We are thrilled to inform you that you have won the auction.</p>
                        <p>Auction Details:</p>
                        <p>Item/Property Name: ${auction.title}</p>
                        <p>Winning Bid: ₹${winningBid.bid}</p>
                        <p>Auction Date: ${formattedDate}</p>
                        <p>To proceed with the payment and finalize the transaction, please visit your account on our platform or contact our customer service team.</p>
                        <p>Thank you for participating in our auction. If you have any questions or need further assistance, please don’t hesitate to reach out.</p>
                        <p>Best regards,<br />Green Acre</p>
                    </div>
                `,
                attachments: [{ filename: 'Green_Acre.png', path: LOGO_PATH, cid: 'green_acre_image' }]
            });
            emailSent = true;
        } catch (err) {
            // The result is saved either way; a mail outage must not lose it.
            console.error('Could not send auction winner email:', err.message);
        }
    }

    res.status(200).json({ message: "Auction result finalized", auction, winningBid, emailSent });
};

auctionCntrl.approveAuctions = async (req, res) => {
    const auction = await Auction.findByIdAndUpdate(req.params.id, { approved: true }, { new: true });
    if (!auction) {
        return res.status(404).json({ error: "Auction not found" });
    }
    res.status(200).json("Auction approved successfully");
};

export default auctionCntrl;
