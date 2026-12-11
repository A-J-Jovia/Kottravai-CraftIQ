import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'framer-motion';

const SPRING_SNAPPY = { type: 'spring', stiffness: 380, damping: 30 };

/**
 * Smoothly interpolates numeric values for prices, totals, tax savings, and ESG counters.
 */
export function AnimatedNumber({
  value = 0,
  format = (n) => Math.round(n).toLocaleString('en-IN'),
  duration = 0.55,
  className = '',
}) {
  const numericTarget = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [displayValue, setDisplayValue] = useState(numericTarget);
  const prevRef = useRef(numericTarget);

  useEffect(() => {
    const from = prevRef.current;
    const to = numericTarget;
    if (from === to) {
      setDisplayValue(to);
      return undefined;
    }

    const controls = animate(from, to, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(latest),
      onComplete: () => {
        prevRef.current = to;
      },
    });

    return () => {
      controls.stop();
      prevRef.current = to;
    };
  }, [numericTarget, duration]);

  return <span className={`tabular-nums ${className}`}>{format(displayValue)}</span>;
}

/**
 * Overflow-masked editorial text reveal (slides cleanly up from y: 100% -> 0%).
 */
export function MaskedTextReveal({ children, delay = 0, className = '' }) {
  return (
    <div className={`overflow-hidden ${className}`}>
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
}

const gridVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
};

