export type ThemeId = "obsidian" | "almanac";
export type ViewMode = "story" | "bento";
export type ReportMode = "personal" | "duo" | "group";

export interface MonthlyRankItem {
  chatId: string;
  name: string;
  total: number;
  mine: number;
}

export interface MonthlyChronicleItem {
  month: string;
  label: string;
  totalMessages: number;
  myMessages: number;
  dmTop3: MonthlyRankItem[];
  groupTop3: MonthlyRankItem[];
}

export interface HourlyPoint {
  hour: number;
  label: string;
  total: number;
  mine?: number;
  partner?: number;
}

export interface WeekdayPoint {
  day: string;
  total: number;
  mine: number;
}

export interface FriendRankItem {
  rank: number;
  chatId: string;
  name: string;
  total: number;
  mine: number;
  theirs: number;
  activeDays: number;
  lateNightMsgs: number;
  myChars: number;
  peakMonth: string;
  medianReplySecMine: number | null;
  medianReplySecTheirs: number | null;
  badge: string;
}

export interface GroupRankItem {
  rank: number;
  chatId: string;
  name: string;
  mine: number;
  total: number;
  sharePct: number;
  activeDays: number;
  peakMonth: string;
}

export interface LurkerGroupItem {
  chatId: string;
  name: string;
  total: number;
  mine: number;
}

export interface MomentsPostItem {
  tid: string;
  date: string;
  snippet: string;
  likes: number;
  comments: number;
}

export interface MomentsLikerItem {
  chatId: string;
  name: string;
  count: number;
  fullAttendance?: boolean;
}

export interface PersonalReport {
  schemaVersion: string;
  mode: "personal";
  meta: {
    year: number;
    selfName: string;
    generatedAt: string;
    dateRange: { start: string; end: string };
    dataSource: string;
    privacyNote: string;
  };
  overview: {
    totalMessages: number;
    myMessages: number;
    receivedMessages: number;
    myTotalChars: number;
    thesesEquivalent: number;
    novelEquivalent: number;
    activeDays: number;
    avgDailyMine: number;
    chattedFriendsCount: number;
    activeGroupsCount: number;
    longestStreak: { days: number; start: string; end: string };
    peakDay: {
      date: string;
      total: number;
      mine: number;
      topChatName: string;
      topChatId: string;
    } | null;
  };
  monthlyChronicle: MonthlyChronicleItem[];
  circadian: {
    hourly: HourlyPoint[];
    weekday: WeekdayPoint[];
    peakHour: number;
    peakHourLabel: string;
    lateNightMine: number;
    lateNightPct: number;
    lateNightTopFriend: { chatId: string; name: string; count: number } | null;
    latestNightMoment: {
      date: string;
      time: string;
      chatName: string;
      chatId: string;
      isGroup: boolean;
    } | null;
  };
  topFriends: FriendRankItem[];
  topGroups: GroupRankItem[];
  lurkerGroups: LurkerGroupItem[];
  expression: {
    messageTypesMine: Record<string, number>;
    messageTypesTotal: Record<string, number>;
    topEmojis: { tag: string; count: number }[];
    topKeywords: { word: string; count: number }[];
  };
  moments: {
    available: boolean;
    totalPostsInYear: number;
    postsWithLikeRecords: number;
    totalLikesRecorded: number;
    totalCommentsRecorded: number;
    retentionWindow: {
      start: string | null;
      end: string | null;
      isPartial: boolean;
      note: string;
    };
    posts: MomentsPostItem[];
    topLikers: MomentsLikerItem[];
    topCommenters: MomentsLikerItem[];
  };
  persona: {
    archetype: string;
    tagline: string;
    tags: string[];
  };
}

export interface DuoReport {
  schemaVersion: string;
  mode: "duo";
  meta: {
    year: number;
    selfName: string;
    partnerName: string;
    chatId: string;
    generatedAt: string;
    dateRange: { start: string; end: string };
    privacyNote: string;
  };
  overview: {
    totalMessages: number;
    myMessages: number;
    partnerMessages: number;
    myChars: number;
    partnerChars: number;
    activeDays: number;
    avgDaily: number;
    longestStreak: { days: number; start: string; end: string };
    peakDay: { date: string; total: number; mine: number; partner: number };
  };
  monthlyTrend: {
    month: string;
    label: string;
    total: number;
    mine: number;
    partner: number;
  }[];
  dynamics: {
    initiatorMine: number;
    initiatorPartner: number;
    medianReplySecMine: number | null;
    medianReplySecPartner: number | null;
    avgCharsPerTextMine: number;
    avgCharsPerTextPartner: number;
    lateNightMine: number;
    lateNightPartner: number;
    peakHour: number;
    peakHourLabel: string;
    latestNightMoment: {
      date: string;
      time: string;
      sender: "me" | "partner";
    } | null;
  };
  hourly: HourlyPoint[];
  expression: {
    typesMine: Record<string, number>;
    typesPartner: Record<string, number>;
    topEmojis: { tag: string; count: number }[];
    topKeywords: { word: string; count: number }[];
  };
  highlights: { title: string; desc: string }[];
}

export interface GroupMemberEntry {
  rank: number;
  memberId: string;
  name: string;
  isSelf: boolean;
  total: number;
  sharePct: number;
  activeDays: number;
  chars: number;
  lateNightMsgs: number;
  emojiCount: number;
  imageCount: number;
  voiceCount: number;
  peakHourLabel: string;
  topMonth: string;
  title: string;
}

export interface GroupReport {
  schemaVersion: string;
  mode: "group";
  meta: {
    year: number;
    groupName: string;
    chatId: string;
    generatedBy: string;
    generatedAt: string;
    dateRange: { start: string; end: string };
    privacyNote: string;
  };
  overview: {
    totalMessages: number;
    activeMembers: number;
    activeDays: number;
    avgDaily: number;
    peakHour: number;
    peakHourLabel: string;
    lateNightMsgs: number;
    peakDay: { date: string; total: number; topSpeaker: string };
  };
  monthlyTrend: {
    month: string;
    label: string;
    total: number;
    topSpeaker: string;
  }[];
  hourly: HourlyPoint[];
  leaderboard: GroupMemberEntry[];
  awards: { key: string; label: string; name: string; metric: string }[];
  expression: {
    messageTypes: Record<string, number>;
    topEmojis: { tag: string; count: number }[];
    topKeywords: { word: string; count: number }[];
  };
}

export type WrappedReport = PersonalReport | DuoReport | GroupReport;

export interface LocalServerInfo {
  ok: boolean;
  localMode: boolean;
  year: number;
  selfName: string;
  localUrl: string;
  primaryLanUrl: string;
  lanUrls: string[];
  topFriends: { chatId: string; name: string; total: number }[];
  topGroups: { chatId: string; name: string; mine: number; total: number }[];
}
