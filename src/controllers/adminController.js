const User = require('../models/User');
const Order = require('../models/Order');
const Session = require('../models/Session');
const Package = require('../models/Package');
const Mentor = require('../models/Mentor');
const HollandResult = require('../models/HollandResult');
const AiPlan = require('../models/AiPlan');

// Dashboard statistics
const getDashboardStats = async (req, res) => {
  try {
    // Basic counts
    const totalUsers = await User.countDocuments({ role: 'user' });
    const totalOrders = await Order.countDocuments();
    const totalSessions = await Session.countDocuments();
    const totalMentors = await Mentor.countDocuments();
    const totalPackages = await Package.countDocuments();

    // Revenue calculation
    const revenueData = await Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueData[0]?.total || 0;

    // Monthly stats
    const currentMonth = new Date();
    currentMonth.setDate(1);
    currentMonth.setHours(0, 0, 0, 0);

    const monthlyOrders = await Order.countDocuments({
      createdAt: { $gte: currentMonth }
    });

    const monthlyRevenue = await Order.aggregate([
      { 
        $match: { 
          createdAt: { $gte: currentMonth },
          paymentStatus: 'paid'
        } 
      },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    const monthlySessions = await Session.countDocuments({
      createdAt: { $gte: currentMonth }
    });

    // Recent activities
    const recentOrders = await Order.find()
      .populate('user', 'name')
      .populate('package', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentSessions = await Session.find()
      .populate('user', 'name')
      .populate('mentor', 'name')
      .sort({ createdAt: -1 })
      .limit(5);

    // Package popularity
    const packageStats = await Order.aggregate([
      { $group: { _id: '$package', count: { $sum: 1 } } },
      { 
        $lookup: {
          from: 'packages',
          localField: '_id',
          foreignField: '_id',
          as: 'package'
        }
      },
      { $unwind: '$package' },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    res.json({
      success: true,
      stats: {
        overview: {
          totalUsers,
          totalOrders,
          totalSessions,
          totalMentors,
          totalPackages,
          totalRevenue
        },
        monthly: {
          orders: monthlyOrders,
          revenue: monthlyRevenue[0]?.total || 0,
          sessions: monthlySessions
        },
        recent: {
          orders: recentOrders,
          sessions: recentSessions
        },
        packages: packageStats
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب إحصائيات لوحة التحكم' });
  }
};

// Get all users for admin
const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = { role: 'user' };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const users = await User.find(filter)
      .select('-password')
      .populate('orders')
      .populate('sessions')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    res.json({
      success: true,
      users,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب المستخدمين' });
  }
};

// Update user status
const updateUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const userId = req.params.id;

    const user = await User.findByIdAndUpdate(
      userId,
      { status },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }

    res.json({
      success: true,
      message: 'تم تحديث حالة المستخدم بنجاح',
      user
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في تحديث حالة المستخدم' });
  }
};

// Delete user
const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // Don't allow deleting admin users
    const user = await User.findById(userId);
    if (user.role === 'admin') {
      return res.status(400).json({ message: 'لا يمكن حذف مستخدم مدير' });
    }

    await User.findByIdAndDelete(userId);

    res.json({
      success: true,
      message: 'تم حذف المستخدم بنجاح'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في حذف المستخدم' });
  }
};

// Analytics data
const getAnalytics = async (req, res) => {
  try {
    // Revenue over time (last 12 months)
    const revenueByMonth = await Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          createdAt: {
            $gte: new Date(new Date().setMonth(new Date().getMonth() - 12))
          }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // User registrations over time
    const usersByMonth = await User.aggregate([
      {
        $match: {
          role: 'user',
          createdAt: {
            $gte: new Date(new Date().setMonth(new Date().getMonth() - 12))
          }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Session completion rates
    const sessionStats = await Session.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Holland assessment results distribution
    const hollandStats = await HollandResult.aggregate([
      {
        $group: {
          _id: '$primaryType',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      analytics: {
        revenue: revenueByMonth,
        users: usersByMonth,
        sessions: sessionStats,
        holland: hollandStats
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب التحليلات' });
  }
};

module.exports = {
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  deleteUser,
  getAnalytics
};