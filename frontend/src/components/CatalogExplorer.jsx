import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  MapPin,
  Sparkles,
  Leaf,
  Clock,
  ChevronLeft,
  ChevronRight,
  X,
  BookOpen,
  Layers,
  Award,
  AlertCircle,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import {
  MaskedTextReveal,
  SpotlightCard,
  ShimmerSkeleton,
} from './MotionPrimitives';

const CATEGORIES = ['All', 'Drinkware', 'Desk', 'Food', 'Textile', 'Decor'];
const GST_FILTERS = ['All', '5', '12', '18'];

export function formatINR(paise) {
  const rupees = (paise || 0) / 100;
  return rupees.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function formatRupeesExact(paise) {
  const rupees = Number(paise || 0) / 100;
  return rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function ShelfRow({ title, subtitle, items = [], onSelectProduct }) {
  const rowRef = useRef(null);

  if (items.length === 0) return null;

  const scrollRow = (dir) => {
    if (!rowRef.current) return;
    rowRef.current.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-champagne-300">
            Curated Collection
          </span>
          <h3 className="font-display text-lg sm:text-xl font-bold text-white">{title}</h3>
          <p className="text-xs text-zinc-400">{subtitle}</p>
        </div>
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollRow(-1)}
            className="rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] p-2 text-zinc-300 transition-colors"
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollRow(1)}
            className="rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.1] p-2 text-zinc-300 transition-colors"
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={rowRef}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-2"
      >
        {items.map((prod) => (
          <SpotlightCard
            key={prod._id}
            onClick={() => onSelectProduct(prod)}
            className="snap-start shrink-0 w-[265px] sm:w-[290px] cursor-pointer rounded-2xl border border-white/10 bg-[#0B120F]/90 overflow-hidden flex flex-col justify-between"
          >
            <div className="relative h-40 w-full overflow-hidden border-b border-white/10">
              <ProductArtwork product={prod} />
              <span className="absolute top-2.5 left-2.5 rounded-full bg-black/65 backdrop-blur px-2.5 py-0.5 text-[10px] font-mono font-semibold text-emerald-300 border border-emerald-400/30">
                {prod.gst_rate}% GST
              </span>
              <span className="absolute top-2.5 right-2.5 rounded-full bg-black/65 backdrop-blur px-2 py-0.5 text-[10px] font-mono text-champagne-300 border border-champagne-400/30">
                ★ {prod.premium_score || 80}
              </span>
            </div>

            <div className="p-4 space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 truncate">
                {prod.category} · {prod.artisan_group}
              </p>
              <h4 className="text-sm font-bold text-white line-clamp-1">{prod.name}</h4>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-base font-bold text-emerald-300">
                  ₹{formatINR(prod.price_paise)}
                </span>
                <span className="text-[11px] text-zinc-400 font-mono">
                  {prod.stock > 0 ? `${prod.stock} ready` : 'Made-to-order'}
                </span>
              </div>
            </div>
          </SpotlightCard>
        ))}
      </div>
    </section>
  );
}

