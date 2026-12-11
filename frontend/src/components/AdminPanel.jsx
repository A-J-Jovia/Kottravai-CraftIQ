import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import {
  AnimatedCheckmark,
  AnimatedNumber,
  MagneticButton,
  SpotlightCard,
} from './MotionPrimitives';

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

  // Catalog & Settings local states
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [brandingDrafts, setBrandingDrafts] = useState({});
  const [productDrafts, setProductDrafts] = useState({});
  const [uploadingPhotoId, setUploadingPhotoId] = useState('');

  // Slabs Modal
  const [slabProduct, setSlabProduct] = useState(null);
  const [slabsDraft, setSlabsDraft] = useState([]);
  const [loadingSlabs, setLoadingSlabs] = useState(false);
  const [savingSlabs, setSavingSlabs] = useState(false);

  // Add New Product Modal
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
      addToast('Signed in to Kottravai Admin Gatekeeper', 'success');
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
      addToast(`Quote ${data.quote.quote_number} verified & PDF released!`, 'success');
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
        body: JSON.stringify({
          item_unit_prices: edits,
        }),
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
      addToast('Global tax, freight & lead-time settings saved!', 'success');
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
      addToast('Branding rate updated!', 'success');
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
      addToast('SKU updated & volume slabs synced!', 'success');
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

      addToast('Product photo uploaded & SKU marked Verified!', 'success');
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

  // Split-Card Executive Sign-In Screen
  if (!adminToken) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 rounded-3xl overflow-hidden border border-white/15 bg-[#0A110E] shadow-obsidian">
          <div className="md:col-span-6 p-8 bg-gradient-to-br from-[#0F2119] to-[#080E0B] border-b md:border-b-0 md:border-r border-white/10 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" /> Human-in-the-Loop Gatekeeper
              </span>
              <h2 className="font-display text-3xl font-bold text-white">
                Kottravai Admin Portal
              </h2>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Protected with signed JWT sessions and bcrypt verification. Re-check live artisan stock, override pricing, mint Unicode ₹ PDFs, and manage GST &amp; freight rules.
              </p>
            </div>
            <div className="space-y-2 text-[11px] font-mono text-zinc-400">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Live Catalog &amp; Slab Pricing Sync
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Atomic Stock &amp; Cancel Rollback
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Bulk Order Milestone Tracker
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="md:col-span-6 p-8 flex flex-col justify-center space-y-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-champagne-300">
                Admin Authentication
              </span>
              <h3 className="text-xl font-bold text-white mt-1">Sign In to Continue</h3>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                  className="w-full rounded-xl border border-white/15 bg-black/50 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            {authError && (
              <p className="text-xs text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" /> {authError}
              </p>
            )}

            <MagneticButton
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 text-obsidian-950 font-bold py-2.5 text-sm shadow-emeraldGlow"
            >
              {loggingIn ? 'Verifying JWT...' : 'Unlock Admin Gatekeeper'}
            </MagneticButton>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-7">
      {/* Top Bar + 4 KPI Summary Cards */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
            Admin Gatekeeper &amp; Fulfillment Console
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Operations Control Tower
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadQuotes}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-3.5 py-2 text-xs font-semibold text-zinc-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingQuotes ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Quotes', val: kpiStats.total, accent: 'text-white' },
          { label: 'Pending Release', val: kpiStats.pending, accent: 'text-amber-300' },
          {
            label: 'Released Order Value',
            isCurrency: true,
            val: kpiStats.releasedValuePaise / 100,
            accent: 'text-emerald-300',
          },
          { label: 'Active Catalog SKUs', val: kpiStats.skus, accent: 'text-champagne-300' },
        ].map((kpi) => (
          <SpotlightCard
            key={kpi.label}
            className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-4"
          >
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
              {kpi.label}
            </span>
            <p className={`font-mono text-2xl font-bold mt-1 ${kpi.accent}`}>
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
          </SpotlightCard>
        ))}
      </div>

      {/* Segmented Tab Switcher */}
      <div className="inline-flex rounded-2xl border border-white/10 bg-white/[0.03] p-1 gap-1">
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
              className={`relative rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-2 transition-colors ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="adminTabPill"
                  transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-emerald-500/20 border border-emerald-400/40"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: QUOTE REVIEW QUEUE & BULK ORDER MILESTONES */}
      {activeTab === 'quotes' && (
        <div className="space-y-5">
          {quotes.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-10 text-center text-xs text-zinc-400">
              No saved quotes yet. Generate a brief in Buyer Studio and save a Draft Quote!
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
                  className="rounded-3xl border border-white/10 bg-[#0B120F]/95 p-6 space-y-5 shadow-obsidian"
                >
                  {/* Quote Header */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-champagne-300">
                          {q.quote_number}
                        </span>
                        <span className="font-mono text-[10px] rounded bg-white/10 px-2 py-0.5 text-zinc-300">
                          v{q.version || 1}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            q.status === 'Draft'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/35'
                              : q.status === 'Cancelled'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-400/35'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                          }`}
                        >
                          {q.status}
                        </span>
                        {q.batch_label && (
                          <span className="rounded-full bg-champagne-500/15 border border-champagne-400/30 px-2.5 py-0.5 text-[10px] text-champagne-200">
                            {q.batch_label}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-white">
                        {q.client_name} · {q.quantity} Hampers
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xl font-bold text-emerald-300 mr-2">
                        ₹{formatINR(q.pricing_breakdown?.grand_total_paise)}
                      </span>

                      {q.share_token && (
                        <button
                          type="button"
                          onClick={() => onOpenImpactPassport?.(q.share_token)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] px-3 py-2 text-xs font-semibold text-zinc-200"
                        >
                          <ExternalLink className="h-3.5 w-3.5 text-champagne-300" />
                          Passport
                        </button>
                      )}

                      {q.pdf_url && q.share_token && (
                        <a
                          href={apiUrl(`/api/quotes/shared/${encodeURIComponent(q.share_token)}/pdf`)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-xs font-semibold text-emerald-200"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Gatekeeper Validation LEDs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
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
                        label: 'Working Days Lead Time',
                        ok: Boolean(q.delivery_estimate?.total_working_days),
                      },
                    ].map((led) => (
                      <div
                        key={led.label}
                        className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 flex items-center gap-2"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            led.ok
                              ? 'bg-emerald-400 shadow-[0_0_8px_#10B981]'
                              : 'bg-rose-400 shadow-[0_0_8px_#F43F5E]'
                          }`}
                        />
                        <span className="text-zinc-300 truncate">{led.label}</span>
                      </div>
                    ))}
                  </div>

                  {blockedReasons && (
                    <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-2 text-xs text-rose-200">
                      <p className="font-bold">Gatekeeper Blocked Release:</p>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {blockedReasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => handleReleaseQuote(q._id, true)}
                        className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200"
                      >
                        Force Override &amp; Release Anyway
                      </button>
                    </div>
                  )}

                  {/* Line Items with Inline Price Override */}
                  <div className="rounded-2xl border border-white/10 bg-black/35 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-white/[0.04] text-zinc-400 font-mono">
                        <tr>
                          <th className="px-4 py-2.5 text-left">Item</th>
                          <th className="px-4 py-2.5 text-left">HSN / GST</th>
                          <th className="px-4 py-2.5 text-right">Unit Price (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {(q.items || []).map((item) => {
                          const editedVal =
                            priceEditsMap[q._id]?.[item.product_id] ??
                            Math.round((item.unit_price_paise || 0) / 100);
                          return (
                            <tr key={item.product_id}>
                              <td className="px-4 py-2.5 text-zinc-100 font-medium">
                                {item.name}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-zinc-400">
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
                                    className="w-24 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-right font-mono text-xs text-emerald-300"
                                  />
                                ) : (
                                  <span className="font-mono text-emerald-300">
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

                  {/* Admin Actions / Order Milestone Stepper */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {isDraftOrReleased ? (
                      <div className="flex flex-wrap items-center gap-2">
                        {priceEditsMap[q._id] && (
                          <button
                            type="button"
                            disabled={savingQuoteId === q._id}
                            onClick={() => handleSaveQuoteEdits(q)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-champagne-400/40 bg-champagne-500/15 px-3.5 py-2 text-xs font-semibold text-champagne-200"
                          >
                            <Save className="h-3.5 w-3.5" /> Save Price Override
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={savingQuoteId === q._id}
                          onClick={() => handleSyncCatalogPrices(q)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-2 text-xs font-semibold text-zinc-200"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Sync Latest Catalog Prices
                        </button>
                        <MagneticButton
                          type="button"
                          disabled={releasingId === q._id}
                          onClick={() => handleReleaseQuote(q._id, false)}
                          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 text-obsidian-950 font-bold px-4 py-2 text-xs shadow-emeraldGlow"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {releasingId === q._id
                            ? 'Verifying & Minting PDF...'
                            : 'Re-Check & Release Quote'}
                        </MagneticButton>
                      </div>
                    ) : (
                      <div className="w-full space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Truck className="h-3.5 w-3.5" /> Bulk Order Fulfillment Pipeline
                          </span>
                          {q.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleStatusChange(q._id, 'Cancelled')}
                              className="text-rose-400 hover:underline"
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
                                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all ${
                                  done
                                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                {done && <AnimatedCheckmark className="h-3 w-3 text-emerald-300" />}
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

      {/* TAB 2: CATALOG, SLABS, BRANDING & GLOBAL SETTINGS */}
      {activeTab === 'catalog' && (
        <div className="space-y-8">
          {/* Global Settings Form */}
          {settingsDraft && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-3xl border border-white/10 bg-[#0B120F]/95 p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-champagne-300">
                    Engine Rules &amp; Logistics
                  </span>
                  <h3 className="text-lg font-bold text-white">
                    Global GST Mode, Freight &amp; Lead-Time Settings
                  </h3>
                </div>
                <MagneticButton
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold px-4 py-2 text-xs"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSettings ? 'Saving...' : 'Save Global Settings'}
                </MagneticButton>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="block text-zinc-400 mb-1">GST Mode</label>
                  <select
                    value={settingsDraft.gst_mode}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, gst_mode: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0B120F] px-3 py-2 text-white"
                  >
                    <option value="bundled">Bundled (Highest Item Rate)</option>
                    <option value="itemised">Itemised HSN Billing</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Packaging / Hamper (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.packaging_cost_rupees}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, packaging_cost_rupees: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Intra-State Freight (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.intra_state_freight_rupees}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        intra_state_freight_rupees: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Inter-State Freight (₹)</label>
                  <input
                    type="number"
                    value={settingsDraft.inter_state_freight_rupees}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        inter_state_freight_rupees: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Logo Proof Days</label>
                  <input
                    type="number"
                    value={settingsDraft.proof_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, proof_days: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">QC &amp; Packing Days</label>
                  <input
                    type="number"
                    value={settingsDraft.qc_packing_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, qc_packing_days: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Transit Days</label>
                  <input
                    type="number"
                    value={settingsDraft.transit_days}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, transit_days: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Max Items / Box</label>
                  <input
                    type="number"
                    value={settingsDraft.box_max_items}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, box_max_items: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-white"
                  />
                </div>
              </div>
            </form>
          )}

          {/* Branding Options Editor */}
          <div className="rounded-3xl border border-white/10 bg-[#0B120F]/95 p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-champagne-300" /> Branding Rates &amp; Capacities
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {brandingOptions.map((b) => {
                const d = brandingDrafts[b._id] || {};
                return (
                  <div
                    key={b._id}
                    className="rounded-2xl border border-white/10 bg-black/40 p-4 space-y-3 text-xs"
                  >
                    <p className="font-mono font-bold uppercase text-emerald-300">{b.method}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Unit (₹)</span>
                        <input
                          type="number"
                          value={d.cost_rupees ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, cost_rupees: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Setup (₹)</span>
                        <input
                          type="number"
                          value={d.setup_rupees ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, setup_rupees: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 block">Cap/Day</span>
                        <input
                          type="number"
                          value={d.daily_capacity ?? ''}
                          onChange={(e) =>
                            setBrandingDrafts((prev) => ({
                              ...prev,
                              [b._id]: { ...d, daily_capacity: e.target.value },
                            }))
                          }
                          className="w-full rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-white"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveBranding(b._id)}
                      className="w-full rounded-lg border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 py-1.5 font-semibold text-emerald-200"
                    >
                      Save {b.method}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Catalog Table & New Product CTA */}
          <div className="rounded-3xl border border-white/10 bg-[#0B120F]/95 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Package className="h-4 w-4 text-emerald-400" /> Catalog Manager ({products.length}{' '}
                  SKUs)
                </h3>
                <p className="text-xs text-zinc-400">
                  Update prices, stock, slabs, or upload real product photos directly to AWS S3.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProduct((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-champagne-400 hover:bg-champagne-300 text-obsidian-950 font-bold px-4 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Add Verified SKU
              </button>
            </div>

            {showNewProduct && (
              <form
                onSubmit={handleCreateProduct}
                className="rounded-2xl border border-champagne-400/30 bg-black/45 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
              >
                <input
                  required
                  placeholder="Product Name"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-white"
                />
                <select
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
                  className="rounded-xl border border-white/15 bg-[#0B120F] px-3 py-2 text-white"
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
                  className="rounded-xl border border-white/15 bg-black/60 px-3 py-2 font-mono text-white"
                />
                <input
                  required
                  placeholder="Artisan Group"
                  value={newProd.artisan_group}
                  onChange={(e) => setNewProd({ ...newProd, artisan_group: e.target.value })}
                  className="rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-white"
                />
                <input
                  required
                  placeholder="Location"
                  value={newProd.artisan_location}
                  onChange={(e) => setNewProd({ ...newProd, artisan_location: e.target.value })}
                  className="rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 text-obsidian-950 font-bold py-2"
                >
                  Create Product
                </button>
              </form>
            )}

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-xs">
                <thead className="bg-white/[0.04] text-zinc-400 font-mono">
                  <tr>
                    <th className="px-4 py-3 text-left">SKU</th>
                    <th className="px-3 py-3 text-right">Price (₹)</th>
                    <th className="px-3 py-3 text-right">Stock</th>
                    <th className="px-3 py-3 text-right">Cap/Day</th>
                    <th className="px-3 py-3 text-center">GST %</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {products.map((p) => {
                    const d = productDrafts[p._id] || {};
                    return (
                      <tr key={p._id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                              <ProductArtwork product={p} compact />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate max-w-[230px]">
                                {p.name}
                              </p>
                              <p className="text-[10px] text-zinc-400">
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
                            className="w-20 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-right font-mono text-white"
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
                            className="w-20 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-right font-mono text-white"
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
                            className="w-20 rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-right font-mono text-white"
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
                            className="rounded-lg border border-white/15 bg-[#0B120F] px-2 py-1 font-mono text-white"
                          >
                            <option value="5">5%</option>
                            <option value="12">12%</option>
                            <option value="18">18%</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <label className="cursor-pointer rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] px-2.5 py-1 text-[11px] text-zinc-200 inline-flex items-center gap-1">
                              <ImageIcon className="h-3 w-3 text-champagne-300" />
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
                              className="rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/[0.1] px-2.5 py-1 text-[11px] text-zinc-200 inline-flex items-center gap-1"
                            >
                              <Layers className="h-3 w-3 text-emerald-400" /> Slabs
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveProduct(p._id)}
                              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold px-2.5 py-1 text-[11px]"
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

            {/* Mobile Cards */}
            <div className="lg:hidden space-y-3">
              {products.map((p) => {
                const d = productDrafts[p._id] || {};
                return (
                  <div
                    key={p._id}
                    className="rounded-2xl border border-white/10 bg-black/40 p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{p.name}</span>
                      <span className="font-mono text-emerald-300">₹{d.price_rupees}</span>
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
                        className="rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-white"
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
                        className="rounded-lg border border-white/15 bg-black/60 px-2 py-1 font-mono text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveProduct(p._id)}
                        className="rounded-lg bg-emerald-500 text-obsidian-950 font-bold py-1"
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
      <AnimatePresence>
        {slabProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSlabProduct(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveSlabs}
              className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B120F] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase text-emerald-400">
                    Volume Breakpoints
                  </span>
                  <h4 className="text-lg font-bold text-white">{slabProduct.name}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSlabProduct(null)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {loadingSlabs ? (
                <p className="text-xs text-zinc-400">Loading slabs...</p>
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
                        className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-white"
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
                        className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-white"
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
                        className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-emerald-300"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSlabProduct(null)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSlabs}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold px-4 py-2 text-xs"
                >
                  {savingSlabs ? 'Saving...' : 'Save Slabs'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
