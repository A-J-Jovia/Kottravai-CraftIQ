import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Wand2,
  Plus,
  Trash2,
  Save,
  ShieldAlert,
  TrendingDown,
  Leaf,
  Clock,
  ChevronDown,
  ChevronUp,
  Split,
  Users,
  Check,
} from 'lucide-react';
import LogoMockupCanvas from './LogoMockupCanvas';
import ProductArtwork from './ProductArtwork';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';
import {
  AnimatedCheckmark,
  AnimatedNumber,
  TimelineSegmentBar,
  TraySlotMeter,
} from './MotionPrimitives';

const PRESET_BRIEFS = [
  {
    id: 'split-demo',
    badge: 'Split-Delivery Demo',
    title: '500 New Year Executive Hampers',
    subtitle: '500 units · ₹1,450 max · 18 days · Maharashtra',
    text: '500 New Year hampers, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 18 days to Maharashtra.',
  },
  {
    id: 'eco-diwali',
    badge: 'On-Time Eco Mix',
    title: '300 Diwali Employee Hampers',
    subtitle: '300 units · ₹1,450 max · 25 days · Karnataka',
    text: '300 Diwali hampers for employees, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 25 days to Karnataka.',
  },
  {
    id: 'gst-trap',
    badge: 'Mixed-GST Advisor',
    title: '200 Client Appreciation Hampers',
    subtitle: '200 units · ₹1,600 max · 20 days · Tamil Nadu',
    text: '200 client appreciation hampers under ₹1,600 with sleeve print to Tamil Nadu in 20 days.',
  },
];

const CATEGORY_QUICK_LINKS = [
  {
    cat: 'Drinkware',
    label: 'Copper & Terracotta',
    sample: 'Handcrafted Brass & Copper Flask',
  },
  {
    cat: 'Desk',
    label: 'Journals & Organizers',
    sample: 'Seed Paper & Cork Executive Journal',
  },
  {
    cat: 'Food',
    label: 'Tea, Honey & Millets',
    sample: 'Organic Little Millet & Jaggery Granola Jar',
  },
  {
    cat: 'Textile',
    label: 'Handloom & Totes',
    sample: 'Erode Handloom Ikat 14-inch Laptop Sleeve',
  },
  {
    cat: 'Decor',
    label: 'Artisan Baskets & Candles',
    sample: 'Thoothukudi Palmyra Leaf Utility Basket',
  },
];

const INDIAN_STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Maharashtra',
  'Delhi',
  'Telangana',
  'Gujarat',
  'Kerala',
  'West Bengal',
  'Uttar Pradesh',
  'Rajasthan',
  'Haryana',
];

const ALL_CATEGORIES = ['Drinkware', 'Desk', 'Food', 'Textile', 'Decor'];

