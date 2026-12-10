const express = require('express');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const Quote = require('../models/Quote');
const Product = require('../models/Product');
const Settings = require('../models/Settings');
const BrandingOption = require('../models/BrandingOption');
const PriceSlab = require('../models/PriceSlab');
const { adminAuth } = require('../middleware/adminAuth');
const {
  getUnitPricePaise,
  calculateBudgetAndTax,
  calculateDeliveryDays,
  calculateSplitDelivery,
  calculateImpactSummary,
  evaluateHamperConfiguration,
} = require('../services/calculationEngine');
const { generateAndUploadQuotePdf } = require('../services/pdfService');
const { UPLOADS_DIR } = require('../services/storageService');

const router = express.Router();

const ORDER_MILESTONE_STATUSES = [
  'Approved',
  'PO Received',
  'Logo Proof Approved',
  'In Production',
  'Dispatched',
];

const ACTIVE_LOCKED_STATUSES = new Set([
  'Approved',
  'PO Received',
  'Logo Proof Approved',
  'In Production',
  'Dispatched',
]);

function generateQuoteNumber() {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `KT-${y}${m}${d}-${rand}`;
}

async function loadQuoteEngineContext(productIds) {
  const [products, settings, brandingOptions, priceSlabs] = await Promise.all([
    Product.find({ _id: { $in: productIds } }).lean(),
    Settings.findOne({ key: 'singleton' }).lean(),
    BrandingOption.find().lean(),
    PriceSlab.find({ product_id: { $in: productIds } }).lean(),
  ]);

  if (!settings) {
    throw new Error('Settings not initialized. Run seed first.');
  }
  return { products, settings, brandingOptions, priceSlabs };
}

function buildSplitMetadata({
  existingSplit,
  selectedItems,
  qtyNum,
  deadlineNum,
  normBranding,
  destState,
  recType,
  settings,
  brandingOptions,
  priceSlabs,
}) {
  const totalRequested = Number(existingSplit?.total_requested_qty || 0);
  if (totalRequested > qtyNum) {
    const remainingQty = totalRequested - qtyNum;
    const batch1Delivery = calculateDeliveryDays({
      items: selectedItems,
      quantity: qtyNum,
      brandingMethod: normBranding,
      settings,
      brandingOptions,
    });
    const batch2Items = selectedItems.map((item) => {
      const consumed = qtyNum * (item.qty_per_hamper || 1);
      return { ...item, stock: Math.max(0, (item.stock || 0) - consumed) };
    });
    const batch2Delivery = calculateDeliveryDays({
      items: batch2Items,
      quantity: remainingQty,
      brandingMethod: normBranding,
      settings,
      brandingOptions,
    });
    const batch1Pricing = calculateBudgetAndTax({
      items: selectedItems,
      quantity: qtyNum,
      brandingMethod: normBranding,
      destinationState: destState,
      recipientType: recType,
      settings,
      brandingOptions,
      priceSlabs,
    });
    const batch2Pricing = calculateBudgetAndTax({
      items: selectedItems,
      quantity: remainingQty,
      brandingMethod: normBranding,
      destinationState: destState,
      recipientType: recType,
      settings,
      brandingOptions,
      priceSlabs,
    });
    return {
      split_recommended: true,
      total_requested_qty: totalRequested,
      on_time_qty: qtyNum,
      on_time_days: batch1Delivery.total_working_days,
      remaining_qty: remainingQty,
      remaining_days: batch2Delivery.total_working_days,
      batch2_days: batch2Delivery.total_working_days,
      batch1_pricing: batch1Pricing,
      batch2_pricing: batch2Pricing,
      batch1_total_paise: batch1Pricing.grand_total_paise,
      batch2_total_paise: batch2Pricing.grand_total_paise,
      combined_total_paise:
        batch1Pricing.grand_total_paise + batch2Pricing.grand_total_paise,
    };
  }

  if (deadlineNum) {
    const autoSplit = calculateSplitDelivery({
      items: selectedItems,
      quantity: qtyNum,
      deadlineDays: deadlineNum,
      brandingMethod: normBranding,
      destinationState: destState,
      recipientType: recType,
      settings,
      brandingOptions,
      priceSlabs,
    });
    if (autoSplit.split_recommended) {
      return {
        ...autoSplit,
        total_requested_qty: qtyNum,
        batch2_days: autoSplit.remaining_days,
        batch1_total_paise: autoSplit.batch1_pricing.grand_total_paise,
        batch2_total_paise: autoSplit.batch2_pricing.grand_total_paise,
      };
    }
  }

  return null;
}

