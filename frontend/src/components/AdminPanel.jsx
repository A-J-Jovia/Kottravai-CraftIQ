import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  LogOut,
  RefreshCw,
  FileText,
  Download,
  ExternalLink,
  AlertTriangle,
  Sliders,
  Plus,
  Save,
  Image as ImageIcon,
  Layers,
  X,
  CheckCircle2,
  Package,
  Truck,
  Sparkles,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';
import { AnimatedCheckmark, AnimatedNumber } from './MotionPrimitives';

const MILESTONE_STEPS = [
  'Approved',
  'PO Received',
  'Logo Proof Approved',
  'In Production',
  'Dispatched',
];

function formatINR(paise) {
  return (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AdminPanel({
  products = [],
  settings = null,
  brandingOptions = [],
  onDataUpdated,
  onQuoteReleased,
  onOpenImpactPassport,
}) {
  const { addToast } = useToast();
  const [adminToken, setAdminToken] = useState(
    () => sessionStorage.getItem('kottravai_admin_token') || ''
  );
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState('quotes');
  const [quotes, setQuotes] = useState([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);

  const [releasingId, setReleasingId] = useState('');
  const [gatekeeperErrorMap, setGatekeeperErrorMap] = useState({});
  const [priceEditsMap, setPriceEditsMap] = useState({});
  const [savingQuoteId, setSavingQuoteId] = useState('');

  const [settingsDraft, setSettingsDraft] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [brandingDrafts, setBrandingDrafts] = useState({});
  const [productDrafts, setProductDrafts] = useState({});
  const [uploadingPhotoId, setUploadingPhotoId] = useState('');

  const [slabProduct, setSlabProduct] = useState(null);
  const [slabsDraft, setSlabsDraft] = useState([]);
  const [loadingSlabs, setLoadingSlabs] = useState(false);
  const [savingSlabs, setSavingSlabs] = useState(false);

  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    category: 'Desk',
    description: '',
    price_rupees: '450',
    stock: '150',
    daily_capacity: '40',
    artisan_group: 'Madurai Women Weavers',
    artisan_location: 'Madurai, Tamil Nadu',
    artisan_story: 'Handcrafted sustainably by Tamil Nadu artisan collectives.',
    gst_rate: '5',
    hsn: '4602',
    size_units: '1',
    plastic_avoided_grams: '180',
    artisan_hours: '2.5',
    premium_score: '84',
    mockup_surface: 'flat_box',
  });

  useEffect(() => {
    if (settings) {
      setSettingsDraft({
        gst_mode: settings.gst_mode || 'bundled',
        packaging_cost_rupees: String((settings.packaging_cost_paise || 8000) / 100),
        intra_state_freight_rupees: String((settings.intra_state_freight_paise || 1500000) / 100),
        inter_state_freight_rupees: String((settings.inter_state_freight_paise || 2500000) / 100),
        proof_days: String(settings.proof_days ?? 3),
        qc_packing_days: String(settings.qc_packing_days ?? 2),
        transit_days: String(settings.transit_days ?? 3),
        box_max_items: String(settings.box_max_items ?? 4),
        box_max_size_units: String(settings.box_max_size_units ?? 8),
      });
    }
  }, [settings]);

  useEffect(() => {
    const map = {};
    for (const b of brandingOptions) {
      map[b._id] = {
        cost_rupees: String((b.cost_per_unit_paise || 0) / 100),
        setup_rupees: String((b.setup_fee_paise || 0) / 100),
        daily_capacity: String(b.daily_capacity || 100),
      };
    }
    setBrandingDrafts(map);
  }, [brandingOptions]);

  useEffect(() => {
    const map = {};
    for (const p of products) {
      map[p._id] = {
        price_rupees: String((p.price_paise || 0) / 100),
        stock: String(p.stock ?? 0),
        daily_capacity: String(p.daily_capacity ?? 25),
        gst_rate: String(p.gst_rate ?? 5),
      };
    }
    setProductDrafts(map);
  }, [products]);

  const authFetch = useCallback(
    async (path, options = {}) => {
      const res = await fetch(apiUrl(path), {
        ...options,
        headers: {
          ...(options.headers || {}),
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('kottravai_admin_token');
        setAdminToken('');
        throw new Error('Admin session expired. Please sign in again.');
      }
      return res;
    },
    [adminToken]
  );

  const loadQuotes = useCallback(async () => {
    if (!adminToken) return;
    setLoadingQuotes(true);
    try {
      const res = await authFetch('/api/quotes');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch quotes');
      setQuotes(data.quotes || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingQuotes(false);
    }
  }, [adminToken, authFetch, addToast]);

  useEffect(() => {
    if (adminToken) loadQuotes();
  }, [adminToken, loadQuotes]);

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials');
      sessionStorage.setItem('kottravai_admin_token', data.token);
      setAdminToken(data.token);
      setPassword('');
      addToast('Signed in to Kottravai Admin Portal', 'success');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('kottravai_admin_token');
    setAdminToken('');
    setQuotes([]);
  }

  async function handleReleaseQuote(quoteId, forceOverride = false) {
    setReleasingId(quoteId);
    setGatekeeperErrorMap((prev) => ({ ...prev, [quoteId]: null }));
    try {
      const res = await authFetch(`/api/quotes/${quoteId}/release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force_override: forceOverride }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 400 && Array.isArray(data.reasons)) {
          setGatekeeperErrorMap((prev) => ({
            ...prev,
            [quoteId]: data.reasons,
          }));
        }
        throw new Error(data.error || 'Release blocked by Gatekeeper');
      }
      addToast(`Quote ${data.quote.quote_number} verified & PDF released`, 'success');
      onQuoteReleased?.(data.quote);
      await loadQuotes();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setReleasingId('');
    }
  }

  async function handleSyncCatalogPrices(quote) {
    setSavingQuoteId(quote._id);
    try {
      const res = await authFetch(`/api/quotes/${quote._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync_catalog_prices: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync catalog prices');
      addToast(`Synced latest catalog slabs for ${data.quote.quote_number}`, 'success');
      await loadQuotes();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingQuoteId('');
    }
  }

  async function handleSaveQuoteEdits(quote) {
    const edits = priceEditsMap[quote._id];
    if (!edits) return;
    setSavingQuoteId(quote._id);
    try {
      const res = await authFetch(`/api/quotes/${quote._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item_unit_prices: edits }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update quote');
      addToast(`Updated quote ${data.quote.quote_number} (v${data.quote.version})`, 'success');
      await loadQuotes();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingQuoteId('');
    }
  }

  async function handleStatusChange(quoteId, status) {
    try {
      const res = await authFetch(`/api/quotes/${quoteId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      addToast(`Order milestone updated to ${status}`, 'success');
      await loadQuotes();
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await authFetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gst_mode: settingsDraft.gst_mode,
          packaging_cost_paise: Math.round(Number(settingsDraft.packaging_cost_rupees) * 100),
          intra_state_freight_paise: Math.round(
            Number(settingsDraft.intra_state_freight_rupees) * 100
          ),
          inter_state_freight_paise: Math.round(
            Number(settingsDraft.inter_state_freight_rupees) * 100
          ),
          proof_days: Math.round(Number(settingsDraft.proof_days)),
          qc_packing_days: Math.round(Number(settingsDraft.qc_packing_days)),
          transit_days: Math.round(Number(settingsDraft.transit_days)),
          box_max_items: Math.round(Number(settingsDraft.box_max_items)),
          box_max_size_units: Math.round(Number(settingsDraft.box_max_size_units)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');
      addToast('Global tax, freight & lead-time settings saved', 'success');
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveBranding(optId) {
    const d = brandingDrafts[optId];
    if (!d) return;
    try {
      const res = await authFetch(`/api/branding/${optId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cost_per_unit_paise: Math.round(Number(d.cost_rupees) * 100),
          setup_fee_paise: Math.round(Number(d.setup_rupees) * 100),
          daily_capacity: Math.round(Number(d.daily_capacity)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Branding update failed');
      addToast('Branding rate updated', 'success');
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleSaveProduct(prodId) {
    const d = productDrafts[prodId];
    if (!d) return;
    try {
      const res = await authFetch(`/api/products/${prodId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          price_paise: Math.round(Number(d.price_rupees) * 100),
          stock: Math.round(Number(d.stock)),
          daily_capacity: Math.round(Number(d.daily_capacity)),
          gst_rate: Number(d.gst_rate),
          is_simulated: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update SKU');
      addToast('SKU updated & volume slabs synced', 'success');
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  async function handleUploadProductPhoto(prodId, file) {
    if (!file) return;
    setUploadingPhotoId(prodId);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const upRes = await authFetch('/api/uploads/product-image', {
        method: 'POST',
        body: fd,
      });
      const upData = await upRes.json();
      if (!upRes.ok) throw new Error(upData.error || 'Photo upload failed');

      const putRes = await authFetch(`/api/products/${prodId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: upData.image_url,
          image_key: upData.image_key || '',
          is_simulated: false,
        }),
      });
      const putData = await putRes.json();
      if (!putRes.ok) throw new Error(putData.error || 'Failed to save product image');

      addToast('Product photo uploaded & SKU verified', 'success');
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploadingPhotoId('');
    }
  }

  async function handleOpenSlabs(product) {
    setSlabProduct(product);
    setLoadingSlabs(true);
    try {
      const res = await authFetch(`/api/products/${product._id}/slabs`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load slabs');
      setSlabsDraft(
        (data.slabs || []).map((s) => ({
          min_qty: s.min_qty,
          max_qty: s.max_qty,
          unit_rupees: String((s.unit_price_paise || 0) / 100),
        }))
      );
    } catch (err) {
      addToast(err.message, 'error');
      setSlabProduct(null);
    } finally {
      setLoadingSlabs(false);
    }
  }

  async function handleSaveSlabs(e) {
    e.preventDefault();
    if (!slabProduct) return;
    setSavingSlabs(true);
    try {
      const payload = slabsDraft.map((s) => ({
        min_qty: Number(s.min_qty),
        max_qty: Number(s.max_qty),
        unit_price_paise: Math.round(Number(s.unit_rupees) * 100),
      }));
      const res = await authFetch(`/api/products/${slabProduct._id}/slabs`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slabs: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save slabs');
      addToast(`Saved volume slabs for ${slabProduct.name}`, 'success');
      setSlabProduct(null);
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingSlabs(false);
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    try {
      const res = await authFetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProd.name,
          category: newProd.category,
          description: newProd.description || newProd.name,
          price_paise: Math.round(Number(newProd.price_rupees) * 100),
          stock: Math.round(Number(newProd.stock)),
          daily_capacity: Math.round(Number(newProd.daily_capacity)),
          artisan_group: newProd.artisan_group,
          artisan_location: newProd.artisan_location,
          artisan_story: newProd.artisan_story,
          gst_rate: Number(newProd.gst_rate),
          hsn: newProd.hsn,
          size_units: Number(newProd.size_units),
          weight_grams: 280,
          plastic_avoided_grams: Number(newProd.plastic_avoided_grams),
          artisan_hours: Number(newProd.artisan_hours),
          premium_score: Number(newProd.premium_score),
          branding_methods: ['engraving', 'sleeve_print', 'none'],
          mockup_surface: newProd.mockup_surface,
          is_simulated: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create SKU');
      addToast(`Created new SKU: ${data.product.name}`, 'success');
      setShowNewProduct(false);
      setNewProd((p) => ({ ...p, name: '', description: '' }));
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    }
  }

  const kpiStats = useMemo(() => {
    const total = quotes.length;
    const pending = quotes.filter((q) => q.status === 'Draft').length;
    const releasedValuePaise = quotes
      .filter((q) => q.status !== 'Draft' && q.status !== 'Cancelled')
      .reduce((acc, q) => acc + (q.pricing_breakdown?.grand_total_paise || 0), 0);
    return { total, pending, releasedValuePaise, skus: products.length };
  }, [quotes, products.length]);

  // Clean White Sign-In Card
  if (!adminToken) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <form
          onSubmit={handleLogin}
          className="rounded-2xl border border-stone-200 bg-white p-8 shadow-card space-y-5"
        >
          <div className="space-y-2 text-center">
            <div className="mx-auto h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-gray-900">
              Kottravai Admin Sign In
            </h1>
            <p className="text-xs text-gray-500">
              Review quotes, release official PDFs, and update catalog pricing
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              Admin Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                required
                className="w-full rounded-lg border border-stone-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {authError && (
            <p className="text-xs text-red-600 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={loggingIn}
            className="w-full rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold py-2.5 text-sm transition-colors"
          >
            {loggingIn ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-800">Admin Operations</span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
            Quote Review &amp; Catalog Manager
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadQuotes}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-gray-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingQuotes ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-3.5 py-2 text-xs font-semibold text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Quotes', val: kpiStats.total, color: 'text-gray-900' },
          { label: 'Pending Release', val: kpiStats.pending, color: 'text-amber-700' },
          {
            label: 'Released Order Value',
            isCurrency: true,
            val: kpiStats.releasedValuePaise / 100,
            color: 'text-emerald-800',
          },
          { label: 'Active Catalog SKUs', val: kpiStats.skus, color: 'text-gray-900' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-card"
          >
            <span className="text-xs font-medium text-gray-500">{kpi.label}</span>
            <p className={`font-mono text-2xl font-bold mt-1 ${kpi.color}`}>
              {kpi.isCurrency && '₹'}
              <AnimatedNumber
                value={kpi.val}
                format={(v) =>
                  kpi.isCurrency
                    ? v.toLocaleString('en-IN', { maximumFractionDigits: 0 })
                    : Math.round(v).toString()
                }
              />
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 gap-1 shadow-card">
        {[
          { id: 'quotes', label: `Quote Review & Orders (${quotes.length})`, icon: FileText },
          { id: 'catalog', label: 'Catalog, Slabs & GST Settings', icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-emerald-900 text-white'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: QUOTE QUEUE */}
      {activeTab === 'quotes' && (
        <div className="space-y-5">
          {quotes.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-gray-500">
              No saved quotes yet. Generate a quote in Quote Studio to inspect and release it here.
            </div>
          ) : (
            quotes.map((q) => {
              const isDraftOrReleased = ['Draft', 'Released', 'Revision Requested'].includes(
                q.status
              );
              const blockedReasons = gatekeeperErrorMap[q._id];
              const milestoneIdx = MILESTONE_STEPS.indexOf(q.status);

              return (
                <div
                  key={q._id}
                  className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5 shadow-card"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-200 pb-4">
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
                          <span className="rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                            {q.batch_label}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-gray-900">
                        {q.client_name} · {q.quantity} Hampers
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xl font-bold text-emerald-800 mr-2">
                        ₹{formatINR(q.pricing_breakdown?.grand_total_paise)}
                      </span>

                      {q.share_token && (
                        <button
                          type="button"
                          onClick={() => onOpenImpactPassport?.(q.share_token)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-gray-800"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-emerald-700" />
                          Passport
                        </button>
                      )}

                      {q.pdf_url && q.share_token && (
                        <a
                          href={apiUrl(`/api/quotes/shared/${encodeURIComponent(q.share_token)}/pdf`)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-900"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Gatekeeper Validation Checks */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    {[
                      { label: 'Live Stock Check', ok: !blockedReasons },
                      {
                        label: 'Box Capacity',
                        ok: (q.items || []).length <= (settings?.box_max_items || 4),
                      },
                      {
                        label: 'GST Split Verified',
                        ok: Boolean(q.pricing_breakdown?.tax_split?.type),
                      },
                      {
                        label: 'Working Days Computed',
                        ok: Boolean(q.delivery_estimate?.total_working_days),
                      },
                    ].map((led) => (
                      <div
                        key={led.label}
                        className="rounded-lg border border-stone-200 bg-[#FAF8F5] px-3 py-2 flex items-center gap-2"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            led.ok ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                        />
                        <span className="text-gray-700 truncate font-medium">{led.label}</span>
                      </div>
                    ))}
                  </div>

                  {blockedReasons && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2 text-xs text-red-900">
                      <p className="font-bold">Gatekeeper Blocked Release:</p>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {blockedReasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => handleReleaseQuote(q._id, true)}
                        className="rounded-lg border border-amber-400 bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-950"
                      >
                        Force Override &amp; Release Anyway
                      </button>
                    </div>
                  )}

                  {/* Items Table */}
                  <div className="rounded-xl border border-stone-200 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-stone-50 text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-semibold">Item</th>
                          <th className="px-4 py-2.5 text-left font-semibold">HSN / GST</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Unit Price (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200">
                        {(q.items || []).map((item) => {
                          const editedVal =
                            priceEditsMap[q._id]?.[item.product_id] ??
                            Math.round((item.unit_price_paise || 0) / 100);
                          return (
                            <tr key={item.product_id}>
                              <td className="px-4 py-2.5 text-gray-900 font-medium">
                                {item.name}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-xs text-gray-600">
                                {item.hsn} · {item.gst_rate}%
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                {isDraftOrReleased ? (
                                  <input
                                    type="number"
                                    value={editedVal}
                                    onChange={(e) => {
                                      const valPaise = Math.round(Number(e.target.value) * 100);
                                      setPriceEditsMap((prev) => ({
                                        ...prev,
                                        [q._id]: {
                                          ...(prev[q._id] || {}),
                                          [item.product_id]: valPaise,
                                        },
                                      }));
                                    }}
                                    className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-right font-mono text-xs text-gray-900"
                                  />
                                ) : (
                                  <span className="font-mono font-semibold text-gray-900">
                                    ₹{formatINR(item.unit_price_paise)}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Actions / Milestones */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {isDraftOrReleased ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {priceEditsMap[q._id] && (
                          <button
                            type="button"
                            disabled={savingQuoteId === q._id}
                            onClick={() => handleSaveQuoteEdits(q)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900"
                          >
                            <Save className="h-3.5 w-3.5" /> Save Price Override
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={savingQuoteId === q._id}
                          onClick={() => handleSyncCatalogPrices(q)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3.5 py-2 text-xs font-semibold text-gray-800"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Sync Latest Catalog Prices
                        </button>
                        <button
                          type="button"
                          disabled={releasingId === q._id}
                          onClick={() => handleReleaseQuote(q._id, false)}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {releasingId === q._id
                            ? 'Verifying & Minting PDF...'
                            : 'Re-Check & Release Quote'}
                        </button>
                      </div>
                    ) : (
                      <div className="w-full space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-gray-600">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                            <Truck className="h-4 w-4" /> Order Milestone Tracker
                          </span>
                          {q.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(q._id, 'Cancelled')}
                              className="text-red-600 font-semibold hover:underline"
                            >
                              Cancel &amp; Rollback Stock
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {MILESTONE_STEPS.map((st, idx) => {
                            const done = milestoneIdx >= idx;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => handleStatusChange(q._id, st)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                                  done
                                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                                    : 'border-stone-300 bg-white text-gray-600 hover:bg-stone-50'
                                }`}
                              >
                                {done && <AnimatedCheckmark className="h-3.5 w-3.5 text-emerald-700" />}
                                {st}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: CATALOG, SLABS & SETTINGS */}
      {activeTab === 'catalog' && (
        <div className="space-y-8">
          {settingsDraft && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5 shadow-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div>
                  <span className="text-xs font-semibold text-emerald-800">Engine Rules</span>
                  <h3 className="text-lg font-bold text-gray-900">
                    Global GST Mode, Freight &amp; Lead-Time Settings
                  </h3>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">GST Mode</label>
                  <select
                    value={settingsDraft.gst_mode}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, gst_mode: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-gray-900"
                  >
                    <option value="bundled">Bundled (Highest Item Rate)</option>
                    <option value="itemised">Itemised HSN Billing</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Packaging / Hamper (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.packaging_cost_rupees}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, packaging_cost_rupees: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Intra-State Freight (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.intra_state_freight_rupees}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        intra_state_freight_rupees: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Inter-State Freight (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.inter_state_freight_rupees}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inter_state_freight_rupees: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Logo Proof Days</label>
                  <input
                    type="number"
                    value={settingsDraft.proof_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, proof_days: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">QC &amp; Packing Days</label>
                  <input
                    type="number"
                    value={settingsDraft.qc_packing_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, qc_packing_days: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Transit Days</label>
                  <input
                    type="number"
                    value={settingsDraft.transit_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, transit_days: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Max Items / Box</label>
                  <input
                    type="number"
                    value={settingsDraft.box_max_items}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, box_max_items: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                  />
                </div>
              </div>
            </form>
          )}

          {/* Branding Options */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4 shadow-card">
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-700" /> Branding Rates &amp; Daily Capacities
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {brandingOptions.map((b) => {
                const d = brandingDrafts[b._id] || {};
                return (
                  <div
                    key={b._id}
                    className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-3 text-xs"
                  >
                    <p className="font-mono font-bold uppercase text-emerald-800">{b.method}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-gray-600 block mb-1">Unit (₹)</span>
                        <input
                          type="number"
                          value={d.cost_rupees ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, cost_rupees: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-mono text-gray-900"
                        />
                      </div>
                      <div>
                        <span className="text-gray-600 block mb-1">Setup (₹)</span>
                        <input
                          type="number"
                          value={d.setup_rupees ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, setup_rupees: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-mono text-gray-900"
                        />
                      </div>
                      <div>
                        <span className="text-gray-600 block mb-1">Cap/Day</span>
                        <input
                          type="number"
                          value={d.daily_capacity ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, daily_capacity: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-mono text-gray-900"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveBranding(b._id)}
                      className="w-full rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 py-1.5 font-semibold text-emerald-900"
                    >
                      Save {b.method}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Catalog Manager Table */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <Package className="h-5 w-5 text-emerald-800" /> Catalog Manager ({products.length}{' '}
                  SKUs)
                </h3>
                <p className="text-xs text-gray-500">
                  Update prices, ready stock, volume slabs, or upload product photos to S3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProduct((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Product
              </button>
            </div>

            {showNewProduct && (
              <form
                onSubmit={handleCreateProduct}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
              >
                <input
                  required
                  placeholder="Product Name"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-gray-900"
                />
                <select
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-gray-900"
                >
                  {['Drinkware', 'Desk', 'Food', 'Textile', 'Decor'].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  placeholder="Price (₹)"
                  value={newProd.price_rupees}
                  onChange={(e) => setNewProd({ ...newProd, price_rupees: e.target.value })}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-gray-900"
                />
                <input
                  required
                  placeholder="Artisan Group"
                  value={newProd.artisan_group}
                  onChange={(e) => setNewProd({ ...newProd, artisan_group: e.target.value })}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-gray-900"
                />
                <input
                  required
                  placeholder="Location"
                  value={newProd.artisan_location}
                  onChange={(e) => setNewProd({ ...newProd, artisan_location: e.target.value })}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-gray-900"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-900 text-white font-semibold py-2"
                >
                  Create Product
                </button>
              </form>
            )}

            <div className="hidden lg:block overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-xs">
                <thead className="bg-stone-50 text-gray-600">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">SKU</th>
                    <th className="px-3 py-3 text-right font-semibold">Price (₹)</th>
                    <th className="px-3 py-3 text-right font-semibold">Stock</th>
                    <th className="px-3 py-3 text-right font-semibold">Cap/Day</th>
                    <th className="px-3 py-3 text-center font-semibold">GST %</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {products.map((p) => {
                    const d = productDrafts[p._id] || {};
                    return (
                      <tr key={p._id} className="hover:bg-stone-50/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-12 rounded-lg overflow-hidden shrink-0 border border-stone-200">
                              <ProductArtwork product={p} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-gray-900 truncate max-w-[230px]">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-gray-500">
                                {p.artisan_group} · {p.is_simulated ? 'Simulated' : 'Verified'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            value={d.price_rupees ?? ''}
                            onChange={(e) =>
                              setProductDrafts((prev) => ({
                                ...prev,
                                [p._id]: { ...d, price_rupees: e.target.value },
                              }))
                            }
                            className="w-20 rounded-lg border border-stone-300 bg-white px-2 py-1 text-right font-mono text-gray-900"
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            value={d.stock ?? ''}
                            onChange={(e) =>
                              setProductDrafts((prev) => ({
                                ...prev,
                                [p._id]: { ...d, stock: e.target.value },
                              }))
                            }
                            className="w-20 rounded-lg border border-stone-300 bg-white px-2 py-1 text-right font-mono text-gray-900"
                          />
                        </td>
                        <td className="px-3 py-3 text-right">
                          <input
                            type="number"
                            value={d.daily_capacity ?? ''}
                            onChange={(e) =>
                              setProductDrafts((prev) => ({
                                ...prev,
                                [p._id]: { ...d, daily_capacity: e.target.value },
                              }))
                            }
                            className="w-20 rounded-lg border border-stone-300 bg-white px-2 py-1 text-right font-mono text-gray-900"
                          />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <select
                            value={d.gst_rate ?? '5'}
                            onChange={(e) =>
                              setProductDrafts((prev) => ({
                                ...prev,
                                [p._id]: { ...d, gst_rate: e.target.value },
                              }))
                            }
                            className="rounded-lg border border-stone-300 bg-white px-2 py-1 font-mono text-gray-900"
                          >
                            <option value="5">5%</option>
                            <option value="12">12%</option>
                            <option value="18">18%</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <label className="cursor-pointer rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-2.5 py-1 text-xs font-medium text-gray-700 inline-flex items-center gap-1">
                              <ImageIcon className="h-3.5 w-3.5 text-amber-700" />
                              {uploadingPhotoId === p._id ? '...' : 'Photo'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) =>
                                  handleUploadProductPhoto(p._id, e.target.files?.[0])
                                }
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => handleOpenSlabs(p)}
                              className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-2.5 py-1 text-xs font-medium text-gray-700 inline-flex items-center gap-1"
                            >
                              <Layers className="h-3.5 w-3.5 text-emerald-700" /> Slabs
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveProduct(p._id)}
                              className="rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-3 py-1 text-xs"
                            >
                              Save
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden space-y-3">
              {products.map((p) => {
                const d = productDrafts[p._id] || {};
                return (
                  <div
                    key={p._id}
                    className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-gray-900">{p.name}</span>
                      <span className="font-mono font-semibold text-emerald-800">
                        ₹{d.price_rupees}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="number"
                        value={d.price_rupees ?? ''}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({
                            ...prev,
                            [p._id]: { ...d, price_rupees: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-mono text-gray-900"
                      />
                      <input
                        type="number"
                        value={d.stock ?? ''}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({
                            ...prev,
                            [p._id]: { ...d, stock: e.target.value },
                          }))
                        }
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-mono text-gray-900"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveProduct(p._id)}
                        className="rounded-lg bg-emerald-900 text-white font-semibold py-1.5"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Volume Slab Modal */}
      {slabProduct && (
        <div
          onClick={() => setSlabProduct(null)}
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveSlabs}
            className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-emerald-800">Volume Slabs</span>
                <h4 className="text-lg font-bold text-gray-900">{slabProduct.name}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSlabProduct(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingSlabs ? (
              <p className="text-xs text-gray-500">Loading slabs...</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {slabsDraft.map((s, idx) => (
                  <div key={idx} className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={s.min_qty}
                      onChange={(e) =>
                        setSlabsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, min_qty: e.target.value } : row
                          )
                        )
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-gray-900"
                    />
                    <input
                      type="number"
                      value={s.max_qty}
                      onChange={(e) =>
                        setSlabsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, max_qty: e.target.value } : row
                          )
                        )
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-gray-900"
                    />
                    <input
                      type="number"
                      value={s.unit_rupees}
                      onChange={(e) =>
                        setSlabsDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, unit_rupees: e.target.value } : row
                          )
                        )
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-2 font-mono text-emerald-800 font-semibold"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSlabProduct(null)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSlabs}
                className="rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2 text-xs"
              >
                {savingSlabs ? 'Saving...' : 'Save Slabs'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
