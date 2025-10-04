const express = require('express');
const { body } = require('express-validator');
const {
  createSession,
  getUserSessions,
  getSession,
  updateSessionStatus,
  addUserFeedback,
  cancelSession,
  getAllSessions
} = require('../controllers/sessionController');
const auth = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

// User routes
router.post('/', auth, [
  body('orderId').notEmpty().withMessage('معرف الطلب مطلوب'),
  body('mentorId').notEmpty().withMessage('معرف المرشد مطلوب'),
  body('scheduledDate').isISO8601().withMessage('تاريخ الجلسة غير صحيح')
], createSession);

router.get('/my-sessions', auth, getUserSessions);
router.get('/:id', auth, getSession);
router.put('/:id/feedback', auth, [
  body('feedback').notEmpty().withMessage('التقييم مطلوب'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('التقييم يجب أن يكون بين 1 و 5')
], addUserFeedback);
router.put('/:id/cancel', auth, cancelSession);

// Admin routes
router.get('/', adminAuth, getAllSessions);
router.put('/:id/status', adminAuth, updateSessionStatus);

module.exports = router;