router.get('/', async (req, res) => {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 }).lean();
    return res.json({ quotes });
  } catch (err) {
    console.error('GET /api/quotes error:', err);
    return res.status(500).json({ error: 'Failed to list quotes' });
  }
});

router.post('/', async (req, res) => {
  try {
    const {
      client_name = 'Corporate Client',
      recipient_type = 'employee',
      raw_brief = '',
      confirmed_requirements = {},
      selected_option_type = 'custom',
      product_ids = [],
      quantity,
      branding_method = 'none',
      destination_state = 'Tamil Nadu',
      deadline_days = null,
      logo_url = '',
      split_delivery = null,
    } = req.body || {};

    if (!Array.isArray(product_ids) || product_ids.length === 0) {
      return res.status(400).json({ error: 'product_ids must be a non-empty array' });
    }
    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      return res.status(400).json({ error: 'quantity must be a positive integer' });
    }
    if (!product_ids.every((id) => mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ error: 'Invalid product_id in product_ids' });
    }

    const { products, settings, brandingOptions, priceSlabs } =
      await loadQuoteEngineContext(product_ids);

    const productMap = new Map(products.map((p) => [String(p._id), p]));
    const selectedItems = product_ids.map((id) => productMap.get(String(id))).filter(Boolean);
    if (selectedItems.length !== product_ids.length) {
      return res.status(404).json({ error: 'One or more selected products not found' });
    }

    const normBranding = branding_method || 'none';
    const destState = destination_state || settings.seller_state;
    const recType = recipient_type === 'client' ? 'client' : 'employee';

    const pricing = calculateBudgetAndTax({
      items: selectedItems,
      quantity: qtyNum,
      brandingMethod: normBranding,
      destinationState: destState,
      recipientType: recType,
      settings,
      brandingOptions,
      priceSlabs,
    });

    const delivery = calculateDeliveryDays({
      items: selectedItems,
      quantity: qtyNum,
      brandingMethod: normBranding,
      settings,
      brandingOptions,
    });

    const deadlineNum = deadline_days != null ? Number(deadline_days) : null;
    const split = buildSplitMetadata({
      existingSplit: split_delivery,
      selectedItems,
      qtyNum,
      deadlineNum,
      normBranding,
      destState,
      recType,
      settings,
      brandingOptions,
      priceSlabs,
    });

    const impact = calculateImpactSummary(selectedItems, qtyNum);

    const itemSnapshots = selectedItems.map((item) => ({
      product_id: item._id,
      name: item.name,
      qty_per_hamper: 1,
      unit_price_paise: getUnitPricePaise(item, qtyNum, priceSlabs),
      base_price_paise: item.price_paise,
      gst_rate: item.gst_rate,
      hsn: item.hsn,
      artisan_group: item.artisan_group,
      artisan_location: item.artisan_location,
      artisan_story: item.artisan_story || '',
      artisan_hours: item.artisan_hours,
      plastic_avoided_grams: item.plastic_avoided_grams,
      admin_price_override: false,
    }));

    const quote = await Quote.create({
      quote_number: generateQuoteNumber(),
      client_name: String(client_name || 'Corporate Client').trim(),
      recipient_type: recType,
      raw_brief: String(raw_brief || ''),
      confirmed_requirements: {
        ...confirmed_requirements,
        branding_method: normBranding,
        destination_state: destState,
        deadline_days: deadlineNum,
      },
      selected_option_type: String(selected_option_type || 'custom'),
      items: itemSnapshots,
      quantity: qtyNum,
      logo_url: String(logo_url || ''),
      split_delivery: split,
      pricing_breakdown: pricing,
      tax_optimization: pricing.tax_optimization,
      delivery_estimate: delivery,
      impact_summary: impact,
      status: 'Draft',
      version: 1,
    });

    return res.status(201).json({ quote });
  } catch (err) {
    console.error('POST /api/quotes error:', err);
    return res.status(500).json({ error: err.message || 'Failed to save draft quote' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { quote_number: id };
    const quote = await Quote.findOne(query).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    const productIds = (quote.items || []).map((i) => i.product_id).filter(Boolean);
    if (productIds.length > 0) {
      const liveProds = await Product.find({ _id: { $in: productIds } })
        .select('artisan_story category mockup_surface')
        .lean();
      const prodMap = new Map(liveProds.map((p) => [String(p._id), p]));
      quote.items = quote.items.map((item) => {
        const live = prodMap.get(String(item.product_id));
        return {
          ...item,
          artisan_story: item.artisan_story || live?.artisan_story || '',
          category: live?.category || item.category,
        };
      });
    }

    return res.json({ quote });
  } catch (err) {
    console.error('GET /api/quotes/:id error:', err);
    return res.status(500).json({ error: 'Failed to load quote' });
  }
});

