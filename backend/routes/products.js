const express = require('express');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const BrandingOption = require('../models/BrandingOption');
const PriceSlab = require('../models/PriceSlab');
const { adminAuth } = require('../middleware/adminAuth');
const { getFreshUrl } = require('../services/storageService');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { category, gst, search } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }
    if (gst) {
      const gstNum = Number(gst);
      if ([5, 12, 18].includes(gstNum)) {
        filter.gst_rate = gstNum;
      }
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(
        String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      filter.$or = [
        { name: regex },
        { description: regex },
        { artisan_group: regex },
        { artisan_location: regex },
        { tags: regex },
        { hsn: regex },
      ];
    }

    const [products, settings, brandingOptions, priceSlabs] = await Promise.all([
      Product.find(filter).sort({ createdAt: 1, _id: 1 }).lean(),
      Settings.findOne({ key: 'singleton' }).lean(),
      BrandingOption.find().sort({ method: 1 }).lean(),
      PriceSlab.find().sort({ min_qty: 1 }).lean(),
    ]);

    const slabsByProduct = priceSlabs.reduce((acc, slab) => {
      const id = String(slab.product_id);
      if (!acc[id]) acc[id] = [];
      acc[id].push(slab);
      return acc;
    }, {});

    const enrichedProducts = await Promise.all(
      products.map(async (product) => ({
        ...product,
        image_url: product.image_key
          ? await getFreshUrl(product.image_key, product.image_url || '')
          : product.image_url || null,
        price_slabs: slabsByProduct[String(product._id)] || [],
      }))
    );

    return res.json({
      count: enrichedProducts.length,
      is_simulated_catalog: enrichedProducts.some((p) => p.is_simulated),
      products: enrichedProducts,
      settings: settings || null,
      brandingOptions,
    });
  } catch (err) {
    console.error('GET /api/products error:', err);
    return res.status(500).json({ error: 'Failed to fetch products catalog' });
  }
});

router.post('/', adminAuth, async (req, res) => {
  try {
    const payload = { ...req.body };
    if (payload.price_paise != null) {
      payload.price_paise = Math.round(Number(payload.price_paise));
    }
    const product = await Product.create(payload);
    return res.status(201).json({ product });
  } catch (err) {
    console.error('POST /api/products error:', err);
    return res.status(400).json({ error: err.message || 'Failed to create product' });
  }
});

router.put('/:id', adminAuth, async (req, res) => {
  try {
    const allowedFields = [
      'name',
      'category',
      'description',
      'price_paise',
      'stock',
      'daily_capacity',
      'artisan_group',
      'artisan_location',
      'artisan_story',
      'gst_rate',
      'hsn',
      'size_units',
      'weight_grams',
      'artisan_hours',
      'plastic_avoided_grams',
      'premium_score',
      'tags',
      'branding_methods',
      'mockup_surface',
      'image_url',
      'image_key',
      'live_status_note',
      'is_simulated',
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    if (req.body.is_simulated === undefined && Object.keys(updates).length > 0) {
      updates.is_simulated = false;
    }
    if (updates.price_paise !== undefined) {
      updates.price_paise = Math.round(Number(updates.price_paise));
    }
    if (updates.stock !== undefined) {
      updates.stock = Math.max(0, Math.round(Number(updates.stock)));
    }
    if (updates.daily_capacity !== undefined) {
      updates.daily_capacity = Math.max(1, Math.round(Number(updates.daily_capacity)));
    }
    if (updates.gst_rate !== undefined) {
      updates.gst_rate = Number(updates.gst_rate);
    }
    if (updates.premium_score !== undefined) {
      updates.premium_score = Math.min(100, Math.max(1, Math.round(Number(updates.premium_score))));
    }

    const existingProduct = await Product.findById(req.params.id).lean();
    if (!existingProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).lean();

    // Sync existing PriceSlab tiers proportionally whenever catalog price_paise changes
    let updatedSlabs = [];
    if (updates.price_paise !== undefined && existingProduct.price_paise > 0) {
      const slabs = await PriceSlab.find({ product_id: req.params.id });
      const oldPrice = existingProduct.price_paise;
      const newPrice = updates.price_paise;

      for (const slab of slabs) {
        if (slab.unit_price_paise === oldPrice) {
          slab.unit_price_paise = newPrice;
        } else {
          const scaled = Math.round((slab.unit_price_paise * newPrice) / oldPrice);
          slab.unit_price_paise = Math.max(100, Math.round(scaled / 100) * 100);
        }
        await slab.save();
        updatedSlabs.push(slab.toObject());
      }
    } else {
      updatedSlabs = await PriceSlab.find({ product_id: req.params.id }).sort({ min_qty: 1 }).lean();
    }

    const freshImageUrl = product.image_key
      ? await getFreshUrl(product.image_key, product.image_url || '')
      : product.image_url || null;

    return res.json({
      product: { ...product, image_url: freshImageUrl, price_slabs: updatedSlabs },
    });
  } catch (err) {
    console.error('PUT /api/products/:id error:', err);
    return res.status(400).json({ error: err.message || 'Failed to update product' });
  }
});

// GET /api/products/:id/slabs - Get price slabs for a product (Admin Protected)
router.get('/:id/slabs', adminAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    const slabs = await PriceSlab.find({ product_id: req.params.id }).sort({ min_qty: 1 }).lean();
    return res.json({ product_id: req.params.id, base_price_paise: product.price_paise, slabs });
  } catch (err) {
    console.error('GET /api/products/:id/slabs error:', err);
    return res.status(500).json({ error: 'Failed to load price slabs' });
  }
});

// PUT /api/products/:id/slabs - Replace/update price slabs for a product (Admin Protected)
router.put('/:id/slabs', adminAuth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const inputSlabs = Array.isArray(req.body.slabs) ? req.body.slabs : null;
    if (!inputSlabs || inputSlabs.length === 0) {
      return res.status(400).json({ error: 'slabs must be a non-empty array' });
    }

    const sanitized = [];
    for (const slab of inputSlabs) {
      const minQty = Math.round(Number(slab.min_qty));
      const maxQty = Math.round(Number(slab.max_qty));
      const unitPricePaise = Math.round(Number(slab.unit_price_paise));
      if (!Number.isFinite(minQty) || minQty < 1 || !Number.isFinite(maxQty) || maxQty < minQty) {
        return res.status(400).json({ error: 'Each slab requires valid integers min_qty >= 1 and max_qty >= min_qty' });
      }
      if (!Number.isFinite(unitPricePaise) || unitPricePaise < 0) {
        return res.status(400).json({ error: 'Each slab requires a valid non-negative integer unit_price_paise' });
      }
      sanitized.push({
        product_id: req.params.id,
        min_qty: minQty,
        max_qty: maxQty,
        unit_price_paise: unitPricePaise,
      });
    }

    sanitized.sort((a, b) => a.min_qty - b.min_qty);

    await PriceSlab.deleteMany({ product_id: req.params.id });
    const inserted = await PriceSlab.insertMany(sanitized);

    return res.json({
      product_id: req.params.id,
      slabs: inserted.map((s) => s.toObject()),
    });
  } catch (err) {
    console.error('PUT /api/products/:id/slabs error:', err);
    return res.status(400).json({ error: err.message || 'Failed to update price slabs' });
  }
});

module.exports = router;
