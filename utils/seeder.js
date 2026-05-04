const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const User = require('../models/User');
const Room = require('../models/Room');
const Booking = require('../models/Booking');

const seedData = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected for seeding...');

  // Clear existing data
  await Promise.all([User.deleteMany(), Room.deleteMany(), Booking.deleteMany()]);
  console.log('Cleared existing data');

  // Create users
  const admin = await User.create({
    name: 'Admin User',
    email: 'admin@roombooking.com',
    password: 'admin123',
    role: 'admin',
    phone: '9876543210',
  });

  const user1 = await User.create({
    name: 'Arjun Sharma',
    email: 'arjun@example.com',
    password: 'user123',
    phone: '9876543211',
  });

  const user2 = await User.create({
    name: 'Priya Patel',
    email: 'priya@example.com',
    password: 'user123',
    phone: '9876543212',
  });

  console.log('Users created');

  // Create rooms
  const rooms = await Room.insertMany([
    {
      name: 'Oceanview Deluxe Suite',
      description: 'A stunning sea-facing suite with panoramic ocean views, premium furnishings, and a private balcony. Perfect for couples seeking a romantic getaway.',
      pricePerNight: 8500,
      location: { address: '12 Marine Drive', city: 'Mumbai', state: 'Maharashtra', country: 'India', zipCode: '400020' },
      roomType: 'suite',
      capacity: { adults: 2, children: 1 },
      amenities: ['wifi', 'ac', 'tv', 'balcony', 'sea_view', 'breakfast', 'parking'],
      images: [
        { url: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=800', caption: 'Room View' },
        { url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800', caption: 'Bathroom' },
      ],
      isFeatured: true,
      ratings: { average: 4.8, count: 24 },
      createdBy: admin._id,
    },
    {
      name: 'Heritage Haveli Room',
      description: 'Experience royal Rajasthani hospitality in this beautifully decorated haveli-style room with traditional artwork and modern comforts.',
      pricePerNight: 5500,
      location: { address: 'Johari Bazaar', city: 'Jaipur', state: 'Rajasthan', country: 'India', zipCode: '302003' },
      roomType: 'deluxe',
      capacity: { adults: 2, children: 0 },
      amenities: ['wifi', 'ac', 'tv', 'breakfast', 'parking', 'pool'],
      images: [
        { url: 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?w=800', caption: 'Room' },
        { url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=800', caption: 'Pool' },
      ],
      isFeatured: true,
      ratings: { average: 4.6, count: 18 },
      createdBy: admin._id,
    },
    {
      name: 'Mountain Retreat Cottage',
      description: 'Nestled in the Himalayan foothills, this cozy cottage offers breathtaking mountain views, fresh air, and a peaceful escape from city life.',
      pricePerNight: 4200,
      location: { address: 'Mall Road', city: 'Shimla', state: 'Himachal Pradesh', country: 'India', zipCode: '171001' },
      roomType: 'double',
      capacity: { adults: 2, children: 2 },
      amenities: ['wifi', 'tv', 'balcony', 'mountain_view', 'parking', 'kitchen'],
      images: [
        { url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800', caption: 'Cottage' },
      ],
      isFeatured: true,
      ratings: { average: 4.5, count: 31 },
      createdBy: admin._id,
    },
    {
      name: 'Backwater Houseboat Suite',
      description: 'Float on the serene backwaters of Kerala in this luxurious houseboat suite. Enjoy the lush green scenery, fresh seafood, and complete tranquility.',
      pricePerNight: 12000,
      location: { address: 'Alappuzha Backwaters', city: 'Alleppey', state: 'Kerala', country: 'India', zipCode: '688001' },
      roomType: 'penthouse',
      capacity: { adults: 4, children: 2 },
      amenities: ['wifi', 'ac', 'tv', 'breakfast', 'sea_view', 'restaurant'],
      images: [
        { url: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=800', caption: 'Houseboat' },
      ],
      isFeatured: true,
      ratings: { average: 4.9, count: 15 },
      createdBy: admin._id,
    },
    {
      name: 'City Center Studio',
      description: 'Modern studio apartment in the heart of Bangalore. Ideal for business travelers with high-speed internet, workspace, and easy access to tech parks.',
      pricePerNight: 2800,
      location: { address: 'MG Road', city: 'Bangalore', state: 'Karnataka', country: 'India', zipCode: '560001' },
      roomType: 'studio',
      capacity: { adults: 1, children: 0 },
      amenities: ['wifi', 'ac', 'tv', 'gym', 'parking', 'laundry'],
      images: [
        { url: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800', caption: 'Studio' },
      ],
      ratings: { average: 4.2, count: 42 },
      createdBy: admin._id,
    },
    {
      name: 'Goa Beach Villa',
      description: 'Steps from the beach, this bright villa features a private pool, outdoor shower, and all the amenities for the perfect Goa holiday.',
      pricePerNight: 9800,
      location: { address: 'Calangute Beach Road', city: 'Goa', state: 'Goa', country: 'India', zipCode: '403516' },
      roomType: 'suite',
      capacity: { adults: 4, children: 2 },
      amenities: ['wifi', 'ac', 'tv', 'pool', 'sea_view', 'parking', 'breakfast', 'bar'],
      images: [
        { url: 'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?w=800', caption: 'Villa' },
      ],
      isFeatured: true,
      ratings: { average: 4.7, count: 28 },
      createdBy: admin._id,
    },
  ]);

  console.log(`Created ${rooms.length} rooms`);

  // Create a sample confirmed booking
  await Booking.create({
    user: user1._id,
    room: rooms[0]._id,
    checkIn: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    checkOut: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    guests: { adults: 2 },
    nights: 3,
    pricing: {
      pricePerNight: 8500,
      subtotal: 25500,
      taxes: 4590,
      fees: 500,
      total: 30590,
    },
    status: 'confirmed',
    payment: { method: 'stripe', status: 'paid', transactionId: 'pi_test_sample', paidAt: new Date() },
  });

  console.log('Sample booking created');
  console.log('\n✅ Seeding complete!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Admin Login:  admin@roombooking.com / admin123');
  console.log('User Login:   arjun@example.com / user123');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await mongoose.disconnect();
  process.exit(0);
};

seedData().catch((err) => {
  console.error('Seeding error:', err);
  process.exit(1);
});
