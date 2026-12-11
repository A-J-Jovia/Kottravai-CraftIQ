import React, { useEffect, useState } from 'react';
import { apiUrl } from '../utils/api';

export const SKU_PHOTO_MAP = {
  'handcrafted brass & copper flask':
    'https://images.unsplash.com/photo-1739484440756-03afc18ca096?auto=format&fit=crop&w=800&q=85',
  'upcycled banana fiber desk organizer':
    'https://images.unsplash.com/photo-1622153093514-4dd0078ac132?auto=format&fit=crop&w=800&q=85',
  'seed paper & cork executive journal':
    'https://images.unsplash.com/photo-1654542645844-590f5b8c146a?auto=format&fit=crop&w=800&q=85',
  'chettinad terracotta espresso mug set':
    'https://images.unsplash.com/photo-1776975817012-c7a78c430e9e?auto=format&fit=crop&w=800&q=85',
  'thoothukudi palmyra leaf utility basket':
    'https://images.unsplash.com/photo-1455669175216-9017c9b02fc6?auto=format&fit=crop&w=800&q=85',
  'polished coconut shell serving bowl pair':
    'https://images.unsplash.com/photo-1651589822716-2bb531112b8a?auto=format&fit=crop&w=800&q=85',
  'organic little millet & jaggery granola jar':
    'https://images.unsplash.com/photo-1724441980123-aca7911329d0?auto=format&fit=crop&w=800&q=85',
  'hand-carved neem wood grooming comb':
    'https://images.unsplash.com/photo-1680670500665-22e480bcb0fa?auto=format&fit=crop&w=800&q=85',
  'erode handloom ikat 14-inch laptop sleeve':
    'https://images.unsplash.com/photo-1524679813234-66a389fe1a42?auto=format&fit=crop&w=800&q=85',
  'nilgiri single-origin orthodox tea caddy':
    'https://images.unsplash.com/photo-1606163017137-888c0177b3dd?auto=format&fit=crop&w=800&q=85',
  'bamboo & recycled brass pen set':
    'https://images.unsplash.com/photo-1518674660708-0e2c0473e68e?auto=format&fit=crop&w=800&q=85',
  'kanchipuram cotton & jute tote bag':
    'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=85',
  'beeswax & vetiver soy candle in brass urli':
    'https://images.unsplash.com/photo-1643122966676-29e8597257f7?auto=format&fit=crop&w=800&q=85',
  'handcrafted rosewood & brass coaster set (4 pcs)':
    'https://images.unsplash.com/photo-1586904118338-8ce35f4417dc?auto=format&fit=crop&w=800&q=85',
  'kodaikanal wildflower honey & dipper duo':
    'https://images.unsplash.com/photo-1654515722385-c684c5331c04?auto=format&fit=crop&w=800&q=85',
  'korai grass foldable table runner':
    'https://images.unsplash.com/photo-1775806099746-1b0252615522?auto=format&fit=crop&w=800&q=85',
  'artisan copper tumbler pair (hammered)':
    'https://images.unsplash.com/photo-1503726800290-d5f1a00e05b0?auto=format&fit=crop&w=800&q=85',
  'upcycled cotton rag desk planner & sticky pad':
    'https://images.unsplash.com/photo-1591195852468-03a01d1375d6?auto=format&fit=crop&w=800&q=85',
  'spiced filter coffee & brass davara set':
    'https://images.unsplash.com/photo-1758387941825-a6ecaec9c14d?auto=format&fit=crop&w=800&q=85',
  'banana fiber & cork tech cable pouch':
    'https://images.unsplash.com/photo-1573036122728-a64d279b7f40?auto=format&fit=crop&w=800&q=85',
  'terracotta self-watering desk planter':
    'https://images.unsplash.com/photo-1468531390554-9f62f9767a87?auto=format&fit=crop&w=800&q=85',
  'handloom kalamkari silk-cotton stole':
    'https://images.unsplash.com/photo-1562869929-bda0650edb1f?auto=format&fit=crop&w=800&q=85',
  'artisan moringa & curry leaf millet cookies':
    'https://images.unsplash.com/photo-1631311253861-52eaf0337adb?auto=format&fit=crop&w=800&q=85',
  'bamboo insulated flask with tea infuser':
    'https://images.unsplash.com/photo-1794229904392-e3ae929fc755?auto=format&fit=crop&w=800&q=85',
  'herbal bath & lemongrass soap trio':
    'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?auto=format&fit=crop&w=800&q=85',
};

