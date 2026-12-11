import Payment from "../models/paymentModel.js";
import User from "../models/userModel.js";
import Stripe from 'stripe';

let stripeClient;
const stripe = () => {
  if (!stripeClient) stripeClient = new Stripe(process.env.STRIPE_KEY);
  return stripeClient;
};

// First CLIENT_URL entry is where Stripe sends the user back to.
const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:3000').split(',')[0].trim();
// The price is decided by the server, never by the request.
const subscriptionAmount = () => Number(process.env.SUBSCRIPTION_AMOUNT) || 299;

const paymentCntrl = {};

// Start a subscription checkout for the logged-in user
paymentCntrl.create = async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const amount = subscriptionAmount();
  const session = await stripe().checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: [{
      price_data: {
        currency: 'inr',
        product_data: { name: "Auctions Subscription LifeTime" },
        unit_amount: amount * 100
      },
      quantity: 1,
    }],
    mode: "payment",
    customer_email: user.email,
    // Stripe collects the real billing address (needed for Indian card payments).
    billing_address_collection: 'required',
    client_reference_id: String(user._id),
    metadata: { userId: String(user._id) },
    success_url: `${clientUrl()}/success`,
    cancel_url: `${clientUrl()}/failed`,
  });

  await Payment.create({
    user: req.userId,
    amount,
    paymentType: 'card',
    transactionId: session.id
  });

  res.json({ id: session.id, url: session.url });
};

// Sync a payment's status from Stripe. The client only says WHICH session to
// check; whether it was paid is read from Stripe, so it can't be faked.
paymentCntrl.verify = async (req, res) => {
  const { id } = req.params; // Stripe checkout session id
  const payment = await Payment.findOne({ transactionId: id, user: req.userId });
  if (!payment) {
    return res.status(404).json({ error: "Payment not found" });
  }

  if (payment.paymentStatus !== 'success') {
    const session = await stripe().checkout.sessions.retrieve(id);
    if (session.payment_status === 'paid') {
      payment.paymentStatus = 'success';
    } else if (session.status === 'expired' || session.status === 'open') {
      // 'open' here means the user left checkout without paying.
      payment.paymentStatus = 'failed';
    }
    await payment.save();
  }

  res.status(200).json(payment);
};

// Subscription status of the logged-in user
paymentCntrl.myStatus = async (req, res) => {
  const payment =
    (await Payment.findOne({ user: req.userId, paymentStatus: 'success' })) ||
    (await Payment.findOne({ user: req.userId }).sort({ createdAt: -1 }));
  res.status(200).json(payment || { paymentStatus: 'none' });
};

// Delete a payment record (owner)
paymentCntrl.delete = async (req, res) => {
  const payment = await Payment.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!payment) {
    return res.status(404).json({ error: "Payment not found" });
  }
  res.status(200).json("Deleted successfully");
};

// Get all payments (admin)
paymentCntrl.getAll = async (req, res) => {
  const payments = await Payment.find();
  res.status(200).json(payments);
};

// Get one payment by id (owner or admin)
paymentCntrl.getOne = async (req, res) => {
  const filter = req.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, user: req.userId };
  const payment = await Payment.findOne(filter);
  if (!payment) {
    return res.status(404).json({ error: "Payment not found" });
  }
  res.status(200).json(payment);
};

export default paymentCntrl;