router.put('/:id', adminAuth, async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    const {
      quantity,
      recipient_type,
      items: itemOverrides,
      client_name,
      sync_catalog_prices = false,
    } = req.body || {};

    if (client_name != null && String(client_name).trim()) {
      quote.client_name = String(client_name).trim();
    }
    if (quantity != null) {
      const q = Number(quantity);
      if (!Number.isInteger(q) || q < 1) {
        return res.status(400).json({ error: 'quantity must be a positive integer' });
      }
      quote.quantity = q;
    }
    if (recipient_type && ['employee', 'client'].includes(recipient_type)) {
      quote.recipient_type = recipient_type;
    }

    const productIds = quote.items.map((i) => i.product_id);
    const { products, settings, brandingOptions, priceSlabs } =
      await loadQuoteEngineContext(productIds);
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const overrideMap = new Map();
    if (!sync_catalog_prices && Array.isArray(itemOverrides)) {
      for (const ov of itemOverrides) {
        if (ov.product_id && ov.unit_price_paise != null) {
          overrideMap.set(String(ov.product_id), Math.round(Number(ov.unit_price_paise)));
        }
      }
    }

    const evalItems = quote.items.map((snap) => {
      const live = productMap.get(String(snap.product_id));
      const pid = String(snap.product_id);
      const overrideVal = overrideMap.get(pid);
      const changedExplicitly =
        !sync_catalog_prices && overrideVal != null && overrideVal !== snap.unit_price_paise;
      const keepExistingOverride = !sync_catalog_prices && Boolean(snap.admin_price_override);

      const useOverride = changedExplicitly || keepExistingOverride;
      const unitPricePaise = changedExplicitly
        ? overrideVal
        : keepExistingOverride
        ? snap.unit_price_paise
        : live
        ? getUnitPricePaise(live, quote.quantity, priceSlabs)
        : snap.unit_price_paise;

      return {
        ...(live || {}),
        _id: snap.product_id,
        name: snap.name,
        qty_per_hamper: snap.qty_per_hamper || 1,
        unit_price_paise: unitPricePaise,
        price_paise: unitPricePaise,
        base_price_paise: live?.price_paise ?? snap.base_price_paise ?? unitPricePaise,
        admin_price_override: useOverride,
        gst_rate: live?.gst_rate ?? snap.gst_rate,
        hsn: live?.hsn ?? snap.hsn,
        artisan_group: live?.artisan_group ?? snap.artisan_group,
        artisan_location: live?.artisan_location ?? snap.artisan_location,
        artisan_story: live?.artisan_story ?? snap.artisan_story ?? '',
        artisan_hours: live?.artisan_hours ?? snap.artisan_hours,
        plastic_avoided_grams: live?.plastic_avoided_grams ?? snap.plastic_avoided_grams,
        stock: live?.stock ?? 0,
        daily_capacity: live?.daily_capacity ?? 25,
        size_units: live?.size_units ?? 1,
        branding_methods: live?.branding_methods ?? ['none'],
      };
    });

    const conf = quote.confirmed_requirements || {};
    const normBranding = conf.branding_method || 'none';
    const destState = conf.destination_state || settings.seller_state;
    const deadlineNum = conf.deadline_days ? Number(conf.deadline_days) : null;

    const evaluated = evaluateHamperConfiguration({
      selectedItems: evalItems,
      qtyNum: quote.quantity,
      budgetNum: null,
      budgetIncludesGst: true,
      deadlineNum,
      normBranding,
      destinationState: destState,
      recipientType: quote.recipient_type,
      settings,
      brandingOptions,
      priceSlabs,
    });

    const split = buildSplitMetadata({
      existingSplit: quote.split_delivery,
      selectedItems: evalItems,
      qtyNum: quote.quantity,
      deadlineNum,
      normBranding,
      destState,
      recType: quote.recipient_type,
      settings,
      brandingOptions,
      priceSlabs,
    });

    quote.items = evalItems.map((item) => ({
      product_id: item._id,
      name: item.name,
      qty_per_hamper: item.qty_per_hamper,
      unit_price_paise: item.unit_price_paise,
      base_price_paise: item.base_price_paise,
      gst_rate: item.gst_rate,
      hsn: item.hsn,
      artisan_group: item.artisan_group,
      artisan_location: item.artisan_location,
      artisan_story: item.artisan_story,
      artisan_hours: item.artisan_hours,
      plastic_avoided_grams: item.plastic_avoided_grams,
      admin_price_override: item.admin_price_override,
    }));

    quote.pricing_breakdown = evaluated.pricing;
    quote.tax_optimization = evaluated.tax_optimization;
    quote.delivery_estimate = evaluated.delivery;
    quote.split_delivery = split;
    quote.impact_summary = evaluated.impact;
    quote.version = (quote.version || 1) + 1;

    await quote.save();
    return res.json({ quote });
  } catch (err) {
    console.error('PUT /api/quotes/:id error:', err);
    return res.status(500).json({ error: err.message || 'Failed to update quote' });
  }
});

