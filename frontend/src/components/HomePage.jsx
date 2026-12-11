import React from 'react';
import {
  Sparkles,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Leaf,
  Clock,
  MapPin,
  FileCheck2,
  Wand2,
  Users,
} from 'lucide-react';
import ProductArtwork from './ProductArtwork';

function formatINR(paise) {
  const r = Number(paise || 0) / 100;
  return r.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(r) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

const OCCASION_TILES = [
  {
    title: 'Diwali & Festive',
    subtitle: 'Brass, candles & gourmet hampers',
    category: 'Decor',
    sampleProduct: 'Beeswax & Vetiver Soy Candle in Brass Urli',
    brief:
      '300 Diwali hampers for employees, max ₹1,450 each including GST and engraving, mix of Drinkware and Desk items, delivery in 25 days to Karnataka.',
  },
  {
    title: 'Employee Onboarding',
    subtitle: 'Cork journals, mugs & desk organizers',
    category: 'Desk',
    sampleProduct: 'Seed Paper & Cork Executive Journal',
    brief:
      '200 employee onboarding welcome kits under ₹1,200 including GST and sleeve print, Desk and Drinkware items to Tamil Nadu in 18 days.',
  },
  {
    title: 'Client Appreciation',
    subtitle: 'Executive brass flasks & filter coffee',
    category: 'Drinkware',
    sampleProduct: 'Handcrafted Brass & Copper Flask',
    brief:
      '200 client appreciation hampers under ₹1,600 with sleeve print to Tamil Nadu in 20 days.',
  },
  {
    title: 'Executive Leadership',
    subtitle: 'Handloom stoles, ikat sleeves & hampers',
    category: 'Textile',
    sampleProduct: 'Erode Handloom Ikat 14-inch Laptop Sleeve',
    brief:
      '100 executive leadership hampers under ₹2,200 with engraving to Maharashtra in 22 days.',
  },
  {
    title: 'Gourmet & Agro Craft',
    subtitle: 'Nilgiri tea, wildflower honey & millets',
    category: 'Food',
    sampleProduct: 'Kodaikanal Wildflower Honey & Dipper Duo',
    brief:
      '250 artisanal gourmet food hampers under ₹1,300 including GST and sleeve print to Karnataka in 20 days.',
  },
];

export default function HomePage({
  products = [],
  onOpenQuoteStudio,
  onStartBriefPreset,
  onOpenCatalog,
  onCustomizeProduct,
}) {
  const bestsellers = React.useMemo(() => {
    const ranked = [...products].sort(
      (a, b) => (b.premium_score || 0) - (a.premium_score || 0)
    );
    return ranked.slice(0, 6);
  }, [products]);

  const clusterCount = React.useMemo(() => {
    const groups = new Set(products.map((p) => p.artisan_group).filter(Boolean));
    return groups.size || 13;
  }, [products]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-12">
      {/* Editorial Storefront Hero */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-10 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            Verified Sustainable Corporate Gifting
          </span>

          <h1 className="font-display text-3xl sm:text-5xl font-bold text-gray-900 leading-[1.12]">
            Handcrafted Tamil Nadu Gifts.{' '}
            <span className="text-emerald-900">Instant Verified Quotes.</span>
          </h1>

          <p className="text-base text-gray-600 leading-relaxed max-w-2xl">
            Curate meaningful employee and client hampers crafted by women-led artisan collectives across Tamil Nadu. Get deterministic GST breakdowns, live co-branding mockups, and guaranteed delivery timelines in minutes.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenQuoteStudio}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white font-semibold px-6 py-3.5 text-sm transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              <span>Get Instant AI Quote</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenCatalog('All')}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-gray-900 font-semibold px-6 py-3.5 text-sm transition-colors"
            >
              <ShoppingBag className="h-4 w-4 text-emerald-800" />
              <span>Browse Gift Catalog ({products.length || 25})</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-5 pt-2 text-xs font-medium text-gray-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              100% Deterministic GST &amp; TDS Checks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-700" />
              Smart Split-Delivery Scheduling
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Leaf className="h-4 w-4 text-emerald-700" />
              QR Artisan Impact Passport
            </span>
          </div>
        </div>

        {/* Curated 2x2 Visual Showcase */}
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          {bestsellers.slice(0, 4).map((prod) => (
            <button
              key={prod._id}
              type="button"
              onClick={() => onCustomizeProduct?.(prod)}
              className="group text-left rounded-2xl border border-stone-200 bg-[#FAF8F5] overflow-hidden hover:border-emerald-700 transition-colors"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6]">
                <ProductArtwork product={prod} />
              </div>
              <div className="p-2.5">
                <p className="text-xs font-semibold text-gray-900 truncate">{prod.name}</p>
                <p className="font-mono text-xs font-bold text-emerald-800 mt-0.5">
                  ₹{formatINR(prod.price_paise)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Browse by Occasion / Category */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-gray-900">
              Shop by Occasion &amp; Craft Category
            </h2>
            <p className="text-sm text-gray-600">
              Explore curated products or launch Quote Studio pre-loaded for your occasion
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog('All')}
            className="text-sm font-semibold text-emerald-800 hover:underline"
          >
            View full catalog →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {OCCASION_TILES.map((tile) => (
            <div
              key={tile.title}
              className="group rounded-2xl border border-stone-200 bg-white overflow-hidden flex flex-col justify-between shadow-card hover:shadow-cardHover transition-all duration-150"
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6]">
                  <ProductArtwork name={tile.sampleProduct} category={tile.category} />
                </div>
                <div className="p-4 space-y-1">
                  <span className="text-xs font-semibold text-amber-800">{tile.category}</span>
                  <h3 className="text-base font-bold text-gray-900">{tile.title}</h3>
                  <p className="text-xs text-gray-600">{tile.subtitle}</p>
                </div>
              </div>
              <div className="px-4 pb-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartBriefPreset?.(tile.brief)}
                  className="flex-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold py-2 transition-colors"
                >
                  Quote This
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCatalog?.(tile.category)}
                  className="rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-gray-800 text-xs font-semibold px-3 py-2 transition-colors"
                >
                  Browse
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Bestsellers */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-gray-900">
              Featured Corporate Bestsellers
            </h2>
            <p className="text-sm text-gray-600">
              Handpicked executive favorites with volume slab discounts
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog('All')}
            className="text-sm font-semibold text-emerald-800 hover:underline"
          >
            All {products.length || 25} handcrafted gifts →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {bestsellers.map((prod) => (
            <div
              key={prod._id}
              className="group rounded-2xl border border-stone-200 bg-white overflow-hidden flex flex-col justify-between shadow-card hover:shadow-cardHover transition-all duration-150"
            >
              <div>
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-stone-100 bg-[#F3F4F6]">
                  <ProductArtwork product={prod} />
                  <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-gray-800 border border-stone-200 shadow-sm">
                    {prod.gst_rate}% GST
                  </span>
                </div>
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="font-semibold text-amber-800">{prod.category}</span>
                    <span>{prod.stock > 0 ? `${prod.stock} Ready` : 'Made to Order'}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-gray-900 line-clamp-1">
                    {prod.name}
                  </h3>
                  <p className="text-xs text-gray-600 inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                    {prod.artisan_group} · {prod.artisan_location}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-stone-100 bg-[#FAF8F5] flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-gray-900">
                  ₹{formatINR(prod.price_paise)}
                </span>
                <button
                  type="button"
                  onClick={() => onCustomizeProduct?.(prod)}
                  className="rounded-lg border border-emerald-800 bg-white hover:bg-emerald-900 hover:text-white px-3.5 py-1.5 text-xs font-semibold text-emerald-900 transition-colors"
                >
                  Customize in Quote
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How Kottravai CraftIQ Works */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-10 shadow-card space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Simple 3-Step Corporate Workflow
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">
            How Kottravai CraftIQ Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Wand2,
              step: '01 · Describe Your Brief',
              title: 'AI Reads Your Requirement',
              desc: 'Enter your hamper count, budget, state, and delivery deadline in plain English. Get 3 constraint-verified hamper combinations immediately.',
            },
            {
              icon: FileCheck2,
              step: '02 · Customize & Mockup',
              title: 'Live Logo Proof & GST Check',
              desc: 'Swap products, check Bundled vs. Itemised GST savings, preview your corporate logo on brass or cork, and save your Draft Quote.',
            },
            {
              icon: Users,
              step: '03 · Admin Release & Impact',
              title: 'Official PDF & QR Passport',
              desc: 'Kottravai verifies live stock and releases a formal Proforma ₹ PDF with an embedded QR Artisan Impact Passport for instant client approval.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-6 space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-emerald-900 text-white flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-mono font-semibold text-amber-800 block">
                  {item.step}
                </span>
                <h3 className="text-base font-bold text-gray-900">{item.title}</h3>
                <p className="text-xs text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tamil Nadu Artisan Impact Strip */}
      <section className="rounded-2xl bg-emerald-950 text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Direct Artisan Livelihoods
          </span>
          <h3 className="font-display text-2xl font-bold">
            Powered by {clusterCount} Artisan Collectives Across Tamil Nadu
          </h3>
          <p className="text-sm text-emerald-100/90">
            From Kumbakonam brass metalworkers to Madurai women banana-fiber weavers, every corporate order generates verifiable artisan craft hours and plastic replacement impact.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuoteStudio}
          className="shrink-0 rounded-xl bg-white hover:bg-amber-50 text-emerald-950 font-bold px-5 py-3 text-sm transition-colors"
        >
          Start Your Corporate Quote →
        </button>
      </section>
    </div>
  );
}
