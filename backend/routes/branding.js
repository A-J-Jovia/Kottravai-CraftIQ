const express = require('express');
const BrandingOption = require('../models/BrandingOption');
const { adminAuth } = require('../middleware/adminAuth');

const router = express.Router();

// GET /api/branding - List all branding options
router.get('/', async (req, res) => {
  try {
    const branding_options = await BrandingOption.find().sort({ method: 1 }).lean();
    return res.json({ branding_options });
  } catch (err) {
    console.error('GET /api/branding error:', err);
    return res.status(500).json({ error: 'Failed to load branding options' });
  }
});

// PUT /api/branding/:id - Update cost_per_unit_paise, setup_fee_paise, daily_capacity (Admin Protected)
router.put('/:id', adminAuth, async (req, res) => {
  try {
    const updates = {};

    if (req.body.cost_per_unit_paise !== undefined) {
      const val = Math.round(Number(req.body.cost_per_unit_paise));
      if (!Number.isFinite(val) || val < 0) {
        return res.status(400).json({ error: 'cost_per_unit_paise must be a non-negative integer' });
      }
      updates.cost_per_unit_paise = val;
    }

    if (req.body.setup_fee_paise !== undefined) {
      const val = Math.round(Number(req.body.setup_fee_paise));
      if (!Number.isFinite(val) || val < 0) {
        return res.status(400).json({ error: 'setup_fee_paise must be a non-negative integer' });
      }
      updates.setup_fee_paise = val;
    }

    if (req.body.daily_capacity !== undefined) {
      const val = Math.round(Number(req.body.daily_capacity));
      if (!Number.isFinite(val) || val < 1) {
        return res.status(400).json({ error: 'daily_capacity must be an integer >= 1' });
      }
      updates.daily_capacity = val;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid branding fields provided for update' });
    }

    const branding_option = await BrandingOption.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!branding_option) {
      return res.status(404).json({ error: 'Branding option not found' });
    }

    return res.json({ branding_option });
  } catch (err) {
    console.error('PUT /api/branding/:id error:', err);
    return res.status(400).json({ error: err.message || 'Failed to update branding option' });
  }
});

module.exports = router;
