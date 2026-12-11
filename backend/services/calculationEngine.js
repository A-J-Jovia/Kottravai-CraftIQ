const DEFAULT_BRANDING_NONE = {
  method: 'none',
  cost_per_unit_paise: 0,
  setup_fee_paise: 0,
  daily_capacity: 9999,
};

/**
 * Resolve unit price in integer paise for a product at a given order quantity.
 * Matches volume slabs where min_qty <= quantity <= max_qty (or open-ended max_qty == null).
 */
function getUnitPricePaise(product, quantity, priceSlabs = []) {
  if (!product) {
    throw new Error('Product is required to resolve unit price');
  }
  if (product.admin_price_override && Number.isInteger(product.unit_price_paise)) {
    return product.unit_price_paise;
  }
  const productId = product._id ? String(product._id) : null;

  if (productId && Array.isArray(priceSlabs) && priceSlabs.length > 0) {
    const match = priceSlabs.find((slab) => {
      if (String(slab.product_id) !== productId) return false;
      const meetsMin = quantity >= slab.min_qty;
      const meetsMax = slab.max_qty == null || quantity <= slab.max_qty;
      return meetsMin && meetsMax;
    });
    if (match && Number.isInteger(match.unit_price_paise)) {
      return match.unit_price_paise;
    }
  }

  return product.price_paise;
}

function findBrandingOption(brandingMethod, brandingOptions = []) {
  const method = brandingMethod || 'none';
  if (method === 'none') {
    const explicitNone = brandingOptions.find((b) => b.method === 'none');
    return explicitNone || DEFAULT_BRANDING_NONE;
  }
  const found = brandingOptions.find((b) => b.method === method);
  if (!found) {
    throw new Error(`Unsupported branding method: ${method}`);
  }
  return found;
}

/**
 * Deterministic budget, GST (bundled vs itemised), CGST+SGST/IGST split,
 * and Indian corporate tax compliance threshold checks. All money in integer paise.
 */
