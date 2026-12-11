import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Move,
  Sliders,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { apiUrl } from '../utils/api';

const SURFACES = [
  { id: 'cylinder', label: 'Brass Flask' },
  { id: 'flat_box', label: 'Kraft Box' },
  { id: 'notebook', label: 'Cork Journal' },
];

const FINISHES = [
  { id: 'engraving', label: 'Laser Engraved Etch' },
  { id: 'sleeve_print', label: 'Full-Color Sleeve Print' },
];

function generateSampleTechCorpDataUrl() {
  const off = document.createElement('canvas');
  off.width = 380;
  off.height = 140;
  const ctx = off.getContext('2d');
  ctx.clearRect(0, 0, off.width, off.height);

  ctx.strokeStyle = '#1E4D3B';
  ctx.fillStyle = '#1E4D3B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  const cx = 62;
  const cy = 70;
  const r = 34;
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#C45C3E';
  ctx.fill();

  ctx.fillStyle = '#1E4D3B';
  ctx.font = 'bold 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TechCorp', 115, 68);
  ctx.fillStyle = '#8F3B24';
  ctx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ENTERPRISE INDIA', 117, 94);

  return off.toDataURL('image/png');
}

function drawStudioBackdrop(ctx, w, h, spotlightOn) {
  const rad = ctx.createRadialGradient(
    w / 2,
    h * (spotlightOn ? 0.25 : 0.38),
    15,
    w / 2,
    h * 0.5,
    w * (spotlightOn ? 0.58 : 0.76)
  );
  if (spotlightOn) {
    rad.addColorStop(0, '#FFFDF9');
    rad.addColorStop(0.42, '#F7EFE1');
    rad.addColorStop(1, '#3B2C20');
  } else {
    rad.addColorStop(0, '#FFFFFF');
    rad.addColorStop(0.55, '#F9F3E8');
    rad.addColorStop(1, '#E8DCC9');
  }
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = spotlightOn ? 'rgba(20, 14, 10, 0.22)' : 'rgba(130, 102, 74, 0.08)';
  ctx.fillRect(0, h - 42, w, 42);
}

function drawCylinderFlask(ctx, w, h, spotlightOn) {
  drawStudioBackdrop(ctx, w, h, spotlightOn);

  ctx.fillStyle = spotlightOn ? 'rgba(12, 8, 6, 0.35)' : 'rgba(35, 26, 21, 0.18)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h - 22, 82, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const fx = w / 2 - 62;
  const fw = 124;
  const fy = 66;
  const fh = h - 94;

  const brassGrad = ctx.createLinearGradient(fx, 0, fx + fw, 0);
  brassGrad.addColorStop(0, '#7D511D');
  brassGrad.addColorStop(0.2, '#D9AB62');
  brassGrad.addColorStop(0.45, '#F9DF9F');
  brassGrad.addColorStop(0.75, '#BB833B');
  brassGrad.addColorStop(1, '#684116');

  ctx.fillStyle = brassGrad;
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, fh, [28, 28, 16, 16]);
  ctx.fill();

  ctx.fillStyle = spotlightOn ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.roundRect(fx + 14, fy + 16, 12, fh - 32, 6);
  ctx.fill();

  const collarGrad = ctx.createLinearGradient(fx, 0, fx + fw, 0);
  collarGrad.addColorStop(0, '#7E341F');
  collarGrad.addColorStop(0.45, '#DC7B5A');
  collarGrad.addColorStop(1, '#612312');
  ctx.fillStyle = collarGrad;
  ctx.fillRect(fx + 8, fy - 12, fw - 16, 16);

  ctx.fillStyle = '#3C291C';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 38, fy - 42, 76, 32, [10, 10, 2, 2]);
  ctx.fill();

  return { x: w / 2 - 48, y: fy + fh * 0.32, width: 96, height: 56 };
}

