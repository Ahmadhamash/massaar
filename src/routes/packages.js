const express = require('express');
const Package = require('../models/Package');

const router = express.Router();

// Get all packages
router.get('/', async (req, res) => {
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
});

// Get package by ID
router.get('/:id', async (req, res) => {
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
});

module.exports = router;