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
  ClipboardList,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { useToast } from './ToastProvider';
import { apiUrl } from '../utils/api';
import { AnimatedCheckmark, AnimatedNumber, ShimmerSkeleton } from './MotionPrimitives';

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
      addToast(`Logged +${delta} ready units for ${activeCluster.artisan_group}`, 'success');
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
      addToast('Workshop note published to QR Impact Passports', 'success');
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
        <ShimmerSkeleton className="h-32 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ShimmerSkeleton className="h-64 rounded-2xl" />
          <ShimmerSkeleton className="h-64 lg:col-span-2 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <Factory className="h-3.5 w-3.5" /> Live Artisan Cluster Portal
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
            Tamil Nadu Artisan Collective Telemetry
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            Cluster leaders log daily completed stock and output capacities here. Updates immediately feed the buyer split-delivery and lead-time engine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-center">
            <span className="font-mono text-xl font-bold text-emerald-800 block">
              {clusters.length}
            </span>
            <span className="text-xs text-gray-600">Clusters</span>
          </div>
          <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-center">
            <span className="font-mono text-xl font-bold text-gray-900 block">
              <AnimatedNumber
                value={totalNetworkStock}
                format={(v) => Math.round(v).toLocaleString('en-IN')}
              />
            </span>
            <span className="text-xs text-gray-600">Ready Stock</span>
          </div>
          <button
            type="button"
            onClick={loadClusters}
            className="rounded-xl border border-stone-300 bg-white hover:bg-stone-50 p-3 text-gray-700"
            title="Refresh telemetry"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Cluster Switcher Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {clusters.map((c) => {
          const active = c.artisan_group === activeCluster?.artisan_group;
          return (
            <button
              key={c.artisan_group}
              type="button"
              onClick={() => setSelectedGroup(c.artisan_group)}
              className={`text-left rounded-xl border p-4 transition-all duration-150 ${
                active
                  ? 'border-emerald-800 bg-emerald-50/70 shadow-sm'
                  : 'border-stone-200 bg-white hover:border-emerald-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-amber-800 truncate">
                  {c.artisan_location}
                </span>
                {active && <AnimatedCheckmark className="h-4 w-4 text-emerald-700 shrink-0" />}
              </div>
              <p className="text-sm font-bold text-gray-900 mt-1 line-clamp-1">
                {c.artisan_group}
              </p>
              <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-200/80 text-xs font-mono">
                <span className="text-emerald-800 font-semibold">{c.total_ready_stock} ready</span>
                <span className="text-gray-500">{c.sku_count} SKUs</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Cluster Workbench */}
      {activeCluster && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                    <MapPin className="h-3.5 w-3.5" /> {activeCluster.artisan_location}
                  </span>
                  <h2 className="font-display text-2xl font-bold text-gray-900 mt-1">
                    {activeCluster.artisan_group}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingCap}
                    onClick={() => handleStockDelta(10)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-semibold text-emerald-900"
                  >
                    <Plus className="h-3.5 w-3.5" /> +10 Crafted Today
                  </button>
                  <button
                    type="button"
                    disabled={savingCap}
                    onClick={() => handleStockDelta(25)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-3 py-2 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> +25 Batch
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                  <span className="text-gray-500 block">Cluster Ready Stock</span>
                  <span className="font-mono text-lg font-bold text-emerald-800">
                    {activeCluster.total_ready_stock} units
                  </span>
                </div>
                <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                  <span className="text-gray-500 block">Daily Output</span>
                  <span className="font-mono text-lg font-bold text-amber-800">
                    {activeCluster.combined_daily_capacity}/day
                  </span>
                </div>
                <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                  <span className="text-gray-500 block">Active Orders</span>
                  <span className="font-mono text-lg font-bold text-gray-900">
                    {activeCluster.active_orders?.length || 0}
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleSaveCapacity}
                className="flex flex-wrap items-end gap-3 pt-3 border-t border-stone-200"
              >
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Daily Workshop Capacity (Units / SKU / Day)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={capacityInput}
                    onChange={(e) => setCapacityInput(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-mono text-gray-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCap}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-4 py-2.5 text-xs"
                >
                  <Save className="h-3.5 w-3.5" /> Update Capacity
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3 shadow-card">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Hammer className="h-4 w-4 text-amber-700" /> Products Crafted Here
              </h3>
              <div className="space-y-2.5">
                {(activeCluster.skus || []).map((sku) => (
                  <div
                    key={sku._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FAF8F5] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-12 w-14 rounded-lg overflow-hidden shrink-0 border border-stone-200">
                        <ProductArtwork product={sku} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{sku.name}</p>
                        <p className="text-xs font-mono text-gray-600">
                          Stock: <span className="text-emerald-800 font-semibold">{sku.stock}</span> · Cap:{' '}
                          <span className="text-amber-800 font-semibold">{sku.daily_capacity}/day</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={savingCap}
                      onClick={() => handleStockDelta(10, sku._id)}
                      className="shrink-0 rounded-lg border border-emerald-700 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900"
                    >
                      +10 Stock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 Cols */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleSaveNote}
              className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-card"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-700" />
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Publish Live Workshop Note
                  </h3>
                  <p className="text-xs text-gray-500">
                    Shown on client Impact Passports linked to this collective
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Today&apos;s Status / Artisan Message
                </label>
                <textarea
                  rows={2}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="e.g., 14 artisans completing polishing & natural beeswax coating on this week's corporate batch."
                  className="w-full rounded-lg border border-stone-300 bg-white p-3 text-xs text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Heritage Story
                </label>
                <textarea
                  rows={3}
                  value={storyInput}
                  onChange={(e) => setStoryInput(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white p-3 text-xs text-gray-800 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingNote}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white font-semibold py-2.5 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                {savingNote ? 'Publishing...' : 'Publish to QR Passports'}
              </button>
            </form>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3 shadow-card">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-emerald-700" /> Assigned Bulk Orders
              </h3>
              {!activeCluster.active_orders || activeCluster.active_orders.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No active production orders assigned to {activeCluster.artisan_group} yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeCluster.active_orders.map((ord) => (
                    <div
                      key={ord.quote_number}
                      className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-gray-900">
                          {ord.quote_number} · {ord.client_name}
                        </p>
                        <p className="text-gray-700">
                          {ord.quantity} hampers {ord.batch_label ? `(${ord.batch_label})` : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        <PackageCheck className="h-3.5 w-3.5" /> {ord.status}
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
