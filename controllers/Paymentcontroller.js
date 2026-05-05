const asyncHandler = require('express-async-handler');
const Booking = require('../models/Booking');

const hasConfirmationConflict = async (booking) => Booking.findOne({
  room: booking.room,
  status: { $in: ['confirmed', 'checked_in'] },
  _id: { $ne: booking._id },
  checkIn: { $lt: booking.checkOut },
  checkOut: { $gt: booking.checkIn },
});

const ensureBookingCanBePaid = async (booking, userId, res) => {
  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.user.toString() !== userId.toString()) {
    res.status(403);
    throw new Error('Not authorized');
  }

  if (['cancelled', 'refunded', 'checked_out'].includes(booking.status)) {
    res.status(400);
    throw new Error(`This booking cannot be paid because it is ${booking.status}`);
  }

  if (booking.payment?.status === 'paid') {
    res.status(400);
    throw new Error('Payment has already been completed for this booking');
  }
};

const confirmBookingAfterPayment = async (booking, paymentDetails, res) => {
  const conflict = await hasConfirmationConflict(booking);

  if (conflict) {
    booking.payment = {
      ...booking.payment,
      method: paymentDetails.method,
      status: 'failed',
    };
    await booking.save();

    res.status(409);
    throw new Error('The room is no longer available for the selected dates. Payment cannot be applied to this booking.');
  }

  booking.status = 'confirmed';
  booking.payment = paymentDetails;
  await booking.save();
};

// ─── STRIPE ───────────────────────────────────────────────────────────────────

// @desc    Create Stripe payment intent
// @route   POST /api/payments/stripe/create-intent
// @access  Private
const createStripePaymentIntent = asyncHandler(async (req, res) => {
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const { bookingId } = req.body;

  const booking = await Booking.findById(bookingId).populate('room', 'name');
  await ensureBookingCanBePaid(booking, req.user._id, res);

  const paymentIntent = await stripe.paymentIntents.create({
    amount: Math.round(booking.pricing.total * 100), // in paise/cents
    currency: 'inr',
    metadata: { bookingId: booking._id.toString(), userId: req.user._id.toString() },
    description: `Room booking: ${booking.room.name}`,
  });

  res.json({
    success: true,
    clientSecret: paymentIntent.client_secret,
    amount: booking.pricing.total,
  });
});

// @desc    Confirm Stripe payment
// @route   POST /api/payments/stripe/confirm
// @access  Private
const confirmStripePayment = asyncHandler(async (req, res) => {
  const { bookingId, paymentIntentId } = req.body;

  if (!paymentIntentId || paymentIntentId === 'pi_demo') {
    res.status(400);
    throw new Error('A valid Stripe payment intent is required');
  }

  const booking = await Booking.findById(bookingId);
  await ensureBookingCanBePaid(booking, req.user._id, res);

  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

  if (paymentIntent.status !== 'succeeded') {
    res.status(400);
    throw new Error('Stripe payment has not succeeded');
  }

  if (paymentIntent.metadata?.bookingId !== booking._id.toString()) {
    res.status(400);
    throw new Error('Stripe payment does not match this booking');
  }

  if (paymentIntent.amount_received < Math.round(booking.pricing.total * 100)) {
    res.status(400);
    throw new Error('Stripe payment amount is lower than booking total');
  }

  await confirmBookingAfterPayment(booking, {
    method: 'stripe',
    status: 'paid',
    transactionId: paymentIntentId,
    paidAt: new Date(),
  }, res);

  res.json({ success: true, message: 'Payment confirmed. Booking is now confirmed!', booking });
});

// ─── RAZORPAY ─────────────────────────────────────────────────────────────────

// @desc    Create Razorpay order
// @route   POST /api/payments/razorpay/create-order
// @access  Private
const createRazorpayOrder = asyncHandler(async (req, res) => {
  const Razorpay = require('razorpay');
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });

  const { bookingId } = req.body;
  const booking = await Booking.findById(bookingId);
  await ensureBookingCanBePaid(booking, req.user._id, res);

  const order = await razorpay.orders.create({
    amount: Math.round(booking.pricing.total * 100),
    currency: 'INR',
    receipt: booking.bookingReference,
    notes: { bookingId: booking._id.toString() },
  });

  res.json({
    success: true,
    orderId: order.id,
    amount: booking.pricing.total,
    currency: 'INR',
    keyId: process.env.RAZORPAY_KEY_ID,
  });
});

// @desc    Verify Razorpay payment
// @route   POST /api/payments/razorpay/verify
// @access  Private
const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const crypto = require('crypto');
  const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  const sign = razorpay_order_id + '|' + razorpay_payment_id;
  const expectedSign = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(sign)
    .digest('hex');

  if (razorpay_signature !== expectedSign) {
    res.status(400);
    throw new Error('Invalid payment signature');
  }

  const booking = await Booking.findById(bookingId);
  await ensureBookingCanBePaid(booking, req.user._id, res);

  await confirmBookingAfterPayment(booking, {
    method: 'razorpay',
    status: 'paid',
    transactionId: razorpay_payment_id,
    paidAt: new Date(),
  }, res);

  res.json({ success: true, message: 'Payment verified. Booking confirmed!', booking });
});

module.exports = {
  createStripePaymentIntent,
  confirmStripePayment,
  createRazorpayOrder,
  verifyRazorpayPayment,
};