function drawFlatBox(ctx, w, h, spotlightOn) {
  drawStudioBackdrop(ctx, w, h, spotlightOn);

  ctx.fillStyle = spotlightOn ? 'rgba(12, 8, 6, 0.34)' : 'rgba(35, 26, 21, 0.18)';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 144, 46, 296, h - 76, 16);
  ctx.fill();

  const bx = w / 2 - 148;
  const by = 36;
  const bw = 296;
  const bh = h - 78;
  const kraft = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  kraft.addColorStop(0, '#CEA87E');
  kraft.addColorStop(0.5, '#BA9165');
  kraft.addColorStop(1, '#9E744B');
  ctx.fillStyle = kraft;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();

  ctx.strokeStyle = 'rgba(74, 52, 35, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 10, by + 10, bw - 20, bh - 20);

  ctx.fillStyle = '#FAF5EC';
  ctx.fillRect(bx, by + bh * 0.27, bw, bh * 0.46);
  ctx.fillStyle = '#1E4D3B';
  ctx.fillRect(bx, by + bh * 0.27, bw, 6);
  ctx.fillRect(bx, by + bh * 0.73 - 6, bw, 6);

  return { x: w / 2 - 90, y: by + bh * 0.33, width: 180, height: bh * 0.34 };
}

function drawNotebook(ctx, w, h, spotlightOn) {
  drawStudioBackdrop(ctx, w, h, spotlightOn);

  const nx = w / 2 - 98;
  const ny = 28;
  const nw = 196;
  const nh = h - 56;

  ctx.fillStyle = spotlightOn ? 'rgba(12, 8, 6, 0.35)' : 'rgba(35, 26, 21, 0.2)';
  ctx.beginPath();
  ctx.roundRect(nx + 7, ny + 8, nw, nh, 10);
  ctx.fill();

  const corkGrad = ctx.createLinearGradient(nx, ny, nx + nw, ny + nh);
  corkGrad.addColorStop(0, '#D7B084');
  corkGrad.addColorStop(1, '#B38452');
  ctx.fillStyle = corkGrad;
  ctx.beginPath();
  ctx.roundRect(nx, ny, nw, nh, 10);
  ctx.fill();

  ctx.fillStyle = '#3B2C20';
  ctx.fillRect(nx, ny, 22, nh);
  ctx.fillStyle = '#1E4D3B';
  ctx.fillRect(nx + nw - 20, ny, 10, nh);

  return { x: nx + 38, y: ny + 48, width: nw - 76, height: nh - 96 };
}

function createEngravedLogoCanvas(img, targetW, targetH, surface) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(targetW));
  off.height = Math.max(1, Math.round(targetH));
  const octx = off.getContext('2d');

  octx.drawImage(img, 0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = surface === 'cylinder' ? '#47280B' : '#4E341D';
  octx.fillRect(0, 0, off.width, off.height);
  octx.globalCompositeOperation = 'source-over';
  return off;
}

