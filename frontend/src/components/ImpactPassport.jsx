import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  FileDown,
  Leaf,
  MapPin,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { formatINR } from './CatalogExplorer';
import { AnimatedNumber, MagneticButton, StaggerCard, StaggerGrid } from './MotionPrimitives';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';

const SAMPLE_CERTIFICATE_QUOTE = {
  _id: 'sample-certificate',
  quote_number: 'KT-SAMPLE-2026',
  version: 1,
  status: 'Sample Certificate',
  client_name: 'TechCorp India (Sample Preview)',
  quantity: 375,
  pricing_breakdown: {
    destination_state: 'Maharashtra',
    pre_tax_unit_paise: 133000,
    active_gst_paise: 6650,
    final_unit_paise: 139650,
    grand_total_paise: 52368750,
    tax_split: { type: 'IGST' },
    gst_assumption_note:
      'Sample preview illustrating bundled 5% mixed-supply IGST and Tamil Nadu artisan impact metrics.',
  },
  delivery_estimate: {
    total_working_days: 18,
  },
  impact_summary: {
    total_plastic_avoided_kg: 258.75,
    total_artisan_hours: 3375,
  },
  items: [
    {
      product_id: 'sample-1',
      name: 'Handcrafted Brass & Copper Flask',
      hsn: '7419',
      gst_rate: 5,
      unit_price_paise: 60000,
      qty_per_hamper: 1,
      artisan_hours: 4.5,
      artisan_group: 'Kumbakonam Metal Crafters',
      artisan_location: 'Kumbakonam, Tamil Nadu',
      artisan_story:
        'Hand-spun and beaten by third-generation sthapathi metalworkers in Kumbakonam using traditional lathe and hammering techniques.',
    },
    {
      product_id: 'sample-2',
      name: 'Upcycled Banana Fiber Desk Organizer',
      hsn: '4602',
      gst_rate: 5,
      unit_price_paise: 35000,
      qty_per_hamper: 1,
      artisan_hours: 3.0,
      artisan_group: 'Madurai Women Weavers',
      artisan_location: 'Madurai, Tamil Nadu',
      artisan_story:
        "Crafted by a 38-member women's self-help group near Madurai turning agricultural banana stem waste into durable office essentials.",
    },
    {
      product_id: 'sample-3',
      name: 'Seed Paper & Cork Executive Journal',
      hsn: '4820',
      gst_rate: 5,
      unit_price_paise: 20000,
      qty_per_hamper: 1,
      artisan_hours: 1.5,
      artisan_group: 'Coimbatore Eco Print Collective',
      artisan_location: 'Coimbatore, Tamil Nadu',
      artisan_story:
        'Bound by hand at a zero-waste print collective in Coimbatore using cotton-rag pulp and soy-based inks.',
    },
  ],
};

