"""Local privacy-preserving WeChat annual report analytics engine.

Produces strictly aggregated JSON reports (Personal / Duo / Group) with ZERO raw
private message sentences stored in the output payload.
"""

from __future__ import annotations

import hashlib
import math
import re
import sqlite3
import statistics
from collections import Counter, defaultdict
from contextlib import closing
from datetime import datetime, timedelta
from typing import Any

import zstandard as zstd

from .crypto_reader import LocalWeChatReader, readonly_connect

_ZSTD = zstd.ZstdDecompressor()
_SAFE_MSG_TBL_RE = re.compile(r"^Msg_[0-9a-f]{32}$")
_WECHAT_EMOJI_RE = re.compile(r"\[[\u4e00-\u9fffA-Za-z0-9]{1,8}\]")
_URL_RE = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
_CJK_CHUNK_RE = re.compile(r"[\u4e00-\u9fff]{2,}")
_EN_WORD_RE = re.compile(r"\b[A-Za-z][A-Za-z0-9_+-]{2,14}\b")

SYSTEM_USERS = {
    "weixin",
    "filehelper",
    "fmessage",
    "newsapp",
    "mphelper",
    "qqmail",
    "weibo",
    "floatbottle",
    "medianote",
    "notifymessage",
    "qmessage",
    "tmessage",
    "officialaccounts",
    "brandsessionholder",
    "brandservicesessionholder",
    "service_officialaccounts",
    "chatroom_session_box",
    "WeChat",
    "wxid_system",
}

# Common Chinese/chat stopwords so keyword clouds highlight genuinely expressive words
STOPWORDS = {
    "一个", "这个", "那个", "什么", "怎么", "为什么", "不是", "可以", "就是", "还是", "但是",
    "然后", "因为", "所以", "如果", "没有", "已经", "现在", "时候", "觉得", "知道", "一下",
    "一样", "一点", "有点", "今天", "明天", "昨天", "晚上", "早上", "下午", "中午", "刚才",
    "自己", "我们", "你们", "他们", "她们", "大家", "东西", "地方", "问题", "意思", "真的",
    "应该", "可能", "好像", "感觉", "其实", "反正", "不过", "虽然", "而且", "或者", "不要",
    "不能", "不会", "不用", "不错", "不行", "不好", "好的", "哈哈", "哈哈哈", "哈哈哈哈",
    "嗯嗯", "啊啊", "哦哦", "好吧", "好呀", "好滴", "没事", "没关系", "谢谢", "看看", "出来",
    "过来", "过去", "回来", "回去", "上去", "下去", "进来", "进去", "这里", "那里", "这边",
    "那边", "一直", "肯定", "确实", "比较", "非常", "特别", "完全", "直接", "突然", "最后",
    "开始", "准备", "打算", "需要", "想要", "希望", "喜欢", "发现", "看到", "听到", "说话",
    "聊天", "消息", "微信", "手机", "电脑", "视频", "图片", "语音", "表情", "文件", "链接",
    "撤回", "一条", "有人", "很多", "太多", "这么", "那么", "这样", "那样", "多少", "几个",
    "哪里", "哪儿", "谁呀", "干嘛", "搞啥", "还有", "的话", "也是", "都是", "要是", "只是",
    "只有", "只要", "除了", "以及", "并且", "然而", "否则", "于是", "因此", "之前", "之后",
    "以后", "以前", "主要", "一般", "大概", "差不多", "基本上", "其实", "正常", "确实",
    "可以的", "没问题", "好的呢", "好嘞", "收到", "明白", "了解", "知道了", "没事儿",
    "the", "and", "for", "that", "this", "with", "you", "are", "not", "have", "from", "your",
    "http", "https", "com", "www", "html", "xml", "msg", "appmsg", "title", "des", "url",
    "true", "false", "null", "none", "undefined", "png", "jpg", "jpeg", "mp4", "pdf",
}

BAD_FRAGMENT_PREFIXES = (
    "的", "了", "呢", "吗", "吧", "啊", "呀", "嘛", "哦", "嗯", "哈", "啦",
    "我", "你", "他", "她", "它", "这", "那", "不", "没", "很", "太", "最",
    "都", "也", "就", "还", "再", "把", "被", "让", "给", "从", "到", "在",
    "对", "和", "跟", "是", "有", "要", "会", "能", "去", "来", "说", "看",
)
BAD_FRAGMENT_SUFFIXES = (
    "的", "了", "呢", "吗", "吧", "啊", "呀", "嘛", "哦", "嗯", "啦", "着",
    "过", "我", "你", "他", "她", "不", "没", "很", "就", "也", "都", "在",
)

# High-signal everyday / lifestyle / campus / tech / gaming / emotion terms scanned in longer sentences
CURATED_LEXICON_RE = re.compile(
    r"(晚安|早安|早睡|熬夜|失眠|吃饭|干饭|外卖|奶茶|咖啡|火锅|烧烤|宵夜|逛街|散步|电影|音乐|"
    r"回家|回校|回寝|宿舍|图书馆|实验室|教室|上课|下课|考试|复习|作业|论文|答辩|实习|面试|简历|offer|"
    r"加班|开会|项目|代码|服务器|显卡|模型|训练|报错|部署|开源|网盘|插件|接口|数据库|前端|后端|"
    r"王者|原神|瓦罗兰特|吃鸡|开黑|上分|排位|游戏|副本|抽卡|皮肤|动漫|番剧|小说|拍照|旅游|高铁|机票|"
    r"开心|难过|崩溃|焦虑|感动|期待|加油|辛苦|想你|抱抱|哈哈|离谱|逆天|抽象|牛逼|绝了|无语|绷不住|"
    r"救命|好耶|冲冲冲|确实|舒服|完美|稳了|搞定|出发|到了|路上|等你|睡觉|起床|午睡|洗澡|健身|跑步|"
    r"猫猫|小猫|小狗|可爱|好看|帅气|漂亮|礼物|生日|快乐|新年|放假|周末|周五|周一|天气|下雨|好冷|好热|"
    r"微信|抖音|小红书|哔哩哔哩|淘宝|拼多多|京东|美团|支付宝|红包|转账|请客|代充)"
)

# Recognizable WeChat built-in emoji names (exclude noise like [图片], [语音], [动画表情])
IGNORED_BRACKET_TAGS = {
    "[图片]", "[语音]", "[视频]", "[动画表情]", "[表情]", "[文件]", "[链接]", "[位置]",
    "[名片]", "[通话]", "[红包]", "[转账]", "[拍一拍]", "[合并转发]", "[引用]",
}

MSG_TYPE_BUCKETS = {
    1: "text",
    3: "image",
    34: "voice",
    43: "video",
    47: "emoji",
    49: "appmsg",
    50: "call",
}


