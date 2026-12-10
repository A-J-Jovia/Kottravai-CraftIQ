const express = require('express');
const crypto = require('crypto');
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
  evaluateMultiTierOrder,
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
  'Cancelled',
  'Draft',
  'Revision Requested',
];

const ROLLBACK_STATUSES = new Set(['Cancelled', 'Draft', 'Revision Requested']);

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

async function enrichQuoteItems(quote) {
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
  return quote;
}

function serveQuotePdfFile(quote, res) {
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
}

/**
 * Aggregate total product units needed across single-tier or multi-tier quote.
 */
function aggregateQuoteReservationNeeds(quote) {
  const needs = new Map();

  const addItem = (item, tierQty) => {
    const pid = String(item.product_id);
    const qtyNeeded = (item.qty_per_hamper || 1) * Number(tierQty);
    if (!needs.has(pid)) {
      needs.set(pid, { product_id: item.product_id, name: item.name, neededQty: 0 });
    }
    needs.get(pid).neededQty += qtyNeeded;
  };

  if (Array.isArray(quote.tiers) && quote.tiers.length > 0) {
    for (const tier of quote.tiers) {
      for (const item of tier.items || []) {
        addItem(item, tier.quantity);
      }
    }
  } else {
    for (const item of quote.items || []) {
      addItem(item, quote.quantity);
    }
  }

  return [...needs.values()];
}

async function rollbackReservedItems(reservedList = []) {
  for (const entry of reservedList) {
    if (entry.product_id && entry.qty_reserved > 0) {
      await Product.findByIdAndUpdate(entry.product_id, {
        $inc: { stock: entry.qty_reserved },
      });
    }
  }
}

async function releaseReservedStockOnQuote(quote) {
  if (!quote.stock_reserved || !Array.isArray(quote.reserved_items) || quote.reserved_items.length === 0) {
    quote.stock_reserved = false;
    quote.reserved_items = [];
    return false;
  }
  await rollbackReservedItems(quote.reserved_items);
  quote.stock_reserved = false;
  quote.reserved_items = [];
  return true;
}

async function recordClientActionOnQuote(quote, action, note = '') {
  if (quote.status === 'Draft') {
    const err = new Error('Draft quotes must be released by Admin before client action.');
    err.statusCode = 400;
    throw err;
  }

  if (action === 'Approved' && !quote.stock_reserved) {
    const neededList = aggregateQuoteReservationNeeds(quote);
    const decremented = [];

    for (const entry of neededList) {
      const updated = await Product.findOneAndUpdate(
        { _id: entry.product_id, stock: { $gte: entry.neededQty } },
        { $inc: { stock: -entry.neededQty } },
        { new: true }
      );

      if (!updated) {
        // Atomic check failed — roll back any prior decrements in this loop
        await rollbackReservedItems(decremented);
        const currentDoc = await Product.findById(entry.product_id).select('stock name').lean();
        const err = new Error('Insufficient stock to approve order');
        err.statusCode = 409;
        err.shortfall_items = [
          {
            product_id: String(entry.product_id),
            name: currentDoc?.name || entry.name,
            needed_qty: entry.neededQty,
            available_stock: currentDoc?.stock ?? 0,
          },
        ];
        throw err;
      }

      decremented.push({
        product_id: entry.product_id,
        qty_reserved: entry.neededQty,
      });
    }

    quote.reserved_items = decremented;
    quote.stock_reserved = true;
  } else if (action === 'Revision Requested' && quote.stock_reserved) {
    await releaseReservedStockOnQuote(quote);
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
  return quote;
}

// Admin-protected quote listing
router.get('/', adminAuth, async (req, res) => {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 }).lean();
    return res.json({ quotes });
  } catch (err) {
    console.error('GET /api/quotes error:', err);
    return res.status(500).json({ error: 'Failed to list quotes' });
  }
});

