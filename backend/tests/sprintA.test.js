const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-sprintA';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-pass-2026';

const app = require('../server');
const Product = require('../models/Product');
const Quote = require('../models/Quote');
const {
  calculateBudgetAndTax,
  evaluateMultiTierOrder,
} = require('../services/calculationEngine');
const { getFreshUrl, getStorageMode } = require('../services/storageService');

const BASE_SETTINGS = {
  box_max_items: 4,
  box_max_size_units: 8,
  packaging_cost_paise: 8000,
  intra_state_freight_paise: 1500000,
  inter_state_freight_paise: 2500000,
  seller_state: 'Tamil Nadu',
  proof_days: 3,
  qc_packing_days: 2,
  transit_days: 3,
  quote_validity_days: 15,
  gst_mode: 'bundled',
  employee_tax_limit_paise: 500000,
  client_tds_limit_paise: 2000000,
};

const BASE_BRANDING = [
  { method: 'none', cost_per_unit_paise: 0, setup_fee_paise: 0, daily_capacity: 9999 },
  { method: 'engraving', cost_per_unit_paise: 4000, setup_fee_paise: 500000, daily_capacity: 250 },
];

test('Sprint A Unit: Weight & carton-aware freight scaling + multi-tier split guidance', () => {
  // 1. Weight omitted -> preserves exact ₹25,000 base freight for 500 units
  const omittedWeight = calculateBudgetAndTax({
    items: [
      { _id: 'a1', name: 'Item 1', price_paise: 60000, gst_rate: 5, hsn: '7419' },
    ],
    quantity: 500,
    brandingMethod: 'none',
    destinationState: 'Maharashtra',
    settings: BASE_SETTINGS,
    brandingOptions: BASE_BRANDING,
  });
  assert.equal(omittedWeight.total_weight_kg, 0);
  assert.equal(omittedWeight.cartons, 25);
  assert.equal(omittedWeight.freight_surcharge_paise, 0);
  assert.equal(omittedWeight.freight_paise, 2500000);

  // 2. Weight > 250kg & 500 units (25 cartons -> 10 extra cartons * ₹450 = ₹4,500 surcharge)
  const heavyOrder = calculateBudgetAndTax({
    items: [
      { _id: 'a2', name: 'Heavy Flask', price_paise: 60000, gst_rate: 5, hsn: '7419', weight_grams: 600 },
    ],
    quantity: 500,
    brandingMethod: 'none',
    destinationState: 'Maharashtra',
    settings: BASE_SETTINGS,
    brandingOptions: BASE_BRANDING,
  });
  assert.equal(heavyOrder.total_weight_kg, 300);
  assert.equal(heavyOrder.cartons, 25);
  assert.equal(heavyOrder.freight_surcharge_paise, 450000);
  assert.equal(heavyOrder.freight_paise, 2950000);

  // 3. Weight <= 250kg even with 500 tiny items -> base freight only
  const lightOrder = calculateBudgetAndTax({
    items: [
      { _id: 'a3', name: 'Light Seed Tag', price_paise: 10000, gst_rate: 5, hsn: '4820', weight_grams: 200 },
    ],
    quantity: 500,
    brandingMethod: 'none',
    destinationState: 'Maharashtra',
    settings: BASE_SETTINGS,
    brandingOptions: BASE_BRANDING,
  });
  assert.equal(lightOrder.total_weight_kg, 100);
  assert.equal(lightOrder.freight_surcharge_paise, 0);
  assert.equal(lightOrder.freight_paise, 2500000);

  // 4. Multi-tier split_delivery guidance when deadline is tight
  const multiSplit = evaluateMultiTierOrder({
    tiersInput: [
      {
        tier_label: 'Staff',
        recipient_type: 'employee',
        quantity: 400,
        items: [
          {
            _id: 'm1',
            name: 'Brass Flask',
            price_paise: 60000,
            gst_rate: 5,
            hsn: '7419',
            size_units: 2,
            stock: 100,
            daily_capacity: 25,
            artisan_group: 'Kumbakonam Metal Crafters',
            branding_methods: ['engraving'],
            weight_grams: 400,
          },
        ],
      },
      {
        tier_label: 'Leadership',
        recipient_type: 'client',
        quantity: 100,
        items: [
          {
            _id: 'm2',
            name: 'Journal',
            price_paise: 20000,
            gst_rate: 5,
            hsn: '4820',
            size_units: 1,
            stock: 600,
            daily_capacity: 40,
            artisan_group: 'Coimbatore Eco Print Collective',
            branding_methods: ['engraving'],
            weight_grams: 200,
          },
        ],
      },
    ],
    brandingMethod: 'engraving',
    destinationState: 'Maharashtra',
    deadlineNum: 15,
    settings: BASE_SETTINGS,
    brandingOptions: BASE_BRANDING,
  });
  assert.equal(multiSplit.checks.passes_deadline, false);
  assert.ok(multiSplit.split_delivery);
  assert.equal(multiSplit.split_delivery.split_recommended, true);
  assert.ok(multiSplit.split_delivery.on_time_qty > 0);
  assert.ok(multiSplit.split_delivery.on_time_days <= 15);
  assert.equal(multiSplit.split_delivery.bottleneck_group, 'Kumbakonam Metal Crafters');
});

