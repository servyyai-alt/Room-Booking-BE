const express = require('express');
const router = express.Router();
const {
  createStripePaymentIntent, confirmStripePayment,
  createRazorpayOrder, verifyRazorpayPayment,
} = require('../controllers/Paymentcontroller');
const { protect } = require('../middleware/Authmiddleware');

router.use(protect);

// Stripe
router.post('/stripe/create-intent', createStripePaymentIntent);
router.post('/stripe/confirm', confirmStripePayment);

// Razorpay
router.post('/razorpay/create-order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);

module.exports = router;
