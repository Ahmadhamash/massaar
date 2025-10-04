const Session = require('../models/Session');
const Order = require('../models/Order');
const Mentor = require('../models/Mentor');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const { sendSessionReminder } = require('../utils/emailService');

// Create session
const createSession = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'بيانات غير صحيحة', 
        errors: errors.array() 
      });
    }

    const { orderId, mentorId, scheduledDate, duration } = req.body;

    // Check if order exists and belongs to user
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'الطلب غير موجود' });
    }

    if (order.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'غير مخول لحجز جلسة لهذا الطلب' });
    }

    // Check if mentor exists
    const mentor = await Mentor.findById(mentorId);
    if (!mentor) {
      return res.status(404).json({ message: 'المرشد غير موجود' });
    }

    // Create session
    const session = await Session.create({
      user: req.user.id,
      mentor: mentorId,
      order: orderId,
      scheduledDate: new Date(scheduledDate),
      duration: duration || 60,
      meetingLink: `https://meet.masar.com/session-${Date.now()}`
    });

    // Update order sessions
    await Order.findByIdAndUpdate(orderId, {
      $push: { sessions: session._id }
    });

    // Update user sessions
    await User.findByIdAndUpdate(req.user.id, {
      $push: { sessions: session._id }
    });

    // Update mentor sessions
    await Mentor.findByIdAndUpdate(mentorId, {
      $push: { sessions: session._id },
      $inc: { sessionsCount: 1 }
    });

    const populatedSession = await Session.findById(session._id)
      .populate('mentor', 'name title avatar')
      .populate('user', 'name email');

    // Send reminder email
    await sendSessionReminder(populatedSession);

    res.status(201).json({
      success: true,
      message: 'تم حجز الجلسة بنجاح',
      session: populatedSession
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في حجز الجلسة' });
  }
};

// Get user sessions
const getUserSessions = async (req, res) => {
  try {
    const sessions = await Session.find({ user: req.user.id })
      .populate('mentor', 'name title avatar')
      .populate('order', 'status')
      .sort({ scheduledDate: -1 });

    res.json({
      success: true,
      sessions
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الجلسات' });
  }
};

// Get session by ID
const getSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id)
      .populate('mentor', 'name title avatar email')
      .populate('user', 'name email')
      .populate('order', 'status package');

    if (!session) {
      return res.status(404).json({ message: 'الجلسة غير موجودة' });
    }

    // Check if user owns this session or is admin
    if (session.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'غير مخول للوصول لهذه الجلسة' });
    }

    res.json({
      success: true,
      session
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الجلسة' });
  }
};

// Update session status
const updateSessionStatus = async (req, res) => {
  try {
    const { status, mentorNotes, rating } = req.body;

    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'الجلسة غير موجودة' });
    }

    // Update session
    session.status = status;
    if (mentorNotes) session.notes.mentorNotes = mentorNotes;
    if (rating) session.rating = rating;

    await session.save();

    res.json({
      success: true,
      message: 'تم تحديث حالة الجلسة بنجاح',
      session
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في تحديث الجلسة' });
  }
};

// Add user feedback
const addUserFeedback = async (req, res) => {
  try {
    const { feedback, rating } = req.body;

    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'الجلسة غير موجودة' });
    }

    // Check if user owns this session
    if (session.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'غير مخول لإضافة تقييم لهذه الجلسة' });
    }

    session.notes.userFeedback = feedback;
    session.rating = rating;
    await session.save();

    // Update mentor rating
    const mentorSessions = await Session.find({ 
      mentor: session.mentor, 
      rating: { $exists: true, $ne: null } 
    });

    const avgRating = mentorSessions.reduce((sum, s) => sum + s.rating, 0) / mentorSessions.length;
    await Mentor.findByIdAndUpdate(session.mentor, { rating: avgRating });

    res.json({
      success: true,
      message: 'تم إضافة التقييم بنجاح',
      session
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في إضافة التقييم' });
  }
};

// Cancel session
const cancelSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'الجلسة غير موجودة' });
    }

    // Check if user owns this session
    if (session.user.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'غير مخول لإلغاء هذه الجلسة' });
    }

    // Check if session can be cancelled
    if (session.status === 'completed' || session.status === 'cancelled') {
      return res.status(400).json({ message: 'لا يمكن إلغاء هذه الجلسة' });
    }

    session.status = 'cancelled';
    await session.save();

    res.json({
      success: true,
      message: 'تم إلغاء الجلسة بنجاح',
      session
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في إلغاء الجلسة' });
  }
};

// Get all sessions (Admin only)
const getAllSessions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.mentor) filter.mentor = req.query.mentor;

    const sessions = await Session.find(filter)
      .populate('user', 'name email')
      .populate('mentor', 'name title')
      .populate('order', 'status')
      .sort({ scheduledDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Session.countDocuments(filter);

    res.json({
      success: true,
      sessions,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الجلسات' });
  }
};

module.exports = {
  createSession,
  getUserSessions,
  getSession,
  updateSessionStatus,
  addUserFeedback,
  cancelSession,
  getAllSessions
};