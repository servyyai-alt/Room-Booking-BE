const express = require('express');
const router = express.Router();
const { register, login, getMe, changePassword, logout } = require('../controllers/Authcontroller');
const { protect } = require('../middleware/Authmiddleware');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/change-password', protect, changePassword);
router.post('/logout', protect, logout);

module.exports = router;
