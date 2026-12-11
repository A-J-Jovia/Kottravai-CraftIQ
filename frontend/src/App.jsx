import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Command,
  Database,
  Factory,
  HardDrive,
  LayoutGrid,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import BuyerFlow from './components/BuyerFlow';
import CatalogExplorer, { formatINR } from './components/CatalogExplorer';
import { StepSlideTransition } from './components/MotionPrimitives';
import { useToast } from './components/ToastProvider';
import { apiUrl } from './utils/api';

const AdminPanel = lazy(() => import('./components/AdminPanel'));
const ImpactPassport = lazy(() => import('./components/ImpactPassport'));
const ArtisanPortal = lazy(() => import('./components/ArtisanPortal'));

function parseLocationRoute() {
  const path = window.location.pathname || '/';
  const match = path.match(/^\/impact\/([a-zA-Z0-9_-]+)/);
  if (match) {
    return { view: 'impact', impactId: match[1] };
  }
  if (path === '/impact') {
    return { view: 'impact', impactId: null };
  }
  if (path === '/admin') {
    return { view: 'admin', impactId: null };
  }
  if (path === '/catalog') {
    return { view: 'catalog', impactId: null };
  }
  if (path === '/artisans') {
    return { view: 'artisans', impactId: null };
  }
  return { view: 'buyer', impactId: null };
}

