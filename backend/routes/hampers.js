const express = require('express');
const mongoose = require('mongoose');

const Product = require('../models/Product');
const Settings = require('../models/Settings');
const BrandingOption = require('../models/BrandingOption');
const PriceSlab = require('../models/PriceSlab');
const { evaluateHamperConfiguration, evaluateMultiTierOrder } = require('../services/calculationEngine');
const { selectHamperOptions } = require('../services/hamperSelector');
const { parseSwapInstructionWithAI } = require('../services/briefParser');
const { getFreshUrl } = require('../services/storageService');

const router = express.Router();

async function loadEngineContext() {
  const [rawProducts, settingsDoc, brandingOptions, priceSlabs] = await Promise.all([
    Product.find().sort({ createdAt: 1, _id: 1 }).lean(),
    Settings.findOne({ key: 'singleton' }).lean(),
    BrandingOption.find().lean(),
    PriceSlab.find().lean(),
  ]);

  const products = await Promise.all(
    rawProducts.map(async (p) => ({
      ...p,
      image_url: p.image_key ? await getFreshUrl(p.image_key, p.image_url || '') : p.image_url || null,
    }))
  );

  if (!settingsDoc) {
    throw new Error('Settings document not found. Run npm run seed first.');
  }

  return { products, settings: settingsDoc, brandingOptions, priceSlabs };
}

router.post('/recommend', async (req, res) => {
  try {
    const {
      quantity,
      max_budget_paise = null,
      budget_includes_gst = true,
      deadline_days = null,
      categories = [],
      branding_method = 'none',
      destination_state = 'Tamil Nadu',
      recipient_type = 'employee',
    } = req.body || {};

    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      return res.status(400).json({ error: 'quantity must be a positive integer' });
    }

    const budgetNum = max_budget_paise != null ? Number(max_budget_paise) : null;
    if (budgetNum != null && (!Number.isInteger(budgetNum) || budgetNum <= 0)) {
      return res.status(400).json({ error: 'max_budget_paise must be a positive integer in paise' });
    }

    const deadlineNum = deadline_days != null ? Number(deadline_days) : null;
    if (deadlineNum != null && (!Number.isInteger(deadlineNum) || deadlineNum <= 0)) {
      return res.status(400).json({ error: 'deadline_days must be a positive integer' });
    }

    const { products, settings, brandingOptions, priceSlabs } = await loadEngineContext();

    const result = selectHamperOptions({
      quantity: qtyNum,
      max_budget_paise: budgetNum,
      budget_includes_gst: Boolean(budget_includes_gst),
      deadline_days: deadlineNum,
      categories: Array.isArray(categories) ? categories : [],
      branding_method: branding_method || 'none',
      destination_state: destination_state || settings.seller_state,
      recipient_type: recipient_type || 'employee',
      products,
      settings,
      brandingOptions,
      priceSlabs,
    });

    return res.json(result);
  } catch (err) {
    console.error('POST /api/hampers/recommend error:', err);
    return res.status(500).json({ error: err.message || 'Failed to recommend hampers' });
  }
});

router.post('/check', async (req, res) => {
  try {
    const {
      product_ids = [],
      quantity,
      max_budget_paise = null,
      budget_includes_gst = true,
      deadline_days = null,
      branding_method = 'none',
      destination_state = 'Tamil Nadu',
      recipient_type = 'employee',
    } = req.body || {};

    if (!Array.isArray(product_ids) || product_ids.length === 0) {
      return res.status(400).json({ error: 'product_ids must be a non-empty array' });
    }

    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      return res.status(400).json({ error: 'quantity must be a positive integer' });
    }

    const validObjectIds = product_ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (validObjectIds.length !== product_ids.length) {
      return res.status(400).json({ error: 'One or more product_ids are invalid ObjectIds' });
    }

    const { products, settings, brandingOptions, priceSlabs } = await loadEngineContext();
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const selectedItems = [];
    for (const id of product_ids) {
      const found = productMap.get(String(id));
      if (!found) {
        return res.status(404).json({ error: `Product not found: ${id}` });
      }
      selectedItems.push(found);
    }

    const normBranding = branding_method || 'none';
    const budgetNum = max_budget_paise != null ? Number(max_budget_paise) : null;
    const deadlineNum = deadline_days != null ? Number(deadline_days) : null;

    const evaluated = evaluateHamperConfiguration({
      selectedItems,
      qtyNum,
      budgetNum,
      budgetIncludesGst: Boolean(budget_includes_gst),
      deadlineNum,
      normBranding,
      destinationState: destination_state || settings.seller_state,
      recipientType: recipient_type || 'employee',
      settings,
      brandingOptions,
      priceSlabs,
    });

    return res.json(evaluated);
  } catch (err) {
    console.error('POST /api/hampers/check error:', err);
    return res.status(500).json({ error: err.message || 'Failed to check hamper configuration' });
  }
});

