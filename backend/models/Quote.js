const crypto = require('crypto');
const mongoose = require('mongoose');

const integerPaiseValidator = {
  validator: Number.isInteger,
  message: '{PATH} must be an integer value in paise',
};

const quoteItemSnapshotSchema = new mongoose.Schema(
  {
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    qty_per_hamper: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    unit_price_paise: {
      type: Number,
      required: true,
      validate: integerPaiseValidator,
    },
    base_price_paise: {
      type: Number,
      default: 0,
    },
    gst_rate: {
      type: Number,
      required: true,
    },
    hsn: {
      type: String,
      required: true,
    },
    artisan_group: {
      type: String,
      required: true,
    },
    artisan_location: {
      type: String,
      required: true,
    },
    artisan_story: {
      type: String,
      default: '',
    },
    artisan_hours: {
      type: Number,
      default: 0,
    },
    plastic_avoided_grams: {
      type: Number,
      default: 0,
    },
    admin_price_override: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema({
  quote_number: {
    type: String,
    required: true,
    unique: true,
  },
  share_token: {
    type: String,
    required: true,
    unique: true,
    index: true,
    default: () => crypto.randomBytes(16).toString('hex'),
  },
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },
  client_name: {
    type: String,
    default: 'Corporate Client',
  },
  recipient_type: {
    type: String,
    enum: ['employee', 'client'],
    default: 'employee',
  },
  raw_brief: {
    type: String,
    default: '',
  },
  confirmed_requirements: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  selected_option_type: {
    type: String,
    default: '',
  },
  items: {
    type: [quoteItemSnapshotSchema],
    default: [],
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  logo_url: {
    type: String,
    default: '',
  },
  logo_key: {
    type: String,
    default: '',
  },
  parent_quote_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Quote',
    default: null,
  },
  child_quote_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Quote',
    default: null,
  },
  batch_label: {
    type: String,
    default: '',
  },
  split_delivery: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  pricing_breakdown: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  tax_optimization: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  delivery_estimate: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  impact_summary: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  pdf_url: {
    type: String,
    default: '',
  },
  pdf_key: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: [
      'Draft',
      'Released',
      'Revision Requested',
      'Approved',
      'PO Received',
      'Logo Proof Approved',
      'In Production',
      'Dispatched',
      'Cancelled',
    ],
    default: 'Draft',
  },
  client_feedback: {
    type: String,
    default: '',
  },
  client_action_history: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  releasedAt: {
    type: Date,
    default: null,
  },
  stock_reserved: {
    type: Boolean,
    default: false,
  },
  reserved_items: {
    type: [
      new mongoose.Schema(
        {
          product_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            required: true,
          },
          qty_reserved: {
            type: Number,
            required: true,
            min: 1,
          },
        },
        { _id: false }
      ),
    ],
    default: [],
  },
  tiers: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  version: {
    type: Number,
    default: 1,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Quote', quoteSchema);
