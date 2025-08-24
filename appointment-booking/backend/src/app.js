const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();
const app = express();

// Add error handlers to catch any issues
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

// Test endpoint
app.get('/test', (req, res) => {
  res.json({ message: 'Test endpoint is working' });
});

// Register endpoint
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    
    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }
    
    // Hash password and create user
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: 'Patient' }
    });
    
    res.json({ 
      message: 'User created successfully', 
      user: { id: user.id, name: user.name, email: user.email, role: user.role } 
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    
    // Find user
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Check password
    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    res.json({ 
      message: 'Login successful', 
      user: { id: user.id, name: user.name, email: user.email, role: user.role } 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// Get available slots
app.get('/api/slots', async (req, res) => {
  try {
    const { from, to } = req.query;
    
    if (!from || !to) {
      return res.status(400).json({ error: 'From and to dates are required' });
    }

    const startDate = new Date(from);
    const endDate = new Date(to);
    endDate.setHours(23, 59, 59, 999);

    // Get all slots within date range that are not booked
    const availableSlots = await prisma.slot.findMany({
      where: {
        startAt: {
          gte: startDate,
          lte: endDate
        },
        bookings: {
          none: {} // Only slots without bookings
        }
      },
      orderBy: {
        startAt: 'asc'
      }
    });

    res.json(availableSlots);
  } catch (error) {
    console.error('Slots error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Book a slot
app.post('/api/book', async (req, res) => {
  try {
    const { slotId } = req.body;
    const userId = 1; // For now, hardcode user ID - we'll add auth later

    if (!slotId) {
      return res.status(400).json({ error: 'Slot ID is required' });
    }

    // Check if slot exists
    const slot = await prisma.slot.findUnique({ where: { id: parseInt(slotId) } });
    if (!slot) {
      return res.status(404).json({ error: 'Slot not found' });
    }

    // Check if slot is already booked
    const existingBooking = await prisma.booking.findUnique({
      where: { slotId: parseInt(slotId) }
    });

    if (existingBooking) {
      return res.status(409).json({ error: 'This slot is already booked' });
    }

    // Create booking
    const booking = await prisma.booking.create({
      data: {
        userId: parseInt(userId),
        slotId: parseInt(slotId)
      },
      include: {
        slot: true
      }
    });

    res.status(201).json(booking);
  } catch (error) {
    console.error('Booking error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's bookings
app.get('/api/my-bookings', async (req, res) => {
  try {
    const userId = 1; // For now, hardcode user ID

    const bookings = await prisma.booking.findMany({
      where: { userId: parseInt(userId) },
      include: {
        slot: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(bookings);
  } catch (error) {
    console.error('My bookings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all bookings (admin only)
app.get('/api/all-bookings', async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        slot: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(bookings);
  } catch (error) {
    console.error('All bookings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate slots for the next 7 days
async function generateSlots() {
  try {
    console.log('Generating slots for the next 7 days...');
    
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today
    
    // Create slots for each day from today to 6 days from now (7 days total)
    for (let i = 0; i < 7; i++) {
      const currentDate = new Date(today);
      currentDate.setDate(today.getDate() + i);
      
      // Check if slots already exist for this date
      const startOfDay = new Date(currentDate);
      startOfDay.setHours(0, 0, 0, 0);
      
      const endOfDay = new Date(currentDate);
      endOfDay.setHours(23, 59, 59, 999);
      
      const existingSlots = await prisma.slot.findMany({
        where: {
          startAt: {
            gte: startOfDay,
            lte: endOfDay
          }
        }
      });

      if (existingSlots.length === 0) {
        console.log(`Creating slots for ${currentDate.toDateString()}`);
        
        // Create slots from 9:00 to 17:00 in 30-minute intervals
        for (let hour = 9; hour < 17; hour++) {
          for (let minute = 0; minute < 60; minute += 30) {
            const startAt = new Date(currentDate);
            startAt.setHours(hour, minute, 0, 0);
            
            const endAt = new Date(startAt);
            endAt.setMinutes(startAt.getMinutes() + 30);
            
            await prisma.slot.create({
              data: { startAt, endAt }
            });
          }
        }
      }
    }
    
    console.log('Slots generation completed');
  } catch (error) {
    console.error('Error generating slots:', error);
  }
}
// Initialize admin user and slots
async function initializeData() {
  try {
    console.log('Initializing data...');
    
    // Initialize admin
    const adminEmail = 'admin@example.com';
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash('Password!', 12);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: adminEmail,
          passwordHash,
          role: 'Admin'
        }
      });
      console.log('Admin user created successfully');
    } else {
      console.log('Admin user already exists');
    }
    
    // Generate slots
    await generateSlots();
    
  } catch (error) {
    console.error('Error initializing data:', error);
  }
}

// Initialize admin user (simplified)
async function initializeAdmin() {
  try {
    console.log('Initializing admin user...');
    
    const adminEmail = 'admin@example.com';
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash('Password!', 12);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: adminEmail,
          passwordHash,
          role: 'Admin'
        }
      });
      console.log('Admin user created successfully');
    } else {
      console.log('Admin user already exists');
    }
  } catch (error) {
    console.error('Error initializing admin:', error);
  }
}

// Start server
const PORT = process.env.PORT || 3001;

// Start the server without async initialization
const server = app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Test endpoint: http://localhost:${PORT}/test`);
});

// Initialize admin after server starts (non-blocking)
setTimeout(() => {
  initializeData().catch(console.error);
}, 1000);

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});