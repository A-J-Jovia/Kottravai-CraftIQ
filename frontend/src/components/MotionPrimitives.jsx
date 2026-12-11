import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion } from 'framer-motion';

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
    transition: {
      type: 'spring',
      stiffness: 340,
      damping: 26,
    },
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
              transition: { type: 'spring', stiffness: 400, damping: 25 },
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
 * Lightweight 3D perspective card on hover for Strategic Options & Featured SKUs.
 */
export function TiltCard({ children, className = '', intensity = 5 }) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  function handleMouseMove(e) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * intensity,
      ry: (px - 0.5) * intensity,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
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
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      style={{ transformPerspective: 950, transformStyle: 'preserve-3d' }}
      className={`relative ${className}`}
    >
      {tilt.active && (
        <div
          className="pointer-events-none absolute inset-0 z-10 rounded-2xl transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.22), transparent 55%)`,
          }}
        />
      )}
      {children}
    </motion.div>
  );
}

/**
 * Tactile CTA button with subtle sheen sweep on hover.
 */
export function MagneticButton({ children, className = '', disabled = false, ...props }) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { scale: 1.015, y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      transition={{ type: 'spring', stiffness: 450, damping: 28 }}
      disabled={disabled}
      className={`group relative overflow-hidden ${className}`}
      {...props}
    >
      {!disabled && (
        <span className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-all duration-700 group-hover:left-[130%]" />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </motion.button>
  );
}

export function ShimmerSkeleton({ className = 'h-4 w-full rounded-lg' }) {
  return <div className={`animate-shimmer ${className}`} aria-hidden="true" />;
}

const SLOT_COLORS = [
  'bg-forest-700 text-cream-50',
  'bg-terracotta-600 text-white',
  'bg-amber-600 text-white',
  'bg-emerald-700 text-white',
];

/**
 * Animated 8-slot physical Hamper Tray capacity meter showing size_units occupied by each SKU.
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
          label: u === 0 ? item.name.split(' ').slice(0, 2).join(' ') : `+`,
          fullName: `${item.name} (${units} size unit${units > 1 ? 's' : ''})`,
          color,
        });
      }
    }
  });

  const emptyCount = Math.max(0, maxSlots - slots.length);
  const totalUsed = items.reduce((s, i) => s + (Number(i.size_units) || 1), 0);

  return (
    <div className="rounded-xl border border-stone-200 bg-cream-50/75 p-3">
      <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-bark-800">
        <span>8-Slot Artisan Hamper Tray</span>
        <span className="font-mono">
          {items.length}/{maxItems} items · {totalUsed}/{maxSlots} size units
        </span>
      </div>
      <div className="grid grid-cols-8 gap-1.5">
        {slots.map((slot) => (
          <motion.div
            key={slot.key}
            layout
            initial={{ scale: 0.75, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            title={slot.fullName}
            className={`flex h-9 items-center justify-center rounded-lg px-1 text-center text-[9px] font-bold shadow-sm ${slot.color}`}
          >
            <span className="truncate">{slot.label}</span>
          </motion.div>
        ))}
        {Array.from({ length: emptyCount }).map((_, idx) => (
          <div
            key={`empty-${idx}`}
            className="flex h-9 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-white/70 font-mono text-[9px] text-bark-700/50"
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
    { label: 'Prod/Proof', days: prod, color: overDeadline ? 'bg-terracotta-600' : 'bg-forest-700' },
    { label: 'Brand', days: brand, color: 'bg-amber-500' },
    { label: 'QC', days: qc, color: 'bg-teal-600' },
    { label: 'Transit', days: transit, color: 'bg-emerald-600' },
  ].filter((s) => s.days > 0);

  return (
    <div className="space-y-1">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-cream-200">
        {segments.map((seg) => (
          <motion.div
            key={seg.label}
            initial={{ width: 0 }}
            animate={{ width: `${(seg.days / total) * 100}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            title={`${seg.label}: ${seg.days} working days`}
            className={`h-full border-r border-white/40 last:border-r-0 ${seg.color}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2 font-mono text-[9.5px] text-bark-700">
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
