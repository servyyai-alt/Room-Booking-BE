const express = require('express');
const router = express.Router();
const { updateProfile, uploadAvatar } = require('../controllers/Usercontroller');
const { protect } = require('../middleware/Authmiddleware');

router.use(protect);
router.put('/profile', updateProfile);
router.put('/avatar', uploadAvatar);

module.exports = router;
