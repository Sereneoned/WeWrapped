import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  Eye,
  EyeOff,
  Heart,
  LayoutGrid,
  Loader2,
  Moon,
  Share2,
  Smartphone,
  Sparkles,
  SquareStack,
  Sun,
  User,
  Users,
} from "lucide-react";
import { DEMO_DUO, DEMO_GROUP, DEMO_PERSONAL } from "./data/demoReports";
import type {
  LocalServerInfo,
  ReportMode,
  ThemeId,
  ViewMode,
  WrappedReport,
} from "./types/report";
import { DesktopBento } from "./components/DesktopBento";
import { SoundEqualizerIcon } from "./components/fx/MotionPrimitives";
import { PhoneQrModal } from "./components/PhoneQrModal";
import { ShareModal } from "./components/ShareModal";
import { StoryDeck } from "./components/StoryDeck";
import { buildDuoSlides } from "./components/slides/DuoSlides";
import { buildGroupSlides } from "./components/slides/GroupSlides";
import { buildPersonalSlides } from "./components/slides/PersonalSlides";
import { maskName } from "./utils/anonymize";
import { soundEngine } from "./utils/soundEngine";

declare global {
  interface Window {
    __WEWRAPPED_EMBEDDED_REPORT__?: WrappedReport;
  }
}

