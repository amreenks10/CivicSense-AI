const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

const complaintController = require('../controllers/complaintController');
const adminController = require('../controllers/adminController');

// Multer Storage Engine configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, 'report-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Citizen Complaints Routes
router.post('/complaints', upload.single('image'), complaintController.createComplaint);
router.get('/complaints', complaintController.getAllComplaints);

// Admin & Dispatcher Routes
router.get('/admin/tickets', adminController.getMasterTickets);
router.get('/admin/heatmap', adminController.getHeatmapData);
router.post('/admin/assign-crew', adminController.assignCrew);
router.post('/admin/optimize-route', adminController.optimizeRoute);
router.get('/admin/analytics', adminController.getAnalyticsSummary);

module.exports = router;
