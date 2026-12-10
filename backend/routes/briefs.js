const express = require('express');
const { parseBriefWithAI } = require('../services/briefParser');

const router = express.Router();

router.post('/parse', async (req, res) => {
  try {
    const { brief } = req.body || {};
    if (!brief || typeof brief !== 'string' || !brief.trim()) {
      return res.status(400).json({ error: 'brief text is required' });
    }

    const parsed = await parseBriefWithAI(brief);
    return res.json(parsed);
  } catch (err) {
    console.error('POST /api/briefs/parse error:', err);
    return res.status(500).json({ error: err.message || 'Failed to parse brief' });
  }
});

module.exports = router;
