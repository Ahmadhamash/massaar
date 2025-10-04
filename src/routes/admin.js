const express = require('express');
const {
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  deleteUser,
  getAnalytics
} = require('../controllers/adminController');
const {
  getPackages,
  createPackage,
  updatePackage,
  deletePackage
} = require('../controllers/packageController');
const {
  getMentors,
  createMentor,
  updateMentor,
  deleteMentor
} = require('../controllers/mentorController');
const { getAllOrders } = require('../controllers/orderController');
const { getAllSessions } = require('../controllers/sessionController');
const adminAuth = require('../middleware/adminAuth');
const { body } = require('express-validator');

const router = express.Router();

// Dashboard
router.get('/dashboard', adminAuth, getDashboardStats);
router.get('/analytics', adminAuth, getAnalytics);

// Users management
router.get('/users', adminAuth, getAllUsers);
router.put('/users/:id/status', adminAuth, updateUserStatus);
router.delete('/users/:id', adminAuth, deleteUser);

// Packages management
router.get('/packages', adminAuth, getPackages);
router.post('/packages', adminAuth, [
  body('name').notEmpty().withMessage('اسم الباقة مطلوب'),
  body('price').isNumeric().withMessage('السعر يجب أن يكون رقم'),
  body('category').isIn(['student', 'graduate', 'professional']).withMessage('فئة الباقة غير صحيحة')
], createPackage);
router.put('/packages/:id', adminAuth, updatePackage);
router.delete('/packages/:id', adminAuth, deletePackage);

// Mentors management
router.get('/mentors', adminAuth, getMentors);
router.post('/mentors', adminAuth, [
  body('name').notEmpty().withMessage('اسم المرشد مطلوب'),
  body('email').isEmail().withMessage('البريد الإلكتروني غير صحيح'),
  body('title').notEmpty().withMessage('المسمى الوظيفي مطلوب')
], createMentor);
router.put('/mentors/:id', adminAuth, updateMentor);
router.delete('/mentors/:id', adminAuth, deleteMentor);

// Orders management
router.get('/orders', adminAuth, getAllOrders);

// Sessions management
router.get('/sessions', adminAuth, getAllSessions);

module.exports = router;