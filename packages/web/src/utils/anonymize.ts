import type { WrappedReport } from "../types/report";

export function maskName(name: string, enabled: boolean): string {
  if (!enabled || !name) return name;
  const chars = Array.from(name.trim());
  if (chars.length <= 1) return "*";
  if (chars.length === 2) return `${chars[0]}*`;
  if (chars.length <= 4) return `${chars[0]}${"*".repeat(chars.length - 1)}`;
  return `${chars[0]}${chars[1]}**${chars[chars.length - 1]}`;
}

export function maskSnippet(snippet: string, enabled: boolean): string {
  if (!enabled || !snippet) return snippet;
  const chars = Array.from(snippet);
  if (chars.length <= 4) return "****";
  return `${chars.slice(0, 3).join("")}···(已打码)`;
}

/** Produce a deep-cloned anonymized report safe to export as offline HTML or E2E share link. */
export function anonymizeReport(report: WrappedReport): WrappedReport {
  const clone: WrappedReport = JSON.parse(JSON.stringify(report));
  const m = (s: string) => maskName(s, true);

  if (clone.mode === "personal") {
    clone.meta.selfName = m(clone.meta.selfName);
    if (clone.overview.peakDay) {
      clone.overview.peakDay.topChatName = m(clone.overview.peakDay.topChatName);
    }
    clone.monthlyChronicle.forEach((mc) => {
      mc.dmTop3.forEach((x) => (x.name = m(x.name)));
      mc.groupTop3.forEach((x) => (x.name = m(x.name)));
    });
    if (clone.circadian.lateNightTopFriend) {
      clone.circadian.lateNightTopFriend.name = m(clone.circadian.lateNightTopFriend.name);
    }
    if (clone.circadian.latestNightMoment) {
      clone.circadian.latestNightMoment.chatName = m(clone.circadian.latestNightMoment.chatName);
    }
    clone.topFriends.forEach((f) => (f.name = m(f.name)));
    clone.topGroups.forEach((g) => (g.name = m(g.name)));
    clone.lurkerGroups.forEach((g) => (g.name = m(g.name)));
    clone.moments.posts.forEach((p) => (p.snippet = maskSnippet(p.snippet, true)));
    clone.moments.topLikers.forEach((l) => (l.name = m(l.name)));
    clone.moments.topCommenters.forEach((l) => (l.name = m(l.name)));
  } else if (clone.mode === "duo") {
    clone.meta.selfName = m(clone.meta.selfName);
    clone.meta.partnerName = m(clone.meta.partnerName);
  } else if (clone.mode === "group") {
    clone.meta.groupName = m(clone.meta.groupName);
    clone.meta.generatedBy = m(clone.meta.generatedBy);
    clone.overview.peakDay.topSpeaker = m(clone.overview.peakDay.topSpeaker);
    clone.monthlyTrend.forEach((mt) => (mt.topSpeaker = m(mt.topSpeaker)));
    clone.leaderboard.forEach((lb) => (lb.name = m(lb.name)));
    clone.awards.forEach((aw) => (aw.name = m(aw.name)));
  }
  return clone;
}
