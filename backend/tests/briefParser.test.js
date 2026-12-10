const test = require('node:test');
const assert = require('node:assert/strict');

const {
  fallbackParseBrief,
  parseBriefWithAI,
  parseSwapInstructionWithAI,
  sanitizeAndParseGeminiJson,
} = require('../services/briefParser');

test('Fallback parser extracts all 3 demo preset briefs accurately', () => {
  const b1 = fallbackParseBrief(
    '500 New Year hampers, max ₹1,450 each including GST and engraving, delivery in 18 days to Maharashtra.'
  );
  assert.equal(b1.quantity, 500);
  assert.equal(b1.max_budget_rupees, 1450);
  assert.equal(b1.budget_includes_gst, true);
  assert.equal(b1.branding_method, 'engraving');
  assert.equal(b1.deadline_days, 18);
  assert.equal(b1.destination_state, 'Maharashtra');
  assert.equal(b1.occasion, 'New Year');
  assert.deepEqual(b1.missing_fields, []);
  assert.equal(b1.clarifying_question, null);

  const b2 = fallbackParseBrief(
    '300 Diwali hampers for employees, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 25 days to Karnataka.'
  );
  assert.equal(b2.quantity, 300);
  assert.equal(b2.max_budget_rupees, 1450);
  assert.equal(b2.recipient_type, 'employee');
  assert.deepEqual(b2.categories.sort(), ['Desk', 'Drinkware']);
  assert.equal(b2.destination_state, 'Karnataka');
  assert.equal(b2.deadline_days, 25);

  const b3 = fallbackParseBrief(
    '200 client appreciation hampers under ₹1,600 with sleeve print to Tamil Nadu in 20 days.'
  );
  assert.equal(b3.quantity, 200);
  assert.equal(b3.max_budget_rupees, 1600);
  assert.equal(b3.recipient_type, 'client');
  assert.equal(b3.branding_method, 'sleeve_print');
  assert.equal(b3.destination_state, 'Tamil Nadu');
  assert.equal(b3.deadline_days, 20);
});

test('Fallback parser detects missing fields and emits clarifying question for vague brief', () => {
  const vague = fallbackParseBrief('Need sustainable Diwali gift boxes with engraving.');
  assert.equal(vague.quantity, null);
  assert.equal(vague.max_budget_rupees, null);
  assert.equal(vague.destination_state, null);
  assert.deepEqual(vague.missing_fields, ['quantity', 'max_budget_rupees', 'destination_state']);
  assert.ok(vague.clarifying_question && vague.clarifying_question.length > 10);
});

test('sanitizeAndParseGeminiJson strips markdown fences and extraneous wrapper text', () => {
  const fenced = 'Here is the extracted JSON:\n```json\n{"quantity": 500, "destination_state": "Maharashtra"}\n```\nThanks!';
  const parsed = sanitizeAndParseGeminiJson(fenced);
  assert.equal(parsed.quantity, 500);
  assert.equal(parsed.destination_state, 'Maharashtra');

  assert.throws(() => sanitizeAndParseGeminiJson('{"quantity": '), /Unexpected end|Unterminated|Expected|No JSON/i);
});

test('parseBriefWithAI and parseSwapInstructionWithAI never throw on malformed/empty Gemini responses', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  const prevFetch = global.fetch;
  process.env.GEMINI_API_KEY = 'dummy-test-key';
  global.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () => '',
  });

  try {
    const parsed = await parseBriefWithAI(
      '500 New Year hampers, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 18 days to Maharashtra.'
    );
    assert.equal(parsed.parser_source, 'fallback');
    assert.equal(parsed.quantity, 500);

    const swap = await parseSwapInstructionWithAI('swap the journal for something under ₹300', [
      { name: 'Seed Paper Journal', category: 'Desk', price_paise: 20000, gst_rate: 5 },
    ]);
    assert.equal(swap.parser_source, 'fallback');
    assert.equal(swap.max_price_rupees, 300);
  } finally {
    global.fetch = prevFetch;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
