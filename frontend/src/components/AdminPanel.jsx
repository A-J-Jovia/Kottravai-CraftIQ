import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileDown,
  ImagePlus,
  Lock,
  LogOut,
  Package,
  PackagePlus,
  RefreshCw,
  Save,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { formatINR, formatRupeesExact } from './CatalogExplorer';
import { AnimatedNumber } from './MotionPrimitives';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';

const ORDER_MILESTONES = [
  'Approved',
  'PO Received',
  'Logo Proof Approved',
  'In Production',
  'Dispatched',
];

const STATUS_BADGE = {
  Draft: 'bg-cream-200 text-bark-800',
  Released: 'bg-forest-50 text-forest-800 ring-1 ring-forest-600/25',
  'Revision Requested': 'bg-amber-50 text-amber-900 ring-1 ring-amber-600/30',
  Approved: 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600/30',
  'PO Received': 'bg-teal-50 text-teal-900 ring-1 ring-teal-600/30',
  'Logo Proof Approved': 'bg-cyan-50 text-cyan-900 ring-1 ring-cyan-600/30',
  'In Production': 'bg-terracotta-50 text-terracotta-800 ring-1 ring-terracotta-500/30',
  Dispatched: 'bg-forest-800 text-cream-50',
  Cancelled: 'bg-red-50 text-red-800 ring-1 ring-red-500/30',
};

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
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState('quotes');
  const [quotes, setQuotes] = useState([]);
  const [quoteStatusFilter, setQuoteStatusFilter] = useState('All');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState(null);

  const [editQty, setEditQty] = useState(1);
  const [editItemPricesRupees, setEditItemPricesRupees] = useState({});
  const [quoteActionLoading, setQuoteActionLoading] = useState(false);
  const [quoteNotice, setQuoteNotice] = useState('');
  const [justReleasedId, setJustReleasedId] = useState(null);
  const [releaseBlockedReasons, setReleaseBlockedReasons] = useState([]);

  const [productDrafts, setProductDrafts] = useState({});
  const [savingProductId, setSavingProductId] = useState(null);
  const [uploadingPhotoForId, setUploadingPhotoForId] = useState(null);
  const [catalogMsg, setCatalogMsg] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [brandingDrafts, setBrandingDrafts] = useState({});
  const [savingBrandingId, setSavingBrandingId] = useState(null);

  const [slabModalProduct, setSlabModalProduct] = useState(null);
  const [slabDrafts, setSlabDrafts] = useState([]);
  const [loadingSlabs, setLoadingSlabs] = useState(false);
  const [savingSlabs, setSavingSlabs] = useState(false);
  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    category: 'Desk',
    price_rupees: 350,
    stock: 100,
    daily_capacity: 30,
    artisan_group: 'Madurai Women Weavers',
    artisan_location: 'Madurai, Tamil Nadu',
    artisan_story: 'Handcrafted by Tamil Nadu artisan collectives.',
    gst_rate: 5,
    hsn: '4602',
    size_units: 1,
    artisan_hours: 2,
    plastic_avoided_grams: 150,
    premium_score: 80,
    branding_methods: ['engraving', 'sleeve_print'],
    mockup_surface: 'flat_box',
    image_url: '',
    image_key: '',
  });

  async function fetchQuotes() {
    if (!adminToken) return;
    setLoadingQuotes(true);
    try {
      const res = await fetch(apiUrl('/api/quotes'), {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (res.status === 401) {
        sessionStorage.removeItem('kottravai_admin_token');
        setAdminToken('');
        setLoginError('Session expired or invalid. Please sign in again.');
        return;
      }
      const data = await res.json();
      const list = data.quotes || [];
      setQuotes(list);
      if (list.length > 0 && !selectedQuoteId) {
        selectQuote(list[0]);
      } else if (selectedQuoteId) {
        const refreshed = list.find((q) => q._id === selectedQuoteId);
        if (refreshed) selectQuote(refreshed);
      }
    } finally {
      setLoadingQuotes(false);
    }
  }

  function selectQuote(q) {
    setSelectedQuoteId(q._id);
    setEditQty(q.quantity);
    const priceMap = {};
    (q.items || []).forEach((item) => {
      priceMap[String(item.product_id)] = Number((item.unit_price_paise / 100).toFixed(2));
    });
    setEditItemPricesRupees(priceMap);
    setReleaseBlockedReasons([]);
    setQuoteNotice('');
  }

  useEffect(() => {
    if (adminToken) {
      fetchQuotes();
    }
  }, [adminToken]);

  useEffect(() => {
    const drafts = {};
    products.forEach((p) => {
      drafts[p._id] = {
        price_rupees: Number((p.price_paise / 100).toFixed(2)),
        stock: p.stock,
        daily_capacity: p.daily_capacity,
        gst_rate: p.gst_rate,
        premium_score: p.premium_score,
      };
    });
    setProductDrafts(drafts);
  }, [products]);

  useEffect(() => {
    if (settings) {
      setSettingsDraft({
        packaging_cost_rupees: Number(((settings.packaging_cost_paise || 0) / 100).toFixed(2)),
        intra_state_freight_rupees: Number(((settings.intra_state_freight_paise || 0) / 100).toFixed(2)),
        inter_state_freight_rupees: Number(((settings.inter_state_freight_paise || 0) / 100).toFixed(2)),
        proof_days: settings.proof_days ?? 3,
        qc_packing_days: settings.qc_packing_days ?? 2,
        transit_days: settings.transit_days ?? 3,
        box_max_items: settings.box_max_items ?? 4,
        box_max_size_units: settings.box_max_size_units ?? 8,
      });
    }
  }, [settings]);

  useEffect(() => {
    const bDrafts = {};
    (brandingOptions || []).forEach((b) => {
      bDrafts[b._id] = {
        cost_per_unit_rupees: Number(((b.cost_per_unit_paise || 0) / 100).toFixed(2)),
        setup_fee_rupees: Number(((b.setup_fee_paise || 0) / 100).toFixed(2)),
        daily_capacity: b.daily_capacity ?? 250,
      };
    });
    setBrandingDrafts(bDrafts);
  }, [brandingOptions]);

  const kpis = useMemo(() => {
    const pendingRelease = quotes.filter((q) => ['Draft', 'Revision Requested'].includes(q.status)).length;
    const releasedValueRupees = quotes
      .filter((q) => q.status !== 'Draft')
      .reduce((sum, q) => sum + (q.pricing_breakdown?.grand_total_paise || 0) / 100, 0);
    return {
      totalQuotes: quotes.length,
      pendingRelease,
      releasedValueRupees,
      activeSkus: products.length,
    };
  }, [quotes, products.length]);

  async function handleLogin(e) {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      sessionStorage.setItem('kottravai_admin_token', data.token);
      setAdminToken(data.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('kottravai_admin_token');
    setAdminToken('');
  }

  const selectedQuote = quotes.find((q) => q._id === selectedQuoteId) || null;

  async function handleSaveQuoteEdits() {
    if (!selectedQuote) return;
    setQuoteActionLoading(true);
    setQuoteNotice('');
    setReleaseBlockedReasons([]);
    try {
      const itemsPayload = (selectedQuote.items || []).map((item) => ({
        product_id: item.product_id,
        unit_price_paise: Math.round(
          Number(editItemPricesRupees[String(item.product_id)] ?? item.unit_price_paise / 100) * 100
        ),
      }));

      const res = await fetch(apiUrl(`/api/quotes/${selectedQuote._id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          quantity: Number(editQty),
          items: itemsPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      setQuoteNotice(`Saved changes (Quote v${data.quote.version}). Click Release to regenerate PDF.`);
      await fetchQuotes();
      selectQuote(data.quote);
    } catch (err) {
      setQuoteNotice(err instanceof Error ? err.message : 'Error updating quote');
    } finally {
      setQuoteActionLoading(false);
    }
  }

  async function handleSyncCatalogPrices() {
    if (!selectedQuote) return;
    setQuoteActionLoading(true);
    setQuoteNotice('');
    setReleaseBlockedReasons([]);
    try {
      const res = await fetch(apiUrl(`/api/quotes/${selectedQuote._id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ sync_catalog_prices: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      setQuoteNotice(`Synced latest catalog & slab prices (Quote v${data.quote.version}).`);
      await fetchQuotes();
      selectQuote(data.quote);
    } catch (err) {
      setQuoteNotice(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setQuoteActionLoading(false);
    }
  }

  async function handleReleaseQuote(forceOverride = false) {
    if (!selectedQuote) return;
    setQuoteActionLoading(true);
    setQuoteNotice('');
    setReleaseBlockedReasons([]);
    try {
      const res = await fetch(apiUrl(`/api/quotes/${selectedQuote._id}/release`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ force_override: forceOverride }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.reasons) setReleaseBlockedReasons(data.reasons);
        throw new Error(data.error || 'Release blocked');
      }
      setJustReleasedId(data.quote._id);
      setQuoteNotice(
        `Quote ${data.quote.quote_number} v${data.quote.version} Released & PDF generated!`
      );
      addToast({
        title: `Quote ${data.quote.quote_number} Released`,
        message: 'Formal Proforma ₹ PDF uploaded to S3 & ready for client approval.',
        variant: 'success',
      });
      if (onQuoteReleased) onQuoteReleased(data.quote);
      await fetchQuotes();
      selectQuote(data.quote);
      if (onDataUpdated) onDataUpdated();
    } catch (err) {
      setQuoteNotice(err instanceof Error ? err.message : 'Release failed');
    } finally {
      setQuoteActionLoading(false);
    }
  }

  async function handleMilestoneStatus(newStatus) {
    if (!selectedQuote) return;
    setQuoteActionLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/quotes/${selectedQuote._id}/status`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed');
      setQuoteNotice(
        data.stock_restored
          ? `Order "${newStatus}" — reserved inventory automatically restored to catalog.`
          : `Order milestone updated to "${newStatus}".`
      );
      await fetchQuotes();
      selectQuote(data.quote);
      if (data.stock_restored && onDataUpdated) await onDataUpdated();
    } catch (err) {
      setQuoteNotice(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setQuoteActionLoading(false);
    }
  }

  async function handleSaveFullSettings() {
    if (!settingsDraft) return;
    setSavingSettings(true);
    setCatalogMsg('');
    try {
      const res = await fetch(apiUrl('/api/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          packaging_cost_paise: Math.round(Number(settingsDraft.packaging_cost_rupees) * 100),
          intra_state_freight_paise: Math.round(Number(settingsDraft.intra_state_freight_rupees) * 100),
          inter_state_freight_paise: Math.round(Number(settingsDraft.inter_state_freight_rupees) * 100),
          proof_days: Math.round(Number(settingsDraft.proof_days)),
          qc_packing_days: Math.round(Number(settingsDraft.qc_packing_days)),
          transit_days: Math.round(Number(settingsDraft.transit_days)),
          box_max_items: Math.round(Number(settingsDraft.box_max_items)),
          box_max_size_units: Math.round(Number(settingsDraft.box_max_size_units)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save logistics settings');
      setCatalogMsg('Saved packaging, freight, box constraints, and working-day settings.');
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Logistics settings update failed');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveBranding(brandingId) {
    const draft = brandingDrafts[brandingId];
    if (!draft) return;
    setSavingBrandingId(brandingId);
    setCatalogMsg('');
    try {
      const res = await fetch(apiUrl(`/api/branding/${brandingId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          cost_per_unit_paise: Math.round(Number(draft.cost_per_unit_rupees) * 100),
          setup_fee_paise: Math.round(Number(draft.setup_fee_rupees) * 100),
          daily_capacity: Math.round(Number(draft.daily_capacity)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update branding rate');
      setCatalogMsg(`Updated "${data.branding_option.method}" branding rate & capacity.`);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Branding update failed');
    } finally {
      setSavingBrandingId(null);
    }
  }

  async function handleOpenSlabModal(product) {
    setSlabModalProduct(product);
    setLoadingSlabs(true);
    setSlabDrafts([]);
    try {
      const res = await fetch(apiUrl(`/api/products/${product._id}/slabs`), {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load slabs');
      const rows = (data.slabs || []).map((s) => ({
        min_qty: s.min_qty,
        max_qty: s.max_qty,
        unit_price_rupees: Number((s.unit_price_paise / 100).toFixed(2)),
      }));
      setSlabDrafts(
        rows.length > 0
          ? rows
          : [{ min_qty: 1, max_qty: 999999, unit_price_rupees: Number((product.price_paise / 100).toFixed(2)) }]
      );
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Failed to load slabs');
      setSlabModalProduct(null);
    } finally {
      setLoadingSlabs(false);
    }
  }

  async function handleSaveSlabs() {
    if (!slabModalProduct) return;
    setSavingSlabs(true);
    setCatalogMsg('');
    try {
      const payloadSlabs = slabDrafts.map((s) => ({
        min_qty: Math.round(Number(s.min_qty)),
        max_qty: Math.round(Number(s.max_qty)),
        unit_price_rupees: Math.round(Number(s.unit_price_rupees) * 100),
      }));
      const res = await fetch(apiUrl(`/api/products/${slabModalProduct._id}/slabs`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ slabs: payloadSlabs }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save volume slabs');
      setCatalogMsg(`Updated volume price slabs for "${slabModalProduct.name}".`);
      setSlabModalProduct(null);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Slab save failed');
    } finally {
      setSavingSlabs(false);
    }
  }

  async function handleToggleGstMode(newMode) {
    setSavingSettings(true);
    setCatalogMsg('');
    try {
      const res = await fetch(apiUrl('/api/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ gst_mode: newMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update GST mode');
      setCatalogMsg(`Global GST mode switched to "${data.settings.gst_mode}".`);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Settings update failed');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveProduct(productId) {
    const draft = productDrafts[productId];
    if (!draft) return;
    setSavingProductId(productId);
    setCatalogMsg('');
    try {
      const res = await fetch(apiUrl(`/api/products/${productId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          price_paise: Math.round(Number(draft.price_rupees) * 100),
          stock: Number(draft.stock),
          daily_capacity: Number(draft.daily_capacity),
          gst_rate: Number(draft.gst_rate),
          premium_score: Number(draft.premium_score),
          is_simulated: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update product');
      setCatalogMsg(`Updated "${data.product.name}" successfully.`);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Product update failed');
    } finally {
      setSavingProductId(null);
    }
  }

  async function handleUploadProductPhoto(file, targetId) {
    if (!file) return;
    setUploadingPhotoForId(targetId);
    setCatalogMsg('');
    try {
      const formData = new FormData();
      formData.append('image', file, file.name);
      const uploadRes = await fetch(apiUrl('/api/uploads/product-image'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || 'Photo upload failed');

      if (targetId === 'new') {
        setNewProduct((prev) => ({
          ...prev,
          image_url: uploadData.image_url,
          image_key: uploadData.image_key,
        }));
        setCatalogMsg(`Uploaded photo (${uploadData.storage === 's3' ? 'AWS S3' : 'Local'}) for new product.`);
      } else {
        const putRes = await fetch(apiUrl(`/api/products/${targetId}`), {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            image_url: uploadData.image_url,
            image_key: uploadData.image_key,
            is_simulated: false,
          }),
        });
        const putData = await putRes.json();
        if (!putRes.ok) throw new Error(putData.error || 'Failed to attach product image');
        setCatalogMsg(
          `Saved photo (${uploadData.storage === 's3' ? 'AWS S3' : 'Local'}) on "${putData.product.name}" and marked verified.`
        );
        if (onDataUpdated) await onDataUpdated();
      }
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingPhotoForId(null);
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    setCatalogMsg('');
    try {
      const res = await fetch(apiUrl('/api/products'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          ...newProduct,
          price_paise: Math.round(Number(newProduct.price_rupees) * 100),
          stock: Number(newProduct.stock),
          daily_capacity: Number(newProduct.daily_capacity),
          gst_rate: Number(newProduct.gst_rate),
          size_units: Number(newProduct.size_units),
          artisan_hours: Number(newProduct.artisan_hours),
          plastic_avoided_grams: Number(newProduct.plastic_avoided_grams),
          premium_score: Number(newProduct.premium_score),
          is_simulated: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create product');
      setCatalogMsg(`Added new product "${data.product.name}".`);
      setShowNewProductForm(false);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setCatalogMsg(err instanceof Error ? err.message : 'Create failed');
    }
  }

  /* Executive Split-Card Sign-In Screen */
  if (!adminToken) {
    return (
      <section className="mx-auto grid max-w-3xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-md md:grid-cols-12">
        <div className="flex flex-col justify-between bg-emerald-950 p-6 text-emerald-50 md:col-span-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Human-in-the-Loop
            </span>
            <h2 className="mt-3 text-xl font-extrabold text-white">
              Kottravai Sales &amp; Operations Gatekeeper
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-emerald-200/85">
              Every B2B quotation passes live stock, artisan capacity, and GST re-verification before PDF release.
            </p>
          </div>
          <div className="mt-6 space-y-1.5 text-[11px] text-emerald-200">
            <div>✓ Live price &amp; GST mode control</div>
            <div>✓ Mandatory release gatekeeper checks</div>
            <div>✓ End-to-end PO &amp; production tracker</div>
          </div>
        </div>

        <form onSubmit={handleLogin} className="flex flex-col justify-center p-6 md:col-span-7">
          <div className="flex items-center gap-2 text-bark-900">
            <Lock className="h-5 w-5 text-terracotta-600" />
            <h3 className="text-lg font-extrabold">Admin Console Sign-In</h3>
          </div>
          <p className="mt-1 text-xs text-bark-700">
            Enter Kottravai sales team password to unlock quote release and catalog controls.
          </p>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-bark-800">Admin Password</label>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter admin password"
              className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3.5 py-2.5 font-mono text-sm text-bark-900 focus:border-forest-600 focus:outline-none"
            />
          </div>

          {loginError && <p className="mt-2 text-xs font-semibold text-terracotta-600">{loginError}</p>}

          <button
            type="submit"
            disabled={loggingIn}
            className="mt-5 w-full rounded-xl bg-forest-800 px-4 py-2.5 text-sm font-bold text-cream-50 shadow-sm transition hover:bg-forest-900"
          >
            {loggingIn ? 'Verifying...' : 'Sign In to Admin Console →'}
          </button>
        </form>
      </section>
    );
  }

  const activeMilestoneIndex = selectedQuote
    ? ORDER_MILESTONES.indexOf(selectedQuote.status)
    : -1;

  return (
    <div className="space-y-5">
      {/* 4 Top KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <span className="text-xs font-semibold text-bark-700">Total Quotes</span>
          <div className="mt-1 font-mono text-2xl font-extrabold text-bark-900">
            <AnimatedNumber value={kpis.totalQuotes} />
          </div>
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-50/60 p-4 shadow-sm">
          <span className="text-xs font-semibold text-amber-900">Pending Release</span>
          <div className="mt-1 font-mono text-2xl font-extrabold text-amber-950">
            <AnimatedNumber value={kpis.pendingRelease} />
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-600/25 bg-emerald-50/60 p-4 shadow-sm">
          <span className="text-xs font-semibold text-emerald-900">Released Order Value</span>
          <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-950">
            <AnimatedNumber
              value={kpis.releasedValueRupees}
              format={formatRupeesExact}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <span className="text-xs font-semibold text-bark-700">Active Catalog SKUs</span>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono text-2xl font-extrabold text-forest-800">
            <AnimatedNumber value={kpis.activeSkus} />
            <Package className="h-4 w-4 text-terracotta-600" />
          </div>
        </div>
      </section>

      {/* Smooth layoutId Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-cream-100 p-1">
          {[
            { id: 'quotes', label: `Quote Review & Bulk Orders (${quotes.length})`, icon: ClipboardList },
            { id: 'catalog', label: `Catalog & GST Settings (${products.length})`, icon: SlidersHorizontal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                  active ? 'text-cream-50' : 'text-bark-800 hover:bg-cream-200/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-forest-800 shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchQuotes}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-cream-50 px-3 py-1.5 text-xs font-semibold text-bark-800 hover:bg-cream-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingQuotes ? 'animate-spin' : ''}`} />
            Reload
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 rounded-xl border border-terracotta-500/30 bg-terracotta-50 px-3 py-1.5 text-xs font-bold text-terracotta-700 hover:bg-terracotta-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock Admin
          </button>
        </div>
      </div>

      {/* TAB 1: QUOTE REVIEW & BULK ORDER TRACKER */}
      {activeTab === 'quotes' && (() => {
        const filteredQuotes = quotes.filter((q) => {
          if (quoteStatusFilter !== 'All' && q.status !== quoteStatusFilter) return false;
          const s = quoteSearch.trim().toLowerCase();
          if (!s) return true;
          return (
            q.quote_number.toLowerCase().includes(s) ||
            (q.client_name || '').toLowerCase().includes(s)
          );
        });
        return (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <div className="space-y-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-bark-700" />
                <input
                  type="text"
                  value={quoteSearch}
                  onChange={(e) => setQuoteSearch(e.target.value)}
                  placeholder="Filter by KT# or client..."
                  className="w-full rounded-xl border border-stone-200 bg-cream-50/50 py-1.5 pl-8 pr-2.5 text-xs focus:border-forest-600 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                {['All', 'Draft', 'Released', 'Approved', 'In Production', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setQuoteStatusFilter(st)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      quoteStatusFilter === st
                        ? 'bg-forest-800 text-cream-50'
                        : 'bg-cream-100 text-bark-800 hover:bg-cream-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredQuotes.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-xs text-bark-700">
                No matching quotes in queue.
              </div>
            ) : (
              filteredQuotes.map((q) => {
                const isSelected = q._id === selectedQuoteId;
                return (
                  <button
                    key={q._id}
                    type="button"
                    onClick={() => selectQuote(q)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-terracotta-500 bg-white shadow-md ring-2 ring-terracotta-500/15'
                        : 'border-stone-200 bg-white/80 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-bark-900">
                        {q.quote_number} <span className="text-bark-700">v{q.version || 1}</span>
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          STATUS_BADGE[q.status] || 'bg-cream-200 text-bark-800'
                        }`}
                      >
                        {q.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-bark-900">{q.client_name}</div>
                    <div className="mt-1 flex items-center justify-between font-mono text-xs text-bark-700">
                      <span>{q.quantity} hampers</span>
                      <strong className="text-terracotta-700">
                        {formatINR(q.pricing_breakdown?.grand_total_paise)}
                      </strong>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-8">
            {selectedQuote ? (
              <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-mono text-xl font-extrabold text-bark-900">
                        {selectedQuote.quote_number} (v{selectedQuote.version || 1})
                      </h3>
                      <span
                        className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                          STATUS_BADGE[selectedQuote.status] || 'bg-cream-200 text-bark-800'
                        }`}
                      >
                        {selectedQuote.status}
                      </span>
                      {(selectedQuote._id === justReleasedId || selectedQuote.status === 'Released') && (
                        <motion.span
                          initial={{ scale: 1.35, opacity: 0, rotate: -8 }}
                          animate={{ scale: 1, opacity: 1, rotate: -2 }}
                          transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                          className="rounded-lg border-2 border-emerald-600 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-800"
                        >
                          VERIFIED &amp; RELEASED
                        </motion.span>
                      )}
                      {selectedQuote.stock_reserved && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                          Stock Reserved
                        </span>
                      )}
                      {selectedQuote.tiers?.length > 0 && (
                        <span className="rounded-full bg-terracotta-100 px-2.5 py-0.5 text-[10px] font-bold text-terracotta-800">
                          Multi-Tier ({selectedQuote.tiers.length})
                        </span>
                      )}
                      {selectedQuote.batch_label && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                          {selectedQuote.batch_label}
                        </span>
                      )}
                      {(selectedQuote.child_quote_id || selectedQuote.parent_quote_id) && (
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = selectedQuote.child_quote_id || selectedQuote.parent_quote_id;
                            const match = quotes.find((item) => item._id === targetId);
                            if (match) selectQuote(match);
                          }}
                          className="rounded-full bg-forest-100 px-2.5 py-0.5 text-[10px] font-bold text-forest-900 hover:bg-forest-200"
                        >
                          {selectedQuote.child_quote_id ? 'Open Batch 2 Child →' : '← Back to Batch 1'}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-bark-700">
                      Client: <strong>{selectedQuote.client_name}</strong> ·{' '}
                      {selectedQuote.pricing_breakdown?.destination_state || 'Tamil Nadu'} · GST:{' '}
                      <strong className="uppercase">
                        {selectedQuote.pricing_breakdown?.gst_mode || 'bundled'}
                      </strong>
                    </p>
                    {selectedQuote.client_feedback && (
                      <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-950">
                        <strong>Client Note:</strong> {selectedQuote.client_feedback}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {selectedQuote.pdf_url && selectedQuote.share_token && (
                      <a
                        href={apiUrl(`/api/quotes/shared/${selectedQuote.share_token}/pdf`)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-terracotta-700"
                      >
                        <FileDown className="h-4 w-4" />
                        Download PDF
                      </a>
                    )}
                    {selectedQuote.share_token && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenImpactPassport && onOpenImpactPassport(selectedQuote.share_token)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-forest-600/30 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-800 hover:bg-forest-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Client Approval &amp; QR Passport
                      </button>
                    )}
                  </div>
                </div>

                {/* Editable Line Items */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-bark-800">
                      Line Items &amp; Pricing Override
                    </h4>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-bark-800">Quantity:</label>
                      <input
                        type="number"
                        min={1}
                        value={editQty}
                        onChange={(e) => setEditQty(e.target.value)}
                        className="w-24 rounded-lg border border-stone-200 bg-cream-50 px-2.5 py-1 font-mono text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    {(selectedQuote.items || []).map((item) => (
                      <div
                        key={item.product_id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-cream-50/60 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-bark-900">{item.name}</div>
                          <div className="text-[11px] text-bark-700">
                            {item.artisan_group} · HSN <span className="font-mono">{item.hsn}</span> · GST {item.gst_rate}%
                            {item.admin_price_override && (
                              <span className="ml-1.5 font-semibold text-terracotta-600">
                                (Admin override)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-bark-700">Unit Price (₹):</span>
                          <input
                            type="number"
                            min={1}
                            value={editItemPricesRupees[String(item.product_id)] ?? ''}
                            onChange={(e) =>
                              setEditItemPricesRupees((prev) => ({
                                ...prev,
                                [String(item.product_id)]: e.target.value,
                              }))
                            }
                            className="w-24 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-right font-mono font-bold"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Gatekeeper Validation LEDs */}
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-cream-50/80 p-3 text-[11px] sm:grid-cols-4">
                  {[
                    {
                      label: 'Gatekeeper Status',
                      ok: releaseBlockedReasons.length === 0,
                      text: releaseBlockedReasons.length === 0 ? 'Ready' : 'Blocked',
                    },
                    {
                      label: 'GST Split',
                      ok: true,
                      text: selectedQuote.pricing_breakdown?.tax_split?.type || 'IGST',
                    },
                    {
                      label: 'Box Units',
                      ok: (selectedQuote.items?.length || 0) <= (settings?.box_max_items || 4),
                      text: `${selectedQuote.items?.length || 0}/${settings?.box_max_items || 4} SKUs`,
                    },
                    {
                      label: 'Stock Lock',
                      ok: selectedQuote.stock_reserved || selectedQuote.status === 'Draft' || selectedQuote.status === 'Released',
                      text: selectedQuote.stock_reserved ? 'Atomic Locked' : 'Pending PO',
                    },
                  ].map((led) => (
                    <div key={led.label} className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-stone-200/80">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          led.ok ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]' : 'bg-terracotta-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[9.5px] text-bark-700">{led.label}</div>
                        <div className="truncate font-mono text-[10.5px] font-bold text-bark-900">
                          {led.text}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals Snapshot */}
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-cream-50 p-3.5 text-xs ring-1 ring-stone-200 sm:grid-cols-4">
                  <div>
                    <span className="text-bark-700">Pre-Tax Unit</span>
                    <div className="font-mono font-bold text-bark-900">
                      {formatINR(selectedQuote.pricing_breakdown?.pre_tax_unit_paise)}
                    </div>
                  </div>
                  <div>
                    <span className="text-bark-700">Final Unit (incl. GST)</span>
                    <div className="font-mono font-bold text-terracotta-600">
                      {formatINR(selectedQuote.pricing_breakdown?.final_unit_paise)}
                    </div>
                  </div>
                  <div>
                    <span className="text-bark-700">Grand Total</span>
                    <div className="font-mono font-bold text-bark-900">
                      {formatINR(selectedQuote.pricing_breakdown?.grand_total_paise)}
                    </div>
                  </div>
                  <div>
                    <span className="text-bark-700">Lead Time</span>
                    <div className="font-mono font-bold text-forest-800">
                      {selectedQuote.delivery_estimate?.total_working_days} working days
                    </div>
                  </div>
                </div>

                {selectedQuote.tiers?.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-terracotta-500/30 bg-terracotta-50/40 p-3.5 text-xs">
                    <div className="font-bold text-bark-900">
                      Multi-Recipient Order Tiers ({selectedQuote.tiers.length} tiers · {selectedQuote.quantity} total hampers)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {selectedQuote.tiers.map((tier, idx) => (
                        <div key={idx} className="rounded-lg border border-stone-200 bg-white p-2.5">
                          <div className="flex items-center justify-between font-bold text-bark-900">
                            <span>{tier.tier_label}</span>
                            <span className="font-mono text-terracotta-700">
                              {formatINR(tier.pricing?.grand_total_paise)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-bark-700">
                            {tier.quantity} hampers · {tier.recipient_type} · {formatINR(tier.pricing?.final_unit_paise)}/unit
                          </div>
                          <div className="mt-1 text-[11px] text-bark-600">
                            {(tier.items || []).map((it) => it.name).join(' + ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedQuote.split_delivery?.split_recommended && (
                  <div className="rounded-xl border border-forest-600/25 bg-forest-50 p-3 text-xs text-forest-900">
                    <strong>Split Delivery Schedule ({selectedQuote.split_delivery.total_requested_qty || selectedQuote.quantity + selectedQuote.split_delivery.remaining_qty} total):</strong>{' '}
                    Batch 1: <span className="font-mono font-bold">{selectedQuote.split_delivery.on_time_qty}</span> units in{' '}
                    <span className="font-mono font-bold">{selectedQuote.split_delivery.on_time_days}d</span> (
                    {formatINR(selectedQuote.split_delivery.batch1_total_paise ?? selectedQuote.split_delivery.batch1_pricing?.grand_total_paise)}) + Batch 2:{' '}
                    <span className="font-mono font-bold">{selectedQuote.split_delivery.remaining_qty}</span> units in{' '}
                    <span className="font-mono font-bold">{selectedQuote.split_delivery.remaining_days}d</span> (
                    {formatINR(selectedQuote.split_delivery.batch2_total_paise ?? selectedQuote.split_delivery.batch2_pricing?.grand_total_paise)}) · Combined:{' '}
                    <strong className="font-mono">{formatINR(selectedQuote.split_delivery.combined_total_paise)}</strong>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={quoteActionLoading}
                    onClick={handleSaveQuoteEdits}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-cream-50 px-4 py-2.5 text-xs font-bold text-bark-900 hover:bg-cream-200"
                  >
                    <Save className="h-4 w-4 text-terracotta-600" />
                    Save Quote Edits (v{(selectedQuote.version || 1) + 1})
                  </button>

                  <button
                    type="button"
                    disabled={quoteActionLoading}
                    onClick={handleSyncCatalogPrices}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-forest-600/30 bg-forest-50 px-4 py-2.5 text-xs font-bold text-forest-800 hover:bg-forest-100"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Sync Latest Catalog Prices
                  </button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    disabled={
                      quoteActionLoading ||
                      ['Approved', 'PO Received', 'Logo Proof Approved', 'In Production', 'Dispatched'].includes(selectedQuote.status)
                    }
                    onClick={() => handleReleaseQuote(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-5 py-2.5 text-xs font-bold text-cream-50 shadow-sm hover:bg-forest-900 disabled:opacity-45"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Re-Check &amp; Release Quote
                  </motion.button>
                </div>

                {quoteNotice && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-forest-800">
                    <CheckCircle2 className="h-4 w-4 text-forest-700" />
                    {quoteNotice}
                  </p>
                )}

                {releaseBlockedReasons.length > 0 && (
                  <div className="rounded-xl border border-terracotta-500/45 bg-terracotta-50 p-4 text-xs text-terracotta-950">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                      <div className="space-y-1.5">
                        <p className="font-bold">Gatekeeper Blocked Release:</p>
                        {releaseBlockedReasons.map((r, i) => (
                          <p key={i}>• {r}</p>
                        ))}
                        <button
                          type="button"
                          onClick={() => handleReleaseQuote(true)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-terracotta-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-terracotta-700"
                        >
                          Force Release Override (Admin)
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Glowing Horizontal Bulk Order Milestone Stepper */}
                <div className="border-t border-stone-200 pt-4">
                  <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-bark-800">
                    <Truck className="h-4 w-4 text-forest-700" />
                    Bulk Order Milestone Stepper
                  </h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {ORDER_MILESTONES.map((step, idx) => {
                      const isCurrent = selectedQuote.status === step;
                      const isCompleted = activeMilestoneIndex > idx;
                      return (
                        <button
                          key={step}
                          type="button"
                          disabled={quoteActionLoading}
                          onClick={() => handleMilestoneStatus(step)}
                          className={`relative rounded-xl border px-2.5 py-2.5 text-center text-[11px] font-bold transition ${
                            isCurrent
                              ? 'border-emerald-500 bg-forest-800 text-white shadow-[0_0_15px_rgba(16,185,129,0.35)]'
                              : isCompleted
                              ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900'
                              : 'border-stone-200 bg-cream-50 text-bark-800 hover:bg-cream-200'
                          }`}
                        >
                          <span className="block font-mono text-[9px] opacity-75">
                            0{idx + 1}
                          </span>
                          {step}
                        </button>
                      );
                    })}
                  </div>
                  {selectedQuote.status !== 'Cancelled' && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={quoteActionLoading}
                        onClick={() => handleMilestoneStatus('Cancelled')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-800 hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel Order &amp; Restore Stock
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-bark-700">
                Select a quote from the queue to inspect, edit, release, or update fulfillment milestones.
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* TAB 2: CATALOG & GLOBAL GST SETTINGS */}
      {activeTab === 'catalog' && (
        <div className="space-y-5">
          {settings && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-bark-900">
                  <SettingsIcon className="h-4 w-4 text-forest-700" />
                  Global GST Billing Mode
                </h3>
                <p className="text-xs text-bark-700">
                  Bundled applies highest item rate across the hamper; Itemised calculates HSN-wise GST per product line.
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-xl bg-cream-100 p-1">
                {['bundled', 'itemised'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleToggleGstMode(mode)}
                    className={`rounded-lg px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                      settings.gst_mode === mode
                        ? 'bg-forest-800 text-cream-50 shadow-sm'
                        : 'text-bark-800 hover:bg-cream-200'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {settings && settingsDraft && (
            <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-bark-900">
                    <SlidersHorizontal className="h-4 w-4 text-terracotta-600" />
                    Branding &amp; Logistics Settings
                  </h3>
                  <p className="text-xs text-bark-700">
                    Live packaging, freight, box constraints, SLA working days, and branding fee controls.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={handleSaveFullSettings}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest-800 px-4 py-2 text-xs font-bold text-cream-50 hover:bg-forest-900 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingSettings ? 'Saving...' : 'Save Logistics Settings'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Packaging (₹/box)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={settingsDraft.packaging_cost_rupees}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, packaging_cost_rupees: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Intra-State Freight (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.intra_state_freight_rupees}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, intra_state_freight_rupees: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Inter-State Freight (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.inter_state_freight_rupees}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, inter_state_freight_rupees: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Box Max Items / Units</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={settingsDraft.box_max_items}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, box_max_items: e.target.value }))}
                      className="w-full rounded-lg border border-stone-200 px-2 py-1.5 font-mono font-bold"
                      title="Max distinct items per box"
                    />
                    <input
                      type="number"
                      min={1}
                      value={settingsDraft.box_max_size_units}
                      onChange={(e) => setSettingsDraft((s) => ({ ...s, box_max_size_units: e.target.value }))}
                      className="w-full rounded-lg border border-stone-200 px-2 py-1.5 font-mono font-bold"
                      title="Max size units per box"
                    />
                  </div>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Proof SLA (days)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.proof_days}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, proof_days: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">QC &amp; Packing (days)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.qc_packing_days}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, qc_packing_days: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-bark-800">Transit (days)</span>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.transit_days}
                    onChange={(e) => setSettingsDraft((s) => ({ ...s, transit_days: e.target.value }))}
                    className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 font-mono font-bold"
                  />
                </label>
              </div>

              {brandingOptions.length > 0 && (
                <div className="border-t border-stone-200 pt-3">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-bark-800">
                    Branding Rates &amp; Capacity
                  </h4>
                  <div className="grid gap-2.5 md:grid-cols-3">
                    {brandingOptions.map((b) => {
                      const bd = brandingDrafts[b._id] || {};
                      return (
                        <div key={b._id} className="rounded-xl border border-stone-200 bg-cream-50/60 p-3 text-xs">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="font-bold capitalize text-bark-900">
                              {b.method.replace('_', ' ')}
                            </span>
                            <button
                              type="button"
                              disabled={savingBrandingId === b._id}
                              onClick={() => handleSaveBranding(b._id)}
                              className="rounded-lg bg-terracotta-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-terracotta-700 disabled:opacity-50"
                            >
                              {savingBrandingId === b._id ? '...' : 'Save'}
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <label>
                              <span className="block text-[10px] text-bark-700">₹/unit</span>
                              <input
                                type="number"
                                min={0}
                                value={bd.cost_per_unit_rupees ?? 0}
                                onChange={(e) =>
                                  setBrandingDrafts((prev) => ({
                                    ...prev,
                                    [b._id]: { ...prev[b._id], cost_per_unit_rupees: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-stone-200 bg-white px-1.5 py-1 font-mono text-[11px] font-bold"
                              />
                            </label>
                            <label>
                              <span className="block text-[10px] text-bark-700">Setup ₹</span>
                              <input
                                type="number"
                                min={0}
                                value={bd.setup_fee_rupees ?? 0}
                                onChange={(e) =>
                                  setBrandingDrafts((prev) => ({
                                    ...prev,
                                    [b._id]: { ...prev[b._id], setup_fee_rupees: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-stone-200 bg-white px-1.5 py-1 font-mono text-[11px] font-bold"
                              />
                            </label>
                            <label>
                              <span className="block text-[10px] text-bark-700">Cap/day</span>
                              <input
                                type="number"
                                min={1}
                                value={bd.daily_capacity ?? 250}
                                onChange={(e) =>
                                  setBrandingDrafts((prev) => ({
                                    ...prev,
                                    [b._id]: { ...prev[b._id], daily_capacity: e.target.value },
                                  }))
                                }
                                className="w-full rounded border border-stone-200 bg-white px-1.5 py-1 font-mono text-[11px] font-bold"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {catalogMsg && (
            <div className="rounded-xl border border-emerald-600/25 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950">
              {catalogMsg}
            </div>
          )}

          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-bark-900">Artisan Catalog Inline Editor</h3>
            <button
              type="button"
              onClick={() => setShowNewProductForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta-600 px-4 py-2 text-xs font-bold text-white hover:bg-terracotta-700"
            >
              <PackagePlus className="h-4 w-4" />
              {showNewProductForm ? 'Cancel' : 'Add Product'}
            </button>
          </div>

          {showNewProductForm && (
            <form
              onSubmit={handleCreateProduct}
              className="grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-3"
            >
              <input
                required
                placeholder="Product Name"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                className="rounded-lg border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs"
              />
              <select
                value={newProduct.category}
                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                className="rounded-lg border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs"
              >
                {['Drinkware', 'Desk', 'Food', 'Textile', 'Decor'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                placeholder="Price (₹)"
                value={newProduct.price_rupees}
                onChange={(e) => setNewProduct({ ...newProduct, price_rupees: e.target.value })}
                className="rounded-lg border border-stone-200 bg-cream-50/40 px-3 py-2 font-mono text-xs"
              />
              <input
                required
                placeholder="Artisan Group"
                value={newProduct.artisan_group}
                onChange={(e) => setNewProduct({ ...newProduct, artisan_group: e.target.value })}
                className="rounded-lg border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Artisan Location"
                value={newProduct.artisan_location}
                onChange={(e) => setNewProduct({ ...newProduct, artisan_location: e.target.value })}
                className="rounded-lg border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs"
              />
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-cream-50 px-3 py-2 text-xs font-bold text-bark-800 hover:bg-cream-200">
                <ImagePlus className="h-3.5 w-3.5 text-terracotta-600" />
                {uploadingPhotoForId === 'new'
                  ? 'Uploading...'
                  : newProduct.image_url
                    ? 'Photo Attached ✓'
                    : 'Upload Photo (PNG/JPG/WebP)'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleUploadProductPhoto(e.target.files?.[0], 'new')}
                />
              </label>
              <button
                type="submit"
                className="rounded-lg bg-forest-800 px-4 py-2 text-xs font-bold text-cream-50 hover:bg-forest-900 sm:col-span-3"
              >
                Create Catalog Product
              </button>
            </form>
          )}

          <div className="hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm md:block">
            <table className="min-w-full divide-y divide-stone-200 text-xs">
              <thead className="bg-cream-100 text-left font-bold text-bark-900">
                <tr>
                  <th className="px-4 py-3">Product &amp; Artisan</th>
                  <th className="px-3 py-3">Price (₹)</th>
                  <th className="px-3 py-3">Stock</th>
                  <th className="px-3 py-3">Daily Cap</th>
                  <th className="px-3 py-3">GST %</th>
                  <th className="px-3 py-3">Score</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 bg-white">
                {products.map((p) => {
                  const d = productDrafts[p._id] || {};
                  return (
                    <tr key={p._id} className="hover:bg-cream-50/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {p.image_url ? (
                            <img
                              src={
                                p.image_url.startsWith('/uploads/')
                                  ? apiUrl(p.image_url)
                                  : p.image_url
                              }
                              alt={p.name}
                              className="h-9 w-9 shrink-0 rounded-lg border border-stone-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-cream-50 text-[9px] font-bold text-bark-700">
                              SVG
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-bark-900">
                              <span>{p.name}</span>
                              {!p.is_simulated && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-900">
                                  Verified
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-bark-700">
                              {p.category} · {p.artisan_group}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          value={d.price_rupees ?? ''}
                          onChange={(e) =>
                            setProductDrafts((prev) => ({
                              ...prev,
                              [p._id]: { ...prev[p._id], price_rupees: e.target.value },
                            }))
                          }
                          className="w-20 rounded-lg border border-stone-200 px-2 py-1 text-right font-mono font-bold"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={0}
                          value={d.stock ?? ''}
                          onChange={(e) =>
                            setProductDrafts((prev) => ({
                              ...prev,
                              [p._id]: { ...prev[p._id], stock: e.target.value },
                            }))
                          }
                          className="w-16 rounded-lg border border-stone-200 px-2 py-1 text-right font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={1}
                          value={d.daily_capacity ?? ''}
                          onChange={(e) =>
                            setProductDrafts((prev) => ({
                              ...prev,
                              [p._id]: { ...prev[p._id], daily_capacity: e.target.value },
                            }))
                          }
                          className="w-16 rounded-lg border border-stone-200 px-2 py-1 text-right font-mono"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={d.gst_rate ?? 5}
                          onChange={(e) =>
                            setProductDrafts((prev) => ({
                              ...prev,
                              [p._id]: { ...prev[p._id], gst_rate: Number(e.target.value) },
                            }))
                          }
                          className="rounded-lg border border-stone-200 px-2 py-1 font-mono"
                        >
                          <option value={5}>5%</option>
                          <option value={12}>12%</option>
                          <option value={18}>18%</option>
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={d.premium_score ?? 80}
                          onChange={(e) =>
                            setProductDrafts((prev) => ({
                              ...prev,
                              [p._id]: { ...prev[p._id], premium_score: e.target.value },
                            }))
                          }
                          className="w-14 rounded-lg border border-stone-200 px-2 py-1 text-right font-mono"
                        />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <label className="cursor-pointer rounded-lg border border-stone-200 bg-cream-50 px-2 py-1.5 text-[11px] font-bold text-bark-800 hover:bg-cream-200">
                            {uploadingPhotoForId === p._id ? '...' : 'Photo'}
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) => handleUploadProductPhoto(e.target.files?.[0], p._id)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleOpenSlabModal(p)}
                            className="rounded-lg border border-stone-200 bg-cream-50 px-2 py-1.5 text-[11px] font-bold text-bark-800 hover:bg-cream-200"
                          >
                            Slabs
                          </button>
                          <button
                            type="button"
                            disabled={savingProductId === p._id}
                            onClick={() => handleSaveProduct(p._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-forest-800 px-2.5 py-1.5 text-[11px] font-bold text-cream-50 hover:bg-forest-900 disabled:opacity-50"
                          >
                            <Save className="h-3 w-3" />
                            {savingProductId === p._id ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Product Cards */}
          <div className="space-y-3 md:hidden">
            {products.map((p) => {
              const d = productDrafts[p._id] || {};
              return (
                <div key={p._id} className="rounded-2xl border border-stone-200 bg-white p-4 text-xs shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-bark-900">{p.name}</div>
                      <div className="text-[11px] text-bark-700">
                        {p.category} · {p.artisan_group}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingProductId === p._id}
                      onClick={() => handleSaveProduct(p._id)}
                      className="rounded-lg bg-forest-800 px-3 py-1.5 text-[11px] font-bold text-cream-50"
                    >
                      {savingProductId === p._id ? '...' : 'Save'}
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <label>
                      <span className="text-[10px] text-bark-700">Price ₹</span>
                      <input
                        type="number"
                        value={d.price_rupees ?? ''}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({
                            ...prev,
                            [p._id]: { ...prev[p._id], price_rupees: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-stone-200 px-2 py-1 font-mono font-bold"
                      />
                    </label>
                    <label>
                      <span className="text-[10px] text-bark-700">Stock</span>
                      <input
                        type="number"
                        value={d.stock ?? ''}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({
                            ...prev,
                            [p._id]: { ...prev[p._id], stock: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-stone-200 px-2 py-1 font-mono"
                      />
                    </label>
                    <label>
                      <span className="text-[10px] text-bark-700">Cap/day</span>
                      <input
                        type="number"
                        value={d.daily_capacity ?? ''}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({
                            ...prev,
                            [p._id]: { ...prev[p._id], daily_capacity: e.target.value },
                          }))
                        }
                        className="w-full rounded-lg border border-stone-200 px-2 py-1 font-mono"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          {slabModalProduct && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-bark-950/50 p-4 backdrop-blur-sm">
              <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
                <div className="flex items-start justify-between border-b border-stone-200 pb-3">
                  <div>
                    <h4 className="text-base font-extrabold text-bark-900">
                      Volume Price Slabs — {slabModalProduct.name}
                    </h4>
                    <p className="text-xs text-bark-700">
                      Base price: <span className="font-mono font-bold">{formatINR(slabModalProduct.price_paise)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlabModalProduct(null)}
                    className="rounded-lg p-1 text-bark-700 hover:bg-cream-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {loadingSlabs ? (
                  <p className="py-6 text-center text-xs text-bark-700">Loading volume slabs...</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {slabDrafts.map((s, idx) => (
                      <div key={idx} className="grid grid-cols-12 items-end gap-2 text-xs">
                        <label className="col-span-3">
                          <span className="text-[10px] font-semibold text-bark-700">Min Qty</span>
                          <input
                            type="number"
                            min={1}
                            value={s.min_qty}
                            onChange={(e) =>
                              setSlabDrafts((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, min_qty: e.target.value } : row))
                              )
                            }
                            className="w-full rounded-lg border border-stone-200 px-2 py-1.5 font-mono"
                          />
                        </label>
                        <label className="col-span-4">
                          <span className="text-[10px] font-semibold text-bark-700">Max Qty</span>
                          <input
                            type="number"
                            min={1}
                            value={s.max_qty}
                            onChange={(e) =>
                              setSlabDrafts((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, max_qty: e.target.value } : row))
                              )
                            }
                            className="w-full rounded-lg border border-stone-200 px-2 py-1.5 font-mono"
                          />
                        </label>
                        <label className="col-span-4">
                          <span className="text-[10px] font-semibold text-bark-700">Unit Price (₹)</span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={s.unit_price_rupees}
                            onChange={(e) =>
                              setSlabDrafts((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, unit_price_rupees: e.target.value } : row
                                )
                              )
                            }
                            className="w-full rounded-lg border border-stone-200 px-2 py-1.5 font-mono font-bold"
                          />
                        </label>
                        <div className="col-span-1">
                          {slabDrafts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setSlabDrafts((prev) => prev.filter((_, i) => i !== idx))}
                              className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                              title="Remove slab"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    <div className="flex items-center justify-between pt-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSlabDrafts((prev) => [
                            ...prev,
                            { min_qty: 500, max_qty: 999999, unit_price_rupees: Number((slabModalProduct.price_paise / 100).toFixed(2)) },
                          ])
                        }
                        className="text-xs font-bold text-terracotta-600 hover:underline"
                      >
                        + Add Slab Breakpoint
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSlabModalProduct(null)}
                          className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-bold text-bark-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingSlabs}
                          onClick={handleSaveSlabs}
                          className="rounded-lg bg-forest-800 px-4 py-1.5 text-xs font-bold text-cream-50 hover:bg-forest-900 disabled:opacity-50"
                        >
                          {savingSlabs ? 'Saving...' : 'Save Slabs'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
