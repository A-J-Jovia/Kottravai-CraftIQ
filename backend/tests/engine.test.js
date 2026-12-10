const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  getUnitPricePaise,
  calculateBudgetAndTax,
  calculateDeliveryDays,
  calculateSplitDelivery,
} = require('../services/calculationEngine');
const { selectHamperOptions } = require('../services/hamperSelector');

const TEST_SETTINGS = {
  box_max_items: 4,
  box_max_size_units: 8,
  packaging_cost_paise: 8000, // ₹80
  intra_state_freight_paise: 1500000, // ₹15,000
  inter_state_freight_paise: 2500000, // ₹25,000
  seller_state: 'Tamil Nadu',
  proof_days: 3,
  qc_packing_days: 2,
  transit_days: 3,
  quote_validity_days: 15,
  gst_mode: 'bundled',
  employee_tax_limit_paise: 500000, // ₹5,000
  client_tds_limit_paise: 2000000, // ₹20,000
};

const TEST_BRANDING_OPTIONS = [
  {
    method: 'engraving',
    cost_per_unit_paise: 4000, // ₹40
    setup_fee_paise: 500000, // ₹5,000
    daily_capacity: 250,
  },
  {
    method: 'sleeve_print',
    cost_per_unit_paise: 2500, // ₹25
    setup_fee_paise: 300000, // ₹3,000
    daily_capacity: 400,
  },
  {
    method: 'none',
    cost_per_unit_paise: 0,
    setup_fee_paise: 0,
    daily_capacity: 9999,
  },
];

const BENCHMARK_ITEMS = [
  {
    _id: 'prod-1',
    name: 'Handcrafted Brass & Copper Flask',
    category: 'Drinkware',
    price_paise: 60000,
    stock: 100,
    daily_capacity: 25,
    artisan_group: 'Kumbakonam Metal Crafters',
    artisan_location: 'Kumbakonam, Tamil Nadu',
    gst_rate: 5,
    hsn: '7419',
    size_units: 2,
    artisan_hours: 4.5,
    plastic_avoided_grams: 350,
    premium_score: 92,
    branding_methods: ['engraving', 'sleeve_print'],
    mockup_surface: 'cylinder',
  },
  {
    _id: 'prod-2',
    name: 'Upcycled Banana Fiber Desk Organizer',
    category: 'Desk',
    price_paise: 35000,
    stock: 0,
    daily_capacity: 50,
    artisan_group: 'Madurai Women Weavers',
    artisan_location: 'Madurai, Tamil Nadu',
    gst_rate: 5,
    hsn: '4602',
    size_units: 2,
    artisan_hours: 3.0,
    plastic_avoided_grams: 220,
    premium_score: 85,
    branding_methods: ['engraving', 'sleeve_print'],
    mockup_surface: 'flat_box',
  },
  {
    _id: 'prod-3',
    name: 'Seed Paper & Cork Executive Journal',
    category: 'Desk',
    price_paise: 20000,
    stock: 600,
    daily_capacity: 40,
    artisan_group: 'Coimbatore Eco Print Collective',
    artisan_location: 'Coimbatore, Tamil Nadu',
    gst_rate: 5,
    hsn: '4820',
    size_units: 1,
    artisan_hours: 1.5,
    plastic_avoided_grams: 120,
    premium_score: 78,
    branding_methods: ['engraving', 'sleeve_print'],
    mockup_surface: 'notebook',
  },
];

