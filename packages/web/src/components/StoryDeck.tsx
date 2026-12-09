import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AmbientFX } from "./fx/AmbientFX";
import type { SlideDef } from "./slides/PersonalSlides";
import { soundEngine } from "../utils/soundEngine";

interface StoryDeckProps {
  slides: SlideDef[];
  index: number;
  onChangeIndex: (next: number) => void;
  posterRef: React.RefObject<HTMLDivElement | null>;
}

const ACCENT_GLOWS: Record<SlideDef["accent"], string> = {
  emerald:
    "radial-gradient(circle at 12% 10%, var(--glow-1), transparent 52%), radial-gradient(circle at 88% 88%, var(--glow-3), transparent 48%)",
  coral:
    "radial-gradient(circle at 85% 12%, var(--glow-2), transparent 52%), radial-gradient(circle at 15% 88%, var(--glow-3), transparent 48%)",
  amber:
    "radial-gradient(circle at 20% 12%, var(--glow-3), transparent 54%), radial-gradient(circle at 85% 86%, var(--glow-1), transparent 46%)",
  sky:
    "radial-gradient(circle at 82% 14%, rgba(56, 189, 248, 0.2), transparent 52%), radial-gradient(circle at 15% 88%, var(--glow-1), transparent 48%)",
};

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 46 : -46,
    scale: 0.96,
    rotateY: dir >= 0 ? 5 : -5,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    rotateY: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -42 : 42,
    scale: 0.96,
    rotateY: dir >= 0 ? -4 : 4,
  }),
};

export const StoryDeck: React.FC<StoryDeckProps> = ({
  slides,
  index,
  onChangeIndex,
  posterRef,
}) => {
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const prevIdxRef = useRef<number>(index);
  const [direction, setDirection] = useState<number>(1);
  const [celebrateKey, setCelebrateKey] = useState<number>(0);

  const safeIndex = Math.max(0, Math.min(index, slides.length - 1));
  const current = slides[safeIndex];

  const goTo = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
    if (clamped === safeIndex) return;
    const dir = clamped > safeIndex ? 1 : -1;
    setDirection(dir);
    onChangeIndex(clamped);
  };

  const prev = () => goTo(safeIndex - 1);
  const next = () => goTo(safeIndex + 1);

  // Play directional chime or celebration fanfare + confetti on slide change
  useEffect(() => {
    const prevIdx = prevIdxRef.current;
    const dir = safeIndex >= prevIdx ? 1 : -1;
    prevIdxRef.current = safeIndex;

    if (current?.celebrate) {
      setCelebrateKey((k) => k + 1);
      if (prevIdx !== safeIndex) {
        soundEngine.playCelebration();
      }
    } else if (prevIdx !== safeIndex) {
      soundEngine.playSlideTurn(safeIndex, dir);
    }
  }, [safeIndex, current?.id, current?.celebrate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        goTo(safeIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(safeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [safeIndex, slides.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current == null || touchStartY.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) next();
      else prev();
    }
  };

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, select, input")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.28) prev();
    else if (relX > 0.72) next();
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-2 py-2 sm:px-6 sm:py-5">
      <div className="flex w-full max-w-[960px] items-center justify-center gap-5">
        {/* Desktop Prev Button */}
        <button
          type="button"
          onClick={prev}
          disabled={safeIndex === 0}
          aria-label="上一页"
          className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:scale-105 hover:border-[var(--border-strong)] active:scale-95 disabled:opacity-25 lg:flex"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {/* Mobile-First 9:16 Story Stage */}
        <div
          ref={posterRef}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={handleCardClick}
          style={{
            backgroundImage: ACCENT_GLOWS[current.accent],
            boxShadow: "var(--slide-shadow)",
            perspective: "1100px",
          }}
          className="story-grain relative flex h-[calc(100dvh-118px)] max-h-[760px] min-h-[580px] w-full max-w-[430px] flex-col overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 select-none sm:h-[740px] sm:p-6"
        >
          {/* Floating Aurora + Stardust + Confetti Burst Layer */}
          <AmbientFX accent={current.accent} celebrateBurstKey={celebrateKey} />

          {/* Top Story Progress Bars */}
          <div className="relative z-10 mb-3 flex gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.label}
                onClick={(e) => {
                  e.stopPropagation();
                  goTo(idx);
                }}
                className="h-1 flex-1 overflow-hidden rounded-full bg-[var(--border-subtle)] transition"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: idx <= safeIndex ? "100%" : "0%",
                    background:
                      idx === safeIndex ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                />
              </button>
            ))}
          </div>

          {/* Slide Body with Directional 3D Spring Transition */}
          <div className="relative z-10 flex-1 overflow-hidden">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={current.id}
                custom={direction}
                variants={SLIDE_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  duration: 0.34,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full"
              >
                {current.render()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Desktop Next Button */}
        <button
          type="button"
          onClick={next}
          disabled={safeIndex === slides.length - 1}
          aria-label="下一页"
          className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:scale-105 hover:border-[var(--border-strong)] active:scale-95 disabled:opacity-25 lg:flex"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Chapter Pills */}
      <div className="mt-3 flex max-w-full items-center gap-1.5 overflow-x-auto px-2 pb-1">
        {slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => goTo(idx)}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition active:scale-95 ${
              idx === safeIndex
                ? "bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-sm"
                : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {idx + 1}. {s.label}
          </button>
        ))}
      </div>
    </div>
  );
};
