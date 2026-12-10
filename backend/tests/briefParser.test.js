const test = require('node:test');
const assert = require('node:assert/strict');

const { fallbackParseBrief } = require('../services/briefParser');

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
