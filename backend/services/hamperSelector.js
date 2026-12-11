const {
  calculateBudgetAndTax,
  calculateDeliveryDays,
  calculateSplitDelivery,
  calculateImpactSummary,
} = require('./calculationEngine');

function formatPaiseINR(paise) {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  })}`;
}

function getItemIdsSet(items) {
  return new Set(items.map((item) => String(item._id || item.name)));
}

function countNewItemsAgainstSelected(candidateItems, seenIds) {
  let newCount = 0;
  for (const item of candidateItems) {
    const id = String(item._id || item.name);
    if (!seenIds.has(id)) newCount += 1;
  }
  return newCount;
}

function buildOptionRationale({ optionType, candidate, maxBudgetPaise, budgetIncludesGst, deadlineDays }) {
  const { pricing, delivery, impact } = candidate;
  const priceUsed = budgetIncludesGst ? pricing.final_unit_paise : pricing.pre_tax_unit_paise;
  const budgetNote = maxBudgetPaise
    ? ` (${formatPaiseINR(Math.max(0, maxBudgetPaise - priceUsed))} below your ${formatPaiseINR(
        maxBudgetPaise
      )} cap)`
    : '';

  const deadlineNote = deadlineDays
    ? ` within your ${deadlineDays}-working-day target`
    : '';

  const bindingNote = delivery.bottleneck_group
    ? `Production lead time driven by ${delivery.bottleneck_group} (${delivery.production_days} working days).`
    : 'All items covered by existing stock (0 extra production days).';

  if (optionType === 'lowest_cost') {
    return `Lowest cost option at ${formatPaiseINR(pricing.final_unit_paise)}/unit incl. GST${budgetNote}, delivering in ${delivery.total_working_days} working days${deadlineNote}. Supports ${impact.total_artisan_hours} artisan hours and avoids ~${impact.total_plastic_avoided_kg} kg plastic. ${bindingNote}`;
  }

  if (optionType === 'max_impact') {
    return `Highest artisan & ESG impact: funds ${impact.total_artisan_hours} artisan hours (${impact.artisan_hours_per_hamper} hrs/hamper) and avoids ~${impact.total_plastic_avoided_kg} kg plastic at ${formatPaiseINR(
      pricing.final_unit_paise
    )}/unit incl. GST${budgetNote}, delivered in ${delivery.total_working_days} working days. ${bindingNote}`;
  }

  return `Executive selection with combined quality score ${impact.total_premium_score} across ${candidate.items.length} artisan products at ${formatPaiseINR(
    pricing.final_unit_paise
  )}/unit incl. GST${budgetNote}, delivered in ${delivery.total_working_days} working days. ${bindingNote}`;
}

/**
 * Deterministic 2-to-4 item hamper combination selector.
 * Checks branding, box size units, category mix, budget (with GST/slabs/freight), and deadline.
 */
function selectHamperOptions({
  quantity,
  max_budget_paise = null,
  budget_includes_gst = true,
  deadline_days = null,
  categories = [],
  branding_method = 'none',
  destination_state = 'Tamil Nadu',
  recipient_type = 'employee',
  products = [],
  settings,
  brandingOptions = [],
  priceSlabs = [],
}) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Quantity must be a positive integer');
  }

  const maxItems = settings.box_max_items || 4;
  const maxSizeUnits = settings.box_max_size_units || 8;
  const normBranding = branding_method || 'none';
  const requestedCategories = Array.isArray(categories)
    ? categories.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
    : [];

  // 1. Filter products that support requested branding
  let brandingUnsupportedCount = 0;
  const eligibleProducts = products.filter((p) => {
    if (normBranding === 'none') return true;
    const supported = Array.isArray(p.branding_methods) && p.branding_methods.includes(normBranding);
    if (!supported) brandingUnsupportedCount += 1;
    return supported;
  });

  const failureCounts = {
    branding_unsupported: brandingUnsupportedCount,
    box_size_exceeded: 0,
    category_mismatch: 0,
    budget_exceeded: 0,
    deadline_missed: 0,
  };

  if (eligibleProducts.length < 2) {
    return {
      options: [],
      evaluated_combinations: 0,
      valid_combinations: 0,
      failure_counts: failureCounts,
      failure_summary: `Only ${eligibleProducts.length} product(s) support "${normBranding}" branding; at least 2 products are required to build a hamper.`,
      recovery_suggestions: {
        branding_fallback: 'Switch branding_method to "sleeve_print" or "none" to unlock more products.',
      },
      split_suggestions: null,
    };
  }

  // 2. Generate all 2..maxItems combinations respecting box_max_size_units
  const validCombos = [];
  const budgetOkDeadlineFailed = [];
  const deadlineOkBudgetFailed = [];
  const categoryMatchedAll = [];
  let evaluatedCount = 0;

  function evaluateCombo(combo) {
    evaluatedCount += 1;

    // Category check: all requested categories (up to maxItems) must appear in the hamper
    if (requestedCategories.length > 0) {
      const comboCategories = new Set(combo.map((item) => String(item.category).toLowerCase()));
      const requiredSubset = requestedCategories.slice(0, maxItems);
      const matchesAll = requiredSubset.every((reqCat) => comboCategories.has(reqCat));
      if (!matchesAll) {
        failureCounts.category_mismatch += 1;
        return;
      }
    }

    const pricing = calculateBudgetAndTax({
      items: combo,
      quantity,
      brandingMethod: normBranding,
      destinationState: destination_state,
      recipientType: recipient_type,
      settings,
      brandingOptions,
      priceSlabs,
    });

    const delivery = calculateDeliveryDays({
      items: combo,
      quantity,
      brandingMethod: normBranding,
      settings,
      brandingOptions,
    });

    const impact = calculateImpactSummary(combo, quantity);

    const unitPriceToCheck = budget_includes_gst
      ? pricing.final_unit_paise
      : pricing.pre_tax_unit_paise;

    const budgetOk = !max_budget_paise || unitPriceToCheck <= max_budget_paise;
    const deadlineOk = !deadline_days || delivery.total_working_days <= deadline_days;

    if (!budgetOk) failureCounts.budget_exceeded += 1;
    if (!deadlineOk) failureCounts.deadline_missed += 1;

    const candidate = {
      items: combo,
      unit_price_checked_paise: unitPriceToCheck,
      pricing,
      delivery,
      impact,
    };

    categoryMatchedAll.push(candidate);

    if (budgetOk && deadlineOk) {
      validCombos.push(candidate);
    } else if (budgetOk && !deadlineOk) {
      budgetOkDeadlineFailed.push(candidate);
    } else if (!budgetOk && deadlineOk) {
      deadlineOkBudgetFailed.push(candidate);
    }
  }

  function backtrack(startIdx, currentCombo, currentSizeUnits) {
    if (currentCombo.length >= 2) {
      evaluateCombo(currentCombo.slice());
    }
    if (currentCombo.length === maxItems) {
      return;
    }

    for (let i = startIdx; i < eligibleProducts.length; i += 1) {
      const prod = eligibleProducts[i];
      const nextSize = currentSizeUnits + (prod.size_units || 1);
      if (nextSize > maxSizeUnits) {
        if (currentCombo.length >= 1) {
          failureCounts.box_size_exceeded += 1;
        }
        continue;
      }
      currentCombo.push(prod);
      backtrack(i + 1, currentCombo, nextSize);
      currentCombo.pop();
    }
  }

  backtrack(0, [], 0);

  // 3. Pick up to 3 diverse options when valid combinations exist
  if (validCombos.length > 0) {
    const rankings = [
      {
        type: 'lowest_cost',
        title: 'Lowest Cost (Budget-Optimal)',
        audience: 'Cost-sensitive procurement teams',
        sorted: [...validCombos].sort(
          (a, b) =>
            a.pricing.final_unit_paise - b.pricing.final_unit_paise ||
            a.delivery.total_working_days - b.delivery.total_working_days ||
            b.impact.artisan_hours_per_hamper - a.impact.artisan_hours_per_hamper
        ),
      },
      {
        type: 'max_impact',
        title: 'Most Artisan Hours (Max ESG Impact)',
        audience: 'Companies with ESG / CSR goals',
        sorted: [...validCombos].sort(
          (a, b) =>
            b.impact.artisan_hours_per_hamper - a.impact.artisan_hours_per_hamper ||
            b.impact.plastic_avoided_grams_per_hamper - a.impact.plastic_avoided_grams_per_hamper ||
            a.pricing.final_unit_paise - b.pricing.final_unit_paise
        ),
      },
      {
        type: 'premium',
        title: 'Premium Executive',
        audience: 'Leadership and VIP client gifts',
        sorted: [...validCombos].sort(
          (a, b) =>
            b.impact.total_premium_score - a.impact.total_premium_score ||
            b.impact.artisan_hours_per_hamper - a.impact.artisan_hours_per_hamper ||
            a.pricing.final_unit_paise - b.pricing.final_unit_paise
        ),
      },
    ];

    const selectedOptions = [];
    const seenItemIds = new Set();
    const seenComboSignatures = new Set();
    let diversityRelaxationNote = null;

    for (const rank of rankings) {
      let chosen = null;

      // Primary rule: at least 2 items not present in earlier selected options
      for (const candidate of rank.sorted) {
        const sig = [...getItemIdsSet(candidate.items)].sort().join('|');
        if (seenComboSignatures.has(sig)) continue;
        if (selectedOptions.length === 0 || countNewItemsAgainstSelected(candidate.items, seenItemIds) >= 2) {
          chosen = candidate;
          break;
        }
      }

      // Fallback: relax to >= 1 new item if fewer options exist with >= 2
      if (!chosen) {
        for (const candidate of rank.sorted) {
          const sig = [...getItemIdsSet(candidate.items)].sort().join('|');
          if (seenComboSignatures.has(sig)) continue;
          if (countNewItemsAgainstSelected(candidate.items, seenItemIds) >= 1) {
            chosen = candidate;
            diversityRelaxationNote =
              'Diversity rule relaxed to at least 1 unique item for one option due to limited valid catalog combinations.';
            break;
          }
        }
      }

      if (chosen) {
        const sig = [...getItemIdsSet(chosen.items)].sort().join('|');
        seenComboSignatures.add(sig);
        for (const item of chosen.items) {
          seenItemIds.add(String(item._id || item.name));
        }
        selectedOptions.push({
          option_type: rank.type,
          title: rank.title,
          audience: rank.audience,
          rationale: buildOptionRationale({
            optionType: rank.type,
            candidate: chosen,
            maxBudgetPaise: max_budget_paise,
            budgetIncludesGst: budget_includes_gst,
            deadlineDays: deadline_days,
          }),
          items: chosen.items.map((item, idx) => ({
            product_id: item._id ? String(item._id) : undefined,
            name: item.name,
            category: item.category,
            price_paise: item.price_paise,
            unit_price_paise:
              chosen.pricing?.item_breakdown?.[idx]?.unit_price_paise ?? item.price_paise,
            image_url: item.image_url || null,
            gst_rate: item.gst_rate,
            hsn: item.hsn,
            stock: item.stock,
            daily_capacity: item.daily_capacity,
            artisan_group: item.artisan_group,
            artisan_location: item.artisan_location,
            artisan_hours: item.artisan_hours,
            plastic_avoided_grams: item.plastic_avoided_grams,
            premium_score: item.premium_score,
            size_units: item.size_units,
            mockup_surface: item.mockup_surface,
          })),
          pricing: chosen.pricing,
          delivery: chosen.delivery,
          impact: chosen.impact,
        });
      }
    }

    return {
      options: selectedOptions,
      diversity_note:
        diversityRelaxationNote ||
        (selectedOptions.length < 3
          ? `Returned ${selectedOptions.length} option(s) because no additional combinations satisfied the 2-new-item diversity rule within your constraints.`
          : null),
      evaluated_combinations: evaluatedCount,
      valid_combinations: validCombos.length,
      failure_counts: failureCounts,
      failure_summary: null,
      split_suggestions: null,
    };
  }

  // 4. Nothing fits: determine exact bottleneck & actionable recovery suggestions
  let failure_summary = 'No 2–4 item hamper combination satisfied all constraints.';
  let split_suggestions = null;
  const recovery_suggestions = {};

  if (categoryMatchedAll.length === 0) {
    failure_summary = `No 2–4 item combination matched categories [${categories.join(
      ', '
    )}] within box size limit (${maxSizeUnits} units) and "${normBranding}" branding.`;
    recovery_suggestions.relax_categories_or_branding =
      'Try removing a category constraint or switching branding to "sleeve_print" or "none".';
  } else if (budgetOkDeadlineFailed.length > 0 && deadline_days) {
    // Budget was feasible, deadline was the bottleneck -> find fastest budget-passing combo & compute split
    const fastestBudgetOk = [...budgetOkDeadlineFailed].sort(
      (a, b) =>
        a.delivery.total_working_days - b.delivery.total_working_days ||
        a.pricing.final_unit_paise - b.pricing.final_unit_paise
    )[0];

    const minDaysNeeded = fastestBudgetOk.delivery.total_working_days;
    const bottleneck = fastestBudgetOk.delivery.bottleneck_group;

    failure_summary = `${quantity} units require at least ${minDaysNeeded} working days for budget-compliant combinations, missing your ${deadline_days}-day deadline${
      bottleneck ? ` (artisan bottleneck: ${bottleneck})` : ''
    }.`;

    recovery_suggestions.later_deadline_days = minDaysNeeded;

    // Pick split candidate that maximizes on_time_qty within deadline_days
    let bestSplit = null;
    let bestSplitCandidate = fastestBudgetOk;
    const candidatesToTest = [...budgetOkDeadlineFailed]
      .sort((a, b) => a.delivery.total_working_days - b.delivery.total_working_days)
      .slice(0, 25);

    for (const cand of candidatesToTest) {
      const splitRes = calculateSplitDelivery({
        items: cand.items,
        quantity,
        deadlineDays: deadline_days,
        brandingMethod: normBranding,
        destinationState: destination_state,
        recipientType: recipient_type,
        settings,
        brandingOptions,
        priceSlabs,
      });
      if (
        splitRes.split_recommended &&
        (!bestSplit || splitRes.on_time_qty > bestSplit.on_time_qty)
      ) {
        bestSplit = splitRes;
        bestSplitCandidate = cand;
      }
    }

    if (bestSplit) {
      split_suggestions = {
        ...bestSplit,
        items: bestSplitCandidate.items.map((i) => ({
          product_id: i._id ? String(i._id) : undefined,
          name: i.name,
          category: i.category,
          artisan_group: i.artisan_group,
        })),
        proposal_text: `Deliver ${bestSplit.on_time_qty} units in ${bestSplit.on_time_days} working days + ${bestSplit.remaining_qty} units in Batch 2 (${bestSplit.remaining_days} working days). Split re-priced at ${formatPaiseINR(
          bestSplit.combined_total_paise
        )} total (freight applies per shipment).`,
      };
      recovery_suggestions.max_quantity_on_time = bestSplit.on_time_qty;
    }
  } else if (deadlineOkBudgetFailed.length > 0 && max_budget_paise) {
    const cheapestDeadlineOk = [...deadlineOkBudgetFailed].sort(
      (a, b) => a.unit_price_checked_paise - b.unit_price_checked_paise
    )[0];

    const minBudgetNeeded = cheapestDeadlineOk.unit_price_checked_paise;
    const delta = minBudgetNeeded - max_budget_paise;

    failure_summary = `All ${deadlineOkBudgetFailed.length} combinations meeting your ${
      deadline_days || 'requested'
    }-day deadline exceed your ${formatPaiseINR(
      max_budget_paise
    )}/unit budget (lowest feasible is ${formatPaiseINR(minBudgetNeeded)}/unit, +${formatPaiseINR(
      delta
    )}).`;

    recovery_suggestions.minimum_budget_paise = minBudgetNeeded;
    recovery_suggestions.budget_increase_paise = delta;
  } else {
    // Both budget & deadline failed simultaneously
    const cheapestOverall = [...categoryMatchedAll].sort(
      (a, b) => a.unit_price_checked_paise - b.unit_price_checked_paise
    )[0];
    const fastestOverall = [...categoryMatchedAll].sort(
      (a, b) => a.delivery.total_working_days - b.delivery.total_working_days
    )[0];

    failure_summary = `No combination meets both ${
      max_budget_paise ? formatPaiseINR(max_budget_paise) + '/unit budget' : 'budget'
    } and ${deadline_days ? deadline_days + '-working-day deadline' : 'deadline'}. Lowest unit price is ${formatPaiseINR(
      cheapestOverall.unit_price_checked_paise
    )} (in ${cheapestOverall.delivery.total_working_days} working days); fastest delivery is ${
      fastestOverall.delivery.total_working_days
    } working days (at ${formatPaiseINR(fastestOverall.unit_price_checked_paise)}/unit).`;

    recovery_suggestions.minimum_budget_paise = cheapestOverall.unit_price_checked_paise;
    recovery_suggestions.later_deadline_days = fastestOverall.delivery.total_working_days;

    if (deadline_days) {
      const splitRes = calculateSplitDelivery({
        items: fastestOverall.items,
        quantity,
        deadlineDays: deadline_days,
        brandingMethod: normBranding,
        destinationState: destination_state,
        recipientType: recipient_type,
        settings,
        brandingOptions,
        priceSlabs,
      });
      if (splitRes.split_recommended) {
        split_suggestions = {
          ...splitRes,
          items: fastestOverall.items.map((i) => ({
            product_id: i._id ? String(i._id) : undefined,
            name: i.name,
            category: i.category,
            artisan_group: i.artisan_group,
          })),
          proposal_text: `Deliver ${splitRes.on_time_qty} units in ${splitRes.on_time_days} working days + ${splitRes.remaining_qty} units in Batch 2 (${splitRes.remaining_days} working days).`,
        };
        recovery_suggestions.max_quantity_on_time = splitRes.on_time_qty;
      }
    }
  }

  return {
    options: [],
    evaluated_combinations: evaluatedCount,
    valid_combinations: 0,
    failure_counts: failureCounts,
    failure_summary,
    recovery_suggestions,
    split_suggestions,
  };
}

module.exports = {
  selectHamperOptions,
};