// Public buyer endpoint to save a Draft quote (single-tier or multi-tier)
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
      tiers = [],
    } = req.body || {};

    const hasMultiTier = Array.isArray(tiers) && tiers.length > 0;
    const normBranding = branding_method || 'none';
    const deadlineNum = deadline_days != null ? Number(deadline_days) : null;

    if (hasMultiTier) {
      const allTierProductIds = [
        ...new Set(tiers.flatMap((t) => (t.product_ids || []).map((id) => String(id)))),
      ];
      if (
        allTierProductIds.length === 0 ||
        !allTierProductIds.every((id) => mongoose.Types.ObjectId.isValid(id))
      ) {
        return res.status(400).json({ error: 'Each tier requires valid product_ids' });
      }
      const { products, settings, brandingOptions, priceSlabs } =
        await loadQuoteEngineContext(allTierProductIds);
      const productMap = new Map(products.map((p) => [String(p._id), p]));

      const hydratedTiers = tiers.map((t, idx) => {
        const q = Number(t.quantity);
        if (!Number.isInteger(q) || q < 1) {
          throw new Error(`Tier ${idx + 1} quantity must be a positive integer`);
        }
        const items = (t.product_ids || []).map((id) => productMap.get(String(id))).filter(Boolean);
        if (items.length === 0) {
          throw new Error(`Tier ${idx + 1} has no valid products`);
        }
        return {
          tier_label: String(t.tier_label || `Tier ${idx + 1}`).trim(),
          recipient_type: t.recipient_type === 'client' ? 'client' : 'employee',
          quantity: q,
          items,
        };
      });

      const destState = destination_state || settings.seller_state;
      const multiEval = evaluateMultiTierOrder({
        tiersInput: hydratedTiers,
        brandingMethod: normBranding,
        destinationState: destState,
        deadlineNum,
        settings,
        brandingOptions,
        priceSlabs,
      });

      const primaryTier = multiEval.tiers[0];
      const quote = await Quote.create({
        quote_number: generateQuoteNumber(),
        share_token: crypto.randomBytes(16).toString('hex'),
        client_name: String(client_name || 'Corporate Client').trim(),
        recipient_type: primaryTier.recipient_type,
        raw_brief: String(raw_brief || ''),
        confirmed_requirements: {
          ...confirmed_requirements,
          branding_method: normBranding,
          destination_state: destState,
          deadline_days: deadlineNum,
        },
        selected_option_type: 'multi_tier',
        items: primaryTier.items,
        quantity: multiEval.total_quantity,
        tiers: multiEval.tiers,
        logo_url: String(logo_url || ''),
        split_delivery: null,
        pricing_breakdown: {
          ...primaryTier.pricing,
          quantity: multiEval.total_quantity,
          pre_tax_unit_paise: Math.round(
            multiEval.combined_pre_tax_total_paise / multiEval.total_quantity
          ),
          active_gst_paise: Math.round(
            multiEval.combined_gst_total_paise / multiEval.total_quantity
          ),
          final_unit_paise: Math.round(
            multiEval.combined_grand_total_paise / multiEval.total_quantity
          ),
          grand_total_paise: multiEval.combined_grand_total_paise,
          combined_pre_tax_total_paise: multiEval.combined_pre_tax_total_paise,
          combined_gst_total_paise: multiEval.combined_gst_total_paise,
          is_multi_tier: true,
        },
        tax_optimization: {
          ...primaryTier.pricing.tax_optimization,
          total_tax_savings_paise: multiEval.combined_tax_savings_paise,
        },
        delivery_estimate: multiEval.delivery,
        impact_summary: multiEval.impact,
        status: 'Draft',
        version: 1,
      });

      return res.status(201).json({ quote });
    }

    // Standard single-tier quote creation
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
      share_token: crypto.randomBytes(16).toString('hex'),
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
      tiers: [],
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

// Public shareable Impact Passport & Client Approval routes
router.get('/shared/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{32}$/i.test(token)) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }
    const quote = await Quote.findOne({ share_token: token }).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }
    await enrichQuoteItems(quote);
    return res.json({ quote });
  } catch (err) {
    console.error('GET /api/quotes/shared/:token error:', err);
    return res.status(500).json({ error: 'Failed to load shared quote' });
  }
});

router.get('/shared/:token/pdf', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{32}$/i.test(token)) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }
    const quote = await Quote.findOne({ share_token: token }).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }
    return serveQuotePdfFile(quote, res);
  } catch (err) {
    console.error('GET /api/quotes/shared/:token/pdf error:', err);
    return res.status(500).json({ error: 'Failed to serve quote PDF' });
  }
});