function scoreTextMatch(item, hint) {
  if (!hint) return 0;
  const tokens = String(hint)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !['something', 'item', 'product', 'under', 'below', 'less', 'than', 'gst'].includes(t));
  if (tokens.length === 0) return 0;
  const haystack = `${item.name} ${item.category} ${(item.tags || []).join(' ')} ${item.description || ''}`.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (haystack.includes(token)) score += 1;
  }
  return score;
}

router.post('/nl-edit', async (req, res) => {
  try {
    const {
      instruction,
      product_ids = [],
      quantity,
      max_budget_paise = null,
      budget_includes_gst = true,
      deadline_days = null,
      branding_method = 'none',
      destination_state = 'Tamil Nadu',
      recipient_type = 'employee',
    } = req.body || {};

    if (!instruction || typeof instruction !== 'string' || !instruction.trim()) {
      return res.status(400).json({ error: 'instruction is required' });
    }
    if (!Array.isArray(product_ids) || product_ids.length === 0) {
      return res.status(400).json({ error: 'product_ids must be a non-empty array' });
    }
    const qtyNum = Number(quantity);
    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      return res.status(400).json({ error: 'quantity must be a positive integer' });
    }

    const { products, settings, brandingOptions, priceSlabs } = await loadEngineContext();
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const selectedItems = [];
    for (const id of product_ids) {
      const found = productMap.get(String(id));
      if (!found) {
        return res.status(404).json({ error: `Product not found: ${id}` });
      }
      selectedItems.push(found);
    }

    const intent = await parseSwapInstructionWithAI(instruction, selectedItems);
    const normBranding = branding_method || 'none';
    const budgetNum = max_budget_paise != null ? Number(max_budget_paise) : null;
    const deadlineNum = deadline_days != null ? Number(deadline_days) : null;

    // Identify target item index
    let targetIdx = selectedItems.length - 1;
    if (intent.prefer_lower_gst && !intent.target_hint) {
      let maxGst = -1;
      selectedItems.forEach((item, idx) => {
        if (item.gst_rate > maxGst) {
          maxGst = item.gst_rate;
          targetIdx = idx;
        }
      });
    } else if (intent.target_hint) {
      let bestScore = 0;
      selectedItems.forEach((item, idx) => {
        const s = scoreTextMatch(item, intent.target_hint);
        if (s > bestScore) {
          bestScore = s;
          targetIdx = idx;
        }
      });
    }

    let updatedItems = [...selectedItems];
    let removed_item = null;
    let added_item = null;
    let swap_summary = '';

    if (intent.action === 'remove') {
      if (updatedItems.length <= 2) {
        return res.status(400).json({ error: 'A hamper must retain at least 2 items.' });
      }
      removed_item = updatedItems[targetIdx];
      updatedItems.splice(targetIdx, 1);
      swap_summary = `Removed "${removed_item.name}".`;
    } else {
      const isAdd = intent.action === 'add' && updatedItems.length < settings.box_max_items;
      if (!isAdd) {
        removed_item = updatedItems[targetIdx];
      }

      const currentIds = new Set(updatedItems.map((i) => String(i._id)));
      const usedSize = updatedItems.reduce((s, i) => s + (i.size_units || 1), 0) - (removed_item ? removed_item.size_units || 1 : 0);
      const remainingSize = (settings.box_max_size_units || 8) - usedSize;
      const maxPricePaise = intent.max_price_rupees ? Math.round(intent.max_price_rupees * 100) : null;

      let pool = products.filter((p) => {
        if (currentIds.has(String(p._id))) return false;
        if ((p.size_units || 1) > remainingSize) return false;
        if (normBranding !== 'none' && !(p.branding_methods || []).includes(normBranding)) return false;
        if (maxPricePaise != null && p.price_paise > maxPricePaise) return false;
        return true;
      });

      // Fallback if strict branding/price left 0 candidates: relax branding only if needed, or report
      if (pool.length === 0) {
        return res.status(400).json({
          error: `No eligible catalog product matched your edit (${
            maxPricePaise ? `under ₹${intent.max_price_rupees}` : 'box fit/branding constraints'
          }).`,
          intent,
        });
      }

      pool.sort((a, b) => {
        const scoreItem = (p) => {
          let score = 0;
          if (intent.preferred_category && p.category === intent.preferred_category) score += 40;
          score += scoreTextMatch(p, intent.replacement_hint) * 25;
          if (intent.prefer_lower_gst && p.gst_rate === 5) score += 50;
          if (p.stock > 0) score += 10;
          score += (p.premium_score || 0) * 0.1;
          return score;
        };
        return scoreItem(b) - scoreItem(a) || a.price_paise - b.price_paise;
      });

      added_item = pool[0];
      if (isAdd) {
        updatedItems.push(added_item);
        swap_summary = `Added "${added_item.name}" (₹${added_item.price_paise / 100}).`;
      } else {
        updatedItems[targetIdx] = added_item;
        swap_summary = `Swapped "${removed_item.name}" for "${added_item.name}" (₹${
          added_item.price_paise / 100
        }, GST ${added_item.gst_rate}%).`;
      }
    }

    const evaluated = evaluateHamperConfiguration({
      selectedItems: updatedItems,
      qtyNum,
      budgetNum,
      budgetIncludesGst: Boolean(budget_includes_gst),
      deadlineNum,
      normBranding,
      destinationState: destination_state || settings.seller_state,
      recipientType: recipient_type || 'employee',
      settings,
      brandingOptions,
      priceSlabs,
    });

    return res.json({
      swap_summary,
      intent,
      removed_item,
      added_item,
      updated_product_ids: updatedItems.map((i) => String(i._id)),
      ...evaluated,
    });
  } catch (err) {
    console.error('POST /api/hampers/nl-edit error:', err);
    return res.status(500).json({ error: err.message || 'Failed to apply natural-language edit' });
  }
});