def _decompress(content: Any, ct: Any) -> str:
    if content is None:
        return ""
    if ct == 4 and isinstance(content, bytes):
        try:
            return _ZSTD.decompress(content).decode("utf-8", errors="replace")
        except Exception:
            return ""
    if isinstance(content, bytes):
        return content.decode("utf-8", errors="replace")
    return str(content)


def _strip_group_prefix(text: str) -> str:
    """In WeChat group tables, non-self rows often start with 'wxid_xxx:\\n<content>'."""
    if not text:
        return ""
    idx = text.find(":\n")
    if 0 < idx < 64:
        prefix = text[:idx]
        if re.fullmatch(r"[A-Za-z0-9_@.-]+", prefix):
            return text[idx + 2 :]
    return text


def _is_system_or_bot(uid: str, display_name: str = "") -> bool:
    if not uid:
        return True
    if uid in SYSTEM_USERS or uid.startswith(("gh_", "fake_", "opencustomerservice")):
        return True
    # Filter obvious commercial coupon/service bots on openim with zero user replies later as well
    if "@openim" in uid and any(k in display_name for k in ("福利君", "小助手", "客服", "旗舰店", "官方")):
        return True
    return False


def _extract_tokens(text: str, emoji_counter: Counter[str], word_counter: Counter[str]) -> int:
    """Extract emoji tags & clean single-word tokens; return visible character count."""
    if not text:
        return 0
    if text.startswith("<") and ("<msg>" in text[:80] or "<appmsg" in text[:120]):
        return 0
    cleaned = _URL_RE.sub(" ", text).strip()
    if not cleaned:
        return 0

    for em in _WECHAT_EMOJI_RE.findall(cleaned):
        if em not in IGNORED_BRACKET_TAGS:
            emoji_counter[em] += 1

    plain = _WECHAT_EMOJI_RE.sub(" ", cleaned)
    char_len = len(re.sub(r"\s+", "", plain))

    # Extract clean Chinese phrases:
    # 1) Standalone 2-4 char clauses (natural conversational phrases/catchphrases)
    # 2) Curated high-signal Chinese vocabulary inside longer sentences (no blind 2-char chopping!)
    for chunk in _CJK_CHUNK_RE.findall(plain):
        clen = len(chunk)
        if 2 <= clen <= 4:
            if (
                chunk not in STOPWORDS
                and not chunk.startswith(BAD_FRAGMENT_PREFIXES)
                and not chunk.endswith(BAD_FRAGMENT_SUFFIXES)
                and len(set(chunk)) > 1
            ):
                word_counter[chunk] += 1
        elif clen > 4:
            for hit in CURATED_LEXICON_RE.findall(chunk):
                if hit not in STOPWORDS:
                    word_counter[hit] += 1

    for ew in _EN_WORD_RE.findall(plain):
        low = ew.lower()
        if low not in STOPWORDS:
            word_counter[ew if ew.isupper() and len(ew) <= 6 else low] += 1

    return char_len


def _compute_longest_streak(dates: set[str]) -> tuple[int, str, str]:
    if not dates:
        return 0, "", ""
    parsed = sorted(datetime.strptime(d, "%Y-%m-%d").date() for d in dates)
    best_len = 1
    best_start = best_end = parsed[0]
    cur_len = 1
    cur_start = parsed[0]
    for i in range(1, len(parsed)):
        if (parsed[i] - parsed[i - 1]).days == 1:
            cur_len += 1
            if cur_len > best_len:
                best_len = cur_len
                best_start = cur_start
                best_end = parsed[i]
        else:
            cur_len = 1
            cur_start = parsed[i]
    return best_len, best_start.isoformat(), best_end.isoformat()


def _format_hour_label(h: int) -> str:
    return f"{h:02d}:00"


def _top_clean_keywords(counter: Counter[str], limit: int = 24) -> list[dict[str, Any]]:
    # Remove noisy single-use or repeated-char fragments
    items = [
        {"word": w, "count": c}
        for w, c in counter.most_common(limit * 3)
        if c >= 3 and len(w) >= 2 and len(set(w)) > 1
    ]
    return items[:limit]


