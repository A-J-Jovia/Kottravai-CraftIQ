import React, { useCallback, useEffect, useState } from 'react';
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
import { AnimatedCheckmark, ShimmerSkeleton } from './MotionPrimitives';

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
        <ShimmerSkeleton className="h-44 rounded-2xl" />
        <ShimmerSkeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 space-y-6">
      {/* Token Finder Bar */}
      <div className="rounded-xl border border-stone-200 bg-white p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-card">
        <div className="flex items-center gap-2.5 text-sm">
          <QrCode className="h-4 w-4 text-emerald-800 shrink-0" />
          <span className="text-gray-700">
            {isSample
              ? 'Previewing Sample Impact Certificate. Release a quote in Admin Portal to view its live QR Passport.'
              : `Verified Quote Passport: ${displayQuote.quote_number}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder="Paste quote share_token..."
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-mono text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => manualToken.trim() && onOpenToken?.(manualToken.trim())}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Search className="h-3.5 w-3.5" /> Load
          </button>
          {isSample && onStartBrief && (
            <button
              type="button"
              onClick={onStartBrief}
              className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-gray-800 font-semibold px-3 py-1.5 text-xs"
            >
              Start Brief
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Print-Ready White & Forest Certificate */}
      <div className="rounded-2xl border-2 border-emerald-900/20 bg-white p-6 sm:p-10 shadow-card space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-stone-200 pb-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              <Award className="h-3.5 w-3.5" /> Official Artisan Impact &amp; Approval Certificate
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-gray-900">
              {displayQuote.client_name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-gray-600">
              <span>{displayQuote.quote_number}</span>
              <span>·</span>
              <span>Version {displayQuote.version || 1}</span>
              <span>·</span>
              <span>{displayQuote.quantity} Hampers</span>
              {displayQuote.batch_label && (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-sans font-semibold text-emerald-800">
                  {displayQuote.batch_label}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-3">
            {isApproved ? (
              <div className="inline-flex items-center gap-2 rounded-xl border-2 border-emerald-800 bg-emerald-50 px-4 py-2 text-emerald-900">
                <AnimatedCheckmark className="h-5 w-5 text-emerald-700" />
                <div className="leading-tight">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider">
                    Verified Approval
                  </span>
                  <span className="text-sm font-bold">{displayQuote.status}</span>
                </div>
              </div>
            ) : (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-900">
                Status: {displayQuote.status}
              </span>
            )}

            {!isSample && displayQuote.pdf_url && (
              <a
                href={apiUrl(`/api/quotes/shared/${encodeURIComponent(shareToken)}/pdf`)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-4 py-2 text-xs font-semibold text-gray-800"
              >
                <Download className="h-3.5 w-3.5 text-emerald-800" /> Download Official ₹ PDF
              </a>
            )}
          </div>
        </div>

        {(displayQuote.split_delivery?.split_recommended || displayQuote.linked_batch_quote) && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2.5 text-emerald-950 font-medium">
              <Split className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>
                Split-Delivery Order: Batch 1 ({displayQuote.split_delivery?.on_time_qty || displayQuote.quantity} units) &amp; Batch 2 ({displayQuote.split_delivery?.remaining_qty || displayQuote.linked_batch_quote?.quantity} units)
              </span>
            </div>
            {displayQuote.linked_batch_quote?.share_token && (
              <button
                type="button"
                onClick={() => onOpenToken?.(displayQuote.linked_batch_quote.share_token)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900"
              >
                View {displayQuote.linked_batch_quote.quote_number} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        {/* 3 Clear ESG & Commercial Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <Leaf className="h-4 w-4" /> Estimated Plastic Avoided
            </span>
            <p className="font-mono text-2xl font-bold text-gray-900">
              {Number(displayQuote.impact_summary?.estimated_plastic_avoided_kg || 0).toLocaleString('en-IN')} kg
            </p>
            <p className="text-xs text-gray-500">From reusable &amp; plastic-free materials</p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <Sparkles className="h-4 w-4" /> Artisan Work Supported
            </span>
            <p className="font-mono text-2xl font-bold text-gray-900">
              {Number(displayQuote.impact_summary?.estimated_artisan_hours || 0).toLocaleString('en-IN')} hrs
            </p>
            <p className="text-xs text-gray-500">Across women-led Tamil Nadu collectives</p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-1">
            <span className="text-xs font-semibold text-gray-600 block">
              Total Order Value
            </span>
            <p className="font-mono text-2xl font-bold text-emerald-900">
              ₹{formatINR(displayQuote.pricing_breakdown?.grand_total_paise)}
            </p>
            <p className="text-xs text-gray-600 inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-emerald-700" />
              ₹{formatINR(displayQuote.pricing_breakdown?.final_unit_paise)}/u ·{' '}
              {displayQuote.delivery_estimate?.total_working_days || 18} working days
            </p>
          </div>
        </div>

        {Array.isArray(displayQuote.tiers) && displayQuote.tiers.length > 0 && (
          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-800" /> Multi-Recipient Tiers Included
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {displayQuote.tiers.map((t, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-stone-200 bg-white p-3.5 text-xs flex justify-between items-center"
                >
                  <div>
                    <p className="font-bold text-gray-900">{t.tier_label}</p>
                    <p className="text-gray-600">
                      {t.quantity} hampers · {t.recipient_type}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-800">
                    ₹{formatINR(t.pricing?.grand_total_paise)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Artisan Collectives Supported */}
        <div className="space-y-3">
          <h3 className="font-display text-lg font-bold text-gray-900">
            Artisan Collectives Behind Your Order
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {uniqueArtisanStories.map((storyItem, idx) => (
              <div
                key={`${storyItem.artisan_group}-${idx}`}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{storyItem.artisan_location}</span>
                </div>
                <h4 className="text-sm font-bold text-gray-900">{storyItem.artisan_group}</h4>
                <p className="text-xs text-gray-600 leading-relaxed">
                  {storyItem.artisan_story}
                </p>
                {storyItem.live_status_note && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                    <strong>Workshop Note:</strong> {storyItem.live_status_note}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Client Sign-Off */}
        {!isSample && !isApproved && displayQuote.status !== 'Draft' && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/60 p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-gray-900">Client Approval &amp; Sign-Off</h3>
              <p className="text-xs text-gray-600">
                Approving this quote atomically reserves artisan stock and schedules Batch 2 if split delivery is active.
              </p>
            </div>
            <input
              type="text"
              value={clientNote}
              onChange={(e) => setClientNote(e.target.value)}
              placeholder="Optional PO number or revision notes..."
              className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={acting}
                onClick={() => handleClientAction('Approved')}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-5 py-2.5 text-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                {acting ? 'Processing...' : 'Approve Quote'}
              </button>
              <button
                type="button"
                disabled={acting}
                onClick={() => handleClientAction('Revision Requested')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900"
              >
                <RotateCcw className="h-4 w-4" /> Request Revision
              </button>
            </div>
          </div>
        )}

        <p className="text-xs text-gray-500">
          {displayQuote.impact_summary?.disclaimer ||
            'ESG metrics are estimated impact projections calculated from product-level impact benchmarks.'}
        </p>
      </div>
    </div>
  );
}
