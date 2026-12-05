const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const apiRoutes = require('./routes/apiRoutes');
const { seedSampleData, useDatabase } = require('./controllers/complaintController');
const { ensureStaffAccount } = require('./controllers/authController');

const app = express();
const PORT = process.env.PORT || 5001;

// Ensure upload directory exists
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded static files
app.use('/uploads', express.static(uploadsDir));

// API Router
app.use('/api', apiRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    system: 'Civic Sense AI REST Gateway',
    timestamp: new Date()
  });
});

// Database Connection with Fallback
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/civicsense_ai';

// Don't queue queries while MongoDB is unreachable — fail fast so controllers
// fall back to the in-memory store immediately (otherwise each request hangs ~10 s).
mongoose.set('bufferCommands', false);

mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 3000 })
  .then(() => {
    console.log('[MongoDB] Connected successfully to', MONGODB_URI);
    useDatabase().catch((e) => console.warn('[MongoDB] Could not load demo tickets:', e.message));
    ensureStaffAccount();
  })
  .catch((err) => {
    console.warn('[MongoDB] Local MongoDB connection failed or offline. Operating in High-Availability In-Memory Mode:', err.message);
    seedSampleData();
    ensureStaffAccount();
  });

// Seed sample data for immediate presentation/testing readiness
seedSampleData();

app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 CIVIC SENSE AI REST API GATEWAY RUNNING ON PORT ${PORT}`);
  console.log(`- Health Check: http://localhost:${PORT}/health`);
  console.log(`- Admin Tickets: http://localhost:${PORT}/api/admin/tickets`);
  console.log(`- Heatmap Data:  http://localhost:${PORT}/api/admin/heatmap`);
  console.log(`=======================================================`);
});