class WeWrappedAnalyzer:
    """Computes Personal, Duo, and Group annual reports directly from local WeChat 4.x DBs."""

    def __init__(self, reader: LocalWeChatReader) -> None:
        self.reader = reader
        self.self_uid = reader.self_uid
        self.names, self.contacts_meta = self._load_contacts()
        self.self_name = self.names.get(self.self_uid) or self.self_uid

    def _load_contacts(self) -> tuple[dict[str, str], dict[str, dict[str, Any]]]:
        p = self.reader.get_db("contact/contact.db")
        if not p:
            return {}, {}
        names: dict[str, str] = {}
        meta: dict[str, dict[str, Any]] = {}
        with closing(readonly_connect(p)) as conn:
            for uname, nick, remark, alias in conn.execute(
                "SELECT username, nick_name, remark, alias FROM contact"
            ).fetchall():
                disp = remark or nick or uname
                names[uname] = disp
                meta[uname] = {
                    "chatId": uname,
                    "name": disp,
                    "nickName": nick or "",
                    "remark": remark or "",
                    "isGroup": "@chatroom" in uname,
                }
        return names, meta

    def display_name(self, uid: str, fallback: str = "") -> str:
        if uid == self.self_uid:
            return self.self_name
        return self.names.get(uid) or fallback or uid

    def _year_bounds(self, year: int) -> tuple[int, int]:
        start = int(datetime(year, 1, 1, 0, 0, 0).timestamp())
        end = int(datetime(year, 12, 31, 23, 59, 59).timestamp())
        return start, end

    def _build_md5_map(self, extra_users: list[str] | None = None) -> dict[str, str]:
        m: dict[str, str] = {}
        for u in self.names:
            m[f"Msg_{hashlib.md5(u.encode('utf-8')).hexdigest()}"] = u
        if extra_users:
            for u in extra_users:
                if u:
                    m[f"Msg_{hashlib.md5(u.encode('utf-8')).hexdigest()}"] = u
        return m

    def _extract_moments_stats(self, year: int) -> dict[str, Any]:
        sns_path = self.reader.get_db("sns/sns.db")
        start_ts, end_ts = self._year_bounds(year)
        empty = {
            "available": False,
            "totalPostsInYear": 0,
            "postsWithLikeRecords": 0,
            "totalLikesRecorded": 0,
            "totalCommentsRecorded": 0,
            "retentionWindow": {"start": None, "end": None, "isPartial": True, "note": "本地未找到朋友圈数据库"},
            "posts": [],
            "topLikers": [],
            "topCommenters": [],
        }
        if not sns_path:
            return empty

        with closing(readonly_connect(sns_path)) as conn:
            # Map tid -> (author, create_time, snippet)
            tid_map: dict[Any, tuple[str, int, str]] = {}
            my_posts_year: list[dict[str, Any]] = []
            try:
                rows = conn.execute("SELECT tid, user_name, content FROM SnsTimeLine").fetchall()
            except sqlite3.Error:
                return empty

            for tid, author, xml in rows:
                m_ct = re.search(r"<createTime>(\d+)</createTime>", xml or "")
                ct = int(m_ct.group(1)) if m_ct else 0
                m_desc = re.search(r"<contentDesc>(.*?)</contentDesc>", xml or "", re.S)
                raw_desc = (m_desc.group(1).strip() if m_desc else "")
                clean_desc = re.sub(r"\s+", " ", raw_desc)[:36]
                tid_map[tid] = (author, ct, clean_desc)
                if author == self.self_uid and start_ts <= ct <= end_ts:
                    my_posts_year.append({
                        "tid": str(tid),
                        "date": datetime.fromtimestamp(ct).strftime("%Y-%m-%d"),
                        "timestamp": ct,
                        "snippet": clean_desc or "(图片/视频动态)",
                        "likes": 0,
                        "comments": 0,
                    })

            my_posts_year.sort(key=lambda x: x["timestamp"])
            post_by_tid = {p["tid"]: p for p in my_posts_year}

            # Locate SnsMessage* notification table dynamically
            msg_tables = [
                r[0]
                for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'SnsMessage%'").fetchall()
            ]
            msg_table = None
            for cand in ("SnsMessage_tmp3", "SnsMessage"):
                if cand in msg_tables:
                    msg_table = cand
                    break
            if not msg_table and msg_tables:
                msg_table = msg_tables[0]

            my_post_likes: Counter[tuple[str, str]] = Counter()
            my_post_comments: Counter[tuple[str, str]] = Counter()
            seen_like_pairs: set[tuple[Any, str]] = set()
            min_notif_ts: int | None = None
            max_notif_ts: int | None = None
            total_likes = 0
            total_comments = 0

            if msg_table:
                try:
                    notifs = conn.execute(
                        f'SELECT create_time, type, feed_id, from_username, from_nickname, del_status FROM "{msg_table}" ORDER BY create_time ASC'
                    ).fetchall()
                except sqlite3.Error:
                    notifs = []

                for ct, tp, fid, fuid, fnick, del_st in notifs:
                    if ct and start_ts <= ct <= end_ts:
                        min_notif_ts = ct if min_notif_ts is None else min(min_notif_ts, ct)
                        max_notif_ts = ct if max_notif_ts is None else max(max_notif_ts, ct)
                    if del_st != 0 or not fuid or fuid == self.self_uid:
                        continue
                    info = tid_map.get(fid)
                    if not info or info[0] != self.self_uid:
                        continue
                    post_ct = info[1]
                    if not (start_ts <= post_ct <= end_ts):
                        continue

                    fid_str = str(fid)
                    if tp == 1:
                        if (fid, fuid) not in seen_like_pairs:
                            seen_like_pairs.add((fid, fuid))
                            my_post_likes[(fuid, self.display_name(fuid, fnick or ""))] += 1
                            total_likes += 1
                            if fid_str in post_by_tid:
                                post_by_tid[fid_str]["likes"] += 1
                    elif tp == 2:
                        my_post_comments[(fuid, self.display_name(fuid, fnick or ""))] += 1
                        total_comments += 1
                        if fid_str in post_by_tid:
                            post_by_tid[fid_str]["comments"] += 1

            posts_with_likes = sum(1 for p in my_posts_year if p["likes"] > 0)
            win_start = datetime.fromtimestamp(min_notif_ts).strftime("%Y-%m-%d") if min_notif_ts else None
            win_end = datetime.fromtimestamp(max_notif_ts).strftime("%Y-%m-%d") if max_notif_ts else None
            is_partial = bool(min_notif_ts and min_notif_ts > start_ts + 7 * 86400)
            note = (
                f"PC 端微信仅在本地保留 {win_start} 至 {win_end} 的朋友圈点赞提醒（更早月份的点赞明细未落盘），已严格剔除共同好友动态干扰。"
                if is_partial and win_start
                else "基于本地朋友圈时间线与通知记录严格统计（仅计本人原创动态获赞）。"
            )

            return {
                "available": True,
                "totalPostsInYear": len(my_posts_year),
                "postsWithLikeRecords": posts_with_likes,
                "totalLikesRecorded": total_likes,
                "totalCommentsRecorded": total_comments,
                "retentionWindow": {
                    "start": win_start,
                    "end": win_end,
                    "isPartial": is_partial,
                    "note": note,
                },
                "posts": [{k: v for k, v in p.items() if k != "timestamp"} for p in my_posts_year],
                "topLikers": [
                    {
                        "chatId": uid,
                        "name": name,
                        "count": cnt,
                        "fullAttendance": posts_with_likes > 0 and cnt >= posts_with_likes,
                    }
                    for (uid, name), cnt in my_post_likes.most_common(12)
                ],
                "topCommenters": [
                    {"chatId": uid, "name": name, "count": cnt}
                    for (uid, name), cnt in my_post_comments.most_common(8)
                ],
            }

    def _compute_persona(
        self,
        total_msgs: int,
        my_msgs: int,
        my_chars: int,
        peak_hour: int,
        late_night_ratio: float,
        top_friend: dict[str, Any] | None,
        top_group: dict[str, Any] | None,
        msg_types_mine: dict[str, int],
    ) -> dict[str, Any]:
        if late_night_ratio >= 0.14 or peak_hour in (0, 1, 2, 3):
            archetype = "深夜信号塔"
            tagline = "白天的忙碌只是背景音，零点之后才是你真正打开话匣子的主场。"
        elif peak_hour >= 21:
            archetype = "夜航倾听者"
            tagline = "一天收尾时的晚风里，藏着你最真诚、最绵长的对话。"
        elif my_msgs >= 20000:
            archetype = "高能社交永动机"
            tagline = "从私聊到群聊全面开花，你的指尖几乎没停过。"
        elif top_friend and top_friend["total"] / max(total_msgs, 1) >= 0.15:
            archetype = "深情专注派"
            tagline = "热闹是大家的，但你把最滚烫的倾诉欲留给了最特别的那个人。"
        else:
            archetype = "松弛感联络官"
            tagline = "不内耗、不硬聊，只在同频的频道里发出最舒服的频率。"

        tags: list[str] = []
        if late_night_ratio >= 0.10:
            tags.append("凌晨守夜人")
        if msg_types_mine.get("voice", 0) >= 300:
            tags.append("语音播客主")
        if msg_types_mine.get("emoji", 0) >= 600:
            tags.append("表情包艺术家")
        if my_chars >= 200_000:
            tags.append("十万字高产作家")
        if top_group and top_group["mine"] >= 1000:
            tags.append("核心群聊灵魂")
        while len(tags) < 3:
            for fb in ("长情陪伴", "情绪稳定", "高能回复"):
                if fb not in tags:
                    tags.append(fb)
                    break

        return {
            "archetype": archetype,
            "tagline": tagline,
            "tags": tags[:4],
        }

    def generate_personal_report(self, year: int = 2026) -> dict[str, Any]:
        start_ts, end_ts = self._year_bounds(year)
        md5_map = self._build_md5_map()

        min_ts: int | None = None
        max_ts: int | None = None

        active_days: set[str] = set()
        daily_total: Counter[str] = Counter()
        daily_mine: Counter[str] = Counter()
        daily_chat_counts: dict[str, Counter[str]] = defaultdict(Counter)

        month_total: Counter[str] = Counter()
        month_mine: Counter[str] = Counter()
        dm_month_total: dict[str, Counter[str]] = defaultdict(Counter)
        dm_month_mine: dict[str, Counter[str]] = defaultdict(Counter)
        grp_month_mine: dict[str, Counter[str]] = defaultdict(Counter)
        grp_month_total: dict[str, Counter[str]] = defaultdict(Counter)

        hourly_total = [0] * 24
        hourly_mine = [0] * 24
        weekday_total = [0] * 7
        weekday_mine = [0] * 7

        msg_types_total: Counter[str] = Counter()
        msg_types_mine: Counter[str] = Counter()

        # Per-DM deep stats
        dm_total: Counter[str] = Counter()
        dm_mine: Counter[str] = Counter()
        dm_chars_mine: Counter[str] = Counter()
        dm_days: dict[str, set[str]] = defaultdict(set)
        dm_late_night: Counter[str] = Counter()
        dm_reply_mine: dict[str, list[int]] = defaultdict(list)
        dm_reply_theirs: dict[str, list[int]] = defaultdict(list)

        # Per-Group stats
        grp_total: Counter[str] = Counter()
        grp_mine: Counter[str] = Counter()
        grp_days: dict[str, set[str]] = defaultdict(set)

        my_total_chars = 0
        emoji_counter: Counter[str] = Counter()
        word_counter: Counter[str] = Counter()

        latest_night: dict[str, Any] | None = None  # Closest to 04:59:59 AM in [00:00, 05:00)
        latest_night_score = -1

        for rel in self.reader.message_db_keys():
            db_path = self.reader.get_db(rel)
            if not db_path:
                continue
            with closing(readonly_connect(db_path)) as conn:
                id_to_user = {r[0]: r[1] for r in conn.execute("SELECT rowid, user_name FROM Name2Id").fetchall()}
                for u in id_to_user.values():
                    if u:
                        md5_map[f"Msg_{hashlib.md5(u.encode('utf-8')).hexdigest()}"] = u
                self_sender_ids = {rid for rid, u in id_to_user.items() if u == self.self_uid}

                tables = [
                    r[0]
                    for r in conn.execute(
                        "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'Msg_%'"
                    ).fetchall()
                    if _SAFE_MSG_TBL_RE.fullmatch(r[0])
                ]

                for tbl in tables:
                    cid = md5_map.get(tbl, tbl)
                    disp = self.display_name(cid)
                    if cid == self.self_uid or _is_system_or_bot(cid, disp):
                        continue
                    is_grp = "@chatroom" in cid
                    rows = conn.execute(
                        f"SELECT create_time, real_sender_id, (local_type & 0xFFFFFFFF), message_content, WCDB_CT_message_content "
                        f"FROM [{tbl}] WHERE create_time >= ? AND create_time <= ? ORDER BY create_time ASC",
                        (start_ts, end_ts),
                    ).fetchall()
                    if not rows:
                        continue

                    prev_ts = None
                    prev_is_mine = None

                    for ct, sid, bt, raw_content, comp_type in rows:
                        if bt in (10000, 10002):
                            continue
                        min_ts = ct if min_ts is None else min(min_ts, ct)
                        max_ts = ct if max_ts is None else max(max_ts, ct)

                        dt = datetime.fromtimestamp(ct)
                        ym = dt.strftime("%Y-%m")
                        day_str = dt.strftime("%Y-%m-%d")
                        hr = dt.hour
                        wd = dt.weekday()
                        is_mine = sid in self_sender_ids
                        bucket = MSG_TYPE_BUCKETS.get(bt, "other")

                        # Count activity (for muted giant groups where user never speaks, don't pollute personal circadian/daily totals unless user spoke or it's DM)
                        if not is_grp or is_mine:
                            active_days.add(day_str)
                            daily_total[day_str] += 1
                            daily_chat_counts[day_str][cid] += 1
                            month_total[ym] += 1
                            hourly_total[hr] += 1
                            weekday_total[wd] += 1
                            msg_types_total[bucket] += 1

                        if is_mine:
                            daily_mine[day_str] += 1
                            month_mine[ym] += 1
                            hourly_mine[hr] += 1
                            weekday_mine[wd] += 1
                            msg_types_mine[bucket] += 1

                            if bt == 1:
                                txt = _decompress(raw_content, comp_type)
                                if is_grp:
                                    txt = _strip_group_prefix(txt)
                                clen = _extract_tokens(txt, emoji_counter, word_counter)
                                my_total_chars += clen
                                if not is_grp:
                                    dm_chars_mine[cid] += clen

                            if 0 <= hr < 5:
                                sec_after_mid = hr * 3600 + dt.minute * 60 + dt.second
                                if sec_after_mid > latest_night_score:
                                    latest_night_score = sec_after_mid
                                    latest_night = {
                                        "date": day_str,
                                        "time": dt.strftime("%H:%M"),
                                        "chatName": disp,
                                        "chatId": cid,
                                        "isGroup": is_grp,
                                    }

                        if is_grp:
                            grp_total[cid] += 1
                            grp_month_total[ym][cid] += 1
                            if is_mine:
                                grp_mine[cid] += 1
                                grp_month_mine[ym][cid] += 1
                                grp_days[cid].add(day_str)
                        else:
                            dm_total[cid] += 1
                            dm_month_total[ym][cid] += 1
                            dm_days[cid].add(day_str)
                            if 0 <= hr < 5:
                                dm_late_night[cid] += 1
                            if is_mine:
                                dm_mine[cid] += 1
                                dm_month_mine[ym][cid] += 1

                            # Reply latency (within 2 hours)
                            if prev_ts is not None and prev_is_mine is not None and prev_is_mine != is_mine:
                                gap = ct - prev_ts
                                if 1 <= gap <= 7200:
                                    if is_mine:
                                        dm_reply_mine[cid].append(gap)
                                    else:
                                        dm_reply_theirs[cid].append(gap)
                            prev_ts = ct
                            prev_is_mine = is_mine

        # Filter out one-way notification/bot openim accounts where user sent 0 messages and total > 50
        bot_cids = {
            cid for cid, tot in dm_total.items()
            if "@openim" in cid and dm_mine[cid] == 0 and tot >= 20
        }
        for cid in bot_cids:
            dm_total.pop(cid, None)
            dm_mine.pop(cid, None)
            for ym in list(dm_month_total.keys()):
                dm_month_total[ym].pop(cid, None)
                dm_month_mine[ym].pop(cid, None)

        total_dm_and_my_group = sum(month_total.values())
        total_mine = sum(month_mine.values())
        streak_len, streak_start, streak_end = _compute_longest_streak(active_days)

        peak_day_entry = None
        if daily_total:
            pday, ptot = daily_total.most_common(1)[0]
            top_cid = daily_chat_counts[pday].most_common(1)[0][0] if daily_chat_counts[pday] else ""
            peak_day_entry = {
                "date": pday,
                "total": ptot,
                "mine": daily_mine[pday],
                "topChatName": self.display_name(top_cid) if top_cid else "",
                "topChatId": top_cid,
            }

        # Monthly chronicle (always 12 months)
        months_list = [f"{year}-{m:02d}" for m in range(1, 13)]
        monthly_chronicle = []
        for ym in months_list:
            dm_top3 = [
                {
                    "chatId": cid,
                    "name": self.display_name(cid),
                    "total": cnt,
                    "mine": dm_month_mine[ym][cid],
                }
                for cid, cnt in dm_month_total[ym].most_common(3)
            ]
            grp_top3 = [
                {
                    "chatId": cid,
                    "name": self.display_name(cid),
                    "mine": cnt,
                    "total": grp_month_total[ym][cid],
                }
                for cid, cnt in grp_month_mine[ym].most_common(3)
            ]
            monthly_chronicle.append({
                "month": ym,
                "label": f"{int(ym.split('-')[1])}月",
                "totalMessages": month_total[ym],
                "myMessages": month_mine[ym],
                "dmTop3": dm_top3,
                "groupTop3": grp_top3,
            })

        # Top friends
        top_friends = []
        for rank, (cid, tot) in enumerate(dm_total.most_common(12), start=1):
            mine = dm_mine[cid]
            theirs = tot - mine
            peak_m = max(months_list, key=lambda m: dm_month_total[m][cid])
            med_mine = int(statistics.median(dm_reply_mine[cid])) if dm_reply_mine[cid] else None
            med_theirs = int(statistics.median(dm_reply_theirs[cid])) if dm_reply_theirs[cid] else None
            # Compute fun badge
            if rank == 1:
                badge = "年度之最"
            elif dm_late_night[cid] >= 150:
                badge = "深夜搭子"
            elif len(dm_days[cid]) >= 180:
                badge = "全年常驻"
            elif med_theirs is not None and med_theirs <= 60:
                badge = "秒回铁杆"
            else:
                badge = f"{int(peak_m.split('-')[1])}月高光"
            top_friends.append({
                "rank": rank,
                "chatId": cid,
                "name": self.display_name(cid),
                "total": tot,
                "mine": mine,
                "theirs": theirs,
                "activeDays": len(dm_days[cid]),
                "lateNightMsgs": dm_late_night[cid],
                "myChars": dm_chars_mine[cid],
                "peakMonth": peak_m,
                "medianReplySecMine": med_mine,
                "medianReplySecTheirs": med_theirs,
                "badge": badge,
            })

        # Top groups (by user's own messages)
        top_groups = []
        for rank, (cid, mine) in enumerate(grp_mine.most_common(10), start=1):
            gtot = grp_total[cid]
            peak_m = max(months_list, key=lambda m: grp_month_mine[m][cid])
            top_groups.append({
                "rank": rank,
                "chatId": cid,
                "name": self.display_name(cid),
                "mine": mine,
                "total": gtot,
                "sharePct": round(mine / max(gtot, 1) * 100, 1),
                "activeDays": len(grp_days[cid]),
                "peakMonth": peak_m,
            })

        # Lurker groups easter egg (high total traffic, <= 3 messages from user)
        lurker_groups = []
        for cid, gtot in grp_total.most_common(25):
            if gtot >= 1000 and grp_mine[cid] <= 3:
                lurker_groups.append({
                    "chatId": cid,
                    "name": self.display_name(cid),
                    "total": gtot,
                    "mine": grp_mine[cid],
                })
            if len(lurker_groups) >= 3:
                break

        peak_hour = max(range(24), key=lambda h: hourly_mine[h]) if any(hourly_mine) else 22
        late_night_mine = sum(hourly_mine[0:5])
        late_night_ratio = late_night_mine / max(total_mine, 1)
        late_night_friend_entry = None
        if dm_late_night:
            lcid, lcnt = dm_late_night.most_common(1)[0]
            late_night_friend_entry = {
                "chatId": lcid,
                "name": self.display_name(lcid),
                "count": lcnt,
            }

        moments = self._extract_moments_stats(year)
        persona = self._compute_persona(
            total_dm_and_my_group,
            total_mine,
            my_total_chars,
            peak_hour,
            late_night_ratio,
            top_friends[0] if top_friends else None,
            top_groups[0] if top_groups else None,
            dict(msg_types_mine),
        )

        # Book equivalent: 《三体》第一部约 20 万字 / 本科毕业论文约 1.5 万字
        theses_eq = round(my_total_chars / 15_000, 1)
        novel_eq = round(my_total_chars / 200_000, 2)

        return {
            "schemaVersion": "1.0",
            "mode": "personal",
            "meta": {
                "year": year,
                "selfName": self.self_name,
                "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "dateRange": {
                    "start": datetime.fromtimestamp(min_ts).strftime("%Y-%m-%d") if min_ts else f"{year}-01-01",
                    "end": datetime.fromtimestamp(max_ts).strftime("%Y-%m-%d") if max_ts else f"{year}-12-31",
                },
                "dataSource": "WeChat 4.x Local (Read-Only)",
                "privacyNote": "所有分析均在本地完成，此报告仅含聚合统计数字，不包含任何原始聊天记录。",
            },
            "overview": {
                "totalMessages": total_dm_and_my_group,
                "myMessages": total_mine,
                "receivedMessages": max(total_dm_and_my_group - total_mine, 0),
                "myTotalChars": my_total_chars,
                "thesesEquivalent": theses_eq,
                "novelEquivalent": novel_eq,
                "activeDays": len(active_days),
                "avgDailyMine": round(total_mine / max(len(active_days), 1), 1),
                "chattedFriendsCount": len(dm_total),
                "activeGroupsCount": len(grp_mine),
                "longestStreak": {
                    "days": streak_len,
                    "start": streak_start,
                    "end": streak_end,
                },
                "peakDay": peak_day_entry,
            },
            "monthlyChronicle": monthly_chronicle,
            "circadian": {
                "hourly": [
                    {"hour": h, "label": _format_hour_label(h), "total": hourly_total[h], "mine": hourly_mine[h]}
                    for h in range(24)
                ],
                "weekday": [
                    {"day": lbl, "total": weekday_total[i], "mine": weekday_mine[i]}
                    for i, lbl in enumerate(("周一", "周二", "周三", "周四", "周五", "周六", "周日"))
                ],
                "peakHour": peak_hour,
                "peakHourLabel": _format_hour_label(peak_hour),
                "lateNightMine": late_night_mine,
                "lateNightPct": round(late_night_ratio * 100, 1),
                "lateNightTopFriend": late_night_friend_entry,
                "latestNightMoment": latest_night,
            },
            "topFriends": top_friends,
            "topGroups": top_groups,
            "lurkerGroups": lurker_groups,
            "expression": {
                "messageTypesMine": {
                    k: msg_types_mine.get(k, 0)
                    for k in ("text", "image", "voice", "emoji", "video", "appmsg", "call", "other")
                },
                "messageTypesTotal": {
                    k: msg_types_total.get(k, 0)
                    for k in ("text", "image", "voice", "emoji", "video", "appmsg", "call", "other")
                },
                "topEmojis": [{"tag": k, "count": v} for k, v in emoji_counter.most_common(12)],
                "topKeywords": _top_clean_keywords(word_counter, 24),
            },
            "moments": moments,
            "persona": persona,
        }

    def resolve_chat(self, query: str) -> tuple[str, str]:
        q = (query or "").strip()
        if q in self.names:
            return q, self.names[q]
        ql = q.lower()
        for uid, disp in self.names.items():
            if disp.lower() == ql:
                return uid, disp
        for uid, disp in self.names.items():
            if ql in disp.lower():
                return uid, disp
        raise ValueError(f"未找到匹配的联系人或群聊: {query}")

    def generate_duo_report(self, chat_query: str, year: int = 2026) -> dict[str, Any]:
        cid, partner_name = self.resolve_chat(chat_query)
        if "@chatroom" in cid:
            raise ValueError(f"{partner_name} 是群聊，请使用群聊年度报告模式。")

        start_ts, end_ts = self._year_bounds(year)
        target_tbl = f"Msg_{hashlib.md5(cid.encode('utf-8')).hexdigest()}"

        rows_all: list[tuple[int, bool, int, str]] = []
        for rel in self.reader.message_db_keys():
            db_path = self.reader.get_db(rel)
            if not db_path:
                continue
            with closing(readonly_connect(db_path)) as conn:
                exists = conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (target_tbl,)
                ).fetchone()
                if not exists:
                    continue
                id_to_user = {r[0]: r[1] for r in conn.execute("SELECT rowid, user_name FROM Name2Id").fetchall()}
                self_ids = {rid for rid, u in id_to_user.items() if u == self.self_uid}
                fetched = conn.execute(
                    f"SELECT create_time, real_sender_id, (local_type & 0xFFFFFFFF), message_content, WCDB_CT_message_content "
                    f"FROM [{target_tbl}] WHERE create_time >= ? AND create_time <= ? ORDER BY create_time ASC",
                    (start_ts, end_ts),
                ).fetchall()
                for ct, sid, bt, rc, comp in fetched:
                    if bt in (10000, 10002):
                        continue
                    txt = _decompress(rc, comp) if bt == 1 else ""
                    rows_all.append((ct, sid in self_ids, bt, txt))

        rows_all.sort(key=lambda r: r[0])
        if not rows_all:
            raise ValueError(f"在 {year} 年未找到与 {partner_name} 的聊天记录。")

        active_days: set[str] = set()
        daily_tot: Counter[str] = Counter()
        daily_mine: Counter[str] = Counter()
        month_mine: Counter[str] = Counter()
        month_theirs: Counter[str] = Counter()
        hourly_mine = [0] * 24
        hourly_theirs = [0] * 24
        types_mine: Counter[str] = Counter()
        types_theirs: Counter[str] = Counter()

        my_chars = 0
        their_chars = 0
        my_text_cnt = 0
        their_text_cnt = 0
        emoji_counter: Counter[str] = Counter()
        word_counter: Counter[str] = Counter()

        init_mine = 0
        init_theirs = 0
        reply_mine: list[int] = []
        reply_theirs: list[int] = []
        late_night_mine = 0
        late_night_theirs = 0
        latest_night_score = -1
        latest_night = None

        prev_ts: int | None = None
        prev_mine: bool | None = None

        for ct, is_mine, bt, txt in rows_all:
            dt = datetime.fromtimestamp(ct)
            day = dt.strftime("%Y-%m-%d")
            ym = dt.strftime("%Y-%m")
            hr = dt.hour
            bucket = MSG_TYPE_BUCKETS.get(bt, "other")

            active_days.add(day)
            daily_tot[day] += 1
            if is_mine:
                daily_mine[day] += 1
                month_mine[ym] += 1
                hourly_mine[hr] += 1
                types_mine[bucket] += 1
            else:
                month_theirs[ym] += 1
                hourly_theirs[hr] += 1
                types_theirs[bucket] += 1

            if bt == 1:
                clen = _extract_tokens(txt, emoji_counter, word_counter)
                if is_mine:
                    my_chars += clen
                    my_text_cnt += 1
                else:
                    their_chars += clen
                    their_text_cnt += 1

            if 0 <= hr < 5:
                if is_mine:
                    late_night_mine += 1
                else:
                    late_night_theirs += 1
                sec_after = hr * 3600 + dt.minute * 60 + dt.second
                if sec_after > latest_night_score:
                    latest_night_score = sec_after
                    latest_night = {
                        "date": day,
                        "time": dt.strftime("%H:%M"),
                        "sender": "me" if is_mine else "partner",
                    }

            if prev_ts is None or (ct - prev_ts) >= 3 * 3600:
                if is_mine:
                    init_mine += 1
                else:
                    init_theirs += 1
            elif prev_mine is not None and prev_mine != is_mine:
                gap = ct - prev_ts
                if 1 <= gap <= 7200:
                    if is_mine:
                        reply_mine.append(gap)
                    else:
                        reply_theirs.append(gap)

            prev_ts = ct
            prev_mine = is_mine

        total = len(rows_all)
        mine_tot = sum(month_mine.values())
        theirs_tot = total - mine_tot
        streak_len, streak_start, streak_end = _compute_longest_streak(active_days)
        pday, ptot = daily_tot.most_common(1)[0]
        months_list = [f"{year}-{m:02d}" for m in range(1, 13)]
        peak_hour = max(range(24), key=lambda h: hourly_mine[h] + hourly_theirs[h])
        med_mine = int(statistics.median(reply_mine)) if reply_mine else None
        med_theirs = int(statistics.median(reply_theirs)) if reply_theirs else None

        highlights: list[dict[str, str]] = []
        if init_mine > init_theirs * 1.15:
            highlights.append({"title": "破冰主力", "desc": f"全年 {init_mine + init_theirs} 次重新开场里，有 {round(init_mine / max(init_mine + init_theirs, 1) * 100)}% 是你先敲门"})
        elif init_theirs > init_mine * 1.15:
            highlights.append({"title": "被偏爱的开场", "desc": f"TA 主动开启了 {round(init_theirs / max(init_mine + init_theirs, 1) * 100)}% 的对话，总惦记着找你"})
        else:
            highlights.append({"title": "双向奔赴", "desc": f"你开场 {init_mine} 次，TA 开场 {init_theirs} 次，默契几乎五五开"})

        if med_mine is not None and med_theirs is not None:
            faster = "你" if med_mine <= med_theirs else "TA"
            highlights.append({"title": "回复节奏", "desc": f"你的中位回复 {med_mine} 秒，TA 是 {med_theirs} 秒（{faster}手速更快）"})

        if late_night_mine + late_night_theirs >= 80:
            highlights.append({"title": "深夜同频", "desc": f"零点到凌晨五点，你们一共互相陪伴了 {late_night_mine + late_night_theirs:,} 条消息"})

        if streak_len >= 14:
            highlights.append({"title": "不断联纪录", "desc": f"你们曾连续 {streak_len} 天每天都有对话（{streak_start[5:]} → {streak_end[5:]}）"})

        return {
            "schemaVersion": "1.0",
            "mode": "duo",
            "meta": {
                "year": year,
                "selfName": self.self_name,
                "partnerName": partner_name,
                "chatId": cid,
                "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "dateRange": {
                    "start": datetime.fromtimestamp(rows_all[0][0]).strftime("%Y-%m-%d"),
                    "end": datetime.fromtimestamp(rows_all[-1][0]).strftime("%Y-%m-%d"),
                },
                "privacyNote": "仅包含双人聚合统计指标，不含任何聊天原文。",
            },
            "overview": {
                "totalMessages": total,
                "myMessages": mine_tot,
                "partnerMessages": theirs_tot,
                "myChars": my_chars,
                "partnerChars": their_chars,
                "activeDays": len(active_days),
                "avgDaily": round(total / max(len(active_days), 1), 1),
                "longestStreak": {"days": streak_len, "start": streak_start, "end": streak_end},
                "peakDay": {
                    "date": pday,
                    "total": ptot,
                    "mine": daily_mine[pday],
                    "partner": ptot - daily_mine[pday],
                },
            },
            "monthlyTrend": [
                {
                    "month": ym,
                    "label": f"{int(ym.split('-')[1])}月",
                    "total": month_mine[ym] + month_theirs[ym],
                    "mine": month_mine[ym],
                    "partner": month_theirs[ym],
                }
                for ym in months_list
            ],
            "dynamics": {
                "initiatorMine": init_mine,
                "initiatorPartner": init_theirs,
                "medianReplySecMine": med_mine,
                "medianReplySecPartner": med_theirs,
                "avgCharsPerTextMine": round(my_chars / max(my_text_cnt, 1), 1),
                "avgCharsPerTextPartner": round(their_chars / max(their_text_cnt, 1), 1),
                "lateNightMine": late_night_mine,
                "lateNightPartner": late_night_theirs,
                "peakHour": peak_hour,
                "peakHourLabel": _format_hour_label(peak_hour),
                "latestNightMoment": latest_night,
            },
            "hourly": [
                {
                    "hour": h,
                    "label": _format_hour_label(h),
                    "mine": hourly_mine[h],
                    "partner": hourly_theirs[h],
                    "total": hourly_mine[h] + hourly_theirs[h],
                }
                for h in range(24)
            ],
            "expression": {
                "typesMine": {k: types_mine.get(k, 0) for k in ("text", "image", "voice", "emoji", "video", "call")},
                "typesPartner": {k: types_theirs.get(k, 0) for k in ("text", "image", "voice", "emoji", "video", "call")},
                "topEmojis": [{"tag": k, "count": v} for k, v in emoji_counter.most_common(10)],
                "topKeywords": _top_clean_keywords(word_counter, 20),
            },
            "highlights": highlights[:4],
        }

    def generate_group_report(self, chat_query: str, year: int = 2026) -> dict[str, Any]:
        cid, group_name = self.resolve_chat(chat_query)
        if "@chatroom" not in cid:
            raise ValueError(f"{group_name} 不是群聊，请使用双人报告模式。")

        start_ts, end_ts = self._year_bounds(year)
        target_tbl = f"Msg_{hashlib.md5(cid.encode('utf-8')).hexdigest()}"

        total_msgs = 0
        active_days: set[str] = set()
        daily_tot: Counter[str] = Counter()
        daily_speaker: dict[str, Counter[str]] = defaultdict(Counter)
        month_tot: Counter[str] = Counter()
        month_speaker: dict[str, Counter[str]] = defaultdict(Counter)
        hourly = [0] * 24
        msg_types: Counter[str] = Counter()

        member_total: Counter[str] = Counter()
        member_chars: Counter[str] = Counter()
        member_text_cnt: Counter[str] = Counter()
        member_days: dict[str, set[str]] = defaultdict(set)
        member_late: Counter[str] = Counter()
        member_voice: Counter[str] = Counter()
        member_emoji: Counter[str] = Counter()
        member_image: Counter[str] = Counter()
        member_hourly: dict[str, list[int]] = defaultdict(lambda: [0] * 24)
        member_monthly: dict[str, Counter[str]] = defaultdict(Counter)

        emoji_counter: Counter[str] = Counter()
        word_counter: Counter[str] = Counter()
        min_ts: int | None = None
        max_ts: int | None = None

        for rel in self.reader.message_db_keys():
            db_path = self.reader.get_db(rel)
            if not db_path:
                continue
            with closing(readonly_connect(db_path)) as conn:
                exists = conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (target_tbl,)
                ).fetchone()
                if not exists:
                    continue
                id_to_user = {r[0]: r[1] for r in conn.execute("SELECT rowid, user_name FROM Name2Id").fetchall()}
                fetched = conn.execute(
                    f"SELECT create_time, real_sender_id, (local_type & 0xFFFFFFFF), message_content, WCDB_CT_message_content "
                    f"FROM [{target_tbl}] WHERE create_time >= ? AND create_time <= ?",
                    (start_ts, end_ts),
                ).fetchall()
                for ct, sid, bt, rc, comp in fetched:
                    if bt in (10000, 10002):
                        continue
                    sender = id_to_user.get(sid) or f"member_{sid}"
                    min_ts = ct if min_ts is None else min(min_ts, ct)
                    max_ts = ct if max_ts is None else max(max_ts, ct)

                    dt = datetime.fromtimestamp(ct)
                    day = dt.strftime("%Y-%m-%d")
                    ym = dt.strftime("%Y-%m")
                    hr = dt.hour
                    bucket = MSG_TYPE_BUCKETS.get(bt, "other")

                    total_msgs += 1
                    active_days.add(day)
                    daily_tot[day] += 1
                    daily_speaker[day][sender] += 1
                    month_tot[ym] += 1
                    month_speaker[ym][sender] += 1
                    hourly[hr] += 1
                    msg_types[bucket] += 1

                    member_total[sender] += 1
                    member_days[sender].add(day)
                    member_hourly[sender][hr] += 1
                    member_monthly[sender][ym] += 1
                    if 0 <= hr < 5:
                        member_late[sender] += 1
                    if bucket == "voice":
                        member_voice[sender] += 1
                    elif bucket == "emoji":
                        member_emoji[sender] += 1
                    elif bucket == "image":
                        member_image[sender] += 1
                    elif bt == 1:
                        txt = _strip_group_prefix(_decompress(rc, comp))
                        clen = _extract_tokens(txt, emoji_counter, word_counter)
                        member_chars[sender] += clen
                        member_text_cnt[sender] += 1

        if total_msgs == 0:
            raise ValueError(f"在 {year} 年未找到群聊 {group_name} 的消息。")

        months_list = [f"{year}-{m:02d}" for m in range(1, 13)]
        peak_hour = max(range(24), key=lambda h: hourly[h])
        pday, ptot = daily_tot.most_common(1)[0]
        pday_top = daily_speaker[pday].most_common(1)[0][0] if daily_speaker[pday] else ""

        # Awards
        dragon_uid = member_total.most_common(1)[0][0]
        night_uid = member_late.most_common(1)[0][0] if member_late else None
        emoji_uid = member_emoji.most_common(1)[0][0] if member_emoji else None
        voice_uid = member_voice.most_common(1)[0][0] if member_voice else None
        image_uid = member_image.most_common(1)[0][0] if member_image else None

        essay_cands = [
            (u, member_chars[u] / max(member_text_cnt[u], 1))
            for u in member_total
            if member_text_cnt[u] >= 20
        ]
        essay_uid = max(essay_cands, key=lambda x: x[1])[0] if essay_cands else None

        def _title_for(uid: str, rank: int) -> str:
            if rank == 1:
                return "年度群龙王"
            if uid == night_uid and member_late[uid] >= 20:
                return "熬夜水群王"
            if uid == emoji_uid and member_emoji[uid] >= 20:
                return "斗图大魔王"
            if uid == voice_uid and member_voice[uid] >= 15:
                return "语音播音员"
            if uid == essay_uid:
                return "小作文大师"
            if rank <= 3:
                return "核心气氛组"
            if member_total[uid] >= 100:
                return "高频常驻员"
            return "佛系围观党"

        leaderboard = []
        for rank, (uid, cnt) in enumerate(member_total.most_common(30), start=1):
            m_hr = max(range(24), key=lambda h: member_hourly[uid][h])
            m_ym = member_monthly[uid].most_common(1)[0][0] if member_monthly[uid] else months_list[0]
            leaderboard.append({
                "rank": rank,
                "memberId": uid,
                "name": self.display_name(uid),
                "isSelf": uid == self.self_uid,
                "total": cnt,
                "sharePct": round(cnt / max(total_msgs, 1) * 100, 1),
                "activeDays": len(member_days[uid]),
                "chars": member_chars[uid],
                "lateNightMsgs": member_late[uid],
                "emojiCount": member_emoji[uid],
                "imageCount": member_image[uid],
                "voiceCount": member_voice[uid],
                "peakHourLabel": _format_hour_label(m_hr),
                "topMonth": m_ym,
                "title": _title_for(uid, rank),
            })

        awards = [
            {
                "key": "dragonKing",
                "label": "年度群龙王",
                "name": self.display_name(dragon_uid),
                "metric": f"{member_total[dragon_uid]:,} 条",
            }
        ]
        if night_uid and member_late[night_uid] > 0:
            awards.append({
                "key": "nightOwl",
                "label": "深夜守夜人",
                "name": self.display_name(night_uid),
                "metric": f"凌晨 {member_late[night_uid]:,} 条",
            })
        if emoji_uid and member_emoji[emoji_uid] > 0:
            awards.append({
                "key": "emojiLord",
                "label": "斗图大魔王",
                "name": self.display_name(emoji_uid),
                "metric": f"{member_emoji[emoji_uid]:,} 个表情包",
            })
        if image_uid and member_image[image_uid] > 0:
            awards.append({
                "key": "imageKing",
                "label": "摄影分享家",
                "name": self.display_name(image_uid),
                "metric": f"{member_image[image_uid]:,} 张图",
            })
        if voice_uid and member_voice[voice_uid] > 0:
            awards.append({
                "key": "voiceKing",
                "label": "语音电台主",
                "name": self.display_name(voice_uid),
                "metric": f"{member_voice[voice_uid]:,} 条语音",
            })
        if essay_uid:
            awards.append({
                "key": "essayWriter",
                "label": "小作文大师",
                "name": self.display_name(essay_uid),
                "metric": f"均 {round(member_chars[essay_uid] / max(member_text_cnt[essay_uid], 1), 1)} 字/条",
            })

        return {
            "schemaVersion": "1.0",
            "mode": "group",
            "meta": {
                "year": year,
                "groupName": group_name,
                "chatId": cid,
                "generatedBy": self.self_name,
                "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
                "dateRange": {
                    "start": datetime.fromtimestamp(min_ts).strftime("%Y-%m-%d") if min_ts else f"{year}-01-01",
                    "end": datetime.fromtimestamp(max_ts).strftime("%Y-%m-%d") if max_ts else f"{year}-12-31",
                },
                "privacyNote": "仅包含群聊聚合统计与成员榜单，不含任何聊天原文。群友手机点开即可认领自己的年度战绩卡片。",
            },
            "overview": {
                "totalMessages": total_msgs,
                "activeMembers": len(member_total),
                "activeDays": len(active_days),
                "avgDaily": round(total_msgs / max(len(active_days), 1), 1),
                "peakHour": peak_hour,
                "peakHourLabel": _format_hour_label(peak_hour),
                "lateNightMsgs": sum(hourly[0:5]),
                "peakDay": {
                    "date": pday,
                    "total": ptot,
                    "topSpeaker": self.display_name(pday_top) if pday_top else "",
                },
            },
            "monthlyTrend": [
                {
                    "month": ym,
                    "label": f"{int(ym.split('-')[1])}月",
                    "total": month_tot[ym],
                    "topSpeaker": self.display_name(month_speaker[ym].most_common(1)[0][0]) if month_speaker[ym] else "",
                }
                for ym in months_list
            ],
            "hourly": [
                {"hour": h, "label": _format_hour_label(h), "total": hourly[h]}
                for h in range(24)
            ],
            "leaderboard": leaderboard,
            "awards": awards,
            "expression": {
                "messageTypes": {k: msg_types.get(k, 0) for k in ("text", "image", "voice", "emoji", "video", "appmsg")},
                "topEmojis": [{"tag": k, "count": v} for k, v in emoji_counter.most_common(10)],
                "topKeywords": _top_clean_keywords(word_counter, 24),
            },
        }
