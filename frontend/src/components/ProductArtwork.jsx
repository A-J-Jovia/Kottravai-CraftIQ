import React, { useEffect, useId, useState } from 'react';
import { apiUrl } from '../utils/api';

const SURFACE_THEMES = {
  Drinkware: 'from-amber-950/60 via-stone-900/80 to-obsidian-950',
  Desk: 'from-emerald-950/50 via-stone-900/80 to-obsidian-950',
  Food: 'from-orange-950/55 via-stone-900/80 to-obsidian-950',
  Textile: 'from-teal-950/55 via-emerald-950/70 to-obsidian-950',
  Decor: 'from-rose-950/45 via-stone-900/80 to-obsidian-950',
};

export default function ProductArtwork({
  category = 'Desk',
  mockupSurface = 'flat_box',
  name = '',
  imageUrl = null,
  size = 'md',
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const bgClass = SURFACE_THEMES[category] || SURFACE_THEMES.Desk;
  const lowerName = String(name || '').toLowerCase();

  // Determine exact visual motif from category + mockupSurface + product name
  let motif = 'flat_box';
  if (category === 'Food') {
    motif = 'food_jar';
  } else if (category === 'Textile') {
    motif = 'textile_ikat';
  } else if (category === 'Decor' && !lowerName.includes('planter') && !lowerName.includes('candle')) {
    motif = 'decor_craft';
  } else if (mockupSurface === 'cylinder' || category === 'Drinkware') {
    motif = 'cylinder_flask';
  } else if (mockupSurface === 'notebook' || lowerName.includes('journal') || lowerName.includes('planner')) {
    motif = 'notebook_cork';
  } else {
    motif = 'flat_box';
  }

  const heightClass = size === 'sm' ? 'h-16 w-16 rounded-xl' : size === 'lg' ? 'h-44 w-full rounded-2xl' : 'h-36 w-full rounded-xl';

  const resolvedImageUrl =
    imageUrl && imageUrl.startsWith('/uploads/') ? apiUrl(imageUrl) : imageUrl;

  if (resolvedImageUrl && !imgFailed) {
    return (
      <div
        className={`group relative overflow-hidden bg-gradient-to-br ${bgClass} border border-stone-200/70 ${heightClass} ${className}`}
      >
        <img
          src={resolvedImageUrl}
          alt={name || category}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`group relative overflow-hidden bg-gradient-to-br ${bgClass} border border-stone-200/70 ${heightClass} ${className}`}
    >
      {/* Subtle studio radial glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.85),transparent_70%)]" />

      {/* Hover shimmer sweep */}
      <div className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/45 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100" />

      <div className="relative flex h-full w-full items-center justify-center p-2 transition-transform duration-300 group-hover:scale-105">
        {motif === 'cylinder_flask' && (
          <svg viewBox="0 0 120 100" className="h-full w-auto drop-shadow-sm">
            <defs>
              <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8A5A23" />
                <stop offset="28%" stopColor="#DEB26A" />
                <stop offset="52%" stopColor="#F8DE9C" />
                <stop offset="78%" stopColor="#B8813B" />
                <stop offset="100%" stopColor="#6D4518" />
              </linearGradient>
              <linearGradient id={`${uid}-copper`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#7C2F1C" />
                <stop offset="45%" stopColor="#D87654" />
                <stop offset="100%" stopColor="#652312" />
              </linearGradient>
            </defs>
            <ellipse cx="60" cy="91" rx="26" ry="4.5" fill="rgba(35,26,21,0.14)" />
            <rect x="47" y="10" width="26" height="11" rx="4" fill="#4A3423" />
            <rect x="42" y="19" width="36" height="7" rx="2" fill={`url(#${uid}-copper)`} />
            <rect x="39" y="24" width="42" height="65" rx="11" fill={`url(#${uid}-brass)`} />
            {/* Specular glint */}
            <rect x="46" y="29" width="5" height="54" rx="2.5" fill="rgba(255,255,255,0.38)" />
            {/* Botanical leaf motif */}
            <path
              d="M60 47 C66 47, 70 53, 60 64 C50 53, 54 47, 60 47 Z"
              fill="#1E4D3B"
              opacity="0.72"
            />
            <path d="M60 49 L60 65" stroke="#F8DE9C" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        )}

        {motif === 'flat_box' && (
          <svg viewBox="0 0 140 100" className="h-full w-auto drop-shadow-sm">
            <defs>
              <linearGradient id={`${uid}-kraft`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#D3AD82" />
                <stop offset="55%" stopColor="#B98E61" />
                <stop offset="100%" stopColor="#996F44" />
              </linearGradient>
            </defs>
            <rect x="20" y="22" width="102" height="64" rx="8" fill="rgba(35,26,21,0.13)" />
            <rect x="17" y="17" width="102" height="64" rx="8" fill={`url(#${uid}-kraft)`} />
            {/* Woven fiber pattern lines */}
            <g stroke="rgba(74,52,35,0.22)" strokeWidth="1.2">
              <line x1="25" y1="26" x2="111" y2="26" />
              <line x1="25" y1="72" x2="111" y2="72" />
              <line x1="30" y1="22" x2="30" y2="76" />
              <line x1="106" y1="22" x2="106" y2="76" />
            </g>
            {/* Forest & cream sleeve band */}
            <rect x="17" y="36" width="102" height="26" fill="#FAF5EC" />
            <rect x="17" y="36" width="102" height="4" fill="#1E4D3B" />
            <rect x="17" y="58" width="102" height="4" fill="#1E4D3B" />
            <circle cx="68" cy="49" r="7" fill="#C45C3E" opacity="0.88" />
            <path d="M68 44 C71 46, 71 52, 68 54 C65 52, 65 46, 68 44 Z" fill="#FAF5EC" />
          </svg>
        )}

        {motif === 'notebook_cork' && (
          <svg viewBox="0 0 120 100" className="h-full w-auto drop-shadow-sm">
            <defs>
              <linearGradient id={`${uid}-cork`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#D6B084" />
                <stop offset="100%" stopColor="#A97D50" />
              </linearGradient>
            </defs>
            <rect x="31" y="14" width="64" height="76" rx="7" fill="rgba(35,26,21,0.14)" />
            <rect x="27" y="11" width="64" height="76" rx="7" fill={`url(#${uid}-cork)`} />
            <rect x="27" y="11" width="9" height="76" rx="3" fill="#3B2C20" />
            <rect x="78" y="11" width="5" height="76" fill="#1E4D3B" />
            {/* Embossed sprouting leaf */}
            <circle cx="56" cy="48" r="14" fill="rgba(250,245,236,0.35)" />
            <path
              d="M56 57 L56 41 M56 49 C56 43, 64 40, 65 45 C65 49, 59 51, 56 49 Z M56 52 C56 47, 49 45, 48 49 C48 53, 53 54, 56 52 Z"
              stroke="#1E4D3B"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        )}

        {motif === 'food_jar' && (
          <svg viewBox="0 0 120 100" className="h-full w-auto drop-shadow-sm">
            <defs>
              <linearGradient id={`${uid}-jar`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#D99B52" />
                <stop offset="45%" stopColor="#F5CD84" />
                <stop offset="100%" stopColor="#B87630" />
              </linearGradient>
            </defs>
            <ellipse cx="60" cy="89" rx="25" ry="4.5" fill="rgba(35,26,21,0.13)" />
            <rect x="42" y="16" width="36" height="12" rx="4" fill="#C45C3E" />
            <path d="M40 27 L80 27" stroke="#FAF5EC" strokeWidth="3" strokeDasharray="4 2" />
            <rect x="35" y="28" width="50" height="58" rx="14" fill={`url(#${uid}-jar)`} />
            <rect x="41" y="42" width="38" height="26" rx="4" fill="#FAF5EC" />
            <circle cx="60" cy="55" r="7" fill="#1E4D3B" />
            <path d="M56 55 L60 51 L64 55 L60 59 Z" fill="#FAF5EC" />
          </svg>
        )}

        {motif === 'textile_ikat' && (
          <svg viewBox="0 0 140 100" className="h-full w-auto drop-shadow-sm">
            <rect x="24" y="18" width="92" height="66" rx="10" fill="rgba(35,26,21,0.12)" />
            <rect x="20" y="14" width="92" height="66" rx="10" fill="#1E4D3B" />
            {/* Ikat diamond weave */}
            <g fill="#C45C3E" opacity="0.88">
              <polygon points="44,30 52,38 44,46 36,38" />
              <polygon points="66,30 74,38 66,46 58,38" />
              <polygon points="88,30 96,38 88,46 80,38" />
              <polygon points="44,50 52,58 44,66 36,58" />
              <polygon points="66,50 74,58 66,66 58,58" />
              <polygon points="88,50 96,58 88,66 80,58" />
            </g>
            <g fill="#FAF5EC" opacity="0.9">
              <circle cx="44" cy="38" r="2.2" />
              <circle cx="66" cy="38" r="2.2" />
              <circle cx="88" cy="38" r="2.2" />
              <circle cx="44" cy="58" r="2.2" />
              <circle cx="66" cy="58" r="2.2" />
              <circle cx="88" cy="58" r="2.2" />
            </g>
          </svg>
        )}

        {motif === 'decor_craft' && (
          <svg viewBox="0 0 120 100" className="h-full w-auto drop-shadow-sm">
            <ellipse cx="60" cy="84" rx="34" ry="6" fill="rgba(35,26,21,0.14)" />
            <path
              d="M24 44 C24 72, 40 82, 60 82 C80 82, 96 72, 96 44 Z"
              fill="#C45C3E"
            />
            <ellipse cx="60" cy="44" rx="36" ry="10" fill="#E38B6D" />
            <ellipse cx="60" cy="44" rx="28" ry="6.5" fill="#7D321D" />
            <path d="M36 60 Q60 72 84 60" stroke="#FAF5EC" strokeWidth="2.2" fill="none" strokeDasharray="4 3" />
          </svg>
        )}
      </div>
    </div>
  );
}
