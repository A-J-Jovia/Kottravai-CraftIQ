import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Download,
  Move,
  Sliders,
} from 'lucide-react';
import { apiUrl } from '../utils/api';

const SURFACES = [
  { id: 'cylinder', label: 'Brass Flask' },
  { id: 'flat_box', label: 'Kraft Box' },
  { id: 'notebook', label: 'Cork Journal' },
];

export default function LogoMockupCanvas({
  items = [],
  brandingMethod = 'engraving',
  logoUrl = '',
  onLogoUploaded,
}) {
  const canvasRef = useRef(null);

  const defaultSurface =
    items.find((i) => i.mockup_surface === 'cylinder')?.mockup_surface ||
    items[0]?.mockup_surface ||
    'cylinder';

  const [surface, setSurface] = useState(defaultSurface);
  const [finish, setFinish] = useState(
    brandingMethod === 'none' ? 'sleeve_print' : brandingMethod
  );
  const [logoImg, setLogoImg] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [logoScale, setLogoScale] = useState(1);
  const [logoOffsetX, setLogoOffsetX] = useState(0);
  const [logoOffsetY, setLogoOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, ox: 0, oy: 0 });

  useEffect(() => {
    setFinish(brandingMethod === 'none' ? 'sleeve_print' : brandingMethod);
  }, [brandingMethod]);

  useEffect(() => {
    if (!logoUrl) {
      setLogoImg(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLogoImg(img);
    img.onerror = () => setLogoImg(null);
    img.src =
      logoUrl.startsWith('http') || logoUrl.startsWith('data:')
        ? logoUrl
        : apiUrl(logoUrl);
  }, [logoUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Light Warm-Ivory Studio Backdrop
    const bgGrad = ctx.createRadialGradient(
      W * 0.5,
      H * 0.35,
      30,
      W * 0.5,
      H * 0.5,
      W * 0.85
    );
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(0.65, '#F5F2EB');
    bgGrad.addColorStop(1, '#EAE4D8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle tabletop line
    ctx.fillStyle = 'rgba(17, 24, 39, 0.08)';
    ctx.fillRect(0, H - 56, W, 1);

    let zone = { x: W / 2, y: H / 2, w: 120, h: 70 };

    if (surface === 'cylinder') {
      ctx.fillStyle = 'rgba(17, 24, 39, 0.14)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 48, 72, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      const capGrad = ctx.createLinearGradient(W / 2 - 36, 0, W / 2 + 36, 0);
      capGrad.addColorStop(0, '#785028');
      capGrad.addColorStop(0.5, '#D4A366');
      capGrad.addColorStop(1, '#63401D');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 36, 36, 72, 30, [10, 10, 3, 3]);
      ctx.fill();

      ctx.fillStyle = '#E5B567';
      ctx.fillRect(W / 2 - 38, 66, 76, 8);

      const bodyGrad = ctx.createLinearGradient(W / 2 - 64, 0, W / 2 + 64, 0);
      bodyGrad.addColorStop(0, '#8A4824');
      bodyGrad.addColorStop(0.28, '#CE8247');
      bodyGrad.addColorStop(0.48, '#F2C185');
      bodyGrad.addColorStop(0.75, '#BD6D36');
      bodyGrad.addColorStop(1, '#6C361A');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 64, 74, 128, 224, [18, 18, 12, 12]);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(W / 2 - 34, 82, 10, 206);

      zone = { x: W / 2 + logoOffsetX, y: 185 + logoOffsetY, w: 94 * logoScale, h: 66 * logoScale };
    } else if (surface === 'flat_box') {
      ctx.fillStyle = 'rgba(17, 24, 39, 0.14)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 46, 130, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      const boxGrad = ctx.createLinearGradient(70, 75, W - 70, H - 65);
      boxGrad.addColorStop(0, '#CFA574');
      boxGrad.addColorStop(0.5, '#DCBA90');
      boxGrad.addColorStop(1, '#AE8254');
      ctx.fillStyle = boxGrad;
      ctx.beginPath();
      ctx.roundRect(70, 72, W - 140, 218, 14);
      ctx.fill();

      ctx.strokeStyle = 'rgba(120, 80, 40, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const sleeveGrad = ctx.createLinearGradient(70, 0, W - 70, 0);
      sleeveGrad.addColorStop(0, '#14532D');
      sleeveGrad.addColorStop(0.5, '#166534');
      sleeveGrad.addColorStop(1, '#0F3F22');
      ctx.fillStyle = sleeveGrad;
      ctx.fillRect(70, 132, W - 140, 96);

      ctx.fillStyle = '#D97706';
      ctx.fillRect(70, 132, W - 140, 2.5);
      ctx.fillRect(70, 226, W - 140, 2.5);

      zone = { x: W / 2 + logoOffsetX, y: 180 + logoOffsetY, w: 132 * logoScale, h: 68 * logoScale };
    } else {
      ctx.fillStyle = 'rgba(17, 24, 39, 0.14)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 44, 108, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      const corkGrad = ctx.createLinearGradient(110, 55, W - 95, H - 55);
      corkGrad.addColorStop(0, '#C7996B');
      corkGrad.addColorStop(0.5, '#D8AD7E');
      corkGrad.addColorStop(1, '#A97D51');
      ctx.fillStyle = corkGrad;
      ctx.beginPath();
      ctx.roundRect(112, 54, 216, 250, [6, 14, 14, 6]);
      ctx.fill();

      ctx.fillStyle = '#3B2B1E';
      ctx.beginPath();
      ctx.roundRect(112, 54, 22, 250, [6, 0, 0, 6]);
      ctx.fill();

      ctx.fillStyle = '#14532D';
      ctx.fillRect(306, 54, 9, 250);

      zone = { x: W / 2 + 12 + logoOffsetX, y: 175 + logoOffsetY, w: 120 * logoScale, h: 72 * logoScale };
    }

    if (logoImg) {
      const aspect = logoImg.width / Math.max(1, logoImg.height);
      let drawW = zone.w;
      let drawH = drawW / aspect;
      if (drawH > zone.h) {
        drawH = zone.h;
        drawW = drawH * aspect;
      }

      ctx.save();
      if (finish === 'engraving') {
        ctx.globalAlpha = 0.85;
        ctx.filter =
          surface === 'flat_box'
            ? 'sepia(1) hue-rotate(8deg) saturate(2.5) brightness(1.2)'
            : 'grayscale(1) contrast(1.45) brightness(0.4)';
      } else {
        ctx.globalAlpha = 0.98;
      }
      ctx.drawImage(logoImg, zone.x - drawW / 2, zone.y - drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(20, 83, 45, 0.55)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
      ctx.fillStyle = surface === 'flat_box' ? '#FFFFFF' : '#1F2937';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOUR LOGO HERE', zone.x, zone.y + 4);
      ctx.restore();
    }

    ctx.fillStyle = '#4B5563';
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      finish === 'engraving' ? 'FINISH: LASER ENGRAVING' : 'FINISH: FULL-COLOR SLEEVE PRINT',
      16,
      H - 18
    );
  }, [surface, finish, logoImg, logoScale, logoOffsetX, logoOffsetY]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const res = await fetch(apiUrl('/api/uploads/logo'), {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Logo upload failed');
      onLogoUploaded?.(data.logo_url, data.logo_key || null);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function handleUseSampleLogo() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="0 0 240 90">
      <rect x="4" y="4" width="232" height="82" rx="14" fill="#FFFFFF" stroke="#14532D" stroke-width="3"/>
      <circle cx="44" cy="45" r="18" fill="#14532D"/>
      <path d="M44 33 L52 45 L44 57 L36 45 Z" fill="#F59E0B"/>
      <text x="74" y="44" fill="#111827" font-family="Arial, sans-serif" font-size="20" font-weight="bold">TECHCORP</text>
      <text x="74" y="64" fill="#B45309" font-family="Arial, sans-serif" font-size="11" letter-spacing="2">GLOBAL INDIA</text>
    </svg>`;
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    onLogoUploaded?.(dataUrl, null);
  }

  function handleExportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `kottravai-mockup-${surface}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function handlePointerDown(e) {
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: logoOffsetX,
      oy: logoOffsetY,
    };
  }

  function handlePointerMove(e) {
    if (!dragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setLogoOffsetX(Math.max(-45, Math.min(45, dragStartRef.current.ox + dx)));
    setLogoOffsetY(Math.max(-55, Math.min(55, dragStartRef.current.oy + dy)));
  }

  function handlePointerUp() {
    setDragging(false);
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-emerald-800">Branding Preview</span>
          <h4 className="text-base font-bold text-gray-900">Co-Branding Logo Mockup</h4>
        </div>
        <button
          type="button"
          onClick={handleExportPng}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-3 py-1.5 text-xs font-semibold text-gray-700"
        >
          <Download className="h-3.5 w-3.5" /> Save PNG
        </button>
      </div>

      {/* Surface Selector */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1">
        {SURFACES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSurface(s.id)}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              surface === s.id
                ? 'bg-white text-emerald-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Finish Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFinish('engraving')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
            finish === 'engraving'
              ? 'border-amber-600 bg-amber-50 text-amber-900'
              : 'border-stone-200 bg-white text-gray-600 hover:bg-stone-50'
          }`}
        >
          Laser Engraving
        </button>
        <button
          type="button"
          onClick={() => setFinish('sleeve_print')}
          className={`flex-1 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
            finish === 'sleeve_print'
              ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
              : 'border-stone-200 bg-white text-gray-600 hover:bg-stone-50'
          }`}
        >
          Sleeve Print
        </button>
      </div>

      {/* Canvas Stage */}
      <div className="relative rounded-xl overflow-hidden border border-stone-200">
        <canvas
          ref={canvasRef}
          width={440}
          height={350}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`w-full h-auto block ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        />
        <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-gray-700 border border-stone-200 shadow-sm">
          <Move className="h-3 w-3 text-emerald-700" /> Drag logo
        </span>
      </div>

      {/* Size & Offset Sliders */}
      <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 border border-stone-200 p-3">
        <div>
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span className="inline-flex items-center gap-1">
              <Sliders className="h-3 w-3" /> Scale
            </span>
            <span className="font-mono text-gray-900">{Math.round(logoScale * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.6"
            max="1.5"
            step="0.05"
            value={logoScale}
            onChange={(e) => setLogoScale(Number(e.target.value))}
            className="w-full accent-emerald-700"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Position</span>
            <button
              type="button"
              onClick={() => {
                setLogoOffsetX(0);
                setLogoOffsetY(0);
                setLogoScale(1);
              }}
              className="text-xs font-medium text-emerald-800 hover:underline"
            >
              Reset
            </button>
          </div>
          <input
            type="range"
            min="-50"
            max="50"
            step="2"
            value={logoOffsetY}
            onChange={(e) => setLogoOffsetY(Number(e.target.value))}
            className="w-full accent-amber-600"
          />
        </div>
      </div>

      {/* Upload & Sample Logo */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-2 text-xs font-semibold text-gray-800 transition-colors">
          {uploading ? (
            <RefreshCw className="h-4 w-4 animate-spin text-emerald-700" />
          ) : (
            <Upload className="h-4 w-4 text-emerald-700" />
          )}
          <span>{uploading ? 'Uploading...' : 'Upload Logo (PNG/SVG)'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={handleUseSampleLogo}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900"
        >
          <Sparkles className="h-3.5 w-3.5" /> Sample Logo
        </button>
      </div>

      {logoUrl && (
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> Logo applied &amp; linked to quote PDF proof
        </p>
      )}
      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
    </div>
  );
}
