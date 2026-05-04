const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Room = require('../models/Room');
const Booking = require('../models/Booking');

// @desc    Get dashboard statistics
// @route   GET /api/admin/dashboard
// @access  Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  const today = new Date();
  const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);

  // Parallel queries for performance
  const [
    totalUsers,
    totalRooms,
    totalBookings,
    activeBookings,
    revenueData,
    lastMonthRevenue,
    recentBookings,
    bookingsByStatus,
    monthlyRevenue,
  ] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Room.countDocuments(),
    Booking.countDocuments(),
    Booking.countDocuments({ status: { $in: ['confirmed', 'checked_in'] } }),
    Booking.aggregate([
      { $match: { 'payment.status': 'paid', createdAt: { $gte: thisMonthStart } } },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } },
    ]),
    Booking.aggregate([
      { $match: { 'payment.status': 'paid', createdAt: { $gte: lastMonthStart, $lte: lastMonthEnd } } },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } },
    ]),
    Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('user', 'name email')
      .populate('room', 'name'),
    Booking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    // Monthly revenue for last 6 months
    Booking.aggregate([
      {
        $match: {
          'payment.status': 'paid',
          createdAt: { $gte: new Date(today.getFullYear(), today.getMonth() - 5, 1) },
        },
      },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          revenue: { $sum: '$pricing.total' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
  ]);

  const thisMonthRevenue = revenueData[0]?.total || 0;
  const prevMonthRevenue = lastMonthRevenue[0]?.total || 0;
  const revenueGrowth = prevMonthRevenue
    ? (((thisMonthRevenue - prevMonthRevenue) / prevMonthRevenue) * 100).toFixed(1)
    : 100;

  // Format monthly revenue for chart
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenueChart = monthlyRevenue.map((item) => ({
    month: months[item._id.month - 1],
    revenue: item.revenue,
    bookings: item.bookings,
  }));

  const statusMap = {};
  bookingsByStatus.forEach((s) => (statusMap[s._id] = s.count));

  res.json({
    success: true,
    stats: {
      totalUsers,
      totalRooms,
      totalBookings,
      activeBookings,
      thisMonthRevenue,
      revenueGrowth: Number(revenueGrowth),
    },
    bookingsByStatus: statusMap,
    recentBookings,
    revenueChart,
  });
});

// @desc    Get all users (admin)
// @route   GET /api/admin/users
// @access  Admin
const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, search, role } = req.query;
  const query = {};
  if (role) query.role = role;
  if (search) query.$or = [
    { name: new RegExp(search, 'i') },
    { email: new RegExp(search, 'i') },
  ];

  const skip = (Number(page) - 1) * Number(limit);
  const [users, total] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    User.countDocuments(query),
  ]);

  res.json({
    success: true,
    users,
    pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
  });
});

// @desc    Toggle user active status
// @route   PUT /api/admin/users/:id/toggle
// @access  Admin
const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  if (user.role === 'admin') {
    res.status(400);
    throw new Error('Cannot deactivate admin accounts');
  }
  user.isActive = !user.isActive;
  await user.save();
  res.json({ success: true, message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`, user });
});

module.exports = { getDashboardStats, getAllUsers, toggleUserStatus };