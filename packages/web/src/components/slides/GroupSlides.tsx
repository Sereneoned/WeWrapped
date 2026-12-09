import React from "react";
import { motion } from "framer-motion";
import { Award, Crown, Download, Flame, Sparkles, UserCheck, Users } from "lucide-react";
import type { GroupReport } from "../../types/report";
import { maskName } from "../../utils/anonymize";
import { emojiGlyph, formatCompact, formatDateShort, formatNum } from "../../utils/format";
import { soundEngine } from "../../utils/soundEngine";
import { AnimatedBar, AnimatedNumber, AnimatedVerticalBar, Reveal } from "../fx/MotionPrimitives";
import type { SlideDef } from "./PersonalSlides";

export function buildGroupSlides(
  report: GroupReport,
  privacy: boolean,
  selectedMemberId: string,
  onSelectMember: (memberId: string) => void,
  onExportPoster?: () => void
): SlideDef[] {
  const m = (s: string) => maskName(s, privacy);
  const ov = report.overview;
  const maxMember = Math.max(report.leaderboard[0]?.total || 1, 1);
  const maxMonth = Math.max(...report.monthlyTrend.map((x) => x.total), 1);

  const activeMember =
    report.leaderboard.find((x) => x.memberId === selectedMemberId) ||
    report.leaderboard.find((x) => x.isSelf) ||
    report.leaderboard[0];

  return [
    {
      id: "grp-cover",
      label: "群年鉴封面",
      accent: "sky",
      render: () => (
        <div className="flex h-full flex-col justify-between py-3">
          <Reveal delay={0.04} className="flex items-center justify-between">
            <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[var(--accent-sky)]">
              <Users className="h-3.5 w-3.5" />
              GROUP WRAPPED {report.meta.year}
            </span>
            <span className="text-xs tabular-nums text-[var(--text-muted)]">
              {ov.activeMembers} 位活跃群友
            </span>
          </Reveal>

          <div className="my-auto space-y-5">
            <Reveal delay={0.1}>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--text-muted)]">
                COLLECTIVE MEMORY
              </p>
            </Reveal>
            <Reveal delay={0.18} y={18}>
              <h1 className="font-editorial text-4xl font-bold leading-tight">
                <span className="text-[var(--accent-sky)]">{m(report.meta.groupName)}</span>
                <span className="mt-1 block text-2xl font-semibold text-[var(--text-primary)]">
                  {report.meta.year} 群聊年度报告
                </span>
              </h1>
            </Reveal>

            <Reveal delay={0.28} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-5">
              <div className="text-xs text-[var(--text-muted)]">全群累计热聊</div>
              <div className="mt-1 text-5xl font-black text-[var(--accent-sky)]">
                <AnimatedNumber value={ov.totalMessages} durationMs={1100} />
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                <span>活跃 {ov.activeDays} 天</span>
                <span>·</span>
                <span>日均 {ov.avgDaily} 条</span>
                <span>·</span>
                <span>高峰 {ov.peakHourLabel}</span>
              </div>
            </Reveal>

            <Reveal delay={0.4} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
              最炸裂的一天是{" "}
              <strong className="tabular-nums text-[var(--text-primary)]">{formatDateShort(ov.peakDay.date)}</strong>
              （{ov.peakDay.total} 条），当天带头冲锋的是{" "}
              <strong className="text-[var(--accent-amber)]">{m(ov.peakDay.topSpeaker)}</strong>。
            </Reveal>
          </div>

          <Reveal delay={0.5} className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-muted)]">
            <span>全群手机点开可认领专属战绩卡</span>
            <span className="text-[var(--text-primary)]">继续 →</span>
          </Reveal>
        </div>
      ),
    },

    {
      id: "grp-dragon",
      label: "群龙王榜",
      accent: "amber",
      celebrate: true,
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-amber)]">
              <Crown className="h-3.5 w-3.5" />
              01 · DRAGON KINGS
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">年度群龙王争霸榜</h2>
          </Reveal>

          <div className="my-2 flex-1 space-y-2 overflow-y-auto pr-1">
            {report.leaderboard.slice(0, 8).map((mb, idx) => {
              const pct = Math.max(10, Math.round((mb.total / maxMember) * 100));
              return (
                <motion.div
                  key={mb.memberId}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.35, delay: 0.1 + idx * 0.06 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playTap();
                    onSelectMember(mb.memberId);
                  }}
                  className={`cursor-pointer rounded-2xl border px-3.5 py-2.5 transition ${
                    mb.rank === 1
                      ? "border-[var(--accent-amber)]/50 bg-[var(--accent-amber)]/14"
                      : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 text-xs font-black tabular-nums text-[var(--accent-amber)]">
                        #{mb.rank}
                      </span>
                      <span className="truncate text-sm font-bold">{m(mb.name)}</span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-elevated-strong)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {mb.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums">
                      {formatNum(mb.total)} <span className="text-[10px] text-[var(--text-muted)]">({mb.sharePct}%)</span>
                    </span>
                  </div>
                  <AnimatedBar
                    pct={pct}
                    delay={0.22 + idx * 0.06}
                    className="mt-1.5 h-1.5"
                    gradient="linear-gradient(90deg, var(--accent-amber), var(--accent-coral))"
                  />
                </motion.div>
              );
            })}
          </div>

          <Reveal delay={0.5} className="text-[11px] text-[var(--text-muted)]">
            提示：最后一页可以直接点选任意群友名字，解锁个人专属群名片。
          </Reveal>
        </div>
      ),
    },

    {
      id: "grp-awards",
      label: "年度颁奖",
      accent: "coral",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-coral)]">
              <Award className="h-3.5 w-3.5" />
              02 · HALL OF FAME
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">本群年度特殊荣誉</h2>
          </Reveal>

          <div className="my-auto grid grid-cols-1 gap-2.5">
            {report.awards.map((aw, idx) => (
              <motion.div
                key={aw.key}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.38, delay: 0.12 + idx * 0.08 }}
                className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3"
              >
                <div>
                  <div className="text-[11px] font-semibold text-[var(--accent-coral)]">{aw.label}</div>
                  <div className="mt-0.5 text-lg font-extrabold">{m(aw.name)}</div>
                </div>
                <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-bold tabular-nums">
                  {aw.metric}
                </span>
              </motion.div>
            ))}
          </div>

          <Reveal delay={0.52} className="text-[11px] text-[var(--text-muted)]">
            深夜 00:00–05:00 全群一共冒出了 {formatNum(ov.lateNightMsgs)} 条消息。
          </Reveal>
        </div>
      ),
    },

    {
      id: "grp-pulse",
      label: "热词与趋势",
      accent: "emerald",
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-emerald)]">
              <Flame className="h-3.5 w-3.5" />
              03 · PULSE &amp; MEMES
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">群聊月度脉搏与热梗</h2>
          </Reveal>

          <div className="my-auto space-y-4">
            <Reveal delay={0.14} className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
              <div className="flex h-28 items-end gap-1.5">
                {report.monthlyTrend.map((mt, idx) => {
                  const pct = mt.total > 0 ? Math.max(8, Math.round((mt.total / maxMonth) * 100)) : 2;
                  return (
                    <div key={mt.month} className="flex flex-1 flex-col items-center gap-1">
                      <div className="flex h-22 w-full items-end">
                        <AnimatedVerticalBar
                          pct={pct}
                          index={idx}
                          className="rounded-t-md"
                          background="linear-gradient(180deg, var(--accent-emerald), var(--accent-sky))"
                        />
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)]">{mt.label.replace("月", "")}</span>
                    </div>
                  );
                })}
              </div>
            </Reveal>

            <div>
              <div className="mb-2 text-[11px] text-[var(--text-muted)]">全群高频热词</div>
              <div className="flex flex-wrap gap-1.5">
                {report.expression.topKeywords.slice(0, 14).map((kw, i) => (
                  <motion.span
                    key={kw.word}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 22, delay: 0.3 + i * 0.032 }}
                    className={`rounded-full border px-3 py-1 text-xs ${
                      i < 3
                        ? "border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/15 font-bold text-[var(--accent-emerald)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {kw.word} <span className="opacity-60 tabular-nums">{kw.count}</span>
                  </motion.span>
                ))}
              </div>
            </div>

            {report.expression.topEmojis.length > 0 && (
              <Reveal delay={0.48} className="flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
                {report.expression.topEmojis.slice(0, 5).map((e) => (
                  <span key={e.tag} className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1">
                    {emojiGlyph(e.tag)} {e.tag.replace(/^\[|\]$/g, "")} ×{e.count}
                  </span>
                ))}
              </Reveal>
            )}
          </div>

          <div className="text-[11px] text-[var(--text-muted)]">向右继续，认领你自己在群里的专属战绩卡片！</div>
        </div>
      ),
    },

    // Interactive Phone Feature: Claim your personal card inside the Group Report!
    {
      id: "grp-claim",
      label: "认领专属战绩",
      accent: "sky",
      celebrate: true,
      render: () => (
        <div className="flex h-full flex-col justify-between py-2">
          <Reveal delay={0.04}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-sky)]">
              <UserCheck className="h-3.5 w-3.5" />
              04 · CLAIM YOUR CARD
            </div>
            <h2 className="font-editorial mt-1.5 text-2xl font-bold">群友点名字，认领专属战绩</h2>
          </Reveal>

          <div className="my-2 flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
            {report.leaderboard.slice(0, 12).map((mb) => {
              const selected = activeMember?.memberId === mb.memberId;
              return (
                <button
                  key={mb.memberId}
                  type="button"
                  onClick={() => {
                    soundEngine.playTap();
                    onSelectMember(mb.memberId);
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                    selected
                      ? "bg-[var(--accent-sky)] text-[#04131c] shadow-sm"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {m(mb.name)}
                </button>
              );
            })}
          </div>

          {activeMember && (
            <motion.div
              key={activeMember.memberId}
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 280, damping: 24 }}
              className="my-auto rounded-3xl border border-[var(--accent-sky)]/40 bg-gradient-to-br from-[var(--accent-sky)]/16 via-transparent to-[var(--accent-emerald)]/10 p-5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-sky)] px-2.5 py-0.5 text-[10px] font-bold text-[#04131c]">
                    <Sparkles className="h-3 w-3" />
                    {activeMember.title}
                  </span>
                  <div className="mt-2 text-2xl font-black">{m(activeMember.name)}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    在「{m(report.meta.groupName)}」排名第 #{activeMember.rank}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-black text-[var(--accent-sky)]">
                    <AnimatedNumber value={activeMember.sharePct} decimals={1} durationMs={750} suffix="%" />
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">发言贡献度</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--bg-surface)]/75 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">发言总条数</div>
                  <div className="mt-0.5 text-base font-extrabold">
                    <AnimatedNumber value={activeMember.total} durationMs={750} />
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)]/75 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">出没天数</div>
                  <div className="mt-0.5 text-base font-extrabold tabular-nums">{activeMember.activeDays} 天</div>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)]/75 p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)]">总输出字数</div>
                  <div className="mt-0.5 text-base font-extrabold tabular-nums">{formatCompact(activeMember.chars)}</div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                <span>活跃巅峰：{activeMember.peakHourLabel}</span>
                <span>深夜冒泡：{activeMember.lateNightMsgs} 条</span>
                <span>斗图：{activeMember.emojiCount} 次</span>
              </div>
            </motion.div>
          )}

          <Reveal delay={0.44} className="space-y-2">
            {onExportPoster && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExportPoster();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-sky)] py-3 text-sm font-bold text-[#04131c] transition hover:brightness-110 active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                保存我的专属群战绩海报
              </button>
            )}
            <div className="text-center text-[10px] text-[var(--text-muted)]">
              由 {m(report.meta.generatedBy)} 本地提取并分享 · 手机无需电脑也能看
            </div>
          </Reveal>
        </div>
      ),
    },
  ];
}
