const express = require('express');
const multer = require('multer');
const path = require('path');
const { uploadBuffer } = require('../services/storageService');
const { adminAuth } = require('../middleware/adminAuth');

const router = express.Router();

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml']);
const ALLOWED_PRODUCT_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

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
        logo_key: uploaded.key,
        key: uploaded.key,
        storage: uploaded.storage,
      });
    } catch (uploadErr) {
      console.error('POST /api/uploads/logo error:', uploadErr);
      return res.status(500).json({ error: 'Failed to store uploaded logo' });
    }
  });
});

const uploadProductImage = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024, // 3MB max
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_PRODUCT_IMAGE_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PNG, JPG, and WebP product images up to 3MB are supported.'));
    }
  },
});

router.post('/product-image', adminAuth, (req, res) => {
  uploadProductImage.single('image')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Product image upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided under field "image".' });
    }

    try {
      const extMap = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/jpg': '.jpg',
        'image/webp': '.webp',
      };
      const ext = extMap[req.file.mimetype] || path.extname(req.file.originalname) || '.png';
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
      const key = `products/${safeName}`;

      const uploaded = await uploadBuffer(req.file.buffer, key, req.file.mimetype);
      return res.status(201).json({
        image_url: uploaded.url,
        image_key: uploaded.key,
        storage: uploaded.storage,
      });
    } catch (uploadErr) {
      console.error('POST /api/uploads/product-image error:', uploadErr);
      return res.status(500).json({ error: 'Failed to store uploaded product image' });
    }
  });
});

module.exports = router;
