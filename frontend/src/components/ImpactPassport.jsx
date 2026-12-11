import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Download,
  Leaf,
  Clock,
  QrCode,
  Sparkles,
  ArrowRight,
  MapPin,
  Search,
  RotateCcw,
  Split,
  Users,
} from 'lucide-react';
import { apiUrl } from '../utils/api';
import {
  AnimatedCheckmark,
  AnimatedNumber,
  MagneticButton,
  MaskedTextReveal,
  SpotlightCard,
  ShimmerSkeleton,
} from './MotionPrimitives';

const SAMPLE_CERTIFICATE_QUOTE = {
  _id: 'sample-passport-preview',
  quote_number: 'KT-SAMPLE-2026',
  version: 1,
  status: 'Released',
  client_name: 'Sample TechCorp India Pvt. Ltd.',
  recipient_type: 'employee',
  quantity: 375,
  delivery_estimate: {
    total_working_days: 18,
    working_days_note: 'Calculated in working days (excluding Sundays & public holidays)',
  },
  pricing_breakdown: {
    pre_tax_unit_paise: 133000,
    bundled_gst_rate: 5,
    bundled_gst_paise: 6650,
    final_unit_paise: 139650,
    grand_total_paise: 52368750,
    tax_split: { type: 'IGST', igst_paise: 6650, cgst_paise: 0, sgst_paise: 0 },
  },
  impact_summary: {
    estimated_plastic_avoided_kg: 258.8,
    estimated_artisan_hours: 3375,
    disclaimer: 'Estimated ESG impact figures derived from Kottravai product impact factors.',
  },
  items: [
    {
      name: 'Handcrafted Brass & Copper Flask',
      artisan_group: 'Kumbakonam Metal Crafters',
      artisan_location: 'Kumbakonam, Tamil Nadu',
      artisan_story:
        'Forged using traditional sand-casting & hammering techniques passed down across four generations of Kumbakonam women artisans.',
      live_status_note: 'Batch polishing underway at Kumbakonam workshop.',
      gst_rate: 5,
      hsn: '7419',
      unit_price_paise: 54000,
    },
    {
      name: 'Upcycled Banana Fiber Desk Organizer',
      artisan_group: 'Madurai Women Weavers',
      artisan_location: 'Madurai, Tamil Nadu',
      artisan_story:
        'Woven from agricultural banana stem waste collected around Madurai farms, converting crop residue into durable workspace organizers.',
      gst_rate: 5,
      hsn: '4602',
      unit_price_paise: 32000,
    },
    {
      name: 'Seed Paper & Cork Executive Journal',
      artisan_group: 'Coimbatore Eco Print Collective',
      artisan_location: 'Coimbatore, Tamil Nadu',
      artisan_story:
        'Bound with natural cork bark and plantable basil-seed paper sheets crafted by women self-help collectives in Coimbatore.',
      gst_rate: 5,
      hsn: '4820',
      unit_price_paise: 18000,
    },
  ],
};

function formatINR(paise) {
  return (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function CircularESGRing({ value, max, label, unit, strokeColor = '#10B981' }) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0.15, Number(value || 0) / Math.max(1, max)));
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/45 p-4">
      <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="7"
          />
          <motion.circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - pct) }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        </svg>
        <span className="absolute font-mono text-xs font-bold text-white">
          <AnimatedNumber value={Number(value || 0)} format={(v) => v.toFixed(unit === 'kg' ? 1 : 0)} />
        </span>
      </div>
      <div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
          {label}
        </span>
        <p className="font-mono text-xl font-bold text-white mt-0.5">
          {Number(value || 0).toLocaleString('en-IN')} {unit}
        </p>
        <p className="text-[10px] text-zinc-400 mt-0.5">Estimated verified impact</p>
      </div>
    </div>
  );
}

