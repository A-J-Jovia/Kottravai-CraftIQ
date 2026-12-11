import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Menu, X, RefreshCw } from 'lucide-react';
import BuyerFlow from './components/BuyerFlow';
import { ShimmerSkeleton } from './components/MotionPrimitives';
import { apiUrl } from './utils/api';

const CatalogExplorer = React.lazy(() => import('./components/CatalogExplorer'));
const AdminPanel = React.lazy(() => import('./components/AdminPanel'));
const ImpactPassport = React.lazy(() => import('./components/ImpactPassport'));
const ArtisanPortal = React.lazy(() => import('./components/ArtisanPortal'));

function extractImpactTokenFromPath() {
  const match = window.location.pathname.match(/^\/impact\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

const NAV_ITEMS = [
  { id: 'buyer', label: 'Quote Studio' },
  { id: 'catalog', label: 'Gift Catalog' },
  { id: 'artisan', label: 'Artisan Hub' },
  { id: 'impact', label: 'Impact Passport' },
  { id: 'admin', label: 'Admin Portal' },
];

function TabFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 space-y-5">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <ShimmerSkeleton className="h-6 w-56 rounded-lg" />
        <ShimmerSkeleton className="h-4 w-96 max-w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <ShimmerSkeleton className="h-60 rounded-2xl" />
        <ShimmerSkeleton className="h-60 rounded-2xl" />
        <ShimmerSkeleton className="h-60 rounded-2xl" />
      </div>
    </div>
  );
}

export default function App() {
  const initialToken = extractImpactTokenFromPath();
  const [activeTab, setActiveTab] = useState(initialToken ? 'impact' : 'buyer');
  const [activeShareToken, setActiveShareToken] = useState(initialToken);
  const [catalogCategoryJump, setCatalogCategoryJump] = useState('All');

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [brandingOptions, setBrandingOptions] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  const [externalStep, setExternalStep] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const navigateTab = useCallback(
    (tabId, shareTokenOverride = null) => {
      setActiveTab(tabId);
      setMobileMenuOpen(false);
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
    },
    [activeShareToken]
  );

  const handleOpenImpactPassport = useCallback(
    (token) => {
      if (token) setActiveShareToken(token);
      navigateTab('impact', token);
    },
    [navigateTab]
  );

  const handleQuoteCreated = useCallback((quote) => {
    if (quote?.share_token) setActiveShareToken(quote.share_token);
  }, []);

  const handleQuoteReleased = useCallback((quote) => {
    if (quote?.share_token) setActiveShareToken(quote.share_token);
  }, []);

  const handleQuoteApproved = useCallback(() => {
    loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  const handleBrowseCategory = useCallback(
    (cat) => {
      setCatalogCategoryJump(cat || 'All');
      navigateTab('catalog');
    },
    [navigateTab]
  );

  const mongoOk = Boolean(health?.mongodb?.connected);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-gray-900">
      {/* Top 32px Info Bar */}
      <div className="h-8 bg-[#EEF5F0] border-b border-stone-200 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl h-full flex items-center justify-between text-xs text-emerald-950">
          <span className="truncate font-medium">
            Handcrafted Sustainable Corporate Gifting · Verified Tamil Nadu Artisan Clusters
          </span>
          <button
            type="button"
            onClick={() => loadWorkspaceData(true)}
            className="hidden sm:inline-flex items-center gap-1.5 text-emerald-800 hover:text-emerald-950 font-medium shrink-0"
            title="Refresh live catalog & server health"
          >
            <span
              className={`h-2 w-2 rounded-full ${mongoOk ? 'bg-emerald-600' : 'bg-amber-500'}`}
            />
            <span>Live · {products.length || 25} SKUs</span>
            <RefreshCw className={`h-3 w-3 ml-0.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Single Clean 68px Main Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-stone-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-[68px] flex items-center justify-between gap-6">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigateTab('buyer')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="h-9 w-9 rounded-lg bg-emerald-900 flex items-center justify-center">
              <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
                <path
                  d="M16 5C11.5 10 8.5 14.5 8.5 19C8.5 23.4 11.9 27 16 27C20.1 27 23.5 23.4 23.5 19C23.5 14.5 20.5 10 16 5Z"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  fill="rgba(255,255,255,0.12)"
                />
                <path
                  d="M16 10V24M16 16L20 13M16 19.5L12 16"
                  stroke="#FDE68A"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <span className="font-display text-xl font-bold tracking-tight text-gray-900 block leading-none">
                Kottravai
              </span>
              <span className="text-[11px] font-medium text-emerald-800 block mt-0.5">
                CraftIQ Corporate Gifting
              </span>
            </div>
          </button>

          {/* Desktop Spaced Text Nav */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8 h-full">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`relative h-full inline-flex items-center text-sm font-semibold whitespace-nowrap transition-colors duration-150 ${
                    active ? 'text-emerald-900' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 inset-x-0 h-[3px] rounded-t bg-emerald-800" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center rounded-lg border border-stone-200 p-2 text-gray-700 hover:bg-stone-50"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`w-full text-left rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'text-gray-700 hover:bg-stone-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {catalogError && (
          <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6">
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
              <span>Notice: {catalogError}</span>
              <button
                type="button"
                onClick={() => loadWorkspaceData(true)}
                className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold hover:bg-red-50"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {activeTab === 'buyer' && (
          <BuyerFlow
            products={products}
            settings={settings}
            externalStep={externalStep}
            onExternalStepHandled={() => setExternalStep(null)}
            onQuoteCreated={handleQuoteCreated}
            onOpenAdmin={() => navigateTab('admin')}
            onBrowseCategory={handleBrowseCategory}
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
              initialCategory={catalogCategoryJump}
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
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-stone-200 bg-white py-6 mt-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <span>
            <strong className="text-gray-800">Kottravai CraftIQ</strong> · Women-Led Sustainable Corporate Gifting · Deterministic Pricing &amp; GST Engine
          </span>
          <span>Tamil Nadu Artisan Clusters · ISAII INNOVEX &apos;26</span>
        </div>
      </footer>
    </div>
  );
}
