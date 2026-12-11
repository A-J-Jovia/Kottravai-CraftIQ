const mongoose = require('mongoose');

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be an integer value in paise',
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['Drinkware', 'Desk', 'Food', 'Textile', 'Decor'],
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    price_paise: {
      type: Number,
      required: true,
      min: 0,
      validate: integerPaiseValidator,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    daily_capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    artisan_group: {
      type: String,
      required: true,
      trim: true,
    },
    artisan_location: {
      type: String,
      required: true,
      trim: true,
    },
    artisan_story: {
      type: String,
      default: '',
    },
    gst_rate: {
      type: Number,
      enum: [5, 12, 18],
      required: true,
    },
    hsn: {
      type: String,
      required: true,
      trim: true,
    },
    size_units: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
    },
    weight_grams: {
      type: Number,
      default: 0,
      min: 0,
    },
    artisan_hours: {
      type: Number,
      default: 0,
      min: 0,
    },
    plastic_avoided_grams: {
      type: Number,
      default: 0,
      min: 0,
    },
    premium_score: {
      type: Number,
      required: true,
      min: 1,
      max: 100,
    },
    tags: {
      type: [String],
      default: [],
    },
    branding_methods: {
      type: [
        {
          type: String,
          enum: ['engraving', 'sleeve_print', 'greeting_card', 'none'],
        },
      ],
      default: ['none'],
    },
    mockup_surface: {
      type: String,
      enum: ['cylinder', 'flat_box', 'notebook'],
      default: 'flat_box',
    },
    image_url: {
      type: String,
      default: null,
    },
    image_key: {
      type: String,
      default: null,
    },
    live_status_note: {
      type: String,
      default: '',
    },
    is_simulated: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
