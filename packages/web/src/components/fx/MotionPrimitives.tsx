import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  formatter?: (val: number) => string;
  className?: string;
  suffix?: string;
}

/** Smooth easeOutExpo number counter that races up on slide mount. */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  durationMs = 950,
  decimals = 0,
  formatter,
  className = "",
  suffix = "",
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") {
      setDisplay(value);
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || durationMs <= 0) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const cur = value * eased;
      setDisplay(decimals > 0 ? Number(cur.toFixed(decimals)) : Math.round(cur));
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, decimals]);

  const text = formatter
    ? formatter(display)
    : decimals > 0
      ? display.toFixed(decimals)
      : display.toLocaleString("zh-CN");

  return (
    <span className={`tabular-nums ${className}`}>
      {text}
      {suffix}
    </span>
  );
};

interface RevealProps {
  delay?: number;
  y?: number;
  scale?: number;
  className?: string;
  children: React.ReactNode;
}

export const Reveal: React.FC<RevealProps> = ({
  delay = 0,
  y = 14,
  scale = 0.985,
  className = "",
  children,
}) => (
  <motion.div
    initial={{ opacity: 0, y, scale }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{
      duration: 0.48,
      delay,
      ease: [0.22, 1, 0.36, 1],
    }}
    className={className}
  >
    {children}
  </motion.div>
);

interface AnimatedBarProps {
  pct: number;
  delay?: number;
  className?: string;
  gradient?: string;
}

export const AnimatedBar: React.FC<AnimatedBarProps> = ({
  pct,
  delay = 0.18,
  className = "h-1.5",
  gradient = "linear-gradient(90deg, var(--accent-emerald), var(--accent-sky))",
}) => (
  <div className={`w-full overflow-hidden rounded-full bg-[var(--border-subtle)] ${className}`}>
    <motion.div
      initial={{ width: "0%" }}
      animate={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
      transition={{ duration: 0.72, delay, ease: [0.16, 1, 0.3, 1] }}
      className="h-full rounded-full"
      style={{ background: gradient }}
    />
  </div>
);

interface AnimatedVerticalBarProps {
  pct: number;
  index: number;
  background: string;
  opacity?: number;
  className?: string;
}

export const AnimatedVerticalBar: React.FC<AnimatedVerticalBarProps> = ({
  pct,
  index,
  background,
  opacity = 1,
  className = "rounded-t-sm",
}) => (
  <motion.div
    initial={{ height: "0%", opacity: 0.25 }}
    animate={{ height: `${Math.max(4, Math.min(100, pct))}%`, opacity }}
    transition={{
      duration: 0.56,
      delay: 0.14 + index * 0.022,
      ease: [0.16, 1, 0.3, 1],
    }}
    className={`w-full ${className}`}
    style={{ background }}
  />
);

export const SoundEqualizerIcon: React.FC<{ active: boolean }> = ({ active }) => (
  <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className={`w-[2.5px] rounded-full bg-current transition-all ${
          active ? `eq-bar eq-bar-${i}` : "h-[4px] opacity-60"
        }`}
      />
    ))}
  </span>
);
