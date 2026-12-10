const mongoose = require('mongoose');

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be an integer value in paise',
};

const priceSlabSchema = new mongoose.Schema(
  {
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    min_qty: {
      type: Number,
      required: true,
      min: 1,
    },
    max_qty: {
      type: Number,
      default: null,
    },
    unit_price_paise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaiseValidator,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PriceSlab', priceSlabSchema);
