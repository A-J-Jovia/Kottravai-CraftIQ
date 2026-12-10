const express = require('express');
const { signAdminToken, verifyAdminPassword } = require('../middleware/adminAuth');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { password } = req.body || {};
    const valid = await verifyAdminPassword(password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid admin password' });
    }
    const token = signAdminToken();
    return res.json({
      token,
      role: 'admin',
      expiresIn: '8h',
    });
  } catch (err) {
    console.error('POST /api/admin/login error:', err.message);
    return res.status(500).json({ error: 'Admin login unavailable' });
  }
});

module.exports = router;
