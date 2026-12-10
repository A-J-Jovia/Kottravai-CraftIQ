const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-sprint1';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'test-admin-pass-2026';

const {
  adminAuth,
  signAdminToken,
  verifyAdminPassword,
} = require('../middleware/adminAuth');
const app = require('../server');
const Product = require('../models/Product');
const Quote = require('../models/Quote');

test('Bcrypt password verification & signed JWT middleware reject static tokens', async () => {
  const customHash = bcrypt.hashSync('custom-secret-99', 8);
  const prevHash = process.env.ADMIN_PASSWORD_HASH;
  process.env.ADMIN_PASSWORD_HASH = customHash;

  try {
    assert.equal(await verifyAdminPassword('custom-secret-99'), true);
    assert.equal(await verifyAdminPassword('wrong-password'), false);
    assert.equal(await verifyAdminPassword(''), false);
  } finally {
    if (prevHash === undefined) delete process.env.ADMIN_PASSWORD_HASH;
    else process.env.ADMIN_PASSWORD_HASH = prevHash;
  }

  const token = signAdminToken();
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(decoded.role, 'admin');

  // Verify adminAuth middleware accepts real JWT and rejects static/missing token
  let nextCalled = false;
  adminAuth(
    { headers: { authorization: `Bearer ${token}` } },
    { status: () => ({ json: () => {} }) },
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, true);

  let statusCode = 0;
  adminAuth(
    { headers: { authorization: 'Bearer kottravai-admin-session-2026' } },
    {
      status(code) {
        statusCode = code;
        return { json: () => {} };
      },
    },
    () => {}
  );
  assert.equal(statusCode, 401);
});

test('HTTP Security: JWT login, 401 on unauth GET /api/quotes, share_token access & CORS allowlist', async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  let createdQuoteId = null;
  let createdPdfPath = null;

  try {
    // 1. Admin login with wrong password -> 401
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong-password' }),
    });
    assert.equal(badLogin.status, 401);

    // 2. Admin login with valid password -> signed JWT (3 segments)
    const okLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(okLogin.status, 200);
    const loginData = await okLogin.json();
    assert.equal(loginData.token.split('.').length, 3);
    assert.notEqual(loginData.token, 'kottravai-admin-session-2026');

    // 3. Unauthenticated GET /api/quotes -> 401
    const unauthList = await fetch(`${baseUrl}/api/quotes`);
    assert.equal(unauthList.status, 401);

    // 4. Static legacy token on GET /api/quotes -> 401
    const staticAuthList = await fetch(`${baseUrl}/api/quotes`, {
      headers: { Authorization: 'Bearer kottravai-admin-session-2026' },
    });
    assert.equal(staticAuthList.status, 401);

    // 5. Valid JWT on GET /api/quotes -> 200
    const authList = await fetch(`${baseUrl}/api/quotes`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(authList.status, 200);

    // 6. Create Draft quote -> verify 32-char hex share_token & public /shared/:token access
    const products = await Product.find({ stock: { $gte: 100 } }).limit(2).lean();
    assert.ok(products.length >= 2, 'Seeded products with stock >= 100 required for quote test');

    const createRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Sprint1 Security Test Corp',
        product_ids: products.map((p) => String(p._id)),
        quantity: 100,
        branding_method: 'none',
        destination_state: 'Tamil Nadu',
      }),
    });
    assert.equal(createRes.status, 201);
    const { quote } = await createRes.json();
    createdQuoteId = quote._id;
    assert.match(quote.share_token, /^[a-f0-9]{32}$/);

    // Unauthenticated GET /api/quotes/:id -> 401 (no ID enumeration)
    const unauthById = await fetch(`${baseUrl}/api/quotes/${quote._id}`);
    assert.equal(unauthById.status, 401);

    // Public GET /api/quotes/shared/:token -> 200
    const sharedGet = await fetch(`${baseUrl}/api/quotes/shared/${quote.share_token}`);
    assert.equal(sharedGet.status, 200);
    const sharedData = await sharedGet.json();
    assert.equal(sharedData.quote.quote_number, quote.quote_number);

    // Invalid share token -> 404
    const badShared = await fetch(`${baseUrl}/api/quotes/shared/${'a'.repeat(32)}`);
    assert.equal(badShared.status, 404);

    // Release quote with JWT -> client approves via /shared/:token/client-action
    const releaseRes = await fetch(`${baseUrl}/api/quotes/${quote._id}/release`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${loginData.token}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(releaseRes.status, 200);
    createdPdfPath = path.join(
      __dirname,
      '..',
      'uploads',
      'quotes',
      `${quote.quote_number}-v${quote.version}.pdf`
    );

    const approveRes = await fetch(
      `${baseUrl}/api/quotes/shared/${quote.share_token}/client-action`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'Approved' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approvedData = await approveRes.json();
    assert.equal(approvedData.quote.status, 'Approved');

    // Restore stock deducted by test approval
    for (const item of quote.items) {
      await Product.findByIdAndUpdate(item.product_id, {
        $inc: { stock: (item.qty_per_hamper || 1) * quote.quantity },
      });
    }

    // 7. CORS allowlist check
    const corsOk = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(corsOk.headers.get('access-control-allow-origin'), 'http://localhost:5173');

    const corsBlocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(corsBlocked.headers.get('access-control-allow-origin'), null);
  } finally {
    if (createdQuoteId) {
      await Quote.deleteOne({ _id: createdQuoteId });
    }
    if (createdPdfPath && fs.existsSync(createdPdfPath)) {
      fs.unlinkSync(createdPdfPath);
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
