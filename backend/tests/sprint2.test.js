const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-sprint2';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-pass-2026';

const app = require('../server');
const Product = require('../models/Product');
const PriceSlab = require('../models/PriceSlab');
const BrandingOption = require('../models/BrandingOption');
const Settings = require('../models/Settings');
const Quote = require('../models/Quote');

test('Sprint 2: Atomic stock reservation, 409 rollback, cancel restore, slabs, branding, settings & multi-tier quotes', async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdQuoteIds = [];
  const createdPdfPaths = [];

  // Login as admin to get signed JWT
  const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }),
  });
  assert.equal(loginRes.status, 200);
  const { token: adminToken } = await loginRes.json();

  try {
    // Pick 2 high-stock products (> 20) and 1 low/zero-stock product for tests
    const inStockProducts = await Product.find({ stock: { $gte: 50 } }).limit(2).lean();
    assert.equal(inStockProducts.length, 2, 'Expected at least 2 products with stock >= 50');
    const [p1, p2] = inStockProducts;
    const origP1Stock = p1.stock;
    const origP2Stock = p2.stock;

    // ---------------------------------------------------------
    // 1. Atomic Stock Decrement on Approval + Automatic Rollback on Cancel
    // ---------------------------------------------------------
    const draftRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Atomic Stock Corp',
        recipient_type: 'employee',
        product_ids: [String(p1._id), String(p2._id)],
        quantity: 10,
        branding_method: 'none',
        destination_state: 'Tamil Nadu',
      }),
    });
    assert.equal(draftRes.status, 201);
    const { quote: q1 } = await draftRes.json();
    createdQuoteIds.push(q1._id);

    const releaseRes = await fetch(`${baseUrl}/api/quotes/${q1._id}/release`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ force_override: true }),
    });
    assert.equal(releaseRes.status, 200);
    const releaseData = await releaseRes.json();
    if (releaseData.quote.pdf_url) {
      const pdfName = path.basename(releaseData.quote.pdf_url.split('?')[0]);
      createdPdfPaths.push(path.join(__dirname, '..', 'uploads', 'quotes', pdfName));
    }

    const approveRes = await fetch(`${baseUrl}/api/quotes/shared/${q1.share_token}/client-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'Approved', note: 'Approved for dispatch' }),
    });
    assert.equal(approveRes.status, 200);
    const approveData = await approveRes.json();
    assert.equal(approveData.quote.status, 'Approved');
    assert.equal(approveData.quote.stock_reserved, true);
    assert.equal(approveData.quote.reserved_items.length, 2);

    const p1AfterApprove = await Product.findById(p1._id).lean();
    const p2AfterApprove = await Product.findById(p2._id).lean();
    assert.equal(p1AfterApprove.stock, origP1Stock - 10);
    assert.equal(p2AfterApprove.stock, origP2Stock - 10);

    // Cancel quote -> reserved stock must be restored automatically
    const cancelRes = await fetch(`${baseUrl}/api/quotes/${q1._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    assert.equal(cancelRes.status, 200);
    const cancelData = await cancelRes.json();
    assert.equal(cancelData.stock_restored, true);
    assert.equal(cancelData.quote.stock_reserved, false);
    assert.equal(cancelData.quote.reserved_items.length, 0);

    const p1AfterCancel = await Product.findById(p1._id).lean();
    const p2AfterCancel = await Product.findById(p2._id).lean();
    assert.equal(p1AfterCancel.stock, origP1Stock);
    assert.equal(p2AfterCancel.stock, origP2Stock);

    // ---------------------------------------------------------
    // 2. HTTP 409 Insufficient Stock + Atomic Loop Rollback
    // ---------------------------------------------------------
    const zeroStockProd = await Product.findOne({ stock: 0 }).lean();
    assert.ok(zeroStockProd, 'Expected at least 1 seeded product with stock === 0');

    const failDraftRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Shortfall Rollback Corp',
        recipient_type: 'employee',
        product_ids: [String(p1._id), String(zeroStockProd._id)],
        quantity: 12,
        branding_method: 'none',
        destination_state: 'Tamil Nadu',
      }),
    });
    assert.equal(failDraftRes.status, 201);
    const { quote: qFail } = await failDraftRes.json();
    createdQuoteIds.push(qFail._id);

    const failReleaseRes = await fetch(`${baseUrl}/api/quotes/${qFail._id}/release`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ force_override: true }),
    });
    assert.equal(failReleaseRes.status, 200);
    const failReleaseData = await failReleaseRes.json();
    if (failReleaseData.quote.pdf_url) {
      const pdfName = path.basename(failReleaseData.quote.pdf_url.split('?')[0]);
      createdPdfPaths.push(path.join(__dirname, '..', 'uploads', 'quotes', pdfName));
    }

    const failApproveRes = await fetch(
      `${baseUrl}/api/quotes/shared/${qFail.share_token}/client-action`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'Approved' }),
      }
    );
    assert.equal(failApproveRes.status, 409);
    const failApproveData = await failApproveRes.json();
    assert.ok(Array.isArray(failApproveData.shortfall_items));
    assert.equal(failApproveData.shortfall_items[0].product_id, String(zeroStockProd._id));

    // Critical assertion: p1 stock must NOT remain decremented after qFail 409 failure!
    const p1AfterRollback = await Product.findById(p1._id).lean();
    assert.equal(p1AfterRollback.stock, origP1Stock);

    // ---------------------------------------------------------
    // 3. Admin Slab Editor Endpoints (GET/PUT /api/products/:id/slabs)
    // ---------------------------------------------------------
    const getSlabsRes = await fetch(`${baseUrl}/api/products/${p1._id}/slabs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(getSlabsRes.status, 200);
    const origSlabsData = await getSlabsRes.json();
    const origSlabs = origSlabsData.slabs.map(({ min_qty, max_qty, unit_price_paise }) => ({
      min_qty,
      max_qty,
      unit_price_paise,
    }));

    const customSlabs = [
      { min_qty: 1, max_qty: 49, unit_price_paise: p1.price_paise },
      { min_qty: 50, max_qty: 999999, unit_price_paise: Math.max(1000, p1.price_paise - 2500) },
    ];
    const putSlabsRes = await fetch(`${baseUrl}/api/products/${p1._id}/slabs`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ slabs: customSlabs }),
    });
    assert.equal(putSlabsRes.status, 200);
    const putSlabsData = await putSlabsRes.json();
    assert.equal(putSlabsData.slabs.length, 2);
    assert.equal(putSlabsData.slabs[1].unit_price_paise, customSlabs[1].unit_price_paise);

    // Restore original slabs
    if (origSlabs.length > 0) {
      await fetch(`${baseUrl}/api/products/${p1._id}/slabs`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ slabs: origSlabs }),
      });
    }

    // ---------------------------------------------------------
    // 4. Admin Branding & Logistics Settings Endpoints
    // ---------------------------------------------------------
    const engravingOpt = await BrandingOption.findOne({ method: 'engraving' }).lean();
    assert.ok(engravingOpt);
    const putBrandRes = await fetch(`${baseUrl}/api/branding/${engravingOpt._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        cost_per_unit_paise: engravingOpt.cost_per_unit_paise + 500,
        daily_capacity: engravingOpt.daily_capacity + 20,
      }),
    });
    assert.equal(putBrandRes.status, 200);
    const putBrandData = await putBrandRes.json();
    assert.equal(putBrandData.branding_option.cost_per_unit_paise, engravingOpt.cost_per_unit_paise + 500);

    // Restore branding option
    await fetch(`${baseUrl}/api/branding/${engravingOpt._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        cost_per_unit_paise: engravingOpt.cost_per_unit_paise,
        setup_fee_paise: engravingOpt.setup_fee_paise,
        daily_capacity: engravingOpt.daily_capacity,
      }),
    });

    const settingsDoc = await Settings.findOne({ key: 'singleton' }).lean();
    const putSettingsRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ proof_days: settingsDoc.proof_days + 1 }),
    });
    assert.equal(putSettingsRes.status, 200);
    const putSettingsData = await putSettingsRes.json();
    assert.equal(putSettingsData.settings.proof_days, settingsDoc.proof_days + 1);

    // Restore settings
    await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ proof_days: settingsDoc.proof_days }),
    });

    // ---------------------------------------------------------
    // 5. Multi-Recipient Tier Evaluation, Quote Persistence & PDF
    // ---------------------------------------------------------
    const multiCheckRes = await fetch(`${baseUrl}/api/hampers/check-multi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tiers: [
          {
            tier_label: 'Staff Gift Box',
            recipient_type: 'employee',
            quantity: 15,
            product_ids: [String(p1._id)],
          },
          {
            tier_label: 'Leadership Gift Box',
            recipient_type: 'client',
            quantity: 5,
            product_ids: [String(p1._id), String(p2._id)],
          },
        ],
        branding_method: 'none',
        destination_state: 'Maharashtra',
        deadline_days: 30,
      }),
    });
    assert.equal(multiCheckRes.status, 200);
    const multiCheckData = await multiCheckRes.json();
    assert.equal(multiCheckData.is_multi_tier, true);
    assert.equal(multiCheckData.total_quantity, 20);
    assert.equal(multiCheckData.tiers.length, 2);

    const multiQuoteRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'MultiTier Global Ltd',
        product_ids: [String(p1._id)],
        quantity: 15,
        tiers: [
          {
            tier_label: 'Staff Gift Box',
            recipient_type: 'employee',
            quantity: 15,
            product_ids: [String(p1._id)],
          },
          {
            tier_label: 'Leadership Gift Box',
            recipient_type: 'client',
            quantity: 5,
            product_ids: [String(p1._id), String(p2._id)],
          },
        ],
        branding_method: 'none',
        destination_state: 'Maharashtra',
        deadline_days: 30,
      }),
    });
    assert.equal(multiQuoteRes.status, 201);
    const { quote: qMulti } = await multiQuoteRes.json();
    createdQuoteIds.push(qMulti._id);
    assert.equal(qMulti.quantity, 20);
    assert.equal(qMulti.tiers.length, 2);

    const multiReleaseRes = await fetch(`${baseUrl}/api/quotes/${qMulti._id}/release`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ force_override: true }),
    });
    assert.equal(multiReleaseRes.status, 200);
    const multiReleaseData = await multiReleaseRes.json();
    assert.ok(multiReleaseData.quote.pdf_url);
    if (multiReleaseData.pdf?.storage === 's3') {
      const pdfFetch = await fetch(multiReleaseData.quote.pdf_url);
      assert.equal(pdfFetch.status, 200);
      const pdfBytes = Buffer.from(await pdfFetch.arrayBuffer());
      assert.equal(pdfBytes.subarray(0, 4).toString('utf8'), '%PDF');
    } else {
      const multiPdfName = path.basename(multiReleaseData.quote.pdf_url.split('?')[0]);
      const multiPdfDiskPath = path.join(__dirname, '..', 'uploads', 'quotes', multiPdfName);
      createdPdfPaths.push(multiPdfDiskPath);
      assert.equal(fs.existsSync(multiPdfDiskPath), true);
    }

    // Approve multi-tier quote -> p1 reserved for 15 + 5 = 20 units, p2 reserved for 5 units!
    const multiApproveRes = await fetch(
      `${baseUrl}/api/quotes/shared/${qMulti.share_token}/client-action`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'Approved' }),
      }
    );
    assert.equal(multiApproveRes.status, 200);
    const p1AfterMulti = await Product.findById(p1._id).lean();
    const p2AfterMulti = await Product.findById(p2._id).lean();
    assert.equal(p1AfterMulti.stock, origP1Stock - 20);
    assert.equal(p2AfterMulti.stock, origP2Stock - 5);

    // Cancel multi-tier quote -> all 20 of p1 + 5 of p2 restored
    await fetch(`${baseUrl}/api/quotes/${qMulti._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'Cancelled' }),
    });
    const p1Restored = await Product.findById(p1._id).lean();
    const p2Restored = await Product.findById(p2._id).lean();
    assert.equal(p1Restored.stock, origP1Stock);
    assert.equal(p2Restored.stock, origP2Stock);
  } finally {
    if (createdQuoteIds.length > 0) {
      await Quote.deleteMany({ _id: { $in: createdQuoteIds } });
    }
    for (const p of createdPdfPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await mongoose.disconnect();
    server.close();
  }
});