function calculateBudgetAndTax({
  items,
  quantity,
  brandingMethod = 'none',
  destinationState = 'Tamil Nadu',
  recipientType = 'employee',
  settings,
  brandingOptions = [],
  priceSlabs = [],
}) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Quantity must be a positive integer');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('At least one item is required for budget calculation');
  }

  const brandingOption = findBrandingOption(brandingMethod, brandingOptions);

  const itemBreakdown = items.map((item) => {
    const qtyPerHamper = item.qty_per_hamper || 1;
    const unitPricePaise = getUnitPricePaise(item, quantity, priceSlabs);
    const linePaise = unitPricePaise * qtyPerHamper;
    return {
      product_id: item._id ? String(item._id) : undefined,
      name: item.name,
      qty_per_hamper: qtyPerHamper,
      unit_price_paise: unitPricePaise,
      line_paise: linePaise,
      gst_rate: item.gst_rate,
      hsn: item.hsn,
      artisan_group: item.artisan_group,
      artisan_location: item.artisan_location,
    };
  });

  const items_subtotal_paise = itemBreakdown.reduce((sum, i) => sum + i.line_paise, 0);
  const packaging_paise = settings.packaging_cost_paise;
  const branding_per_unit_paise = brandingOption.cost_per_unit_paise;
  const setup_fee_paise = brandingOption.setup_fee_paise;

  const sellerState = (settings.seller_state || 'Tamil Nadu').trim().toLowerCase();
  const destStateClean = (destinationState || settings.seller_state || 'Tamil Nadu').trim();
  const is_intra_state = destStateClean.toLowerCase() === sellerState;

  const base_freight_paise = is_intra_state
    ? settings.intra_state_freight_paise
    : settings.inter_state_freight_paise;

  const sum_of_item_weights_grams = items.reduce(
    (sum, item) => sum + (Number(item.weight_grams) || 0) * (item.qty_per_hamper || 1),
    0
  );
  const total_weight_kg = Math.ceil((sum_of_item_weights_grams * quantity) / 1000);
  const cartons = Math.ceil(quantity / 20);
  // Preserve base freight parity when weight_grams is omitted (0 kg) or total shipment weight <= 250 kg
  const freight_surcharge_paise =
    total_weight_kg > 250 ? Math.max(0, cartons - 15) * 45000 : 0;
  const freight_paise = base_freight_paise + freight_surcharge_paise;

  const allocated_one_time_paise = Math.round((setup_fee_paise + freight_paise) / quantity);
  const pre_tax_unit_paise =
    items_subtotal_paise + packaging_paise + branding_per_unit_paise + allocated_one_time_paise;

  // Bundled GST (Mixed Supply): taxed at the highest GST rate among items
  const gstRates = items.map((i) => i.gst_rate);
  const max_gst_rate = Math.max(...gstRates);
  const min_gst_rate = Math.min(...gstRates);
  const has_mixed_gst_trap = max_gst_rate !== min_gst_rate;

  const bundled_gst_paise = Math.round(pre_tax_unit_paise * (max_gst_rate / 100));
  const bundled_final_unit_paise = pre_tax_unit_paise + bundled_gst_paise;

  // Itemised GST Comparison (Tax-Smart Optimizer):
  // Each product line is taxed at its own HSN GST rate; packaging, branding & allocated one-time
  // charges are taxed at the item-value weighted average GST rate (proportional ancillary rule).
  const itemLinesGstPaise = itemBreakdown.reduce(
    (sum, line) => sum + Math.round(line.line_paise * (line.gst_rate / 100)),
    0
  );
  const weightedRateNumerator = itemBreakdown.reduce(
    (sum, line) => sum + line.line_paise * line.gst_rate,
    0
  );
  const weighted_avg_gst_rate =
    items_subtotal_paise > 0 ? weightedRateNumerator / items_subtotal_paise : max_gst_rate;

  const ancillary_base_paise =
    packaging_paise + branding_per_unit_paise + allocated_one_time_paise;
  const ancillary_gst_paise = Math.round(ancillary_base_paise * (weighted_avg_gst_rate / 100));

  const itemised_gst_paise = itemLinesGstPaise + ancillary_gst_paise;
  const itemised_final_unit_paise = pre_tax_unit_paise + itemised_gst_paise;

  const tax_savings_paise = Math.max(0, bundled_gst_paise - itemised_gst_paise);
  const total_tax_savings_paise = tax_savings_paise * quantity;

  const activeGstMode = settings.gst_mode === 'itemised' ? 'itemised' : 'bundled';
  const active_gst_paise = activeGstMode === 'itemised' ? itemised_gst_paise : bundled_gst_paise;
  const final_unit_paise =
    activeGstMode === 'itemised' ? itemised_final_unit_paise : bundled_final_unit_paise;
  const grand_total_paise = final_unit_paise * quantity;

  // CGST + SGST (inside seller_state) vs IGST (inter-state)
  let tax_split;
  if (is_intra_state) {
    const cgst_paise = Math.round(active_gst_paise / 2);
    const sgst_paise = active_gst_paise - cgst_paise;
    tax_split = {
      type: 'CGST + SGST',
      cgst_paise,
      sgst_paise,
      igst_paise: 0,
    };
  } else {
    tax_split = {
      type: 'IGST',
      cgst_paise: 0,
      sgst_paise: 0,
      igst_paise: active_gst_paise,
    };
  }

  // Indian corporate compliance threshold alerts (advisory)
  const normRecipientType = recipientType === 'client' ? 'client' : 'employee';
  const employee_perquisite_alert =
    normRecipientType === 'employee' && final_unit_paise > settings.employee_tax_limit_paise;
  const client_tds_194r_alert =
    normRecipientType === 'client' && final_unit_paise > settings.client_tds_limit_paise;

  const compliance_alerts = [];
  if (employee_perquisite_alert) {
    compliance_alerts.push({
      code: 'EMPLOYEE_PERQUISITE_5K',
      severity: 'warning',
      message: `Per-employee gift value exceeds ₹${(
        settings.employee_tax_limit_paise / 100
      ).toLocaleString('en-IN')} income-tax perquisite threshold (becomes taxable salary perquisite).`,
    });
  }
  if (client_tds_194r_alert) {
    compliance_alerts.push({
      code: 'CLIENT_TDS_194R_20K',
      severity: 'warning',
      message: `Per-client benefit exceeds ₹${(
        settings.client_tds_limit_paise / 100
      ).toLocaleString('en-IN')} annual Section 194R threshold (10% TDS advisory applies).`,
    });
  }

  return {
    quantity,
    destination_state: destStateClean,
    is_intra_state,
    recipient_type: normRecipientType,
    branding_method: brandingOption.method,
    gst_mode: activeGstMode,
    gst_assumption_note:
      activeGstMode === 'bundled'
        ? `Bundled mixed-supply GST assumption at highest item rate (${max_gst_rate}%). Confirm HSN treatment with a GST professional.`
        : 'Itemised HSN-wise GST assumption (ancillary charges weighted proportionally). Confirm treatment with a GST professional.',
    item_breakdown: itemBreakdown,
    items_subtotal_paise,
    packaging_paise,
    branding_per_unit_paise,
    setup_fee_paise,
    base_freight_paise,
    freight_surcharge_paise,
    freight_paise,
    total_weight_kg,
    cartons,
    allocated_one_time_paise,
    pre_tax_unit_paise,
    max_gst_rate,
    bundled_gst_paise,
    bundled_final_unit_paise,
    itemised_gst_paise,
    itemised_final_unit_paise,
    active_gst_paise,
    final_unit_paise,
    grand_total_paise,
    tax_split,
    tax_optimization: {
      has_mixed_gst_trap,
      bundled_gst_rate: max_gst_rate,
      weighted_avg_gst_rate: Number(weighted_avg_gst_rate.toFixed(2)),
      bundled_gst_paise,
      itemised_gst_paise,
      tax_savings_paise,
      total_tax_savings_paise,
      recommendation:
        has_mixed_gst_trap && tax_savings_paise > 0
          ? `Switching from bundled (${max_gst_rate}%) to itemised HSN billing or replacing the ${max_gst_rate}% item saves ₹${(
              total_tax_savings_paise / 100
            ).toLocaleString('en-IN')} in non-recoverable GST (Sec 17(5)(h)).`
          : null,
    },
    compliance: {
      employee_perquisite_alert,
      client_tds_194r_alert,
      alerts: compliance_alerts,
    },
  };
}

