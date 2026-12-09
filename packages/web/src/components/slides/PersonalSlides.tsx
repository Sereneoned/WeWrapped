import React from "react";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  Calendar,
  Clock,
  Download,
  Flame,
  Heart,
  MessageCircle,
  Moon,
  Sparkles,
  Users,
  Volume2,
} from "lucide-react";
import type { PersonalReport } from "../../types/report";
import { maskName, maskSnippet } from "../../utils/anonymize";
import { emojiGlyph, formatCompact, formatDateShort, formatNum, formatSeconds, MSG_TYPE_NAMES } from "../../utils/format";
import { AnimatedBar, AnimatedNumber, AnimatedVerticalBar, Reveal } from "../fx/MotionPrimitives";

export interface SlideDef {
  id: string;
  label: string;
  accent: "emerald" | "coral" | "amber" | "sky";
  celebrate?: boolean;
  render: () => React.ReactNode;
}

export function buildPersonalSlides(
  report: PersonalReport,
  privacy: boolean,
  onSelectDuo?: (chatId: string) => void,
  onSelectGroup?: (chatId: string) => void,
  onExportPoster?: () => void,
  onStartExperience?: () => void,
  soundEnabled?: boolean
): SlideDef[] {
  const m = (s: string) => maskName(s, privacy);
  const ov = report.overview;
  const maxHour = Math.max(...report.circadian.hourly.map((h) => h.mine || 0), 1);
  const maxMonth = Math.max(...report.monthlyChronicle.map((x) => x.totalMessages), 1);
  const topFriendMax = Math.max(report.topFriends[0]?.total || 1, 1);
  const topGroupMax = Math.max(report.topGroups[0]?.mine || 1, 1);

  const msgTypeEntries = Object.entries(report.expression.messageTypesMine)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  const msgTypeSum = msgTypeEntries.reduce((acc, [, v]) => acc + v, 0) || 1;

  return [
    // 0: Cover
    {
      id: "cover",
      label: "年度开篇",
      accent: "emerald",
      render: () => (
        <div className="flex h-full flex-col justify-between py-3">
          <Reveal delay={0.04} className="flex items-center justify-between">
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide text-[var(--accent-emerald)]">
              <Sparkles className="h-3.5 w-3.5" />
              WEWRAPPED {report.meta.year}
            </span>
            <span className="text-xs tabular-nums text-[var(--text-muted)]">
              {report.meta.dateRange.start} → {report.meta.dateRange.end}
            </span>
          </Reveal>

          <div className="my-auto space-y-5">
            <Reveal delay={0.1}>
              <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[var(--text-muted)]">
                PERSONAL CHAT ALMANAC
              </p>
            </Reveal>
            <Reveal delay={0.18} y={20}>
              <h1 className="font-editorial text-[2.85rem] leading-[1.06] font-bold tracking-tight sm:text-5xl">
                {m(report.meta.selfName)}
                <span className="text-shimmer block">的 {report.meta.year}</span>
                <span className="block">微信年鉴</span>
              </h1>
            </Reveal>
            <Reveal delay={0.28}>
              <p className="max-w-[26ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                把一整年散落在对话框与朋友圈里的情绪、深夜和偏爱，折叠成一份只属于你的时光标本。
              </p>
            </Reveal>

            <Reveal delay={0.38} className="grid grid-cols-3 gap-2.5 pt-1">
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">活跃天数</div>
                <div className="mt-1 text-xl font-bold">
                  <AnimatedNumber value={ov.activeDays} durationMs={900} suffix=" 天" />
                </div>
              </div>
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">私聊好友</div>
                <div className="mt-1 text-xl font-bold">
                  <AnimatedNumber value={ov.chattedFriendsCount} durationMs={950} suffix=" 位" />
                </div>
              </div>
              <div className="glass-pill rounded-2xl p-3">
                <div className="text-[11px] text-[var(--text-muted)]">活跃群聊</div>
                <div className="mt-1 text-xl font-bold">
                  <AnimatedNumber value={ov.activeGroupsCount} durationMs={850} suffix=" 个" />
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.48} className="space-y-2.5">
            {onStartExperience && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartExperience();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-emerald)] py-3 text-sm font-bold text-[#04140d] shadow-lg transition hover:brightness-110 active:scale-[0.98]"
              >
                <Volume2 className="h-4 w-4" />
                {soundEnabled ? "进入 2026 年度记忆 →" : "开启配乐 · 翻开 2026 年鉴 →"}
              </button>
            )}
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>100% 本地只读生成 · 零原文上传</span>
              <span>支持左滑 / 方向键翻页</span>
            </div>
          </Reveal>
        </div>
      ),
    },

    // 1: Volume & Words
    {
      id: "volume",
      label: "年度体量",
      accent: "amber",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-amber)]">
              <BookOpen className="h-3.5 w-3.5" />
              01 · VOLUME &amp; WORDS
            </div>
            <h2 className="font-editorial mt-2 text-2xl font-bold leading-snug">
              这一年，你的指尖敲出了
            </h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <div className="text-xs text-[var(--text-muted)]">全年有效互动消息总量</div>
              <div className="mt-1 text-5xl font-black tracking-tight text-[var(--accent-amber)]">
                <AnimatedNumber value={ov.totalMessages} durationMs={1150} />
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span>
                  你发出 <strong className="text-[var(--text-primary)]"><AnimatedNumber value={ov.myMessages} durationMs={1000} /></strong> 条
                </span>
                <span className="opacity-35">|</span>
                <span>
                  日均发出 <strong className="text-[var(--text-primary)]"><AnimatedNumber value={ov.avgDailyMine} decimals={1} durationMs={900} /></strong> 条
                </span>
              </div>
            </Reveal>

            <Reveal delay={0.28} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[var(--text-muted)]">你亲手打下的总字数</span>
                <span className="text-2xl font-extrabold text-[var(--accent-emerald)]">
                  <AnimatedNumber value={ov.myTotalChars} durationMs={1200} suffix=" 字" />
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                相当于写完了 <strong className="text-[var(--text-primary)]">{ov.thesesEquivalent}</strong> 篇本科毕业论文，
                或 <strong className="text-[var(--text-primary)]">{ov.novelEquivalent}</strong> 部《三体》。
              </p>
            </Reveal>

            <Reveal delay={0.4} className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Flame className="h-3.5 w-3.5 text-[var(--accent-coral)]" />
                  最长不断联
                </div>
                <div className="mt-1 text-2xl font-bold">
                  <AnimatedNumber value={ov.longestStreak.days} durationMs={900} suffix=" 天" />
                </div>
                <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                  {ov.longestStreak.start.slice(5)} ~ {ov.longestStreak.end.slice(5)}
                </div>
              </div>

              {ov.peakDay && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent-sky)]" />
                    最话痨的一天
                  </div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">{formatDateShort(ov.peakDay.date)}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                    {ov.peakDay.total} 条 · 主角 {m(ov.peakDay.topChatName)}
                  </div>
                </div>
              )}
            </Reveal>
          </div>

          <Reveal delay={0.5} className="text-[11px] text-[var(--text-muted)]">
            * 已自动过滤系统通知、公众号与商业推送，仅统计真实人际对话。
          </Reveal>
        </div>
      ),
    },

    // 2: 12-Month Chronicle
    {
      id: "monthly",
      label: "月度编年史",
      accent: "emerald",
      render: () => (
        <div className="flex h-full flex-col py-2">
          <Reveal delay={0.04} className="mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-emerald)]">
              <Calendar className="h-3.5 w-3.5" />
              02 · 12-MONTH CHRONICLE
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">
              每个月，谁占据了你的置顶？
            </h2>
          </Reveal>

          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
            {report.monthlyChronicle.map((mc, i) => {
              const dm1 = mc.dmTop3[0];
              const g1 = mc.groupTop3[0];
              const pct = Math.max(8, Math.round((mc.totalMessages / maxMonth) * 100));
              return (
                <motion.div
                  key={mc.month}
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, delay: 0.06 + i * 0.035, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="w-8 shrink-0 font-bold tabular-nums text-[var(--accent-emerald)]">
                      {mc.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                          👤 {dm1 ? m(dm1.name) : "—"}
                        </span>
                        <span className="shrink-0 text-[11px] tabular-nums text-[var(--text-secondary)]">
                          {dm1 ? formatNum(dm1.total) : 0}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                        <span className="truncate">👥 {g1 ? m(g1.name) : "—"}</span>
                        <span className="shrink-0 tabular-nums">{g1 ? `我发 ${g1.mine}` : ""}</span>
                      </div>
                    </div>
                  </div>
                  <AnimatedBar
                    pct={pct}
                    delay={0.18 + i * 0.04}
                    className="mt-1.5 h-1"
                    gradient="linear-gradient(90deg, var(--accent-emerald), var(--accent-sky))"
                  />
                </motion.div>
              );
            })}
          </div>
        </div>
      ),
    },

    // 3: Top Friends (Climax celebration!)
    {
      id: "friends",
      label: "年度挚友",
      accent: "coral",
      celebrate: true,
      render: () => {
        const champ = report.topFriends[0];
        return (
          <div className="flex h-full flex-col justify-between py-2">
            <Reveal delay={0.04}>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-coral)]">
                <Heart className="h-3.5 w-3.5" />
                03 · INNER CIRCLE
              </div>
              <h2 className="font-editorial mt-1.5 text-2xl font-bold">全年私聊之最</h2>
            </Reveal>

            {champ && (
              <Reveal
                delay={0.14}
                scale={0.94}
                className="my-2 rounded-3xl border border-[var(--accent-coral)]/40 bg-gradient-to-br from-[var(--accent-coral)]/20 to-transparent p-4 shadow-lg"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[var(--accent-coral)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      NO.1 {champ.badge}
                    </span>
                    <div className="mt-2 text-2xl font-extrabold">{m(champ.name)}</div>
                    <div className="mt-1 text-xs text-[var(--text-secondary)]">
                      共{" "}
                      <strong className="text-[var(--text-primary)]">
                        <AnimatedNumber value={champ.total} durationMs={1000} />
                      </strong>{" "}
                      条 · 聊了{" "}
                      <strong className="tabular-nums text-[var(--text-primary)]">{champ.activeDays}</strong> 天 · 中位回复{" "}
                      <strong className="tabular-nums text-[var(--text-primary)]">
                        {formatSeconds(champ.medianReplySecTheirs)}
                      </strong>
                    </div>
                  </div>
                  {onSelectDuo && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectDuo(champ.chatId);
                      }}
                      className="shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold transition hover:scale-105 active:scale-95"
                    >
                      看双人报告 →
                    </button>
                  )}
                </div>
              </Reveal>
            )}

            <div className="space-y-2 overflow-y-auto pr-1">
              {report.topFriends.slice(1, 7).map((f, idx) => {
                const pct = Math.max(10, Math.round((f.total / topFriendMax) * 100));
                return (
                  <motion.div
                    key={f.chatId}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.36, delay: 0.24 + idx * 0.06 }}
                    className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-5 text-xs font-bold tabular-nums text-[var(--text-muted)]">
                          #{f.rank}
                        </span>
                        <span className="truncate text-sm font-semibold">{m(f.name)}</span>
                        <span className="shrink-0 rounded-full bg-[var(--bg-elevated-strong)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                          {f.badge}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs font-bold tabular-nums">{formatNum(f.total)}</span>
                        {onSelectDuo && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDuo(f.chatId);
                            }}
                            className="rounded-md bg-[var(--bg-elevated-strong)] px-1.5 py-0.5 text-[10px] text-[var(--accent-coral)] opacity-90 hover:opacity-100"
                          >
                            双人
                          </button>
                        )}
                      </div>
                    </div>
                    <AnimatedBar
                      pct={pct}
                      delay={0.32 + idx * 0.06}
                      className="mt-1.5 h-1.5"
                      gradient="linear-gradient(90deg, var(--accent-coral), var(--accent-amber))"
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>
        );
      },
    },

    // 4: Top Groups + Lurker Easter Egg
    {
      id: "groups",
      label: "活跃群聊",
      accent: "sky",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-sky)]">
              <Users className="h-3.5 w-3.5" />
              04 · GROUP ARENA
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">这些群里，最有你的声音</h2>
          </Reveal>

          <div className="my-2 space-y-2">
            {report.topGroups.slice(0, 5).map((g, idx) => {
              const pct = Math.max(12, Math.round((g.mine / topGroupMax) * 100));
              return (
                <motion.div
                  key={g.chatId}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.36, delay: 0.12 + idx * 0.07 }}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-xs font-bold tabular-nums text-[var(--accent-sky)]">#{g.rank}</span>
                      <span className="truncate text-sm font-semibold">{m(g.name)}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs font-bold tabular-nums">我发 {formatNum(g.mine)}</span>
                      {onSelectGroup && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectGroup(g.chatId);
                          }}
                          className="rounded-md bg-[var(--bg-elevated-strong)] px-1.5 py-0.5 text-[10px] text-[var(--accent-sky)]"
                        >
                          群报告
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>
                      群总消息 {formatCompact(g.total)} 条 · 你的发言占比 {g.sharePct}%
                    </span>
                    <span>{g.activeDays} 天出没</span>
                  </div>
                  <AnimatedBar
                    pct={pct}
                    delay={0.22 + idx * 0.07}
                    className="mt-1.5 h-1.5"
                    gradient="linear-gradient(90deg, var(--accent-sky), var(--accent-emerald))"
                  />
                </motion.div>
              );
            })}
          </div>

          {report.lurkerGroups.length > 0 && (
            <Reveal
              delay={0.52}
              className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5"
            >
              <div className="text-[11px] font-semibold text-[var(--accent-amber)]">🤫 年度最强潜水彩蛋</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                你在 <strong className="text-[var(--text-primary)]">{m(report.lurkerGroups[0].name)}</strong> 默默围观了{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {formatNum(report.lurkerGroups[0].total)}
                </strong>{" "}
                条消息，全年仅发过{" "}
                <strong className="tabular-nums text-[var(--accent-amber)]">{report.lurkerGroups[0].mine}</strong> 条。
              </p>
            </Reveal>
          )}
        </div>
      ),
    },

    // 5: 24h Circadian Clock (Wave-rising equalizer bars!)
    {
      id: "circadian",
      label: "昼夜节律",
      accent: "sky",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-sky)]">
              <Moon className="h-3.5 w-3.5" />
              05 · CIRCADIAN RHYTHM
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">你的 24 小时聊天生物钟</h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.12} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="mb-3 flex items-baseline justify-between">
                <span className="text-xs text-[var(--text-muted)]">你最活跃的整点时段</span>
                <span className="text-3xl font-black tabular-nums text-[var(--accent-sky)]">
                  {report.circadian.peakHourLabel}
                </span>
              </div>
              <div className="flex h-28 items-end gap-[3px]">
                {report.circadian.hourly.map((pt) => {
                  const val = pt.mine || 0;
                  const hPct = Math.max(4, Math.round((val / maxHour) * 100));
                  const isNight = pt.hour < 5;
                  const isPeak = pt.hour === report.circadian.peakHour;
                  return (
                    <div key={pt.hour} className="flex flex-1 flex-col items-center gap-1" title={`${pt.label}: ${val}条`}>
                      <div className="flex h-24 w-full items-end">
                        <AnimatedVerticalBar
                          pct={hPct}
                          index={pt.hour}
                          background={
                            isPeak
                              ? "var(--accent-coral)"
                              : isNight
                                ? "var(--accent-amber)"
                                : "var(--accent-sky)"
                          }
                          opacity={isPeak ? 1 : isNight ? 0.88 : 0.68}
                        />
                      </div>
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

            <Reveal delay={0.34} className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                  <Clock className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                  凌晨 0-5 点发言
                </div>
                <div className="mt-1 text-2xl font-bold text-[var(--accent-amber)]">
                  <AnimatedNumber value={report.circadian.lateNightMine} durationMs={950} />
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  占全年 {report.circadian.lateNightPct}%
                </div>
              </div>

              {report.circadian.lateNightTopFriend && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                  <div className="text-[11px] text-[var(--text-muted)]">深夜头号搭子</div>
                  <div className="mt-1 truncate text-lg font-bold">
                    {m(report.circadian.lateNightTopFriend.name)}
                  </div>
                  <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                    凌晨共 {formatNum(report.circadian.lateNightTopFriend.count)} 条
                  </div>
                </div>
              )}
            </Reveal>

            {report.circadian.latestNightMoment && (
              <Reveal
                delay={0.46}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]"
              >
                最晚一次熬夜聊天发生在{" "}
                <strong className="tabular-nums text-[var(--text-primary)]">
                  {formatDateShort(report.circadian.latestNightMoment.date)} 凌晨 {report.circadian.latestNightMoment.time}
                </strong>
                ，当时你在和{" "}
                <strong className="text-[var(--accent-amber)]">
                  {m(report.circadian.latestNightMoment.chatName)}
                </strong>{" "}
                说话。
              </Reveal>
            )}
          </div>

          <Reveal delay={0.54} className="text-[11px] text-[var(--text-muted)]">
            橙色柱条代表 00:00–04:59 的深夜清醒时光。
          </Reveal>
        </div>
      ),
    },

    // 6: Expression, Emojis & Keywords (Spring-pop pills!)
    {
      id: "expression",
      label: "年度词云",
      accent: "emerald",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-emerald)]">
              <MessageCircle className="h-3.5 w-3.5" />
              06 · VOICE &amp; LEXICON
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">你的口头禅与表达配方</h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
              <div className="mb-2 text-[11px] text-[var(--text-muted)]">你发出的消息构成</div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                {msgTypeEntries.slice(0, 5).map(([k, v], i) => {
                  const colors = ["var(--accent-emerald)", "var(--accent-coral)", "var(--accent-amber)", "var(--accent-sky)", "#a78bfa"];
                  return (
                    <motion.div
                      key={k}
                      initial={{ width: "0%" }}
                      animate={{ width: `${(v / msgTypeSum) * 100}%` }}
                      transition={{ duration: 0.7, delay: 0.2 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                      style={{ background: colors[i % colors.length] }}
                    />
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                {msgTypeEntries.slice(0, 5).map(([k, v]) => (
                  <span key={k} className="tabular-nums">
                    {MSG_TYPE_NAMES[k] || k} <strong className="text-[var(--text-primary)]">{formatCompact(v)}</strong>
                  </span>
                ))}
              </div>
            </Reveal>

            {report.expression.topEmojis.length > 0 && (
              <Reveal delay={0.24}>
                <div className="mb-2 text-[11px] text-[var(--text-muted)]">最爱敲下的微信小表情</div>
                <div className="grid grid-cols-3 gap-2">
                  {report.expression.topEmojis.slice(0, 6).map((em, idx) => (
                    <motion.div
                      key={em.tag}
                      initial={{ opacity: 0, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.35, delay: 0.28 + idx * 0.05 }}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2"
                    >
                      <span className="truncate text-xs">
                        {emojiGlyph(em.tag)} {em.tag.replace(/^\[|\]$/g, "")}
                      </span>
                      <span className="ml-1 text-[11px] font-bold tabular-nums text-[var(--accent-emerald)]">
                        {em.count}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </Reveal>
            )}

            <div>
              <div className="mb-2 text-[11px] text-[var(--text-muted)]">年度高频词（本地脱敏分词）</div>
              <div className="flex flex-wrap gap-1.5">
                {report.expression.topKeywords.slice(0, 16).map((kw, idx) => (
                  <motion.span
                    key={kw.word}
                    initial={{ opacity: 0, scale: 0.78, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 320, damping: 22, delay: 0.32 + idx * 0.032 }}
                    className={`rounded-full border px-3 py-1 font-medium ${
                      idx < 3
                        ? "border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/15 text-sm text-[var(--accent-emerald)]"
                        : idx < 8
                          ? "border-[var(--border-strong)] bg-[var(--bg-elevated-strong)] text-xs text-[var(--text-primary)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[11px] text-[var(--text-secondary)]"
                    }`}
                  >
                    {kw.word}
                    <span className="ml-1 opacity-60 tabular-nums">{kw.count}</span>
                  </motion.span>
                ))}
              </div>
            </div>
          </div>

          <Reveal delay={0.55} className="text-[11px] text-[var(--text-muted)]">
            仅提取词频标签，绝不保存任何聊天原句。
          </Reveal>
        </div>
      ),
    },

    // 7: Moments Likes & Comments
    {
      id: "moments",
      label: "朋友圈点赞王",
      accent: "coral",
      render: () => {
        const mom = report.moments;
        return (
          <div className="flex h-full flex-col justify-between py-2">
            <Reveal delay={0.04}>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-coral)]">
                <Award className="h-3.5 w-3.5" />
                07 · MOMENTS ECHO
              </div>
              <h2 className="font-editorial mt-1.5 text-2xl font-bold">谁总在第一时间给你点赞？</h2>
            </Reveal>

            <div className="my-2 space-y-3 overflow-y-auto pr-1">
              <Reveal delay={0.14} className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-center">
                  <div className="text-[11px] text-[var(--text-muted)]">全年动态</div>
                  <div className="mt-0.5 text-xl font-black">
                    <AnimatedNumber value={mom.totalPostsInYear} durationMs={700} suffix=" 条" />
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-center">
                  <div className="text-[11px] text-[var(--text-muted)]">记录获赞</div>
                  <div className="mt-0.5 text-xl font-black text-[var(--accent-coral)]">
                    <AnimatedNumber value={mom.totalLikesRecorded} durationMs={850} />
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-center">
                  <div className="text-[11px] text-[var(--text-muted)]">记录评论</div>
                  <div className="mt-0.5 text-xl font-black text-[var(--accent-amber)]">
                    <AnimatedNumber value={mom.totalCommentsRecorded} durationMs={800} />
                  </div>
                </div>
              </Reveal>

              <Reveal delay={0.24} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold">🏆 点赞王榜（本人原创动态）</span>
                  <span className="text-[10px] text-[var(--text-muted)]">满分 {mom.postsWithLikeRecords} 次</span>
                </div>
                <div className="space-y-1.5">
                  {mom.topLikers.slice(0, 7).map((l, idx) => (
                    <motion.div
                      key={l.chatId}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.28 + idx * 0.05 }}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-4 font-bold tabular-nums text-[var(--text-muted)]">{idx + 1}</span>
                        <span className="truncate font-medium">{m(l.name)}</span>
                        {l.fullAttendance && (
                          <span className="rounded-full bg-[var(--accent-coral)]/20 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-coral)]">
                            全勤满贯
                          </span>
                        )}
                      </div>
                      <span className="font-bold tabular-nums text-[var(--accent-coral)]">{l.count} 赞</span>
                    </motion.div>
                  ))}
                </div>
              </Reveal>

              {mom.topCommenters.length > 0 && (
                <Reveal delay={0.46} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs">
                  <span className="text-[var(--text-muted)]">💬 首席评论官：</span>
                  {mom.topCommenters.slice(0, 3).map((c, i) => (
                    <span key={c.chatId} className="ml-1.5 font-semibold">
                      {m(c.name)}({c.count}){i < 2 && mom.topCommenters.length > i + 1 ? "、" : ""}
                    </span>
                  ))}
                </Reveal>
              )}

              {mom.posts.filter((p) => p.likes > 0).length > 0 && (
                <Reveal delay={0.54} className="space-y-1">
                  {mom.posts
                    .filter((p) => p.likes > 0)
                    .sort((a, b) => b.likes - a.likes)
                    .slice(0, 2)
                    .map((p) => (
                      <div
                        key={p.tid}
                        className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-[11px]"
                      >
                        <span className="truncate text-[var(--text-secondary)]">
                          {p.date.slice(5)} 《{maskSnippet(p.snippet, privacy)}》
                        </span>
                        <span className="ml-2 shrink-0 font-bold tabular-nums text-[var(--accent-coral)]">
                          ♥ {p.likes}
                        </span>
                      </div>
                    ))}
                </Reveal>
              )}
            </div>

            <div className="rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-[10px] leading-relaxed text-[var(--text-muted)]">
              ℹ {mom.retentionWindow.note}
            </div>
          </div>
        );
      },
    },

    // 8: Persona & Shareable Summary Poster (Grand Finale Confetti + Fanfare!)
    {
      id: "poster",
      label: "年度海报",
      accent: "emerald",
      celebrate: true,
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04} className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-[0.2em] text-[var(--accent-emerald)]">
              WEWRAPPED {report.meta.year}
            </span>
            <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--text-muted)]">
              {m(report.meta.selfName)}
            </span>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} scale={0.94}>
              <div className="text-xs text-[var(--text-muted)]">你的 {report.meta.year} 微信社交人格</div>
              <h2 className="font-editorial text-shimmer mt-1 text-4xl font-black tracking-tight">
                {report.persona.archetype}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {report.persona.tagline}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {report.persona.tags.map((t, i) => (
                  <motion.span
                    key={t}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.28 + i * 0.07 }}
                    className="rounded-full border border-[var(--accent-emerald)]/35 bg-[var(--accent-emerald)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-emerald)]"
                  >
                    # {t}
                  </motion.span>
                ))}
              </div>
            </Reveal>

            <Reveal
              delay={0.34}
              className="grid grid-cols-2 gap-2.5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 text-xs"
            >
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">全年互动消息</div>
                <div className="mt-0.5 text-lg font-extrabold">
                  <AnimatedNumber value={ov.totalMessages} durationMs={900} />
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">发出总字数</div>
                <div className="mt-0.5 text-lg font-extrabold tabular-nums">{formatCompact(ov.myTotalChars)}字</div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">年度私聊第一</div>
                <div className="mt-0.5 truncate text-sm font-bold text-[var(--accent-coral)]">
                  {report.topFriends[0] ? m(report.topFriends[0].name) : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">年度最爱群聊</div>
                <div className="mt-0.5 truncate text-sm font-bold text-[var(--accent-sky)]">
                  {report.topGroups[0] ? m(report.topGroups[0].name) : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">高峰时段</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums">{report.circadian.peakHourLabel}</div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">朋友圈点赞王</div>
                <div className="mt-0.5 truncate text-sm font-bold text-[var(--accent-amber)]">
                  {report.moments.topLikers[0] ? m(report.moments.topLikers[0].name) : "—"}
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.48} className="space-y-2">
            {onExportPoster && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExportPoster();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-emerald)] py-3 text-sm font-bold text-[#05120c] transition hover:brightness-110 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                保存当前页为 9:16 分享海报
              </button>
            )}
            <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span>WeWrapped · 开源本地微信年度报告</span>
              <span>{privacy ? "已开启隐私打码" : "点击顶部盾牌可一键打码"}</span>
            </div>
          </Reveal>
        </div>
      ),
    },
  ];
}
