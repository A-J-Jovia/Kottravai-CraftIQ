import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  Coffee,
  Copy,
  Cpu,
  FileCheck2,
  Layers,
  Leaf,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  Sparkles,
  Split,
  Trash2,
  Utensils,
  Wand2,
  Zap,
} from 'lucide-react';
import LogoMockupCanvas from './LogoMockupCanvas';
import ProductArtwork from './ProductArtwork';
import { formatINR, formatRupeesExact } from './CatalogExplorer';
import {
  AnimatedNumber,
  MagneticButton,
  StaggerGrid,
  StepSlideTransition,
  TiltCard,
  TimelineSegmentBar,
  TraySlotMeter,
} from './MotionPrimitives';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';

const PRESET_BRIEFS = [
  {
    badge: 'Split Delivery Demo',
    title: '500 New Year Executive Hampers',
    units: '500 units · 18d',
    budget: 'Max ₹1,450 incl. GST',
    text: '500 New Year hampers, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 18 days to Maharashtra.',
  },
  {
    badge: 'On-Time Eco Mix',
    title: '300 Diwali Employee Gift Kits',
    units: '300 units · 25d',
    budget: 'Max ₹1,450 incl. GST',
    text: '300 Diwali hampers for employees, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 25 days to Karnataka.',
  },
  {
    badge: 'Tax-Smart GST Trap',
    title: '200 Client Appreciation Hampers',
    units: '200 units · 20d',
    budget: 'Under ₹1,600 · TN',
    text: '200 client appreciation hampers under ₹1,600 with sleeve print to Tamil Nadu in 20 days.',
  },
];

const CATEGORY_PILLS = [
  { id: 'Drinkware', label: 'Drinkware', icon: Coffee },
  { id: 'Desk', label: 'Desk', icon: Briefcase },
  { id: 'Food', label: 'Food', icon: Utensils },
  { id: 'Textile', label: 'Textile', icon: Shirt },
  { id: 'Decor', label: 'Decor', icon: Sparkles },
];
const INDIAN_STATES = [
  'Tamil Nadu',
  'Karnataka',
  'Maharashtra',
  'Telangana',
  'Kerala',
  'Delhi',
  'Gujarat',
  'Uttar Pradesh',
  'Haryana',
  'West Bengal',
  'Rajasthan',
  'Andhra Pradesh',
  'Madhya Pradesh',
  'Punjab',
  'Odisha',
];

const OPTION_THEMES = {
  lowest_cost: {
    ribbon: 'Best Budget Fit',
    border: 'border-emerald-500/40',
    ribbonBg: 'bg-emerald-700 text-white',
    badge: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  },
  max_impact: {
    ribbon: 'Highest Social Impact',
    border: 'border-forest-700/45',
    ribbonBg: 'bg-forest-800 text-cream-50',
    badge: 'bg-forest-50 text-forest-800 ring-forest-600/25',
  },
  premium: {
    ribbon: 'Leadership Choice',
    border: 'border-terracotta-500/45',
    ribbonBg: 'bg-terracotta-600 text-white',
    badge: 'bg-amber-50 text-amber-900 ring-amber-600/25',
  },
};

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Gemini JSON Parser',
    desc: 'Extracts quantity, budget, state & deadline. Never guesses prices.',
  },
  {
    step: '02',
    title: 'Paise Constraint Solver',
    desc: 'Checks 32k+ combinations using exact integer paise, slabs & HSN GST.',
  },
  {
    step: '03',
    title: 'Split-Delivery Engine',
    desc: 'Binary-searches artisan group capacity for on-time Batch 1 + Batch 2.',
  },
  {
    step: '04',
    title: 'Admin Gatekeeper & PDF',
    desc: 'Re-validates live stock & releases formal ₹ PDF with QR Passport.',
  },
];

