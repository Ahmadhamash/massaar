const Order = require('../models/Order');
const Package = require('../models/Package');
const User = require('../models/User');
const Mentor = require('../models/Mentor');
const { validationResult } = require('express-validator');
const { sendOrderConfirmation } = require('../utils/emailService');

// Create order
const createOrder = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'بيانات غير صحيحة', 
        errors: errors.array() 
      });
    }

    const { packageId, mentorId, notes } = req.body;
    const userId = req.user.id;

    // Check if package exists
    const package = await Package.findById(packageId);
    if (!package) {
      return res.status(404).json({ message: 'الباقة غير موجودة' });
    }

    // Check if mentor exists (if provided)
    if (mentorId) {
      const mentor = await Mentor.findById(mentorId);
      if (!mentor) {
        return res.status(404).json({ message: 'المرشد غير موجود' });
      }
    }

    // Create order
    const order = await Order.create({
      user: userId,
      package: packageId,
      mentor: mentorId,
      totalAmount: package.price,
      notes
    });

    // Populate order
    const populatedOrder = await Order.findById(order._id)
      .populate('package', 'name price')
      .populate('mentor', 'name title')
      .populate('user', 'name email');

    // Update package order count
    await Package.findByIdAndUpdate(packageId, {
      $inc: { orderCount: 1 }
    });

    // Update user orders
    await User.findByIdAndUpdate(userId, {
      $push: { orders: order._id }
    });

    // Send confirmation email
    await sendOrderConfirmation(populatedOrder);

    res.status(201).json({
      success: true,
      message: 'تم إنشاء الطلب بنجاح',
      order: populatedOrder
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في إنشاء الطلب' });
  }
};

// Get user orders
const getUserOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id })
      .populate('package', 'name price features')
      .populate('mentor', 'name title avatar')
      .populate('sessions')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      orders
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الطلبات' });
  }
};

// Get order by ID
const getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('package', 'name price features')
      .populate('mentor', 'name title avatar email')
      .populate('user', 'name email')
      .populate('sessions');

    if (!order) {
      return res.status(404).json({ message: 'الطلب غير موجود' });
    }

    // Check if user owns this order or is admin
    if (order.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'غير مخول للوصول لهذا الطلب' });
    }

    res.json({
      success: true,
      order
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الطلب' });
  }
};

// Update order status (Admin only)
const updateOrderStatus = async (req, res) => {
  try {
    const { status, paymentStatus } = req.body;

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status, paymentStatus },
      { new: true, runValidators: true }
    ).populate('user', 'name email');

    if (!order) {
      return res.status(404).json({ message: 'الطلب غير موجود' });
    }

    res.json({
      success: true,
      message: 'تم تحديث حالة الطلب بنجاح',
      order
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في تحديث الطلب' });
  }
};

// Cancel order
const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'الطلب غير موجود' });
    }

    // Check if user owns this order
    if (order.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'غير مخول لإلغاء هذا الطلب' });
    }

    // Check if order can be cancelled
    if (order.status === 'completed' || order.status === 'cancelled') {
      return res.status(400).json({ message: 'لا يمكن إلغاء هذا الطلب' });
    }

    order.status = 'cancelled';
    await order.save();

    res.json({
      success: true,
      message: 'تم إلغاء الطلب بنجاح',
      order
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في إلغاء الطلب' });
  }
};

// Get all orders (Admin only)
const getAllOrders = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;

    const orders = await Order.find(filter)
      .populate('user', 'name email')
      .populate('package', 'name price')
      .populate('mentor', 'name title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments(filter);

    res.json({
      success: true,
      orders,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الطلبات' });
  }
};

module.exports = {
  createOrder,
  getUserOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getAllOrders
};