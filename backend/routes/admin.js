const express = require('express');
const { ADMIN_SESSION_TOKEN, getExpectedAdminPassword } = require('../middleware/adminAuth');

const router = express.Router();

router.post('/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || password !== getExpectedAdminPassword()) {
    return res.status(401).json({ error: 'Invalid admin password' });
  }
  return res.json({
    token: ADMIN_SESSION_TOKEN,
    role: 'admin',
  });
});

module.exports = router;