const OPTION_THEMES = {
  lowest_cost: {
    badge: 'Best Budget Fit',
    title: 'Lowest Cost Option',
    border: 'border-stone-200',
    pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  max_impact: {
    badge: 'Highest Artisan Impact',
    title: 'Max Artisan & ESG Impact',
    border: 'border-emerald-700 ring-1 ring-emerald-700/15',
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  premium: {
    badge: 'Executive Choice',
    title: 'Premium Executive',
    border: 'border-stone-200',
    pill: 'bg-stone-100 text-gray-800 border-stone-200',
  },
};

function formatRupees(paise) {
  const r = Number(paise || 0) / 100;
  return r.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatINRWhole(paise) {
  const r = Number(paise || 0) / 100;
  return r.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(r) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export default function BuyerFlow({
  products = [],
  settings = null,
  externalStep = null,
  onExternalStepHandled,
  onQuoteCreated,
  onOpenAdmin,
  onBrowseCategory,
  buyerUser = null,
  buyerToken = '',
  initialBriefText = '',
  onBriefConsumed,
  initialCustomizeProduct = null,
  onCustomizeConsumed,
}) {
  const { addToast } = useToast();

  const [activeStep, setActiveStep] = useState(1);
  const [rawBrief, setRawBrief] = useState(PRESET_BRIEFS[0].text);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [parserMeta, setParserMeta] = useState(null);

  const [reqs, setReqs] = useState({
    client_name: 'Corporate Client',
    occasion: 'New Year',
    quantity: 500,
    max_budget_rupees: 1450,
    budget_includes_gst: true,
    deadline_days: 18,
    categories: ['Drinkware', 'Desk'],
    branding_method: 'engraving',
    destination_state: 'Maharashtra',
    recipient_type: 'employee',
  });
  const [missingFields, setMissingFields] = useState([]);
  const [clarifyingQuestion, setClarifyingQuestion] = useState('');

  const [recommending, setRecommending] = useState(false);
  const [recommendResult, setRecommendResult] = useState(null);
  const [recommendError, setRecommendError] = useState('');
  const [splitBanner, setSplitBanner] = useState(null);
  const [expandedPriceCards, setExpandedPriceCards] = useState({});

  const [selectedOptionType, setSelectedOptionType] = useState('lowest_cost');
  const [builderProductIds, setBuilderProductIds] = useState([]);
  const [builderCheck, setBuilderCheck] = useState(null);
  const [checkingBuilder, setCheckingBuilder] = useState(false);
  const [addProductId, setAddProductId] = useState('');

  const [multiTierEnabled, setMultiTierEnabled] = useState(false);
  const [secondaryTier, setSecondaryTier] = useState({
    tier_label: 'Tier 2: Leadership Hampers',
    recipient_type: 'client',
    quantity: 50,
    product_ids: [],
  });
  const [multiTierCheck, setMultiTierCheck] = useState(null);
  const [checkingMultiTier, setCheckingMultiTier] = useState(false);

  const [nlInstruction, setNlInstruction] = useState('');
  const [nlRunning, setNlRunning] = useState(false);
  const [nlFeedback, setNlFeedback] = useState('');
  const [nlError, setNlError] = useState('');

  const [logoUrl, setLogoUrl] = useState('');
  const [logoKey, setLogoKey] = useState('');
  const [savingQuote, setSavingQuote] = useState(false);
  const [savedQuote, setSavedQuote] = useState(null);

  useEffect(() => {
    if (externalStep && [1, 2, 3, 4].includes(externalStep)) {
      setActiveStep(externalStep);
      onExternalStepHandled?.();
    }
  }, [externalStep, onExternalStepHandled]);

  useEffect(() => {
    if (buyerUser) {
      setReqs((prev) => ({
        ...prev,
        client_name:
          prev.client_name === 'Corporate Client' || !prev.client_name
            ? buyerUser.company_name || buyerUser.name || 'Corporate Client'
            : prev.client_name,
        destination_state: buyerUser.default_state || prev.destination_state,
      }));
    }
  }, [buyerUser]);

  useEffect(() => {
    if (initialBriefText) {
      setRawBrief(initialBriefText);
      setActiveStep(1);
      onBriefConsumed?.();
    }
  }, [initialBriefText, onBriefConsumed]);

  useEffect(() => {
    if (initialCustomizeProduct?._id) {
      const pid = String(initialCustomizeProduct._id);
      setSelectedOptionType('custom');
      setBuilderProductIds([pid]);
      setSavedQuote(null);
      setActiveStep(4);
      runBuilderCheck([pid]);
      onCustomizeConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCustomizeProduct]);

  const productMap = useMemo(
    () => new Map(products.map((p) => [String(p._id), p])),
    [products]
  );

  const taxPreviewMode =
    String(reqs.destination_state || '').trim().toLowerCase() ===
    String(settings?.seller_state || 'Tamil Nadu').trim().toLowerCase()
      ? 'CGST + SGST (Intra-State Tamil Nadu)'
      : 'IGST (Inter-State Supply)';

  async function handleParseBrief() {
    if (!rawBrief.trim()) {
      setParseError('Please describe your corporate gifting requirement or click a preset card below.');
      return;
    }
    setParsing(true);
    setParseError('');
    try {
      const res = await fetch(apiUrl('/api/briefs/parse'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: rawBrief }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to parse brief');

      const ex = data.extracted || {};
      setParserMeta({ source: data.parser_source });
      setReqs((prev) => ({
        client_name: ex.client_name || prev.client_name || 'Corporate Client',
        occasion: ex.occasion || prev.occasion || 'Corporate Gifting',
        quantity: ex.quantity ?? '',
        max_budget_rupees: ex.max_budget_rupees ?? '',
        budget_includes_gst: ex.budget_includes_gst ?? true,
        deadline_days: ex.deadline_days ?? '',
        categories: Array.isArray(ex.categories) ? ex.categories : [],
        branding_method: ex.branding_method || 'none',
        destination_state: ex.destination_state || '',
        recipient_type: ex.recipient_type || 'employee',
      }));
      setMissingFields(Array.isArray(data.missing_fields) ? data.missing_fields : []);
      setClarifyingQuestion(data.clarifying_question || '');
      setActiveStep(2);
      addToast('Brief details extracted successfully', 'success');
    } catch (err) {
      setParseError(err.message || 'Failed to analyze brief');
    } finally {
      setParsing(false);
    }
  }

  async function runRecommend(overrideReqs = null, splitMeta = null) {
    const r = overrideReqs || reqs;
    const qtyNum = Math.round(Number(r.quantity));
    const budgetPaise = r.max_budget_rupees
      ? Math.round(Number(r.max_budget_rupees) * 100)
      : null;
    const deadlineNum = r.deadline_days ? Math.round(Number(r.deadline_days)) : null;

    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      setRecommendError('Please enter a valid positive quantity.');
      return;
    }

    setRecommending(true);
    setRecommendError('');
    if (!splitMeta) setSplitBanner(null);

    try {
      const res = await fetch(apiUrl('/api/hampers/recommend'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: qtyNum,
          max_budget_paise: budgetPaise,
          budget_includes_gst: Boolean(r.budget_includes_gst),
          deadline_days: deadlineNum,
          categories: r.categories || [],
          branding_method: r.branding_method || 'none',
          destination_state: r.destination_state || 'Tamil Nadu',
          recipient_type: r.recipient_type || 'employee',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recommendation engine error');

      setRecommendResult(data);
      if (splitMeta) setSplitBanner(splitMeta);
      setActiveStep(3);
    } catch (err) {
      setRecommendError(err.message || 'Could not compute hamper recommendations');
    } finally {
      setRecommending(false);
    }
  }

  async function handleAcceptSplitDelivery() {
    const split = recommendResult?.split_suggestions;
    if (!split?.split_recommended) return;
    const totalReq = Number(reqs.quantity);
    const updatedReqs = { ...reqs, quantity: split.on_time_qty };
    const meta = {
      split_recommended: true,
      total_requested_qty: totalReq,
      on_time_qty: split.on_time_qty,
      on_time_days: split.on_time_days,
      remaining_qty: split.remaining_qty,
      remaining_days: split.remaining_days,
      batch2_days: split.remaining_days,
      batch1_pricing: split.batch1_pricing,
      batch2_pricing: split.batch2_pricing,
      batch1_total_paise: split.batch1_pricing?.grand_total_paise,
      batch2_total_paise: split.batch2_pricing?.grand_total_paise,
      combined_total_paise: split.combined_total_paise,
    };

    setReqs(updatedReqs);
    await runRecommend(updatedReqs, meta);
    addToast(
      `Split activated: ${split.on_time_qty} hampers on time + ${split.remaining_qty} in Batch 2`,
      'success'
    );
  }

  async function runBuilderCheck(
    productIds,
    overrideQty = reqs.quantity,
    overrideBranding = null
  ) {
    if (!productIds || productIds.length === 0) return;
    const qtyNum = Math.max(1, Math.round(Number(overrideQty) || 1));
    const budgetNum = reqs.max_budget_rupees
      ? Math.round(Number(reqs.max_budget_rupees) * 100)
      : null;
    const branding = overrideBranding ?? reqs.branding_method;
    const deadlineNum = reqs.deadline_days ? Number(reqs.deadline_days) : null;

    setCheckingBuilder(true);
    setNlError('');
    try {
      const res = await fetch(apiUrl('/api/hampers/check'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_ids: productIds,
          quantity: qtyNum,
          max_budget_paise: budgetNum,
          budget_includes_gst: reqs.budget_includes_gst,
          deadline_days: deadlineNum,
          branding_method: branding,
          destination_state: reqs.destination_state,
          recipient_type: reqs.recipient_type,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Check failed');
      setBuilderCheck(data);
      if (multiTierEnabled && secondaryTier.product_ids.length > 0) {
        await runMultiTierCheck(productIds, qtyNum, secondaryTier, branding);
      }
    } catch (err) {
      setNlError(err instanceof Error ? err.message : 'Failed to check hamper');
    } finally {
      setCheckingBuilder(false);
    }
  }

  async function runMultiTierCheck(
    primaryIds = builderProductIds,
    primaryQty = reqs.quantity,
    tier2 = secondaryTier,
    overrideBranding = null
  ) {
    if (!primaryIds?.length || !tier2?.product_ids?.length) {
      setMultiTierCheck(null);
      return;
    }
    const q1 = Math.max(1, Math.round(Number(primaryQty) || 1));
    const q2 = Math.max(1, Math.round(Number(tier2.quantity) || 1));
    const branding = overrideBranding ?? reqs.branding_method;
    const deadlineNum = reqs.deadline_days ? Number(reqs.deadline_days) : null;

    setCheckingMultiTier(true);
    try {
      const res = await fetch(apiUrl('/api/hampers/check-multi'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tiers: [
            {
              tier_label: 'Tier 1: Staff / Primary Hampers',
              recipient_type: reqs.recipient_type,
              quantity: q1,
              product_ids: primaryIds,
            },
            {
              tier_label: tier2.tier_label || 'Tier 2: Leadership Hampers',
              recipient_type: tier2.recipient_type,
              quantity: q2,
              product_ids: tier2.product_ids,
            },
          ],
          deadline_days: deadlineNum,
          branding_method: branding,
          destination_state: reqs.destination_state,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Multi-tier check failed');
      setMultiTierCheck(data);
    } catch (err) {
      setNlError(err instanceof Error ? err.message : 'Failed to evaluate multi-tier order');
    } finally {
      setCheckingMultiTier(false);
    }
  }

  async function handleToggleMultiTier(enabled) {
    setMultiTierEnabled(enabled);
    setSavedQuote(null);
    if (!enabled) {
      setMultiTierCheck(null);
      return;
    }
    let nextSecondary = secondaryTier;
    if (secondaryTier.product_ids.length === 0) {
      const topDefaults = [...products]
        .sort((a, b) => (b.premium_score || 0) - (a.premium_score || 0))
        .slice(0, 2)
        .map((p) => p._id);
      nextSecondary = {
        ...secondaryTier,
        product_ids: topDefaults.length > 0 ? topDefaults : builderProductIds.slice(0, 2),
      };
      setSecondaryTier(nextSecondary);
    }
    await runMultiTierCheck(builderProductIds, reqs.quantity, nextSecondary);
  }

  async function handleSecondaryTierChange(patch) {
    const nextSecondary = { ...secondaryTier, ...patch };
    setSecondaryTier(nextSecondary);
    setSavedQuote(null);
    if (multiTierEnabled && nextSecondary.product_ids.length > 0) {
      await runMultiTierCheck(builderProductIds, reqs.quantity, nextSecondary);
    }
  }

  async function handleSelectOption(option) {
    const ids = option.items.map((i) => i.product_id);
    setSelectedOptionType(option.option_type);
    setBuilderProductIds(ids);
    setSavedQuote(null);
    setNlFeedback('');
    setActiveStep(4);
    await runBuilderCheck(ids);
  }

  async function handleAddBuilderItem() {
    if (!addProductId || builderProductIds.includes(addProductId)) return;
    const nextIds = [...builderProductIds, addProductId];
    setBuilderProductIds(nextIds);
    setAddProductId('');
    setSavedQuote(null);
    await runBuilderCheck(nextIds);
  }

  async function handleRemoveBuilderItem(removeId) {
    if (builderProductIds.length <= 1) {
      setNlError('At least 1 item must remain in a hamper.');
      return;
    }
    const nextIds = builderProductIds.filter((id) => id !== removeId);
    setBuilderProductIds(nextIds);
    setSavedQuote(null);
    await runBuilderCheck(nextIds);
  }

  async function handleNaturalLanguageEdit(e) {
    e.preventDefault();
    if (!nlInstruction.trim()) return;
    setNlRunning(true);
    setNlError('');
    setNlFeedback('');
    try {
      const res = await fetch(apiUrl('/api/hampers/nl-edit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: nlInstruction,
          product_ids: builderProductIds,
          quantity: Math.max(1, Math.round(Number(reqs.quantity) || 1)),
          max_budget_paise: reqs.max_budget_rupees
            ? Math.round(Number(reqs.max_budget_rupees) * 100)
            : null,
          budget_includes_gst: reqs.budget_includes_gst,
          deadline_days: reqs.deadline_days ? Number(reqs.deadline_days) : null,
          branding_method: reqs.branding_method,
          destination_state: reqs.destination_state,
          recipient_type: reqs.recipient_type,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Natural language edit failed');

      if (Array.isArray(data.updated_product_ids)) {
        setBuilderProductIds(data.updated_product_ids);
      }
      if (data.evaluation) {
        setBuilderCheck(data.evaluation);
      }
      setNlFeedback(data.explanation || 'Updated hamper configuration!');
      setNlInstruction('');
      setSavedQuote(null);
      addToast('Hamper updated via AI swap', 'success');
    } catch (err) {
      setNlError(err.message || 'Could not apply edit');
    } finally {
      setNlRunning(false);
    }
  }

  async function handleSaveDraftQuote() {
    setSavingQuote(true);
    setNlError('');
    try {
      const qtyNum = Math.max(1, Math.round(Number(reqs.quantity) || 1));
      const useMulti = multiTierEnabled && secondaryTier.product_ids.length > 0;
      const tiersPayload = useMulti
        ? [
            {
              tier_label: 'Tier 1: Staff / Primary Hampers',
              recipient_type: reqs.recipient_type,
              quantity: qtyNum,
              product_ids: builderProductIds,
            },
            {
              tier_label: secondaryTier.tier_label || 'Tier 2: Leadership Hampers',
              recipient_type: secondaryTier.recipient_type,
              quantity: Math.max(1, Math.round(Number(secondaryTier.quantity) || 1)),
              product_ids: secondaryTier.product_ids,
            },
          ]
        : [];

      const headers = { 'Content-Type': 'application/json' };
      if (buyerToken) {
        headers.Authorization = `Bearer ${buyerToken}`;
      }
      const res = await fetch(apiUrl('/api/quotes'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          client_name: reqs.client_name || 'Corporate Client',
          recipient_type: reqs.recipient_type,
          raw_brief: rawBrief,
          confirmed_requirements: reqs,
          selected_option_type: selectedOptionType || 'custom',
          product_ids: builderProductIds,
          quantity: qtyNum,
          branding_method: reqs.branding_method,
          destination_state: reqs.destination_state || 'Tamil Nadu',
          deadline_days: reqs.deadline_days ? Number(reqs.deadline_days) : null,
          logo_url: logoUrl || '',
          logo_key: logoKey || '',
          split_delivery: splitBanner || null,
          tiers: tiersPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save draft quote');

      setSavedQuote(data.quote);
      onQuoteCreated?.(data.quote);
      addToast(`Draft Quote ${data.quote.quote_number} saved for Admin review`, 'success');
    } catch (err) {
      setNlError(err.message || 'Could not save quote');
    } finally {
      setSavingQuote(false);
    }
  }

  const builderItems = useMemo(
    () => builderProductIds.map((id) => productMap.get(String(id))).filter(Boolean),
    [builderProductIds, productMap]
  );

  const slabUnitPriceByProduct = useMemo(() => {
    const map = new Map();
    const list = builderCheck?.pricing?.item_breakdown || [];
    for (const row of list) {
      map.set(String(row.product_id), row.unit_price_paise);
    }
    return map;
  }, [builderCheck]);

  const activeGrandTotalPaise =
    multiTierEnabled && multiTierCheck?.combined_grand_total_paise
      ? multiTierCheck.combined_grand_total_paise
      : builderCheck?.pricing?.grand_total_paise || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
      {/* Clean 4-Step Breadcrumb Bar */}
      <div className="rounded-xl border border-stone-200 bg-white p-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar shadow-card">
        {[
          { num: 1, title: '1. Brief Intake' },
          { num: 2, title: '2. Confirm Details' },
          { num: 3, title: '3. Compare Options' },
          { num: 4, title: '4. Customize & Save' },
        ].map((step) => {
          const active = activeStep === step.num;
          const done = activeStep > step.num;
          const clickable =
            step.num <= activeStep ||
            (step.num === 3 && Boolean(recommendResult)) ||
            (step.num === 4 && builderProductIds.length > 0);
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => clickable && setActiveStep(step.num)}
              className={`flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-lg py-2.5 px-3 text-xs sm:text-sm font-semibold transition-colors ${
                active
                  ? 'bg-emerald-900 text-white'
                  : done
                  ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'text-gray-500'
              }`}
            >
              {done && <AnimatedCheckmark className="h-4 w-4 text-emerald-700" />}
              <span className="whitespace-nowrap">{step.title}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: BRIEF INTAKE (LIGHT STOREFRONT HERO + 3 SCENARIO CARDS + CATEGORY STRIP) */}
      {activeStep === 1 && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-10 shadow-card space-y-6">
            <div className="max-w-3xl space-y-3">
              <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                Instant Corporate Gifting Quotes
              </span>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
                Bespoke Sustainable Corporate Gifting — Instant Verified Quotes
              </h1>
              <p className="text-base text-gray-600 leading-relaxed">
                Tell us what your team or clients need in plain English. We extract your requirements with AI and calculate guaranteed pricing, GST splits, and artisan delivery dates.
              </p>
            </div>

            {/* Clean White AI Brief Input Box */}
            <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="brief-textarea"
                  className="text-sm font-semibold text-gray-900 inline-flex items-center gap-2"
                >
                  <Wand2 className="h-4 w-4 text-emerald-800" />
                  Describe Your Gifting Requirement
                </label>
                <span className="text-xs text-gray-500">
                  Include quantity, budget per hamper, branding, and delivery state
                </span>
              </div>

              <textarea
                id="brief-textarea"
                rows={4}
                value={rawBrief}
                onChange={(e) => setRawBrief(e.target.value)}
                placeholder="e.g., 500 New Year hampers, max ₹1,450 each including GST and engraving, delivery in 18 days to Maharashtra."
                className="w-full rounded-xl border border-stone-300 bg-white p-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none leading-relaxed"
              />

              {parseError && (
                <p className="text-sm text-red-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" /> {parseError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMissingFields([]);
                    setClarifyingQuestion('');
                    setActiveStep(2);
                  }}
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 underline underline-offset-4"
                >
                  Or Enter Requirements Manually
                </button>

                <button
                  type="button"
                  onClick={handleParseBrief}
                  disabled={parsing}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-6 py-3 text-sm transition-colors disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{parsing ? 'Analyzing Brief...' : 'Analyze Brief'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 3 Equal-Height Scenario Cards */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-gray-900">
              Try a Ready Scenario
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PRESET_BRIEFS.map((preset) => {
                const selected = rawBrief === preset.text;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setRawBrief(preset.text)}
                    className={`text-left rounded-xl border p-5 flex flex-col justify-between gap-3 transition-all duration-150 ${
                      selected
                        ? 'border-emerald-800 bg-emerald-50/60 shadow-sm'
                        : 'border-stone-200 bg-white hover:border-emerald-700 hover:shadow-cardHover'
                    }`}
                  >
                    <div className="space-y-2">
                      <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        {preset.badge}
                      </span>
                      <h3 className="text-base font-bold text-gray-900">{preset.title}</h3>
                      <p className="text-xs font-medium text-emerald-800">{preset.subtitle}</p>
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-2">{preset.text}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Shop / Browse by Category Quick Links */}
          {onBrowseCategory && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900">
                  Browse Handcrafted Categories
                </h2>
                <button
                  type="button"
                  onClick={() => onBrowseCategory('All')}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  View all {products.length || 25} gifts →
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {CATEGORY_QUICK_LINKS.map((item) => (
                  <button
                    key={item.cat}
                    type="button"
                    onClick={() => onBrowseCategory(item.cat)}
                    className="group text-left rounded-xl border border-stone-200 bg-white overflow-hidden hover:border-emerald-700 hover:shadow-cardHover transition-all duration-150"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <ProductArtwork name={item.sample} category={item.cat} />
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-bold text-gray-900">{item.cat}</p>
                      <p className="text-xs text-gray-500 truncate">{item.label}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 2: CLEAN REQUIREMENT CONFIRMATION FORM */}
      {activeStep === 2 && (
        <div className="mx-auto max-w-4xl rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-card space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <span className="text-xs font-semibold text-emerald-800">Step 2 of 4</span>
              <h2 className="font-display text-2xl font-bold text-gray-900 mt-0.5">
                Confirm Gift Requirements
              </h2>
            </div>
            {parserMeta?.source && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-800">
                Extracted via {parserMeta.source === 'gemini' ? 'Gemini AI' : 'Parser'}
              </span>
            )}
          </div>

          {missingFields.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-950 space-y-1">
                <p className="font-semibold">
                  Missing details: {missingFields.join(', ')}
                </p>
                {clarifyingQuestion && <p className="text-amber-800">{clarifyingQuestion}</p>}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Client / Company Name
              </label>
              <input
                type="text"
                value={reqs.client_name}
                onChange={(e) => setReqs({ ...reqs, client_name: e.target.value })}
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Quantity (Number of Hampers)
              </label>
              <input
                type="number"
                min={1}
                value={reqs.quantity}
                onChange={(e) => setReqs({ ...reqs, quantity: e.target.value })}
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-mono text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Max Budget per Hamper (₹)
              </label>
              <input
                type="number"
                min={100}
                value={reqs.max_budget_rupees}
                onChange={(e) => setReqs({ ...reqs, max_budget_rupees: e.target.value })}
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-mono text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Delivery Deadline (Working Days)
              </label>
              <input
                type="number"
                min={1}
                value={reqs.deadline_days}
                onChange={(e) => setReqs({ ...reqs, deadline_days: e.target.value })}
                placeholder="Optional"
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-mono text-gray-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Destination State
              </label>
              <select
                value={reqs.destination_state}
                onChange={(e) => setReqs({ ...reqs, destination_state: e.target.value })}
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="">Select state...</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs font-medium text-emerald-800">{taxPreviewMode}</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                Co-Branding Finish
              </label>
              <select
                value={reqs.branding_method}
                onChange={(e) => setReqs({ ...reqs, branding_method: e.target.value })}
                className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
              >
                <option value="engraving">Laser Engraving (+₹40/unit + ₹5,000 setup)</option>
                <option value="sleeve_print">Sleeve Print (+₹25/unit + ₹3,000 setup)</option>
                <option value="none">No Branding (₹0)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-2">
              <span className="text-sm font-semibold text-gray-800 block">Recipient Type</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'employee', label: 'Employees (₹5k rule)' },
                  { id: 'client', label: 'Clients (₹20k 194R)' },
                ].map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setReqs({ ...reqs, recipient_type: rt.id })}
                    className={`rounded-lg py-2 px-3 text-xs font-semibold border transition-colors ${
                      reqs.recipient_type === rt.id
                        ? 'border-emerald-800 bg-emerald-900 text-white'
                        : 'border-stone-300 bg-white text-gray-700 hover:bg-stone-50'
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-sm font-semibold text-gray-900 block">
                  Budget Includes GST
                </span>
                <span className="text-xs text-gray-600">
                  Check total price incl. GST against ₹{reqs.max_budget_rupees || 0}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setReqs({ ...reqs, budget_includes_gst: !reqs.budget_includes_gst })
                }
                className={`rounded-lg px-4 py-2 text-xs font-semibold border transition-colors ${
                  reqs.budget_includes_gst
                    ? 'bg-emerald-900 text-white border-emerald-900'
                    : 'bg-white text-gray-700 border-stone-300'
                }`}
              >
                {reqs.budget_includes_gst ? 'Yes (Incl. GST)' : 'Pre-Tax Only'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-sm font-semibold text-gray-800 block">
              Preferred Categories (Optional)
            </span>
            <div className="flex flex-wrap gap-2">
              {ALL_CATEGORIES.map((cat) => {
                const selected = reqs.categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      const next = selected
                        ? reqs.categories.filter((c) => c !== cat)
                        : [...reqs.categories, cat];
                      setReqs({ ...reqs, categories: next });
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition-colors ${
                      selected
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                        : 'border-stone-300 bg-white text-gray-600 hover:bg-stone-50'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {recommendError && <p className="text-sm text-red-600">{recommendError}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setActiveStep(1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-4 py-2.5 text-sm font-semibold text-gray-700"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Brief
            </button>

            <button
              type="button"
              onClick={() => runRecommend()}
              disabled={recommending}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-6 py-3 text-sm transition-colors disabled:opacity-60"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{recommending ? 'Finding Options...' : 'Find Hamper Options'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: 3 COMPARISON CARDS OR SPLIT-DELIVERY BANNER */}
      {activeStep === 3 && recommendResult && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-emerald-800">Step 3 of 4</span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
                {recommendResult.options?.length > 0
                  ? `Recommended Hamper Options (${reqs.quantity} Units)`
                  : 'Delivery Timeline Adjustment Needed'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveStep(2)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-4 py-2 text-sm font-semibold text-gray-700"
            >
              <ArrowLeft className="h-4 w-4" /> Edit Requirements
            </button>
          </div>

          {splitBanner && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Split className="h-5 w-5 text-emerald-800 shrink-0" />
                <div className="text-sm">
                  <p className="font-bold text-emerald-950">
                    Smart Split Delivery Active ({splitBanner.total_requested_qty} Total Hampers)
                  </p>
                  <p className="text-emerald-900">
                    Batch 1: <strong>{splitBanner.on_time_qty} units</strong> in{' '}
                    {splitBanner.on_time_days} working days · Batch 2:{' '}
                    <strong>{splitBanner.remaining_qty} units</strong> in{' '}
                    {splitBanner.remaining_days} working days
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-900 bg-white border border-emerald-200 px-3 py-1 rounded-full">
                Freight recalculated per shipment
              </span>
            </div>
          )}

          {/* Clean Split-Delivery Diagnostic Banner */}
          {(!recommendResult.options || recommendResult.options.length === 0) && (
            <div className="rounded-2xl border border-amber-300 bg-white p-6 sm:p-8 space-y-6 shadow-card">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-gray-900">
                    Schedule Bottleneck Identified
                  </h3>
                  <p className="text-sm text-gray-700">
                    {recommendResult.failure_summary ||
                      'No 2–4 item combination satisfies all requested constraints together.'}
                  </p>
                </div>
              </div>

              {recommendResult.split_suggestions?.split_recommended && (
                <div className="rounded-xl border border-emerald-200 bg-[#FAF8F5] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-emerald-800">
                        Recommended Split-Delivery Plan
                      </span>
                      <h4 className="text-base font-bold text-gray-900 mt-0.5">
                        Deliver {recommendResult.split_suggestions.on_time_qty} Hampers On Time (
                        {recommendResult.split_suggestions.on_time_days} working days) +{' '}
                        {recommendResult.split_suggestions.remaining_qty} in Batch 2
                      </h4>
                    </div>
                    <span className="rounded-full bg-white border border-stone-200 px-3 py-1 text-xs font-semibold text-gray-700">
                      Target: {reqs.deadline_days} working days
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
                      <p className="text-xs font-semibold text-red-800 uppercase">
                        Single Shipment ({reqs.quantity} units)
                      </p>
                      <p className="text-base font-bold text-red-900 mt-1">
                        Misses {reqs.deadline_days}-day deadline
                      </p>
                    </div>

                    <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                      <p className="text-xs font-semibold text-emerald-800 uppercase">
                        Smart Split (2 Batches)
                      </p>
                      <p className="text-base font-bold text-emerald-950 mt-1">
                        Batch 1: {recommendResult.split_suggestions.on_time_qty} units in{' '}
                        {recommendResult.split_suggestions.on_time_days} days · Batch 2:{' '}
                        {recommendResult.split_suggestions.remaining_qty} units in{' '}
                        {recommendResult.split_suggestions.remaining_days} days
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                      <span className="text-xs text-gray-500 block">Batch 1 Total (incl. Freight)</span>
                      <span className="font-mono font-bold text-gray-900">
                        ₹{formatRupees(recommendResult.split_suggestions.batch1_pricing?.grand_total_paise)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-stone-200 bg-white p-3.5">
                      <span className="text-xs text-gray-500 block">Batch 2 Total (incl. Freight)</span>
                      <span className="font-mono font-bold text-gray-900">
                        ₹{formatRupees(recommendResult.split_suggestions.batch2_pricing?.grand_total_paise)}
                      </span>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
                      <span className="text-xs text-emerald-800 block">Combined Total</span>
                      <span className="font-mono font-bold text-emerald-950">
                        ₹{formatRupees(recommendResult.split_suggestions.combined_total_paise)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAcceptSplitDelivery}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-5 py-3 text-sm transition-colors"
                  >
                    <Split className="h-4 w-4" />
                    <span>
                      Accept Smart Split ({recommendResult.split_suggestions.on_time_qty} on time +{' '}
                      {recommendResult.split_suggestions.remaining_qty} Batch 2)
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3 Clean Comparison Cards */}
          {recommendResult.options?.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {recommendResult.options.map((opt) => {
                const theme = OPTION_THEMES[opt.option_type] || OPTION_THEMES.lowest_cost;
                const isExpanded = Boolean(expandedPriceCards[opt.option_type]);

                return (
                  <div
                    key={opt.option_type}
                    className={`rounded-2xl border ${theme.border} bg-white p-6 flex flex-col justify-between gap-5 shadow-card hover:shadow-cardHover transition-shadow duration-150`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${theme.pill}`}
                        >
                          {theme.badge}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                          <Clock className="h-3.5 w-3.5" /> {opt.delivery.total_working_days} working days
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-bold text-gray-900">
                          {theme.title}
                        </h3>
                        <div className="mt-1.5 flex items-baseline gap-2">
                          <span className="font-mono text-3xl font-bold text-gray-900">
                            ₹
                            <AnimatedNumber
                              value={opt.pricing.final_unit_paise / 100}
                              format={(v) =>
                                v.toLocaleString('en-IN', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })
                              }
                            />
                          </span>
                          <span className="text-xs text-gray-500">/ hamper incl. GST</span>
                        </div>
                        <p className="text-xs text-gray-600 mt-1">
                          Pre-tax: ₹{formatRupees(opt.pricing.pre_tax_unit_paise)} ·{' '}
                          {opt.pricing.tax_split?.type} ({opt.pricing.bundled_gst_rate}%)
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-lg border border-stone-200 bg-[#FAF8F5] px-3 py-2">
                          <span className="text-gray-500 block">Est. Plastic Avoided</span>
                          <span className="font-mono font-bold text-emerald-800">
                            {opt.impact.estimated_plastic_avoided_kg} kg
                          </span>
                        </div>
                        <div className="rounded-lg border border-stone-200 bg-[#FAF8F5] px-3 py-2">
                          <span className="text-gray-500 block">Est. Artisan Hours</span>
                          <span className="font-mono font-bold text-amber-800">
                            {opt.impact.estimated_artisan_hours} hrs
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-gray-700">
                          Included Items ({opt.items.length})
                        </p>
                        {opt.items.map((item) => {
                          const breakdownRow = opt.pricing?.item_breakdown?.find(
                            (b) => String(b.product_id) === String(item.product_id)
                          );
                          const activeUnit = breakdownRow?.unit_price_paise ?? item.price_paise;
                          const discounted = activeUnit < item.price_paise;
                          return (
                            <div
                              key={item.product_id}
                              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#FAF8F5] p-2.5"
                            >
                              <div className="h-12 w-16 rounded-lg overflow-hidden shrink-0 border border-stone-200">
                                <ProductArtwork product={item} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-900 truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs text-gray-500 truncate">
                                  {item.artisan_group} · {item.gst_rate}% GST
                                </p>
                              </div>
                              <div className="text-right shrink-0 font-mono">
                                <span className="text-xs font-bold text-gray-900 block">
                                  ₹{formatINRWhole(activeUnit)}
                                </span>
                                {discounted && (
                                  <span className="text-[11px] text-gray-400 line-through">
                                    ₹{formatINRWhole(item.price_paise)}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <TimelineSegmentBar
                        delivery={opt.delivery}
                        deadlineDays={reqs.deadline_days ? Number(reqs.deadline_days) : null}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPriceCards((prev) => ({
                            ...prev,
                            [opt.option_type]: !isExpanded,
                          }))
                        }
                        className="w-full flex items-center justify-between text-xs font-medium text-gray-600 hover:text-gray-900 pt-1"
                      >
                        <span>View Cost Breakdown</span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1.5 text-xs font-mono text-gray-700">
                          <div className="flex justify-between">
                            <span>Items Subtotal</span>
                            <span>₹{formatRupees(opt.pricing.items_subtotal_paise)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Packaging + Branding/u</span>
                            <span>
                              ₹
                              {formatRupees(
                                (opt.pricing.packaging_paise || 0) +
                                  (opt.pricing.branding_per_unit_paise || 0)
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Setup + Freight / u</span>
                            <span>₹{formatRupees(opt.pricing.allocated_fixed_per_unit_paise)}</span>
                          </div>
                          <div className="flex justify-between font-bold text-emerald-900 border-t border-stone-200 pt-1.5">
                            <span>Grand Total ({reqs.quantity}u)</span>
                            <span>₹{formatRupees(opt.pricing.grand_total_paise)}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold py-3 text-sm transition-colors"
                    >
                      <span>Select &amp; Customize</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STEP 4: TWO-COLUMN CUSTOMIZER + STICKY QUOTE SUMMARY & LIGHT CANVAS */}
      {activeStep === 4 && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-emerald-800">Step 4 of 4</span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
                Customize Your Hamper &amp; Logo Proof
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveStep(recommendResult ? 3 : 2)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-4 py-2 text-sm font-semibold text-gray-700"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Options
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN (7 Cols) */}
            <div className="lg:col-span-7 space-y-5">
              <TraySlotMeter
                items={builderItems}
                maxSlots={settings?.box_max_size_units || 8}
                maxItems={settings?.box_max_items || 4}
              />

              {/* Clean 1-line AI Swap Bar */}
              <form
                onSubmit={handleNaturalLanguageEdit}
                className="rounded-xl border border-stone-200 bg-white p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-card"
              >
                <div className="flex-1 flex items-center gap-2.5 px-2">
                  <Wand2 className="h-4 w-4 text-emerald-800 shrink-0" />
                  <input
                    type="text"
                    value={nlInstruction}
                    onChange={(e) => setNlInstruction(e.target.value)}
                    placeholder='Ask AI to swap an item e.g. "swap the journal for something under ₹300"'
                    className="w-full bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={nlRunning}
                  className="rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs shrink-0 transition-colors"
                >
                  {nlRunning ? 'Swapping...' : 'Apply Swap'}
                </button>
              </form>

              {nlFeedback && (
                <p className="text-sm text-emerald-800 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> {nlFeedback}
                </p>
              )}
              {nlError && (
                <p className="text-sm text-red-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {nlError}
                </p>
              )}

              {/* Hamper Line Items */}
              <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-gray-900">
                    Hamper Contents ({builderItems.length}/{settings?.box_max_items || 4} items)
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-600">Order Qty:</span>
                    <input
                      type="number"
                      min={1}
                      value={reqs.quantity}
                      onChange={(e) => {
                        const q = e.target.value;
                        setReqs((prev) => ({ ...prev, quantity: q }));
                        setSavedQuote(null);
                        if (Number(q) > 0) runBuilderCheck(builderProductIds, q);
                      }}
                      className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-mono text-gray-900"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {builderItems.map((item) => {
                    const activeSlabPrice =
                      slabUnitPriceByProduct.get(String(item._id)) ?? item.price_paise;
                    const hasDiscount = activeSlabPrice < item.price_paise;
                    return (
                      <div
                        key={item._id}
                        className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#FAF8F5] p-3"
                      >
                        <div className="h-14 w-16 rounded-lg overflow-hidden shrink-0 border border-stone-200">
                          <ProductArtwork product={item} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-gray-600 truncate">
                            {item.artisan_group} · {item.gst_rate}% GST · {item.size_units} slot(s) · Stock {item.stock}
                          </p>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <span className="text-sm font-bold text-emerald-900 block">
                            ₹{formatINRWhole(activeSlabPrice)}
                          </span>
                          {hasDiscount && (
                            <span className="text-xs text-gray-400 line-through">
                              ₹{formatINRWhole(item.price_paise)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBuilderItem(item._id)}
                          className="rounded-lg p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50"
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {builderItems.length < (settings?.box_max_items || 4) && (
                  <div className="flex items-center gap-2 pt-3 border-t border-stone-200">
                    <select
                      value={addProductId}
                      onChange={(e) => setAddProductId(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
                    >
                      <option value="">+ Add another product to this hamper...</option>
                      {products
                        .filter((p) => !builderProductIds.includes(p._id))
                        .map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} (₹{formatINRWhole(p.price_paise)} · {p.gst_rate}% GST · {p.size_units}u)
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddBuilderItem}
                      disabled={!addProductId}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>
                )}
              </div>

              {/* Tax-Smart & Compliance Alerts */}
              {builderCheck?.pricing && (
                <div className="space-y-3">
                  {builderCheck.pricing.has_mixed_gst_trap && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-900">
                          <TrendingDown className="h-4 w-4" /> Tax-Smart Mixed-GST Alert
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-800 bg-white border border-emerald-200 px-2.5 py-0.5 rounded-full">
                          Est. Savings: ₹{formatRupees(builderCheck.pricing.total_tax_savings_paise)}
                        </span>
                      </div>
                      <p className="text-xs text-amber-900 leading-relaxed">
                        Mixing 5% and {builderCheck.pricing.bundled_gst_rate}% GST items taxes the entire bundled hamper at {builderCheck.pricing.bundled_gst_rate}%. Itemised HSN billing reduces GST by ₹{formatRupees(builderCheck.pricing.tax_savings_paise)}/hamper (subject to confirmation by a GST professional).
                      </p>
                    </div>
                  )}

                  {(builderCheck.pricing.compliance?.employee_perquisite_alert ||
                    builderCheck.pricing.compliance?.client_tds_194r_alert) && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex items-start gap-2.5 text-xs text-blue-950">
                      <ShieldAlert className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
                      <div>
                        {builderCheck.pricing.compliance.employee_perquisite_alert && (
                          <p>
                            <strong>Employee Perquisite Note:</strong> Unit value exceeds ₹5,000 threshold under Income Tax rules.
                          </p>
                        )}
                        {builderCheck.pricing.compliance.client_tds_194r_alert && (
                          <p>
                            <strong>Client Section 194R TDS Note:</strong> Benefit exceeds ₹20,000 annual client threshold.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Optional Multi-Recipient Tier */}
              <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-card">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-emerald-800" />
                    <div>
                      <h4 className="text-sm font-bold text-gray-900">
                        Multi-Recipient Tier Order (Optional)
                      </h4>
                      <p className="text-xs text-gray-500">
                        Add a second Leadership / Client hamper tier inside this same quote
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleMultiTier(!multiTierEnabled)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                      multiTierEnabled
                        ? 'border-emerald-800 bg-emerald-900 text-white'
                        : 'border-stone-300 bg-white text-gray-700 hover:bg-stone-50'
                    }`}
                  >
                    {multiTierEnabled ? 'Enabled' : 'Add Tier 2'}
                  </button>
                </div>

                {multiTierEnabled && (
                  <div className="space-y-3 border-t border-stone-200 pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={secondaryTier.tier_label}
                        onChange={(e) =>
                          handleSecondaryTierChange({ tier_label: e.target.value })
                        }
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-gray-900"
                        placeholder="Tier 2 Label"
                      />
                      <input
                        type="number"
                        min={1}
                        value={secondaryTier.quantity}
                        onChange={(e) =>
                          handleSecondaryTierChange({ quantity: e.target.value })
                        }
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-mono text-gray-900"
                        placeholder="Qty"
                      />
                      <select
                        value={secondaryTier.recipient_type}
                        onChange={(e) =>
                          handleSecondaryTierChange({ recipient_type: e.target.value })
                        }
                        className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-gray-900"
                      >
                        <option value="client">Client (194R check)</option>
                        <option value="employee">Employee (₹5k check)</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {products.slice(0, 8).map((p) => {
                        const picked = secondaryTier.product_ids.includes(p._id);
                        return (
                          <button
                            key={p._id}
                            type="button"
                            onClick={() => {
                              const next = picked
                                ? secondaryTier.product_ids.filter((id) => id !== p._id)
                                : [...secondaryTier.product_ids.slice(0, 3), p._id];
                              if (next.length > 0) {
                                handleSecondaryTierChange({ product_ids: next });
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium border ${
                              picked
                                ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                                : 'border-stone-300 bg-white text-gray-600'
                            }`}
                          >
                            {picked && <Check className="h-3 w-3" />}
                            {p.name.split(' ').slice(0, 2).join(' ')}
                          </button>
                        );
                      })}
                    </div>

                    {checkingMultiTier && (
                      <p className="text-xs text-gray-500">Recalculating combined tiers...</p>
                    )}
                    {multiTierCheck && (
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs flex flex-wrap justify-between gap-2">
                        <span className="text-emerald-900">
                          Combined Qty: <strong>{multiTierCheck.total_quantity}</strong> ·{' '}
                          {multiTierCheck.delivery?.total_working_days} working days
                        </span>
                        <span className="font-mono font-bold text-emerald-950">
                          ₹{formatRupees(multiTierCheck.combined_grand_total_paise)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT STICKY COLUMN (5 Cols) */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              {/* Crisp White Quote Summary Box */}
              <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-card space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
                  <div>
                    <span className="text-xs font-semibold text-emerald-800">Quote Summary</span>
                    <h3 className="text-lg font-bold text-gray-900">
                      {checkingBuilder ? 'Updating Totals...' : 'Verified Costing'}
                    </h3>
                  </div>
                  {builderCheck && (
                    <span
                      className={`rounded-full px-3 py-0.5 text-xs font-semibold border ${
                        builderCheck.valid
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {builderCheck.valid ? 'Within Limits' : 'Check Limits'}
                    </span>
                  )}
                </div>

                {builderCheck?.pricing && (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>Pre-Tax / Hamper</span>
                      <span className="font-mono text-gray-900">
                        ₹{formatRupees(builderCheck.pricing.pre_tax_unit_paise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>
                        {builderCheck.pricing.tax_split?.type} ({builderCheck.pricing.bundled_gst_rate}%)
                      </span>
                      <span className="font-mono text-gray-900">
                        ₹{formatRupees(builderCheck.pricing.bundled_gst_paise)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-gray-900 border-t border-stone-200 pt-2">
                      <span>Final Unit Price</span>
                      <span className="font-mono text-emerald-800">
                        ₹
                        <AnimatedNumber
                          value={builderCheck.pricing.final_unit_paise / 100}
                          format={(v) =>
                            v.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          }
                        />
                      </span>
                    </div>
                    <div className="flex justify-between items-baseline rounded-xl bg-[#FAF8F5] border border-stone-200 px-4 py-3">
                      <span className="text-sm font-semibold text-gray-800">
                        Grand Total (
                        {multiTierEnabled && multiTierCheck
                          ? multiTierCheck.total_quantity
                          : reqs.quantity}{' '}
                        hampers)
                      </span>
                      <span className="font-mono text-xl font-bold text-gray-900">
                        ₹
                        <AnimatedNumber
                          value={activeGrandTotalPaise / 100}
                          format={(v) =>
                            v.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          }
                        />
                      </span>
                    </div>
                  </div>
                )}

                {builderCheck?.delivery && (
                  <TimelineSegmentBar
                    delivery={builderCheck.delivery}
                    deadlineDays={reqs.deadline_days ? Number(reqs.deadline_days) : null}
                  />
                )}

                {builderCheck?.impact && (
                  <div className="flex items-center justify-between text-xs text-gray-700 bg-emerald-50 rounded-xl px-3.5 py-2.5 border border-emerald-200">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Leaf className="h-4 w-4 text-emerald-700" />
                      Est. {builderCheck.impact.estimated_plastic_avoided_kg} kg plastic avoided
                    </span>
                    <span className="font-mono font-semibold text-emerald-900">
                      {builderCheck.impact.estimated_artisan_hours} artisan hrs
                    </span>
                  </div>
                )}

                <div className="space-y-2.5 pt-2 border-t border-stone-200">
                  <input
                    type="text"
                    value={reqs.client_name}
                    onChange={(e) => setReqs({ ...reqs, client_name: e.target.value })}
                    placeholder="Corporate Client Name"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveDraftQuote}
                    disabled={savingQuote || builderProductIds.length === 0}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold py-3 text-sm transition-colors disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    <span>
                      {savingQuote
                        ? 'Saving Draft Quote...'
                        : 'Save Draft Quote for Admin Review'}
                    </span>
                  </button>
                </div>

                {savedQuote && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-bold text-emerald-950 inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        Draft Saved: <span className="font-mono">{savedQuote.quote_number}</span>
                      </span>
                      <span className="text-xs font-semibold bg-white px-2.5 py-0.5 rounded-full border border-emerald-200 text-emerald-900">
                        {savedQuote.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="w-full rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 py-2 text-xs font-semibold text-emerald-900"
                    >
                      Open Admin Portal to Release &amp; Generate PDF →
                    </button>
                  </div>
                )}
              </div>

              <LogoMockupCanvas
                items={builderItems}
                brandingMethod={reqs.branding_method}
                logoUrl={logoUrl}
                onLogoUploaded={(url, key) => {
                  setLogoUrl(url);
                  setLogoKey(key || '');
                  setSavedQuote(null);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
