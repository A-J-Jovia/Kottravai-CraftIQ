const express = require('express');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const BrandingOption = require('../models/BrandingOption');
const PriceSlab = require('../models/PriceSlab');
const { adminAuth } = require('../middleware/adminAuth');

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

    const enrichedProducts = products.map((product) => ({
      ...product,
      price_slabs: slabsByProduct[String(product._id)] || [],
    }));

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
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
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

    return res.json({ product: { ...product, price_slabs: updatedSlabs } });
  } catch (err) {
    console.error('PUT /api/products/:id error:', err);
    return res.status(400).json({ error: err.message || 'Failed to update product' });
  }
});

module.exports = router;
