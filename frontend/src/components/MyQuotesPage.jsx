import React from 'react';
import {
  FileText,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Clock,
  Split,
  LogIn,
} from 'lucide-react';
import { apiUrl } from '../utils/api';

function formatINR(paise) {
  return (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function MyQuotesPage({
  buyerUser = null,
  quotes = [],
  loading = false,
  onRefresh,
  onOpenAuth,
  onStartNewQuote,
  onOpenImpactPassport,
}) {
  if (!buyerUser) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-card space-y-4">
          <div className="mx-auto h-12 w-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-gray-900">
            Sign In to View Your Corporate Quotes
          </h1>
          <p className="text-sm text-gray-600 max-w-md mx-auto">
            Access your saved Draft Quotes, released Proforma ₹ PDFs, linked Batch 2 split shipments, and approval milestones in one place.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-5 py-2.5 text-sm"
            >
              <LogIn className="h-4 w-4" /> Sign In / Create Account
            </button>
            <button
              type="button"
              onClick={onStartNewQuote}
              className="rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-gray-800 font-semibold px-5 py-2.5 text-sm"
            >
              Continue as Guest in Quote Studio
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <span className="text-xs font-semibold text-emerald-800">
            {buyerUser.company_name || buyerUser.name}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
            My Quotes &amp; Orders ({quotes.length})
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-gray-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onStartNewQuote}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> New Quote
          </button>
        </div>
      </div>

      {quotes.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center space-y-3 shadow-card">
          <p className="text-base font-bold text-gray-900">No quotes saved for your account yet</p>
          <p className="text-sm text-gray-600 max-w-md mx-auto">
            Create your first corporate gifting brief in Quote Studio — any draft you save while signed in will appear here automatically.
          </p>
          <button
            type="button"
            onClick={onStartNewQuote}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Start Your First Quote
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.map((q) => (
            <div
              key={q._id}
              className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-card space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-gray-900">
                      {q.quote_number}
                    </span>
                    <span className="font-mono text-xs rounded bg-stone-100 px-2 py-0.5 text-gray-700">
                      v{q.version || 1}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        q.status === 'Draft'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : q.status === 'Cancelled'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      }`}
                    >
                      {q.status}
                    </span>
                    {q.batch_label && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                        <Split className="h-3 w-3 text-emerald-700" /> {q.batch_label}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-gray-900">
                    {q.client_name} · {q.quantity} Hampers
                  </h2>
                  <p className="text-xs text-gray-500 inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-emerald-700" />
                    {q.delivery_estimate?.total_working_days || 18} working days ·{' '}
                    {(q.items || []).map((i) => i.name).slice(0, 3).join(', ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-left sm:text-right mr-2">
                    <span className="text-xs text-gray-500 block">Grand Total</span>
                    <span className="font-mono text-lg font-bold text-emerald-800">
                      ₹{formatINR(q.pricing_breakdown?.grand_total_paise)}
                    </span>
                  </div>

                  {q.share_token && (
                    <button
                      type="button"
                      onClick={() => onOpenImpactPassport?.(q.share_token)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-gray-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-emerald-700" />
                      Impact Passport
                    </button>
                  )}

                  {q.pdf_url && q.share_token && (
                    <a
                      href={apiUrl(`/api/quotes/shared/${encodeURIComponent(q.share_token)}/pdf`)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <Download className="h-3.5 w-3.5" /> Official PDF
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
