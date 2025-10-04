const Package = require('../models/Package');
const { validationResult } = require('express-validator');

// Get all packages
const getPackages = async (req, res) => {
  try {
    const packages = await Package.find({ status: 'active' })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      packages
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الباقات' });
  }
};

// Get package by ID
const getPackage = async (req, res) => {
  try {
    const package = await Package.findById(req.params.id);
    
    if (!package) {
      return res.status(404).json({ message: 'الباقة غير موجودة' });
    }

    res.json({
      success: true,
      package
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في جلب الباقة' });
  }
};

// Create package (Admin only)
const createPackage = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'بيانات غير صحيحة', 
        errors: errors.array() 
      });
    }

    const package = await Package.create(req.body);

    res.status(201).json({
      success: true,
      message: 'تم إنشاء الباقة بنجاح',
      package
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في إنشاء الباقة' });
  }
};

// Update package (Admin only)
const updatePackage = async (req, res) => {
  try {
    const package = await Package.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!package) {
      return res.status(404).json({ message: 'الباقة غير موجودة' });
    }

    res.json({
      success: true,
      message: 'تم تحديث الباقة بنجاح',
      package
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في تحديث الباقة' });
  }
};

// Delete package (Admin only)
const deletePackage = async (req, res) => {
  try {
    const package = await Package.findByIdAndDelete(req.params.id);

    if (!package) {
      return res.status(404).json({ message: 'الباقة غير موجودة' });
    }

    res.json({
      success: true,
      message: 'تم حذف الباقة بنجاح'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في حذف الباقة' });
  }
};

module.exports = {
  getPackages,
  getPackage,
  createPackage,
  updatePackage,
  deletePackage
};