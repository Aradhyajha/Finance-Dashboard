const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const recordController = require('../controllers/recordController');
const dashboardController = require('../controllers/dashboardController');

const { authenticate, requireViewer, requireAnalyst, requireAdmin } = require('../middleware/auth');
const { auditLog } = require('../middleware/audit');
const {
  validate,
  loginValidators, registerValidators, updateUserValidators,
  createRecordValidators, updateRecordValidators, recordFilterValidators,
  idParamValidator
} = require('../middleware/validators');

// ─── Health Check ────────────────────────────────────────
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Finance Dashboard API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ─── Auth Routes ─────────────────────────────────────────
router.post('/auth/login', loginValidators, validate, authController.login);
router.post('/auth/register', authenticate, requireAdmin, registerValidators, validate, authController.register);
router.post('/auth/refresh', authController.refresh);
router.post('/auth/logout', authenticate, authController.logout);
router.get('/auth/me', authenticate, authController.me);

// ─── User Routes ─────────────────────────────────────────
// Admin: full user management
router.get('/users', authenticate, requireAdmin, userController.getAll);
router.get('/users/:id', authenticate, requireAdmin, idParamValidator, validate, userController.getById);
router.patch('/users/:id', authenticate, requireAdmin, idParamValidator, updateUserValidators, validate,
  auditLog('UPDATE_USER', 'users'), userController.update);
router.get('/users/:id/activity', authenticate, idParamValidator, validate, userController.getActivity);

// Self-service
router.patch('/me/password', authenticate, userController.changePassword);
router.get('/me/activity', authenticate, userController.getActivity);

// ─── Financial Records Routes ─────────────────────────────
// All authenticated users can view records
router.get('/records', authenticate, requireViewer, recordFilterValidators, validate, recordController.getAll);
router.get('/records/categories', authenticate, requireViewer, recordController.getCategories);
router.get('/records/:id', authenticate, requireViewer, idParamValidator, validate, recordController.getById);

// Only admins can create/update/delete
router.post('/records', authenticate, requireAdmin, createRecordValidators, validate,
  auditLog('CREATE_RECORD', 'financial_records'), recordController.create);
router.patch('/records/:id', authenticate, requireAdmin, idParamValidator, updateRecordValidators, validate,
  auditLog('UPDATE_RECORD', 'financial_records'), recordController.update);
router.delete('/records/:id', authenticate, requireAdmin, idParamValidator, validate,
  auditLog('DELETE_RECORD', 'financial_records'), recordController.delete);
router.post('/records/:id/restore', authenticate, requireAdmin, idParamValidator, validate,
  auditLog('RESTORE_RECORD', 'financial_records'), recordController.restore);

// ─── Dashboard Routes ─────────────────────────────────────
// Viewers and above can see dashboard
router.get('/dashboard/summary', authenticate, requireViewer, dashboardController.getSummary);
router.get('/dashboard/recent-activity', authenticate, requireViewer, dashboardController.getRecentActivity);

// Analysts and admins can see deeper analytics
router.get('/dashboard/categories', authenticate, requireAnalyst, dashboardController.getCategoryBreakdown);
router.get('/dashboard/top-categories', authenticate, requireAnalyst, dashboardController.getTopCategories);
router.get('/dashboard/trends/monthly', authenticate, requireAnalyst, dashboardController.getMonthlyTrends);
router.get('/dashboard/trends/weekly', authenticate, requireAnalyst, dashboardController.getWeeklyTrends);
router.get('/dashboard/forecast', authenticate, requireAnalyst, dashboardController.getCashFlowForecast);

// ─── 404 Handler ─────────────────────────────────────────
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