export default function LogoMockupCanvas({
  items = [],
  brandingMethod = 'engraving',
  logoUrl,
  onLogoUploaded,
}) {
  const canvasRef = useRef(null);
  const dragStateRef = useRef(null);

  const [selectedSurface, setSelectedSurface] = useState('cylinder');
  const [previewFinish, setPreviewFinish] = useState(
    brandingMethod === 'sleeve_print' ? 'sleeve_print' : 'engraving'
  );
  const [spotlightOn, setSpotlightOn] = useState(true);
  const [logoScale, setLogoScale] = useState(1);
  const [logoOffsetX, setLogoOffsetX] = useState(0);
  const [logoOffsetY, setLogoOffsetY] = useState(0);
  const [dragging, setDragging] = useState(false);

  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    const firstSurface = items[0]?.mockup_surface;
    if (firstSurface && ['cylinder', 'flat_box', 'notebook'].includes(firstSurface)) {
      setSelectedSurface(firstSurface);
    }
  }, [items]);

  useEffect(() => {
    if (brandingMethod === 'sleeve_print' || brandingMethod === 'engraving') {
      setPreviewFinish(brandingMethod);
    }
  }, [brandingMethod]);

  const resolvedRemoteLogo =
    logoUrl && logoUrl.startsWith('/uploads/') ? apiUrl(logoUrl) : logoUrl;
  const effectiveLogoSrc = localPreviewUrl || resolvedRemoteLogo;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    let zone;
    if (selectedSurface === 'cylinder') {
      zone = drawCylinderFlask(ctx, w, h, spotlightOn);
    } else if (selectedSurface === 'notebook') {
      zone = drawNotebook(ctx, w, h, spotlightOn);
    } else {
      zone = drawFlatBox(ctx, w, h, spotlightOn);
    }

    if (!effectiveLogoSrc) {
      ctx.save();
      ctx.strokeStyle = 'rgba(30, 77, 59, 0.45)';
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(zone.x + logoOffsetX, zone.y + logoOffsetY, zone.width, zone.height);
      ctx.fillStyle = 'rgba(35, 26, 21, 0.65)';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Upload PNG/SVG or click Sample Logo',
        zone.x + zone.width / 2 + logoOffsetX,
        zone.y + zone.height / 2 + 4 + logoOffsetY
      );
      ctx.restore();
      return;
    }

    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const ratio = Math.min(zone.width / img.width, zone.height / img.height) * logoScale;
      const drawW = img.width * ratio;
      const drawH = img.height * ratio;
      const dx = zone.x + (zone.width - drawW) / 2 + logoOffsetX;
      const dy = zone.y + (zone.height - drawH) / 2 + logoOffsetY;

      ctx.save();
      if (previewFinish === 'engraving') {
        const engraved = createEngravedLogoCanvas(img, drawW, drawH, selectedSurface);
        ctx.globalAlpha = 0.88;
        ctx.shadowColor = 'rgba(255, 232, 180, 0.5)';
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 1;
        ctx.drawImage(engraved, dx, dy, drawW, drawH);
      } else {
        ctx.globalAlpha = 0.96;
        ctx.drawImage(img, dx, dy, drawW, drawH);
      }
      ctx.restore();
    };
    img.src = effectiveLogoSrc;
  }, [selectedSurface, previewFinish, spotlightOn, logoScale, logoOffsetX, logoOffsetY, effectiveLogoSrc]);

  function handlePointerDown(e) {
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: logoOffsetX,
      origY: logoOffsetY,
    };
    setDragging(true);
  }

  function handlePointerMove(e) {
    if (!dragStateRef.current) return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    setLogoOffsetX(Math.max(-45, Math.min(45, Math.round(dragStateRef.current.origX + dx))));
    setLogoOffsetY(Math.max(-32, Math.min(32, Math.round(dragStateRef.current.origY + dy))));
  }

  function handlePointerUp() {
    dragStateRef.current = null;
    setDragging(false);
  }

  function handleExportPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `kottravai-${selectedSurface}-${previewFinish}-mockup.png`;
      a.click();
    } catch {
      setUploadError('Cross-origin image prevented PNG export; upload a local file or use Sample Logo.');
    }
  }

  async function uploadFileBlob(blob, filename) {
    setUploading(true);
    setUploadError('');
    setUploadMsg('');
    try {
      const formData = new FormData();
      formData.append('logo', blob, filename);
      const res = await fetch(apiUrl('/api/uploads/logo'), {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Logo upload failed');
      }
      setUploadMsg(`Logo saved (${data.storage === 's3' ? 'AWS S3' : 'Local /uploads'})`);
      if (onLogoUploaded) {
        onLogoUploaded(data.logo_url, data.logo_key || data.key || '');
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objectUrl);
    await uploadFileBlob(file, file.name);
  }

  async function handleUseSampleLogo() {
    const dataUrl = generateSampleTechCorpDataUrl();
    setLocalPreviewUrl(dataUrl);
    const blob = await (await fetch(dataUrl)).blob();
    await uploadFileBlob(blob, 'techcorp-sample-logo.png');
  }

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-heirloom">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-bark-900">
            <ImageIcon className="h-4 w-4 text-terracotta-600" />
            Studio Logo Mockup Stage
          </h3>
          <p className="text-[11px] text-bark-700">
            Drag directly on the surface or use sliders before PO release.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSpotlightOn((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
              spotlightOn
                ? 'bg-bark-900 text-gold-100'
                : 'border border-stone-200 bg-cream-50 text-bark-700'
            }`}
          >
            <Sun className="h-3 w-3 text-gold-400" />
            Spotlight
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-cream-50 px-2 py-1 text-[10px] font-bold text-bark-800 hover:bg-cream-200"
          >
            <Download className="h-3 w-3 text-forest-700" />
            Export PNG
          </button>
        </div>
      </div>

      {/* Surface Transform Buttons */}
      <div className="mt-3 flex flex-wrap gap-1.5 rounded-xl bg-cream-100 p-1">
        {SURFACES.map((s) => {
          const active = selectedSurface === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSurface(s.id)}
              className={`relative flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                active ? 'text-cream-50' : 'text-bark-800 hover:bg-cream-200/70'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeMockupSurface"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-forest-700 shadow-sm"
                />
              )}
              <span className="relative z-10">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Branding Finish Toggle */}
      <div className="mt-2 flex gap-1.5">
        {FINISHES.map((f) => {
          const active = previewFinish === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setPreviewFinish(f.id)}
              className={`flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? 'border-terracotta-500 bg-terracotta-50 text-terracotta-700'
                  : 'border-stone-200 bg-white text-bark-700 hover:bg-cream-50'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Drag Canvas */}
      <div
        className={`relative mt-3 overflow-hidden rounded-xl border border-stone-200 bg-cream-50 shadow-inner ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={440}
          height={260}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="h-auto w-full touch-none"
        />
        <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-white/80 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-bark-700 backdrop-blur">
          <Move className="h-2.5 w-2.5 text-terracotta-600" />
          Drag to align ({logoOffsetX}, {logoOffsetY})
        </span>
      </div>

      {/* Scale & Position Sliders */}
      <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-cream-50 px-3 py-2.5 text-[11px]">
        <label className="block">
          <span className="flex items-center justify-between font-semibold text-bark-800">
            <span className="inline-flex items-center gap-1">
              <Sliders className="h-3 w-3 text-forest-700" /> Scale
            </span>
            <span className="font-mono text-bark-700">{Math.round(logoScale * 100)}%</span>
          </span>
          <input
            type="range"
            min={0.6}
            max={1.3}
            step={0.05}
            value={logoScale}
            onChange={(e) => setLogoScale(Number(e.target.value))}
            className="mt-1 w-full accent-forest-700"
          />
        </label>

        <label className="block">
          <span className="flex items-center justify-between font-semibold text-bark-800">
            <span>Vertical Offset</span>
            <span className="font-mono text-bark-700">{logoOffsetY}px</span>
          </span>
          <input
            type="range"
            min={-32}
            max={32}
            step={2}
            value={logoOffsetY}
            onChange={(e) => setLogoOffsetY(Number(e.target.value))}
            className="mt-1 w-full accent-terracotta-600"
          />
        </label>
      </div>

      {/* Upload & Sample Logo Controls */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-forest-700 px-3 py-2 text-xs font-semibold text-cream-50 shadow-sm transition hover:bg-forest-800">
          <Upload className="h-3.5 w-3.5" />
          {uploading ? 'Uploading...' : 'Upload Logo (PNG/JPG/SVG)'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/svg+xml"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={handleUseSampleLogo}
          disabled={uploading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-terracotta-500/35 bg-terracotta-50 px-3 py-2 text-xs font-semibold text-terracotta-700 transition hover:bg-terracotta-100"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Use Sample TechCorp Logo
        </button>
      </div>

      {uploadMsg && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-forest-700">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {uploadMsg}
        </p>
      )}
      {uploadError && <p className="mt-2 text-xs font-medium text-terracotta-600">{uploadError}</p>}
    </div>
  );
}
