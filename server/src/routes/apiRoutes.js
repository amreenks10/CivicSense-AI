const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

const complaintController = require('../controllers/complaintController');
const adminController = require('../controllers/adminController');
const authController = require('../controllers/authController');
const { optionalAuth, requireAuth, requireStaff } = require('../middleware/auth');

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

// Accounts
router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);
router.get('/auth/me', requireAuth, authController.me);

// Citizen Complaints Routes (signed-in citizens only)
router.post('/complaints', requireAuth, upload.single('image'), complaintController.createComplaint);
router.get('/my/reports', requireAuth, complaintController.getMyReports);
router.delete('/my/reports/:id', requireAuth, complaintController.deleteMyReport);
router.get('/complaints', requireStaff, complaintController.getAllComplaints);

// Public citizen routes
router.get('/nearby', adminController.getNearby);
router.get('/track/:ticketNumber', adminController.trackTicket);
router.post('/track/:ticketNumber/confirm', adminController.confirmTicket);

// Admin & Dispatcher Routes
// Ticket list, heatmap and analytics are public (they power the Impact page); actions are staff-only.
router.get('/admin/tickets', optionalAuth, adminController.getMasterTickets);
router.get('/admin/heatmap', adminController.getHeatmapData);
router.post('/admin/assign-crew', requireStaff, adminController.assignCrew);
router.post('/admin/resolve', requireStaff, adminController.resolveTicket);
router.post('/admin/optimize-route', requireStaff, adminController.optimizeRoute);
router.get('/admin/analytics', adminController.getAnalyticsSummary);

module.exports = router;