export default function ImpactPassport({
  shareToken = null,
  onQuoteApproved,
  onOpenToken,
  onStartBrief,
}) {
  const { addToast } = useToast();
  const [quote, setQuote] = useState(null);
  const [justApprovedBurst, setJustApprovedBurst] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  async function loadPassport() {
    if (!shareToken) {
      setQuote(null);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const detailRes = await fetch(apiUrl(`/api/quotes/shared/${shareToken}`));
      const detailData = await detailRes.json();
      if (!detailRes.ok) throw new Error(detailData.error || 'Shared quote link not found');
      setQuote(detailData.quote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Artisan Impact Passport');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPassport();
  }, [shareToken]);

  const isSampleMode = !quote && !loading && !error;
  const activeQuote = quote || SAMPLE_CERTIFICATE_QUOTE;

  const artisanStories = useMemo(() => {
    if (!activeQuote?.items) return [];
    const grouped = new Map();
    for (const item of activeQuote.items) {
      const key = item.artisan_group;
      if (!grouped.has(key)) {
        grouped.set(key, {
          artisan_group: item.artisan_group,
          artisan_location: item.artisan_location,
          artisan_story: item.artisan_story,
          live_status_note: item.live_status_note || '',
          items: [],
          hours_per_hamper: 0,
        });
      }
      const entry = grouped.get(key);
      if (!entry.live_status_note && item.live_status_note) {
        entry.live_status_note = item.live_status_note;
      }
      entry.items.push(item.name);
      entry.hours_per_hamper += (item.artisan_hours || 0) * (item.qty_per_hamper || 1);
    }
    return [...grouped.values()];
  }, [activeQuote]);

  async function handleClientAction(action) {
    if (!quote || !shareToken) return;
    setSubmittingAction(true);
    setActionMessage('');
    try {
      const res = await fetch(apiUrl(`/api/quotes/shared/${shareToken}/client-action`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          note: action === 'Revision Requested' ? revisionNote : 'Approved via Impact Passport link',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      setQuote((prev) => ({ ...prev, ...data.quote }));
      setShowRevisionBox(false);
      if (action === 'Approved') {
        setJustApprovedBurst(true);
        if (onQuoteApproved) onQuoteApproved(data.quote);
        addToast({
          title: 'Order Approved & Stock Reserved',
          message: `${data.quote.quote_number} inventory locked atomically.`,
          variant: 'success',
        });
      } else {
        addToast({
          title: 'Revision Request Sent',
          message: 'Kottravai Admin notified.',
          variant: 'warning',
        });
      }
      setActionMessage(
        action === 'Approved'
          ? 'Quote Approved! Kottravai operations can now advance PO & production milestones.'
          : 'Revision request recorded and sent to Kottravai Sales.'
      );
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : 'Could not record response');
    } finally {
      setSubmittingAction(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-bark-700 shadow-sm">
        Loading Artisan Impact Passport...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-terracotta-500/40 bg-terracotta-50 p-6 text-center">
        <AlertCircle className="mx-auto mb-2 h-7 w-7 text-terracotta-600" />
        <p className="font-semibold text-bark-900">{error}</p>
      </div>
    );
  }

  const pricing = activeQuote.pricing_breakdown || {};
  const delivery = activeQuote.delivery_estimate || {};
  const impact = activeQuote.impact_summary || {};
  const canClientAct = !isSampleMode && ['Released', 'Revision Requested'].includes(activeQuote.status);
  const isApproved = !isSampleMode && ['Approved', 'PO Received', 'Logo Proof Approved', 'In Production', 'Dispatched'].includes(activeQuote.status);

  return (
    <div className="space-y-6">
      {isSampleMode && (
        <div className="flex flex-col gap-3 rounded-2xl border border-terracotta-500/35 bg-terracotta-50 px-5 py-4 text-xs text-terracotta-950 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
            <span>
              <strong>Sample Kottravai Artisan Impact Certificate:</strong> For multi-tenant security, private quote passports require their unique QR share token. Paste a token below or start a new brief.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenToken && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (tokenInput.trim()) onOpenToken(tokenInput.trim());
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste share token..."
                  className="w-44 rounded-lg border border-terracotta-500/30 bg-white px-2.5 py-1.5 font-mono text-[11px] text-bark-900 focus:border-forest-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-terracotta-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-terracotta-700"
                >
                  Open
                </button>
              </form>
            )}
            {onStartBrief && (
              <button
                type="button"
                onClick={onStartBrief}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-3.5 py-1.5 text-xs font-bold text-cream-50 hover:bg-forest-900"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Start New Brief
              </button>
            )}
          </div>
        </div>
      )}

      {/* Certificate-Grade Parchment Passport Hero */}
      <section className="relative overflow-hidden rounded-3xl border-4 border-double border-gold-400/55 bg-gradient-to-br from-emerald-950 via-forest-800 to-forest-900 p-6 text-cream-50 shadow-telemetry sm:p-7">
        {justApprovedBurst && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {Array.from({ length: 14 }).map((_, i) => (
              <motion.span
                key={i}
                initial={{
                  x: '50%',
                  y: '35%',
                  scale: 0,
                  opacity: 1,
                }}
                animate={{
                  x: `${10 + ((i * 37) % 80)}%`,
                  y: `${5 + ((i * 53) % 85)}%`,
                  scale: [0, 1.3, 0.8],
                  opacity: [1, 1, 0],
                }}
                transition={{ duration: 1.4, delay: i * 0.03, ease: 'easeOut' }}
                className={`absolute h-2.5 w-2.5 rounded-full ${
                  i % 3 === 0 ? 'bg-gold-400' : i % 3 === 1 ? 'bg-emerald-300' : 'bg-terracotta-400'
                }`}
              />
            ))}
          </div>
        )}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold">
                <QrCode className="h-3.5 w-3.5" />
                Kottravai Artisan Impact Passport
              </span>
              <span className="rounded-full bg-terracotta-500 px-3 py-0.5 text-[11px] font-bold text-white">
                {activeQuote.status}
              </span>
              {activeQuote.batch_label && (
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-100 ring-1 ring-amber-300/30">
                  {activeQuote.batch_label}
                </span>
              )}
              {activeQuote.linked_batch_quote?.share_token && onOpenToken && (
                <button
                  type="button"
                  onClick={() => onOpenToken(activeQuote.linked_batch_quote.share_token)}
                  className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold text-cream-50 underline-offset-2 hover:bg-white/25 hover:underline"
                >
                  View {activeQuote.linked_batch_quote.batch_label || 'Linked Batch'} ({activeQuote.linked_batch_quote.quote_number}) →
                </button>
              )}
            </div>
            <h2 className="mt-2.5 font-display text-2xl font-extrabold sm:text-3xl">
              {activeQuote.client_name} ·{' '}
              <span className="font-mono">{activeQuote.quote_number}</span> (v
              {activeQuote.version || 1})
            </h2>
            <p className="mt-1 text-xs text-emerald-100">
              {activeQuote.quantity} handcrafted hampers · Destination: {pricing.destination_state} · Verified by Tamil Nadu Artisan Collectives
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isApproved && (
              <motion.div
                initial={{ scale: 2.2, opacity: 0, rotate: -18 }}
                animate={{ scale: 1, opacity: 1, rotate: -6 }}
                transition={{ type: 'spring', stiffness: 280, damping: 16 }}
                className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-4 border-double border-gold-400 bg-terracotta-600/90 text-center font-mono text-[9px] font-extrabold uppercase tracking-wider text-gold-100 shadow-lg"
              >
                <span>KOTTRAVAI</span>
                <span className="text-[11px] text-white">APPROVED</span>
                <span>SEALED</span>
              </motion.div>
            )}

            {!isSampleMode && activeQuote.pdf_url && shareToken && (
              <a
                href={apiUrl(`/api/quotes/shared/${shareToken}/pdf`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-terracotta-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-terracotta-600"
              >
                <FileDown className="h-4 w-4" />
                Download Official PDF
              </a>
            )}
          </div>
        </div>

        {/* Animated Circular SVG ESG Impact Rings */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3.5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <svg viewBox="0 0 44 44" className="h-12 w-12 shrink-0 -rotate-90">
              <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="4" />
              <motion.circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="#34D399"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="113"
                initial={{ strokeDashoffset: 113 }}
                animate={{ strokeDashoffset: 18 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            </svg>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-emerald-100">
                <Leaf className="h-3.5 w-3.5" />
                Plastic Avoided (Est.)
              </div>
              <div className="font-mono text-xl font-extrabold">
                <AnimatedNumber
                  value={impact.total_plastic_avoided_kg || 0}
                  format={(v) => v.toFixed(1)}
                />{' '}
                kg
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <svg viewBox="0 0 44 44" className="h-12 w-12 shrink-0 -rotate-90">
              <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="4" />
              <motion.circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="#E2B45A"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="113"
                initial={{ strokeDashoffset: 113 }}
                animate={{ strokeDashoffset: 14 }}
                transition={{ duration: 0.9, delay: 0.1, ease: 'easeOut' }}
              />
            </svg>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-emerald-100">
                <Award className="h-3.5 w-3.5" />
                Artisan Hours (Est.)
              </div>
              <div className="font-mono text-xl font-extrabold">
                <AnimatedNumber
                  value={impact.total_artisan_hours || 0}
                  format={(v) => Math.round(v).toLocaleString('en-IN')}
                />{' '}
                hrs
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <svg viewBox="0 0 44 44" className="h-12 w-12 shrink-0 -rotate-90">
              <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="4" />
              <motion.circle
                cx="22"
                cy="22"
                r="18"
                fill="none"
                stroke="#F9E1D8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="113"
                initial={{ strokeDashoffset: 113 }}
                animate={{ strokeDashoffset: 28 }}
                transition={{ duration: 0.9, delay: 0.2, ease: 'easeOut' }}
              />
            </svg>
            <div>
              <div className="flex items-center gap-1 text-[11px] text-emerald-100">
                <Clock className="h-3.5 w-3.5" />
                Delivery Schedule
              </div>
              <div className="font-mono text-xl font-extrabold">
                {delivery.total_working_days || 0} working days
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Artisan Group Story Cards */}
      <section className="space-y-3">
        <h3 className="text-xl font-extrabold text-bark-900">
          Artisan Collectives Crafting Your Hampers
        </h3>
        <StaggerGrid className="grid gap-4 md:grid-cols-2">
          {artisanStories.map((group) => (
            <StaggerCard
              key={group.artisan_group}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-base font-extrabold text-forest-800">
                    <Users className="h-4 w-4 text-terracotta-600" />
                    {group.artisan_group}
                  </h4>
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-forest-700">
                    <MapPin className="h-3.5 w-3.5" />
                    {group.artisan_location}
                  </p>
                </div>
                <span className="rounded-full bg-forest-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-forest-800 ring-1 ring-forest-600/20">
                  Est. {Number((group.hours_per_hamper * activeQuote.quantity).toFixed(1))} hrs
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-bark-800">
                {group.artisan_story ||
                  'Handcrafted in small batches by skilled Tamil Nadu craftspeople using sustainable, plastic-free materials.'}
              </p>

              {group.live_status_note && (
                <div className="mt-2.5 rounded-xl border border-emerald-600/25 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-950">
                  <span className="font-bold text-emerald-800">Workshop Live Note:</span>{' '}
                  {group.live_status_note}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {group.items.map((name) => (
                  <span
                    key={name}
                    className="rounded-md bg-cream-50 px-2 py-0.5 text-[11px] font-semibold text-bark-900 ring-1 ring-stone-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </StaggerCard>
          ))}
        </StaggerGrid>
      </section>

      {/* Commercial & GST Summary + Client Approval */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="flex items-center gap-1.5 text-lg font-extrabold text-bark-900">
            <ShieldCheck className="h-5 w-5 text-forest-700" />
            Commercial &amp; GST Summary
          </h3>
          <div className="mt-3 space-y-2 text-xs">
            {Array.isArray(activeQuote.tiers) && activeQuote.tiers.length > 0 ? (
              activeQuote.tiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-stone-200 bg-cream-50/70 p-3"
                >
                  <div className="flex items-center justify-between font-bold text-bark-900">
                    <span>
                      Tier {idx + 1}: {tier.tier_label} ({tier.quantity} hampers · {tier.recipient_type})
                    </span>
                    <span className="font-mono text-terracotta-700">
                      {formatINR(tier.pricing?.grand_total_paise)}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-[11px] text-bark-700">
                    {(tier.items || []).map((item) => (
                      <div key={item.product_id || item.name} className="flex justify-between">
                        <span>
                          {item.name} (HSN {item.hsn} · GST {item.gst_rate}%)
                        </span>
                        <span className="font-mono font-semibold text-bark-900">
                          {formatINR(item.unit_price_paise)} / unit
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              (activeQuote.items || []).map((item) => (
                <div
                  key={item.product_id}
                  className="flex items-center justify-between rounded-xl bg-cream-50/70 px-3 py-2 ring-1 ring-stone-200"
                >
                  <div>
                    <span className="font-bold text-bark-900">{item.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-bark-700">
                      HSN {item.hsn} · GST {item.gst_rate}%
                    </span>
                  </div>
                  <span className="font-mono font-bold text-terracotta-700">
                    {formatINR(item.unit_price_paise)} / unit
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200">
              <span className="text-bark-700">Pre-Tax Unit</span>
              <div className="mt-0.5 font-mono text-sm font-bold text-bark-900">
                {formatINR(pricing.pre_tax_unit_paise)}
              </div>
            </div>
            <div className="rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200">
              <span className="text-bark-700">{pricing.tax_split?.type || 'GST'}</span>
              <div className="mt-0.5 font-mono text-sm font-bold text-bark-900">
                {formatINR(pricing.active_gst_paise)} / unit
              </div>
            </div>
            <div className="rounded-xl bg-terracotta-50 p-3 ring-1 ring-terracotta-500/30">
              <span className="text-terracotta-700">Grand Total ({activeQuote.quantity})</span>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-terracotta-700">
                {formatINR(pricing.grand_total_paise)}
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-bark-700">{pricing.gst_assumption_note}</p>

          {activeQuote.split_delivery?.split_recommended && (
            <div className="mt-3 rounded-xl border border-forest-600/25 bg-forest-50 p-3 text-xs text-forest-900">
              <strong>Split Delivery Plan ({activeQuote.split_delivery.total_requested_qty || activeQuote.quantity + activeQuote.split_delivery.remaining_qty} units total):</strong>{' '}
              Batch 1 = <span className="font-mono font-bold">{activeQuote.split_delivery.on_time_qty}</span> units in{' '}
              <span className="font-mono font-bold">{activeQuote.split_delivery.on_time_days}d</span> (
              {formatINR(activeQuote.split_delivery.batch1_total_paise ?? activeQuote.split_delivery.batch1_pricing?.grand_total_paise)}) + Batch 2 ={' '}
              <span className="font-mono font-bold">{activeQuote.split_delivery.remaining_qty}</span> units in{' '}
              <span className="font-mono font-bold">{activeQuote.split_delivery.remaining_days}d</span> (
              {formatINR(activeQuote.split_delivery.batch2_total_paise ?? activeQuote.split_delivery.batch2_pricing?.grand_total_paise)}) · Combined:{' '}
              <strong className="font-mono">{formatINR(activeQuote.split_delivery.combined_total_paise)}</strong>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm lg:col-span-5">
          <h3 className="text-lg font-extrabold text-bark-900">Stakeholder Quote Sign-Off</h3>
          <p className="mt-1 text-xs text-bark-700">
            Current Status: <strong className="text-forest-800">{activeQuote.status}</strong>
          </p>

          {!isSampleMode && activeQuote.logo_url && (
            <div className="mt-3 rounded-xl border border-stone-200 bg-cream-50 p-3">
              <span className="block text-[11px] font-semibold text-bark-700">
                Uploaded Brand Logo Proof:
              </span>
              <img
                src={activeQuote.logo_url}
                alt="Client branding logo"
                className="mt-1.5 max-h-14 object-contain"
              />
            </div>
          )}

          {isSampleMode ? (
            <div className="mt-4 rounded-xl border border-stone-200 bg-cream-50 p-4 text-xs text-bark-800">
              Once a real quote is released by Kottravai Admin, Finance &amp; Brand stakeholders can click <strong>Approve Quote</strong> or <strong>Request Revision</strong> directly from this QR Passport URL.
            </div>
          ) : canClientAct ? (
            <div className="mt-4 space-y-3">
              <MagneticButton
                type="button"
                disabled={submittingAction}
                onClick={() => handleClientAction('Approved')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 py-3 text-sm font-bold text-cream-50 shadow-sm hover:bg-forest-900"
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve Quote for PO &amp; Production
              </MagneticButton>

              <button
                type="button"
                onClick={() => setShowRevisionBox((v) => !v)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-terracotta-500/40 bg-terracotta-50 px-4 py-2.5 text-xs font-bold text-terracotta-800 hover:bg-terracotta-100"
              >
                <MessageSquare className="h-4 w-4" />
                Request Revision
              </button>

              {showRevisionBox && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={3}
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    placeholder="Specify requested item, budget, or branding adjustments..."
                    className="w-full rounded-xl border border-stone-200 bg-cream-50/40 p-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={submittingAction || !revisionNote.trim()}
                    onClick={() => handleClientAction('Revision Requested')}
                    className="rounded-lg bg-terracotta-600 px-4 py-2 text-xs font-bold text-white hover:bg-terracotta-700 disabled:opacity-50"
                  >
                    Submit Revision Request
                  </button>
                </div>
              )}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-4 rounded-xl border border-emerald-600/30 bg-emerald-50 p-4 text-xs text-emerald-950"
            >
              {activeQuote.status === 'Draft' ? (
                'This quote is currently a Draft. Once released by Kottravai Admin, Finance & Brand stakeholders can approve it here.'
              ) : (
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  Quote sign-off confirmed: "{activeQuote.status}".
                </div>
              )}
            </motion.div>
          )}

          {actionMessage && (
            <p className="mt-3 text-xs font-semibold text-forest-800">{actionMessage}</p>
          )}
        </div>
      </section>
    </div>
  );
}
