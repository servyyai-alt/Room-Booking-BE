const asyncHandler = require('express-async-handler');
const Room = require('../models/Room');
const Booking = require('../models/Booking');

// @desc    Get all rooms with filters & pagination
// @route   GET /api/rooms
// @access  Public
const getRooms = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 9,
    city,
    minPrice,
    maxPrice,
    roomType,
    amenities,
    capacity,
    search,
    sortBy = 'createdAt',
    order = 'desc',
  } = req.query;

  const query = { isAvailable: true };

  // Filters
  if (city) query['location.city'] = new RegExp(city, 'i');
  if (roomType) query.roomType = roomType;
  if (minPrice || maxPrice) {
    query.pricePerNight = {};
    if (minPrice) query.pricePerNight.$gte = Number(minPrice);
    if (maxPrice) query.pricePerNight.$lte = Number(maxPrice);
  }
  if (amenities) {
    const amenityList = amenities.split(',');
    query.amenities = { $all: amenityList };
  }
  if (capacity) query['capacity.adults'] = { $gte: Number(capacity) };

  // Text search
  if (search) {
    query.$text = { $search: search };
  }

  const skip = (Number(page) - 1) * Number(limit);
  const sortOrder = order === 'asc' ? 1 : -1;
  const sortOptions = { [sortBy]: sortOrder };

  const [rooms, total] = await Promise.all([
    Room.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(Number(limit))
      .select('-reviews'),
    Room.countDocuments(query),
  ]);

  res.json({
    success: true,
    rooms,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      pages: Math.ceil(total / Number(limit)),
    },
  });
});

// @desc    Get single room
// @route   GET /api/rooms/:id
// @access  Public
const getRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id).populate('reviews.user', 'name avatar');

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  res.json({ success: true, room });
});

// @desc    Check room availability for given dates
// @route   GET /api/rooms/:id/availability
// @access  Public
const checkAvailability = asyncHandler(async (req, res) => {
  const { checkIn, checkOut } = req.query;

  if (!checkIn || !checkOut) {
    res.status(400);
    throw new Error('Check-in and check-out dates are required');
  }

  const checkInDate = new Date(checkIn);
  const checkOutDate = new Date(checkOut);

  // Find overlapping bookings
  const conflictingBooking = await Booking.findOne({
    room: req.params.id,
    status: { $in: ['confirmed', 'checked_in', 'pending'] },
    $or: [
      { checkIn: { $lt: checkOutDate }, checkOut: { $gt: checkInDate } },
    ],
  });

  res.json({
    success: true,
    available: !conflictingBooking,
    message: conflictingBooking
      ? 'Room is not available for selected dates'
      : 'Room is available',
  });
});

// @desc    Get featured rooms
// @route   GET /api/rooms/featured
// @access  Public
const getFeaturedRooms = asyncHandler(async (req, res) => {
  const rooms = await Room.find({ isFeatured: true, isAvailable: true })
    .limit(6)
    .select('-reviews');
  res.json({ success: true, rooms });
});

// @desc    Get available cities
// @route   GET /api/rooms/cities
// @access  Public
const getCities = asyncHandler(async (req, res) => {
  const cities = await Room.distinct('location.city');
  res.json({ success: true, cities });
});

// @desc    Add room review
// @route   POST /api/rooms/:id/reviews
// @access  Private
const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const room = await Room.findById(req.params.id);

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check if user already reviewed
  const alreadyReviewed = room.reviews.find(
    (r) => r.user.toString() === req.user._id.toString()
  );

  if (alreadyReviewed) {
    res.status(400);
    throw new Error('You have already reviewed this room');
  }

  // Check if user actually booked this room
  const hasBooked = await Booking.findOne({
    user: req.user._id,
    room: req.params.id,
    status: 'checked_out',
  });

  if (!hasBooked) {
    res.status(400);
    throw new Error('You can only review rooms you have stayed in');
  }

  room.reviews.push({
    user: req.user._id,
    name: req.user.name,
    rating: Number(rating),
    comment,
  });

  room.updateRating();
  await room.save();

  res.status(201).json({ success: true, message: 'Review added successfully' });
});

// ─── ADMIN CONTROLLERS ────────────────────────────────────────────────────────

// @desc    Create room
// @route   POST /api/rooms
// @access  Admin
const createRoom = asyncHandler(async (req, res) => {
  req.body.createdBy = req.user._id;
  const room = await Room.create(req.body);
  res.status(201).json({ success: true, message: 'Room created successfully', room });
});

// @desc    Update room
// @route   PUT /api/rooms/:id
// @access  Admin
const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  res.json({ success: true, message: 'Room updated successfully', room });
});

// @desc    Delete room
// @route   DELETE /api/rooms/:id
// @access  Admin
const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);

  if (!room) {
    res.status(404);
    throw new Error('Room not found');
  }

  // Check for active bookings
  const activeBookings = await Booking.countDocuments({
    room: req.params.id,
    status: { $in: ['confirmed', 'checked_in'] },
  });

  if (activeBookings > 0) {
    res.status(400);
    throw new Error(`Cannot delete room with ${activeBookings} active booking(s)`);
  }

  await room.deleteOne();
  res.json({ success: true, message: 'Room deleted successfully' });
});

// @desc    Get all rooms (admin - includes unavailable)
// @route   GET /api/admin/rooms
// @access  Admin
const getAllRoomsAdmin = asyncHandler(async (req, res) => {
  const rooms = await Room.find().sort({ createdAt: -1 });
  res.json({ success: true, rooms });
});

module.exports = {
  getRooms,
  getRoom,
  checkAvailability,
  getFeaturedRooms,
  getCities,
  addReview,
  createRoom,
  updateRoom,
  deleteRoom,
  getAllRoomsAdmin,
};