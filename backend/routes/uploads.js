const express = require('express');
const multer = require('multer');
const path = require('path');
const { uploadBuffer } = require('../services/storageService');

const router = express.Router();

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, and SVG logo files up to 2MB are supported.'));
    }
  },
});

router.post('/logo', (req, res) => {
  upload.single('logo')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Logo upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No logo file provided under field "logo".' });
    }

    try {
      const extMap = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/svg+xml': '.svg',
      };
      const ext = extMap[req.file.mimetype] || path.extname(req.file.originalname) || '.png';
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
      const key = `logos/${safeName}`;

      const uploaded = await uploadBuffer(req.file.buffer, key, req.file.mimetype);
      return res.status(201).json({
        logo_url: uploaded.url,
        key: uploaded.key,
        storage: uploaded.storage,
      });
    } catch (uploadErr) {
      console.error('POST /api/uploads/logo error:', uploadErr);
      return res.status(500).json({ error: 'Failed to store uploaded logo' });
    }
  });
});

module.exports = router;
