import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  Package,
  ShieldCheck,
  Award,
  Hammer,
  RefreshCw,
  Database,
  HardDrive,
  Search,
  Command,
  ArrowRight,
  CheckCircle2,
  X,
  Activity,
  ExternalLink,
  Cpu,
} from 'lucide-react';
import BuyerFlow from './components/BuyerFlow';
import {
  AnimatedCheckmark,
  ShimmerSkeleton,
  StepSlideTransition,
  ZAxisModalWrapper,
} from './components/MotionPrimitives';
import { apiUrl } from './utils/api';

const CatalogExplorer = React.lazy(() => import('./components/CatalogExplorer'));
const AdminPanel = React.lazy(() => import('./components/AdminPanel'));
const ImpactPassport = React.lazy(() => import('./components/ImpactPassport'));
const ArtisanPortal = React.lazy(() => import('./components/ArtisanPortal'));

const TRAIL_STAGES = [
  { id: 'brief', label: 'Brief Parsed' },
  { id: 'options', label: '3 Options Solved' },
  { id: 'customizer', label: 'Customized' },
  { id: 'draft', label: 'Draft Saved' },
  { id: 'released', label: 'Admin Released' },
  { id: 'approved', label: 'Client Approved' },
];

function extractImpactTokenFromPath() {
  const match = window.location.pathname.match(/^\/impact\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function TabFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-5">
      <div className="glass-obsidian rounded-2xl p-6 space-y-4">
        <ShimmerSkeleton className="h-6 w-56 rounded-lg" />
        <ShimmerSkeleton className="h-4 w-96 max-w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <ShimmerSkeleton className="h-56 rounded-2xl" />
        <ShimmerSkeleton className="h-56 rounded-2xl" />
        <ShimmerSkeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  );
}