const CATEGORY_FALLBACK_PHOTOS = {
  Drinkware:
    'https://images.unsplash.com/photo-1739484440756-03afc18ca096?auto=format&fit=crop&w=800&q=85',
  Desk:
    'https://images.unsplash.com/photo-1654542645844-590f5b8c146a?auto=format&fit=crop&w=800&q=85',
  Food:
    'https://images.unsplash.com/photo-1724441980123-aca7911329d0?auto=format&fit=crop&w=800&q=85',
  Textile:
    'https://images.unsplash.com/photo-1524679813234-66a389fe1a42?auto=format&fit=crop&w=800&q=85',
  Decor:
    'https://images.unsplash.com/photo-1455669175216-9017c9b02fc6?auto=format&fit=crop&w=800&q=85',
};

const ALL_PHOTO_LIST = Object.values(SKU_PHOTO_MAP);

function resolveProductPhoto({ name, category, imageUrl }) {
  if (imageUrl && typeof imageUrl === 'string' && imageUrl.trim()) {
    const trimmed = imageUrl.trim();
    return trimmed.startsWith('/uploads/') ? apiUrl(trimmed) : trimmed;
  }

  const key = String(name || '').trim().toLowerCase();
  if (SKU_PHOTO_MAP[key]) {
    return SKU_PHOTO_MAP[key];
  }

  // Slug / partial keyword match for edited SKU names
  for (const [knownName, url] of Object.entries(SKU_PHOTO_MAP)) {
    const firstWord = knownName.split(' ')[0];
    if (key && (key.includes(knownName) || (firstWord.length > 4 && key.includes(firstWord)))) {
      return url;
    }
  }

  if (category && CATEGORY_FALLBACK_PHOTOS[category]) {
    return CATEGORY_FALLBACK_PHOTOS[category];
  }

  // Deterministic hash pick from curated studio gallery
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) % ALL_PHOTO_LIST.length;
  }
  return ALL_PHOTO_LIST[hash] || CATEGORY_FALLBACK_PHOTOS.Decor;
}

export default function ProductArtwork({
  product = null,
  category = 'Desk',
  name = '',
  imageUrl = null,
  compact = false,
  className = '',
}) {
  const effectiveName = product?.name || name;
  const effectiveCategory = product?.category || category;
  const effectiveImageUrl = product?.image_url || imageUrl;

  const primarySrc = resolveProductPhoto({
    name: effectiveName,
    category: effectiveCategory,
    imageUrl: effectiveImageUrl,
  });
  const fallbackSrc =
    CATEGORY_FALLBACK_PHOTOS[effectiveCategory] || CATEGORY_FALLBACK_PHOTOS.Decor;

  const [src, setSrc] = useState(primarySrc);

  useEffect(() => {
    setSrc(primarySrc);
  }, [primarySrc]);

  return (
    <div className={`group relative h-full w-full overflow-hidden bg-[#0A120E] ${className}`}>
      <img
        src={src}
        alt={effectiveName || effectiveCategory || 'Kottravai artisan product'}
        loading="lazy"
        onError={() => {
          if (src !== fallbackSrc) {
            setSrc(fallbackSrc);
          }
        }}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      {!compact && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08]/80 via-transparent to-transparent" />
      )}
    </div>
  );
}
