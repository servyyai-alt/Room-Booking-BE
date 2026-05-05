const asyncHandler = require('express-async-handler');
const Booking = require('../models/Booking');
const Room = require('../models/Room');

// Calculate nights between dates
const calcNights = (checkIn, checkOut) => {
  const diff = new Date(checkOut) - new Date(checkIn);
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
};

// Check for date overlap with existing bookings
const hasDateConflict = async (roomId, checkIn, checkOut, excludeBookingId = null) => {
  const query = {
    room: roomId,
    status: { $in: ['confirmed', 'checked_in'] },
    $or: [{ checkIn: { $lt: new Date(checkOut) }, checkOut: { $gt: new Date(checkIn) } }],
  };
  if (excludeBookingId) query._id = { $ne: excludeBookingId };
  return await Booking.findOne(query);
};

// @desc    Create new booking
// @route   POST /api/bookings
// @access  Private
const createBooking = asyncHandler(async (req, res) => {
  const { roomId, checkIn, checkOut, guests, specialRequests } = req.body;

  // Validate dates
  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (checkInDate < today) {
    res.status(400);
    throw new Error('Check-in date cannot be in the past');
  }
  if (checkOutDate <= checkInDate) {
    res.status(400);
    throw new Error('Check-out must be after check-in');
  }

  // Get room
  const room = await Room.findById(roomId);
  if (!room || !room.isAvailable) {
    res.status(404);
    throw new Error('Room not found or not available');
  }

  // Check capacity
  if (guests?.adults > room.capacity.adults) {
    res.status(400);
    throw new Error(`Room capacity exceeded. Max adults: ${room.capacity.adults}`);
  }

  // Check date conflict (PREVENT DOUBLE BOOKING)
  const conflict = await hasDateConflict(roomId, checkIn, checkOut);
  if (conflict) {
    res.status(409);
    throw new Error('Room is already booked for the selected dates');
  }

  const nights = calcNights(checkIn, checkOut);
  const subtotal = nights * room.pricePerNight;
  const taxes = Math.round(subtotal * 0.18); // 18% GST
  const fees = 500; // Service fee
  const total = subtotal + taxes + fees;

  const booking = await Booking.create({
    user: req.user._id,
    room: roomId,
    checkIn: checkInDate,
    checkOut: checkOutDate,
    guests: guests || { adults: 1, children: 0 },
    nights,
    pricing: { pricePerNight: room.pricePerNight, subtotal, taxes, fees, total },
    specialRequests,
  });

  const populatedBooking = await Booking.findById(booking._id)
    .populate('room', 'name images location pricePerNight')
    .populate('user', 'name email phone');

  res.status(201).json({
    success: true,
    message: 'Booking created. Complete payment to confirm your room for the selected dates.',
    booking: populatedBooking,
  });
});

// @desc    Get user's bookings
// @route   GET /api/bookings/my-bookings
// @access  Private
const getMyBookings = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status } = req.query;
  const query = { user: req.user._id };
  if (status) query.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [bookings, total] = await Promise.all([
    Booking.find(query)
      .populate('room', 'name images location pricePerNight roomType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Booking.countDocuments(query),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
  });
});

// @desc    Get single booking
// @route   GET /api/bookings/:id
// @access  Private
const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('room')
    .populate('user', 'name email phone');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  // Allow only booking owner or admin
  if (booking.user._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view this booking');
  }

  res.json({ success: true, booking });
});

// @desc    Cancel booking
// @route   PUT /api/bookings/:id/cancel
// @access  Private
const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  if (booking.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to cancel this booking');
  }

  if (['cancelled', 'checked_out', 'refunded'].includes(booking.status)) {
    res.status(400);
    throw new Error(`Booking is already ${booking.status}`);
  }

  // Cancellation policy: free if > 48 hours before check-in
  const hoursUntilCheckIn = (booking.checkIn - Date.now()) / (1000 * 60 * 60);
  const isRefundable = hoursUntilCheckIn > 48;

  booking.status = 'cancelled';
  booking.cancellation = {
    reason: req.body.reason || 'Cancelled by user',
    cancelledAt: new Date(),
    cancelledBy: req.user._id,
  };

  if (isRefundable && booking.payment.status === 'paid') {
    booking.payment.status = 'refunded';
    booking.status = 'refunded';
  }

  await booking.save();

  res.json({
    success: true,
    message: `Booking cancelled${isRefundable ? '. Refund will be processed in 5-7 days.' : '. No refund (less than 48 hours notice).'}`,
    booking,
  });
});

// ─── ADMIN CONTROLLERS ────────────────────────────────────────────────────────

// @desc    Get all bookings (admin)
// @route   GET /api/admin/bookings
// @access  Admin
const getAllBookings = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, status, startDate, endDate } = req.query;
  const query = {};

  if (status) query.status = status;
  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [bookings, total] = await Promise.all([
    Booking.find(query)
      .populate('room', 'name location roomType')
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Booking.countDocuments(query),
  ]);

  res.json({
    success: true,
    bookings,
    pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
  });
});

// @desc    Update booking status (admin)
// @route   PUT /api/admin/bookings/:id/status
// @access  Admin
const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const booking = await Booking.findByIdAndUpdate(
    req.params.id,
    { status },
    { new: true }
  ).populate('room user');

  if (!booking) {
    res.status(404);
    throw new Error('Booking not found');
  }

  res.json({ success: true, message: 'Booking status updated', booking });
});

module.exports = {
  createBooking,
  getMyBookings,
  getBooking,
  cancelBooking,
  getAllBookings,
  updateBookingStatus,
};
