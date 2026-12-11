import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Sun,
  Download,
  Move,
  Sliders,
} from 'lucide-react';
import { apiUrl } from '../utils/api';
import { MagneticButton } from './MotionPrimitives';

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
  const [studioLight, setStudioLight] = useState(true);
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
    img.src = logoUrl.startsWith('http') || logoUrl.startsWith('data:')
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

    // Obsidian Studio Backdrop
    const bgGrad = ctx.createRadialGradient(
      W * 0.5,
      H * 0.35,
      20,
      W * 0.5,
      H * 0.5,
      W * 0.85
    );
    if (studioLight) {
      bgGrad.addColorStop(0, '#1B2B24');
      bgGrad.addColorStop(0.55, '#0C1511');
      bgGrad.addColorStop(1, '#060A08');
    } else {
      bgGrad.addColorStop(0, '#121815');
      bgGrad.addColorStop(1, '#050807');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (studioLight) {
      const spot = ctx.createRadialGradient(W * 0.5, 40, 10, W * 0.5, 160, 220);
      spot.addColorStop(0, 'rgba(229, 181, 103, 0.16)');
      spot.addColorStop(0.5, 'rgba(16, 185, 129, 0.08)');
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle tabletop reflection line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(0, H - 56, W, 1);

    let zone = { x: W / 2, y: H / 2, w: 120, h: 70 };

    if (surface === 'cylinder') {
      // Floor shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 48, 72, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stainless/Bamboo Cap
      const capGrad = ctx.createLinearGradient(W / 2 - 36, 0, W / 2 + 36, 0);
      capGrad.addColorStop(0, '#785028');
      capGrad.addColorStop(0.5, '#D4A366');
      capGrad.addColorStop(1, '#63401D');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 36, 36, 72, 30, [10, 10, 3, 3]);
      ctx.fill();

      // Neck ring
      ctx.fillStyle = '#E5B567';
      ctx.fillRect(W / 2 - 38, 66, 76, 8);

      // Brass/Copper Cylinder Body
      const bodyGrad = ctx.createLinearGradient(W / 2 - 64, 0, W / 2 + 64, 0);
      bodyGrad.addColorStop(0, '#6E381B');
      bodyGrad.addColorStop(0.25, '#C4773B');
      bodyGrad.addColorStop(0.45, studioLight ? '#F2C185' : '#D59254');
      bodyGrad.addColorStop(0.7, '#B5632D');
      bodyGrad.addColorStop(1, '#582B13');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(W / 2 - 64, 74, 128, 224, [18, 18, 12, 12]);
      ctx.fill();

      // Specular vertical glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(W / 2 - 34, 82, 10, 206);

      zone = { x: W / 2 + logoOffsetX, y: 185 + logoOffsetY, w: 94 * logoScale, h: 66 * logoScale };
    } else if (surface === 'flat_box') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 46, 130, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Kraft Gift Box
      const boxGrad = ctx.createLinearGradient(70, 75, W - 70, H - 65);
      boxGrad.addColorStop(0, '#BA8E5C');
      boxGrad.addColorStop(0.5, '#CFA574');
      boxGrad.addColorStop(1, '#9A7042');
      ctx.fillStyle = boxGrad;
      ctx.beginPath();
      ctx.roundRect(70, 72, W - 140, 218, 14);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Emerald Branded Sleeve Band
      const sleeveGrad = ctx.createLinearGradient(70, 0, W - 70, 0);
      sleeveGrad.addColorStop(0, '#0B3A2C');
      sleeveGrad.addColorStop(0.5, '#115E46');
      sleeveGrad.addColorStop(1, '#082E22');
      ctx.fillStyle = sleeveGrad;
      ctx.fillRect(70, 132, W - 140, 96);

      // Gold trim borders
      ctx.fillStyle = '#E5B567';
      ctx.fillRect(70, 132, W - 140, 2.5);
      ctx.fillRect(70, 226, W - 140, 2.5);

      zone = { x: W / 2 + logoOffsetX, y: 180 + logoOffsetY, w: 132 * logoScale, h: 68 * logoScale };
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 44, 108, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cork Journal Cover
      const corkGrad = ctx.createLinearGradient(110, 55, W - 95, H - 55);
      corkGrad.addColorStop(0, '#B98C5E');
      corkGrad.addColorStop(0.5, '#CE9F6F');
      corkGrad.addColorStop(1, '#9E7348');
      ctx.fillStyle = corkGrad;
      ctx.beginPath();
      ctx.roundRect(112, 54, 216, 250, [6, 14, 14, 6]);
      ctx.fill();

      // Spine binding
      ctx.fillStyle = '#2B1F16';
      ctx.beginPath();
      ctx.roundRect(112, 54, 22, 250, [6, 0, 0, 6]);
      ctx.fill();

      // Elastic closure strap
      ctx.fillStyle = '#0F4C3A';
      ctx.fillRect(306, 54, 9, 250);

      zone = { x: W / 2 + 12 + logoOffsetX, y: 175 + logoOffsetY, w: 120 * logoScale, h: 72 * logoScale };
    }

    // Draw uploaded / sample logo or placeholder guide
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
            ? 'sepia(1) hue-rotate(8deg) saturate(2.5) brightness(1.25)'
            : 'grayscale(1) contrast(1.5) brightness(0.45)';
      } else {
        ctx.globalAlpha = 0.96;
      }
      ctx.drawImage(logoImg, zone.x - drawW / 2, zone.y - drawH / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(229, 181, 103, 0.75)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOUR LOGO HERE', zone.x, zone.y + 4);
      ctx.restore();
    }

    // Studio caption watermark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      `${finish === 'engraving' ? 'LASER ENGRAVED ETCH' : 'FULL-COLOR SLEEVE PRINT'}`,
      16,
      H - 18
    );
  }, [surface, finish, logoImg, studioLight, logoScale, logoOffsetX, logoOffsetY]);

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
      <rect x="4" y="4" width="232" height="82" rx="14" fill="#0B120F" stroke="#E5B567" stroke-width="3"/>
      <circle cx="44" cy="45" r="18" fill="#10B981"/>
      <path d="M44 33 L52 45 L44 57 L36 45 Z" fill="#E5B567"/>
      <text x="74" y="44" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="20" font-weight="bold">TECHCORP</text>
      <text x="74" y="64" fill="#E5B567" font-family="Arial, sans-serif" font-size="11" letter-spacing="2">GLOBAL INDIA</text>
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
    <div className="rounded-2xl border border-white/10 bg-[#0B1310]/90 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-champagne-300">
            Studio Canvas Stage
          </span>
          <h4 className="text-sm font-bold text-white">Live Co-Branding Mockup</h4>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStudioLight((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors ${
              studioLight
                ? 'border-champagne-400/40 bg-champagne-500/15 text-champagne-200'
                : 'border-white/10 bg-white/5 text-zinc-400'
            }`}
          >
            <Sun className="h-3 w-3" /> Spotlight
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-200"
          >
            <Download className="h-3 w-3" /> PNG
          </button>
        </div>
      </div>

      {/* Surface Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/40 p-1 border border-white/10">
        {SURFACES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSurface(s.id)}
            className={`rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
              surface === s.id
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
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
          className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold border transition-colors ${
            finish === 'engraving'
              ? 'border-champagne-400/45 bg-champagne-500/15 text-champagne-200'
              : 'border-white/10 bg-white/[0.03] text-zinc-400'
          }`}
        >
          Laser Engraved Etch
        </button>
        <button
          type="button"
          onClick={() => setFinish('sleeve_print')}
          className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold border transition-colors ${
            finish === 'sleeve_print'
              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
              : 'border-white/10 bg-white/[0.03] text-zinc-400'
          }`}
        >
          Full-Color Sleeve Print
        </button>
      </div>

      {/* Interactive Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-white/10 shadow-obsidian">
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
        <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur px-2 py-0.5 text-[10px] text-zinc-300 border border-white/10">
          <Move className="h-3 w-3 text-emerald-400" /> Drag logo
        </span>
      </div>

      {/* Scale + Offset Controls */}
      <div className="grid grid-cols-2 gap-3 rounded-xl bg-black/30 border border-white/10 p-3">
        <div>
          <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
            <span className="inline-flex items-center gap-1">
              <Sliders className="h-3 w-3" /> Scale
            </span>
            <span className="font-mono text-zinc-200">{Math.round(logoScale * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.6"
            max="1.5"
            step="0.05"
            value={logoScale}
            onChange={(e) => setLogoScale(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </div>
        <div>
          <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1">
            <span>Vertical Offset</span>
            <button
              type="button"
              onClick={() => {
                setLogoOffsetX(0);
                setLogoOffsetY(0);
                setLogoScale(1);
              }}
              className="text-[10px] text-emerald-400 hover:underline"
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
            className="w-full accent-champagne-400"
          />
        </div>
      </div>

      {/* Upload & Sample Logo */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.09] px-3 py-2 text-xs font-semibold text-zinc-100 transition-colors">
          {uploading ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-400" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-emerald-400" />
          )}
          <span>{uploading ? 'Uploading to S3...' : 'Upload PNG / SVG Logo'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <MagneticButton
          type="button"
          onClick={handleUseSampleLogo}
          className="inline-flex items-center gap-1.5 rounded-xl border border-champagne-400/35 bg-champagne-500/15 hover:bg-champagne-500/25 px-3 py-2 text-xs font-semibold text-champagne-200"
        >
          <Sparkles className="h-3.5 w-3.5" /> TechCorp Logo
        </MagneticButton>
      </div>

      {logoUrl && (
        <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> Logo applied to mockup &amp; saved quote proof
        </p>
      )}
      {uploadError && <p className="text-[11px] text-rose-400">{uploadError}</p>}
    </div>
  );
}
