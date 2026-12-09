import React from "react";
import { Award, Calendar, Clock, Crown, Flame, Heart, MessageCircle, Users } from "lucide-react";
import type { DuoReport, GroupReport, PersonalReport, WrappedReport } from "../types/report";
import { maskName, maskSnippet } from "../utils/anonymize";
import { emojiGlyph, formatCompact, formatDateShort, formatNum, formatSeconds } from "../utils/format";

interface DesktopBentoProps {
  report: WrappedReport;
  privacy: boolean;
  onSelectDuo?: (chatId: string) => void;
  onSelectGroup?: (chatId: string) => void;
}

const PersonalBento: React.FC<{
  report: PersonalReport;
  privacy: boolean;
  onSelectDuo?: (chatId: string) => void;
  onSelectGroup?: (chatId: string) => void;
}> = ({ report, privacy, onSelectDuo, onSelectGroup }) => {
  const m = (s: string) => maskName(s, privacy);
  const ov = report.overview;
  const maxHour = Math.max(...report.circadian.hourly.map((h) => h.mine || 0), 1);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="surface-card rounded-3xl p-5">
          <div className="text-xs text-[var(--text-muted)]">全年有效互动消息</div>
          <div className="mt-1.5 text-3xl font-black tabular-nums text-[var(--accent-emerald)]">
            {formatNum(ov.totalMessages)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">你发出 {formatNum(ov.myMessages)} 条</div>
        </div>
        <div className="surface-card rounded-3xl p-5">
          <div className="text-xs text-[var(--text-muted)]">亲手敲下总字数</div>
          <div className="mt-1.5 text-3xl font-black tabular-nums text-[var(--accent-amber)]">
            {formatCompact(ov.myTotalChars)}字
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            ≈ {ov.thesesEquivalent} 篇论文 / {ov.novelEquivalent} 部《三体》
          </div>
        </div>
        <div className="surface-card rounded-3xl p-5">
          <div className="text-xs text-[var(--text-muted)]">年度活跃 &amp; 不断联</div>
          <div className="mt-1.5 text-3xl font-black tabular-nums text-[var(--accent-sky)]">
            {ov.activeDays} 天
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">最长连续 {ov.longestStreak.days} 天</div>
        </div>
        <div className="surface-card rounded-3xl p-5">
          <div className="text-xs text-[var(--text-muted)]">年度社交人格</div>
          <div className="font-editorial mt-1.5 text-2xl font-black text-[var(--accent-coral)]">
            {report.persona.archetype}
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">高峰时段 {report.circadian.peakHourLabel}</div>
        </div>
      </div>

      {/* Main 12-Month Chronicle Table */}
      <div className="surface-card rounded-3xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--accent-emerald)]" />
            <h3 className="text-base font-bold">{report.meta.year} 年 1–12 月私聊 &amp; 群聊月度冠军总览</h3>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {report.meta.dateRange.start} → {report.meta.dateRange.end}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-2.5 pr-3 font-medium">月份</th>
                <th className="py-2.5 pr-3 font-medium">私聊 Top 1（总 / 我发）</th>
                <th className="py-2.5 pr-3 font-medium">私聊 Top 2 / 3</th>
                <th className="py-2.5 pr-3 font-medium">活跃群聊 Top 1（我发 / 群总）</th>
                <th className="py-2.5 font-medium">群聊 Top 2</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {report.monthlyChronicle.map((mc) => {
                const d1 = mc.dmTop3[0];
                const d2 = mc.dmTop3[1];
                const d3 = mc.dmTop3[2];
                const g1 = mc.groupTop3[0];
                const g2 = mc.groupTop3[1];
                return (
                  <tr key={mc.month} className="hover:bg-[var(--bg-elevated)]">
                    <td className="py-2.5 pr-3 font-bold tabular-nums text-[var(--accent-emerald)]">{mc.label}</td>
                    <td className="py-2.5 pr-3">
                      {d1 ? (
                        <button
                          type="button"
                          onClick={() => onSelectDuo?.(d1.chatId)}
                          className="text-left hover:underline"
                        >
                          <span className="font-bold text-[var(--text-primary)]">{m(d1.name)}</span>
                          <span className="ml-1.5 tabular-nums text-[var(--text-muted)]">
                            ({formatNum(d1.total)} / {formatNum(d1.mine)})
                          </span>
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                      {[d2, d3]
                        .filter(Boolean)
                        .map((x) => `${m(x!.name)}(${formatNum(x!.total)})`)
                        .join(" · ") || "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {g1 ? (
                        <button
                          type="button"
                          onClick={() => onSelectGroup?.(g1.chatId)}
                          className="text-left hover:underline"
                        >
                          <span className="font-bold text-[var(--accent-sky)]">{m(g1.name)}</span>
                          <span className="ml-1.5 tabular-nums text-[var(--text-muted)]">
                            ({formatNum(g1.mine)} / {formatCompact(g1.total)})
                          </span>
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 text-[var(--text-secondary)]">
                      {g2 ? `${m(g2.name)}(${formatNum(g2.mine)})` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two Columns: Top Friends + Top Groups */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-[var(--accent-coral)]" />
              <h3 className="text-base font-bold">年度私聊 Top 10</h3>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">点击可查看双人年度报告</span>
          </div>
          <div className="space-y-2">
            {report.topFriends.slice(0, 10).map((f) => (
              <div
                key={f.chatId}
                onClick={() => onSelectDuo?.(f.chatId)}
                className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 transition hover:border-[var(--accent-coral)]/50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-5 text-xs font-black tabular-nums text-[var(--accent-coral)]">#{f.rank}</span>
                  <span className="truncate text-sm font-semibold">{m(f.name)}</span>
                  <span className="rounded-full bg-[var(--bg-elevated-strong)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {f.badge}
                  </span>
                </div>
                <div className="shrink-0 text-right text-xs tabular-nums">
                  <span className="font-bold">{formatNum(f.total)}</span>
                  <span className="ml-2 text-[var(--text-muted)]">中位 {formatSeconds(f.medianReplySecTheirs)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="surface-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--accent-sky)]" />
                <h3 className="text-base font-bold">年度最爱发言群聊</h3>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">点击生成全群手机可看报告</span>
            </div>
            <div className="space-y-2">
              {report.topGroups.slice(0, 7).map((g) => (
                <div
                  key={g.chatId}
                  onClick={() => onSelectGroup?.(g.chatId)}
                  className="flex cursor-pointer items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 transition hover:border-[var(--accent-sky)]/50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-5 text-xs font-black tabular-nums text-[var(--accent-sky)]">#{g.rank}</span>
                    <span className="truncate text-sm font-semibold">{m(g.name)}</span>
                  </div>
                  <div className="shrink-0 text-xs tabular-nums">
                    <span className="font-bold">我发 {formatNum(g.mine)}</span>
                    <span className="ml-2 text-[var(--text-muted)]">/ 群总 {formatCompact(g.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Moments Card */}
          <div className="surface-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--accent-coral)]" />
                <h3 className="text-base font-bold">朋友圈点赞王 &amp; 评论王</h3>
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                {report.moments.retentionWindow.start} ~ {report.moments.retentionWindow.end}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {report.moments.topLikers.slice(0, 8).map((l, idx) => (
                <div
                  key={l.chatId}
                  className="flex items-center justify-between rounded-xl bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium">
                    {idx + 1}. {m(l.name)} {l.fullAttendance ? "👑" : ""}
                  </span>
                  <span className="font-bold tabular-nums text-[var(--accent-coral)]">{l.count} 赞</span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1">
              {report.moments.posts
                .filter((p) => p.likes > 0)
                .map((p) => (
                  <div key={p.tid} className="flex justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="truncate">{p.date} 《{maskSnippet(p.snippet, privacy)}》</span>
                    <span className="ml-2 shrink-0 tabular-nums text-[var(--accent-coral)]">♥ {p.likes}</span>
                  </div>
                ))}
            </div>
            <p className="mt-2.5 text-[11px] text-[var(--text-muted)]">ℹ {report.moments.retentionWindow.note}</p>
          </div>
        </div>
      </div>

      {/* Bottom Row: 24h Rhythm + Lexicon */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="surface-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--accent-amber)]" />
              <h3 className="text-base font-bold">24 小时发言节律</h3>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              凌晨 0–5 点 {formatNum(report.circadian.lateNightMine)} 条 ({report.circadian.lateNightPct}%)
            </span>
          </div>
          <div className="flex h-36 items-end gap-1.5">
            {report.circadian.hourly.map((pt) => {
              const val = pt.mine || 0;
              const pct = Math.max(4, Math.round((val / maxHour) * 100));
              return (
                <div key={pt.hour} className="flex flex-1 flex-col items-center gap-1" title={`${pt.label}: ${val}`}>
                  <div className="flex h-28 w-full items-end">
                    <div
                      className="w-full rounded-t"
                      style={{
                        height: `${pct}%`,
                        background:
                          pt.hour === report.circadian.peakHour
                            ? "var(--accent-coral)"
                            : pt.hour < 5
                              ? "var(--accent-amber)"
                              : "var(--accent-sky)",
                      }}
                    />
                  </div>
                  <span className="text-[9px] tabular-nums text-[var(--text-muted)]">
                    {pt.hour % 3 === 0 ? pt.hour : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="surface-card rounded-3xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[var(--accent-emerald)]" />
            <h3 className="text-base font-bold">年度高频词与常用表情</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {report.expression.topKeywords.slice(0, 20).map((kw, i) => (
              <span
                key={kw.word}
                className={`rounded-full border px-3 py-1 text-xs ${
                  i < 4
                    ? "border-[var(--accent-emerald)]/50 bg-[var(--accent-emerald)]/15 font-bold text-[var(--accent-emerald)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                }`}
              >
                {kw.word} <span className="opacity-60 tabular-nums">{kw.count}</span>
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {report.expression.topEmojis.slice(0, 8).map((e) => (
              <span key={e.tag} className="rounded-xl bg-[var(--bg-elevated)] px-2.5 py-1 text-xs">
                {emojiGlyph(e.tag)} {e.tag.replace(/^\[|\]$/g, "")} <strong className="tabular-nums">{e.count}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const DuoBento: React.FC<{ report: DuoReport; privacy: boolean }> = ({ report, privacy }) => {
  const m = (s: string) => maskName(s, privacy);
  const ov = report.overview;
  const maxMonth = Math.max(...report.monthlyTrend.map((x) => x.total), 1);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <div className="surface-card rounded-3xl p-6">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-coral)]">
          DUO WRAPPED {report.meta.year}
        </div>
        <h2 className="font-editorial mt-2 text-3xl font-black">
          {m(report.meta.selfName)} × {m(report.meta.partnerName)}
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">双向总消息</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-[var(--accent-coral)]">
              {formatNum(ov.totalMessages)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">同行天数 / 连聊</div>
            <div className="mt-1 text-2xl font-black tabular-nums">
              {ov.activeDays} 天 / {ov.longestStreak.days} 连
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">中位回复速度</div>
            <div className="mt-1 text-xl font-black tabular-nums text-[var(--accent-emerald)]">
              {formatSeconds(report.dynamics.medianReplySecMine)} / {formatSeconds(report.dynamics.medianReplySecPartner)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">单日峰值</div>
            <div className="mt-1 text-xl font-black tabular-nums text-[var(--accent-amber)]">
              {formatDateShort(ov.peakDay.date)} ({ov.peakDay.total})
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="surface-card rounded-3xl p-5">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Flame className="h-4 w-4 text-[var(--accent-amber)]" />
            月度升温走势
          </h3>
          <div className="flex h-44 items-end gap-2">
            {report.monthlyTrend.map((mt) => {
              const pct = mt.total > 0 ? Math.max(8, Math.round((mt.total / maxMonth) * 100)) : 2;
              return (
                <div key={mt.month} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-36 w-full items-end">
                    <div
                      className="w-full rounded-t-md"
                      style={{
                        height: `${pct}%`,
                        background: mt.total > 0 ? "var(--accent-coral)" : "var(--border-subtle)",
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)]">{mt.label.replace("月", "")}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="surface-card rounded-3xl p-5">
          <h3 className="mb-3 text-base font-bold">专属默契亮点</h3>
          <div className="space-y-2.5">
            {report.highlights.map((h) => (
              <div key={h.title} className="rounded-2xl bg-[var(--bg-elevated)] p-3.5">
                <div className="text-xs font-bold text-[var(--accent-coral)]">{h.title}</div>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">{h.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const GroupBento: React.FC<{ report: GroupReport; privacy: boolean }> = ({ report, privacy }) => {
  const m = (s: string) => maskName(s, privacy);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div className="surface-card rounded-3xl p-6">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-sky)]">
          GROUP WRAPPED {report.meta.year}
        </div>
        <h2 className="font-editorial mt-2 text-3xl font-black">{m(report.meta.groupName)}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">全群总消息</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-[var(--accent-sky)]">
              {formatNum(report.overview.totalMessages)}
            </div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">活跃群友</div>
            <div className="mt-1 text-2xl font-black tabular-nums">{report.overview.activeMembers} 人</div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">活跃天数</div>
            <div className="mt-1 text-2xl font-black tabular-nums">{report.overview.activeDays} 天</div>
          </div>
          <div className="rounded-2xl bg-[var(--bg-elevated)] p-4">
            <div className="text-xs text-[var(--text-muted)]">深夜冒泡</div>
            <div className="mt-1 text-2xl font-black tabular-nums text-[var(--accent-amber)]">
              {formatNum(report.overview.lateNightMsgs)} 条
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="surface-card rounded-3xl p-5 lg:col-span-2">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Crown className="h-4 w-4 text-[var(--accent-amber)]" />
            群成员完整战绩榜
          </h3>
          <div className="space-y-2">
            {report.leaderboard.map((mb) => (
              <div
                key={mb.memberId}
                className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-6 font-black tabular-nums text-[var(--accent-amber)]">#{mb.rank}</span>
                  <span className="font-bold text-[var(--text-primary)]">{m(mb.name)}</span>
                  <span className="rounded-full bg-[var(--bg-elevated-strong)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {mb.title}
                  </span>
                </div>
                <div className="tabular-nums text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">{formatNum(mb.total)}</strong> 条 ({mb.sharePct}%) · 均峰 {mb.peakHourLabel}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-3xl p-5">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold">
            <Award className="h-4 w-4 text-[var(--accent-coral)]" />
            年度群荣誉
          </h3>
          <div className="space-y-2.5">
            {report.awards.map((aw) => (
              <div key={aw.key} className="rounded-2xl bg-[var(--bg-elevated)] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--accent-coral)]">{aw.label}</div>
                <div className="mt-0.5 flex items-baseline justify-between">
                  <span className="text-base font-bold">{m(aw.name)}</span>
                  <span className="text-xs tabular-nums text-[var(--text-secondary)]">{aw.metric}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DesktopBento: React.FC<DesktopBentoProps> = ({
  report,
  privacy,
  onSelectDuo,
  onSelectGroup,
}) => {
  if (report.mode === "duo") return <DuoBento report={report} privacy={privacy} />;
  if (report.mode === "group") return <GroupBento report={report} privacy={privacy} />;
  return (
    <PersonalBento
      report={report}
      privacy={privacy}
      onSelectDuo={onSelectDuo}
      onSelectGroup={onSelectGroup}
    />
  );
};