test('Sprint A Integration: On-demand S3/local URL refresh, logo upload key, and Batch 2 child order on split approval', async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdQuoteIds = [];
  const createdLocalPaths = [];
  const stockAdjustments = [];

  try {
    // Login admin
    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(loginRes.status, 200);
    const { token: adminToken } = await loginRes.json();

    // 1. Upload 1x1 PNG logo and verify logo_key is returned
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const formData = new FormData();
    formData.append('logo', new Blob([tinyPng], { type: 'image/png' }), 'sprintA-test.png');

    const uploadRes = await fetch(`${baseUrl}/api/uploads/logo`, {
      method: 'POST',
      body: formData,
    });
    assert.equal(uploadRes.status, 201);
    const uploadData = await uploadRes.json();
    assert.ok(uploadData.logo_url);
    assert.ok(uploadData.logo_key);
    assert.match(uploadData.logo_key, /^logos\/.+\.png$/);

    const freshLogoUrl = await getFreshUrl(uploadData.logo_key, uploadData.logo_url);
    assert.ok(freshLogoUrl);
    if (getStorageMode() === 'local') {
      createdLocalPaths.push(path.join(__dirname, '..', 'uploads', uploadData.logo_key));
    }

    // 2. Create a split-delivery quote (375 on-time out of 500 total) and approve it
    const inStockItems = await Product.find({ stock: { $gte: 100 } }).limit(2).lean();
    assert.equal(inStockItems.length, 2);

    const draftRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Split Batch Corp',
        recipient_type: 'employee',
        product_ids: inStockItems.map((p) => String(p._id)),
        quantity: 60,
        branding_method: 'none',
        destination_state: 'Maharashtra',
        logo_url: uploadData.logo_url,
        logo_key: uploadData.logo_key,
        split_delivery: {
          total_requested_qty: 100,
        },
      }),
    });
    assert.equal(draftRes.status, 201);
    const { quote: draftQuote } = await draftRes.json();
    createdQuoteIds.push(draftQuote._id);
    assert.equal(draftQuote.logo_key, uploadData.logo_key);
    assert.equal(draftQuote.split_delivery.split_recommended, true);
    assert.equal(draftQuote.split_delivery.remaining_qty, 40);

    // Release quote with force_override
    const releaseRes = await fetch(`${baseUrl}/api/quotes/${draftQuote._id}/release`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ force_override: true }),
    });
    assert.equal(releaseRes.status, 200);
    const releaseData = await releaseRes.json();
    assert.ok(releaseData.quote.pdf_key);
    assert.match(releaseData.quote.pdf_key, /^quotes\/KT-/);
    if (getStorageMode() === 'local') {
      createdLocalPaths.push(path.join(__dirname, '..', 'uploads', releaseData.quote.pdf_key));
    }

    // Approve via shared token -> Batch 1 reserved, Batch 2 child quote created automatically
    const approveRes = await fetch(
      `${baseUrl}/api/quotes/shared/${draftQuote.share_token}/client-action`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'Approved', note: 'Approve Batch 1 & schedule Batch 2' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approveData = await approveRes.json();
    assert.equal(approveData.quote.status, 'Approved');
    assert.equal(approveData.quote.batch_label, 'Batch 1 (On-Time)');
    assert.ok(approveData.quote.child_quote_id);
    createdQuoteIds.push(approveData.quote.child_quote_id);

    for (const item of inStockItems) {
      stockAdjustments.push({ id: item._id, qty: 60 });
    }

    const batch2 = await Quote.findById(approveData.quote.child_quote_id).lean();
    assert.ok(batch2);
    assert.equal(batch2.quote_number, `${draftQuote.quote_number}-B2`);
    assert.equal(String(batch2.parent_quote_id), String(draftQuote._id));
    assert.equal(batch2.quantity, 40);
    assert.equal(batch2.batch_label, 'Batch 2 (Scheduled)');
    assert.equal(batch2.status, 'Approved');

    // Verify GET /api/quotes/shared/:token returns linked_batch_quote & refreshed URLs
    const sharedRes = await fetch(`${baseUrl}/api/quotes/shared/${draftQuote.share_token}`);
    assert.equal(sharedRes.status, 200);
    const sharedData = await sharedRes.json();
    assert.equal(sharedData.quote.linked_batch_quote.quote_number, `${draftQuote.quote_number}-B2`);
    assert.ok(sharedData.quote.pdf_url);
  } finally {
    for (const adj of stockAdjustments) {
      await Product.findByIdAndUpdate(adj.id, { $inc: { stock: adj.qty } });
    }
    if (createdQuoteIds.length > 0) {
      await Quote.deleteMany({ _id: { $in: createdQuoteIds } });
    }
    for (const p of createdLocalPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await mongoose.disconnect();
    server.close();
  }
});
