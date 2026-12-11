const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-buyer-auth';

const { signBuyerToken, buyerAuth, optionalBuyerAuth } = require('../middleware/buyerAuth');
const { signAdminToken } = require('../middleware/adminAuth');
const app = require('../server');
const User = require('../models/User');
const Product = require('../models/Product');
const Quote = require('../models/Quote');

test('Buyer JWT middleware signs buyer tokens, rejects admin/missing tokens, and optionalBuyerAuth falls back cleanly', () => {
  const buyerTok = signBuyerToken({
    _id: '507f1f77bcf86cd799439011',
    email: 'buyer@example.com',
    company_name: 'Demo Corp',
  });
  const adminTok = signAdminToken();

  let passed = false;
  const reqValid = { headers: { authorization: `Bearer ${buyerTok}` } };
  buyerAuth(reqValid, { status: () => ({ json: () => {} }) }, () => {
    passed = true;
  });
  assert.equal(passed, true);
  assert.equal(reqValid.buyer.userId, '507f1f77bcf86cd799439011');
  assert.equal(reqValid.buyer.role, 'buyer');

  let blockedStatus = 0;
  buyerAuth(
    { headers: { authorization: `Bearer ${adminTok}` } },
    {
      status(code) {
        blockedStatus = code;
        return { json: () => {} };
      },
    },
    () => {}
  );
  assert.equal(blockedStatus, 401);

  let guestNext = false;
  const guestReq = { headers: {} };
  optionalBuyerAuth(guestReq, { status: () => ({ json: () => {} }) }, () => {
    guestNext = true;
  });
  assert.equal(guestNext, true);
  assert.equal(guestReq.buyer, undefined);
});

test('HTTP Buyer Auth: /api/auth/register, /api/auth/login, /api/auth/me, and /api/quotes/mine', async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/kottravai_gifting';
  await mongoose.connect(mongoUri);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const uniqueEmail = `buyer-${Date.now()}@kottravai-test.in`;
  let createdUserId = null;
  let createdQuoteId = null;

  try {
    // 1. Register new corporate buyer
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha Menon',
        email: uniqueEmail,
        password: 'BuyerSecret99',
        company_name: 'GreenWorks India',
        default_state: 'Karnataka',
      }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);
    assert.equal(regData.user.company_name, 'GreenWorks India');
    createdUserId = regData.user._id;

    // 2. Duplicate register rejected (409)
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Asha',
        email: uniqueEmail,
        password: 'BuyerSecret99',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Login with valid credentials
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: uniqueEmail,
        password: 'BuyerSecret99',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    const token = loginData.token;

    // 4. GET /api/auth/me returns profile
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.user.email, uniqueEmail);

    // 5. Unauthenticated /api/quotes/mine -> 401
    const unauthMine = await fetch(`${baseUrl}/api/quotes/mine`);
    assert.equal(unauthMine.status, 401);

    // 6. Save quote while signed in -> links user_id & shows up in GET /api/quotes/mine
    const firstProd = await Product.findOne().lean();
    assert.ok(firstProd, 'Expected seeded products in DB');

    const quoteRes = await fetch(`${baseUrl}/api/quotes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        client_name: 'GreenWorks India',
        recipient_type: 'employee',
        product_ids: [String(firstProd._id)],
        quantity: 60,
        branding_method: 'none',
        destination_state: 'Karnataka',
      }),
    });
    assert.equal(quoteRes.status, 201);
    const quoteData = await quoteRes.json();
    createdQuoteId = quoteData.quote._id;
    assert.equal(String(quoteData.quote.user_id), String(createdUserId));

    const mineRes = await fetch(`${baseUrl}/api/quotes/mine`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(mineRes.status, 200);
    const mineData = await mineRes.json();
    assert.ok(
      mineData.quotes.some((q) => String(q._id) === String(createdQuoteId)),
      'Saved quote should appear in GET /api/quotes/mine'
    );
  } finally {
    if (createdQuoteId) await Quote.deleteOne({ _id: createdQuoteId }).catch(() => {});
    if (createdUserId) await User.deleteOne({ _id: createdUserId }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
});
