const mongoose = require('mongoose');

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be an integer value in paise',
};

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'singleton',
      unique: true,
    },
    box_max_items: {
      type: Number,
      default: 4,
    },
    box_max_size_units: {
      type: Number,
      default: 8,
    },
    packaging_cost_paise: {
      type: Number,
      default: 8000,
      validate: integerPaiseValidator,
    },
    intra_state_freight_paise: {
      type: Number,
      default: 1500000,
      validate: integerPaiseValidator,
    },
    inter_state_freight_paise: {
      type: Number,
      default: 2500000,
      validate: integerPaiseValidator,
    },
    seller_state: {
      type: String,
      default: 'Tamil Nadu',
    },
    proof_days: {
      type: Number,
      default: 3,
    },
    qc_packing_days: {
      type: Number,
      default: 2,
    },
    transit_days: {
      type: Number,
      default: 3,
    },
    quote_validity_days: {
      type: Number,
      default: 15,
    },
    gst_mode: {
      type: String,
      enum: ['bundled', 'itemised'],
      default: 'bundled',
    },
    employee_tax_limit_paise: {
      type: Number,
      default: 500000,
      validate: integerPaiseValidator,
    },
    client_tds_limit_paise: {
      type: Number,
      default: 2000000,
      validate: integerPaiseValidator,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
