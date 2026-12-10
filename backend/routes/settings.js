const express = require('express');
const Settings = require('../models/Settings');
const { adminAuth } = require('../middleware/adminAuth');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const settings = await Settings.findOne({ key: 'singleton' }).lean();
    return res.json({ settings });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load settings' });
  }
});

router.put('/', adminAuth, async (req, res) => {
  try {
    const allowed = [
      'box_max_items',
      'box_max_size_units',
      'packaging_cost_paise',
      'intra_state_freight_paise',
      'inter_state_freight_paise',
      'seller_state',
      'proof_days',
      'qc_packing_days',
      'transit_days',
      'quote_validity_days',
      'gst_mode',
      'employee_tax_limit_paise',
      'client_tds_limit_paise',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'singleton' },
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!settings) {
      return res.status(404).json({ error: 'Settings document not found' });
    }
    return res.json({ settings });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to update settings' });
  }
});

module.exports = router;