const formatRupeesCompact = formatRupeesExact;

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
  const [expandedBreakdownType, setExpandedBreakdownType] = useState(null);

  useEffect(() => {
    if (externalStep && [1, 2, 3, 4].includes(externalStep)) {
      setActiveStep(externalStep);
      if (onExternalStepHandled) onExternalStepHandled();
    }
  }, [externalStep, onExternalStepHandled]);

  // Step 1 state
  const [rawBrief, setRawBrief] = useState(PRESET_BRIEFS[0].text);
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [parserMeta, setParserMeta] = useState({
    source: null,
    missingFields: [],
    clarifyingQuestion: null,
  });

  // Step 2 confirmed requirements
  const [reqs, setReqs] = useState({
    client_name: '',
    occasion: 'Corporate Gifting',
    quantity: 500,
    max_budget_rupees: 1450,
    budget_includes_gst: true,
    deadline_days: 18,
    categories: [],
    branding_method: 'engraving',
    destination_state: 'Maharashtra',
    recipient_type: 'employee',
  });

  // Step 3 options / split state
  const [recommending, setRecommending] = useState(false);
  const [recommendError, setRecommendError] = useState('');
  const [recommendResult, setRecommendResult] = useState(null);
  const [splitBanner, setSplitBanner] = useState(null);
  const [splitAnimating, setSplitAnimating] = useState(false);

  // Step 4 customizer & draft quote state
  const [selectedOptionType, setSelectedOptionType] = useState('custom');
  const [builderProductIds, setBuilderProductIds] = useState([]);
  const [builderCheck, setBuilderCheck] = useState(null);
  const [checkingBuilder, setCheckingBuilder] = useState(false);
  const [nlInstruction, setNlInstruction] = useState('');
  const [nlApplying, setNlApplying] = useState(false);
  const [nlFeedback, setNlFeedback] = useState('');
  const [nlError, setNlError] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoKey, setLogoKey] = useState('');
  const [clientNameInput, setClientNameInput] = useState('TechCorp India Pvt Ltd');
  const [savingQuote, setSavingQuote] = useState(false);
  const [savedQuote, setSavedQuote] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [addProductId, setAddProductId] = useState('');

  // Multi-Tier Corporate Order state
  const [multiTierEnabled, setMultiTierEnabled] = useState(false);
  const [secondaryTier, setSecondaryTier] = useState({
    tier_label: 'Tier 2: Leadership / Client Gift Box',
    recipient_type: 'client',
    quantity: 50,
    product_ids: [],
  });
  const [multiTierCheck, setMultiTierCheck] = useState(null);
  const [checkingMultiTier, setCheckingMultiTier] = useState(false);
  const [multiTierAddProductId, setMultiTierAddProductId] = useState('');

  async function handleParseBrief() {
    if (!rawBrief.trim()) {
      setParseError('Please paste or select a gifting brief first.');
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

      setReqs({
        client_name: data.client_name || '',
        occasion: data.occasion || '',
        quantity: data.quantity ?? '',
        max_budget_rupees: data.max_budget_rupees ?? '',
        budget_includes_gst: Boolean(data.budget_includes_gst),
        deadline_days: data.deadline_days ?? '',
        categories: Array.isArray(data.categories) ? data.categories : [],
        branding_method: data.branding_method || 'none',
        destination_state: data.destination_state || '',
        recipient_type: data.recipient_type || 'employee',
      });
      if (data.client_name) {
        setClientNameInput(data.client_name);
      }
      setParserMeta({
        source: data.parser_source,
        missingFields: data.missing_fields || [],
        clarifyingQuestion: data.clarifying_question || null,
      });
      setActiveStep(2);
      if (onStageChange) onStageChange('brief');
      addToast({
        title: `Brief Extracted (${data.parser_source === 'gemini' ? 'Gemini 2.5 Flash' : 'Offline Fallback'})`,
        message: `${data.quantity || '?'} hampers · ${data.destination_state || 'State needed'}`,
        variant: 'info',
      });
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse brief');
    } finally {
      setParsing(false);
    }
  }

  function handleOpenManualForm() {
    setParserMeta({ source: 'manual', missingFields: [], clarifyingQuestion: null });
    setActiveStep(2);
    if (onStageChange) onStageChange('brief');
  }

  function toggleCategory(cat) {
    setReqs((prev) => {
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        categories: exists ? prev.categories.filter((c) => c !== cat) : [...prev.categories, cat],
      };
    });
  }

  async function runRecommend(overrideQty = null) {
    const qtyNum = Number(overrideQty ?? reqs.quantity);
    const budgetNum = reqs.max_budget_rupees
      ? Math.round(Number(reqs.max_budget_rupees) * 100)
      : null;
    const deadlineNum = reqs.deadline_days ? Number(reqs.deadline_days) : null;

    if (!Number.isInteger(qtyNum) || qtyNum < 1) {
      setRecommendError('Please enter a valid positive integer quantity.');
      return;
    }
    if (!reqs.destination_state) {
      setRecommendError('Please choose a destination state for GST calculation.');
      return;
    }

    setRecommending(true);
    setRecommendError('');
    try {
      const res = await fetch(apiUrl('/api/hampers/recommend'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantity: qtyNum,
          max_budget_paise: budgetNum,
          budget_includes_gst: reqs.budget_includes_gst,
          deadline_days: deadlineNum,
          categories: reqs.categories,
          branding_method: reqs.branding_method,
          destination_state: reqs.destination_state,
          recipient_type: reqs.recipient_type,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recommendation failed');
      setRecommendResult(data);
      setActiveStep(3);
      if (onStageChange) onStageChange('options');
    } catch (err) {
      setRecommendError(err instanceof Error ? err.message : 'Failed to generate options');
    } finally {
      setRecommending(false);
    }
  }

  async function handleAcceptSplitDelivery() {
    const split = recommendResult?.split_suggestions;
    if (!split?.on_time_qty) return;
    setSplitAnimating(true);
    setSplitBanner({
      original_qty: Number(reqs.quantity),
      on_time_qty: split.on_time_qty,
      on_time_days: split.on_time_days,
      remaining_qty: split.remaining_qty,
      remaining_days: split.remaining_days,
      batch1_total_paise: split.batch1_pricing?.grand_total_paise,
      batch2_total_paise: split.batch2_pricing?.grand_total_paise,
      combined_total_paise: split.combined_total_paise,
      proposal_text: split.proposal_text,
    });
    setTimeout(async () => {
      setReqs((prev) => ({ ...prev, quantity: split.on_time_qty }));
      await runRecommend(split.on_time_qty);
      setSplitAnimating(false);
    }, 550);
  }

  async function runBuilderCheck(productIds, overrideQty = null, overrideBranding = null) {
    if (!productIds || productIds.length === 0) return;
    const qtyNum = Number(overrideQty ?? reqs.quantity);
    const branding = overrideBranding ?? reqs.branding_method;
    const budgetNum = reqs.max_budget_rupees
      ? Math.round(Number(reqs.max_budget_rupees) * 100)
      : null;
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
    if (onStageChange) onStageChange('customizer');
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
    if (builderProductIds.length <= 1) return;
    const nextIds = builderProductIds.filter((id) => id !== removeId);
    setBuilderProductIds(nextIds);
    setSavedQuote(null);
    await runBuilderCheck(nextIds);
  }

  async function handleQuantityChangeInBuilder(newQty) {
    const q = Math.max(1, Math.round(Number(newQty) || 1));
    setReqs((prev) => ({ ...prev, quantity: q }));
    setSavedQuote(null);
    await runBuilderCheck(builderProductIds, q);
  }

  async function handleNaturalLanguageEdit(e) {
    e.preventDefault();
    if (!nlInstruction.trim() || builderProductIds.length === 0) return;

    setNlApplying(true);
    setNlError('');
    setNlFeedback('');
    setSavedQuote(null);
    try {
      const res = await fetch(apiUrl('/api/hampers/nl-edit'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: nlInstruction,
          product_ids: builderProductIds,
          quantity: Number(reqs.quantity),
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
      if (!res.ok) throw new Error(data.error || 'Could not apply natural-language edit');

      setBuilderProductIds(data.updated_product_ids);
      setBuilderCheck(data);
      setNlFeedback(data.swap_summary);
      setNlInstruction('');
      if (multiTierEnabled && secondaryTier.product_ids.length > 0) {
        await runMultiTierCheck(data.updated_product_ids, reqs.quantity, secondaryTier);
      }
    } catch (err) {
      setNlError(err instanceof Error ? err.message : 'NL edit failed');
    } finally {
      setNlApplying(false);
    }
  }

  async function handleSaveDraftQuote() {
    if (builderProductIds.length === 0) return;
    setSavingQuote(true);
    setSaveError('');
    try {
      const res = await fetch(apiUrl('/api/quotes'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: clientNameInput || 'Corporate Client',
          recipient_type: reqs.recipient_type,
          raw_brief: rawBrief,
          confirmed_requirements: reqs,
          selected_option_type: selectedOptionType,
          product_ids: builderProductIds,
          quantity: Number(reqs.quantity),
          tiers:
            multiTierEnabled && secondaryTier.product_ids.length > 0
              ? [
                  {
                    tier_label: 'Tier 1: Staff / Primary Hampers',
                    recipient_type: reqs.recipient_type,
                    quantity: Number(reqs.quantity),
                    product_ids: builderProductIds,
                  },
                  {
                    tier_label: secondaryTier.tier_label || 'Tier 2: Leadership / Client Gift Box',
                    recipient_type: secondaryTier.recipient_type,
                    quantity: Math.max(1, Math.round(Number(secondaryTier.quantity) || 1)),
                    product_ids: secondaryTier.product_ids,
                  },
                ]
              : undefined,
          branding_method: reqs.branding_method,
          destination_state: reqs.destination_state,
          deadline_days: reqs.deadline_days ? Number(reqs.deadline_days) : null,
          logo_url: logoUrl,
          logo_key: logoKey,
          split_delivery: splitBanner
            ? { total_requested_qty: splitBanner.original_qty }
            : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save draft quote');
      setSavedQuote(data.quote);
      if (onQuoteCreated) onQuoteCreated(data.quote);
      addToast({
        title: `Draft Quote ${data.quote.quote_number} Saved`,
        message: 'Ready for Kottravai Admin Gatekeeper re-check & PDF release.',
        variant: 'success',
      });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save draft quote');
    } finally {
      setSavingQuote(false);
    }
  }

  const availableProductsToAdd = useMemo(() => {
    const chosen = new Set(builderProductIds);
    return products.filter((p) => !chosen.has(p._id));
  }, [products, builderProductIds]);

  const stepItems = [
    { num: 1, title: 'Brief Intake' },
    { num: 2, title: 'Confirm Details' },
    { num: 3, title: '3 Strategic Options' },
    { num: 4, title: 'Customize & Mockup' },
  ];

  const progressPercent = ((activeStep - 1) / (stepItems.length - 1)) * 100;

  return (
    <div className="space-y-6">
      {/* Animated 4-Step Progress Bar */}
      <nav
        aria-label="Buyer Workflow Steps"
        className="rounded-2xl border border-stone-200/80 bg-white/85 p-3 shadow-sm backdrop-blur"
      >
        <div className="relative">
          <div className="mb-2 hidden h-1 w-full overflow-hidden rounded-full bg-cream-200 sm:block">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-forest-700 to-terracotta-500"
              initial={false}
              animate={{ width: `${Math.max(8, progressPercent)}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            />
          </div>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stepItems.map((s) => {
              const isCurrent = activeStep === s.num;
              const isDone = activeStep > s.num;
              const canJump =
                s.num === 1 ||
                (s.num === 2 && activeStep >= 2) ||
                (s.num === 3 && recommendResult) ||
                (s.num === 4 && builderProductIds.length > 0);
              return (
                <li key={s.num}>
                  <button
                    type="button"
                    disabled={!canJump}
                    onClick={() => canJump && setActiveStep(s.num)}
                    className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      isCurrent
                        ? 'text-cream-50'
                        : isDone
                        ? 'bg-forest-50 text-forest-800 hover:bg-forest-100'
                        : 'bg-cream-100/70 text-bark-700/70'
                    }`}
                  >
                    {isCurrent && (
                      <motion.span
                        layoutId="activeStepPill"
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-forest-800 shadow-sm"
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                        isCurrent
                          ? 'bg-terracotta-500 text-white'
                          : isDone
                          ? 'bg-forest-700 text-white'
                          : 'bg-cream-200 text-bark-800'
                      }`}
                    >
                      {s.num}
                    </span>
                    <span className="relative z-10">{s.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      <StepSlideTransition stepKey={`step-${activeStep}`}>
        {/* STEP 1: EXECUTIVE HERO & AI COMMAND STUDIO */}
        {activeStep === 1 && (
          <div className="space-y-5">
            {/* Top Editorial Hero Banner */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="relative overflow-hidden rounded-3xl border border-stone-200/90 bg-gradient-to-br from-white via-cream-50 to-terracotta-50/55 p-6 shadow-heirloom sm:p-7"
            >
              <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold-400/10 blur-2xl" />
              <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest-800 ring-1 ring-forest-600/20">
                    <Sparkles className="h-3.5 w-3.5 text-terracotta-600" />
                    Heirloom Craft × Deterministic B2B Telemetry
                  </span>
                  <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-bark-900 sm:text-4xl">
                    Sustainable Corporate Gifting, Guaranteed to the Exact Paisa.
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-bark-700">
                    Describe your occasion in plain English. Gemini extracts requirements while deterministic code locks HSN GST, box capacity, and Tamil Nadu artisan lead times in under 2 minutes.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:w-64 lg:grid-cols-1">
                  <span className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/20 bg-white/85 px-3.5 py-2 text-xs font-bold text-emerald-950 shadow-sm backdrop-blur">
                    <Zap className="h-3.5 w-3.5 shrink-0 text-terracotta-600" />
                    Quote Turnaround: &lt; 2 Mins
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-forest-600/20 bg-white/85 px-3.5 py-2 text-xs font-bold text-forest-900 shadow-sm backdrop-blur">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-forest-700" />
                    Integer-Paise &amp; GST Math
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-xl border border-amber-600/20 bg-white/85 px-3.5 py-2 text-xs font-bold text-amber-950 shadow-sm backdrop-blur">
                    <Leaf className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    17 Tamil Nadu Clusters
                  </span>
                </div>
              </div>
            </motion.div>

            {/* 2-Column Command Studio */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left 7 Cols: Brief Composer + 3D-Layered Preset Deck */}
              <div className="rounded-3xl border border-stone-200/90 bg-white p-6 shadow-heirloom lg:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-terracotta-600">
                    Step 1 · Plain-English Brief Intake
                  </span>
                  <span className="rounded-full bg-cream-100 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-bark-700">
                    {rawBrief.length} chars
                  </span>
                </div>

                {/* 3D-Layered Clickable Preset Deck */}
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {PRESET_BRIEFS.map((preset) => {
                    const selected = rawBrief === preset.text;
                    return (
                      <div key={preset.label || preset.title} className="relative pt-1.5">
                        <div
                          className={`absolute inset-x-2 top-0 h-4 rounded-xl border ${
                            selected
                              ? 'border-terracotta-400/50 bg-terracotta-100/70'
                              : 'border-stone-200 bg-cream-200/60'
                          }`}
                        />
                        <motion.button
                          type="button"
                          whileHover={{ y: -4 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setRawBrief(preset.text)}
                          className={`relative w-full rounded-xl border p-3.5 text-left transition ${
                            selected
                              ? 'border-terracotta-500 bg-gradient-to-br from-white to-terracotta-50 shadow-md ring-2 ring-terracotta-500/20'
                              : 'border-stone-200 bg-white hover:border-stone-300 hover:shadow-sm'
                          }`}
                        >
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              selected
                                ? 'bg-terracotta-600 text-white'
                                : 'bg-cream-100 text-terracotta-700 ring-1 ring-terracotta-500/20'
                            }`}
                          >
                            {preset.badge}
                          </span>
                          <div className="mt-2 text-xs font-extrabold text-bark-900">
                            {preset.title}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-bark-700">
                            <span>{preset.units}</span>
                            <span className="font-bold text-forest-800">{preset.budget}</span>
                          </div>
                        </motion.button>
                      </div>
                    );
                  })}
                </div>

                {/* Textarea with AI Laser Scan Beam */}
                <div className="relative mt-4 overflow-hidden rounded-2xl border border-stone-200 bg-cream-50/60 focus-within:border-forest-600 focus-within:ring-2 focus-within:ring-forest-600/20">
                  {parsing && (
                    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden bg-emerald-950/5">
                      <div className="animate-scan-beam h-full w-1/3 bg-gradient-to-r from-transparent via-emerald-400/35 to-transparent" />
                    </div>
                  )}
                  <textarea
                    rows={4}
                    value={rawBrief}
                    onChange={(e) => setRawBrief(e.target.value)}
                    placeholder='e.g. "500 New Year hampers, max ₹1,450 each including GST and engraving, delivered in 18 days to Maharashtra."'
                    className="relative z-0 w-full bg-transparent p-4 text-sm text-bark-900 placeholder:text-bark-700/50 focus:outline-none"
                  />
                </div>

                {parseError && (
                  <p className="mt-2 text-xs font-semibold text-terracotta-600">{parseError}</p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <MagneticButton
                    type="button"
                    onClick={handleParseBrief}
                    disabled={parsing}
                    className="inline-flex items-center gap-2 rounded-xl bg-forest-800 px-5 py-3 text-sm font-bold text-cream-50 shadow-sm hover:bg-forest-900 disabled:opacity-60"
                  >
                    {parsing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="h-4 w-4 text-gold-400" />
                    )}
                    {parsing ? 'Scanning Brief with Gemini AI...' : 'Analyze Brief with Gemini AI →'}
                  </MagneticButton>

                  <button
                    type="button"
                    onClick={handleOpenManualForm}
                    className="text-xs font-semibold text-terracotta-700 underline underline-offset-4 hover:text-terracotta-600"
                  >
                    Fill Manual Form
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Animated SVG Pipeline Visualizer */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-emerald-950 p-6 text-emerald-50 shadow-telemetry lg:col-span-5">
                <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-terracotta-500/15 blur-2xl" />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                      <Cpu className="h-4 w-4" />
                      Live Architecture Pipeline
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-900 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          parsing ? 'animate-ping bg-gold-400' : 'animate-pulse bg-emerald-400'
                        }`}
                      />
                      {parsing ? 'EXTRACTING' : 'READY'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-white">
                    AI reads the brief. Deterministic code guarantees every rupee.
                  </h3>

                  <div className="relative mt-4 space-y-2.5 pl-4">
                    <svg
                      className="pointer-events-none absolute bottom-4 left-1.5 top-4 w-2"
                      viewBox="0 0 8 180"
                      preserveAspectRatio="none"
                    >
                      <line
                        x1="4"
                        y1="0"
                        x2="4"
                        y2="180"
                        stroke={parsing ? '#E2B45A' : '#34D399'}
                        strokeWidth="2"
                        strokeDasharray="4 4"
                        strokeOpacity="0.45"
                      />
                    </svg>
                    {PIPELINE_STAGES.map((stage, idx) => (
                      <motion.div
                        key={stage.step}
                        animate={
                          parsing && idx === 0
                            ? { scale: [1, 1.02, 1], borderColor: 'rgba(226,180,90,0.75)' }
                            : undefined
                        }
                        transition={{ repeat: parsing ? Infinity : 0, duration: 1.1 }}
                        className="relative flex items-start gap-3 rounded-xl border border-emerald-800/75 bg-emerald-900/50 p-3 backdrop-blur-sm"
                      >
                        <span className="rounded-md bg-emerald-800 px-2 py-0.5 font-mono text-[11px] font-bold text-gold-100">
                          {stage.step}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-white">{stage.title}</div>
                          <div className="text-[11px] leading-snug text-emerald-200/85">
                            {stage.desc}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="relative mt-4 rounded-xl border border-emerald-800 bg-emerald-900/65 px-3.5 py-2.5 text-[11px] text-emerald-200">
                  <strong className="text-white">Zero Hallucination Contract:</strong> LLMs never compute prices, GST slabs, stock, or working-day timelines.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: EDITABLE CONFIRMATION CARD */}
        {activeStep === 2 && (
          <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-terracotta-600">
                  Step 2 · Verify &amp; Confirm Constraints
                </span>
                <h2 className="mt-0.5 text-2xl font-extrabold text-bark-900">
                  Confirm your gifting requirements
                </h2>
              </div>
              {parserMeta.source && (
                <span className="rounded-full bg-cream-100 px-3 py-1 font-mono text-[11px] font-semibold text-bark-800 ring-1 ring-stone-200">
                  Source:{' '}
                  {parserMeta.source === 'gemini'
                    ? 'Gemini 2.5 Flash'
                    : parserMeta.source === 'fallback'
                    ? 'Deterministic Offline Parser'
                    : 'Manual Entry'}
                </span>
              )}
            </div>

            {parserMeta.clarifyingQuestion && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-50 p-3.5 text-xs text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-amber-700" />
                <div>
                  <p className="font-bold">Clarifying Question (Missing Fields Highlighted):</p>
                  <p className="mt-0.5">{parserMeta.clarifyingQuestion}</p>
                </div>
              </motion.div>
            )}

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-bark-800">
                  Quantity (Hampers) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={reqs.quantity}
                  onChange={(e) => setReqs({ ...reqs, quantity: e.target.value })}
                  className={`mt-1 w-full rounded-xl border bg-cream-50/40 px-3 py-2.5 font-mono text-sm focus:outline-none ${
                    parserMeta.missingFields.includes('quantity') && !reqs.quantity
                      ? 'animate-pulse border-amber-500 ring-2 ring-amber-500/30'
                      : 'border-stone-200 focus:border-forest-600'
                  }`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-bark-800">
                    Max Per-Unit Budget (₹)
                  </label>
                  <span className="font-mono text-xs font-bold text-terracotta-600">
                    ₹{reqs.max_budget_rupees || 0}
                  </span>
                </div>
                <input
                  type="range"
                  min={300}
                  max={5000}
                  step={50}
                  value={Number(reqs.max_budget_rupees) || 1450}
                  onChange={(e) => setReqs({ ...reqs, max_budget_rupees: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-terracotta-600"
                />
                <input
                  type="number"
                  min={100}
                  value={reqs.max_budget_rupees}
                  onChange={(e) => setReqs({ ...reqs, max_budget_rupees: e.target.value })}
                  className={`mt-1 w-full rounded-xl border bg-cream-50/40 px-3 py-2 font-mono text-sm focus:outline-none ${
                    parserMeta.missingFields.includes('max_budget_rupees') && !reqs.max_budget_rupees
                      ? 'animate-pulse border-amber-500 ring-2 ring-amber-500/30'
                      : 'border-stone-200 focus:border-forest-600'
                  }`}
                />
                <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-bark-700">
                  <input
                    type="checkbox"
                    checked={reqs.budget_includes_gst}
                    onChange={(e) =>
                      setReqs({ ...reqs, budget_includes_gst: e.target.checked })
                    }
                    className="rounded border-stone-300 text-forest-700"
                  />
                  Budget includes GST
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-bark-800">
                    Destination State *
                  </label>
                  {reqs.destination_state && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        reqs.destination_state === 'Tamil Nadu'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {reqs.destination_state === 'Tamil Nadu' ? 'CGST + SGST' : 'IGST'}
                    </span>
                  )}
                </div>
                <select
                  value={reqs.destination_state}
                  onChange={(e) => setReqs({ ...reqs, destination_state: e.target.value })}
                  className={`mt-1 w-full rounded-xl border bg-cream-50/40 px-3 py-2.5 text-sm focus:outline-none ${
                    parserMeta.missingFields.includes('destination_state') &&
                    !reqs.destination_state
                      ? 'animate-pulse border-amber-500 ring-2 ring-amber-500/30'
                      : 'border-stone-200 focus:border-forest-600'
                  }`}
                >
                  <option value="">Select Indian State...</option>
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}{' '}
                      {st === 'Tamil Nadu'
                        ? '(Intra-State CGST+SGST)'
                        : '(Inter-State IGST)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-bark-800">
                    Deadline (Working Days)
                  </label>
                  <span className="font-mono text-xs font-bold text-forest-800">
                    {reqs.deadline_days ? `${reqs.deadline_days}d` : 'Flexible'}
                  </span>
                </div>
                <input
                  type="range"
                  min={7}
                  max={45}
                  step={1}
                  value={Number(reqs.deadline_days) || 18}
                  onChange={(e) => setReqs({ ...reqs, deadline_days: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-forest-700"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Optional (e.g. 18)"
                  value={reqs.deadline_days}
                  onChange={(e) => setReqs({ ...reqs, deadline_days: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 font-mono text-sm focus:border-forest-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-bark-800">Branding Method</label>
                <select
                  value={reqs.branding_method}
                  onChange={(e) => setReqs({ ...reqs, branding_method: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                >
                  <option value="engraving">Laser Engraving (₹40/unit + ₹5,000 setup)</option>
                  <option value="sleeve_print">Sleeve Print (₹25/unit + ₹3,000 setup)</option>
                  <option value="none">No Branding (₹0)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-bark-800">
                  Recipient Type (Tax Compliance)
                </label>
                <select
                  value={reqs.recipient_type}
                  onChange={(e) => setReqs({ ...reqs, recipient_type: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2.5 text-sm focus:border-forest-600 focus:outline-none"
                >
                  <option value="employee">Employee (₹5,000 perquisite check)</option>
                  <option value="client">Business Client (₹20,000 Sec 194R TDS check)</option>
                </select>
              </div>
            </div>

            <div className="mt-5">
              <span className="block text-xs font-semibold text-bark-800">
                Preferred Categories (leave unselected for any mix)
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {CATEGORY_PILLS.map((cat) => {
                  const Icon = cat.icon;
                  const active = reqs.categories.includes(cat.id);
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => toggleCategory(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-forest-700 text-cream-50 shadow-sm'
                          : 'border border-stone-200 bg-cream-50 text-bark-800 hover:bg-cream-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {cat.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {recommendError && (
              <p className="mt-3 text-xs font-semibold text-terracotta-600">{recommendError}</p>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
              <button
                type="button"
                onClick={() => setActiveStep(1)}
                className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-bark-800 hover:bg-cream-100"
              >
                ← Back to Brief
              </button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                disabled={recommending}
                onClick={() => {
                  setSplitBanner(null);
                  runRecommend();
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-terracotta-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-terracotta-700 disabled:opacity-60"
              >
                {recommending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
                {recommending ? 'Solving Combinations...' : 'Generate Hamper Options'}
              </motion.button>
            </div>
          </section>
        )}

        {/* STEP 3: 3 STRATEGIC OPTIONS OR VISUAL TIMELINE SPLIT TRANSFORMER */}
        {activeStep === 3 && recommendResult && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-terracotta-600">
                  Step 3 · Deterministic Constraint Engine
                </span>
                <h2 className="text-xl font-extrabold text-bark-900">
                  {recommendResult.options.length > 0
                    ? `${recommendResult.options.length} Strategic Hamper Options`
                    : 'Delivery Timeline Bottleneck Detected'}
                </h2>
                <p className="text-xs text-bark-700">
                  Evaluated{' '}
                  <span className="font-mono font-semibold">
                    {recommendResult.evaluated_combinations}
                  </span>{' '}
                  combinations ·{' '}
                  <span className="font-mono font-semibold">
                    {recommendResult.valid_combinations}
                  </span>{' '}
                  passed all constraints.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="rounded-xl border border-stone-200 bg-cream-50 px-3.5 py-2 text-xs font-semibold text-bark-800 hover:bg-cream-200"
              >
                Adjust Requirements
              </button>
            </div>

            {splitBanner && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-2.5 rounded-2xl border border-forest-600/30 bg-forest-50 p-4 text-xs text-forest-900 shadow-sm"
              >
                <Split className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
                <div>
                  <p className="font-bold">
                    Smart Split Delivery Active: Batch 1 ({splitBanner.on_time_qty} hampers in{' '}
                    {splitBanner.on_time_days} working days ON TIME) + Batch 2 (
                    {splitBanner.remaining_qty} hampers in {splitBanner.remaining_days} working days)
                  </p>
                  <p className="mt-0.5 text-forest-800">
                    Strategic options below are recalculated for your on-time Batch 1 of{' '}
                    {splitBanner.on_time_qty} units.
                  </p>
                </div>
              </motion.div>
            )}

            {recommendResult.options.length > 0 ? (
              <StaggerGrid className="grid gap-5 lg:grid-cols-3">
                {recommendResult.options.map((opt) => {
                  const theme = OPTION_THEMES[opt.option_type] || OPTION_THEMES.lowest_cost;
                  const maxBudgetPaise = reqs.max_budget_rupees
                    ? Number(reqs.max_budget_rupees) * 100
                    : null;
                  const budgetPct = maxBudgetPaise
                    ? Math.min(100, Math.round((opt.pricing.final_unit_paise / maxBudgetPaise) * 100))
                    : 100;

                  return (
                    <TiltCard
                      key={opt.option_type}
                      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 ${theme.border} bg-white p-5 shadow-heirloom`}
                    >
                      {/* Top Strategic Ribbon */}
                      <div className="-mx-5 -mt-5 mb-4 flex items-center justify-between border-b border-stone-200 bg-cream-50 px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] ${theme.ribbonBg}`}>
                          {theme.ribbon}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-bark-800">
                          <Clock className="h-3.5 w-3.5 text-terracotta-600" />
                          {opt.delivery.total_working_days}d
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-extrabold text-bark-900">
                          {opt.title}
                        </h3>
                        <p className="text-[11px] text-bark-700">{opt.audience}</p>

                        {/* Price & Grand Total */}
                        <div className="mt-3 flex items-baseline justify-between border-b border-stone-200 pb-3">
                          <div>
                            <AnimatedNumber
                              value={opt.pricing.final_unit_paise / 100}
                              format={formatRupeesCompact}
                              className="font-mono text-2xl font-extrabold text-terracotta-600"
                            />
                            <span className="ml-1 text-xs text-bark-700">/ hamper</span>
                          </div>
                          <div className="text-right font-mono text-[11px] text-bark-700">
                            <div>Pre-tax: {formatINR(opt.pricing.pre_tax_unit_paise)}</div>
                            <div className="font-bold text-bark-900">
                              Total: {formatINR(opt.pricing.grand_total_paise)}
                            </div>
                          </div>
                        </div>

                        {/* Expandable Price Breakdown Drawer */}
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedBreakdownType((prev) =>
                                prev === opt.option_type ? null : opt.option_type
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-800 hover:underline"
                          >
                            <ChevronDown
                              className={`h-3.5 w-3.5 transition-transform ${
                                expandedBreakdownType === opt.option_type ? 'rotate-180' : ''
                              }`}
                            />
                            {expandedBreakdownType === opt.option_type
                              ? 'Hide Price Breakdown'
                              : 'Inspect Exact Price Breakdown'}
                          </button>

                          <AnimatePresence>
                            {expandedBreakdownType === opt.option_type && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="mt-2 space-y-1 rounded-xl bg-cream-50 p-2.5 font-mono text-[10px] text-bark-800 ring-1 ring-stone-200">
                                  <div className="flex justify-between">
                                    <span>Items Subtotal</span>
                                    <span>{formatINR(opt.pricing.items_subtotal_paise)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Packaging + Branding</span>
                                    <span>
                                      {formatINR(
                                        (opt.pricing.packaging_paise || 0) +
                                          (opt.pricing.branding_per_unit_paise || 0)
                                      )}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Freight + Setup / unit</span>
                                    <span>{formatINR(opt.pricing.allocated_one_time_paise)}</span>
                                  </div>
                                  <div className="flex justify-between border-t border-stone-200 pt-1 font-bold text-terracotta-700">
                                    <span>{opt.pricing.tax_split.type} ({opt.pricing.max_gst_rate}%)</span>
                                    <span>{formatINR(opt.pricing.active_gst_paise)}</span>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Segmented Delivery Bar */}
                        <div className="mt-3">
                          <TimelineSegmentBar
                            delivery={opt.delivery}
                            deadlineDays={reqs.deadline_days ? Number(reqs.deadline_days) : null}
                          />
                        </div>

                        {/* Budget Utilization Progress Bar */}
                        {maxBudgetPaise && (
                          <div className="mt-3">
                            <div className="flex justify-between text-[10px] font-semibold text-bark-700">
                              <span>Budget Utilization</span>
                              <span className="font-mono text-emerald-800">{budgetPct}% of cap</span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-cream-200">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${budgetPct}%` }}
                                transition={{ duration: 0.6, ease: 'easeOut' }}
                                className="h-full rounded-full bg-emerald-600"
                              />
                            </div>
                          </div>
                        )}

                        {/* ESG & GST Counters */}
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono font-semibold text-amber-900 ring-1 ring-amber-600/20">
                            {opt.pricing.tax_split.type} ({opt.pricing.max_gst_rate}%)
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900">
                            <Leaf className="h-3 w-3" />
                            Est.{' '}
                            <AnimatedNumber
                              value={opt.impact.total_plastic_avoided_kg}
                              format={(v) => v.toFixed(1)}
                            />{' '}
                            kg plastic
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-forest-50 px-2 py-0.5 font-medium text-forest-800">
                            <Award className="h-3 w-3" />
                            Est.{' '}
                            <AnimatedNumber
                              value={opt.impact.total_artisan_hours}
                              format={(v) => Math.round(v).toLocaleString('en-IN')}
                            />{' '}
                            hrs
                          </span>
                        </div>

                        {opt.pricing.tax_optimization?.has_mixed_gst_trap && (
                          <div className="mt-2.5 rounded-lg border border-amber-500/35 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-950">
                            Tax-Smart Alert: Itemised HSN saves{' '}
                            <strong className="font-mono">
                              {formatINR(opt.pricing.tax_optimization.total_tax_savings_paise)}
                            </strong>
                          </div>
                        )}

                        <p className="mt-3 text-xs leading-relaxed text-bark-800">{opt.rationale}</p>

                        {/* Mini ProductArtwork Items */}
                        <div className="mt-3 space-y-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-bark-700">
                            Included Artisan Items ({opt.items.length})
                          </span>
                          {opt.items.map((item) => (
                            <div
                              key={item.product_id}
                              className="flex items-center gap-2.5 rounded-xl border border-stone-200/80 bg-cream-50/70 p-2 text-xs"
                            >
                              <ProductArtwork
                                category={item.category}
                                mockupSurface={item.mockup_surface}
                                name={item.name}
                                imageUrl={item.image_url}
                                size="sm"
                                className="shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-bold text-bark-900">{item.name}</div>
                                <div className="truncate text-[10px] text-bark-700">
                                  {item.artisan_group} · GST {item.gst_rate}%
                                </div>
                              </div>
                              <div className="shrink-0 text-right font-mono text-xs font-bold text-terracotta-700">
                                {item.unit_price_paise != null &&
                                item.unit_price_paise < item.price_paise ? (
                                  <>
                                    <span className="mr-1 text-[10px] font-normal text-bark-700 line-through">
                                      {formatINR(item.price_paise)}
                                    </span>
                                    <span>{formatINR(item.unit_price_paise)}</span>
                                  </>
                                ) : (
                                  <span>{formatINR(item.unit_price_paise ?? item.price_paise)}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <MagneticButton
                        type="button"
                        onClick={() => handleSelectOption(opt)}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 py-2.5 text-sm font-bold text-cream-50 shadow-sm hover:bg-forest-900"
                      >
                        Customize &amp; Build Quote
                        <ArrowRight className="h-4 w-4" />
                      </MagneticButton>
                    </TiltCard>
                  );
                })}
              </StaggerGrid>
            ) : (
              /* Visual Timeline Split Transformer when deadline fails */
              <div className="space-y-4">
                <div className="rounded-2xl border border-terracotta-500/40 bg-terracotta-50 p-5">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
                    <div>
                      <h3 className="text-base font-bold text-bark-900">
                        Single-Shipment Bottleneck Analysis
                      </h3>
                      <p className="mt-1 text-sm text-bark-800">{recommendResult.failure_summary}</p>
                      {recommendResult.recovery_suggestions?.minimum_budget_paise && (
                        <p className="mt-2 font-mono text-xs font-semibold text-terracotta-700">
                          Minimum budget needed for on-time delivery:{' '}
                          {formatINR(recommendResult.recovery_suggestions.minimum_budget_paise)}/unit
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {recommendResult.split_suggestions?.split_recommended && (
                  <div className="rounded-2xl border border-forest-600/30 bg-white p-6 shadow-md">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 px-3 py-1 text-xs font-bold text-cream-50">
                        <Split className="h-3.5 w-3.5 text-terracotta-400" />
                        Visual Timeline Split Transformer
                      </span>
                      <span className="font-mono text-xs font-semibold text-bark-700">
                        Target Deadline: {reqs.deadline_days} working days
                      </span>
                    </div>

                    {/* Visual Timeline Comparison Bars */}
                    <div className="mt-4 space-y-3 rounded-xl bg-cream-50 p-4">
                      <div>
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-terracotta-700">
                            Original Single Shipment ({reqs.quantity} units)
                          </span>
                          <span className="font-mono text-terracotta-700">
                            {recommendResult.split_suggestions.full_delivery?.total_working_days}{' '}
                            working days (Misses {reqs.deadline_days}d target)
                          </span>
                        </div>
                        <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-stone-200">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: splitAnimating ? '68%' : '100%' }}
                            transition={{ duration: 0.45 }}
                            className="h-full rounded-full bg-gradient-to-r from-terracotta-500 to-rose-600"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 pt-1 sm:grid-cols-2">
                        <div>
                          <div className="flex justify-between text-xs font-bold text-emerald-900">
                            <span>
                              Batch 1: {recommendResult.split_suggestions.on_time_qty} units
                            </span>
                            <span className="font-mono">
                              {recommendResult.split_suggestions.on_time_days}d · ON TIME
                            </span>
                          </div>
                          <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-emerald-100">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: '100%' }}
                              transition={{ duration: 0.6, delay: 0.1 }}
                              className="h-full rounded-full bg-emerald-600"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs font-bold text-amber-900">
                            <span>
                              Batch 2: {recommendResult.split_suggestions.remaining_qty} units
                            </span>
                            <span className="font-mono">
                              {recommendResult.split_suggestions.remaining_days}d (Follow-up)
                            </span>
                          </div>
                          <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-amber-100">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: '55%' }}
                              transition={{ duration: 0.6, delay: 0.2 }}
                              className="h-full rounded-full bg-amber-500"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-bark-800">
                          {recommendResult.split_suggestions.proposal_text}
                        </p>
                        <div className="flex flex-wrap gap-3 font-mono text-xs font-bold text-forest-800">
                          <span>
                            Batch 1:{' '}
                            {formatINR(
                              recommendResult.split_suggestions.batch1_pricing.grand_total_paise
                            )}
                          </span>
                          <span>
                            Batch 2:{' '}
                            {formatINR(
                              recommendResult.split_suggestions.batch2_pricing.grand_total_paise
                            )}
                          </span>
                          <span>
                            Combined:{' '}
                            {formatINR(recommendResult.split_suggestions.combined_total_paise)}
                          </span>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={handleAcceptSplitDelivery}
                        disabled={recommending || splitAnimating}
                        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-terracotta-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-terracotta-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept Smart Split ({recommendResult.split_suggestions.on_time_qty} On-Time)
                      </motion.button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* STEP 4: SPLIT-SCREEN CUSTOMIZER + STICKY STUDIO RECEIPT & CANVAS */}
        {activeStep === 4 && (
          <section className="grid gap-6 lg:grid-cols-12">
            {/* Left 7 columns: Customizer, NL Swap & Compliance */}
            <div className="space-y-5 lg:col-span-7">
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-terracotta-600">
                      Step 4 · Interactive Hamper Customizer
                    </span>
                    <h2 className="text-xl font-extrabold text-bark-900">
                      Swap items, optimize GST &amp; preview branding
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStep(3)}
                    className="rounded-xl border border-stone-200 bg-cream-50 px-3 py-1.5 text-xs font-semibold text-bark-800 hover:bg-cream-200"
                  >
                    ← Back to Options
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-bark-800">Client Name</label>
                    <input
                      type="text"
                      value={clientNameInput}
                      onChange={(e) => setClientNameInput(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 text-sm text-bark-900 focus:border-forest-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-bark-800">
                      Order Quantity (Hampers)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={reqs.quantity}
                      onChange={(e) => handleQuantityChangeInBuilder(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 font-mono text-sm text-bark-900 focus:border-forest-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Natural-Language Edit Bar with Loading Shimmer */}
                <form onSubmit={handleNaturalLanguageEdit} className="mt-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-bark-800">
                    <MessageSquareText className="h-3.5 w-3.5 text-terracotta-600" />
                    Natural-Language Hamper Swap
                  </label>
                  <div className="relative mt-1.5 flex gap-2 overflow-hidden rounded-xl">
                    {nlApplying && (
                      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
                        <div className="animate-scan-beam h-full w-1/3 bg-gradient-to-r from-transparent via-terracotta-400/20 to-transparent" />
                      </div>
                    )}
                    <input
                      type="text"
                      value={nlInstruction}
                      onChange={(e) => setNlInstruction(e.target.value)}
                      placeholder='e.g. "swap the journal for something under ₹300" or "swap the 18% item for 5% GST"'
                      className="flex-1 rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs text-bark-900 placeholder:text-bark-700/55 focus:border-forest-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={nlApplying || !nlInstruction.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-terracotta-700 disabled:opacity-50"
                    >
                      {nlApplying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Apply Swap
                    </button>
                  </div>
                  {nlFeedback && (
                    <p className="mt-1.5 text-xs font-semibold text-forest-700">{nlFeedback}</p>
                  )}
                  {nlError && (
                    <p className="mt-1.5 text-xs font-semibold text-terracotta-600">{nlError}</p>
                  )}
                </form>

                {/* Animated 8-Slot Hamper Tray + Item List */}
                <div className="mt-4 space-y-3">
                  <TraySlotMeter
                    items={builderCheck?.items || []}
                    maxSlots={settings?.box_max_size_units || 8}
                    maxItems={settings?.box_max_items || 4}
                  />
                  {checkingBuilder && (
                    <div className="flex justify-end text-xs font-semibold text-terracotta-600">
                      <span className="inline-flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Recalculating...
                      </span>
                    </div>
                  )}

                  <AnimatePresence initial={false}>
                    {(builderCheck?.items || []).map((item) => {
                      const breakdownMatch = builderCheck?.pricing?.item_breakdown?.find(
                        (b) => String(b.product_id) === String(item._id)
                      );
                      const activeUnitPricePaise =
                        breakdownMatch?.unit_price_paise ?? item.price_paise;
                      const hasSlabDiscount = activeUnitPricePaise < item.price_paise;
                      return (
                      <motion.div
                        key={item._id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.22 }}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-cream-50/60 px-3 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProductArtwork
                            category={item.category}
                            mockupSurface={item.mockup_surface}
                            name={item.name}
                            imageUrl={item.image_url}
                            size="sm"
                            className="shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-bold text-bark-900">{item.name}</div>
                            <div className="text-[11px] text-bark-700">
                              {item.artisan_group} · GST {item.gst_rate}% · HSN{' '}
                              <span className="font-mono">{item.hsn}</span> · {item.size_units}u
                              {hasSlabDiscount && (
                                <span className="ml-1.5 font-semibold text-forest-700">
                                  (Volume slab applied)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="font-mono font-bold text-terracotta-600">
                            {hasSlabDiscount && (
                              <span className="mr-1.5 text-[11px] font-normal text-bark-700 line-through">
                                {formatINR(item.price_paise)}
                              </span>
                            )}
                            {formatINR(activeUnitPricePaise)}
                          </span>
                          <button
                            type="button"
                            disabled={builderProductIds.length <= 1}
                            onClick={() => handleRemoveBuilderItem(item._id)}
                            title="Remove item"
                            className="rounded-md p-1 text-bark-700 hover:bg-terracotta-50 hover:text-terracotta-600 disabled:opacity-35"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {builderProductIds.length < (settings?.box_max_items || 4) && (
                    <div className="flex gap-2 pt-1">
                      <select
                        value={addProductId}
                        onChange={(e) => setAddProductId(e.target.value)}
                        className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-bark-900 focus:border-forest-600 focus:outline-none"
                      >
                        <option value="">+ Add another artisan product from catalog...</option>
                        {availableProductsToAdd.map((p) => (
                          <option key={p._id} value={p._id}>
                            {p.name} — {formatINR(p.price_paise)} (GST {p.gst_rate}%, {p.size_units}u)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!addProductId}
                        onClick={handleAddBuilderItem}
                        className="inline-flex items-center gap-1 rounded-xl bg-forest-700 px-3.5 py-2 text-xs font-bold text-cream-50 hover:bg-forest-800 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Constraint Status */}
                {builderCheck && (
                  <div
                    className={`mt-4 rounded-xl border p-3 text-xs ${
                      builderCheck.all_checks_passed
                        ? 'border-emerald-600/30 bg-emerald-50 text-emerald-950'
                        : 'border-terracotta-500/45 bg-terracotta-50 text-terracotta-950'
                    }`}
                  >
                    {builderCheck.all_checks_passed ? (
                      <div className="flex items-center gap-2 font-bold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                        All deterministic checks passed (Box Fit, Branding, Budget, Delivery).
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 font-bold">
                          <AlertTriangle className="h-4 w-4 text-terracotta-600" />
                          Constraint Alert:
                        </div>
                        {builderCheck.failures.map((f, i) => (
                          <p key={i} className="pl-6">
                            • {f}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Multi-Tier Corporate Order Configurator */}
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-bark-900">
                      <Layers className="h-4 w-4 text-terracotta-600" />
                      Multi-Tier Corporate Order
                    </h3>
                    <p className="text-xs text-bark-700">
                      Combine Staff + Leadership/Client hampers in one shipment sharing setup &amp; freight.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-cream-100 px-3 py-1.5 text-xs font-bold text-bark-900">
                    <input
                      type="checkbox"
                      checked={multiTierEnabled}
                      onChange={(e) => handleToggleMultiTier(e.target.checked)}
                      className="h-4 w-4 rounded accent-terracotta-600"
                    />
                    {multiTierEnabled ? 'Multi-Tier Enabled' : 'Add Tier 2 Box'}
                  </label>
                </div>

                {multiTierEnabled && (
                  <div className="mt-4 space-y-3 border-t border-stone-200 pt-4 text-xs">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="sm:col-span-1">
                        <span className="font-semibold text-bark-800">Tier 2 Label</span>
                        <input
                          type="text"
                          value={secondaryTier.tier_label}
                          onChange={(e) => handleSecondaryTierChange({ tier_label: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-stone-200 bg-cream-50/40 px-2.5 py-1.5 text-xs font-semibold"
                        />
                      </label>
                      <label>
                        <span className="font-semibold text-bark-800">Tier 2 Qty</span>
                        <input
                          type="number"
                          min={1}
                          value={secondaryTier.quantity}
                          onChange={(e) => handleSecondaryTierChange({ quantity: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-stone-200 bg-cream-50/40 px-2.5 py-1.5 font-mono text-xs font-bold"
                        />
                      </label>
                      <label>
                        <span className="font-semibold text-bark-800">Recipient Type</span>
                        <select
                          value={secondaryTier.recipient_type}
                          onChange={(e) =>
                            handleSecondaryTierChange({ recipient_type: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-stone-200 bg-cream-50/40 px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="employee">Employee (₹5k alert)</option>
                          <option value="client">Client (194R ₹20k alert)</option>
                        </select>
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-semibold text-bark-800">
                        <span>
                          Tier 2 Items ({secondaryTier.product_ids.length}/{settings?.box_max_items || 4})
                        </span>
                        {checkingMultiTier && (
                          <span className="text-terracotta-600">Updating combined order...</span>
                        )}
                      </div>
                      {secondaryTier.product_ids.map((pid) => {
                        const prod = products.find((p) => p._id === pid);
                        if (!prod) return null;
                        return (
                          <div
                            key={pid}
                            className="flex items-center justify-between rounded-lg border border-stone-200 bg-cream-50/60 px-3 py-2"
                          >
                            <div>
                              <span className="font-bold text-bark-900">{prod.name}</span>
                              <span className="ml-2 text-[11px] text-bark-700">
                                {prod.artisan_group} · GST {prod.gst_rate}%
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-terracotta-600">
                                {formatINR(prod.price_paise)}
                              </span>
                              <button
                                type="button"
                                disabled={secondaryTier.product_ids.length <= 1}
                                onClick={() =>
                                  handleSecondaryTierChange({
                                    product_ids: secondaryTier.product_ids.filter((id) => id !== pid),
                                  })
                                }
                                className="rounded p-1 text-bark-700 hover:text-terracotta-600 disabled:opacity-35"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {secondaryTier.product_ids.length < (settings?.box_max_items || 4) && (
                        <div className="flex gap-2 pt-1">
                          <select
                            value={multiTierAddProductId}
                            onChange={(e) => setMultiTierAddProductId(e.target.value)}
                            className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs"
                          >
                            <option value="">+ Add item to Tier 2 box...</option>
                            {products
                              .filter((p) => !secondaryTier.product_ids.includes(p._id))
                              .map((p) => (
                                <option key={p._id} value={p._id}>
                                  {p.name} — {formatINR(p.price_paise)} (GST {p.gst_rate}%)
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={!multiTierAddProductId}
                            onClick={() => {
                              if (!multiTierAddProductId) return;
                              handleSecondaryTierChange({
                                product_ids: [...secondaryTier.product_ids, multiTierAddProductId],
                              });
                              setMultiTierAddProductId('');
                            }}
                            className="rounded-xl bg-forest-700 px-3 py-1.5 text-xs font-bold text-cream-50 hover:bg-forest-800 disabled:opacity-40"
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Tax-Smart Bundled vs Itemised Visual Comparator + Compliance Alerts */}
              {builderCheck?.pricing && (
                <div className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-sm">
                  <div className="mb-2 flex items-center justify-between font-bold text-bark-900">
                    <span>Bundled vs. Itemised HSN GST Comparator</span>
                    <span className="font-mono text-[11px] uppercase text-forest-700">
                      Active: {builderCheck.pricing.gst_mode}
                    </span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200">
                      <div className="text-[11px] text-bark-700">
                        Bundled Mode ({builderCheck.pricing.max_gst_rate}% Mixed Supply)
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-extrabold text-bark-900">
                        {formatINR(builderCheck.pricing.bundled_gst_paise)} GST/unit
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-500/25">
                      <div className="text-[11px] text-emerald-800">
                        Itemised HSN Billing (~{builderCheck.tax_optimization?.weighted_avg_gst_rate}%)
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-extrabold text-emerald-950">
                        {formatINR(builderCheck.pricing.itemised_gst_paise)} GST/unit
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {builderCheck?.tax_optimization?.has_mixed_gst_trap && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-amber-500/45 bg-amber-50 p-4 text-xs text-amber-950 shadow-sm"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-bold">
                        Tax-Smart Mixed-GST Savings:{' '}
                        <AnimatedNumber
                          value={builderCheck.tax_optimization.total_tax_savings_paise / 100}
                          format={formatRupeesCompact}
                          className="font-mono text-amber-900"
                        />{' '}
                        recoverable
                      </p>
                      <p className="mt-0.5">{builderCheck.tax_optimization.recommendation}</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {builderCheck?.compliance?.alerts?.length > 0 && (
                <div className="space-y-2">
                  {builderCheck.compliance.alerts.map((alert) => (
                    <div
                      key={alert.code}
                      className="flex items-start gap-2 rounded-2xl border border-terracotta-500/40 bg-terracotta-50 p-3.5 text-xs text-terracotta-950 shadow-sm"
                    >
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                      <span>{alert.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right 5 columns (Sticky): Animated Receipt + Studio Canvas + Save Draft */}
            <div className="lg:col-span-5">
              <div className="sticky top-24 space-y-5">
                {/* Live Animated Price & Tax Receipt */}
                {multiTierEnabled && multiTierCheck ? (
                  <div className="rounded-2xl border-2 border-terracotta-500/35 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                      <h3 className="text-sm font-extrabold text-bark-900">
                        Combined Multi-Tier Receipt
                      </h3>
                      <span className="rounded-full bg-forest-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-forest-800">
                        {multiTierCheck.delivery.total_working_days} working days
                      </span>
                    </div>
                    <div className="mt-3 space-y-2 text-xs">
                      {multiTierCheck.tiers.map((t, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-cream-50 px-2.5 py-2"
                        >
                          <div>
                            <div className="font-bold text-bark-900">{t.tier_label}</div>
                            <div className="text-[11px] text-bark-700">
                              {t.quantity} × {formatINR(t.pricing.final_unit_paise)}/unit ({t.recipient_type})
                            </div>
                          </div>
                          <span className="font-mono font-bold text-bark-900">
                            {formatINR(t.pricing.grand_total_paise)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between pt-1 text-bark-700">
                        <span>Total Units ({multiTierCheck.total_quantity} hampers)</span>
                        <span className="font-mono font-semibold text-bark-900">
                          Pre-Tax {formatINR(multiTierCheck.combined_pre_tax_total_paise)}
                        </span>
                      </div>
                      <div className="flex justify-between text-bark-700">
                        <span>Combined GST (shared 1× setup &amp; freight)</span>
                        <span className="font-mono font-semibold text-bark-900">
                          {formatINR(multiTierCheck.combined_gst_total_paise)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between rounded-xl bg-terracotta-50 p-3 ring-1 ring-terracotta-500/25">
                        <span className="text-[11px] font-bold uppercase text-terracotta-700">
                          Combined Grand Total
                        </span>
                        <AnimatedNumber
                          value={multiTierCheck.combined_grand_total_paise / 100}
                          format={formatRupeesCompact}
                          className="font-mono text-xl font-extrabold text-terracotta-700"
                        />
                      </div>
                      {multiTierCheck.split_delivery?.guidance && (
                        <div className="rounded-xl border border-amber-500/40 bg-amber-50 p-2.5 text-[11px] font-medium text-amber-950">
                          <strong>Deadline Split Advisory:</strong> {multiTierCheck.split_delivery.guidance}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  builderCheck?.pricing && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                      <h3 className="text-sm font-extrabold text-bark-900">
                        Live Deterministic Receipt
                      </h3>
                      <span className="rounded-full bg-forest-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-forest-800">
                        {builderCheck.delivery.total_working_days} working days
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      <div className="flex justify-between text-bark-700">
                        <span>Items + Packaging + Branding</span>
                        <span className="font-mono font-semibold text-bark-900">
                          {formatINR(
                            builderCheck.pricing.items_subtotal_paise +
                              builderCheck.pricing.packaging_paise +
                              builderCheck.pricing.branding_per_unit_paise
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-bark-700">
                        <span>Allocated Setup + Freight / unit</span>
                        <span className="font-mono font-semibold text-bark-900">
                          {formatINR(builderCheck.pricing.allocated_one_time_paise)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-dashed border-stone-200 pt-2 font-semibold text-bark-900">
                        <span>Pre-Tax Unit Price</span>
                        <AnimatedNumber
                          value={builderCheck.pricing.pre_tax_unit_paise / 100}
                          format={formatRupeesCompact}
                          className="font-mono"
                        />
                      </div>
                      <div className="flex justify-between text-bark-700">
                        <span>
                          {builderCheck.pricing.tax_split.type} ({builderCheck.pricing.max_gst_rate}%)
                        </span>
                        <AnimatedNumber
                          value={builderCheck.pricing.active_gst_paise / 100}
                          format={formatRupeesCompact}
                          className="font-mono font-semibold text-bark-900"
                        />
                      </div>
                      <div className="flex items-baseline justify-between rounded-xl bg-terracotta-50 p-3 ring-1 ring-terracotta-500/25">
                        <div>
                          <div className="text-[11px] font-bold uppercase text-terracotta-700">
                            Final Unit / Grand Total
                          </div>
                          <div className="font-mono text-xs font-semibold text-bark-800">
                            <AnimatedNumber
                              value={builderCheck.pricing.final_unit_paise / 100}
                              format={formatRupeesCompact}
                            />{' '}
                            / hamper
                          </div>
                        </div>
                        <AnimatedNumber
                          value={builderCheck.pricing.grand_total_paise / 100}
                          format={formatRupeesCompact}
                          className="font-mono text-xl font-extrabold text-terracotta-700"
                        />
                      </div>
                    </div>

                    {builderCheck?.impact && (
                      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[11px]">
                        <div className="rounded-lg bg-forest-50 p-2 font-semibold text-forest-900">
                          Est.{' '}
                          <AnimatedNumber
                            value={builderCheck.impact.total_artisan_hours}
                            format={(v) => Math.round(v).toLocaleString('en-IN')}
                            className="font-mono font-bold"
                          />{' '}
                          artisan hrs
                        </div>
                        <div className="rounded-lg bg-emerald-50 p-2 font-semibold text-emerald-900">
                          Est.{' '}
                          <AnimatedNumber
                            value={builderCheck.impact.total_plastic_avoided_kg}
                            format={(v) => v.toFixed(1)}
                            className="font-mono font-bold"
                          />{' '}
                          kg plastic avoided
                        </div>
                      </div>
                    )}
                  </div>
                )
                )}

                <LogoMockupCanvas
                  items={builderCheck?.items || []}
                  brandingMethod={reqs.branding_method}
                  logoUrl={logoUrl}
                  onLogoUploaded={(url, key) => {
                    setLogoUrl(url);
                    setLogoKey(key || '');
                  }}
                />

                <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-heirloom">
                  <MagneticButton
                    type="button"
                    disabled={savingQuote || builderProductIds.length === 0}
                    onClick={handleSaveDraftQuote}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-terracotta-700 disabled:opacity-55"
                  >
                    {savingQuote ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileCheck2 className="h-4 w-4" />
                    )}
                    {savingQuote
                      ? 'Saving Draft Quote...'
                      : 'Save Draft Quote for Kottravai Admin Review'}
                  </MagneticButton>

                  {saveError && (
                    <p className="mt-2 text-xs font-semibold text-terracotta-600">{saveError}</p>
                  )}

                  {savedQuote && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className="mt-3 rounded-xl border border-emerald-600/30 bg-gradient-to-br from-emerald-50 to-white p-3.5 text-xs text-emerald-950 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                          Draft Saved: <span className="font-mono">{savedQuote.quote_number}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(savedQuote.quote_number);
                            addToast({
                              title: 'Quote ID Copied',
                              message: savedQuote.quote_number,
                              variant: 'info',
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[10px] text-emerald-900 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                        >
                          <Copy className="h-3 w-3" />
                          Copy
                        </button>
                      </div>
                      <p className="mt-1 text-emerald-900">
                        {savedQuote.quantity} hampers · Total{' '}
                        <strong className="font-mono">
                          {formatINR(savedQuote.pricing_breakdown?.grand_total_paise)}
                        </strong>
                        . Ready for Admin review &amp; PDF release.
                      </p>
                      {onOpenAdmin && (
                        <button
                          type="button"
                          onClick={onOpenAdmin}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg bg-forest-800 px-3 py-1.5 text-xs font-bold text-cream-50 hover:bg-forest-900"
                        >
                          Open Admin Portal →
                        </button>
                      )}
                    </motion.div>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}
      </StepSlideTransition>
    </div>
  );
}
