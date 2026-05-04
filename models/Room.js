const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room name is required'],
      trim: true,
      maxlength: [100, 'Room name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Room description is required'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: [0, 'Price cannot be negative'],
    },
    location: {
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      country: { type: String, required: true, default: 'India' },
      zipCode: String,
      coordinates: {
        lat: Number,
        lng: Number,
      },
    },
    roomType: {
      type: String,
      required: true,
      enum: ['single', 'double', 'suite', 'deluxe', 'penthouse', 'studio'],
    },
    capacity: {
      adults: { type: Number, required: true, min: 1 },
      children: { type: Number, default: 0 },
    },
    amenities: [
      {
        type: String,
        enum: [
          'wifi', 'ac', 'tv', 'parking', 'pool', 'gym', 'spa', 'restaurant',
          'bar', 'laundry', 'kitchen', 'balcony', 'sea_view', 'mountain_view',
          'breakfast', 'pet_friendly', 'smoking_allowed',
        ],
      },
    ],
    images: [
      {
        public_id: String,
        url: { type: String, required: true },
        caption: String,
      },
    ],
    ratings: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0 },
    },
    reviews: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        name: String,
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isAvailable: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    floor: Number,
    roomNumber: String,
    size: Number, // in sq ft
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Index for search & filter
roomSchema.index({ 'location.city': 1, pricePerNight: 1 });
roomSchema.index({ roomType: 1, isAvailable: 1 });
roomSchema.index({ name: 'text', 'location.city': 'text', description: 'text' });

// Update average rating when reviews change
roomSchema.methods.updateRating = function () {
  if (this.reviews.length === 0) {
    this.ratings = { average: 0, count: 0 };
  } else {
    const sum = this.reviews.reduce((acc, r) => acc + r.rating, 0);
    this.ratings = {
      average: Math.round((sum / this.reviews.length) * 10) / 10,
      count: this.reviews.length,
    };
  }
};

module.exports = mongoose.model('Room', roomSchema);