router.post('/:id/release', adminAuth, async (req, res) => {
  try {
    const { force_override = false } = req.body || {};
    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    if (ACTIVE_LOCKED_STATUSES.has(quote.status)) {
      return res.status(400).json({
        error: 'Cannot re-release an active/approved order',
      });
    }

    const productIds = quote.items.map((i) => i.product_id);
    const { products, settings, brandingOptions, priceSlabs } =
      await loadQuoteEngineContext(productIds);
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const liveEvalItems = quote.items.map((snap) => {
      const live = productMap.get(String(snap.product_id));
      if (!live) {
        throw new Error(`Product ${snap.name} no longer exists in catalog`);
      }
      const useOverridePrice = Boolean(snap.admin_price_override);
      const resolvedUnitPrice = useOverridePrice
        ? snap.unit_price_paise
        : getUnitPricePaise(live, quote.quantity, priceSlabs);

      return {
        ...live,
        qty_per_hamper: snap.qty_per_hamper || 1,
        unit_price_paise: resolvedUnitPrice,
        base_price_paise: live.price_paise,
        admin_price_override: useOverridePrice,
      };
    });

    const conf = quote.confirmed_requirements || {};
    const normBranding = conf.branding_method || 'none';
    const destState = conf.destination_state || settings.seller_state;
    const deadlineNum = conf.deadline_days ? Number(conf.deadline_days) : null;
    const budgetIncludesGst =
      typeof conf.budget_includes_gst === 'boolean' ? conf.budget_includes_gst : true;
    const maxBudgetPaise = conf.max_budget_rupees
      ? Math.round(Number(conf.max_budget_rupees) * 100)
      : null;

    const evaluated = evaluateHamperConfiguration({
      selectedItems: liveEvalItems,
      qtyNum: quote.quantity,
      budgetNum: maxBudgetPaise,
      budgetIncludesGst,
      deadlineNum,
      normBranding,
      destinationState: destState,
      recipientType: quote.recipient_type,
      settings,
      brandingOptions,
      priceSlabs,
    });

    if (!evaluated.all_checks_passed && !force_override) {
      return res.status(400).json({
        error: 'Release blocked',
        reasons: evaluated.failures,
        checks: evaluated.checks,
        evaluation: evaluated,
      });
    }

    const split = buildSplitMetadata({
      existingSplit: quote.split_delivery,
      selectedItems: liveEvalItems,
      qtyNum: quote.quantity,
      deadlineNum,
      normBranding,
      destState,
      recType: quote.recipient_type,
      settings,
      brandingOptions,
      priceSlabs,
    });

    if (quote.status === 'Released') {
      quote.version = (quote.version || 1) + 1;
    }

    quote.items = liveEvalItems.map((item) => ({
      product_id: item._id,
      name: item.name,
      qty_per_hamper: item.qty_per_hamper,
      unit_price_paise: item.unit_price_paise,
      base_price_paise: item.base_price_paise,
      gst_rate: item.gst_rate,
      hsn: item.hsn,
      artisan_group: item.artisan_group,
      artisan_location: item.artisan_location,
      artisan_story: item.artisan_story || '',
      artisan_hours: item.artisan_hours,
      plastic_avoided_grams: item.plastic_avoided_grams,
      admin_price_override: item.admin_price_override,
    }));

    quote.pricing_breakdown = evaluated.pricing;
    quote.tax_optimization = evaluated.tax_optimization;
    quote.delivery_estimate = evaluated.delivery;
    quote.split_delivery = split;
    quote.impact_summary = evaluated.impact;
    quote.status = 'Released';
    quote.releasedAt = new Date();

    const pdfMeta = await generateAndUploadQuotePdf(quote.toObject(), settings);
    quote.pdf_url = pdfMeta.pdf_url;

    await quote.save();
    return res.json({ quote, pdf: pdfMeta });
  } catch (err) {
    console.error('POST /api/quotes/:id/release error:', err);
    return res.status(500).json({ error: err.message || 'Failed to release quote' });
  }
});

