const asyncHandler = require('express-async-handler');
const User = require('../models/User');

// @desc    Update user profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, address } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name, phone, address },
    { new: true, runValidators: true }
  );

  res.json({ success: true, message: 'Profile updated successfully', user });
});

// @desc    Upload avatar
// @route   PUT /api/users/avatar
// @access  Private
const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No image provided');
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { avatar: { public_id: req.file.filename, url: req.file.path } },
    { new: true }
  );

  res.json({ success: true, message: 'Avatar updated', user });
});

module.exports = { updateProfile, uploadAvatar };