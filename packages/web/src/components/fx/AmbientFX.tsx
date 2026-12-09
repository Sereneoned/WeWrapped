import React, { useEffect, useRef } from "react";
import type { SlideDef } from "../slides/PersonalSlides";

interface AmbientFXProps {
  accent: SlideDef["accent"];
  celebrateBurstKey: number;
}

interface DustParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  life: number;
  maxLife: number;
}

const ACCENT_PALETTES: Record<SlideDef["accent"], string[]> = {
  emerald: ["#10d98b", "#38bdf8", "#f5c451", "#ffffff"],
  coral: ["#ff5d47", "#f5c451", "#ff9a76", "#ffffff"],
  amber: ["#f5c451", "#ff8a3d", "#10d98b", "#ffffff"],
  sky: ["#38bdf8", "#10d98b", "#a78bfa", "#ffffff"],
};

const ORB_COLORS: Record<SlideDef["accent"], [string, string]> = {
  emerald: ["rgba(16, 217, 139, 0.24)", "rgba(56, 189, 248, 0.16)"],
  coral: ["rgba(255, 93, 71, 0.25)", "rgba(245, 196, 81, 0.18)"],
  amber: ["rgba(245, 196, 81, 0.24)", "rgba(16, 217, 139, 0.16)"],
  sky: ["rgba(56, 189, 248, 0.24)", "rgba(16, 217, 139, 0.18)"],
};

export const AmbientFX: React.FC<AmbientFXProps> = ({ accent, celebrateBurstKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<ConfettiPiece[]>([]);
  const accentRef = useRef<SlideDef["accent"]>(accent);
  accentRef.current = accent;

  // Trigger a graceful confetti sparkle burst whenever celebrateBurstKey changes (> 0)
  useEffect(() => {
    if (celebrateBurstKey <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || 400;
    const h = canvas.clientHeight || 700;
    const palette = ACCENT_PALETTES[accentRef.current];

    const burst: ConfettiPiece[] = [];
    const originX = w * 0.5;
    const originY = h * 0.24;
    for (let i = 0; i < 42; i++) {
      const angle = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.35;
      const speed = 2.0 + Math.random() * 4.4;
      burst.push({
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.6,
        size: 3.5 + Math.random() * 4.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: palette[i % palette.length],
        life: 0,
        maxLife: 68 + Math.random() * 38,
      });
    }
    confettiRef.current = [...confettiRef.current.slice(-24), ...burst];
  }, [celebrateBurstKey]);

  // Ambient stardust + confetti 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = canvas.clientWidth || 400;
    let height = canvas.clientHeight || 720;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || 400;
      height = canvas.clientHeight || 720;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const dust: DustParticle[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 1.8,
      vy: -(0.16 + Math.random() * 0.36),
      vx: (Math.random() - 0.5) * 0.22,
      alpha: 0.14 + Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
    }));

    const frame = () => {
      ctx.clearRect(0, 0, width, height);
      const primary = ACCENT_PALETTES[accentRef.current][0];

      // 1. Floating stardust
      for (const p of dust) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += 0.025;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = p.alpha * (0.6 + 0.4 * Math.sin(p.phase));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = primary;
        ctx.globalAlpha = twinkle;
        ctx.fill();
      }

      // 2. Confetti sparkle burst
      const nextConfetti: ConfettiPiece[] = [];
      for (const c of confettiRef.current) {
        c.life += 1;
        if (c.life >= c.maxLife) continue;
        c.x += c.vx;
        c.y += c.vy;
        c.vx *= 0.985;
        c.vy = c.vy * 0.985 + 0.095; // gentle gravity
        c.rot += c.vrot;

        const fade = 1 - c.life / c.maxLife;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = Math.min(1, fade * 1.4);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size * 0.32, c.size, c.size * 0.64);
        ctx.restore();
        nextConfetti.push(c);
      }
      confettiRef.current = nextConfetti;
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const [orb1, orb2] = ORB_COLORS[accent];

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[28px]">
      {/* Breathing floating aurora orbs */}
      <div
        className="aurora-orb-1 absolute -top-20 -left-20 h-64 w-64 rounded-full blur-3xl transition-colors duration-700"
        style={{ background: orb1 }}
      />
      <div
        className="aurora-orb-2 absolute -right-24 -bottom-20 h-72 w-72 rounded-full blur-3xl transition-colors duration-700"
        style={{ background: orb2 }}
      />
      {/* Stardust + celebration confetti canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
