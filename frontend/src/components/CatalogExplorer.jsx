import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Leaf,
  Clock,
  X,
  BookOpen,
  Layers,
  Award,
  AlertCircle,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';
import { ShimmerSkeleton } from './MotionPrimitives';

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

export default function CatalogExplorer({
  products = [],
  settings = null,
  loading = false,
  catalogError = '',
  initialCategory = 'All',
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(initialCategory || 'All');
  const [gstFilter, setGstFilter] = useState('All');
  const [sortBy, setSortBy] = useState('featured');
  const [selectedProduct, setSelectedProduct] = useState(null);

  useEffect(() => {
    if (initialCategory) setCategory(initialCategory);
  }, [initialCategory]);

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
        <ShimmerSkeleton className="h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <ShimmerSkeleton key={i} className="h-80 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      {/* Clean Storefront Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
            Handcrafted Corporate Gift Catalog
          </h1>
          <p className="text-sm text-gray-600">
            {products.length} sustainable SKUs from verified Tamil Nadu artisan collectives · Max{' '}
            {settings?.box_max_items || 4} items per hamper
          </p>
        </div>
        <span className="text-xs font-medium text-gray-500">
          Showing {filteredProducts.length} of {products.length} items
        </span>
      </div>

      {catalogError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" /> {catalogError}
        </div>
      )}

      {/* Search, Category Tabs & Filters */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-4 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, artisan cluster, city, or HSN..."
              className="w-full rounded-lg border border-stone-300 bg-white pl-10 pr-4 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={gstFilter}
              onChange={(e) => setGstFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-emerald-700 focus:outline-none"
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
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-emerald-700 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="premium">Highest Executive Score</option>
              <option value="esg">Highest Plastic Avoided</option>
            </select>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                category === cat
                  ? 'bg-emerald-900 text-white'
                  : 'bg-stone-100 text-gray-700 hover:bg-stone-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Single Airy Retail Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center space-y-3">
          <p className="text-base font-semibold text-gray-900">No gifts match your filters</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
              setGstFilter('All');
            }}
            className="rounded-lg bg-emerald-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((prod) => (
            <div
              key={prod._id}
              className="group rounded-2xl border border-stone-200 bg-white overflow-hidden flex flex-col justify-between shadow-card hover:shadow-cardHover transition-all duration-150"
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-stone-100 bg-[#F3F4F6]">
                  <ProductArtwork product={prod} />
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-gray-800 border border-stone-200 shadow-sm">
                    {prod.gst_rate}% GST
                  </span>
                  <span
                    className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${
                      prod.stock > 0
                        ? 'bg-emerald-900 text-white'
                        : 'bg-amber-100 text-amber-900 border border-amber-200'
                    }`}
                  >
                    {prod.stock > 0 ? `${prod.stock} Ready` : 'Made to Order'}
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-gray-500">
                    <span className="font-semibold text-amber-800">{prod.category}</span>
                    <span className="font-mono">HSN {prod.hsn}</span>
                  </div>

                  <h3 className="font-display text-base font-bold text-gray-900 line-clamp-2 min-h-[2.75rem]">
                    {prod.name}
                  </h3>

                  <div className="flex items-center gap-1.5 text-xs text-gray-600">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    <span className="truncate">{prod.artisan_group}</span>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <span className="font-mono text-xl font-bold text-gray-900">
                      ₹{formatINR(prod.price_paise)}
                    </span>
                    <span className="text-xs text-gray-500">
                      {prod.daily_capacity}/day capacity
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-stone-100 bg-[#FAF8F5] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3 text-gray-600">
                  <span className="inline-flex items-center gap-1">
                    <Leaf className="h-3.5 w-3.5 text-emerald-700" />
                    {prod.plastic_avoided_grams}g
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-700" />
                    {prod.artisan_hours}h
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedProduct(prod)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white hover:border-emerald-700 hover:text-emerald-900 px-2.5 py-1.5 font-semibold text-gray-800 transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Story &amp; Slabs
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Clean White Right-Hand Product Dossier Drawer */}
      {selectedProduct && (
        <div
          onClick={() => setSelectedProduct(null)}
          className="fixed inset-0 z-50 bg-black/40 flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white border-l border-stone-200 p-6 overflow-y-auto space-y-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-amber-800">
                  {selectedProduct.category} · HSN {selectedProduct.hsn}
                </span>
                <h3 className="font-display text-2xl font-bold text-gray-900 mt-0.5">
                  {selectedProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="rounded-lg p-2 text-gray-500 hover:bg-stone-100 hover:text-gray-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 bg-[#F3F4F6]">
              <ProductArtwork product={selectedProduct} />
            </div>

            <p className="text-sm text-gray-700 leading-relaxed">{selectedProduct.description}</p>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
                <Award className="h-4 w-4 text-emerald-700" />
                {selectedProduct.artisan_group} · {selectedProduct.artisan_location}
              </div>
              <p className="text-xs text-emerald-900 leading-relaxed">
                {selectedProduct.artisan_story}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                <span className="text-xs text-gray-500 block">Base Unit Price</span>
                <span className="font-mono text-lg font-bold text-gray-900">
                  ₹{formatRupeesExact(selectedProduct.price_paise)}
                </span>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                <span className="text-xs text-gray-500 block">GST Rate &amp; Ready Stock</span>
                <span className="font-mono text-lg font-bold text-emerald-800">
                  {selectedProduct.gst_rate}% · {selectedProduct.stock} units
                </span>
              </div>
            </div>

            {Array.isArray(selectedProduct.price_slabs) &&
              selectedProduct.price_slabs.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600 flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-emerald-700" /> Volume Slab Pricing
                  </h4>
                  <div className="rounded-xl border border-stone-200 overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-stone-50 text-gray-600">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-semibold">Order Volume</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Unit Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 font-mono">
                        {selectedProduct.price_slabs.map((slab) => (
                          <tr key={`${slab.min_qty}-${slab.max_qty}`}>
                            <td className="px-4 py-2.5 text-gray-800">
                              {slab.min_qty} – {slab.max_qty || '∞'} units
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-emerald-800">
                              ₹{formatRupeesExact(slab.unit_price_paise)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