export default function App() {
  const initialToken = extractImpactTokenFromPath();
  const [activeTab, setActiveTab] = useState(initialToken ? 'impact' : 'buyer');
  const [activeShareToken, setActiveShareToken] = useState(initialToken);
  const [latestQuoteMeta, setLatestQuoteMeta] = useState(null);

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [brandingOptions, setBrandingOptions] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  // Navigation & overlay drawers
  const [externalStep, setExternalStep] = useState(null);
  const [currentStage, setCurrentStage] = useState('brief');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);

  const loadWorkspaceData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    setCatalogError('');
    try {
      const [healthRes, prodRes] = await Promise.all([
        fetch(apiUrl('/api/health')),
        fetch(apiUrl('/api/products')),
      ]);

      if (healthRes.ok) {
        const hData = await healthRes.json();
        setHealth(hData);
      }

      if (!prodRes.ok) {
        throw new Error(`Catalog API returned ${prodRes.status}`);
      }

      const prodData = await prodRes.json();
      setProducts(prodData.products || []);
      setSettings(prodData.settings || null);
      setBrandingOptions(prodData.brandingOptions || []);
    } catch (err) {
      setCatalogError(err.message || 'Could not reach Kottravai API');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  // Browser back/forward deep link listener
  useEffect(() => {
    const onPopState = () => {
      const tok = extractImpactTokenFromPath();
      if (tok) {
        setActiveShareToken(tok);
        setActiveTab('impact');
      } else {
        setActiveTab((prev) => (prev === 'impact' ? 'buyer' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Ctrl+K / Cmd+K global listener
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setStatusDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateTab = useCallback((tabId, shareTokenOverride = null) => {
    setActiveTab(tabId);
    if (tabId === 'impact') {
      const tokenToUse = shareTokenOverride || activeShareToken;
      if (tokenToUse) {
        setActiveShareToken(tokenToUse);
        const targetPath = `/impact/${encodeURIComponent(tokenToUse)}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState({}, '', targetPath);
        }
      }
    } else if (window.location.pathname.startsWith('/impact/')) {
      window.history.pushState({}, '', '/');
    }
  }, [activeShareToken]);

  const handleOpenImpactPassport = useCallback((token) => {
    if (token) setActiveShareToken(token);
    navigateTab('impact', token);
  }, [navigateTab]);

  const handleQuoteCreated = useCallback((quote) => {
    if (!quote) return;
    setLatestQuoteMeta({
      _id: quote._id,
      quote_number: quote.quote_number,
      share_token: quote.share_token,
      status: quote.status,
      pdf_url: quote.pdf_url,
    });
    if (quote.share_token) setActiveShareToken(quote.share_token);
    setCurrentStage('draft');
  }, []);

  const handleQuoteReleased = useCallback((quote) => {
    if (!quote) return;
    setLatestQuoteMeta((prev) => ({
      ...(prev || {}),
      _id: quote._id,
      quote_number: quote.quote_number,
      share_token: quote.share_token || prev?.share_token,
      status: quote.status || 'Released',
      pdf_url: quote.pdf_url || prev?.pdf_url,
    }));
    if (quote.share_token) setActiveShareToken(quote.share_token);
    setCurrentStage('released');
  }, []);

  const handleQuoteApproved = useCallback((quote) => {
    if (!quote) return;
    setLatestQuoteMeta((prev) => ({
      ...(prev || {}),
      _id: quote._id,
      quote_number: quote.quote_number,
      share_token: quote.share_token || prev?.share_token,
      status: quote.status || 'Approved',
      pdf_url: quote.pdf_url || prev?.pdf_url,
    }));
    setCurrentStage('approved');
    loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  const handleStageChange = useCallback((stageId) => {
    setCurrentStage((prev) => {
      const prevIdx = TRAIL_STAGES.findIndex((s) => s.id === prev);
      const nextIdx = TRAIL_STAGES.findIndex((s) => s.id === stageId);
      if (prevIdx >= 3 && nextIdx < prevIdx) return prev;
      return stageId;
    });
  }, []);

  const navItems = useMemo(() => [
    { id: 'buyer', label: 'Buyer Studio', icon: Sparkles },
    { id: 'catalog', label: `Catalog (${products.length || 25})`, icon: Package },
    { id: 'artisan', label: 'Artisan Hub', icon: Hammer },
    { id: 'impact', label: 'Impact Passport', icon: Award },
    { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
  ], [products.length]);

  const commandActions = useMemo(() => {
    const base = [
      {
        id: 'go-buyer-1',
        group: 'Navigation',
        label: 'New AI Brief Intake',
        hint: 'Buyer Studio · Step 1',
        run: () => {
          navigateTab('buyer');
          setExternalStep(1);
        },
      },
      {
        id: 'go-catalog',
        group: 'Navigation',
        label: 'Browse Artisan Catalog & Netflix Shelves',
        hint: `${products.length || 25} handcrafted SKUs`,
        run: () => navigateTab('catalog'),
      },
      {
        id: 'go-artisan',
        group: 'Navigation',
        label: 'Open Tamil Nadu Artisan Cluster Hub',
        hint: 'Live loom & workshop capacity telemetry',
        run: () => navigateTab('artisan'),
      },
      {
        id: 'go-impact',
        group: 'Navigation',
        label: 'View Artisan Impact Passport',
        hint: activeShareToken ? `Token ${activeShareToken.slice(0, 8)}...` : 'Certificate Preview',
        run: () => navigateTab('impact'),
      },
      {
        id: 'go-admin',
        group: 'Navigation',
        label: 'Open Admin Gatekeeper & Order Queue',
        hint: 'Release quotes, edit slabs & GST rules',
        run: () => navigateTab('admin'),
      },
      {
        id: 'sync-cloud',
        group: 'Telemetry',
        label: 'Refresh Cloud Telemetry & Catalog',
        hint: 'Re-ping MongoDB Atlas, AWS S3 & SKUs',
        run: () => loadWorkspaceData(true),
      },
    ];
    if (latestQuoteMeta?.share_token) {
      base.unshift({
        id: 'open-latest-passport',
        group: 'Active Quote',
        label: `Open Passport for ${latestQuoteMeta.quote_number || 'Latest Quote'}`,
        hint: `Status: ${latestQuoteMeta.status || 'Draft'}`,
        run: () => handleOpenImpactPassport(latestQuoteMeta.share_token),
      });
    }
    const q = cmdQuery.trim().toLowerCase();
    return q
      ? base.filter((a) => `${a.label} ${a.hint} ${a.group}`.toLowerCase().includes(q))
      : base;
  }, [
    products.length,
    activeShareToken,
    latestQuoteMeta,
    cmdQuery,
    navigateTab,
    loadWorkspaceData,
    handleOpenImpactPassport,
  ]);

  const currentStageIndex = Math.max(
    0,
    TRAIL_STAGES.findIndex((s) => s.id === currentStage)
  );
  const mongoOk = Boolean(health?.mongodb?.connected);
  const s3Mode = health?.storage?.mode === 's3';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#060A08] text-zinc-100">
        {/* Z-Axis Shell scales back smoothly when modal / palette opens */}
        <ZAxisModalWrapper isModalOpen={cmdOpen || statusDrawerOpen}>
          {/* Tier 1: Cinema Glass Navbar */}
          <header className="sticky top-0 z-40 border-b border-white/10 bg-[#060A08]/85 backdrop-blur-xl">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 h-[68px] flex items-center justify-between gap-3">
              {/* Brand */}
              <button
                type="button"
                onClick={() => navigateTab('buyer')}
                className="flex items-center gap-3 text-left group shrink-0"
              >
                <div className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/20 via-emerald-900/40 to-amber-500/20 border border-emerald-400/30 flex items-center justify-center shadow-emeraldGlow group-hover:scale-105 transition-transform">
                  <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
                    <path
                      d="M16 4C11 9.5 8 14.5 8 19.2C8 23.8 11.6 27.5 16 27.5C20.4 27.5 24 23.8 24 19.2C24 14.5 21 9.5 16 4Z"
                      stroke="#10B981"
                      strokeWidth="1.8"
                      fill="rgba(16,185,129,0.16)"
                    />
                    <path
                      d="M16 9V25M16 16L20.5 12.5M16 19.5L11.8 16"
                      stroke="#E5B567"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <div className="leading-tight">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-bold tracking-tight text-white">
                      Kottravai
                    </span>
                    <span className="hidden sm:inline-flex items-center rounded-full border border-champagne-400/30 bg-champagne-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-champagne-300">
                      CraftIQ
                    </span>
                  </div>
                  <p className="hidden md:block text-[11px] text-zinc-400">
                    Enterprise Sustainable Gifting AI
                  </p>
                </div>
              </button>

              {/* Center: Magic Pill Nav */}
              <nav className="hidden lg:flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateTab(item.id)}
                      className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                        active ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="magicNavPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-gradient-to-r from-emerald-600/35 to-emerald-500/20 border border-emerald-400/40 shadow-[0_0_20px_-4px_rgba(16,185,129,0.55)]"
                        />
                      )}
                      <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? 'text-emerald-300' : ''}`} />
                      <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                      {active && (
                        <motion.span
                          layoutId="magicNavUnderline"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 h-[2px] w-7 rounded-full bg-emerald-400"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Right: Cmd+K + Telemetry Pill */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setCmdOpen(true)}
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 transition-colors"
                >
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <span className="text-zinc-400">Quick Jump</span>
                  <kbd className="inline-flex items-center gap-0.5 rounded bg-black/50 border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                    <Command className="h-2.5 w-2.5" />K
                  </kbd>
                </button>

                <button
                  type="button"
                  onClick={() => setStatusDrawerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] hover:border-emerald-400/40 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors"
                >
                  <span className="relative flex h-2 w-2">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        mongoOk ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        mongoOk ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  </span>
                  <span className="hidden md:inline font-mono text-[11px]">
                    {mongoOk ? 'Atlas' : 'Offline'} · {s3Mode ? 'S3' : 'Local'}
                  </span>
                  <span className="md:hidden font-mono text-[11px]">Live</span>
                </button>
              </div>
            </div>

            {/* Mobile horizontal nav row */}
            <div className="lg:hidden border-t border-white/5 px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTab(item.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/[0.03] border-white/10 text-zinc-400'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tier 2: Persistent Active Quote Trail Ribbon */}
            <div className="border-t border-white/5 bg-[#080F0C]/90">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-2 shrink-0">
                  <Activity className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Quote Trail
                  </span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  {TRAIL_STAGES.map((stage, idx) => {
                    const isCompleted = idx < currentStageIndex;
                    const isCurrent = idx === currentStageIndex;
                    return (
                      <React.Fragment key={stage.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (stage.id === 'brief') {
                              navigateTab('buyer');
                              setExternalStep(1);
                            } else if (stage.id === 'options') {
                              navigateTab('buyer');
                              setExternalStep(3);
                            } else if (stage.id === 'customizer') {
                              navigateTab('buyer');
                              setExternalStep(4);
                            } else if (stage.id === 'draft' || stage.id === 'released') {
                              navigateTab('admin');
                            } else if (stage.id === 'approved') {
                              navigateTab('impact');
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-all ${
                            isCurrent
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 shadow-[0_0_12px_-3px_rgba(16,185,129,0.5)]'
                              : isCompleted
                              ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400'
                              : 'border-white/5 bg-white/[0.02] text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {isCompleted ? (
                            <AnimatedCheckmark className="h-3 w-3 text-emerald-400" strokeWidth={2.8} />
                          ) : (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isCurrent ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'
                              }`}
                            />
                          )}
                          <span className="whitespace-nowrap">{stage.label}</span>
                        </button>
                        {idx < TRAIL_STAGES.length - 1 && (
                          <span
                            className={`hidden sm:inline-block h-px w-3 ${
                              isCompleted ? 'bg-emerald-500/50' : 'bg-white/10'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {latestQuoteMeta?.quote_number && (
                  <div className="hidden md:flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-champagne-300 bg-champagne-500/10 border border-champagne-400/25 px-2.5 py-0.5 rounded-full">
                      {latestQuoteMeta.quote_number} · {latestQuoteMeta.status}
                    </span>
                    {latestQuoteMeta.share_token && (
                      <button
                        type="button"
                        onClick={() => handleOpenImpactPassport(latestQuoteMeta.share_token)}
                        className="inline-flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
                      >
                        Passport <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Stage */}
          <main className="flex-1">
            {catalogError && (
              <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6">
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
                  <span>API Warning: {catalogError}</span>
                  <button
                    type="button"
                    onClick={() => loadWorkspaceData(true)}
                    className="rounded-lg border border-rose-400/40 px-3 py-1 font-semibold hover:bg-rose-500/20"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            <StepSlideTransition stepKey={activeTab}>
              {activeTab === 'buyer' && (
                <BuyerFlow
                  products={products}
                  settings={settings}
                  externalStep={externalStep}
                  onExternalStepHandled={() => setExternalStep(null)}
                  onStageChange={handleStageChange}
                  onQuoteCreated={handleQuoteCreated}
                  onOpenAdmin={() => navigateTab('admin')}
                />
              )}

              {activeTab === 'catalog' && (
                <Suspense fallback={<TabFallback />}>
                  <CatalogExplorer
                    products={products}
                    settings={settings}
                    brandingOptions={brandingOptions}
                    loading={loading}
                    catalogError={catalogError}
                  />
                </Suspense>
              )}

              {activeTab === 'artisan' && (
                <Suspense fallback={<TabFallback />}>
                  <ArtisanPortal onDataUpdated={() => loadWorkspaceData(true)} />
                </Suspense>
              )}

              {activeTab === 'impact' && (
                <Suspense fallback={<TabFallback />}>
                  <ImpactPassport
                    shareToken={activeShareToken}
                    onQuoteApproved={handleQuoteApproved}
                    onOpenToken={handleOpenImpactPassport}
                    onStartBrief={() => {
                      navigateTab('buyer');
                      setExternalStep(1);
                    }}
                  />
                </Suspense>
              )}

              {activeTab === 'admin' && (
                <Suspense fallback={<TabFallback />}>
                  <AdminPanel
                    products={products}
                    settings={settings}
                    brandingOptions={brandingOptions}
                    onDataUpdated={() => loadWorkspaceData(true)}
                    onQuoteReleased={handleQuoteReleased}
                    onOpenImpactPassport={handleOpenImpactPassport}
                  />
                </Suspense>
              )}
            </StepSlideTransition>
          </main>

          {/* Subtle Luxury Footer */}
          <footer className="border-t border-white/10 bg-[#050807] py-6 mt-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>
                  <strong className="text-zinc-200">Kottravai CraftIQ</strong> · AI reads the brief; deterministic paise math guarantees every quote.
                </span>
              </div>
              <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-500">
                <span>Tamil Nadu Artisan Clusters</span>
                <span>·</span>
                <span>ISAII INNOVEX &apos;26 (CS-04)</span>
              </div>
            </div>
          </footer>
        </ZAxisModalWrapper>

        {/* Cmd+K Command Palette Overlay */}
        <AnimatePresence>
          {cmdOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCmdOpen(false)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-start justify-center pt-20 px-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#0C1410]/95 shadow-2xl overflow-hidden"
              >
                <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
                  <Search className="h-4 w-4 text-emerald-400" />
                  <input
                    autoFocus
                    type="text"
                    value={cmdQuery}
                    onChange={(e) => setCmdQuery(e.target.value)}
                    placeholder="Jump to studio, catalog shelves, artisan clusters, or admin..."
                    className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCmdOpen(false)}
                    className="rounded-lg p-1 text-zinc-400 hover:text-white hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                  {commandActions.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-zinc-500">
                      No matching commands.
                    </p>
                  ) : (
                    commandActions.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          act.run();
                          setCmdOpen(false);
                          setCmdQuery('');
                        }}
                        className="w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left hover:bg-emerald-500/15 border border-transparent hover:border-emerald-400/25 transition-colors group"
                      >
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                            {act.group}
                          </span>
                          <p className="text-sm font-medium text-zinc-100 group-hover:text-white">
                            {act.label}
                          </p>
                          <p className="text-xs text-zinc-400">{act.hint}</p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-zinc-500 group-hover:text-emerald-300 group-hover:translate-x-0.5 transition-all" />
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Cloud Telemetry Status Drawer */}
        <AnimatePresence>
          {statusDrawerOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setStatusDrawerOpen(false)}
              className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex justify-end"
            >
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md h-full border-l border-white/15 bg-[#0A110E] p-6 overflow-y-auto space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                      Infrastructure Telemetry
                    </span>
                    <h3 className="font-display text-xl font-bold text-white">
                      Cloud &amp; Engine Status
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusDrawerOpen(false)}
                    className="rounded-xl p-2 bg-white/5 hover:bg-white/10 text-zinc-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Database className="h-5 w-5 text-emerald-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">MongoDB Atlas</p>
                        <p className="text-xs text-zinc-400 font-mono">
                          {health?.mongodb?.dbName || 'kottravai_gifting'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        mongoOk
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {mongoOk ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <HardDrive className="h-5 w-5 text-champagne-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Object Storage</p>
                        <p className="text-xs text-zinc-400 font-mono">
                          {s3Mode ? 'AWS S3 (On-Demand Pre-Signed)' : 'Local /uploads Fallback'}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full px-2.5 py-1 text-[11px] font-semibold bg-champagne-500/15 text-champagne-300 border border-champagne-400/30 uppercase">
                      {health?.storage?.mode || 'local'}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Cpu className="h-5 w-5 text-emerald-400" />
                      <div>
                        <p className="text-sm font-semibold text-white">Deterministic Solver</p>
                        <p className="text-xs text-zinc-400">
                          Integer-paise GST, Capacity &amp; Split Engine
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-emerald-300">
                      {products.length} SKUs
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => loadWorkspaceData(true)}
                  disabled={refreshing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-semibold py-2.5 text-sm transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Refreshing Telemetry...' : 'Refresh Live Telemetry'}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