/**
 * Deterministic working-day delivery estimator accounting for stock,
 * shared artisan group capacities, parallel logo proof, branding, QC, and transit.
 */
function calculateDeliveryDays({
  items,
  quantity,
  brandingMethod = 'none',
  settings,
  brandingOptions = [],
}) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Quantity must be a positive integer');
  }
  if (!Array.isArray(items) || items.length === 0) {
    return {
      total_working_days: settings.proof_days + settings.qc_packing_days + settings.transit_days,
      production_days: 0,
      proof_days: settings.proof_days,
      branding_days: 0,
      qc_packing_days: settings.qc_packing_days,
      transit_days: settings.transit_days,
      bottleneck_group: null,
      group_breakdown: {},
      item_breakdown: [],
      working_days_note: 'All timelines in working days (excluding Sundays & public holidays)',
    };
  }

  const brandingOption = findBrandingOption(brandingMethod, brandingOptions);

  const groupTotals = {};
  const itemBreakdown = items.map((item) => {
    const qtyPerHamper = item.qty_per_hamper || 1;
    const unitsNeeded = quantity * qtyPerHamper;
    const stock = item.stock || 0;
    const shortfall = Math.max(0, unitsNeeded - stock);
    const itemProdDays = shortfall === 0 ? 0 : Math.ceil(shortfall / item.daily_capacity);

    const group = item.artisan_group || 'Unassigned';
    groupTotals[group] = (groupTotals[group] || 0) + itemProdDays;

    return {
      product_id: item._id ? String(item._id) : undefined,
      name: item.name,
      artisan_group: group,
      units_needed: unitsNeeded,
      stock,
      shortfall,
      daily_capacity: item.daily_capacity,
      item_prod_days: itemProdDays,
    };
  });

  let production_days = 0;
  let bottleneck_group = null;
  for (const [group, days] of Object.entries(groupTotals)) {
    if (days > production_days) {
      production_days = days;
      bottleneck_group = group;
    }
  }

  const branding_days =
    brandingOption.method === 'none'
      ? 0
      : Math.ceil(quantity / brandingOption.daily_capacity);

  const proof_days = settings.proof_days;
  const qc_packing_days = settings.qc_packing_days;
  const transit_days = settings.transit_days;

  const total_working_days =
    Math.max(production_days, proof_days) + branding_days + qc_packing_days + transit_days;

  return {
    total_working_days,
    production_days,
    proof_days,
    branding_days,
    qc_packing_days,
    transit_days,
    bottleneck_group,
    group_breakdown: groupTotals,
    item_breakdown: itemBreakdown,
    working_days_note: 'All timelines in working days (excluding Sundays & public holidays)',
  };
}

