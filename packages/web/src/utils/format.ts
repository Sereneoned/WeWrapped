export function formatNum(n: number): string {
  return n.toLocaleString("zh-CN");
}

export function formatCompact(n: number): string {
  if (n >= 10000) {
    return `${(n / 10000).toFixed(n >= 100000 ? 1 : 2)}万`;
  }
  return n.toLocaleString("zh-CN");
}

export function formatSeconds(sec: number | null | undefined): string {
  if (sec == null) return "—";
  if (sec < 60) return `${sec} 秒`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分钟`;
}

export function formatDateShort(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${Number(parts[1])}月${Number(parts[2])}日`;
}

const WECHAT_EMOJI_GLYPHS: Record<string, string> = {
  "[旺柴]": "🐶",
  "[捂脸]": "🤦",
  "[破涕为笑]": "😂",
  "[偷笑]": "🤭",
  "[奸笑]": "😏",
  "[呲牙]": "😁",
  "[微笑]": "🙂",
  "[愉快]": "😊",
  "[流泪]": "😭",
  "[泪奔]": "🥹",
  "[笑哭]": "🤣",
  "[爱心]": "❤️",
  "[玫瑰]": "🌹",
  "[好的]": "👌",
  "[强]": "👍",
  "[赞]": "👍",
  "[机智]": "🤓",
  "[吃瓜]": "🍉",
  "[发呆]": "😳",
  "[晕]": "😵",
  "[汗]": "😅",
  "[尴尬]": "😬",
  "[叹气]": "😮‍💨",
  "[裂开]": "🤯",
  "[苦涩]": "🥲",
  "[无语]": "😑",
  "[狗头]": "🐶",
  "[社会社会]": "😎",
  "[抱拳]": "🙏",
  "[加油]": "💪",
  "[庆祝]": "🎉",
  "[烟花]": "🎆",
};

export function emojiGlyph(tag: string): string {
  return WECHAT_EMOJI_GLYPHS[tag] || "✨";
}

export const MSG_TYPE_NAMES: Record<string, string> = {
  text: "文字",
  image: "图片",
  voice: "语音",
  emoji: "表情包",
  video: "视频",
  appmsg: "卡片/链接",
  call: "音视频通话",
  other: "其他",
};
