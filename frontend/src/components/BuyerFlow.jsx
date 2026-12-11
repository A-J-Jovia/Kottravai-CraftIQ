import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  Layers,
  ChevronDown,
  ChevronUp,
  Split,
  Crown,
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
  MagneticButton,
  SpotlightCard,
  StackedPresetDeck,
  StepSlideTransition,
  TimelineSegmentBar,
  TraySlotMeter,
  MaskedTextReveal,
} from './MotionPrimitives';

const PRESET_BRIEFS = [
  {
    id: 'split-demo',
    badge: 'Split-Delivery Demo',
    title: '500 New Year Executive Hampers',
    subtitle: 'Triggers 23d bottleneck → 375/125 split solver',
    meta: '500 units · ₹1,450 · 18d · Maharashtra',
    text: '500 New Year hampers, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 18 days to Maharashtra.',
  },
  {
    id: 'eco-diwali',
    badge: 'On-Time Eco',
    title: '300 Diwali Employee Hampers',
    subtitle: 'Inter-state IGST · Drinkware + Desk blend',
    meta: '300 units · ₹1,450 · 25d · Karnataka',
    text: '300 Diwali hampers for employees, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 25 days to Karnataka.',
  },
  {
    id: 'gst-trap',
    badge: 'Tax-Smart Alert',
    title: '200 Client Appreciation Hampers',
    subtitle: 'Intra-state Tamil Nadu CGST+SGST & Mixed-GST',
    meta: '200 units · ₹1,600 · 20d · Tamil Nadu',
    text: '200 client appreciation hampers under ₹1,600 with sleeve print to Tamil Nadu in 20 days.',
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
    ribbon: 'Best Budget Fit',
    title: 'Lowest Cost Champion',
    accentBorder: 'border-emerald-400/35',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    glowRing: false,
  },
  max_impact: {
    ribbon: 'Highest Social Impact',
    title: 'Max Artisan & ESG',
    accentBorder: 'border-champagne-400/45',
    badgeClass: 'bg-champagne-500/15 text-champagne-300 border-champagne-400/40',
    glowRing: true,
  },
  premium: {
    ribbon: 'Leadership Choice',
    title: 'Premium Executive',
    accentBorder: 'border-amber-400/40',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
    glowRing: false,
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
  onStageChange,
  onQuoteCreated,
  onOpenAdmin,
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
  const [splitAnimActive, setSplitAnimActive] = useState(false);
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

  const productMap = useMemo(
    () => new Map(products.map((p) => [String(p._id), p])),
    [products]
  );

  const taxPreviewMode =
    String(reqs.destination_state || '').trim().toLowerCase() ===
    String(settings?.seller_state || 'Tamil Nadu').trim().toLowerCase()
      ? 'CGST + SGST (Intra-State)'
      : 'IGST (Inter-State)';

  async function handleParseBrief() {
    if (!rawBrief.trim()) {
      setParseError('Please enter a gifting brief or select a preset scenario.');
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
      setParserMeta({ source: data.parser_source, note: data.fallback_reason });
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
      onStageChange?.('brief');
      addToast(
        `Brief parsed (${data.parser_source === 'gemini' ? 'Gemini 2.5 Flash' : 'Deterministic Parser'})`,
        'success'
      );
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
      onStageChange?.('options');
    } catch (err) {
      setRecommendError(err.message || 'Could not compute hamper recommendations');
    } finally {
      setRecommending(false);
    }
  }

  async function handleAcceptSplitDelivery() {
    const split = recommendResult?.split_suggestions;
    if (!split?.split_recommended) return;
    setSplitAnimActive(true);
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

    setTimeout(async () => {
      setReqs(updatedReqs);
      await runRecommend(updatedReqs, meta);
      setSplitAnimActive(false);
      addToast(
        `Split activated: ${split.on_time_qty} units on time + ${split.remaining_qty} in Batch 2`,
        'success'
      );
    }, 550);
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
      setNlError(err.message || 'Failed to check hamper');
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
      setNlError(err.message || 'Failed to evaluate multi-tier order');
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
    onStageChange?.('customizer');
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
      addToast('Hamper updated via natural language edit', 'success');
    } catch (err) {
      setNlError(err.message || 'Could not apply natural-language edit');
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

      const res = await fetch(apiUrl('/api/quotes'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      addToast(`Draft Quote ${data.quote.quote_number} saved for Admin release!`, 'success');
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
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-7 space-y-7">
      {/* Animated 4-Step Wizard Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#0B120F]/80 backdrop-blur-md p-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        {[
          { num: 1, title: 'Brief Intake' },
          { num: 2, title: 'Confirm Details' },
          { num: 3, title: '3 Strategic Options' },
          { num: 4, title: 'Customize & Mockup' },
        ].map((step) => {
          const active = activeStep === step.num;
          const done = activeStep > step.num;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => {
                if (step.num <= activeStep || (step.num === 3 && recommendResult) || (step.num === 4 && builderProductIds.length > 0)) {
                  setActiveStep(step.num);
                }
              }}
              className={`relative flex-1 min-w-[140px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-semibold transition-colors ${
                active
                  ? 'text-white'
                  : done
                  ? 'text-emerald-300 hover:text-emerald-200'
                  : 'text-zinc-500'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeStepPill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-emerald-500/25 via-emerald-600/15 to-champagne-500/15 border border-emerald-400/40"
                />
              )}
              <span
                className={`relative z-10 h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-mono ${
                  done
                    ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                    : active
                    ? 'bg-emerald-400 text-obsidian-950 font-bold'
                    : 'bg-white/5 border border-white/10 text-zinc-500'
                }`}
              >
                {done ? <AnimatedCheckmark className="h-3 w-3 text-emerald-300" /> : step.num}
              </span>
              <span className="relative z-10 whitespace-nowrap">{step.title}</span>
            </button>
          );
        })}
      </div>

      {/* Step Content */}
      <StepSlideTransition stepKey={activeStep}>
        {/* STEP 1: NETFLIX THEATER HERO + CONIC BEAM PROMPT STAGE */}
        {activeStep === 1 && (
          <div className="space-y-8">
            {/* Hero Theater */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0E1914] via-[#080F0C] to-[#12100B] p-6 sm:p-10 shadow-obsidian">
              <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-champagne-500/10 blur-3xl" />

              <div className="relative z-10 max-w-3xl space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-champagne-400/30 bg-champagne-500/10 px-3 py-1 text-[11px] font-semibold text-champagne-200">
                  <Sparkles className="h-3.5 w-3.5 text-champagne-300" />
                  Women-Led Tamil Nadu Artisan Clusters · Verified B2B Quotes
                </div>

                <MaskedTextReveal>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
                    Crafted by Tamil Nadu Artisans.{' '}
                    <span className="bg-gradient-to-r from-emerald-300 via-emerald-200 to-champagne-300 bg-clip-text text-transparent">
                      Engineered by AI.
                    </span>
                  </h1>
                </MaskedTextReveal>

                <p className="text-sm sm:text-base text-zinc-300 max-w-2xl leading-relaxed">
                  Paste any corporate gifting brief in plain English. Gemini 2.5 Flash extracts your constraints while our integer-paise solver guarantees every GST rule, artisan capacity, and split-delivery schedule.
                </p>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  {[
                    '⚡ Turnaround < 2 Mins',
                    '🛡️ 100% Deterministic Paise & GST',
                    '🌿 Verified Artisan ESG Impact',
                  ].map((pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200"
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* 2-Column AI Studio + Live Guarantee Pipeline */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                    Scenario Preset Deck — Click any card to load
                  </p>
                  <StackedPresetDeck
                    presets={PRESET_BRIEFS}
                    selectedText={rawBrief}
                    onSelect={(txt) => setRawBrief(txt)}
                  />
                </div>

                {/* Conic Border Beam AI Composer */}
                <div className="conic-beam rounded-2xl p-[1.5px] shadow-emeraldGlow">
                  <div className="relative rounded-[14px] bg-[#09110D] p-5 space-y-4 overflow-hidden">
                    {parsing && (
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-emerald-400/20 to-transparent animate-scan-beam" />
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="brief-textarea"
                        className="text-xs font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-2"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Corporate Gifting Brief
                      </label>
                      <span className="font-mono text-[11px] text-zinc-500">
                        Gemini 2.5 Flash JSON + Fallback
                      </span>
                    </div>

                    <textarea
                      id="brief-textarea"
                      rows={4}
                      value={rawBrief}
                      onChange={(e) => setRawBrief(e.target.value)}
                      placeholder="e.g., 500 New Year hampers, max ₹1,450 each including GST and engraving, delivery in 18 days to Maharashtra."
                      className="w-full rounded-xl border border-white/15 bg-black/50 p-3.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400/60 focus:outline-none leading-relaxed"
                    />

                    {parseError && (
                      <p className="text-xs text-rose-400 flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5" /> {parseError}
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
                        className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-4"
                      >
                        Skip AI &amp; Fill Manual Form
                      </button>

                      <MagneticButton
                        type="button"
                        onClick={handleParseBrief}
                        disabled={parsing}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-obsidian-950 font-bold px-5 py-2.5 text-sm shadow-emeraldGlow disabled:opacity-60"
                      >
                        <Sparkles className={`h-4 w-4 ${parsing ? 'animate-spin' : ''}`} />
                        <span>{parsing ? 'Scanning Brief with AI...' : 'Analyze Brief with Gemini AI'}</span>
                        <ArrowRight className="h-4 w-4" />
                      </MagneticButton>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Obsidian Architecture Guarantee */}
              <div className="lg:col-span-5 rounded-2xl border border-emerald-400/20 bg-gradient-to-b from-[#0D1A14] to-[#080E0B] p-6 space-y-5 shadow-obsidian">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-champagne-300">
                    Zero-Hallucination Architecture
                  </span>
                  <h3 className="font-display text-xl font-bold text-white mt-1">
                    AI Reads. Code Calculates.
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Every rupee, HSN tax rate, and artisan cluster working day is verified deterministically in integer paise.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      step: '01',
                      title: 'Gemini Structured Extractor',
                      desc: 'Extracts quantity, budget, state, categories & branding without inventing prices.',
                    },
                    {
                      step: '02',
                      title: 'Integer-Paise GST & Compliance',
                      desc: 'Checks Bundled vs Itemised GST traps, CGST/SGST vs IGST, ₹5k & ₹20k Section 194R limits.',
                    },
                    {
                      step: '03',
                      title: 'Cluster Bottleneck Split Solver',
                      desc: 'Aggregates Tamil Nadu cluster capacities and binary-searches exact on-time batch splits.',
                    },
                    {
                      step: '04',
                      title: 'Admin Gatekeeper & QR Passport',
                      desc: 'Re-validates live stock before minting Unicode ₹ Proforma PDFs with QR impact tracking.',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
                    >
                      <span className="font-mono text-xs font-bold text-emerald-400 mt-0.5">
                        {item.step}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-white">{item.title}</p>
                          <AnimatedCheckmark className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: EDITABLE CONFIRMATION CARD */}
        {activeStep === 2 && (
          <div className="mx-auto max-w-4xl rounded-3xl border border-white/10 bg-[#0B120F]/90 p-6 sm:p-8 shadow-obsidian space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Step 2 · Constraint Confirmation
                </span>
                <h2 className="font-display text-2xl font-bold text-white mt-0.5">
                  Confirm Extracted Requirements
                </h2>
              </div>
              {parserMeta?.source && (
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-mono text-emerald-300">
                  Parsed via: {parserMeta.source}
                </span>
              )}
            </div>

            {missingFields.length > 0 && (
              <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 flex items-start gap-3 animate-pulse">
                <AlertTriangle className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-amber-200">
                    Missing critical details: {missingFields.join(', ')}
                  </p>
                  {clarifyingQuestion && <p className="text-amber-100/90">{clarifyingQuestion}</p>}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Client / Company Name
                </label>
                <input
                  type="text"
                  value={reqs.client_name}
                  onChange={(e) => setReqs({ ...reqs, client_name: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Quantity (Hampers)
                </label>
                <input
                  type="number"
                  min={1}
                  value={reqs.quantity}
                  onChange={(e) => setReqs({ ...reqs, quantity: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-mono text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Max Budget / Hamper (₹)
                </label>
                <input
                  type="number"
                  min={100}
                  value={reqs.max_budget_rupees}
                  onChange={(e) => setReqs({ ...reqs, max_budget_rupees: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-mono text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Deadline (Working Days)
                </label>
                <input
                  type="number"
                  min={1}
                  value={reqs.deadline_days}
                  onChange={(e) => setReqs({ ...reqs, deadline_days: e.target.value })}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-mono text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Destination State
                </label>
                <select
                  value={reqs.destination_state}
                  onChange={(e) => setReqs({ ...reqs, destination_state: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#0B120F] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-400 focus:outline-none"
                >
                  <option value="">Select state...</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <span className="inline-block mt-1.5 font-mono text-[10px] text-emerald-300">
                  Tax Split: {taxPreviewMode}
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Branding Finish
                </label>
                <select
                  value={reqs.branding_method}
                  onChange={(e) => setReqs({ ...reqs, branding_method: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#0B120F] px-3.5 py-2.5 text-sm text-zinc-100 focus:border-emerald-400 focus:outline-none"
                >
                  <option value="engraving">Laser Engraving (+₹40/u + ₹5k setup)</option>
                  <option value="sleeve_print">Sleeve Print (+₹25/u + ₹3k setup)</option>
                  <option value="none">No Branding (₹0)</option>
                </select>
              </div>
            </div>

            {/* Recipient + GST Inclusion Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Recipient Tax Profile
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'employee', label: 'Employees (₹5k alert)' },
                    { id: 'client', label: 'Clients (₹20k 194R TDS)' },
                  ].map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setReqs({ ...reqs, recipient_type: rt.id })}
                      className={`rounded-xl py-2 px-3 text-xs font-semibold border transition-all ${
                        reqs.recipient_type === rt.id
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400'
                      }`}
                    >
                      {rt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-semibold text-white">
                    Budget Includes GST
                  </span>
                  <p className="text-[11px] text-zinc-400">
                    Compare final GST-inclusive hamper price against ₹{reqs.max_budget_rupees || 0}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setReqs({ ...reqs, budget_includes_gst: !reqs.budget_includes_gst })
                  }
                  className={`rounded-full px-4 py-1.5 text-xs font-bold border transition-colors ${
                    reqs.budget_includes_gst
                      ? 'bg-emerald-500 text-obsidian-950 border-emerald-400'
                      : 'bg-white/5 text-zinc-300 border-white/15'
                  }`}
                >
                  {reqs.budget_includes_gst ? 'Includes GST' : 'Pre-Tax Only'}
                </button>
              </div>
            </div>

            {/* Category Pills */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Preferred Categories (Optional — leave clear for all)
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
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
                        selected
                          ? 'border-champagne-400/50 bg-champagne-500/20 text-champagne-200'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {recommendError && (
              <p className="text-xs text-rose-400">{recommendError}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-zinc-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Brief
              </button>

              <MagneticButton
                type="button"
                onClick={() => runRecommend()}
                disabled={recommending}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-obsidian-950 font-bold px-6 py-3 text-sm shadow-emeraldGlow disabled:opacity-60"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>{recommending ? 'Solving Constraints...' : 'Generate Hamper Options'}</span>
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </div>
        )}

        {/* STEP 3: 3 STRATEGIC OPTIONS OR BURN/WIPE SPLIT-DELIVERY */}
        {activeStep === 3 && recommendResult && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Step 3 · Constraint-Verified Strategic Options
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {recommendResult.options?.length > 0
                    ? `3 Verified Configurations for ${reqs.quantity} Hampers`
                    : 'Delivery Bottleneck Detected'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Edit Constraints
              </button>
            </div>

            {splitBanner && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Split className="h-5 w-5 text-emerald-300 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-emerald-200">
                      Smart Split Delivery Active: {splitBanner.total_requested_qty} Total Units
                    </p>
                    <p className="text-zinc-300">
                      Batch 1: <strong>{splitBanner.on_time_qty} hampers</strong> in{' '}
                      {splitBanner.on_time_days} working days (ON TIME) · Batch 2:{' '}
                      <strong>{splitBanner.remaining_qty} hampers</strong> scheduled in{' '}
                      {splitBanner.remaining_days} working days
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-champagne-300 bg-black/40 border border-champagne-400/30 px-3 py-1 rounded-full">
                  Freight recalculated per batch
                </span>
              </div>
            )}

            {/* Failure & Burn/Wipe Split-Delivery Transformer */}
            {(!recommendResult.options || recommendResult.options.length === 0) && (
              <div className="rounded-3xl border border-rose-500/35 bg-gradient-to-br from-[#1B1012] via-[#0F1311] to-[#0A120E] p-6 sm:p-8 space-y-6 shadow-obsidian">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-6 w-6 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-white">
                      Hard Constraint Conflict
                    </h3>
                    <p className="text-sm text-rose-200/90">
                      {recommendResult.failure_summary ||
                        'No 2–4 item combination satisfies every constraint simultaneously.'}
                    </p>
                  </div>
                </div>

                {recommendResult.split_suggestions?.split_recommended && (
                  <div className="rounded-2xl border border-emerald-400/35 bg-black/40 p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          Smart Split-Delivery Solver
                        </span>
                        <h4 className="text-base font-bold text-white">
                          Deliver {recommendResult.split_suggestions.on_time_qty} Hampers On Time ({recommendResult.split_suggestions.on_time_days} Working Days) + {recommendResult.split_suggestions.remaining_qty} in Batch 2
                        </h4>
                      </div>
                      <span className="font-mono text-xs text-champagne-300">
                        Deadline: {reqs.deadline_days} working days
                      </span>
                    </div>

                    {/* Gantt Burn/Wipe Visual Bars */}
                    <div className="space-y-3">
                      <AnimatePresence mode="wait">
                        {!splitAnimActive ? (
                          <motion.div
                            key="single-bar"
                            initial={{ opacity: 0.7 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0, scaleX: 0.92 }}
                            className="space-y-2"
                          >
                            <div className="flex justify-between text-[11px] font-mono text-rose-300">
                              <span>Single Shipment ({reqs.quantity} units)</span>
                              <span>Exceeds {reqs.deadline_days}d deadline</span>
                            </div>
                            <div className="h-5 w-full rounded-full bg-rose-500/20 border border-rose-400/40 overflow-hidden p-0.5">
                              <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-500/80 to-amber-500/80" />
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="split-bars"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-3"
                          >
                            <div className="sm:col-span-8 space-y-1">
                              <div className="flex justify-between text-[11px] font-mono text-emerald-300">
                                <span>
                                  Batch 1: {recommendResult.split_suggestions.on_time_qty} units
                                </span>
                                <span>
                                  {recommendResult.split_suggestions.on_time_days}d ON TIME
                                </span>
                              </div>
                              <div className="h-5 rounded-full bg-emerald-500/20 border border-emerald-400/50 p-0.5">
                                <div className="h-full w-full rounded-full bg-emerald-400" />
                              </div>
                            </div>
                            <div className="sm:col-span-4 space-y-1">
                              <div className="flex justify-between text-[11px] font-mono text-champagne-300">
                                <span>
                                  Batch 2: {recommendResult.split_suggestions.remaining_qty} units
                                </span>
                                <span>
                                  {recommendResult.split_suggestions.remaining_days}d
                                </span>
                              </div>
                              <div className="h-5 rounded-full bg-champagne-500/20 border border-champagne-400/50 p-0.5">
                                <div className="h-full w-full rounded-full bg-champagne-400" />
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                          <span className="text-zinc-400 block">Batch 1 Total (incl. Freight)</span>
                          <span className="font-mono font-bold text-white text-sm">
                            ₹{formatRupees(recommendResult.split_suggestions.batch1_pricing?.grand_total_paise)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                          <span className="text-zinc-400 block">Batch 2 Total (incl. Freight)</span>
                          <span className="font-mono font-bold text-white text-sm">
                            ₹{formatRupees(recommendResult.split_suggestions.batch2_pricing?.grand_total_paise)}
                          </span>
                        </div>
                        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
                          <span className="text-emerald-300 block">Combined Split Total</span>
                          <span className="font-mono font-bold text-emerald-200 text-sm">
                            ₹{formatRupees(recommendResult.split_suggestions.combined_total_paise)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <MagneticButton
                      type="button"
                      onClick={handleAcceptSplitDelivery}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 text-obsidian-950 font-bold px-5 py-3 text-sm shadow-emeraldGlow"
                    >
                      <Split className="h-4 w-4" />
                      <span>
                        Accept Smart Split ({recommendResult.split_suggestions.on_time_qty} on time +{' '}
                        {recommendResult.split_suggestions.remaining_qty} Batch 2)
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </MagneticButton>
                  </div>
                )}
              </div>
            )}

            {/* 3 Strategic Cards */}
            {recommendResult.options?.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {recommendResult.options.map((opt) => {
                  const theme = OPTION_THEMES[opt.option_type] || OPTION_THEMES.lowest_cost;
                  const isExpanded = Boolean(expandedPriceCards[opt.option_type]);
                  const budgetPaise = reqs.max_budget_rupees
                    ? Number(reqs.max_budget_rupees) * 100
                    : opt.pricing.final_unit_paise;
                  const utilPct = Math.min(
                    100,
                    Math.round((opt.pricing.final_unit_paise / Math.max(1, budgetPaise)) * 100)
                  );

                  const cardBody = (
                    <SpotlightCard
                      className={`h-full rounded-2xl border ${theme.accentBorder} bg-[#0B120F]/95 p-5 flex flex-col justify-between gap-4`}
                    >
                      <div className="space-y-4">
                        {/* Ribbon Header */}
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.badgeClass}`}
                          >
                            <Crown className="h-3 w-3" /> {theme.ribbon}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-300">
                            <Clock className="h-3 w-3" /> {opt.delivery.total_working_days}d
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-bold text-white">
                            {theme.title}
                          </h3>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="font-mono text-3xl font-bold text-white">
                              ₹<AnimatedNumber value={opt.pricing.final_unit_paise / 100} format={(v) => v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} />
                            </span>
                            <span className="text-xs text-zinc-400">/ hamper incl. GST</span>
                          </div>
                          <p className="font-mono text-[11px] text-zinc-400 mt-0.5">
                            Pre-tax: ₹{formatRupees(opt.pricing.pre_tax_unit_paise)} ·{' '}
                            {opt.pricing.tax_split?.type} ({opt.pricing.bundled_gst_rate}%)
                          </p>
                        </div>

                        {/* Budget Utilization Gauge */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                            <span>Budget Fit</span>
                            <span>{utilPct}% of cap</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-champagne-400"
                              style={{ width: `${utilPct}%` }}
                            />
                          </div>
                        </div>

                        {/* ESG Impact Pills */}
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                            <span className="text-zinc-400 block text-[10px]">Est. Plastic Avoided</span>
                            <span className="font-mono font-bold text-emerald-300">
                              {opt.impact.estimated_plastic_avoided_kg} kg
                            </span>
                          </div>
                          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                            <span className="text-zinc-400 block text-[10px]">Est. Artisan Hours</span>
                            <span className="font-mono font-bold text-champagne-300">
                              {opt.impact.estimated_artisan_hours} hrs
                            </span>
                          </div>
                        </div>

                        {/* Included Items Mini-List with Active Slab Prices */}
                        <div className="space-y-2">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                            {opt.items.length} Handcrafted Items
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
                                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/40 p-2"
                              >
                                <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                                  <ProductArtwork product={item} compact />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-zinc-100 truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[10px] text-zinc-400 truncate">
                                    {item.artisan_group} · {item.gst_rate}% GST
                                  </p>
                                </div>
                                <div className="text-right shrink-0 font-mono">
                                  <span className="text-xs font-bold text-white block">
                                    ₹{formatINRWhole(activeUnit)}
                                  </span>
                                  {discounted && (
                                    <span className="text-[10px] text-zinc-500 line-through">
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

                        {/* Expandable Breakdown Drawer */}
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPriceCards((prev) => ({
                              ...prev,
                              [opt.option_type]: !isExpanded,
                            }))
                          }
                          className="w-full flex items-center justify-between text-[11px] text-zinc-400 hover:text-zinc-200 pt-1"
                        >
                          <span>Inspect Full Paise Math</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {isExpanded && (
                          <div className="rounded-xl bg-black/50 border border-white/10 p-3 space-y-1 text-[11px] font-mono text-zinc-300">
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
                              <span>Amortized Setup + Freight</span>
                              <span>₹{formatRupees(opt.pricing.allocated_fixed_per_unit_paise)}</span>
                            </div>
                            <div className="flex justify-between text-emerald-300 border-t border-white/10 pt-1">
                              <span>Grand Order Total ({reqs.quantity}u)</span>
                              <span>₹{formatRupees(opt.pricing.grand_total_paise)}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <MagneticButton
                        type="button"
                        onClick={() => handleSelectOption(opt)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-obsidian-950 font-bold py-2.5 text-xs shadow-emeraldGlow"
                      >
                        <span>Customize &amp; Build Quote</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </MagneticButton>
                    </SpotlightCard>
                  );

                  return theme.glowRing ? (
                    <div key={opt.option_type} className="conic-beam rounded-2xl p-[1.5px]">
                      {cardBody}
                    </div>
                  ) : (
                    <div key={opt.option_type}>{cardBody}</div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: AMAZON BUY-BOX SPLIT CONFIGURATOR + LIVE CANVAS MOCKUP */}
        {activeStep === 4 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Step 4 · Custom Hamper Builder &amp; Co-Branding Studio
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Fine-Tune Items, Tax &amp; Logo Proof
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep(recommendResult ? 3 : 2)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Options
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN (7 Cols): Tray + Swap + Tax Alerts + Multi-Tier */}
              <div className="lg:col-span-7 space-y-5">
                {/* 8-Slot Glowing Hamper Tray */}
                <TraySlotMeter
                  items={builderItems}
                  maxSlots={settings?.box_max_size_units || 8}
                  maxItems={settings?.box_max_items || 4}
                />

                {/* Conic-Beam Natural Language Swap Bar */}
                <div className="conic-beam rounded-2xl p-[1.5px]">
                  <form
                    onSubmit={handleNaturalLanguageEdit}
                    className="rounded-[14px] bg-[#09110D] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                  >
                    <div className="flex-1 flex items-center gap-2.5">
                      <Wand2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <input
                        type="text"
                        value={nlInstruction}
                        onChange={(e) => setNlInstruction(e.target.value)}
                        placeholder='AI Swap e.g. "swap the journal for something under ₹300"'
                        className="w-full bg-transparent text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                      />
                    </div>
                    <MagneticButton
                      type="submit"
                      disabled={nlRunning}
                      className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold px-4 py-2 text-xs shrink-0"
                    >
                      {nlRunning ? 'Swapping...' : 'Apply AI Swap'}
                    </MagneticButton>
                  </form>
                </div>

                {nlFeedback && (
                  <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0" /> {nlFeedback}
                  </p>
                )}
                {nlError && (
                  <p className="text-xs text-rose-400 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {nlError}
                  </p>
                )}

                {/* Hamper Line Items */}
                <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">
                      Hamper Contents ({builderItems.length}/{settings?.box_max_items || 4} SKUs)
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-zinc-400">Qty:</span>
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
                        className="w-24 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1 text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <AnimatePresence>
                      {builderItems.map((item) => {
                        const activeSlabPrice =
                          slabUnitPriceByProduct.get(String(item._id)) ?? item.price_paise;
                        const hasDiscount = activeSlabPrice < item.price_paise;
                        return (
                          <motion.div
                            key={item._id}
                            layout
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -16 }}
                            className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 p-3"
                          >
                            <div className="h-12 w-12 rounded-xl overflow-hidden shrink-0 border border-white/10">
                              <ProductArtwork product={item} compact />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {item.artisan_group} · {item.gst_rate}% GST · {item.size_units} slot(s) · Stock {item.stock}
                              </p>
                            </div>
                            <div className="text-right font-mono shrink-0">
                              <span className="text-sm font-bold text-emerald-300 block">
                                ₹{formatINRWhole(activeSlabPrice)}
                              </span>
                              {hasDiscount && (
                                <span className="text-[10px] text-zinc-500 line-through">
                                  ₹{formatINRWhole(item.price_paise)}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveBuilderItem(item._id)}
                              className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Remove item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  {/* Add Product Selector */}
                  {builderItems.length < (settings?.box_max_items || 4) && (
                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <select
                        value={addProductId}
                        onChange={(e) => setAddProductId(e.target.value)}
                        className="flex-1 rounded-xl border border-white/15 bg-[#0B120F] px-3 py-2 text-xs text-zinc-100 focus:outline-none"
                      >
                        <option value="">+ Add handcrafted product to hamper...</option>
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
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/30 px-3.5 py-2 text-xs font-semibold text-emerald-200 disabled:opacity-40"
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
                      <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                            <TrendingDown className="h-4 w-4" /> Tax-Smart Mixed-GST Alert
                          </span>
                          <span className="font-mono text-xs font-bold text-emerald-300">
                            Save ₹{formatRupees(builderCheck.pricing.total_tax_savings_paise)} total
                          </span>
                        </div>
                        <p className="text-xs text-amber-100/85 leading-relaxed">
                          Mixing 5% and {builderCheck.pricing.bundled_gst_rate}% GST items taxes the entire hamper at {builderCheck.pricing.bundled_gst_rate}% in Bundled mode. Itemised HSN billing reduces GST by ₹{formatRupees(builderCheck.pricing.tax_savings_paise)}/hamper (subject to CA verification).
                        </p>
                      </div>
                    )}

                    {(builderCheck.pricing.compliance?.employee_perquisite_alert ||
                      builderCheck.pricing.compliance?.client_tds_194r_alert) && (
                      <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 flex items-start gap-2.5 text-xs text-rose-200">
                        <ShieldAlert className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                        <div>
                          {builderCheck.pricing.compliance.employee_perquisite_alert && (
                            <p>
                              <strong>Employee Perquisite Alert:</strong> Unit value exceeds ₹5,000 threshold (Income Tax Rule 3(7)(iv)).
                            </p>
                          )}
                          {builderCheck.pricing.compliance.client_tds_194r_alert && (
                            <p>
                              <strong>Client Section 194R TDS Alert:</strong> Benefit exceeds ₹20,000 annual client threshold.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-Recipient Tier Option */}
                <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Users className="h-4 w-4 text-champagne-300" />
                      <div>
                        <h4 className="text-xs font-bold text-white">
                          Multi-Recipient Tier Order (Optional)
                        </h4>
                        <p className="text-[11px] text-zinc-400">
                          Combine Staff hampers + Leadership/Client hampers in one quote
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleMultiTier(!multiTierEnabled)}
                      className={`rounded-full px-3.5 py-1 text-xs font-semibold border transition-colors ${
                        multiTierEnabled
                          ? 'border-champagne-400/50 bg-champagne-500/20 text-champagne-200'
                          : 'border-white/15 bg-white/5 text-zinc-400'
                      }`}
                    >
                      {multiTierEnabled ? 'Enabled' : 'Enable Tier 2'}
                    </button>
                  </div>

                  {multiTierEnabled && (
                    <div className="space-y-3 border-t border-white/10 pt-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={secondaryTier.tier_label}
                          onChange={(e) =>
                            handleSecondaryTierChange({ tier_label: e.target.value })
                          }
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                          placeholder="Tier 2 Label"
                        />
                        <input
                          type="number"
                          min={1}
                          value={secondaryTier.quantity}
                          onChange={(e) =>
                            handleSecondaryTierChange({ quantity: e.target.value })
                          }
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs font-mono text-white"
                          placeholder="Qty"
                        />
                        <select
                          value={secondaryTier.recipient_type}
                          onChange={(e) =>
                            handleSecondaryTierChange({ recipient_type: e.target.value })
                          }
                          className="rounded-xl border border-white/15 bg-[#0B120F] px-3 py-2 text-xs text-white"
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
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium border ${
                                picked
                                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                  : 'border-white/10 bg-white/[0.03] text-zinc-400'
                              }`}
                            >
                              {picked && <Check className="h-2.5 w-2.5" />}
                              {p.name.split(' ').slice(0, 2).join(' ')}
                            </button>
                          );
                        })}
                      </div>

                      {checkingMultiTier && (
                        <p className="text-[11px] text-zinc-400">Recalculating multi-tier...</p>
                      )}
                      {multiTierCheck && (
                        <div className="rounded-xl bg-black/40 border border-champagne-400/25 p-3 text-xs flex flex-wrap justify-between gap-2">
                          <span className="text-zinc-300">
                            Combined Qty: <strong>{multiTierCheck.total_quantity}</strong> ·{' '}
                            {multiTierCheck.delivery?.total_working_days} working days
                          </span>
                          <span className="font-mono font-bold text-champagne-300">
                            ₹{formatRupees(multiTierCheck.combined_grand_total_paise)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT STICKY COLUMN (5 Cols): AMAZON OBSIDIAN BUY-BOX + STUDIO CANVAS */}
              <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-32">
                {/* Live Buy-Box Receipt */}
                <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-b from-[#0E1813] to-[#080E0B] p-5 shadow-obsidian space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                        Live Quote Telemetry
                      </span>
                      <h3 className="text-base font-bold text-white">
                        {checkingBuilder ? 'Recalculating...' : 'Order Summary'}
                      </h3>
                    </div>
                    {builderCheck && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          builderCheck.valid
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                        }`}
                      >
                        {builderCheck.valid ? 'Constraints Pass' : 'Check Limits'}
                      </span>
                    )}
                  </div>

                  {builderCheck?.pricing && (
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-400">
                        <span>Pre-Tax / Hamper</span>
                        <span className="font-mono text-zinc-200">
                          ₹{formatRupees(builderCheck.pricing.pre_tax_unit_paise)}
                        </span>
                      </div>
                      <div className="flex justify-between text-zinc-400">
                        <span>
                          {builderCheck.pricing.tax_split?.type} ({builderCheck.pricing.bundled_gst_rate}%)
                        </span>
                        <span className="font-mono text-zinc-200">
                          ₹{formatRupees(builderCheck.pricing.bundled_gst_paise)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm font-bold text-white border-t border-white/10 pt-2">
                        <span>Final Unit Price</span>
                        <span className="font-mono text-emerald-300">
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
                      <div className="flex justify-between items-baseline rounded-xl bg-black/45 border border-white/10 px-3.5 py-2.5">
                        <span className="text-zinc-300 font-semibold">
                          Grand Total ({multiTierEnabled && multiTierCheck ? multiTierCheck.total_quantity : reqs.quantity}u)
                        </span>
                        <span className="font-mono text-lg font-bold text-champagne-300">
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
                    <div className="flex items-center justify-between text-[11px] text-zinc-300 bg-white/[0.03] rounded-xl px-3 py-2 border border-white/10">
                      <span className="inline-flex items-center gap-1">
                        <Leaf className="h-3.5 w-3.5 text-emerald-400" />
                        Est. {builderCheck.impact.estimated_plastic_avoided_kg} kg plastic avoided
                      </span>
                      <span className="font-mono text-champagne-300">
                        {builderCheck.impact.estimated_artisan_hours} artisan hrs
                      </span>
                    </div>
                  )}

                  {/* Client Name + Save Draft CTA */}
                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <input
                      type="text"
                      value={reqs.client_name}
                      onChange={(e) => setReqs({ ...reqs, client_name: e.target.value })}
                      placeholder="Corporate Client Name"
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                    />
                    <MagneticButton
                      type="button"
                      onClick={handleSaveDraftQuote}
                      disabled={savingQuote || builderProductIds.length === 0}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-champagne-400 to-amber-300 hover:from-champagne-300 hover:to-amber-200 text-obsidian-950 font-bold py-3 text-sm shadow-goldGlow disabled:opacity-60"
                    >
                      <Save className="h-4 w-4" />
                      <span>
                        {savingQuote
                          ? 'Saving Draft Quote...'
                          : 'Save Draft Quote for Kottravai Admin Review'}
                      </span>
                    </MagneticButton>
                  </div>

                  {savedQuote && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                          <AnimatedCheckmark className="h-4 w-4 text-emerald-300" /> Draft Saved:{' '}
                          <span className="font-mono">{savedQuote.quote_number}</span>
                        </span>
                        <span className="text-[10px] font-mono uppercase bg-black/40 px-2 py-0.5 rounded text-emerald-300">
                          {savedQuote.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenAdmin}
                        className="w-full rounded-lg border border-emerald-400/40 bg-black/40 hover:bg-emerald-500/20 py-1.5 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-1"
                      >
                        <Layers className="h-3.5 w-3.5" /> Open Admin Portal to Release &amp; Mint PDF
                      </button>
                    </motion.div>
                  )}
                </div>

                {/* Live Studio Canvas Mockup */}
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
      </StepSlideTransition>
    </div>
  );
}