/**
 * Deterministic split-delivery solver using binary search to find exact max
 * on-time quantity and re-pricing both shipments independently.
 */
function calculateSplitDelivery({
  items,
  quantity,
  deadlineDays,
  brandingMethod = 'none',
  destinationState = 'Tamil Nadu',
  recipientType = 'employee',
  settings,
  brandingOptions = [],
  priceSlabs = [],
}) {
  const fullDelivery = calculateDeliveryDays({
    items,
    quantity,
    brandingMethod,
    settings,
    brandingOptions,
  });

  if (!deadlineDays || fullDelivery.total_working_days <= deadlineDays) {
    return {
      split_recommended: false,
      full_delivery: fullDelivery,
    };
  }

  let low = 1;
  let high = quantity - 1;
  let on_time_qty = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const check = calculateDeliveryDays({
      items,
      quantity: mid,
      brandingMethod,
      settings,
      brandingOptions,
    });
    if (check.total_working_days <= deadlineDays) {
      on_time_qty = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (on_time_qty === 0) {
    const minCheck = calculateDeliveryDays({
      items,
      quantity: 1,
      brandingMethod,
      settings,
      brandingOptions,
    });
    return {
      split_recommended: false,
      impossible_for_even_one_unit: true,
      min_possible_days: minCheck.total_working_days,
      full_delivery: fullDelivery,
    };
  }

  const remaining_qty = quantity - on_time_qty;

  const batch1Delivery = calculateDeliveryDays({
    items,
    quantity: on_time_qty,
    brandingMethod,
    settings,
    brandingOptions,
  });

  // Batch 2 uses remaining inventory after Batch 1 consumes available stock
  const batch2Items = items.map((item) => {
    const qtyPerHamper = item.qty_per_hamper || 1;
    const consumed = on_time_qty * qtyPerHamper;
    return {
      ...item,
      stock: Math.max(0, (item.stock || 0) - consumed),
    };
  });

  const batch2Delivery = calculateDeliveryDays({
    items: batch2Items,
    quantity: remaining_qty,
    brandingMethod,
    settings,
    brandingOptions,
  });

  const batch1_pricing = calculateBudgetAndTax({
    items,
    quantity: on_time_qty,
    brandingMethod,
    destinationState,
    recipientType,
    settings,
    brandingOptions,
    priceSlabs,
  });

  const batch2_pricing = calculateBudgetAndTax({
    items,
    quantity: remaining_qty,
    brandingMethod,
    destinationState,
    recipientType,
    settings,
    brandingOptions,
    priceSlabs,
  });

  return {
    split_recommended: true,
    on_time_qty,
    on_time_days: batch1Delivery.total_working_days,
    remaining_qty,
    remaining_days: batch2Delivery.total_working_days,
    batch1_delivery: batch1Delivery,
    batch2_delivery: batch2Delivery,
    batch1_pricing,
    batch2_pricing,
    combined_total_paise: batch1_pricing.grand_total_paise + batch2_pricing.grand_total_paise,
    full_delivery: fullDelivery,
  };
}

/**
 * Compute transparent ESG & artisan impact estimates for a hamper configuration.
 */
function calculateImpactSummary(items, quantity) {
  const artisan_hours_per_hamper = Number(
    items.reduce((sum, i) => sum + (i.artisan_hours || 0) * (i.qty_per_hamper || 1), 0).toFixed(2)
  );
  const plastic_avoided_grams_per_hamper = items.reduce(
    (sum, i) => sum + (i.plastic_avoided_grams || 0) * (i.qty_per_hamper || 1),
    0
  );
  const total_premium_score = items.reduce((sum, i) => sum + (i.premium_score || 0), 0);
  const total_size_units = items.reduce(
    (sum, i) => sum + (i.size_units || 1) * (i.qty_per_hamper || 1),
    0
  );

  return {
    artisan_hours_per_hamper,
    total_artisan_hours: Number((artisan_hours_per_hamper * quantity).toFixed(1)),
    plastic_avoided_grams_per_hamper,
    total_plastic_avoided_kg: Number(
      ((plastic_avoided_grams_per_hamper * quantity) / 1000).toFixed(2)
    ),
    total_premium_score,
    total_size_units,
    artisan_groups: [...new Set(items.map((i) => i.artisan_group).filter(Boolean))],
    is_estimate: true,
    estimate_note:
      'Estimated artisan hours and plastic avoided are based on catalog benchmark factors per unit.',
  };
}

/**
 * Shared full-constraint check used by live hamper customizer and admin release gatekeeper.
 */
function evaluateHamperConfiguration({
  selectedItems,
  qtyNum,
  budgetNum = null,
  budgetIncludesGst = true,
  deadlineNum = null,
  normBranding = 'none',
  destinationState,
  recipientType = 'employee',
  settings,
  brandingOptions = [],
  priceSlabs = [],
}) {
  const pricing = calculateBudgetAndTax({
    items: selectedItems,
    quantity: qtyNum,
    brandingMethod: normBranding,
    destinationState: destinationState || settings.seller_state,
    recipientType: recipientType || 'employee',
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

  const impact = calculateImpactSummary(selectedItems, qtyNum);

  const unsupportedItems =
    normBranding === 'none'
      ? []
      : selectedItems.filter(
          (i) => !Array.isArray(i.branding_methods) || !i.branding_methods.includes(normBranding)
        );

  const passes_branding = unsupportedItems.length === 0;
  const passes_box_fit =
    selectedItems.length <= settings.box_max_items &&
    impact.total_size_units <= settings.box_max_size_units;

  const unitPriceChecked = budgetIncludesGst
    ? pricing.final_unit_paise
    : pricing.pre_tax_unit_paise;
  const passes_budget = budgetNum == null || unitPriceChecked <= budgetNum;
  const passes_deadline = deadlineNum == null || delivery.total_working_days <= deadlineNum;

  const split_delivery =
    !passes_deadline && deadlineNum != null
      ? calculateSplitDelivery({
          items: selectedItems,
          quantity: qtyNum,
          deadlineDays: deadlineNum,
          brandingMethod: normBranding,
          destinationState: destinationState || settings.seller_state,
          recipientType: recipientType || 'employee',
          settings,
          brandingOptions,
          priceSlabs,
        })
      : null;

  const failures = [];
  if (!passes_box_fit) {
    failures.push(
      `Box capacity exceeded: ${selectedItems.length}/${settings.box_max_items} items, ${impact.total_size_units}/${settings.box_max_size_units} size units.`
    );
  }
  if (!passes_branding) {
    failures.push(
      `Branding "${normBranding}" is not supported by: ${unsupportedItems
        .map((i) => i.name)
        .join(', ')}.`
    );
  }
  if (!passes_budget) {
    failures.push(
      `Unit price ₹${(unitPriceChecked / 100).toFixed(2)} exceeds budget cap ₹${(
        budgetNum / 100
      ).toFixed(2)}.`
    );
  }
  if (!passes_deadline) {
    failures.push(
      `Requires ${delivery.total_working_days} working days, missing ${deadlineNum}-day deadline.`
    );
  }

  return {
    all_checks_passed: passes_box_fit && passes_branding && passes_budget && passes_deadline,
    checks: {
      passes_box_fit,
      passes_branding,
      passes_budget,
      passes_deadline,
    },
    failures,
    items: selectedItems,
    pricing,
    tax_optimization: pricing.tax_optimization,
    compliance: pricing.compliance,
    delivery,
    split_delivery,
    impact,
  };
}

/**
 * Evaluate a multi-tier corporate order (e.g., Staff tier + Leadership tier in one order).
 * One-time setup & freight fees are amortized across combined total quantity,
 * while each tier retains its own items, GST rate, and compliance alerts.
 */
function evaluateMultiTierOrder({
  tiersInput = [],
  brandingMethod = 'none',
  destinationState,
  deadlineNum = null,
  settings,
  brandingOptions = [],
  priceSlabs = [],
}) {
  if (!Array.isArray(tiersInput) || tiersInput.length === 0) {
    throw new Error('At least one tier is required');
  }

  const total_quantity = tiersInput.reduce((sum, t) => sum + Number(t.quantity || 0), 0);
  if (!Number.isInteger(total_quantity) || total_quantity < 1) {
    throw new Error('Total tier quantity must be a positive integer');
  }

  const brandingOption = findBrandingOption(brandingMethod, brandingOptions);
  const sellerState = (settings.seller_state || 'Tamil Nadu').trim().toLowerCase();
  const destStateClean = (destinationState || settings.seller_state || 'Tamil Nadu').trim();
  const is_intra_state = destStateClean.toLowerCase() === sellerState;
  const base_freight_paise = is_intra_state
    ? settings.intra_state_freight_paise
    : settings.inter_state_freight_paise;

  const combinedWeightGrams = tiersInput.reduce(
    (sum, t) =>
      sum +
      Number(t.quantity || 0) *
        (t.items || []).reduce(
          (w, it) => w + (Number(it.weight_grams) || 0) * (it.qty_per_hamper || 1),
          0
        ),
    0
  );
  const total_weight_kg = Math.ceil(combinedWeightGrams / 1000);
  const cartons = Math.ceil(total_quantity / 20);
  const freight_surcharge_paise =
    total_weight_kg > 250 ? Math.max(0, cartons - 15) * 45000 : 0;
  const freight_paise = base_freight_paise + freight_surcharge_paise;
  const setup_fee_paise = brandingOption.setup_fee_paise;

  const tierResults = tiersInput.map((tier) => {
    const tQty = Number(tier.quantity);
    const items = tier.items || [];
    const recType = tier.recipient_type === 'client' ? 'client' : 'employee';

    // Evaluate tier pricing with one-time charges amortized across total_quantity
    const basePricing = calculateBudgetAndTax({
      items,
      quantity: total_quantity,
      brandingMethod,
      destinationState: destStateClean,
      recipientType: recType,
      settings,
      brandingOptions,
      priceSlabs,
    });

    // Recompute unit prices at tier quantity if slabs depend on tier qty vs total order qty:
    // Use total_quantity for volume slabs across one corporate order, and multiply final_unit_paise by tQty
    const tier_grand_total_paise = basePricing.final_unit_paise * tQty;
    const tierImpact = calculateImpactSummary(items, tQty);
    const passes_box_fit =
      items.length <= settings.box_max_items &&
      tierImpact.total_size_units <= settings.box_max_size_units;

    const unsupported =
      brandingOption.method === 'none'
        ? []
        : items.filter(
            (i) => !Array.isArray(i.branding_methods) || !i.branding_methods.includes(brandingOption.method)
          );

    return {
      tier_label: tier.tier_label || 'Tier',
      recipient_type: recType,
      quantity: tQty,
      items: items.map((item, idx) => ({
        product_id: item._id ? String(item._id) : undefined,
        name: item.name,
        qty_per_hamper: item.qty_per_hamper || 1,
        unit_price_paise:
          basePricing.item_breakdown?.[idx]?.unit_price_paise ?? item.price_paise,
        base_price_paise: item.price_paise,
        gst_rate: item.gst_rate,
        hsn: item.hsn,
        artisan_group: item.artisan_group,
        artisan_location: item.artisan_location,
        artisan_story: item.artisan_story || '',
        artisan_hours: item.artisan_hours || 0,
        plastic_avoided_grams: item.plastic_avoided_grams || 0,
      })),
      pricing: {
        ...basePricing,
        quantity: tQty,
        grand_total_paise: tier_grand_total_paise,
      },
      impact: tierImpact,
      passes_box_fit,
      passes_branding: unsupported.length === 0,
      unsupported_items: unsupported.map((i) => i.name),
    };
  });

  // Aggregate total units per product across all tiers for shared artisan capacity & stock
  const combinedItemUnitsMap = new Map();
  for (const tier of tiersInput) {
    for (const item of tier.items || []) {
      const pid = String(item._id || item.name);
      const units = Number(tier.quantity) * (item.qty_per_hamper || 1);
      if (!combinedItemUnitsMap.has(pid)) {
        combinedItemUnitsMap.set(pid, { item, totalUnits: 0 });
      }
      combinedItemUnitsMap.get(pid).totalUnits += units;
    }
  }

  const groupTotals = {};
  for (const { item, totalUnits } of combinedItemUnitsMap.values()) {
    const shortfall = Math.max(0, totalUnits - (item.stock || 0));
    const itemProdDays = shortfall === 0 ? 0 : Math.ceil(shortfall / item.daily_capacity);
    const group = item.artisan_group || 'Unassigned';
    groupTotals[group] = (groupTotals[group] || 0) + itemProdDays;
  }

  let production_days = 0;
  let bottleneck_group = null;
  for (const [group, days] of Object.entries(groupTotals)) {
    if (days > production_days) {
      production_days = days;
      bottleneck_group = group;
    }
  }

  const branding_days =
    brandingOption.method === 'none'
      ? 0
      : Math.ceil(total_quantity / brandingOption.daily_capacity);

  const total_working_days =
    Math.max(production_days, settings.proof_days) +
    branding_days +
    settings.qc_packing_days +
    settings.transit_days;

  const combined_grand_total_paise = tierResults.reduce(
    (sum, t) => sum + t.pricing.grand_total_paise,
    0
  );
  const combined_pre_tax_total_paise = tierResults.reduce(
    (sum, t) => sum + t.pricing.pre_tax_unit_paise * t.quantity,
    0
  );
  const combined_gst_total_paise = combined_grand_total_paise - combined_pre_tax_total_paise;
  const combined_tax_savings_paise = tierResults.reduce(
    (sum, t) => sum + (t.pricing.tax_optimization?.total_tax_savings_paise || 0) * (t.quantity / total_quantity),
    0
  );
  const combined_alerts = tierResults.flatMap((t) =>
    (t.pricing.compliance?.alerts || []).map((a) => ({
      ...a,
      tier_label: t.tier_label,
      message: `[${t.tier_label}] ${a.message}`,
    }))
  );

  const total_artisan_hours = Number(
    tierResults.reduce((sum, t) => sum + (t.impact.total_artisan_hours || 0), 0).toFixed(1)
  );
  const total_plastic_avoided_kg = Number(
    tierResults.reduce((sum, t) => sum + (t.impact.total_plastic_avoided_kg || 0), 0).toFixed(2)
  );

  const passes_deadline = deadlineNum == null || total_working_days <= deadlineNum;
  const passes_box_fit = tierResults.every((t) => t.passes_box_fit);
  const passes_branding = tierResults.every((t) => t.passes_branding);

  let split_delivery = null;
  if (deadlineNum != null && total_working_days > deadlineNum && total_quantity > 1) {
    const computeMultiDaysForQty = (targetTotalQty) => {
      const scaledGroups = {};
      let allocated = 0;
      tiersInput.forEach((t, idx) => {
        const tierQty =
          idx === tiersInput.length - 1
            ? Math.max(1, targetTotalQty - allocated)
            : Math.max(1, Math.floor((Number(t.quantity) * targetTotalQty) / total_quantity));
        allocated += tierQty;
        for (const item of t.items || []) {
          const units = tierQty * (item.qty_per_hamper || 1);
          const pid = String(item._id || item.name);
          scaledGroups[pid] = scaledGroups[pid]
            ? { item, units: scaledGroups[pid].units + units }
            : { item, units };
        }
      });

      const grpTotals = {};
      for (const { item, units } of Object.values(scaledGroups)) {
        const shortfall = Math.max(0, units - (item.stock || 0));
        const prodDays = shortfall === 0 ? 0 : Math.ceil(shortfall / item.daily_capacity);
        const grp = item.artisan_group || 'Unassigned';
        grpTotals[grp] = (grpTotals[grp] || 0) + prodDays;
      }
      const prodDaysMax = Math.max(0, ...Object.values(grpTotals));
      const brandDays =
        brandingOption.method === 'none'
          ? 0
          : Math.ceil(targetTotalQty / brandingOption.daily_capacity);
      return (
        Math.max(prodDaysMax, settings.proof_days) +
        brandDays +
        settings.qc_packing_days +
        settings.transit_days
      );
    };

    let lo = 1;
    let hi = total_quantity - 1;
    let bestQty = 0;
    let bestDays = total_working_days;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const midDays = computeMultiDaysForQty(mid);
      if (midDays <= deadlineNum) {
        bestQty = mid;
        bestDays = midDays;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    split_delivery = {
      split_recommended: bestQty > 0,
      total_requested_qty: total_quantity,
      on_time_qty: bestQty,
      on_time_days: bestQty > 0 ? bestDays : null,
      remaining_qty: total_quantity - bestQty,
      bottleneck_group,
      guidance:
        bestQty > 0
          ? `Bottleneck "${bottleneck_group}" requires ${total_working_days} working days. Deliver ${bestQty} combined hampers across tiers within ${bestDays} working days (Batch 1), and schedule ${total_quantity - bestQty} hampers in Batch 2.`
          : `Even 1 hamper exceeds the ${deadlineNum}-working-day deadline under "${bottleneck_group}". Extend deadline or swap slower items.`,
    };
  }

  return {
    is_multi_tier: true,
    total_quantity,
    destination_state: destStateClean,
    is_intra_state,
    branding_method: brandingOption.method,
    setup_fee_paise,
    freight_paise,
    combined_pre_tax_total_paise,
    combined_gst_total_paise,
    combined_grand_total_paise,
    combined_tax_savings_paise: Math.round(combined_tax_savings_paise),
    compliance_alerts: combined_alerts,
    delivery: {
      total_working_days,
      production_days,
      proof_days: settings.proof_days,
      branding_days,
      qc_packing_days: settings.qc_packing_days,
      transit_days: settings.transit_days,
      bottleneck_group,
      group_breakdown: groupTotals,
      working_days_note: 'All timelines in working days (excluding Sundays & public holidays)',
    },
    split_delivery,
    impact: {
      total_artisan_hours,
      total_plastic_avoided_kg,
      artisan_groups: [
        ...new Set(tierResults.flatMap((t) => t.impact.artisan_groups || [])),
      ],
      is_estimate: true,
      estimate_note:
        'Combined estimated artisan hours and plastic avoided across all order tiers.',
    },
    checks: {
      passes_box_fit,
      passes_branding,
      passes_deadline,
    },
    all_checks_passed: passes_box_fit && passes_branding && passes_deadline,
    tiers: tierResults,
  };
}

module.exports = {
  getUnitPricePaise,
  findBrandingOption,
  calculateBudgetAndTax,
  calculateDeliveryDays,
  calculateSplitDelivery,
  calculateImpactSummary,
  evaluateHamperConfiguration,
  evaluateMultiTierOrder,
};
