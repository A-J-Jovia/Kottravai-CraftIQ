const mongoose = require('mongoose');

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be an integer value in paise',
};

const brandingOptionSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['engraving', 'sleeve_print', 'greeting_card', 'none'],
      required: true,
      unique: true,
    },
    cost_per_unit_paise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaiseValidator,
    },
    setup_fee_paise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaiseValidator,
    },
    daily_capacity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BrandingOption', brandingOptionSchema);
