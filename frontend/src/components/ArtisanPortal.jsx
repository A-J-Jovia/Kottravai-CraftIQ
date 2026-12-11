import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Hammer,
  MapPin,
  PackageCheck,
  RefreshCw,
  Plus,
  Save,
  Send,
  Factory,
  Sparkles,
  CheckCircle2,
  ClipboardList,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';
import {
  AnimatedCheckmark,
  AnimatedNumber,
  MaskedTextReveal,
  SpotlightCard,
  MagneticButton,
  ShimmerSkeleton,
} from './MotionPrimitives';

export default function ArtisanPortal({ onDataUpdated }) {
  const { addToast } = useToast();
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [capacityInput, setCapacityInput] = useState('');
  const [storyInput, setStoryInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [savingCap, setSavingCap] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  const loadClusters = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/artisans/clusters'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load clusters');
      const list = data.clusters || [];
      setClusters(list);
      setSelectedGroup((prev) => {
        if (prev && list.some((c) => c.artisan_group === prev)) return prev;
        return list[0]?.artisan_group || '';
      });
    } catch (err) {
      addToast(err.message || 'Could not load artisan clusters', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadClusters();
  }, [loadClusters]);

  const activeCluster = useMemo(
    () => clusters.find((c) => c.artisan_group === selectedGroup) || clusters[0] || null,
    [clusters, selectedGroup]
  );

  useEffect(() => {
    if (!activeCluster) return;
    const avgCap =
      activeCluster.skus?.length > 0
        ? Math.round(activeCluster.combined_daily_capacity / activeCluster.skus.length)
        : 25;
    setCapacityInput(String(avgCap));
    setStoryInput(activeCluster.artisan_story || '');
    setNoteInput(activeCluster.live_status_note || '');
  }, [activeCluster]);

  async function handleStockDelta(delta, productId = null) {
    if (!activeCluster) return;
    setSavingCap(true);
    try {
      const res = await fetch(
        apiUrl(`/api/artisans/clusters/${encodeURIComponent(activeCluster.artisan_group)}/capacity`),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            stock_delta: delta,
            ...(productId ? { product_id: productId } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Stock update failed');
      addToast(
        `Logged +${delta} ready units for ${activeCluster.artisan_group}`,
        'success'
      );
      await loadClusters();
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingCap(false);
    }
  }

  async function handleSaveCapacity(e) {
    e.preventDefault();
    if (!activeCluster) return;
    setSavingCap(true);
    try {
      const res = await fetch(
        apiUrl(`/api/artisans/clusters/${encodeURIComponent(activeCluster.artisan_group)}/capacity`),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ daily_capacity: Number(capacityInput) }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Capacity update failed');
      addToast(`Updated daily workshop capacity for ${activeCluster.artisan_group}`, 'success');
      await loadClusters();
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingCap(false);
    }
  }

  async function handleSaveNote(e) {
    e.preventDefault();
    if (!activeCluster) return;
    setSavingNote(true);
    try {
      const res = await fetch(
        apiUrl(`/api/artisans/clusters/${encodeURIComponent(activeCluster.artisan_group)}/note`),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            live_status_note: noteInput,
            artisan_story: storyInput,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish workshop note');
      addToast('Workshop update published live to QR Impact Passports!', 'success');
      await loadClusters();
      onDataUpdated?.();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingNote(false);
    }
  }

  const totalNetworkStock = useMemo(
    () => clusters.reduce((s, c) => s + (c.total_ready_stock || 0), 0),
    [clusters]
  );

  if (loading && clusters.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-5">
        <ShimmerSkeleton className="h-36 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <ShimmerSkeleton className="h-64 rounded-2xl" />
          <ShimmerSkeleton className="h-64 lg:col-span-2 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-[#0F1B15] via-[#080F0C] to-[#13100A] p-6 sm:p-8 shadow-obsidian flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200">
            <Factory className="h-3.5 w-3.5" /> Live Cluster Capacity Telemetry
          </span>
          <MaskedTextReveal>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
              Tamil Nadu Artisan Collective Hub
            </h2>
          </MaskedTextReveal>
          <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
            Cluster leaders log daily finished units and workshop output capacity here. Every update instantly recalculates buyer delivery timelines and split-order splits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-center">
            <span className="font-mono text-xl font-bold text-emerald-300 block">
              {clusters.length}
            </span>
            <span className="text-[10px] uppercase text-zinc-400">Active Clusters</span>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-center">
            <span className="font-mono text-xl font-bold text-champagne-300 block">
              <AnimatedNumber value={totalNetworkStock} format={(v) => Math.round(v).toLocaleString('en-IN')} />
            </span>
            <span className="text-[10px] uppercase text-zinc-400">Total Ready Units</span>
          </div>
          <button
            type="button"
            onClick={loadClusters}
            className="rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] p-3 text-zinc-200"
            title="Refresh telemetry"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Cluster Switcher Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {clusters.map((c) => {
          const active = c.artisan_group === activeCluster?.artisan_group;
          return (
            <button
              key={c.artisan_group}
              type="button"
              onClick={() => setSelectedGroup(c.artisan_group)}
              className={`text-left rounded-2xl border p-4 transition-all ${
                active
                  ? 'border-emerald-400/55 bg-emerald-500/15 shadow-emeraldGlow'
                  : 'border-white/10 bg-[#0B120F]/90 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-champagne-300 truncate">
                  {c.artisan_location}
                </span>
                {active && <AnimatedCheckmark className="h-3.5 w-3.5 text-emerald-300 shrink-0" />}
              </div>
              <p className="text-sm font-bold text-white mt-1 line-clamp-1">
                {c.artisan_group}
              </p>
              <div className="flex items-center justify-between mt-3 pt-2 border-t border-white/10 text-[11px] font-mono">
                <span className="text-emerald-300">{c.total_ready_stock} stock</span>
                <span className="text-zinc-400">{c.sku_count} SKUs</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Cluster Workshop Workbench */}
      {activeCluster && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Stock, Capacity & SKUs */}
          <div className="lg:col-span-7 space-y-5">
            <SpotlightCard className="rounded-2xl border border-white/10 bg-[#0B120F]/95 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-champagne-300">
                    <MapPin className="h-3.5 w-3.5" /> {activeCluster.artisan_location}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">
                    {activeCluster.artisan_group}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <MagneticButton
                    type="button"
                    disabled={savingCap}
                    onClick={() => handleStockDelta(10)}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/30 px-3 py-2 text-xs font-bold text-emerald-200"
                  >
                    <Plus className="h-3.5 w-3.5" /> +10 Crafted Today
                  </MagneticButton>
                  <MagneticButton
                    type="button"
                    disabled={savingCap}
                    onClick={() => handleStockDelta(25)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 font-bold px-3 py-2 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> +25 Batch
                  </MagneticButton>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/45 p-3">
                  <span className="text-zinc-400 block">Cluster Ready Stock</span>
                  <span className="font-mono text-lg font-bold text-emerald-300">
                    {activeCluster.total_ready_stock} units
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/45 p-3">
                  <span className="text-zinc-400 block">Combined Daily Output</span>
                  <span className="font-mono text-lg font-bold text-champagne-300">
                    {activeCluster.combined_daily_capacity}/day
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/45 p-3">
                  <span className="text-zinc-400 block">Active Orders</span>
                  <span className="font-mono text-lg font-bold text-white">
                    {activeCluster.active_orders?.length || 0}
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleSaveCapacity}
                className="flex flex-wrap items-end gap-3 pt-3 border-t border-white/10"
              >
                <div className="flex-1 min-w-[180px]">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Set Cluster Daily Capacity (Units / SKU / Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={capacityInput}
                    onChange={(e) => setCapacityInput(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-sm font-mono text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <MagneticButton
                  type="submit"
                  disabled={savingCap}
                  className="inline-flex items-center gap-2 rounded-xl bg-champagne-400 hover:bg-champagne-300 text-obsidian-950 font-bold px-4 py-2.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Update Output Capacity
                </MagneticButton>
              </form>
            </SpotlightCard>

            {/* Cluster SKUs */}
            <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                <Hammer className="h-3.5 w-3.5 text-champagne-300" /> Craft SKUs in this Cluster
              </h4>
              <div className="space-y-2.5">
                {(activeCluster.skus || []).map((sku) => (
                  <div
                    key={sku._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-xl overflow-hidden shrink-0 border border-white/10">
                        <ProductArtwork product={sku} compact />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{sku.name}</p>
                        <p className="text-[11px] font-mono text-zinc-400">
                          Stock: <span className="text-emerald-300">{sku.stock}</span> · Cap:{' '}
                          <span className="text-champagne-300">{sku.daily_capacity}/day</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingCap}
                      onClick={() => handleStockDelta(10, sku._id)}
                      className="shrink-0 rounded-lg border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200"
                    >
                      +10 Stock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Workshop Live Note & Active Production Orders */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleSaveNote}
              className="rounded-2xl border border-champagne-400/25 bg-[#0B120F]/95 p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-champagne-300" />
                <div>
                  <h4 className="text-sm font-bold text-white">
                    Live Workshop Note for QR Passport
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    Appears live on client Impact Passports linked to this collective
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                  Today&apos;s Workshop Status / Artisan Thank-You
                </label>
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="e.g., 14 women artisans completing polishing & beeswax coating on today's corporate batch!"
                  className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-xs text-white placeholder:text-zinc-500 focus:border-champagne-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                  Collective Heritage Story
                </label>
                <textarea
                  rows={3}
                  value={storyInput}
                  onChange={(e) => setStoryInput(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-xs text-zinc-200 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <MagneticButton
                type="submit"
                disabled={savingNote}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-champagne-400 to-amber-300 text-obsidian-950 font-bold py-2.5 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                {savingNote ? 'Publishing...' : 'Publish Live to QR Passports'}
              </MagneticButton>
            </form>

            <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
                <ClipboardList className="h-3.5 w-3.5 text-emerald-400" /> Assigned Bulk Orders
              </h4>
              {(!activeCluster.active_orders || activeCluster.active_orders.length === 0) ? (
                <p className="text-xs text-zinc-500">
                  No active production orders assigned to {activeCluster.artisan_group} yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeCluster.active_orders.map((ord) => (
                    <div
                      key={ord.quote_number}
                      className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-white">
                          {ord.quote_number} · {ord.client_name}
                        </p>
                        <p className="text-[11px] text-zinc-300">
                          {ord.quantity} hampers {ord.batch_label ? `(${ord.batch_label})` : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/50 border border-emerald-400/35 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <PackageCheck className="h-3 w-3" /> {ord.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