export default function CatalogExplorer({
  products = [],
  settings = null,
  brandingOptions = [],
  loading = false,
  catalogError = '',
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [gstFilter, setGstFilter] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const shelves = useMemo(() => {
    const brassAndDecor = products.filter(
      (p) =>
        p.category === 'Drinkware' ||
        p.category === 'Decor' ||
        (p.premium_score || 0) >= 88
    );
    const weavesAndAgro = products.filter(
      (p) =>
        p.category === 'Textile' ||
        /weaver|banana|bamboo|palm|coconut|cotton/i.test(
          `${p.name} ${p.artisan_group} ${p.description || ''}`
        )
    );
    const deskAndGourmet = products.filter(
      (p) => p.category === 'Desk' || p.category === 'Food'
    );
    return {
      brassAndDecor: brassAndDecor.slice(0, 10),
      weavesAndAgro: weavesAndAgro.slice(0, 10),
      deskAndGourmet: deskAndGourmet.slice(0, 10),
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (gstFilter !== 'All' && String(p.gst_rate) !== gstFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.artisan_group} ${p.artisan_location} ${p.category} ${p.hsn || ''}`
        .toLowerCase()
        .includes(q);
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => (a.price_paise || 0) - (b.price_paise || 0));
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => (b.price_paise || 0) - (a.price_paise || 0));
    }
    if (sortBy === 'premium') {
      return [...list].sort((a, b) => (b.premium_score || 0) - (a.premium_score || 0));
    }
    if (sortBy === 'esg') {
      return [...list].sort(
        (a, b) => (b.plastic_avoided_grams || 0) - (a.plastic_avoided_grams || 0)
      );
    }
    return list;
  }, [products, search, category, gstFilter, sortBy]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
        <ShimmerSkeleton className="h-44 w-full rounded-3xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <ShimmerSkeleton key={i} className="h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-10">
      {/* Featured Craft Spotlight Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-champagne-400/25 bg-gradient-to-br from-[#121C16] via-[#09110D] to-[#17120A] p-6 sm:p-8 shadow-obsidian">
        <div className="pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full bg-champagne-500/15 blur-3xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-champagne-400/35 bg-champagne-500/15 px-3 py-1 text-[11px] font-semibold text-champagne-200">
              <Sparkles className="h-3.5 w-3.5" /> Kottravai Verified Artisan Catalog
            </span>
            <MaskedTextReveal>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
                {products.length} Handcrafted Sustainable SKUs
              </h2>
            </MaskedTextReveal>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Every SKU carries verified Tamil Nadu artisan collective metadata, live workshop ready stock, HSN tax slabs (5% / 12% / 18%), and volume slab pricing.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0 text-center">
            <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
              <span className="font-mono text-lg font-bold text-emerald-300 block">
                {products.length}
              </span>
              <span className="text-[10px] text-zinc-400 uppercase">Active SKUs</span>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
              <span className="font-mono text-lg font-bold text-champagne-300 block">
                {brandingOptions.length || 3}
              </span>
              <span className="text-[10px] text-zinc-400 uppercase">Brand Finishes</span>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
              <span className="font-mono text-lg font-bold text-white block">
                {settings?.box_max_items || 4} max
              </span>
              <span className="text-[10px] text-zinc-400 uppercase">Box Capacity</span>
            </div>
          </div>
        </div>
      </div>

      {catalogError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" /> {catalogError}
        </div>
      )}

      {/* Netflix Horizontal Shelves */}
      <div className="space-y-8">
        <ShelfRow
          title="Executive Brass & Copper"
          subtitle="High-prestige drinkware & heritage metalware crafted in Kumbakonam & Swamimalai"
          items={shelves.brassAndDecor}
          onSelectProduct={setSelectedProduct}
        />
        <ShelfRow
          title="Women-Led Weaves & Agro-Craft"
          subtitle="Banana fiber, palmyra leaf & handloom collectives across Madurai & Erode"
          items={shelves.weavesAndAgro}
          onSelectProduct={setSelectedProduct}
        />
        <ShelfRow
          title="Zero-Waste Desk & Gourmet"
          subtitle="Seed-paper journals, cork organizers & organic Tamil Nadu millet hampers"
          items={shelves.deskAndGourmet}
          onSelectProduct={setSelectedProduct}
        />
      </div>

      {/* Filter Dock + Full Bento Grid */}
      <div className="space-y-5 pt-4 border-t border-white/10">
        <div className="rounded-2xl border border-white/10 bg-[#0B120F]/90 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, artisan collective, HSN, or city..."
              className="w-full rounded-xl border border-white/15 bg-black/50 pl-10 pr-4 py-2 text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  category === cat
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}

            <select
              value={gstFilter}
              onChange={(e) => setGstFilter(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#0B120F] px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              {GST_FILTERS.map((g) => (
                <option key={g} value={g}>
                  {g === 'All' ? 'All GST Slabs' : `${g}% GST`}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#0B120F] px-3 py-1.5 text-xs text-zinc-200 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="premium">Highest Premium Score</option>
              <option value="esg">Highest Plastic Avoided</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((prod) => {
            const stockPct = Math.min(100, Math.round(((prod.stock || 0) / 300) * 100));
            return (
              <SpotlightCard
                key={prod._id}
                className="rounded-2xl border border-white/10 bg-[#0B120F]/90 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-44 w-full overflow-hidden border-b border-white/10">
                    <ProductArtwork product={prod} />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="rounded-full bg-black/70 backdrop-blur px-2.5 py-0.5 text-[10px] font-mono text-emerald-300 border border-emerald-400/30">
                        {prod.gst_rate}% GST · HSN {prod.hsn}
                      </span>
                    </div>
                    {!prod.is_simulated && (
                      <span className="absolute top-3 right-3 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold text-obsidian-950">
                        Verified SKU
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-champagne-300">
                          {prod.category}
                        </span>
                        <h4 className="font-display text-base font-bold text-white mt-0.5">
                          {prod.name}
                        </h4>
                      </div>
                      <span className="font-mono text-lg font-bold text-emerald-300 shrink-0">
                        ₹{formatINR(prod.price_paise)}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {prod.description}
                    </p>

                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-300">
                      <MapPin className="h-3.5 w-3.5 text-champagne-400 shrink-0" />
                      <span className="truncate">
                        {prod.artisan_group} · {prod.artisan_location}
                      </span>
                    </div>

                    {/* Stock Capacity Bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400">
                        <span>Ready Stock: {prod.stock}</span>
                        <span>Capacity: {prod.daily_capacity}/day</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            prod.stock > 0 ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${Math.max(8, stockPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-white/10 bg-black/30 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-3 text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Leaf className="h-3.5 w-3.5 text-emerald-400" />
                      {prod.plastic_avoided_grams}g plastic
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-champagne-400" />
                      {prod.artisan_hours}h craft
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedProduct(prod)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] hover:bg-emerald-500/20 hover:border-emerald-400/40 px-2.5 py-1 font-semibold text-zinc-200 transition-colors"
                  >
                    <BookOpen className="h-3 w-3" /> Story
                  </button>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>

      {/* Z-Axis Slide-Over Artisan Story Dossier Drawer */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProduct(null)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg h-full border-l border-white/15 bg-[#0A110E] p-6 overflow-y-auto space-y-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-champagne-300">
                    Artisan Craft Dossier
                  </span>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    {selectedProduct.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="rounded-xl p-2 bg-white/5 hover:bg-white/10 text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="h-52 rounded-2xl overflow-hidden border border-white/10">
                <ProductArtwork product={selectedProduct} />
              </div>

              <div className="rounded-2xl border border-champagne-400/25 bg-champagne-500/10 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-champagne-200">
                  <Award className="h-4 w-4" /> {selectedProduct.artisan_group} ·{' '}
                  {selectedProduct.artisan_location}
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  {selectedProduct.artisan_story}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="text-zinc-400 block">Base Price</span>
                  <span className="font-mono text-base font-bold text-emerald-300">
                    ₹{formatRupeesExact(selectedProduct.price_paise)}
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <span className="text-zinc-400 block">GST &amp; HSN</span>
                  <span className="font-mono text-base font-bold text-white">
                    {selectedProduct.gst_rate}% · {selectedProduct.hsn}
                  </span>
                </div>
              </div>

              {Array.isArray(selectedProduct.price_slabs) &&
                selectedProduct.price_slabs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-emerald-400" /> Volume Tier Slabs
                    </h4>
                    <div className="rounded-xl border border-white/10 overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-white/[0.04] text-zinc-400 font-mono">
                          <tr>
                            <th className="px-3 py-2 text-left">Quantity Range</th>
                            <th className="px-3 py-2 text-right">Unit Rate</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 font-mono">
                          {selectedProduct.price_slabs.map((slab) => (
                            <tr key={`${slab.min_qty}-${slab.max_qty}`}>
                              <td className="px-3 py-2 text-zinc-200">
                                {slab.min_qty} – {slab.max_qty} units
                              </td>
                              <td className="px-3 py-2 text-right text-emerald-300 font-bold">
                                ₹{formatRupeesExact(slab.unit_price_paise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