test('Test 1 (PDF Exact Budget Test): 500 hampers, ₹1,450 budget, 5% pass vs 18% fail', () => {
  const budgetCapPaise = 145000; // ₹1,450

  // 5% GST case (inter-state freight ₹25,000)
  const res5 = calculateBudgetAndTax({
    items: BENCHMARK_ITEMS,
    quantity: 500,
    brandingMethod: 'engraving',
    destinationState: 'Maharashtra',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(res5.items_subtotal_paise, 115000); // ₹1,150
  assert.equal(res5.packaging_paise, 8000); // ₹80
  assert.equal(res5.branding_per_unit_paise, 4000); // ₹40
  assert.equal(res5.allocated_one_time_paise, 6000); // (5,00,000 + 25,00,000) / 500 = 6,000 paise (₹60)
  assert.equal(res5.pre_tax_unit_paise, 133000); // ₹1,330
  assert.equal(res5.max_gst_rate, 5);
  assert.equal(res5.bundled_gst_paise, 6650); // ₹66.50
  assert.equal(res5.final_unit_paise, 139650); // ₹1,396.50
  assert.ok(res5.final_unit_paise <= budgetCapPaise, '5% GST hamper should pass ₹1,450 budget');
  assert.equal(res5.tax_optimization.has_mixed_gst_trap, false);
  assert.equal(res5.tax_optimization.tax_savings_paise, 0);

  // Swap one item to 18% GST (same ₹1,150 items subtotal)
  const itemsWith18Gst = [
    BENCHMARK_ITEMS[0],
    BENCHMARK_ITEMS[1],
    { ...BENCHMARK_ITEMS[2], gst_rate: 18 },
  ];

  const res18 = calculateBudgetAndTax({
    items: itemsWith18Gst,
    quantity: 500,
    brandingMethod: 'engraving',
    destinationState: 'Maharashtra',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(res18.pre_tax_unit_paise, 133000);
  assert.equal(res18.max_gst_rate, 18);
  assert.equal(res18.bundled_gst_paise, 23940);
  assert.equal(res18.final_unit_paise, 156940); // ₹1,569.40
  assert.ok(res18.final_unit_paise > budgetCapPaise, '18% GST hamper should fail ₹1,450 budget');
  assert.equal(res18.tax_optimization.has_mixed_gst_trap, true);
  assert.ok(res18.tax_optimization.tax_savings_paise > 0);
  assert.ok(res18.tax_optimization.total_tax_savings_paise > 0);
});

test('Test 2 (PDF Exact Delivery & Split Test): 500 hampers = 23 days; split = 375 on time (18 days) + 125 batch 2', () => {
  const delivery500 = calculateDeliveryDays({
    items: BENCHMARK_ITEMS,
    quantity: 500,
    brandingMethod: 'engraving',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(delivery500.production_days, 16);
  assert.equal(delivery500.branding_days, 2);
  assert.equal(delivery500.total_working_days, 23);
  assert.equal(delivery500.bottleneck_group, 'Kumbakonam Metal Crafters');
  assert.match(delivery500.working_days_note, /working days/i);

  const split = calculateSplitDelivery({
    items: BENCHMARK_ITEMS,
    quantity: 500,
    deadlineDays: 18,
    brandingMethod: 'engraving',
    destinationState: 'Maharashtra',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(split.split_recommended, true);
  assert.equal(split.on_time_qty, 375);
  assert.equal(split.on_time_days, 18);
  assert.equal(split.remaining_qty, 125);
  assert.equal(split.batch1_pricing.freight_paise, 2500000);
  assert.equal(split.batch2_pricing.freight_paise, 2500000);
  assert.equal(
    split.combined_total_paise,
    split.batch1_pricing.grand_total_paise + split.batch2_pricing.grand_total_paise
  );
});

test('Test 3 (Same Artisan Group Stacking, Zero Production, Tax Split & Compliance Alerts)', () => {
  // 3a. Same artisan group stacking: two items from Kumbakonam Metal Crafters
  const sharedGroupItems = [
    BENCHMARK_ITEMS[0], // (200 - 100) / 25 = 4 days
    {
      ...BENCHMARK_ITEMS[1],
      _id: 'prod-shared',
      artisan_group: 'Kumbakonam Metal Crafters', // (200 - 0) / 50 = 4 days => sum = 8 days
    },
  ];
  const stackedDelivery = calculateDeliveryDays({
    items: sharedGroupItems,
    quantity: 200,
    brandingMethod: 'none',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.equal(stackedDelivery.group_breakdown['Kumbakonam Metal Crafters'], 8);
  assert.equal(stackedDelivery.production_days, 8);
  // max(8, proof 3) + branding 0 + QC 2 + transit 3 = 13
  assert.equal(stackedDelivery.total_working_days, 13);

  // 3b. Zero extra production days when stock covers order
  const coveredDelivery = calculateDeliveryDays({
    items: [BENCHMARK_ITEMS[2]], // stock 600
    quantity: 500,
    brandingMethod: 'none',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.equal(coveredDelivery.production_days, 0);
  // max(0, proof 3) + 0 + QC 2 + transit 3 = 8
  assert.equal(coveredDelivery.total_working_days, 8);

  // 3c. CGST + SGST (Tamil Nadu) vs IGST (Karnataka)
  const tnPricing = calculateBudgetAndTax({
    items: BENCHMARK_ITEMS,
    quantity: 500,
    brandingMethod: 'engraving',
    destinationState: 'Tamil Nadu',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.equal(tnPricing.is_intra_state, true);
  assert.equal(tnPricing.tax_split.type, 'CGST + SGST');
  assert.equal(
    tnPricing.tax_split.cgst_paise + tnPricing.tax_split.sgst_paise,
    tnPricing.active_gst_paise
  );
  assert.equal(tnPricing.tax_split.igst_paise, 0);

  const kaPricing = calculateBudgetAndTax({
    items: BENCHMARK_ITEMS,
    quantity: 500,
    brandingMethod: 'engraving',
    destinationState: 'Karnataka',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.equal(kaPricing.is_intra_state, false);
  assert.equal(kaPricing.tax_split.type, 'IGST');
  assert.equal(kaPricing.tax_split.igst_paise, kaPricing.active_gst_paise);
  assert.equal(kaPricing.tax_split.cgst_paise, 0);
  assert.equal(kaPricing.tax_split.sgst_paise, 0);

  // 3d. Employee > ₹5,000 perquisite alert & Client > ₹20,000 TDS 194R alert
  const highEmployeeItems = [
    { ...BENCHMARK_ITEMS[0], price_paise: 300000 }, // ₹3,000
    { ...BENCHMARK_ITEMS[1], price_paise: 250000 }, // ₹2,500
  ];
  const empAlert = calculateBudgetAndTax({
    items: highEmployeeItems,
    quantity: 100,
    brandingMethod: 'none',
    destinationState: 'Tamil Nadu',
    recipientType: 'employee',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.ok(empAlert.final_unit_paise > TEST_SETTINGS.employee_tax_limit_paise);
  assert.equal(empAlert.compliance.employee_perquisite_alert, true);
  assert.equal(empAlert.compliance.client_tds_194r_alert, false);

  const highClientItems = [
    { ...BENCHMARK_ITEMS[0], price_paise: 1200000 }, // ₹12,000
    { ...BENCHMARK_ITEMS[1], price_paise: 1000000 }, // ₹10,000
  ];
  const clientAlert = calculateBudgetAndTax({
    items: highClientItems,
    quantity: 100,
    brandingMethod: 'none',
    destinationState: 'Karnataka',
    recipientType: 'client',
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });
  assert.ok(clientAlert.final_unit_paise > TEST_SETTINGS.client_tds_limit_paise);
  assert.equal(clientAlert.compliance.client_tds_194r_alert, true);
  assert.equal(clientAlert.compliance.employee_perquisite_alert, false);
});

test('Test 4 (Volume Slab Lookup & Hamper Selector over Seeded 25 Products)', () => {
  const slabs = [
    { product_id: 'prod-4', min_qty: 50, max_qty: 199, unit_price_paise: 30000 },
    { product_id: 'prod-4', min_qty: 200, max_qty: 499, unit_price_paise: 28000 },
    { product_id: 'prod-4', min_qty: 500, max_qty: null, unit_price_paise: 26000 },
  ];
  const prod4 = { _id: 'prod-4', price_paise: 30000 };
  assert.equal(getUnitPricePaise(prod4, 25, slabs), 30000);
  assert.equal(getUnitPricePaise(prod4, 250, slabs), 28000);
  assert.equal(getUnitPricePaise(prod4, 500, slabs), 26000);

  const seedProducts = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'products.json'), 'utf-8')
  ).map((p, idx) => ({ ...p, _id: `seed-${idx + 1}` }));

  // Normal brief: 300 hampers, max ₹1,450 incl. GST, 25 working days, Desk + Drinkware, engraving
  const normal = selectHamperOptions({
    quantity: 300,
    max_budget_paise: 145000,
    budget_includes_gst: true,
    deadline_days: 25,
    categories: ['Desk', 'Drinkware'],
    branding_method: 'engraving',
    destination_state: 'Karnataka',
    recipient_type: 'employee',
    products: seedProducts,
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(normal.options.length, 3);
  assert.equal(normal.options[0].option_type, 'lowest_cost');
  assert.equal(normal.options[1].option_type, 'max_impact');
  assert.equal(normal.options[2].option_type, 'premium');
  for (const opt of normal.options) {
    assert.ok(opt.pricing.final_unit_paise <= 145000, 'Every option must be within budget');
    assert.ok(opt.delivery.total_working_days <= 25, 'Every option must meet deadline');
    assert.ok(opt.items.length >= 2 && opt.items.length <= 4);
    assert.ok(opt.impact.total_size_units <= TEST_SETTINGS.box_max_size_units);
    assert.ok(opt.rationale.length > 20);
  }

  // Tight deadline brief with impossible timeline for 500 units requiring engraving & tight budget:
  // Verify failure_summary and split_suggestions work cleanly when deadline fails
  const impossible = selectHamperOptions({
    quantity: 500,
    max_budget_paise: 145000,
    budget_includes_gst: true,
    deadline_days: 12,
    categories: ['Drinkware', 'Desk'],
    branding_method: 'engraving',
    destination_state: 'Maharashtra',
    recipient_type: 'employee',
    products: seedProducts,
    settings: TEST_SETTINGS,
    brandingOptions: TEST_BRANDING_OPTIONS,
  });

  assert.equal(impossible.options.length, 0);
  assert.ok(impossible.failure_summary);
  assert.ok(impossible.split_suggestions);
  assert.equal(impossible.split_suggestions.split_recommended, true);
  assert.ok(impossible.split_suggestions.on_time_qty > 0);
  assert.ok(impossible.split_suggestions.on_time_days <= 12);
});
