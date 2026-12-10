const express = require('express');
const { parseBriefWithAI, fallbackParseBrief } = require('../services/briefParser');

const router = express.Router();

router.post('/parse', async (req, res) => {
  const { brief } = req.body || {};
  if (!brief || typeof brief !== 'string' || !brief.trim()) {
    return res.status(400).json({ error: 'brief text is required' });
  }

  try {
    const parsed = await parseBriefWithAI(brief);
    return res.json(parsed);
  } catch (err) {
    console.warn('POST /api/briefs/parse unexpected error, using fallback:', err.message);
    return res.json({
      ...fallbackParseBrief(brief),
      parser_source: 'fallback',
    });
  }
});

module.exports = router;