// POST /api/hampers/check-multi - Evaluate multi-recipient tier hampers combined in one order
router.post('/check-multi', async (req, res) => {
  try {
    const {
      tiers = [],
      deadline_days,
      branding_method = 'none',
      destination_state,
    } = req.body || {};

    if (!Array.isArray(tiers) || tiers.length === 0) {
      return res.status(400).json({ error: 'At least one tier is required' });
    }

    const { products, settings, brandingOptions, priceSlabs } = await loadEngineContext();
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const tiersInput = tiers.map((tier, idx) => {
      const ids = Array.isArray(tier.product_ids) ? tier.product_ids.map(String) : [];
      const selectedItems = ids.map((id) => productMap.get(id)).filter(Boolean);
      return {
        tier_label: tier.tier_label || `Tier ${idx + 1}`,
        recipient_type: tier.recipient_type === 'client' ? 'client' : 'employee',
        quantity: Number(tier.quantity),
        max_budget_paise:
          tier.max_budget_paise !== undefined && tier.max_budget_paise !== null
            ? Number(tier.max_budget_paise)
            : null,
        budget_includes_gst: tier.budget_includes_gst !== false,
        items: selectedItems,
      };
    });

    if (tiersInput.some((t) => !Number.isFinite(t.quantity) || t.quantity < 1 || t.items.length === 0)) {
      return res.status(400).json({ error: 'Each tier requires a valid quantity >= 1 and at least 1 valid product_id' });
    }

    const deadlineNum =
      deadline_days !== undefined && deadline_days !== null && deadline_days !== ''
        ? Number(deadline_days)
        : null;

    const evaluated = evaluateMultiTierOrder({
      tiersInput,
      brandingMethod: String(branding_method || 'none').toLowerCase(),
      destinationState: destination_state || settings.seller_state,
      deadlineNum,
      settings,
      brandingOptions,
      priceSlabs,
    });

    return res.json(evaluated);
  } catch (err) {
    console.error('POST /api/hampers/check-multi error:', err);
    return res.status(500).json({ error: err.message || 'Failed to check multi-tier order' });
  }
});

module.exports = router;
