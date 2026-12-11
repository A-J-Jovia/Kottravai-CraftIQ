import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Menu, X, RefreshCw, LogIn, LogOut, FileText } from 'lucide-react';
import HomePage from './components/HomePage';
import BuyerFlow from './components/BuyerFlow';
import BuyerAuthModal from './components/BuyerAuthModal';
import { apiUrl } from './utils/api';

const CatalogExplorer = React.lazy(() => import('./components/CatalogExplorer'));
const AdminPanel = React.lazy(() => import('./components/AdminPanel'));
const ImpactPassport = React.lazy(() => import('./components/ImpactPassport'));
const ArtisanPortal = React.lazy(() => import('./components/ArtisanPortal'));
const MyQuotesPage = React.lazy(() => import('./components/MyQuotesPage'));

function extractImpactTokenFromPath() {
  const match = window.location.pathname.match(/^\/impact\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function getInitialTabFromPath() {
  const p = window.location.pathname;
  if (p.startsWith('/impact/')) return 'impact';
  if (p === '/quote') return 'buyer';
  if (p === '/catalog') return 'catalog';
  if (p === '/artisan') return 'artisan';
  if (p === '/my-quotes') return 'my-quotes';
  if (p === '/admin') return 'admin';
  return 'home';
}

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'buyer', label: 'Quote Studio' },
  { id: 'catalog', label: 'Gift Catalog' },
  { id: 'artisan', label: 'Artisan Hub' },
  { id: 'impact', label: 'Impact Passport' },
  { id: 'admin', label: 'Admin Portal' },
];

function KottravaiMark({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none">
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
  );
}

function TabFallback() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-20 flex flex-col items-center justify-center text-center space-y-3">
      <div className="h-10 w-10 rounded-xl bg-emerald-900 flex items-center justify-center">
        <KottravaiMark className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-gray-800">Loading Kottravai CraftIQ...</p>
      <div className="w-44 h-1.5 rounded-full bg-stone-200 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-emerald-800 animate-pulse" />
      </div>
    </div>
  );
}

