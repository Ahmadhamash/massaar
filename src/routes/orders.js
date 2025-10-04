const express = require('express');
const { body } = require('express-validator');
const {
  createOrder,
  getUserOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getAllOrders
} = require('../controllers/orderController');
const auth = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');

const router = express.Router();

// User routes
router.post('/', auth, [
  body('packageId').notEmpty().withMessage('معرف الباقة مطلوب'),
  body('packageId').isMongoId().withMessage('معرف الباقة غير صحيح')
], createOrder);

router.get('/my-orders', auth, getUserOrders);
router.get('/:id', auth, getOrder);
router.put('/:id/cancel', auth, cancelOrder);

// Admin routes
router.get('/', adminAuth, getAllOrders);
router.put('/:id/status', adminAuth, updateOrderStatus);

module.exports = router;