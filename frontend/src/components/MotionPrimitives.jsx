import React from 'react';
import { Check, Layers, Clock } from 'lucide-react';

export function AnimatedNumber({ value = 0, format, className = '' }) {
  const num = Number(value) || 0;
  const formatted = format ? format(num) : Math.round(num).toLocaleString('en-IN');
  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
}

export function MaskedTextReveal({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}

export function SpotlightCard({ children, className = '', onClick, ...props }) {
  return (
    <div
      onClick={onClick}
      className={`transition-all duration-150 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export const TiltCard = SpotlightCard;

export function MagneticButton({
  children,
  className = '',
  disabled = false,
  onClick,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`transition-colors duration-150 active:scale-[0.99] disabled:cursor-not-allowed ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function AnimatedCheckmark({ className = 'h-4 w-4 text-emerald-700' }) {
  return <Check className={className} strokeWidth={2.5} />;
}

export function ShimmerSkeleton({ className = 'h-4 w-full rounded-lg' }) {
  return <div className={`animate-pulse bg-stone-200 ${className}`} />;
}

export function TraySlotMeter({ items = [], maxSlots = 8, maxItems = 4 }) {
  const usedSlots = items.reduce((sum, item) => sum + Number(item.size_units || 1), 0);
  const slotArray = Array.from({ length: maxSlots }, (_, idx) => idx < usedSlots);
  const overloaded = usedSlots > maxSlots || items.length > maxItems;

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2.5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-2 font-semibold text-gray-900">
          <Layers className="h-4 w-4 text-emerald-800" />
          Hamper Box Space: {usedSlots} / {maxSlots} units
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
            overloaded
              ? 'bg-red-50 text-red-700 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          {items.length}/{maxItems} Items {overloaded ? '· Exceeds Box Limit' : '· Fits Box'}
        </span>
      </div>

      <div className="grid grid-cols-8 gap-1.5">
        {slotArray.map((filled, idx) => (
          <div
            key={idx}
            className={`h-2.5 rounded-full transition-colors duration-150 ${
              filled
                ? overloaded
                  ? 'bg-red-500'
                  : 'bg-emerald-700'
                : 'bg-stone-200'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function TimelineSegmentBar({ delivery = {}, deadlineDays = null }) {
  const prod = Number(delivery.production_days || 0);
  const proof = Number(delivery.proof_days || 0);
  const brand = Number(delivery.branding_days || 0);
  const qc = Number(delivery.qc_packing_days || 0);
  const transit = Number(delivery.transit_days || 0);
  const total = Math.max(1, Number(delivery.total_working_days || prod + brand + qc + transit));
  const missesDeadline = Boolean(deadlineDays && total > deadlineDays);

  const segments = [
    { key: 'Prod', val: Math.max(prod, proof), color: 'bg-emerald-700' },
    { key: 'Brand', val: brand, color: 'bg-amber-600' },
    { key: 'QC', val: qc, color: 'bg-teal-600' },
    { key: 'Ship', val: transit, color: 'bg-sky-600' },
  ].filter((s) => s.val > 0);

  return (
    <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="inline-flex items-center gap-1.5 text-gray-800">
          <Clock className="h-3.5 w-3.5 text-emerald-800" />
          Lead Time Breakdown
        </span>
        <span className={missesDeadline ? 'font-bold text-red-700' : 'font-bold text-emerald-800'}>
          {total} working days
          {deadlineDays ? ` (target: ${deadlineDays}d)` : ''}
        </span>
      </div>

      <div className="flex h-2 w-full overflow-hidden rounded-full bg-stone-200">
        {segments.map((seg) => (
          <div
            key={seg.key}
            style={{ width: `${Math.max(6, (seg.val / total) * 100)}%` }}
            className={`${seg.color} border-r border-white last:border-r-0`}
            title={`${seg.key}: ${seg.val} working days`}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-gray-600">
        {segments.map((seg) => (
          <span key={seg.key} className="inline-flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${seg.color}`} />
            {seg.key}: {seg.val}d
          </span>
        ))}
      </div>
    </div>
  );
}

export function StepSlideTransition({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}
