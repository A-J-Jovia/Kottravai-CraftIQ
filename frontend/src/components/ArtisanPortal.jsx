import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Factory,
  Gauge,
  MapPin,
  MessageSquarePlus,
  Package,
  Plus,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { formatINR } from './CatalogExplorer';
import { AnimatedNumber } from './MotionPrimitives';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';

export default function ArtisanPortal({ onDataUpdated }) {
  const { addToast } = useToast();
  const [clusters, setClusters] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedSkuId, setSelectedSkuId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [dailyCapInput, setDailyCapInput] = useState(25);
  const [storyDraft, setStoryDraft] = useState('');
  const [statusNoteDraft, setStatusNoteDraft] = useState('');
  const [savingCap, setSavingCap] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  async function fetchClusters(keepSelection = true) {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(apiUrl('/api/artisans/clusters'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load artisan clusters');
      const list = data.clusters || [];
      setClusters(list);
      if (list.length > 0) {
        const target =
          keepSelection && selectedGroup
            ? list.find((c) => c.artisan_group === selectedGroup) || list[0]
            : list[0];
        syncSelection(target);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to Artisan Hub API');
    } finally {
      setLoading(false);
    }
  }

  function syncSelection(cluster) {
    if (!cluster) return;
    setSelectedGroup(cluster.artisan_group);
    setDailyCapInput(cluster.avg_daily_capacity || 25);
    setStoryDraft(cluster.artisan_story || '');
    setStatusNoteDraft(cluster.live_status_note || '');
    setSelectedSkuId('');
  }

  useEffect(() => {
    fetchClusters(false);
  }, []);

  const activeCluster = useMemo(
    () => clusters.find((c) => c.artisan_group === selectedGroup) || null,
    [clusters, selectedGroup]
  );

  const totalNetworkStock = useMemo(
    () => clusters.reduce((s, c) => s + (c.total_ready_stock || 0), 0),
    [clusters]
  );

  const totalActiveOrders = useMemo(
    () => clusters.reduce((s, c) => s + (c.active_orders?.length || 0), 0),
    [clusters]
  );

  async function handleCapacityUpdate({ stockDelta = null, updateCap = false }) {
    if (!activeCluster) return;
    setSavingCap(true);
    setNotice('');
    setError('');
    try {
      const body = {};
      if (selectedSkuId) body.product_id = selectedSkuId;
      if (stockDelta != null) body.stock_delta = stockDelta;
      if (updateCap) body.daily_capacity = Math.max(1, Math.round(Number(dailyCapInput) || 1));

      const res = await fetch(
        apiUrl(`/api/artisans/clusters/${encodeURIComponent(activeCluster.artisan_group)}/capacity`),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Capacity update failed');

      setNotice(
        stockDelta != null
          ? `Logged +${stockDelta} handcrafted units into ready stock for ${activeCluster.artisan_group}.`
          : `Updated workshop output to ${data.products[0]?.daily_capacity}/day — Buyer Studio delivery engine synced live.`
      );
      addToast({
        title: stockDelta != null ? `+${stockDelta} Units Logged` : 'Workshop Capacity Synced',
        message: `${activeCluster.artisan_group} updated live in MongoDB.`,
        variant: 'success',
      });
      await fetchClusters(true);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update workshop telemetry');
    } finally {
      setSavingCap(false);
    }
  }

  async function handlePublishNote(e) {
    e.preventDefault();
    if (!activeCluster) return;
    setSavingNote(true);
    setNotice('');
    setError('');
    try {
      const res = await fetch(
        apiUrl(`/api/artisans/clusters/${encodeURIComponent(activeCluster.artisan_group)}/note`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            artisan_story: storyDraft,
            live_status_note: statusNoteDraft,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish workshop note');

      setNotice(
        `Published workshop update & artisan story for ${activeCluster.artisan_group} — live on QR Impact Passports.`
      );
      addToast({
        title: 'Published to QR Impact Passports',
        message: activeCluster.artisan_group,
        variant: 'info',
      });
      await fetchClusters(true);
      if (onDataUpdated) await onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save cluster note');
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Hero */}
      <section className="rounded-2xl border border-forest-600/20 bg-gradient-to-r from-emerald-950 via-forest-800 to-forest-700 p-6 text-cream-50 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
              <Activity className="h-3.5 w-3.5" />
              Live Tamil Nadu Cluster Telemetry
            </span>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Kottravai Artisan Collective Hub
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-emerald-100/90">
              Cluster leaders log daily crafted inventory, adjust workshop output capacity, and share live workshop notes straight to buyer Impact Passports.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
              <div className="text-[10px] text-emerald-100">Clusters</div>
              <div className="font-mono text-lg font-extrabold">{clusters.length}</div>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
              <div className="text-[10px] text-emerald-100">Ready Stock</div>
              <div className="font-mono text-lg font-extrabold">
                <AnimatedNumber value={totalNetworkStock} format={(v) => Math.round(v).toLocaleString('en-IN')} />
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
              <div className="text-[10px] text-emerald-100">Active POs</div>
              <div className="font-mono text-lg font-extrabold">{totalActiveOrders}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Cluster Telemetry Tiles Strip */}
      {clusters.length > 0 && (
        <section className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {clusters.slice(0, 8).map((c) => {
            const active = c.artisan_group === selectedGroup;
            return (
              <motion.button
                key={c.artisan_group}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => syncSelection(c)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-terracotta-500 bg-white shadow-heirloom ring-2 ring-terracotta-500/20'
                    : 'border-stone-200 bg-white/85 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-extrabold text-bark-900">
                    {c.artisan_group}
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      c.total_ready_stock > 0 ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </div>
                <div className="mt-1 truncate text-[10px] text-forest-700">{c.artisan_location}</div>
                <div className="mt-2 flex items-center justify-between font-mono text-[11px]">
                  <span className="font-semibold text-bark-800">{c.total_ready_stock} stock</span>
                  <span className="font-bold text-terracotta-700">{c.avg_daily_capacity}/d</span>
                </div>
              </motion.button>
            );
          })}
        </section>
      )}

      {/* Cluster Selector Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-bold text-bark-900">
            <Users className="h-4 w-4 text-terracotta-600" />
            Select Collective:
          </label>
          <select
            value={selectedGroup}
            onChange={(e) => {
              const found = clusters.find((c) => c.artisan_group === e.target.value);
              syncSelection(found);
            }}
            className="min-w-[260px] rounded-xl border border-stone-200 bg-cream-50/60 px-3.5 py-2 text-xs font-bold text-bark-900 focus:border-forest-600 focus:outline-none"
          >
            {clusters.map((c) => (
              <option key={c.artisan_group} value={c.artisan_group}>
                {c.artisan_group} ({c.artisan_location}) · {c.total_ready_stock} in stock
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => fetchClusters(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-cream-50 px-3.5 py-2 text-xs font-bold text-bark-800 hover:bg-cream-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </button>
      </section>

      {notice && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-2xl border border-emerald-600/30 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-950"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          {notice}
        </motion.div>
      )}

      {error && (
        <div className="rounded-2xl border border-terracotta-500/40 bg-terracotta-50 px-4 py-3 text-xs font-bold text-terracotta-900">
          {error}
        </div>
      )}

      {activeCluster && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 7 columns: Live Controls + SKUs */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-bark-900">
                    {activeCluster.artisan_group}
                  </h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-forest-700">
                    <MapPin className="h-3.5 w-3.5" />
                    {activeCluster.artisan_location} · {activeCluster.sku_count} SKU(s)
                  </p>
                </div>
                <div className="flex gap-2 font-mono text-xs">
                  <span className="rounded-xl bg-forest-50 px-3 py-1.5 font-bold text-forest-800 ring-1 ring-forest-600/20">
                    Stock: {activeCluster.total_ready_stock}
                  </span>
                  <span className="rounded-xl bg-terracotta-50 px-3 py-1.5 font-bold text-terracotta-800 ring-1 ring-terracotta-500/20">
                    {activeCluster.avg_daily_capacity}/day avg
                  </span>
                </div>
              </div>

              {/* Target SKU + Quick Stock Log */}
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs">
                    <span className="font-bold text-bark-800">Target SKU Scope</span>
                    <select
                      value={selectedSkuId}
                      onChange={(e) => {
                        const skuId = e.target.value;
                        setSelectedSkuId(skuId);
                        if (skuId) {
                          const foundSku = activeCluster.skus.find((s) => s._id === skuId);
                          if (foundSku) setDailyCapInput(foundSku.daily_capacity);
                        } else {
                          setDailyCapInput(activeCluster.avg_daily_capacity);
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs font-semibold text-bark-900"
                    >
                      <option value="">All {activeCluster.sku_count} SKU(s) in cluster</option>
                      {activeCluster.skus.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name} (Stock {s.stock}, {s.daily_capacity}/day)
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="text-xs">
                    <span className="font-bold text-bark-800">Log Today&apos;s Completed Units</span>
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        disabled={savingCap}
                        onClick={() => handleCapacityUpdate({ stockDelta: 10 })}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-forest-700 px-3 py-2 text-xs font-bold text-cream-50 hover:bg-forest-800 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        +10 Crafted
                      </button>
                      <button
                        type="button"
                        disabled={savingCap}
                        onClick={() => handleCapacityUpdate({ stockDelta: 25 })}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-terracotta-600 px-3 py-2 text-xs font-bold text-white hover:bg-terracotta-700 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        +25 Crafted
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Daily Capacity Slider + Input */}
                <div className="rounded-xl border border-stone-200 bg-cream-50/60 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-bark-900">
                      <Gauge className="h-4 w-4 text-terracotta-600" />
                      Daily Workshop Output Capacity (units/working day)
                    </span>
                    <span className="font-mono font-bold text-forest-800">
                      {dailyCapInput} units/day ·{' '}
                      <span className="text-terracotta-700">
                        Est. 500u lead: ~
                        {Math.ceil(
                          Math.max(0, 500 - (activeCluster.total_ready_stock || 0)) /
                            Math.max(1, Number(dailyCapInput) || 1)
                        ) + 10}
                        d
                      </span>
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <input
                      type="range"
                      min={5}
                      max={200}
                      value={dailyCapInput}
                      onChange={(e) => setDailyCapInput(Number(e.target.value))}
                      className="flex-1 accent-terracotta-600"
                    />
                    <input
                      type="number"
                      min={1}
                      value={dailyCapInput}
                      onChange={(e) => setDailyCapInput(e.target.value)}
                      className="w-20 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-right font-mono text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={savingCap}
                      onClick={() => handleCapacityUpdate({ updateCap: true })}
                      className="rounded-xl bg-bark-900 px-4 py-2 text-xs font-bold text-white hover:bg-bark-800 disabled:opacity-50"
                    >
                      Apply Capacity
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Cluster SKUs */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h4 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-bark-900">
                <Package className="h-4 w-4 text-forest-700" />
                Cluster SKUs ({activeCluster.sku_count})
              </h4>
              <div className="space-y-2.5">
                {activeCluster.skus.map((sku) => (
                  <div
                    key={sku._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-cream-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductArtwork
                        category={sku.category}
                        mockupSurface={sku.mockup_surface}
                        name={sku.name}
                        imageUrl={sku.image_url}
                        size="sm"
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-bold text-bark-900">{sku.name}</div>
                        <div className="text-[11px] text-bark-700">
                          {sku.category} · {formatINR(sku.price_paise)}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="font-bold text-forest-800">{sku.stock} in stock</div>
                      <div className="text-[11px] text-terracotta-700">{sku.daily_capacity}/day</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 columns: Active Orders + Workshop Note / Story */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h4 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-bark-900">
                <ClipboardList className="h-4 w-4 text-terracotta-600" />
                Active Production Orders ({activeCluster.active_orders.length})
              </h4>
              {activeCluster.active_orders.length === 0 ? (
                <p className="rounded-xl bg-cream-50 p-3 text-xs text-bark-700">
                  No active corporate production orders queued for this cluster yet. Approved client orders appear here automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeCluster.active_orders.map((ord) => (
                    <div
                      key={ord._id}
                      className="rounded-xl border border-stone-200 bg-cream-50/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold text-bark-900">
                        <span className="font-mono">{ord.quote_number}</span>
                        <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-bold text-forest-800">
                          {ord.status}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-bark-700">
                        <span>{ord.client_name}</span>
                        <span className="font-mono font-bold">
                          {ord.quantity} hampers
                          {ord.total_working_days ? ` · ${ord.total_working_days}d` : ''}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handlePublishNote}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-bark-900">
                <MessageSquarePlus className="h-4 w-4 text-forest-700" />
                Workshop Dispatch Note &amp; Story
              </h4>
              <p className="text-[11px] text-bark-700">
                Updates published here sync directly to buyer-facing <strong>QR Impact Passports</strong>.
              </p>

              <label className="block text-xs">
                <span className="font-semibold text-bark-800">Live Workshop Note / Thank-You</span>
                <input
                  type="text"
                  value={statusNoteDraft}
                  onChange={(e) => setStatusNoteDraft(e.target.value)}
                  placeholder='e.g. "Batch glazing complete — 42 weavers active today in Madurai!"'
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs text-bark-900 focus:border-forest-600 focus:outline-none"
                />
              </label>

              <label className="block text-xs">
                <span className="font-semibold text-bark-800">Collective Story</span>
                <textarea
                  rows={3}
                  value={storyDraft}
                  onChange={(e) => setStoryDraft(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-cream-50/40 px-3 py-2 text-xs text-bark-900 focus:border-forest-600 focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={savingNote}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 py-2.5 text-xs font-bold text-cream-50 hover:bg-forest-900 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {savingNote ? 'Publishing Update...' : 'Publish to Impact Passports'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
