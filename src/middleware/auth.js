const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'لا يوجد رمز مصادقة' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({ message: 'المستخدم غير موجود' });
    }

    if (user.status !== 'active') {
      return res.status(401).json({ message: 'الحساب غير نشط' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'رمز المصادقة غير صحيح' });
  }
};

module.exports = auth;