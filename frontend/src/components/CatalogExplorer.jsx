import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Award,
  BookOpen,
  Box,
  Clock,
  Factory,
  Info,
  Leaf,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { ShimmerSkeleton, StaggerGrid, TiltCard } from './MotionPrimitives';

import { apiUrl } from '../utils/api';

const CATEGORIES = ['All', 'Drinkware', 'Desk', 'Food', 'Textile', 'Decor'];
const GST_FILTERS = [
  { label: 'All GST', value: 'all' },
  { label: '5% GST', value: '5' },
  { label: '12% GST', value: '12' },
  { label: '18% GST', value: '18' },
];

export function formatINR(paise) {
  if (typeof paise !== 'number' || Number.isNaN(paise)) return '₹0';
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatRupeesExact(rupees) {
  if (typeof rupees !== 'number' || Number.isNaN(rupees)) return '₹0';
  const rounded = Math.round(rupees * 100) / 100;
  const hasPaise = Math.round(rounded * 100) % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rounded);
}

function formatBrandingLabel(method) {
  switch (method) {
    case 'engraving':
      return 'Laser Engraving';
    case 'sleeve_print':
      return 'Sleeve Print';
    case 'greeting_card':
      return 'Greeting Card';
    default:
      return 'No Branding';
  }
}