router.post('/shared/:token/client-action', async (req, res) => {
  try {
    const { action, note = '' } = req.body || {};
    if (!['Approved', 'Revision Requested'].includes(action)) {
      return res.status(400).json({ error: 'action must be "Approved" or "Revision Requested"' });
    }

    const token = String(req.params.token || '').trim();
    if (!/^[a-f0-9]{32}$/i.test(token)) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }

    const quote = await Quote.findOne({ share_token: token });
    if (!quote) {
      return res.status(404).json({ error: 'Shared quote link not found' });
    }

    await recordClientActionOnQuote(quote, action, note);
    return res.json({ quote });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({
        error: err.message,
        ...(err.shortfall_items ? { shortfall_items: err.shortfall_items } : {}),
      });
    }
    console.error('POST /api/quotes/shared/:token/client-action error:', err);
    return res.status(500).json({ error: 'Failed to record client action' });
  }
});

// Admin-protected single-quote lookup
router.get('/:id', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { quote_number: id };
    const quote = await Quote.findOne(query).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    await enrichQuoteItems(quote);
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
      if (!Array.isArray(quote.tiers) || quote.tiers.length === 0) {
        quote.quantity = q;
      }
    }
    if (recipient_type && ['employee', 'client'].includes(recipient_type)) {
      quote.recipient_type = recipient_type;
    }

    const allIds =
      Array.isArray(quote.tiers) && quote.tiers.length > 0
        ? [
            ...new Set(
              quote.tiers.flatMap((t) => (t.items || []).map((i) => i.product_id))
            ),
          ]
        : quote.items.map((i) => i.product_id);

    const { products, settings, brandingOptions, priceSlabs } =
      await loadQuoteEngineContext(allIds);
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const conf = quote.confirmed_requirements || {};
    const normBranding = conf.branding_method || 'none';
    const destState = conf.destination_state || settings.seller_state;
    const deadlineNum = conf.deadline_days ? Number(conf.deadline_days) : null;

    if (Array.isArray(quote.tiers) && quote.tiers.length > 0) {
      const tiersInput = quote.tiers.map((t) => ({
        tier_label: t.tier_label,
        recipient_type: t.recipient_type,
        quantity: t.quantity,
        items: (t.items || []).map((snap) => ({
          ...(productMap.get(String(snap.product_id)) || snap),
          _id: snap.product_id,
          qty_per_hamper: snap.qty_per_hamper || 1,
        })),
      }));
      const multiEval = evaluateMultiTierOrder({
        tiersInput,
        brandingMethod: normBranding,
        destinationState: destState,
        deadlineNum,
        settings,
        brandingOptions,
        priceSlabs,
      });
      const primary = multiEval.tiers[0];
      quote.items = primary.items;
      quote.tiers = multiEval.tiers;
      quote.quantity = multiEval.total_quantity;
      quote.pricing_breakdown = {
        ...primary.pricing,
        quantity: multiEval.total_quantity,
        pre_tax_unit_paise: Math.round(
          multiEval.combined_pre_tax_total_paise / multiEval.total_quantity
        ),
        active_gst_paise: Math.round(
          multiEval.combined_gst_total_paise / multiEval.total_quantity
        ),
        final_unit_paise: Math.round(
          multiEval.combined_grand_total_paise / multiEval.total_quantity
        ),
        grand_total_paise: multiEval.combined_grand_total_paise,
        combined_pre_tax_total_paise: multiEval.combined_pre_tax_total_paise,
        combined_gst_total_paise: multiEval.combined_gst_total_paise,
        is_multi_tier: true,
      };
      quote.tax_optimization = {
        ...primary.pricing.tax_optimization,
        total_tax_savings_paise: multiEval.combined_tax_savings_paise,
      };
      quote.delivery_estimate = multiEval.delivery;
      quote.impact_summary = multiEval.impact;
      quote.version = (quote.version || 1) + 1;
      await quote.save();
      return res.json({ quote });
    }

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

    if (!quote.share_token) {
      quote.share_token = crypto.randomBytes(16).toString('hex');
    }

    const conf = quote.confirmed_requirements || {};
    const normBranding = conf.branding_method || 'none';
    const deadlineNum = conf.deadline_days ? Number(conf.deadline_days) : null;

    if (Array.isArray(quote.tiers) && quote.tiers.length > 0) {
      const allIds = [
        ...new Set(quote.tiers.flatMap((t) => (t.items || []).map((i) => i.product_id))),
      ];
      const { products, settings, brandingOptions, priceSlabs } =
        await loadQuoteEngineContext(allIds);
      const productMap = new Map(products.map((p) => [String(p._id), p]));
      const destState = conf.destination_state || settings.seller_state;

      const tiersInput = quote.tiers.map((t) => ({
        tier_label: t.tier_label,
        recipient_type: t.recipient_type,
        quantity: t.quantity,
        items: (t.items || []).map((snap) => ({
          ...(productMap.get(String(snap.product_id)) || snap),
          _id: snap.product_id,
          qty_per_hamper: snap.qty_per_hamper || 1,
        })),
      }));

      const multiEval = evaluateMultiTierOrder({
        tiersInput,
        brandingMethod: normBranding,
        destinationState: destState,
        deadlineNum,
        settings,
        brandingOptions,
        priceSlabs,
      });

      const reasons = [];
      if (!multiEval.checks.passes_box_fit) reasons.push('One or more tiers exceed box capacity.');
      if (!multiEval.checks.passes_branding) reasons.push('One or more tier items do not support selected branding.');
      if (!multiEval.checks.passes_deadline) {
        reasons.push(`Combined order requires ${multiEval.delivery.total_working_days} working days, missing ${deadlineNum}-day deadline.`);
      }

      if (!multiEval.all_checks_passed && !force_override) {
        return res.status(400).json({ error: 'Release blocked', reasons, checks: multiEval.checks });
      }

      if (quote.status === 'Released') {
        quote.version = (quote.version || 1) + 1;
      }

      const primary = multiEval.tiers[0];
      quote.items = primary.items;
      quote.tiers = multiEval.tiers;
      quote.quantity = multiEval.total_quantity;
      quote.pricing_breakdown = {
        ...primary.pricing,
        quantity: multiEval.total_quantity,
        pre_tax_unit_paise: Math.round(
          multiEval.combined_pre_tax_total_paise / multiEval.total_quantity
        ),
        active_gst_paise: Math.round(
          multiEval.combined_gst_total_paise / multiEval.total_quantity
        ),
        final_unit_paise: Math.round(
          multiEval.combined_grand_total_paise / multiEval.total_quantity
        ),
        grand_total_paise: multiEval.combined_grand_total_paise,
        combined_pre_tax_total_paise: multiEval.combined_pre_tax_total_paise,
        combined_gst_total_paise: multiEval.combined_gst_total_paise,
        is_multi_tier: true,
      };
      quote.tax_optimization = {
        ...primary.pricing.tax_optimization,
        total_tax_savings_paise: multiEval.combined_tax_savings_paise,
      };
      quote.delivery_estimate = multiEval.delivery;
      quote.impact_summary = multiEval.impact;
      quote.status = 'Released';
      quote.releasedAt = new Date();

      const pdfMeta = await generateAndUploadQuotePdf(quote.toObject(), settings);
      quote.pdf_url = pdfMeta.pdf_url;
      await quote.save();
      return res.json({ quote, pdf: pdfMeta });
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

    const destState = conf.destination_state || settings.seller_state;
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

router.get('/:id/pdf', adminAuth, async (req, res) => {
  try {
    const quote = await Quote.findById(req.params.id).lean();
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }
    return serveQuotePdfFile(quote, res);
  } catch (err) {
    console.error('GET /api/quotes/:id/pdf error:', err);
    return res.status(500).json({ error: 'Failed to serve quote PDF' });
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

    const quote = await Quote.findById(req.params.id);
    if (!quote) {
      return res.status(404).json({ error: 'Quote not found' });
    }

    let stockRestored = false;
    if (ROLLBACK_STATUSES.has(status) && quote.stock_reserved) {
      stockRestored = await releaseReservedStockOnQuote(quote);
    }

    quote.status = status;
    await quote.save();
    return res.json({ quote, stock_restored: stockRestored });
  } catch (err) {
    console.error('PATCH /api/quotes/:id/status error:', err);
    return res.status(500).json({ error: 'Failed to update order status' });
  }
});

module.exports = router;
