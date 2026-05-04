const express = require('express');
const router = express.Router();
const { getDashboardStats, getAllUsers, toggleUserStatus } = require('../controllers/Admincontroller');
const { getAllBookings, updateBookingStatus } = require('../controllers/Bookingcontroller');
const { getAllRoomsAdmin } = require('../controllers/Roomcontroller');
const { protect, adminOnly } = require('../middleware/Authmiddleware');

router.use(protect, adminOnly); // All admin routes require admin role

router.get('/dashboard', getDashboardStats);
router.get('/users', getAllUsers);
router.put('/users/:id/toggle', toggleUserStatus);
router.get('/rooms', getAllRoomsAdmin);
router.get('/bookings', getAllBookings);
router.put('/bookings/:id/status', updateBookingStatus);

module.exports = router;
