const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true,
  },
  password_hash: {
    type: String,
    required: true,
  },
  company_name: {
    type: String,
    default: '',
    trim: true,
  },
  default_state: {
    type: String,
    default: 'Tamil Nadu',
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', userSchema);