export default function CatalogExplorer({
  products = [],
  settings = null,
  brandingOptions = [],
  loading = false,
  catalogError = '',
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedGst, setSelectedGst] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [storyProduct, setStoryProduct] = useState(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedGst !== 'all' && String(p.gst_rate) !== selectedGst) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.artisan_group.toLowerCase().includes(q) ||
        p.artisan_location.toLowerCase().includes(q) ||
        (p.hsn || '').toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.price_paise - b.price_paise);
    }
    if (sortBy === 'esg_plastic') {
      return [...filtered].sort((a, b) => (b.plastic_avoided_grams || 0) - (a.plastic_avoided_grams || 0));
    }
    if (sortBy === 'artisan_hrs') {
      return [...filtered].sort((a, b) => (b.artisan_hours || 0) - (a.artisan_hours || 0));
    }
    if (sortBy === 'score') {
      return [...filtered].sort((a, b) => (b.premium_score || 0) - (a.premium_score || 0));
    }
    return filtered;
  }, [products, selectedCategory, selectedGst, sortBy, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts = { All: products.length };
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-terracotta-500/25 bg-white p-4 shadow-sm">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-bark-900">Simulated Seed Catalog</h2>
              <p className="text-xs leading-relaxed text-bark-700">
                Catalog items marked <span className="font-semibold text-terracotta-700">Simulated</span> represent Tamil Nadu artisan benchmarks for the hackathon MVP. ESG metrics are transparent estimates.
              </p>
            </div>
          </div>
        </div>

        {settings && (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm lg:col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-bark-900">
                <ShieldCheck className="h-4 w-4 text-forest-700" />
                Active Calculation &amp; Compliance Rules ({settings.seller_state})
              </h2>
              <span className="rounded-full bg-forest-50 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-forest-800">
                GST Mode: {settings.gst_mode}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-xl bg-cream-100/70 px-3 py-2">
                <span className="block text-[11px] text-bark-700">Box Capacity</span>
                <strong className="font-mono text-bark-900">
                  {settings.box_max_items} items / {settings.box_max_size_units}u
                </strong>
              </div>
              <div className="rounded-xl bg-cream-100/70 px-3 py-2">
                <span className="block text-[11px] text-bark-700">Packaging / Freight</span>
                <strong className="font-mono text-bark-900">
                  {formatINR(settings.packaging_cost_paise)} / {formatINR(settings.inter_state_freight_paise)}
                </strong>
              </div>
              <div className="rounded-xl bg-cream-100/70 px-3 py-2">
                <span className="block text-[11px] text-bark-700">Lead Time Buffers</span>
                <strong className="font-mono text-bark-900">
                  {settings.proof_days}d + {settings.qc_packing_days}d + {settings.transit_days}d
                </strong>
              </div>
              <div className="rounded-xl bg-cream-100/70 px-3 py-2">
                <span className="block text-[11px] text-bark-700">Tax Thresholds</span>
                <strong className="font-mono text-bark-900">
                  {formatINR(settings.employee_tax_limit_paise)} / {formatINR(settings.client_tds_limit_paise)}
                </strong>
              </div>
            </div>
            {brandingOptions.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-bark-700">
                <span className="font-bold text-bark-800">Branding:</span>
                {brandingOptions.map((opt) => (
                  <span
                    key={opt._id}
                    className="rounded-lg bg-cream-50 px-2 py-0.5 font-mono ring-1 ring-stone-200"
                  >
                    {formatBrandingLabel(opt.method)}: {formatINR(opt.cost_per_unit_paise)}/u · Setup{' '}
                    {formatINR(opt.setup_fee_paise)} ({opt.daily_capacity}/d)
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-forest-800 text-cream-50 shadow-sm'
                      : 'bg-cream-100 text-bark-800 hover:bg-cream-200'
                  }`}
                >
                  {category}{' '}
                  <span className={`font-mono ${active ? 'text-emerald-200' : 'text-bark-700'}`}>
                    ({categoryCounts[category] || 0})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-1 rounded-xl bg-cream-100 p-1">
              {GST_FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setSelectedGst(item.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    selectedGst === item.value
                      ? 'bg-terracotta-600 text-white shadow-sm'
                      : 'text-bark-800 hover:bg-cream-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort catalog"
              className="rounded-xl border border-stone-200 bg-cream-50/70 px-3 py-2 text-xs font-bold text-bark-800 focus:border-forest-600 focus:outline-none"
            >
              <option value="featured">Sort: Curated Order</option>
              <option value="price_asc">Sort: Lowest Price</option>
              <option value="esg_plastic">Sort: Highest ESG Plastic</option>
              <option value="artisan_hrs">Sort: Highest Artisan Hrs</option>
              <option value="score">Sort: Quality Score</option>
            </select>

            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bark-700" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search product, artisan, HSN..."
                className="w-full rounded-xl border border-stone-200 bg-cream-50/40 py-2 pl-9 pr-3 text-sm text-bark-900 placeholder:text-bark-700/60 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-600/20"
              />
            </div>
          </div>
        </div>
      </section>

      {catalogError ? (
        <div className="rounded-2xl border border-terracotta-500/40 bg-terracotta-50 p-6 text-center">
          <AlertCircle className="mx-auto mb-2 h-8 w-8 text-terracotta-600" />
          <p className="font-semibold text-bark-900">Could not load product catalog</p>
          <p className="mt-1 text-sm text-bark-700">{catalogError}</p>
        </div>
      ) : loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            >
              <ShimmerSkeleton className="h-36 w-full rounded-xl" />
              <ShimmerSkeleton className="h-5 w-3/4 rounded-lg" />
              <ShimmerSkeleton className="h-4 w-full rounded-lg" />
              <ShimmerSkeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
          <Package className="mx-auto mb-2 h-8 w-8 text-bark-700" />
          <p className="font-semibold text-bark-900">No artisan products match your filters</p>
          <p className="mt-1 text-sm text-bark-700">Try clearing the search query or selecting All categories.</p>
        </div>
      ) : (
        <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const bestSlab =
              product.price_slabs && product.price_slabs.length > 0
                ? product.price_slabs[product.price_slabs.length - 1]
                : null;
            const hasDiscountSlab = bestSlab && bestSlab.unit_price_paise < product.price_paise;
            const stockFillPct = Math.min(100, Math.round(((product.stock || 0) / 400) * 100));

            return (
              <TiltCard
                key={product._id}
                className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-4 shadow-heirloom transition-shadow hover:border-terracotta-500/40"
              >
                <div>
                  <div className="relative">
                    <ProductArtwork
                      category={product.category}
                      mockupSurface={product.mockup_surface}
                      name={product.name}
                      imageUrl={
                        product.image_url?.startsWith('/uploads/')
                          ? apiUrl(product.image_url)
                          : product.image_url
                      }
                      size="md"
                    />
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-forest-800 shadow-sm backdrop-blur">
                        {product.category}
                      </span>
                      {product.is_simulated && (
                        <span className="rounded-full bg-terracotta-50/95 px-2 py-0.5 text-[10px] font-bold uppercase text-terracotta-700 ring-1 ring-terracotta-500/25">
                          Simulated
                        </span>
                      )}
                    </div>
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
                      <span className="rounded-md bg-amber-50/95 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 ring-1 ring-amber-600/25">
                        GST {product.gst_rate}%
                      </span>
                      <span className="rounded-md bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-bark-800 ring-1 ring-stone-200">
                        {product.hsn}
                      </span>
                    </div>
                  </div>

                  {/* Title & Price */}
                  <div className="mt-3.5 flex items-start justify-between gap-3">
                    <h3 className="text-base font-extrabold leading-snug text-bark-900">
                      {product.name}
                    </h3>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-lg font-extrabold text-terracotta-600">
                        {formatINR(product.price_paise)}
                      </div>
                      {hasDiscountSlab && (
                        <div className="font-mono text-[10px] font-semibold text-forest-700">
                          {formatINR(bestSlab.unit_price_paise)} @ 500+
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-bark-700">
                    {product.description}
                  </p>

                  {/* Artisan Badge + Modal Trigger */}
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-forest-600/15 bg-forest-50/70 px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-xs font-bold text-forest-900">
                        <Users className="h-3.5 w-3.5 shrink-0 text-forest-700" />
                        <span className="truncate">{product.artisan_group}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-forest-700">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{product.artisan_location}</span>
                      </div>
                    </div>
                    {product.artisan_story && (
                      <button
                        type="button"
                        onClick={() => setStoryProduct(product)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-terracotta-700 ring-1 ring-terracotta-500/30 transition hover:bg-terracotta-50"
                      >
                        <BookOpen className="h-3 w-3" />
                        Story
                      </button>
                    )}
                  </div>
                </div>

                {/* Stock Capacity Bar & ESG Pills */}
                <div className="mt-3.5 space-y-2.5 border-t border-stone-200/80 pt-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-bark-700">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Factory className="h-3.5 w-3.5 text-terracotta-600" />
                        {product.stock > 0 ? (
                          <span>
                            <strong className="font-mono text-bark-900">{product.stock}</strong> in stock
                          </span>
                        ) : (
                          <span className="font-bold text-terracotta-700">Made to Order (0 stock)</span>
                        )}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-bark-700">
                        {product.daily_capacity}/day · {product.size_units}u
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-cream-200">
                      <div
                        className={`h-full rounded-full ${
                          product.stock > 0 ? 'bg-forest-600' : 'bg-terracotta-400'
                        }`}
                        style={{ width: `${product.stock > 0 ? Math.max(12, stockFillPct) : 8}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">
                      <Clock className="h-3 w-3 text-emerald-700" />
                      {product.artisan_hours}h artisan
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-900">
                      <Leaf className="h-3 w-3 text-teal-700" />
                      {product.plastic_avoided_grams}g plastic
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
                      <Award className="h-3 w-3 text-amber-700" />
                      Score {product.premium_score}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                    <Sparkles className="h-3 w-3 text-terracotta-600" />
                    {(product.branding_methods || []).map((method) => (
                      <span
                        key={method}
                        className="rounded bg-cream-100 px-1.5 py-0.5 font-semibold text-bark-800 ring-1 ring-stone-200"
                      >
                        {formatBrandingLabel(method)}
                      </span>
                    ))}
                    <span className="ml-auto inline-flex items-center gap-1 font-mono text-[10px] uppercase text-bark-700">
                      <Box className="h-3 w-3" />
                      {product.mockup_surface}
                    </span>
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </StaggerGrid>
      )}

      {/* Slide-Over Artisan Collective Story Modal */}
      <AnimatePresence>
        {storyProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setStoryProduct(null)}
            className="fixed inset-0 z-50 flex justify-end bg-bark-900/45 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl"
            >
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-terracotta-600">
                      Artisan Collective Dossier
                    </span>
                    <h3 className="mt-1 text-xl font-extrabold text-bark-900">
                      {storyProduct.artisan_group}
                    </h3>
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-forest-700">
                      <MapPin className="h-3.5 w-3.5" />
                      {storyProduct.artisan_location}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStoryProduct(null)}
                    className="rounded-lg p-1.5 text-bark-700 hover:bg-cream-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4">
                  <ProductArtwork
                    category={storyProduct.category}
                    mockupSurface={storyProduct.mockup_surface}
                    name={storyProduct.name}
                    imageUrl={
                      storyProduct.image_url?.startsWith('/uploads/')
                        ? apiUrl(storyProduct.image_url)
                        : storyProduct.image_url
                    }
                    size="lg"
                  />
                </div>

                <div className="mt-4">
                  <h4 className="text-sm font-bold text-bark-900">{storyProduct.name}</h4>
                  <p className="mt-1 text-xs text-bark-700">{storyProduct.description}</p>
                </div>

                <div className="mt-4 rounded-2xl border border-forest-600/20 bg-forest-50 p-4">
                  <div className="text-xs font-bold text-forest-900">Craft &amp; Community Story</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-forest-900/90">
                    {storyProduct.artisan_story}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200">
                    <span className="text-bark-700">Unit Price / GST</span>
                    <div className="mt-0.5 font-mono text-sm font-bold text-terracotta-700">
                      {formatINR(storyProduct.price_paise)} ({storyProduct.gst_rate}%)
                    </div>
                  </div>
                  <div className="rounded-xl bg-cream-50 p-3 ring-1 ring-stone-200">
                    <span className="text-bark-700">Daily Capacity</span>
                    <div className="mt-0.5 font-mono text-sm font-bold text-forest-800">
                      {storyProduct.daily_capacity} units/day
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-3">
                    <span className="text-emerald-800">Artisan Hours (est.)</span>
                    <div className="mt-0.5 font-mono text-sm font-bold text-emerald-950">
                      {storyProduct.artisan_hours} hrs/unit
                    </div>
                  </div>
                  <div className="rounded-xl bg-teal-50 p-3">
                    <span className="text-teal-800">Plastic Avoided (est.)</span>
                    <div className="mt-0.5 font-mono text-sm font-bold text-teal-950">
                      {storyProduct.plastic_avoided_grams} g/unit
                    </div>
                  </div>
                </div>

                {Array.isArray(storyProduct.price_slabs) && storyProduct.price_slabs.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-stone-200 bg-cream-50/70 p-3.5 text-xs">
                    <div className="mb-2 font-bold text-bark-900">Volume Slab Price Ladder</div>
                    <div className="space-y-1.5 font-mono text-[11px]">
                      {storyProduct.price_slabs.map((slab, idx) => (
                        <div key={idx} className="flex justify-between rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-stone-200/70">
                          <span className="text-bark-700">
                            {slab.min_qty} – {slab.max_qty ? slab.max_qty : '∞'} units
                          </span>
                          <span className="font-bold text-terracotta-700">
                            {formatINR(slab.unit_price_paise)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setStoryProduct(null)}
                className="mt-6 w-full rounded-xl bg-forest-800 py-2.5 text-xs font-bold text-cream-50 hover:bg-forest-900"
              >
                Close Dossier
              </button>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
