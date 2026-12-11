const express = require('express');
const Product = require('../models/Product');
const Quote = require('../models/Quote');
const { getFreshUrl } = require('../services/storageService');

const router = express.Router();

const ACTIVE_PRODUCTION_STATUSES = [
  'Approved',
  'PO Received',
  'Logo Proof Approved',
  'In Production',
];

function decodeGroupParam(rawGroup) {
  return decodeURIComponent(String(rawGroup || '')).trim();
}

// GET /api/artisans/clusters - Aggregate SKUs, capacity, ready stock, and active orders per artisan cluster
router.get('/clusters', async (req, res) => {
  try {
    const [products, activeQuotes] = await Promise.all([
      Product.find().sort({ artisan_group: 1, createdAt: 1 }).lean(),
      Quote.find({ status: { $in: ACTIVE_PRODUCTION_STATUSES } })
        .select('quote_number client_name quantity status batch_label delivery_estimate items tiers createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const resolvedProducts = await Promise.all(
      products.map(async (p) => ({
        ...p,
        image_url: p.image_key
          ? await getFreshUrl(p.image_key, p.image_url || '')
          : p.image_url || null,
      }))
    );

    const clustersMap = new Map();

    for (const p of resolvedProducts) {
      const groupName = p.artisan_group || 'Unassigned';
      if (!clustersMap.has(groupName)) {
        clustersMap.set(groupName, {
          artisan_group: groupName,
          artisan_location: p.artisan_location || 'Tamil Nadu',
          artisan_story: p.artisan_story || '',
          live_status_note: p.live_status_note || '',
          skus: [],
          sku_count: 0,
          total_ready_stock: 0,
          combined_daily_capacity: 0,
          active_orders: [],
          active_order_units: 0,
        });
      }

      const cluster = clustersMap.get(groupName);
      if (!cluster.artisan_story && p.artisan_story) {
        cluster.artisan_story = p.artisan_story;
      }
      if (!cluster.live_status_note && p.live_status_note) {
        cluster.live_status_note = p.live_status_note;
      }

      cluster.skus.push({
        _id: String(p._id),
        name: p.name,
        category: p.category,
        stock: p.stock || 0,
        daily_capacity: p.daily_capacity || 1,
        price_paise: p.price_paise,
        image_url: p.image_url || null,
        mockup_surface: p.mockup_surface,
        is_simulated: Boolean(p.is_simulated),
      });
      cluster.sku_count += 1;
      cluster.total_ready_stock += Number(p.stock || 0);
      cluster.combined_daily_capacity += Number(p.daily_capacity || 0);
    }

    for (const q of activeQuotes) {
      const clusterMatches = new Set();
      const collectItemGroups = (items = [], qty = 0) => {
        for (const item of items) {
          if (item.artisan_group && clustersMap.has(item.artisan_group)) {
            clusterMatches.add(`${item.artisan_group}::${qty}`);
          }
        }
      };

      if (Array.isArray(q.tiers) && q.tiers.length > 0) {
        for (const tier of q.tiers) {
          collectItemGroups(tier.items || [], tier.quantity || 0);
        }
      } else {
        collectItemGroups(q.items || [], q.quantity || 0);
      }

      const seenGroupsForQuote = new Set();
      for (const entry of clusterMatches) {
        const [groupName, unitsStr] = entry.split('::');
        const cluster = clustersMap.get(groupName);
        if (!cluster) continue;
        cluster.active_order_units += Number(unitsStr || 0);
        if (!seenGroupsForQuote.has(groupName)) {
          seenGroupsForQuote.add(groupName);
          cluster.active_orders.push({
            _id: String(q._id),
            quote_number: q.quote_number,
            client_name: q.client_name,
            quantity: q.quantity,
            status: q.status,
            batch_label: q.batch_label || '',
            total_working_days: q.delivery_estimate?.total_working_days || null,
          });
        }
      }
    }

    const clusters = [...clustersMap.values()].map((c) => ({
      ...c,
      avg_daily_capacity: c.sku_count > 0 ? Math.round(c.combined_daily_capacity / c.sku_count) : 0,
    }));

    return res.json({ count: clusters.length, clusters });
  } catch (err) {
    console.error('GET /api/artisans/clusters error:', err);
    return res.status(500).json({ error: 'Failed to load artisan clusters' });
  }
});

// PATCH /api/artisans/clusters/:group/capacity - Live capacity and batch-crafted stock update
router.patch('/clusters/:group/capacity', async (req, res) => {
  try {
    const groupName = decodeGroupParam(req.params.group);
    if (!groupName) {
      return res.status(400).json({ error: 'Artisan group name is required' });
    }

    const { daily_capacity, stock_delta, stock, product_id } = req.body || {};
    const filter = { artisan_group: groupName };
    if (product_id) {
      filter._id = product_id;
    }

    const targetProducts = await Product.find(filter);
    if (targetProducts.length === 0) {
      return res.status(404).json({ error: `No products found for artisan group "${groupName}"` });
    }

    let parsedCap = null;
    if (daily_capacity !== undefined && daily_capacity !== null && daily_capacity !== '') {
      parsedCap = Math.round(Number(daily_capacity));
      if (!Number.isFinite(parsedCap) || parsedCap < 1) {
        return res.status(400).json({ error: 'daily_capacity must be an integer >= 1' });
      }
    }

    let parsedDelta = null;
    if (stock_delta !== undefined && stock_delta !== null && stock_delta !== '') {
      parsedDelta = Math.round(Number(stock_delta));
      if (!Number.isFinite(parsedDelta)) {
        return res.status(400).json({ error: 'stock_delta must be a valid integer' });
      }
    }

    let parsedAbsoluteStock = null;
    if (stock !== undefined && stock !== null && stock !== '') {
      parsedAbsoluteStock = Math.round(Number(stock));
      if (!Number.isFinite(parsedAbsoluteStock) || parsedAbsoluteStock < 0) {
        return res.status(400).json({ error: 'stock must be an integer >= 0' });
      }
    }

    if (parsedCap === null && parsedDelta === null && parsedAbsoluteStock === null) {
      return res.status(400).json({
        error: 'Provide daily_capacity, stock_delta, or stock to update',
      });
    }

    const updatedProducts = [];
    for (const prod of targetProducts) {
      if (parsedCap !== null) {
        prod.daily_capacity = parsedCap;
      }
      if (parsedDelta !== null) {
        prod.stock = Math.max(0, Number(prod.stock || 0) + parsedDelta);
      } else if (parsedAbsoluteStock !== null) {
        prod.stock = parsedAbsoluteStock;
      }
      await prod.save();
      updatedProducts.push(prod.toObject());
    }

    return res.json({
      artisan_group: groupName,
      updated_count: updatedProducts.length,
      products: updatedProducts,
    });
  } catch (err) {
    console.error('PATCH /api/artisans/clusters/:group/capacity error:', err);
    return res.status(400).json({ error: err.message || 'Failed to update artisan cluster capacity' });
  }
});

// POST /api/artisans/clusters/:group/note - Publish workshop status note or artisan story to QR Impact Passport
router.post('/clusters/:group/note', async (req, res) => {
  try {
    const groupName = decodeGroupParam(req.params.group);
    if (!groupName) {
      return res.status(400).json({ error: 'Artisan group name is required' });
    }

    const { artisan_story, live_status_note } = req.body || {};
    const updates = {};
    if (typeof artisan_story === 'string' && artisan_story.trim()) {
      updates.artisan_story = artisan_story.trim();
    }
    if (typeof live_status_note === 'string') {
      updates.live_status_note = live_status_note.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Provide artisan_story or live_status_note' });
    }

    const result = await Product.updateMany({ artisan_group: groupName }, { $set: updates });
    if ((result.matchedCount ?? 0) === 0) {
      return res.status(404).json({ error: `Artisan cluster "${groupName}" not found` });
    }

    return res.json({
      artisan_group: groupName,
      updated_count: result.modifiedCount ?? result.matchedCount,
      ...updates,
    });
  } catch (err) {
    console.error('POST /api/artisans/clusters/:group/note error:', err);
    return res.status(400).json({ error: err.message || 'Failed to publish cluster note' });
  }
});

module.exports = router;