function KottravaiEmblem() {
  return (
    <motion.svg
      whileHover={{ rotate: 6, scale: 1.06 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0 shadow-sm"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="kottravaiBadge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1B4534" />
          <stop offset="100%" stopColor="#0D261C" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="11" fill="url(#kottravaiBadge)" />
      <path d="M18 7.5 C24 7.5, 27 14, 18 26 C9 14, 12 7.5, 18 7.5 Z" fill="#C45C3E" />
      <path d="M18 11 C21 13, 21 20, 18 25 C15 20, 15 13, 18 11 Z" fill="#FAF5EC" opacity="0.92" />
      <circle cx="18" cy="28.8" r="1.6" fill="#E2B45A" />
    </motion.svg>
  );
}

const QUOTE_TRAIL_STAGES = [
  { id: 'brief', label: 'Brief Parsed', view: 'buyer', step: 2 },
  { id: 'options', label: '3 Options Solved', view: 'buyer', step: 3 },
  { id: 'customizer', label: 'Customized', view: 'buyer', step: 4 },
  { id: 'draft', label: 'Draft Saved', view: 'admin' },
  { id: 'released', label: 'Admin Released', view: 'impact' },
  { id: 'approved', label: 'Client Approved', view: 'impact' },
];

const STAGE_ORDER = ['brief', 'options', 'customizer', 'draft', 'released', 'approved'];

export default function App() {
  const initialRoute = parseLocationRoute();
  const { addToast } = useToast();

  const [activeView, setActiveView] = useState(initialRoute.view);
  const [impactQuoteId, setImpactQuoteId] = useState(initialRoute.impactId);

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [brandingOptions, setBrandingOptions] = useState([]);
  const [latestShareToken, setLatestShareToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Active Quote Journey Trail state
  const [trailStage, setTrailStage] = useState(null);
  const [activeQuoteNumber, setActiveQuoteNumber] = useState('');
  const [buyerExternalStep, setBuyerExternalStep] = useState(null);

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocationRoute();
      setActiveView(next.view);
      setImpactQuoteId(next.impactId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setStatusDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function navigateTo(view, shareToken = null) {
    setActiveView(view);
    if (view === 'impact') {
      const targetToken = shareToken || latestShareToken || null;
      setImpactQuoteId(targetToken);
      const nextPath = targetToken ? `/impact/${targetToken}` : '/impact';
      window.history.pushState({}, '', nextPath);
    } else if (view === 'admin') {
      window.history.pushState({}, '', '/admin');
    } else if (view === 'catalog') {
      window.history.pushState({}, '', '/catalog');
    } else if (view === 'artisans') {
      window.history.pushState({}, '', '/artisans');
    } else {
      window.history.pushState({}, '', '/');
    }
  }

  async function loadDashboard() {
    setLoading(true);
    setHealthError('');
    setCatalogError('');

    try {
      const [healthRes, productsRes] = await Promise.all([
        fetch(apiUrl('/api/health')),
        fetch(apiUrl('/api/products')),
      ]);

      if (!healthRes.ok) {
        throw new Error(`Health check returned HTTP ${healthRes.status}`);
      }
      const healthData = await healthRes.json();
      setHealth(healthData);

      if (!productsRes.ok) {
        throw new Error(`Products API returned HTTP ${productsRes.status}`);
      }
      const productsData = await productsRes.json();
      setProducts(productsData.products || []);
      setSettings(productsData.settings || null);
      setBrandingOptions(productsData.brandingOptions || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach backend API';
      if (!health) setHealthError(message);
      setCatalogError(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const totalArtisanGroups = useMemo(() => {
    return new Set(products.map((p) => p.artisan_group)).size;
  }, [products]);

  const navItems = [
    { id: 'buyer', label: 'Buyer Studio', icon: Wand2 },
    { id: 'catalog', label: `Catalog (${products.length})`, icon: LayoutGrid },
    { id: 'artisans', label: 'Artisan Hub', icon: Factory },
    { id: 'impact', label: 'Impact Passport', icon: QrCode },
    { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
  ];

  const cmdMatches = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    const quickNav = navItems.map((item) => ({
      type: 'view',
      id: item.id,
      title: `Go to ${item.label}`,
      subtitle: 'Workspace Screen',
      action: () => {
        if (item.id === 'impact') navigateTo('impact', impactQuoteId || latestShareToken);
        else navigateTo(item.id);
        setCmdOpen(false);
      },
    }));

    const skuItems = products.slice(0, 25).map((p) => ({
      type: 'sku',
      id: p._id,
      title: p.name,
      subtitle: `${p.category} · ${p.artisan_group} · ${formatINR(p.price_paise)}`,
      action: () => {
        navigateTo('catalog');
        setCmdOpen(false);
        addToast({
          title: `Opened Catalog`,
          message: `Use filter bar to inspect "${p.name}".`,
          variant: 'info',
        });
      },
    }));

    const all = [...quickNav, ...skuItems];
    if (!q) return all.slice(0, 8);
    return all
      .filter(
        (entry) =>
          entry.title.toLowerCase().includes(q) || entry.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [cmdQuery, products, impactQuoteId, latestShareToken]);

  const isHealthy = Boolean(health?.mongodb?.connected);
  const currentTrailIndex = trailStage ? STAGE_ORDER.indexOf(trailStage) : -1;

  function updateTrail(stage, meta = {}) {
    setTrailStage((prev) => {
      if (!prev) return stage;
      return STAGE_ORDER.indexOf(stage) >= STAGE_ORDER.indexOf(prev) ? stage : prev;
    });
    if (meta.quoteNumber) setActiveQuoteNumber(meta.quoteNumber);
    if (meta.shareToken) setLatestShareToken(meta.shareToken);
  }

  return (
    <div className="min-h-screen text-bark-900">
      {/* DUAL-TIER COMMAND HEADER */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 glass-surface shadow-sm">
        {/* Row 1: 68px Main Glass Navbar */}
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand Emblem & Editorial Title */}
          <button
            type="button"
            onClick={() => navigateTo('buyer')}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <KottravaiEmblem />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight text-bark-900">
                  Kottravai
                </span>
                <span className="hidden rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-gold-600 ring-1 ring-gold-500/30 sm:inline-block">
                  CraftIQ AI
                </span>
              </div>
              <span className="hidden text-[10px] font-medium text-bark-700 lg:block">
                Enterprise Handcrafted Gifting Engine
              </span>
            </div>
          </button>

          {/* Center Nav */}
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-1 overflow-x-auto rounded-full border border-stone-200/90 bg-cream-100/90 p-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.id === 'impact'
                      ? navigateTo('impact', impactQuoteId || latestShareToken)
                      : navigateTo(item.id)
                  }
                  className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active ? 'text-cream-50' : 'text-bark-800 hover:text-bark-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeNavPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 rounded-full shadow-sm ${
                        item.id === 'impact'
                          ? 'bg-terracotta-600'
                          : item.id === 'artisans'
                            ? 'bg-forest-700'
                            : 'bg-forest-800'
                      }`}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Cmd+K Palette Trigger & Cloud Status Drawer */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              title="Open Quick Command Palette (Ctrl+K)"
              className="hidden items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-bark-800 shadow-sm transition hover:border-terracotta-500/40 hover:bg-cream-50 md:inline-flex"
            >
              <Command className="h-3 w-3 text-terracotta-600" />
              <span>Quick Jump</span>
              <kbd className="rounded bg-cream-100 px-1.5 py-0.5 font-mono text-[9px] text-bark-700 ring-1 ring-stone-200">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setStatusDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                isHealthy
                  ? 'border-emerald-600/25 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                  : 'border-terracotta-500/40 bg-terracotta-50 text-terracotta-900'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isHealthy ? 'animate-pulse bg-emerald-500' : 'bg-terracotta-600'
                }`}
              />
              <span className="hidden lg:inline">
                {isHealthy ? 'Cloud Live' : 'Reconnecting'} •{' '}
                <span className="font-mono">{products.length} SKUs</span>
              </span>
              <span className="lg:hidden font-mono">{products.length}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Persistent Active Quote Trail Bar */}
        <AnimatePresence>
          {trailStage && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-stone-200/70 bg-forest-900 text-cream-50"
            >
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6 lg:px-8">
                <div className="flex items-center gap-2 overflow-x-auto">
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-gold-100 ring-1 ring-gold-400/30">
                    <Sparkles className="h-3 w-3 text-gold-400" />
                    {activeQuoteNumber || 'ACTIVE JOURNEY'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {QUOTE_TRAIL_STAGES.map((st, idx) => {
                      const done = currentTrailIndex >= idx;
                      const current = currentTrailIndex === idx;
                      return (
                        <React.Fragment key={st.id}>
                          <button
                            type="button"
                            disabled={!done}
                            onClick={() => {
                              if (!done) return;
                              if (st.step) setBuyerExternalStep(st.step);
                              navigateTo(st.view, latestShareToken);
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-semibold transition ${
                              current
                                ? 'bg-terracotta-500 text-white shadow-sm'
                                : done
                                  ? 'bg-emerald-800/80 text-emerald-100 hover:bg-emerald-700'
                                  : 'text-emerald-200/45'
                            }`}
                          >
                            {done && <CheckCircle2 className="h-2.5 w-2.5" />}
                            {st.label}
                          </button>
                          {idx < QUOTE_TRAIL_STAGES.length - 1 && (
                            <span className="text-emerald-200/35">→</span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {latestShareToken && (
                    <button
                      type="button"
                      onClick={() => navigateTo('impact', latestShareToken)}
                      className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-cream-50 hover:bg-white/25"
                    >
                      Open Passport
                      <ArrowRight className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* LIVE CLOUD TELEMETRY DRAWER */}
      <AnimatePresence>
        {statusDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setStatusDrawerOpen(false)}
            className="fixed inset-0 z-50 flex justify-end bg-bark-950/35 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-sm flex-col justify-between bg-white p-6 shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between border-b border-stone-200 pb-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-terracotta-600">
                      Infrastructure Telemetry
                    </span>
                    <h3 className="font-display text-xl font-bold text-bark-900">
                      Live System Diagnostics
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-bark-700 hover:bg-cream-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-cream-50/70 p-3.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-bark-800">
                      <Database className="h-4 w-4 text-forest-700" />
                      MongoDB Atlas
                    </span>
                    <span
                      className={`font-mono font-bold ${
                        isHealthy ? 'text-emerald-700' : 'text-terracotta-600'
                      }`}
                    >
                      {health?.mongodb?.state || (healthError ? 'error' : 'checking')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-cream-50/70 p-3.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-bark-800">
                      <HardDrive className="h-4 w-4 text-terracotta-600" />
                      Object Storage
                    </span>
                    <span className="font-mono font-bold text-bark-900">
                      {health?.storage?.mode === 's3' ? 'AWS S3 (Signed URLs)' : 'Local Disk'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-cream-50/70 p-3.5">
                    <span className="inline-flex items-center gap-2 font-semibold text-bark-800">
                      <Factory className="h-4 w-4 text-forest-700" />
                      Artisan Network
                    </span>
                    <span className="font-mono font-bold text-forest-800">
                      {totalArtisanGroups} TN Collectives · {products.length} SKUs
                    </span>
                  </div>

                  <div className="rounded-xl border border-forest-600/20 bg-forest-50 p-3.5 text-[11px] text-forest-900">
                    <strong>GST Engine Mode:</strong>{' '}
                    <span className="font-mono uppercase">{settings?.gst_mode || 'bundled'}</span> ·
                    Seller State: <strong>{settings?.seller_state || 'Tamil Nadu'}</strong>
                  </div>

                  {healthError && (
                    <p className="rounded-xl bg-terracotta-50 p-3 text-xs font-semibold text-terracotta-700">
                      {healthError}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={loadDashboard}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-800 py-2.5 text-xs font-bold text-cream-50 hover:bg-forest-900"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh Live Telemetry
              </button>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMMAND PALETTE (Cmd+K / Ctrl+K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCmdOpen(false)}
            className="fixed inset-0 z-50 flex items-start justify-center bg-bark-950/45 p-4 pt-20 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
            >
              <div className="flex items-center gap-2.5 border-b border-stone-200 px-4 py-3">
                <Search className="h-4 w-4 text-terracotta-600" />
                <input
                  autoFocus
                  type="text"
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Jump to workspace view or search 25 artisan SKUs..."
                  className="flex-1 text-sm text-bark-900 placeholder:text-bark-700/55 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="rounded-md bg-cream-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-bark-700"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto p-2">
                {cmdMatches.map((entry) => (
                  <button
                    key={`${entry.type}-${entry.id}`}
                    type="button"
                    onClick={entry.action}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-cream-100"
                  >
                    <div>
                      <div className="text-xs font-bold text-bark-900">{entry.title}</div>
                      <div className="text-[11px] text-bark-700">{entry.subtitle}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-terracotta-600" />
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <StepSlideTransition stepKey={`view-${activeView}`}>
          {activeView === 'buyer' && (
            <BuyerFlow
              products={products}
              settings={settings}
              externalStep={buyerExternalStep}
              onExternalStepHandled={() => setBuyerExternalStep(null)}
              onStageChange={(stage, meta) => updateTrail(stage, meta)}
              onQuoteCreated={(q) => {
                updateTrail('draft', {
                  quoteNumber: q.quote_number,
                  shareToken: q.share_token,
                });
              }}
              onOpenAdmin={() => navigateTo('admin')}
            />
          )}

          {activeView === 'catalog' && (
            <CatalogExplorer
              products={products}
              settings={settings}
              brandingOptions={brandingOptions}
              loading={loading}
              catalogError={catalogError}
            />
          )}

          {activeView === 'artisans' && (
            <Suspense
              fallback={
                <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-xs font-semibold text-bark-700">
                  Loading Tamil Nadu Artisan Hub...
                </div>
              }
            >
              <ArtisanPortal onDataUpdated={loadDashboard} />
            </Suspense>
          )}

          {activeView === 'admin' && (
            <Suspense
              fallback={
                <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-xs font-semibold text-bark-700">
                  Loading Kottravai Admin Gatekeeper...
                </div>
              }
            >
              <AdminPanel
                products={products}
                settings={settings}
                brandingOptions={brandingOptions}
                onDataUpdated={loadDashboard}
                onQuoteReleased={(q) =>
                  updateTrail('released', {
                    quoteNumber: q.quote_number,
                    shareToken: q.share_token,
                  })
                }
                onOpenImpactPassport={(token) => navigateTo('impact', token)}
              />
            </Suspense>
          )}

          {activeView === 'impact' && (
            <Suspense
              fallback={
                <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-xs font-semibold text-bark-700">
                  Loading Artisan Impact Passport...
                </div>
              }
            >
              <ImpactPassport
                shareToken={impactQuoteId}
                onQuoteApproved={(q) =>
                  updateTrail('approved', {
                    quoteNumber: q.quote_number,
                    shareToken: q.share_token,
                  })
                }
                onOpenToken={(token) => navigateTo('impact', token)}
                onStartBrief={() => navigateTo('buyer')}
              />
            </Suspense>
          )}
        </StepSlideTransition>
      </main>
    </div>
  );
}