export default function ImpactPassport({
  shareToken = null,
  onQuoteApproved,
  onOpenToken,
  onStartBrief,
}) {
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(Boolean(shareToken));
  const [error, setError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [clientNote, setClientNote] = useState('');
  const [acting, setActing] = useState(false);

  const loadPassport = useCallback(async (tok) => {
    if (!tok) {
      setQuote(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(apiUrl(`/api/quotes/shared/${encodeURIComponent(tok)}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Passport token not found');
      setQuote(data.quote);
    } catch (err) {
      setError(err.message);
      setQuote(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPassport(shareToken);
  }, [shareToken, loadPassport]);

  async function handleClientAction(action) {
    if (!shareToken || !quote) return;
    setActing(true);
    setError('');
    try {
      const res = await fetch(
        apiUrl(`/api/quotes/shared/${encodeURIComponent(shareToken)}/client-action`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, note: clientNote }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Client action failed');
      setQuote(data.quote);
      if (action === 'Approved') {
        onQuoteApproved?.(data.quote);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setActing(false);
    }
  }

  const isSample = !shareToken && !quote;
  const displayQuote = quote || SAMPLE_CERTIFICATE_QUOTE;

  const uniqueArtisanStories = [];
  const seenGroups = new Set();
  for (const item of displayQuote.items || []) {
    if (item.artisan_group && !seenGroups.has(item.artisan_group)) {
      seenGroups.add(item.artisan_group);
      uniqueArtisanStories.push(item);
    }
  }

  const isApproved = [
    'Approved',
    'PO Received',
    'Logo Proof Approved',
    'In Production',
    'Dispatched',
  ].includes(displayQuote.status);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 space-y-5">
        <ShimmerSkeleton className="h-44 rounded-3xl" />
        <ShimmerSkeleton className="h-64 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-7">
      {/* Sample Preview Notice + Token Finder */}
      <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs">
          <QrCode className="h-4 w-4 text-champagne-300 shrink-0" />
          <span className="text-zinc-300">
            {isSample
              ? 'Previewing Sample Impact Certificate. Release any Draft Quote in Admin Portal to unlock its live QR Passport.'
              : `Viewing Verified Quote Passport: ${displayQuote.quote_number}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Paste quote share_token..."
            className="rounded-xl border border-white/15 bg-black/50 px-3 py-1.5 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => manualToken.trim() && onOpenToken?.(manualToken.trim())}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200"
          >
            <Search className="h-3.5 w-3.5" /> Load
          </button>
          {isSample && onStartBrief && (
            <button
              type="button"
              onClick={onStartBrief}
              className="rounded-xl bg-champagne-400 hover:bg-champagne-300 text-obsidian-950 font-bold px-3 py-1.5 text-xs"
            >
              Create Brief
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Certificate Main Card */}
      <div className="relative overflow-hidden rounded-3xl border border-champagne-400/35 bg-gradient-to-br from-[#0F1B15] via-[#09110D] to-[#17130B] p-6 sm:p-10 shadow-obsidian space-y-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-champagne-500/15 blur-3xl" />

        {/* Header + Approved Wax Seal */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-white/10 pb-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne-400/35 bg-champagne-500/15 px-3 py-1 text-[11px] font-semibold text-champagne-200">
              <Award className="h-3.5 w-3.5" /> Kottravai Artisan Impact &amp; Approval Passport
            </span>
            <MaskedTextReveal>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-white">
                {displayQuote.client_name}
              </h1>
            </MaskedTextReveal>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-zinc-300">
              <span>{displayQuote.quote_number}</span>
              <span>·</span>
              <span>v{displayQuote.version || 1}</span>
              <span>·</span>
              <span>{displayQuote.quantity} Hampers</span>
              {displayQuote.batch_label && (
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-0.5 text-[10px] text-emerald-200">
                  {displayQuote.batch_label}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-3">
            {isApproved ? (
              <motion.div
                initial={{ scale: 1.4, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: -6, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="inline-flex items-center gap-2 rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 px-4 py-2 text-emerald-200 shadow-emeraldGlow"
              >
                <AnimatedCheckmark className="h-5 w-5 text-emerald-300" />
                <div className="leading-tight">
                  <span className="block text-[10px] font-mono uppercase tracking-widest">
                    Verified Seal
                  </span>
                  <span className="font-display text-sm font-bold">{displayQuote.status}</span>
                </div>
              </motion.div>
            ) : (
              <span className="rounded-full border border-champagne-400/40 bg-champagne-500/15 px-4 py-1.5 text-xs font-bold text-champagne-200">
                Status: {displayQuote.status}
              </span>
            )}

            {!isSample && displayQuote.pdf_url && (
              <a
                href={apiUrl(`/api/quotes/shared/${encodeURIComponent(shareToken)}/pdf`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" /> Download Official ₹ PDF
              </a>
            )}
          </div>
        </div>

        {/* Linked Split Batch Navigation */}
        {(displayQuote.split_delivery?.split_recommended || displayQuote.linked_batch_quote) && (
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-emerald-200">
              <Split className="h-4 w-4 shrink-0" />
              <span>
                Split-Delivery Order: Batch 1 ({displayQuote.split_delivery?.on_time_qty || displayQuote.quantity} units) &amp; Batch 2 ({displayQuote.split_delivery?.remaining_qty || displayQuote.linked_batch_quote?.quantity} units)
              </span>
            </div>
            {displayQuote.linked_batch_quote?.share_token && (
              <button
                type="button"
                onClick={() => onOpenToken?.(displayQuote.linked_batch_quote.share_token)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-black/40 px-3 py-1.5 font-semibold text-emerald-200"
              >
                View {displayQuote.linked_batch_quote.quote_number} <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {/* ESG Circular Rings & Commercial Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <CircularESGRing
            value={displayQuote.impact_summary?.estimated_plastic_avoided_kg || 0}
            max={400}
            label="Estimated Plastic Avoided"
            unit="kg"
            strokeColor="#10B981"
          />
          <CircularESGRing
            value={displayQuote.impact_summary?.estimated_artisan_hours || 0}
            max={5000}
            label="Artisan Work Supported"
            unit="hrs"
            strokeColor="#E5B567"
          />
          <div className="rounded-2xl border border-white/10 bg-black/45 p-4 flex flex-col justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                Commercial Summary
              </span>
              <p className="font-mono text-2xl font-bold text-champagne-300 mt-1">
                ₹{formatINR(displayQuote.pricing_breakdown?.grand_total_paise)}
              </p>
              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                ₹{formatINR(displayQuote.pricing_breakdown?.final_unit_paise)} / hamper (incl.{' '}
                {displayQuote.pricing_breakdown?.tax_split?.type || 'GST'})
              </p>
            </div>
            <p className="text-[11px] text-emerald-300 inline-flex items-center gap-1 pt-2 border-t border-white/10">
              <Clock className="h-3.5 w-3.5" />{' '}
              {displayQuote.delivery_estimate?.total_working_days || 18} working days lead time
            </p>
          </div>
        </div>

        {/* Multi-Tier Breakdown if applicable */}
        {Array.isArray(displayQuote.tiers) && displayQuote.tiers.length > 0 && (
          <div className="rounded-2xl border border-champagne-400/25 bg-black/35 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-champagne-300 flex items-center gap-2">
              <Users className="h-4 w-4" /> Multi-Recipient Tiers Included
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {displayQuote.tiers.map((t, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold text-white">{t.tier_label}</p>
                    <p className="text-zinc-400">
                      {t.quantity} hampers · {t.recipient_type}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-300">
                    ₹{formatINR(t.pricing?.grand_total_paise)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tamil Nadu Artisan Collectives Supported */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-champagne-300" />
            <h3 className="font-display text-lg font-bold text-white">
              Artisan Collectives Behind Your Order
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {uniqueArtisanStories.map((storyItem, idx) => (
              <SpotlightCard
                key={`${storyItem.artisan_group}-${idx}`}
                className="rounded-2xl border border-white/10 bg-black/45 p-4 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-champagne-300">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{storyItem.artisan_location}</span>
                </div>
                <h4 className="text-sm font-bold text-white">{storyItem.artisan_group}</h4>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {storyItem.artisan_story}
                </p>
                {storyItem.live_status_note && (
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-200">
                    <strong>Workshop Live Note:</strong> {storyItem.live_status_note}
                  </div>
                )}
              </SpotlightCard>
            ))}
          </div>
        </div>

        {/* Client Approval Action Console */}
        {!isSample && !isApproved && displayQuote.status !== 'Draft' && (
          <div className="rounded-2xl border border-emerald-400/35 bg-black/50 p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-white">Client Sign-Off &amp; Approval</h3>
              <p className="text-xs text-zinc-400">
                Approving this quote atomically reserves ready artisan stock for your order and initiates Batch 2 scheduling if applicable.
              </p>
            </div>
            <input
              type="text"
              value={clientNote}
              onChange={(e) => setClientNote(e.target.value)}
              placeholder="Optional approval PO note or revision request details..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <MagneticButton
                type="button"
                disabled={acting}
                onClick={() => handleClientAction('Approved')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 text-obsidian-950 font-bold px-5 py-2.5 text-xs shadow-emeraldGlow"
              >
                <CheckCircle2 className="h-4 w-4" />
                {acting ? 'Processing...' : 'Approve Quote & Reserve Stock'}
              </MagneticButton>
              <button
                type="button"
                disabled={acting}
                onClick={() => handleClientAction('Revision Requested')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-4 py-2.5 text-xs font-semibold text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Request Revision
              </button>
            </div>
          </div>
        )}

        <p className="text-[11px] text-zinc-500 flex items-center gap-1.5">
          <Leaf className="h-3.5 w-3.5 text-emerald-500" />
          {displayQuote.impact_summary?.disclaimer ||
            'ESG metrics are estimated impact projections calculated from verified product-level impact benchmarks.'}
        </p>
      </div>
    </div>
  );
}