function BrandedSplashLoader({ slowLoad, onRetry }) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center px-6 text-center">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-8 shadow-card space-y-5">
        <div className="mx-auto h-12 w-12 rounded-xl bg-emerald-900 flex items-center justify-center">
          <KottravaiMark className="h-6 w-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-bold text-gray-900">
            Kottravai CraftIQ
          </h1>
          <p className="text-sm text-gray-600">
            Connecting to Tamil Nadu artisan catalog...
          </p>
        </div>

        <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden border border-stone-200">
          <div className="h-full w-2/3 rounded-full bg-emerald-800 animate-pulse" />
        </div>

        {slowLoad ? (
          <div className="space-y-2.5 pt-1">
            <p className="text-xs text-amber-800">
              Server is waking up from idle sleep. Hang tight or retry now.
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Retry Connection
            </button>
          </div>
        ) : (
          <p className="text-xs text-gray-400">
            Loading live stock, GST slabs &amp; craft clusters
          </p>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const initialToken = extractImpactTokenFromPath();
  const [activeTab, setActiveTab] = useState(getInitialTabFromPath);
  const [activeShareToken, setActiveShareToken] = useState(initialToken);
  const [catalogCategoryJump, setCatalogCategoryJump] = useState('All');

  const [products, setProducts] = useState([]);
  const [settings, setSettings] = useState(null);
  const [brandingOptions, setBrandingOptions] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [catalogError, setCatalogError] = useState('');

  const [externalStep, setExternalStep] = useState(null);
  const [initialBriefText, setInitialBriefText] = useState('');
  const [initialCustomizeProduct, setInitialCustomizeProduct] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Buyer Auth State (optional, zero gate on guests)
  const [buyerToken, setBuyerToken] = useState(
    () => sessionStorage.getItem('kottravai_buyer_token') || ''
  );
  const [buyerUser, setBuyerUser] = useState(null);
  const [myQuotes, setMyQuotes] = useState([]);
  const [loadingMyQuotes, setLoadingMyQuotes] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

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
      setSlowLoad(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspaceData(false);
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (!loading) return undefined;
    const timer = setTimeout(() => setSlowLoad(true), 10000);
    return () => clearTimeout(timer);
  }, [loading]);

  const loadBuyerSession = useCallback(async (tok) => {
    if (!tok) {
      setBuyerUser(null);
      setMyQuotes([]);
      return;
    }
    setLoadingMyQuotes(true);
    try {
      const [meRes, qRes] = await Promise.all([
        fetch(apiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${tok}` },
        }),
        fetch(apiUrl('/api/quotes/mine'), {
          headers: { Authorization: `Bearer ${tok}` },
        }),
      ]);
      if (meRes.status === 401 || qRes.status === 401) {
        sessionStorage.removeItem('kottravai_buyer_token');
        setBuyerToken('');
        setBuyerUser(null);
        setMyQuotes([]);
        return;
      }
      if (meRes.ok) {
        const meData = await meRes.json();
        setBuyerUser(meData.user);
      }
      if (qRes.ok) {
        const qData = await qRes.json();
        setMyQuotes(qData.quotes || []);
      }
    } catch {
      // Ignore silent session refresh failures
    } finally {
      setLoadingMyQuotes(false);
    }
  }, []);

  useEffect(() => {
    if (buyerToken) {
      loadBuyerSession(buyerToken);
    }
  }, [buyerToken, loadBuyerSession]);

  useEffect(() => {
    const onPopState = () => {
      const tok = extractImpactTokenFromPath();
      if (tok) setActiveShareToken(tok);
      setActiveTab(getInitialTabFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTab = useCallback(
    (tabId, shareTokenOverride = null) => {
      setActiveTab(tabId);
      setMobileMenuOpen(false);
      let nextPath = '/';
      if (tabId === 'buyer') nextPath = '/quote';
      else if (tabId === 'catalog') nextPath = '/catalog';
      else if (tabId === 'artisan') nextPath = '/artisan';
      else if (tabId === 'my-quotes') nextPath = '/my-quotes';
      else if (tabId === 'admin') nextPath = '/admin';
      else if (tabId === 'impact') {
        const tokenToUse = shareTokenOverride || activeShareToken;
        if (tokenToUse) {
          setActiveShareToken(tokenToUse);
          nextPath = `/impact/${encodeURIComponent(tokenToUse)}`;
        } else {
          nextPath = '/impact';
        }
      }

      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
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

  const handleQuoteCreated = useCallback(
    (quote) => {
      if (quote?.share_token) setActiveShareToken(quote.share_token);
      if (buyerToken) loadBuyerSession(buyerToken);
    },
    [buyerToken, loadBuyerSession]
  );

  const handleQuoteReleased = useCallback(
    (quote) => {
      if (quote?.share_token) setActiveShareToken(quote.share_token);
      if (buyerToken) loadBuyerSession(buyerToken);
    },
    [buyerToken, loadBuyerSession]
  );

  const handleQuoteApproved = useCallback(() => {
    loadWorkspaceData(false);
    if (buyerToken) loadBuyerSession(buyerToken);
  }, [loadWorkspaceData, buyerToken, loadBuyerSession]);

  const handleBrowseCategory = useCallback(
    (cat) => {
      setCatalogCategoryJump(cat || 'All');
      navigateTab('catalog');
    },
    [navigateTab]
  );

  const handleStartBriefPreset = useCallback(
    (briefText) => {
      setInitialBriefText(briefText);
      setExternalStep(1);
      navigateTab('buyer');
    },
    [navigateTab]
  );

  const handleCustomizeProduct = useCallback(
    (prod) => {
      setInitialCustomizeProduct(prod);
      navigateTab('buyer');
    },
    [navigateTab]
  );

  const handleBuyerLogout = useCallback(() => {
    sessionStorage.removeItem('kottravai_buyer_token');
    setBuyerToken('');
    setBuyerUser(null);
    setMyQuotes([]);
  }, []);

  if (loading && products.length === 0) {
    return (
      <BrandedSplashLoader
        slowLoad={slowLoad}
        onRetry={() => loadWorkspaceData(true)}
      />
    );
  }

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
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="h-9 w-9 rounded-lg bg-emerald-900 flex items-center justify-center">
              <KottravaiMark className="h-5 w-5" />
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
          <nav className="hidden lg:flex items-center gap-6 h-full">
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

          {/* Right Account / My Quotes Action */}
          <div className="flex items-center gap-2 shrink-0">
            {buyerUser ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateTab('my-quotes')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'my-quotes'
                      ? 'border-emerald-800 bg-emerald-900 text-white'
                      : 'border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>My Quotes ({myQuotes.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleBuyerLogout}
                  title={`Signed in as ${buyerUser.company_name || buyerUser.name} — Sign Out`}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-stone-50"
                >
                  <span className="max-w-[90px] truncate">{buyerUser.company_name || buyerUser.name}</span>
                  <LogOut className="h-3.5 w-3.5 text-gray-500" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:border-emerald-700 hover:text-emerald-900 px-3.5 py-2 text-xs font-semibold text-gray-800 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5 text-emerald-800" />
                <span>Sign In</span>
              </button>
            )}

            {/* Mobile Hamburger Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-stone-200 p-2 text-gray-700 hover:bg-stone-50"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`w-full text-left rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                    active ? 'bg-emerald-50 text-emerald-900' : 'text-gray-700 hover:bg-stone-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="pt-2 border-t border-stone-200">
              {buyerUser ? (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigateTab('my-quotes')}
                    className="flex-1 rounded-lg bg-emerald-50 px-3 py-2 text-left text-sm font-semibold text-emerald-900"
                  >
                    My Quotes ({myQuotes.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyerLogout}
                    className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-gray-700"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="w-full rounded-lg bg-emerald-900 py-2.5 text-sm font-semibold text-white"
                >
                  Sign In / Create Buyer Account
                </button>
              )}
            </div>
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

        {activeTab === 'home' && (
          <HomePage
            products={products}
            onOpenQuoteStudio={() => navigateTab('buyer')}
            onStartBriefPreset={handleStartBriefPreset}
            onOpenCatalog={handleBrowseCategory}
            onCustomizeProduct={handleCustomizeProduct}
          />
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
            buyerUser={buyerUser}
            buyerToken={buyerToken}
            initialBriefText={initialBriefText}
            onBriefConsumed={() => setInitialBriefText('')}
            initialCustomizeProduct={initialCustomizeProduct}
            onCustomizeConsumed={() => setInitialCustomizeProduct(null)}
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

        {activeTab === 'my-quotes' && (
          <Suspense fallback={<TabFallback />}>
            <MyQuotesPage
              buyerUser={buyerUser}
              quotes={myQuotes}
              loading={loadingMyQuotes}
              onRefresh={() => loadBuyerSession(buyerToken)}
              onOpenAuth={() => setAuthModalOpen(true)}
              onStartNewQuote={() => {
                setExternalStep(1);
                navigateTab('buyer');
              }}
              onOpenImpactPassport={handleOpenImpactPassport}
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

      <BuyerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(tok, usr) => {
          setBuyerToken(tok);
          setBuyerUser(usr);
          loadBuyerSession(tok);
        }}
      />
    </div>
  );
}
