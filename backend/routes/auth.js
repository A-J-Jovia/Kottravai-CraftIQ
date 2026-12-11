const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { buyerAuth, signBuyerToken } = require('../middleware/buyerAuth');

const router = express.Router();

function sanitizeUser(user) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    company_name: user.company_name || '',
    default_state: user.default_state || 'Tamil Nadu',
    createdAt: user.createdAt,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const {
      name = '',
      email = '',
      password = '',
      company_name = '',
      default_state = 'Tamil Nadu',
    } = req.body || {};

    const normEmail = String(email).trim().toLowerCase();
    const normName = String(name).trim();

    if (!normName) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    if (!normEmail || !normEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid work email is required' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email: normEmail }).lean();
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: normName,
      email: normEmail,
      password_hash,
      company_name: String(company_name || '').trim() || normName,
      default_state: String(default_state || 'Tamil Nadu').trim(),
    });

    const token = signBuyerToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('POST /api/auth/register error:', err);
    return res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email = '', password = '' } = req.body || {};
    const normEmail = String(email).trim().toLowerCase();

    if (!normEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email: normEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const match = await bcrypt.compare(String(password), user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signBuyerToken(user);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('POST /api/auth/login error:', err);
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// GET /api/auth/me
router.get('/me', buyerAuth, async (req, res) => {
  try {
    const user = await User.findById(req.buyer.userId).lean();
    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('GET /api/auth/me error:', err);
    return res.status(500).json({ error: 'Failed to load profile' });
  }
});

module.exports = router;