router.get('/:id/pdf', async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    if (!quote.pdf_url) {
      return res.status(404).json({ error: 'PDF not generated yet. Release the quote first.' });
    }

    const expectedLocalKey = `quotes/${quote.quote_number}-v${quote.version || 1}.pdf`;
    const localPath = path.join(UPLOADS_DIR, expectedLocalKey);
    if (fs.existsSync(localPath)) {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${quote.quote_number}-v${quote.version || 1}.pdf"`
      );
      return fs.createReadStream(localPath).pipe(res);
    }

    return res.redirect(quote.pdf_url);
  } catch (err) {
    console.error('GET /api/quotes/:id/pdf error:', err);
    return res.status(500).json({ error: 'Failed to serve quote PDF' });
  }
});

router.post('/:id/client-action', async (req, res) => {
  try {
    const { action, note = '' } = req.body || {};
    if (!['Approved', 'Revision Requested'].includes(action)) {
      return res.status(400).json({ error: 'action must be "Approved" or "Revision Requested"' });
    }

    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    if (quote.status === 'Draft') {
      return res.status(400).json({ error: 'Draft quotes must be released by Admin before client action.' });
    }

    // Reserve/deduct inventory once upon initial approval
    if (action === 'Approved' && !quote.stock_reserved) {
      for (const item of quote.items || []) {
        const qtyNeeded = (item.qty_per_hamper || 1) * quote.quantity;
        const prod = await Product.findById(item.product_id);
        if (prod) {
          prod.stock = Math.max(0, (prod.stock || 0) - qtyNeeded);
          await prod.save();
        }
      }
      quote.stock_reserved = true;
    }

    quote.status = action;
    if (note && String(note).trim()) {
      quote.client_feedback = String(note).trim();
    }
    quote.client_action_history = [
      ...(quote.client_action_history || []),
      {
        action,
        note: String(note || '').trim(),
        at: new Date(),
      },
    ];

    await quote.save();
    return res.json({ quote });
  } catch (err) {
    console.error('POST /api/quotes/:id/client-action error:', err);
    return res.status(500).json({ error: 'Failed to record client action' });
  }
});

router.patch('/:id/status', adminAuth, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!ORDER_MILESTONE_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `status must be one of: ${ORDER_MILESTONE_STATUSES.join(', ')}`,
      });
    }

    const quote = await Quote.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    ).lean();

    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    return res.json({ quote });
  } catch (err) {
    console.error('PATCH /api/quotes/:id/status error:', err);
    return res.status(500).json({ error: 'Failed to update order status' });
  }
});

module.exports = router;
