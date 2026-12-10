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

export function StepSlideTransition({ stepKey, children, className = '' }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={stepKey}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