export default function App() {
  const embedded = typeof window !== "undefined" ? window.__WEWRAPPED_EMBEDDED_REPORT__ : undefined;

  const [theme, setTheme] = useState<ThemeId>("obsidian");
  const [viewMode, setViewMode] = useState<ViewMode>("story");
  const [privacy, setPrivacy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const [serverInfo, setServerInfo] = useState<LocalServerInfo | null>(null);
  const [report, setReport] = useState<WrappedReport>(embedded || DEMO_PERSONAL);
  const [loading, setLoading] = useState<boolean>(!embedded);
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedGroupMember, setSelectedGroupMember] = useState("");

  const [qrOpen, setQrOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [toast, setToast] = useState<string>("");

  const posterRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? "" : cur));
    }, 2800);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    soundEngine.setTheme(theme);
  }, [theme]);

  const handleToggleSound = useCallback(() => {
    const next = soundEngine.toggle();
    setSoundEnabled(next);
    showToast(next ? "已开启氛围配乐与翻页音效" : "已静音");
  }, [showToast]);

  const handleStartExperience = useCallback(() => {
    if (!soundEngine.isEnabled()) {
      const ok = soundEngine.enable();
      setSoundEnabled(ok);
    }
    setSlideIdx(1);
  }, []);

  // Auto-detect local WeWrapped server when not in embedded single-file HTML mode
  useEffect(() => {
    if (embedded) return;
    let cancelled = false;
    (async () => {
      try {
        const infoResp = await fetch("/api/info");
        if (!infoResp.ok) throw new Error("not local");
        const info = (await infoResp.json()) as LocalServerInfo;
        if (cancelled) return;
        setServerInfo(info);

        const repResp = await fetch(`/api/report/personal?year=${info.year}`);
        if (repResp.ok) {
          const rep = (await repResp.json()) as WrappedReport;
          if (!cancelled) setReport(rep);
        }
      } catch {
        // Static / Demo mode — keep DEMO_PERSONAL smoothly
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [embedded]);

  const loadPersonal = useCallback(async () => {
    setSlideIdx(0);
    if (!serverInfo) {
      setReport(DEMO_PERSONAL);
      return;
    }
    setLoading(true);
    try {
      const r = await fetch(`/api/report/personal?year=${serverInfo.year}`);
      if (!r.ok) throw new Error("加载失败");
      setReport(await r.json());
    } catch {
      showToast("加载个人年鉴失败，已回退演示数据");
    } finally {
      setLoading(false);
    }
  }, [serverInfo, showToast]);

  const loadDuo = useCallback(
    async (chatId?: string) => {
      setSlideIdx(0);
      if (!serverInfo) {
        setReport(DEMO_DUO);
        return;
      }
      const targetId = chatId || serverInfo.topFriends[0]?.chatId;
      if (!targetId) {
        showToast("未找到可分析的私聊对象");
        return;
      }
      setLoading(true);
      try {
        const r = await fetch(
          `/api/report/duo?chat_id=${encodeURIComponent(targetId)}&year=${serverInfo.year}`
        );
        if (!r.ok) throw new Error("加载失败");
        setReport(await r.json());
      } catch {
        showToast("生成双人年度报告失败");
      } finally {
        setLoading(false);
      }
    },
    [serverInfo, showToast]
  );

  const loadGroup = useCallback(
    async (chatId?: string) => {
      setSlideIdx(0);
      setSelectedGroupMember("");
      if (!serverInfo) {
        setReport(DEMO_GROUP);
        return;
      }
      const targetId = chatId || serverInfo.topGroups[0]?.chatId;
      if (!targetId) {
        showToast("未找到可分析的活跃群聊");
        return;
      }
      setLoading(true);
      try {
        const r = await fetch(
          `/api/report/group?chat_id=${encodeURIComponent(targetId)}&year=${serverInfo.year}`
        );
        if (!r.ok) throw new Error("加载失败");
        setReport(await r.json());
      } catch {
        showToast("生成群聊年度报告失败");
      } finally {
        setLoading(false);
      }
    },
    [serverInfo, showToast]
  );

  const handleExportPoster = useCallback(async () => {
    if (viewMode !== "story") {
      setViewMode("story");
      showToast("已切换到卡片模式，请再次点击保存当前页海报");
      return;
    }
    if (!posterRef.current) return;
    try {
      showToast("正在生成高清 9:16 分享海报...");
      const dataUrl = await toPng(posterRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const a = document.createElement("a");
      a.download = `WeWrapped-${report.meta.year}-${report.mode}-p${slideIdx + 1}.png`;
      a.href = dataUrl;
      a.click();
      showToast("海报已保存！");
    } catch {
      showToast("海报导出失败，请直接截屏保存");
    }
  }, [viewMode, report.meta.year, report.mode, slideIdx, showToast]);

  const slides = useMemo(() => {
    if (report.mode === "duo") {
      return buildDuoSlides(report, privacy, handleExportPoster);
    }
    if (report.mode === "group") {
      return buildGroupSlides(
        report,
        privacy,
        selectedGroupMember,
        setSelectedGroupMember,
        handleExportPoster
      );
    }
    return buildPersonalSlides(
      report,
      privacy,
      (cid) => loadDuo(cid),
      (cid) => loadGroup(cid),
      handleExportPoster,
      handleStartExperience,
      soundEnabled
    );
  }, [report, privacy, selectedGroupMember, handleExportPoster, handleStartExperience, soundEnabled, loadDuo, loadGroup]);

  const switchMode = (mode: ReportMode) => {
    if (embedded) return;
    soundEngine.playTap();
    if (mode === "personal") loadPersonal();
    else if (mode === "duo") loadDuo();
    else loadGroup();
  };

  const isDemo = !embedded && !serverInfo;

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Top Navigation Shell */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          {/* Brand + Data badge */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-emerald)] text-[#04140d] shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-black tracking-tight">
                WeWrapped
                <span className="rounded-md bg-[var(--bg-elevated-strong)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-emerald)]">
                  {report.meta.year}
                </span>
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
                {embedded
                  ? "离线单文件报告 · 零联网"
                  : serverInfo
                    ? "本地微信 4.x 实时直读 · 零上传"
                    : "在线 Demo 模式 · 支持本地 JSON 导入"}
              </div>
            </div>
          </div>

          {/* Mode Switcher (hidden inside single-report offline HTML) */}
          {!embedded && (
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => switchMode("personal")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  report.mode === "personal"
                    ? "bg-[var(--accent-emerald)] text-[#04140d]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>个人</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode("duo")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  report.mode === "duo"
                    ? "bg-[var(--accent-coral)] text-white"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Heart className="h-3.5 w-3.5" />
                <span>双人</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode("group")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  report.mode === "group"
                    ? "bg-[var(--accent-sky)] text-[#04131c]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>群聊</span>
              </button>
            </div>
          )}

          {/* Target Picker when local server & Duo/Group */}
          {serverInfo && report.mode === "duo" && serverInfo.topFriends.length > 0 && (
            <select
              id="duo-partner-select"
              name="duoPartner"
              aria-label="选择双人报告对象"
              value={report.meta.chatId}
              onChange={(e) => loadDuo(e.target.value)}
              className="max-w-[155px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none"
            >
              {serverInfo.topFriends.map((f) => (
                <option key={f.chatId} value={f.chatId}>
                  {maskName(f.name, privacy)} ({f.total})
                </option>
              ))}
            </select>
          )}

          {serverInfo && report.mode === "group" && serverInfo.topGroups.length > 0 && (
            <select
              id="group-chat-select"
              name="groupChat"
              aria-label="选择群聊报告目标"
              value={report.meta.chatId}
              onChange={(e) => loadGroup(e.target.value)}
              className="max-w-[175px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] outline-none"
            >
              {serverInfo.topGroups.map((g) => (
                <option key={g.chatId} value={g.chatId}>
                  {maskName(g.name, privacy)} (我发 {g.mine})
                </option>
              ))}
            </select>
          )}

          {/* Action Controls */}
          <div className="flex items-center gap-1.5">
            {/* Sound / BGM Equalizer Toggle */}
            <button
              type="button"
              onClick={handleToggleSound}
              title={soundEnabled ? "关闭氛围配乐与音效" : "开启氛围配乐与音效"}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition ${
                soundEnabled
                  ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              <SoundEqualizerIcon active={soundEnabled} />
              <span className="hidden md:inline">{soundEnabled ? "配乐中" : "配乐"}</span>
            </button>
            {/* Story vs Desktop Bento */}
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === "story" ? "bento" : "story"))}
              title={viewMode === "story" ? "切换到全景看板" : "切换到故事卡片"}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover:border-[var(--border-strong)]"
            >
              {viewMode === "story" ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">全景看板</span>
                </>
              ) : (
                <>
                  <SquareStack className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">故事卡片</span>
                </>
              )}
            </button>

            {/* Privacy Mask Toggle */}
            <button
              type="button"
              onClick={() => setPrivacy((p) => !p)}
              title="一键脱敏打码所有人名"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition ${
                privacy
                  ? "border-[var(--accent-emerald)] bg-[var(--accent-emerald)]/15 text-[var(--accent-emerald)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
              }`}
            >
              {privacy ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{privacy ? "已打码" : "打码"}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "obsidian" ? "almanac" : "obsidian"))}
              title="切换星夜暗调 / 纸墨年鉴主题"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              {theme === "obsidian" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {/* Phone LAN QR Button */}
            {serverInfo && (
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-emerald)] px-3 py-1.5 text-xs font-bold text-[#04140d] transition hover:brightness-110"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">手机扫码看</span>
              </button>
            )}

            {/* Export / Share / Import */}
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-elevated-strong)]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">导出/分享</span>
            </button>
          </div>
        </div>
      </header>

      {/* Demo notice strip */}
      {isDemo && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--accent-amber)]/10 px-4 py-1.5 text-center text-[11px] text-[var(--text-secondary)]">
          当前展示为 <strong>虚构演示数据</strong> —— 在电脑运行{" "}
          <code className="rounded bg-[var(--bg-elevated-strong)] px-1.5 py-0.5">python packages/extractor/run.py serve</code>{" "}
          即可本地直读微信 4.x 并手机扫码观看，或点右上角导入本地 <code>.wrapped.json</code>。
        </div>
      )}

      {/* Main Content */}
      <main className="relative flex flex-1 flex-col">
        {loading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-sm text-[var(--text-secondary)]">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-emerald)]" />
            <span>正在本地实时计算年度数据（零云端上传）...</span>
          </div>
        ) : viewMode === "story" ? (
          <StoryDeck
            slides={slides}
            index={slideIdx}
            onChangeIndex={setSlideIdx}
            posterRef={posterRef}
          />
        ) : (
          <DesktopBento
            report={report}
            privacy={privacy}
            onSelectDuo={(cid) => {
              loadDuo(cid);
            }}
            onSelectGroup={(cid) => {
              loadGroup(cid);
            }}
          />
        )}
      </main>

      {/* Modals */}
      <PhoneQrModal open={qrOpen} onClose={() => setQrOpen(false)} serverInfo={serverInfo} />
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        report={report}
        privacy={privacy}
        isLocalServer={Boolean(serverInfo)}
        onExportPoster={handleExportPoster}
        onImportReport={(rep) => {
          setReport(rep);
          setSlideIdx(0);
          showToast("已成功导入本地年度报告！");
        }}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
