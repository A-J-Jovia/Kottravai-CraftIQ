import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Database,
  Factory,
  HardDrive,
  LayoutGrid,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import BuyerFlow from './components/BuyerFlow';
import CatalogExplorer from './components/CatalogExplorer';
import { StepSlideTransition } from './components/MotionPrimitives';

const AdminPanel = lazy(() => import('./components/AdminPanel'));
const ImpactPassport = lazy(() => import('./components/ImpactPassport'));
const ArtisanPortal = lazy(() => import('./components/ArtisanPortal'));

const API_BASE = import.meta.env.VITE_API_URL || '';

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
    <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="#1B4534" />
      <path
        d="M18 8 C24 8, 27 14, 18 26 C9 14, 12 8, 18 8 Z"
        fill="#C45C3E"
      />
      <path
        d="M18 11 C21 13, 21 20, 18 25 C15 20, 15 13, 18 11 Z"
        fill="#FAF5EC"
        opacity="0.9"
      />
      <circle cx="18" cy="28.5" r="1.5" fill="#F9E1D8" />
    </svg>
  );
}

export default function App() {
  const initialRoute = parseLocationRoute();
  const [activeView, setActiveView] = useState(initialRoute.view);
  const [impactQuoteId, setImpactQuoteId] = useState(initialRoute.impactId);

  const [health, setHealth] = useState(null);
  const [healthError, setHealthError] = useState('');
  const [healthPopoverOpen, setHealthPopoverOpen] = useState(false);

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [brandingOptions, setBrandingOptions] = useState([]);
  const [latestShareToken, setLatestShareToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocationRoute();
      setActiveView(next.view);
      setImpactQuoteId(next.impactId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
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
        fetch(`${API_BASE}/api/health`),
        fetch(`${API_BASE}/api/products`),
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

  const isHealthy = Boolean(health?.mongodb?.connected);

  return (
    <div className="min-h-screen bg-cream-100 text-bark-900">
      {/* Single-Row 68px Sticky Glassmorphic Header */}
      <header className="sticky top-0 z-40 h-[68px] border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: Emblem + Wordmark + Pill */}
          <button
            type="button"
            onClick={() => navigateTo('buyer')}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <KottravaiEmblem />
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-bark-900">
                Kottravai
              </span>
              <span className="hidden rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-bold text-forest-800 ring-1 ring-forest-600/20 sm:inline-block">
                Enterprise Gifting AI
              </span>
            </div>
          </button>

          {/* Center: Single-Row Segmented Navigation with layoutId */}
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-1 overflow-x-auto rounded-full border border-stone-200/80 bg-cream-100/90 p-1"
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
                        item.id === 'impact' ? 'bg-terracotta-600' : 'bg-forest-800'
                      }`}
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Compact Health Pill with Animated Hover Popover */}
          <div
            className="relative shrink-0"
            onMouseEnter={() => setHealthPopoverOpen(true)}
            onMouseLeave={() => setHealthPopoverOpen(false)}
          >
            <button
              type="button"
              onClick={() => setHealthPopoverOpen((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                isHealthy
                  ? 'border-emerald-600/25 bg-emerald-50 text-emerald-950'
                  : 'border-terracotta-500/40 bg-terracotta-50 text-terracotta-900'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isHealthy ? 'animate-pulse bg-emerald-500' : 'bg-terracotta-600'
                }`}
              />
              <span className="hidden md:inline">
                {isHealthy ? 'Engine Live' : 'Reconnecting'} •{' '}
                <span className="font-mono">{products.length} SKUs</span>
              </span>
              <span className="md:hidden font-mono">{products.length}</span>
            </button>

            <AnimatePresence>
              {healthPopoverOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-xl"
                >
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                    <span className="font-bold text-bark-900">System Diagnostics</span>
                    <button
                      type="button"
                      onClick={loadDashboard}
                      className="inline-flex items-center gap-1 rounded-lg bg-cream-100 px-2 py-1 text-[11px] font-semibold text-bark-800 hover:bg-cream-200"
                    >
                      <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-bark-700">
                        <Database className="h-3.5 w-3.5 text-forest-700" />
                        MongoDB
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          isHealthy ? 'text-emerald-700' : 'text-terracotta-600'
                        }`}
                      >
                        {health?.mongodb?.state || (healthError ? 'error' : 'checking')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-bark-700">
                        <HardDrive className="h-3.5 w-3.5 text-terracotta-600" />
                        Storage Mode
                      </span>
                      <span className="font-mono font-semibold text-bark-900">
                        {health?.storage?.mode === 's3' ? 'AWS S3' : 'Local Disk'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-bark-700">Artisan Collectives</span>
                      <span className="font-mono font-semibold text-bark-900">
                        {totalArtisanGroups} TN groups
                      </span>
                    </div>

                    {healthError && (
                      <p className="rounded-lg bg-terracotta-50 p-2 text-[11px] text-terracotta-700">
                        {healthError}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <StepSlideTransition stepKey={`view-${activeView}`}>
          {activeView === 'buyer' && (
            <BuyerFlow
              products={products}
              settings={settings}
              onQuoteCreated={(q) => setLatestShareToken(q.share_token)}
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