export function StaggerGrid({ children, className = '', ...props }) {
  return (
    <motion.div
      variants={gridVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerCard({ children, className = '', disableHoverLift = false, ...props }) {
  return (
    <motion.div
      variants={cardVariants}
      whileHover={
        disableHoverLift
          ? undefined
          : {
              y: -4,
              transition: SPRING_SNAPPY,
            }
      }
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/**
 * Signature 3D Tilt + Cursor-Tracked Radial Spotlight + Specular Glint Card.
 */
export function SpotlightCard({ children, className = '', intensity = 5, glint = true, ...props }) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  function handleMouseMove(e) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mouse-x', `${x}px`);
    el.style.setProperty('--mouse-y', `${y}px`);
    const px = x / rect.width;
    const py = y / rect.height;
    setTilt({
      rx: (0.5 - py) * intensity,
      ry: (px - 0.5) * intensity,
      active: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, active: false });
  }

  return (
    <motion.div
      ref={cardRef}
      variants={cardVariants}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{
        rotateX: tilt.rx,
        rotateY: tilt.ry,
        y: tilt.active ? -4 : 0,
      }}
      transition={SPRING_SNAPPY}
      style={{ transformPerspective: 1000, transformStyle: 'preserve-3d' }}
      className={`spotlight-card ${glint ? 'glint-sweep' : ''} ${className}`}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export const TiltCard = SpotlightCard;

/**
 * Tactile CTA button with subtle cursor magnetic pull, glint sweep & click ripple wave.
 */
export function MagneticButton({ children, className = '', disabled = false, onClick, ...props }) {
  const btnRef = useRef(null);
  const [pull, setPull] = useState({ x: 0, y: 0 });
  const [ripple, setRipple] = useState(null);

  function handleMouseMove(e) {
    if (disabled || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
    setPull({ x: dx, y: dy });
  }

  function handleMouseLeave() {
    setPull({ x: 0, y: 0 });
  }

  function handleClick(e) {
    if (disabled) return;
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setRipple({
        id: Date.now(),
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
    if (onClick) onClick(e);
  }

  return (
    <motion.button
      ref={btnRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      animate={{ x: pull.x, y: pull.y }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={SPRING_SNAPPY}
      disabled={disabled}
      className={`glint-sweep relative overflow-hidden ${className}`}
      {...props}
    >
      <AnimatePresence>
        {ripple && (
          <motion.span
            key={ripple.id}
            initial={{ width: 0, height: 0, opacity: 0.5 }}
            animate={{ width: 220, height: 220, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            onAnimationComplete={() => setRipple(null)}
            style={{
              left: ripple.x,
              top: ripple.y,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute rounded-full bg-white/30"
          />
        )}
      </AnimatePresence>
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </motion.button>
  );
}

/**
 * SVG path-length animated checkmark for completed steps, LEDs, and approvals.
 */
export function AnimatedCheckmark({ className = 'h-4 w-4 text-emerald-400', strokeWidth = 2.6 }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <motion.path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

/**
 * Interactive 3D Stacked Preset Deck for quick B2B brief scenarios.
 */
export function StackedPresetDeck({ presets = [], selectedText, onSelect }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {presets.map((preset, idx) => {
        const selected = selectedText === preset.text;
        const hovered = hoveredIdx === idx;
        return (
          <div
            key={preset.title}
            className="relative pt-2.5"
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Layered stacked cards behind active deck */}
            <motion.div
              animate={{
                y: hovered ? -4 : 0,
                rotate: hovered ? -2 : -1,
                scale: hovered ? 0.99 : 0.96,
              }}
              transition={SPRING_SNAPPY}
              className={`pointer-events-none absolute inset-x-2.5 top-0 h-5 rounded-xl border ${
                selected
                  ? 'border-champagne-400/50 bg-champagne-500/20'
                  : 'border-white/10 bg-white/[0.04]'
              }`}
            />
            <motion.div
              animate={{
                y: hovered ? -2 : 0,
                rotate: hovered ? 1.5 : 0.8,
                scale: hovered ? 0.995 : 0.98,
              }}
              transition={SPRING_SNAPPY}
              className={`pointer-events-none absolute inset-x-1.5 top-1 h-5 rounded-xl border ${
                selected
                  ? 'border-emerald-400/45 bg-emerald-500/15'
                  : 'border-white/10 bg-white/[0.06]'
              }`}
            />

            <motion.button
              type="button"
              whileHover={{ y: -5, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              onClick={() => onSelect(preset.text)}
              className={`spotlight-card glint-sweep relative w-full rounded-2xl border p-3.5 text-left transition ${
                selected
                  ? 'border-champagne-400/70 bg-emerald-950/75 shadow-goldGlow ring-1 ring-champagne-400/40'
                  : 'border-white/10 hover:border-emerald-400/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    selected
                      ? 'bg-champagne-400 text-obsidian-950'
                      : 'bg-white/10 text-champagne-300 ring-1 ring-white/10'
                  }`}
                >
                  {preset.badge}
                </span>
                {selected && <AnimatedCheckmark className="h-3.5 w-3.5 text-champagne-300" />}
              </div>
              <div className="mt-2 text-xs font-extrabold text-zinc-100">{preset.title}</div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-zinc-400">
                <span>{preset.units}</span>
                <span className="font-bold text-emerald-300">{preset.budget}</span>
              </div>
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Spatial Z-Axis scale backdrop wrapper when modals/palettes open.
 */
export function ZAxisModalWrapper({ isModalOpen = false, children }) {
  return (
    <motion.div
      animate={{
        scale: isModalOpen ? 0.97 : 1,
        filter: isModalOpen ? 'brightness(0.75)' : 'brightness(1)',
      }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen origin-top"
    >
      {children}
    </motion.div>
  );
}

export function ShimmerSkeleton({ className = 'h-4 w-full rounded-lg' }) {
  return <div className={`animate-shimmer ${className}`} aria-hidden="true" />;
}

const SLOT_COLORS = [
  'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40',
  'bg-champagne-500/25 text-champagne-200 ring-1 ring-champagne-400/40',
  'bg-teal-500/25 text-teal-200 ring-1 ring-teal-400/40',
  'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40',
];

/**
 * Animated 8-slot glowing obsidian Hamper Tray capacity meter.
 */
export function TraySlotMeter({ items = [], maxSlots = 8, maxItems = 4 }) {
  const slots = [];
  items.forEach((item, idx) => {
    const units = Math.max(1, Number(item.size_units) || 1);
    const color = SLOT_COLORS[idx % SLOT_COLORS.length];
    for (let u = 0; u < units; u += 1) {
      if (slots.length < maxSlots) {
        slots.push({
          key: `${item._id || item.name}-${u}`,
          label: u === 0 ? item.name.split(' ').slice(0, 2).join(' ') : '+',
          fullName: `${item.name} (${units} size unit${units > 1 ? 's' : ''})`,
          color,
        });
      }
    }
  });

  const emptyCount = Math.max(0, maxSlots - slots.length);
  const totalUsed = items.reduce((s, i) => s + (Number(i.size_units) || 1), 0);

  return (
    <div className="rounded-2xl border border-white/10 bg-obsidian-900/90 p-3.5">
      <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold text-zinc-200">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
          8-Slot Artisan Hamper Tray
        </span>
        <span className="font-mono text-champagne-300">
          {items.length}/{maxItems} items · {totalUsed}/{maxSlots} size units
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {slots.map((slot) => (
          <motion.div
            key={slot.key}
            layout
            initial={{ scale: 0.75, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_SNAPPY}
            title={slot.fullName}
            className={`flex h-9 items-center justify-center rounded-lg px-1 text-center text-[9px] font-bold shadow-sm ${slot.color}`}
          >
            <span className="truncate">{slot.label}</span>
          </motion.div>
        ))}
        {Array.from({ length: emptyCount }).map((_, idx) => (
          <div
            key={`empty-${idx}`}
            className="flex h-9 items-center justify-center rounded-lg border border-dashed border-white/15 bg-white/[0.02] font-mono text-[9px] text-zinc-500"
          >
            free
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Animated segmented working-day timeline bar (Prod | Proof | Brand | QC | Transit).
 */
export function TimelineSegmentBar({ delivery = {}, deadlineDays = null }) {
  const prod = Math.max(delivery.production_days || 0, delivery.proof_days || 0);
  const brand = delivery.branding_days || 0;
  const qc = delivery.qc_packing_days || 0;
  const transit = delivery.transit_days || 0;
  const total = Math.max(1, prod + brand + qc + transit);
  const overDeadline = deadlineDays != null && total > Number(deadlineDays);

  const segments = [
    { label: 'Prod/Proof', days: prod, color: overDeadline ? 'bg-amber-500' : 'bg-emerald-500' },
    { label: 'Brand', days: brand, color: 'bg-champagne-400' },
    { label: 'QC', days: qc, color: 'bg-teal-400' },
    { label: 'Transit', days: transit, color: 'bg-emerald-300' },
  ].filter((s) => s.days > 0);

  return (
    <div className="space-y-1.5">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
        {segments.map((seg) => (
          <motion.div
            key={seg.label}
            initial={{ width: 0 }}
            animate={{ width: `${(seg.days / total) * 100}%` }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            title={`${seg.label}: ${seg.days} working days`}
            className={`h-full border-r border-obsidian-950/60 last:border-r-0 ${seg.color}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2 font-mono text-[9.5px] text-zinc-400">
        {segments.map((seg) => (
          <span key={seg.label} className="inline-flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${seg.color}`} />
            {seg.label} {seg.days}d
          </span>
        ))}
      </div>
    </div>
  );
}

export function StepSlideTransition({ stepKey, children, className = '' }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={stepKey}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
