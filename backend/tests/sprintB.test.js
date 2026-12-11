const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-sprintB';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-pass-2026';

const app = require('../server');
const Product = require('../models/Product');
const { getStorageMode } = require('../services/storageService');

test('Sprint B: Artisan cluster telemetry, live delivery impact, workshop notes & admin product photo upload', async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdLocalPaths = [];
  let flaskOrig = null;

  try {
    // 1. GET /api/artisans/clusters
    const clustersRes = await fetch(`${baseUrl}/api/artisans/clusters`);
    assert.equal(clustersRes.status, 200);
    const clustersData = await clustersRes.json();
    assert.ok(clustersData.count >= 5);

    const kumbakonam = clustersData.clusters.find(
      (c) => c.artisan_group === 'Kumbakonam Metal Crafters'
    );
    assert.ok(kumbakonam, 'Expected Kumbakonam Metal Crafters cluster');
    assert.ok(kumbakonam.sku_count >= 1);

    const flask = await Product.findOne({ name: 'Handcrafted Brass & Copper Flask' }).lean();
    assert.ok(flask);
    flaskOrig = {
      _id: flask._id,
      stock: flask.stock,
      daily_capacity: flask.daily_capacity,
      live_status_note: flask.live_status_note || '',
      image_url: flask.image_url || null,
      image_key: flask.image_key || null,
      is_simulated: flask.is_simulated,
    };

    // Baseline delivery days for 500 units via POST /api/hampers/check
    const beforeCheckRes = await fetch(`${baseUrl}/api/hampers/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_ids: [String(flask._id)],
        quantity: 500,
        branding_method: 'none',
        destination_state: 'Maharashtra',
      }),
    });
    assert.equal(beforeCheckRes.status, 200);
    const beforeCheck = await beforeCheckRes.json();
    const beforeDays = beforeCheck.delivery.total_working_days;

    // 2. PATCH /api/artisans/clusters/:group/capacity -> boost stock +100 & double capacity
    const patchRes = await fetch(
      `${baseUrl}/api/artisans/clusters/${encodeURIComponent('Kumbakonam Metal Crafters')}/capacity`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: String(flask._id),
          stock_delta: 100,
          daily_capacity: 50,
        }),
      }
    );
    assert.equal(patchRes.status, 200);
    const patchData = await patchRes.json();
    assert.equal(patchData.products[0].stock, flaskOrig.stock + 100);
    assert.equal(patchData.products[0].daily_capacity, 50);

    // Re-check delivery days immediately reflects increased stock & capacity
    const afterCheckRes = await fetch(`${baseUrl}/api/hampers/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_ids: [String(flask._id)],
        quantity: 500,
        branding_method: 'none',
        destination_state: 'Maharashtra',
      }),
    });
    assert.equal(afterCheckRes.status, 200);
    const afterCheck = await afterCheckRes.json();
    assert.ok(
      afterCheck.delivery.total_working_days < beforeDays,
      `Expected days (${afterCheck.delivery.total_working_days}) < baseline (${beforeDays})`
    );

    // 3. POST /api/artisans/clusters/:group/note -> publish workshop live status note
    const noteRes = await fetch(
      `${baseUrl}/api/artisans/clusters/${encodeURIComponent('Kumbakonam Metal Crafters')}/note`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          live_status_note: 'Batch hammering 50 flasks/day live in Kumbakonam!',
        }),
      }
    );
    assert.equal(noteRes.status, 200);

    const clustersAfterNote = await (await fetch(`${baseUrl}/api/artisans/clusters`)).json();
    const kumbakonamUpdated = clustersAfterNote.clusters.find(
      (c) => c.artisan_group === 'Kumbakonam Metal Crafters'
    );
    assert.equal(
      kumbakonamUpdated.live_status_note,
      'Batch hammering 50 flasks/day live in Kumbakonam!'
    );

    // 4. POST /api/uploads/product-image (401 unauth, 201 admin auth) + attach to Product
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const unauthForm = new FormData();
    unauthForm.append('image', new Blob([tinyPng], { type: 'image/png' }), 'flask-unauth.png');
    const unauthUpload = await fetch(`${baseUrl}/api/uploads/product-image`, {
      method: 'POST',
      body: unauthForm,
    });
    assert.equal(unauthUpload.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(loginRes.status, 200);
    const { token: adminToken } = await loginRes.json();

    const authForm = new FormData();
    authForm.append('image', new Blob([tinyPng], { type: 'image/png' }), 'flask-verified.png');
    const authUpload = await fetch(`${baseUrl}/api/uploads/product-image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: authForm,
    });
    assert.equal(authUpload.status, 201);
    const uploadData = await authUpload.json();
    assert.ok(uploadData.image_url);
    assert.match(uploadData.image_key, /^products\/.+\.png$/);
    if (getStorageMode() === 'local') {
      createdLocalPaths.push(path.join(__dirname, '..', 'uploads', uploadData.image_key));
    }

    const putRes = await fetch(`${baseUrl}/api/products/${flask._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        image_url: uploadData.image_url,
        image_key: uploadData.image_key,
      }),
    });
    assert.equal(putRes.status, 200);
    const putData = await putRes.json();
    assert.equal(putData.product.is_simulated, false);
    assert.equal(putData.product.image_key, uploadData.image_key);

    const listRes = await fetch(`${baseUrl}/api/products`);
    const listData = await listRes.json();
    const fetchedFlask = listData.products.find((p) => String(p._id) === String(flask._id));
    assert.ok(fetchedFlask.image_url);
    assert.equal(fetchedFlask.is_simulated, false);
  } finally {
    if (flaskOrig) {
      await Product.findByIdAndUpdate(flaskOrig._id, {
        $set: {
          stock: flaskOrig.stock,
          daily_capacity: flaskOrig.daily_capacity,
          live_status_note: flaskOrig.live_status_note,
          image_url: flaskOrig.image_url,
          image_key: flaskOrig.image_key,
          is_simulated: flaskOrig.is_simulated,
        },
      });
    }
    for (const p of createdLocalPaths) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await mongoose.disconnect();
    server.close();
  }
});
