const express = require('express');
const router = express.Router();
const {
  getRooms, getRoom, checkAvailability, getFeaturedRooms, getCities,
  addReview, createRoom, updateRoom, deleteRoom,
} = require('../controllers/Roomcontroller');
const { protect, adminOnly } = require('../middleware/Authmiddleware');

// Public routes
router.get('/', getRooms);
router.get('/featured', getFeaturedRooms);
router.get('/cities', getCities);
router.get('/:id', getRoom);
router.get('/:id/availability', checkAvailability);

// Protected routes
router.post('/:id/reviews', protect, addReview);

// Admin routes
router.post('/', protect, adminOnly, createRoom);
router.put('/:id', protect, adminOnly, updateRoom);
router.delete('/:id', protect, adminOnly, deleteRoom);

module.exports = router;
