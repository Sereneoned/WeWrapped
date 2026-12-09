import React from "react";
import { motion } from "framer-motion";
import { Download, Flame, Heart, Moon, Sparkles, Zap } from "lucide-react";
import type { DuoReport } from "../../types/report";
import { maskName } from "../../utils/anonymize";
import { emojiGlyph, formatCompact, formatDateShort, formatNum, formatSeconds } from "../../utils/format";
import { AnimatedNumber, AnimatedVerticalBar, Reveal } from "../fx/MotionPrimitives";
import type { SlideDef } from "./PersonalSlides";

export function buildDuoSlides(
  report: DuoReport,
  privacy: boolean,
  onExportPoster?: () => void
): SlideDef[] {
  const m = (s: string) => maskName(s, privacy);
  const ov = report.overview;
  const dyn = report.dynamics;
  const maxMonth = Math.max(...report.monthlyTrend.map((x) => x.total), 1);
  const maxHour = Math.max(...report.hourly.map((x) => x.total), 1);
  const mineShare = Math.round((ov.myMessages / Math.max(ov.totalMessages, 1)) * 100);
  const partnerShare = 100 - mineShare;
  const initTotal = Math.max(dyn.initiatorMine + dyn.initiatorPartner, 1);
  const initMinePct = Math.round((dyn.initiatorMine / initTotal) * 100);

  return [
    {
      id: "duo-cover",
      label: "双人开篇",
      accent: "coral",
      render: () => (
        <div className="flex h-full flex-col justify-between py-3">
          <Reveal delay={0.04} className="flex items-center justify-between">
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[var(--accent-coral)]">
              <Heart className="h-3.5 w-3.5" />
              DUO WRAPPED {report.meta.year}
            </span>
            <span className="text-xs tabular-nums text-[var(--text-muted)]">
              {report.meta.dateRange.start} → {report.meta.dateRange.end}
            </span>
          </Reveal>

          <div className="my-auto space-y-5">
            <Reveal delay={0.1}>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--text-muted)]">
                TWO-PERSON CHRONICLE
              </p>
            </Reveal>
            <Reveal delay={0.18} y={18}>
              <h1 className="font-editorial text-4xl font-bold leading-tight">
                <span>{m(report.meta.selfName)}</span>
                <span className="mx-2 text-[var(--accent-coral)]">&amp;</span>
                <span className="block text-[var(--accent-coral)]">{m(report.meta.partnerName)}</span>
              </h1>
            </Reveal>
            <Reveal delay={0.28}>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                在 {report.meta.year} 年里，你们一共在微信里相遇了{" "}
                <strong className="text-[var(--text-primary)]">
                  <AnimatedNumber value={ov.activeDays} durationMs={850} />
                </strong>{" "}
                天，留下了{" "}
                <strong className="text-[var(--accent-coral)]">
                  <AnimatedNumber value={ov.totalMessages} durationMs={1100} />
                </strong>{" "}
                次来回回应。
              </p>
            </Reveal>

            <Reveal delay={0.38} className="grid grid-cols-3 gap-2.5">
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">日均消息</div>
                <div className="mt-1 text-xl font-bold">
                  <AnimatedNumber value={ov.avgDaily} decimals={1} durationMs={900} />
                </div>
              </div>
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">连续不断联</div>
                <div className="mt-1 text-xl font-bold text-[var(--accent-amber)]">
                  <AnimatedNumber value={ov.longestStreak.days} durationMs={950} suffix="天" />
                </div>
              </div>
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">单日峰值</div>
                <div className="mt-1 text-xl font-bold">
                  <AnimatedNumber value={ov.peakDay.total} durationMs={950} />
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.48} className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
            <span>纯统计数据 · 可直接发给 TA 手机看</span>
            <span className="text-[var(--text-primary)]">继续 →</span>
          </Reveal>
        </div>
      ),
    },

    {
      id: "duo-months",
      label: "升温曲线",
      accent: "amber",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-amber)]">
              <Flame className="h-3.5 w-3.5" />
              01 · HEATWAVE
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">这一年，你们的升温轨迹</h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="flex h-40 items-end gap-1.5">
                {report.monthlyTrend.map((mt, idx) => {
                  const pct = mt.total > 0 ? Math.max(8, Math.round((mt.total / maxMonth) * 100)) : 2;
                  return (
                    <div key={mt.month} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-[9px] tabular-nums text-[var(--text-muted)]">
                        {mt.total > 0 ? formatCompact(mt.total) : ""}
                      </span>
                      <div className="flex h-28 w-full items-end">
                        <AnimatedVerticalBar
                          pct={pct}
                          index={idx}
                          className="rounded-t-md"
                          background={
                            mt.total > 0
                              ? "linear-gradient(180deg, var(--accent-coral), var(--accent-amber))"
                              : "var(--border-subtle)"
                          }
                        />
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)]">{mt.label.replace("月", "")}</span>
                    </div>
                  );
                })}
              </div>
            </Reveal>

            <Reveal delay={0.36} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
              最热烈的一天是{" "}
              <strong className="tabular-nums text-[var(--accent-coral)]">{formatDateShort(ov.peakDay.date)}</strong>
              ，一天就互相发了 <strong className="tabular-nums text-[var(--text-primary)]">{ov.peakDay.total}</strong> 条消息
              （你 {ov.peakDay.mine} 条，TA {ov.peakDay.partner} 条）。
            </Reveal>
          </div>

          <Reveal delay={0.46} className="text-[11px] text-[var(--text-muted)]">
            最长连续对话：{ov.longestStreak.start} → {ov.longestStreak.end}（共 {ov.longestStreak.days} 天）。
          </Reveal>
        </div>
      ),
    },

    {
      id: "duo-dynamics",
      label: "默契天平",
      accent: "emerald",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-emerald)]">
              <Zap className="h-3.5 w-3.5" />
              02 · CHEMISTRY
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">谁更话痨？谁更秒回？</h2>
          </Reveal>

          <div className="my-auto space-y-3.5">
            <Reveal delay={0.14} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="mb-2 flex justify-between text-xs font-semibold">
                <span className="text-[var(--accent-emerald)]">你 {mineShare}% ({formatNum(ov.myMessages)})</span>
                <span className="text-[var(--accent-coral)]">TA {partnerShare}% ({formatNum(ov.partnerMessages)})</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: `${mineShare}%` }}
                  transition={{ duration: 0.75, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  style={{ background: "var(--accent-emerald)" }}
                />
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: `${partnerShare}%` }}
                  transition={{ duration: 0.75, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  style={{ background: "var(--accent-coral)" }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-[var(--text-muted)]">
                <span>均长 {dyn.avgCharsPerTextMine} 字 · 共 {formatCompact(ov.myChars)} 字</span>
                <span>均长 {dyn.avgCharsPerTextPartner} 字 · 共 {formatCompact(ov.partnerChars)} 字</span>
              </div>
            </Reveal>

            <Reveal delay={0.26} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="mb-2 flex justify-between text-xs">
                <span className="text-[var(--text-muted)]">沉默 3 小时后谁先破冰</span>
                <span className="font-bold tabular-nums">
                  你 {dyn.initiatorMine} 次 vs TA {dyn.initiatorPartner} 次
                </span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: `${initMinePct}%` }}
                  transition={{ duration: 0.72, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
                  style={{ background: "var(--accent-sky)" }}
                />
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: `${100 - initMinePct}%` }}
                  transition={{ duration: 0.72, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  style={{ background: "var(--accent-amber)" }}
                />
              </div>
            </Reveal>

            <Reveal delay={0.38} className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <div className="text-[11px] text-[var(--text-muted)]">你的中位回复速度</div>
                <div className="mt-1 text-2xl font-black tabular-nums text-[var(--accent-emerald)]">
                  {formatSeconds(dyn.medianReplySecMine)}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <div className="text-[11px] text-[var(--text-muted)]">TA 的中位回复速度</div>
                <div className="mt-1 text-2xl font-black tabular-nums text-[var(--accent-coral)]">
                  {formatSeconds(dyn.medianReplySecPartner)}
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.48} className="text-[11px] text-[var(--text-muted)]">
            中位数能排除睡觉/上课时段，更真实反映清醒时的回复手速。
          </Reveal>
        </div>
      ),
    },

    {
      id: "duo-night",
      label: "深夜共振",
      accent: "sky",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-sky)]">
              <Moon className="h-3.5 w-3.5" />
              03 · SHARED CLOCK
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">你们最同频的 24 小时</h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="mb-3 flex items-baseline justify-between">
                <span className="text-xs text-[var(--text-muted)]">聊天最高频时段</span>
                <span className="text-3xl font-black tabular-nums text-[var(--accent-coral)]">
                  {dyn.peakHourLabel}
                </span>
              </div>
              <div className="flex h-24 items-end gap-[3px]">
                {report.hourly.map((h) => {
                  const pct = Math.max(4, Math.round((h.total / maxHour) * 100));
                  return (
                    <div key={h.hour} className="flex h-full flex-1 items-end">
                      <AnimatedVerticalBar
                        pct={pct}
                        index={h.hour}
                        background={h.hour < 5 ? "var(--accent-amber)" : "var(--accent-coral)"}
                        opacity={h.hour === dyn.peakHour ? 1 : 0.72}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] tabular-nums text-[var(--text-muted)]">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:00</span>
              </div>
            </Reveal>

            <Reveal delay={0.32} className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">00:00–05:00 深夜互相陪伴</span>
                <strong className="text-[var(--accent-amber)]">
                  <AnimatedNumber value={dyn.lateNightMine + dyn.lateNightPartner} durationMs={900} suffix=" 条" />
                </strong>
              </div>
              {dyn.latestNightMoment && (
                <div className="text-[var(--text-secondary)]">
                  最晚一次对话定格在{" "}
                  <strong className="tabular-nums text-[var(--text-primary)]">
                    {formatDateShort(dyn.latestNightMoment.date)} 凌晨 {dyn.latestNightMoment.time}
                  </strong>
                  （{dyn.latestNightMoment.sender === "me" ? "你" : m(report.meta.partnerName)}发出的消息）。
                </div>
              )}
            </Reveal>

            <div className="flex flex-wrap gap-1.5">
              {report.expression.topKeywords.slice(0, 12).map((kw, i) => (
                <motion.span
                  key={kw.word}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 320, damping: 22, delay: 0.36 + i * 0.035 }}
                  className={`rounded-full border px-3 py-1 text-xs ${
                    i < 3
                      ? "border-[var(--accent-coral)]/50 bg-[var(--accent-coral)]/15 font-semibold text-[var(--accent-coral)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {kw.word} <span className="opacity-60 tabular-nums">{kw.count}</span>
                </motion.span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-[var(--text-muted)]">
            {report.expression.topEmojis.slice(0, 4).map((e) => (
              <span key={e.tag}>
                {emojiGlyph(e.tag)} {e.tag.replace(/^\[|\]$/g, "")}×{e.count}
              </span>
            ))}
          </div>
        </div>
      ),
    },

    {
      id: "duo-poster",
      label: "双人纪念卡",
      accent: "coral",
      celebrate: true,
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04} className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-xs font-bold tracking-[0.18em] text-[var(--accent-coral)]">
              <Sparkles className="h-3.5 w-3.5" />
              DUO CARD {report.meta.year}
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-muted)]">{ov.activeDays} 天同行</span>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} scale={0.95}>
              <h2 className="font-editorial text-3xl font-black">
                {m(report.meta.selfName)} × {m(report.meta.partnerName)}
              </h2>
            </Reveal>

            <div className="space-y-2">
              {report.highlights.map((hl, idx) => (
                <motion.div
                  key={hl.title}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.38, delay: 0.22 + idx * 0.08 }}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
                >
                  <div className="text-xs font-bold text-[var(--accent-coral)]">{hl.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">{hl.desc}</div>
                </motion.div>
              ))}
            </div>
          </div>

          <Reveal delay={0.5} className="space-y-2">
            {onExportPoster && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExportPoster();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-coral)] py-3 text-sm font-bold text-white transition hover:brightness-110 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                保存双人纪念海报（发给 TA）
              </button>
            )}
            <div className="text-center text-[10px] text-[var(--text-muted)]">
              点击顶部「导出/分享」可生成离线单文件 HTML 直接发给对方手机点开
            </div>
          </Reveal>
        </div>
      ),
    },
  ];
}
