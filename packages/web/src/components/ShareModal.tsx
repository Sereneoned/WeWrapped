import React, { useRef, useState } from "react";
import { Download, FileCode2, FileJson, Lock, Upload, X } from "lucide-react";
import type { WrappedReport } from "../types/report";
import { anonymizeReport } from "../utils/anonymize";
import { encryptReportInBrowser } from "../utils/crypto";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  report: WrappedReport;
  privacy: boolean;
  isLocalServer: boolean;
  onExportPoster: () => void;
  onImportReport: (report: WrappedReport) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  onClose,
  report,
  privacy,
  isLocalServer,
  onExportPoster,
  onImportReport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const effectiveReport = privacy ? anonymizeReport(report) : report;

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(effectiveReport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `WeWrapped-${report.meta.year}-${report.mode}${privacy ? "-masked" : ""}.wrapped.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("已导出脱敏统计 JSON（零聊天原文）。");
  };

  const downloadStandaloneHtml = async () => {
    if (!isLocalServer) {
      setStatusMsg("当前为纯静态/离线预览，请连接本地提取器服务后一键打包单文件 HTML。");
      return;
    }
    setBusy(true);
    setStatusMsg("正在打包单文件离线 HTML...");
    try {
      const resp = await fetch("/api/export-html", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ report: effectiveReport }),
      });
      if (!resp.ok) throw new Error("打包失败");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `WeWrapped-${report.meta.year}-${report.mode}${privacy ? "-masked" : ""}.html`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("已导出单文件离线 HTML！直接发给微信好友或群，手机/电脑都能离线打开。");
    } catch (err) {
      setStatusMsg(`打包失败：${String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const downloadEncryptedBundle = async () => {
    setBusy(true);
    try {
      const { envelope, keyB64Url } = await encryptReportInBrowser(effectiveReport);
      const payload = {
        ...envelope,
        hint: "AES-256-GCM 端到端加密信封。将密文托管在任意静态存储，把 #k=<key> 留在链接井号后，服务器永远看不到明文。",
        urlFragmentKey: `#k=${keyB64Url}`,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `WeWrapped-${report.meta.year}-${report.mode}.e2e.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("已在浏览器本地完成 AES-256-GCM 加密打包（密钥不经过任何服务器）。");
    } catch (err) {
      setStatusMsg(`加密失败：${String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WrappedReport;
      if (!parsed || !parsed.mode || !parsed.meta) {
        throw new Error("不是有效的 WeWrapped JSON 报告文件");
      }
      onImportReport(parsed);
      setStatusMsg(`已加载本地报告文件：${file.name}（纯浏览器本地解析，零上传）`);
      onClose();
    } catch (err) {
      setStatusMsg(`导入失败：${String(err)}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="surface-card w-full max-w-md rounded-3xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">导出、分享与本地导入</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
          当前隐私打码状态：{" "}
          <strong className={privacy ? "text-[var(--accent-emerald)]" : "text-[var(--accent-amber)]"}>
            {privacy ? "已开启（导出文件将自动打码所有人名）" : "未开启（显示真实备注名）"}
          </strong>
        </p>

        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onExportPoster();
            }}
            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-left transition hover:border-[var(--accent-emerald)]/60"
          >
            <Download className="h-5 w-5 shrink-0 text-[var(--accent-emerald)]" />
            <div>
              <div className="text-sm font-bold">保存当前卡片为 9:16 分享海报 (PNG)</div>
              <div className="text-[11px] text-[var(--text-muted)]">高分辨率 2x 渲染，适合直接发朋友圈或小红书</div>
            </div>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={downloadStandaloneHtml}
            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-left transition hover:border-[var(--accent-sky)]/60 disabled:opacity-50"
          >
            <FileCode2 className="h-5 w-5 shrink-0 text-[var(--accent-sky)]" />
            <div>
              <div className="text-sm font-bold">打包单文件离线 HTML（微信发给朋友/群）</div>
              <div className="text-[11px] text-[var(--text-muted)]">
                内嵌完整页面与脱敏统计，没电脑的群友/对象手机点开就能离线滑动看
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={downloadJson}
            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-left transition hover:border-[var(--accent-amber)]/60"
          >
            <FileJson className="h-5 w-5 shrink-0 text-[var(--accent-amber)]" />
            <div>
              <div className="text-sm font-bold">导出标准统计包 (.wrapped.json)</div>
              <div className="text-[11px] text-[var(--text-muted)]">轻量脱敏结构，可用于备份或导入公开在线版</div>
            </div>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={downloadEncryptedBundle}
            className="flex w-full items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-left transition hover:border-[var(--accent-coral)]/60"
          >
            <Lock className="h-5 w-5 shrink-0 text-[var(--accent-coral)]" />
            <div>
              <div className="text-sm font-bold">端到端加密打包 (WebCrypto AES-256-GCM)</div>
              <div className="text-[11px] text-[var(--text-muted)]">纯前端加密 + URL #key 零知识架构，托管静态页也不泄密</div>
            </div>
          </button>

          <div className="pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] py-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Upload className="h-4 w-4" />
              导入本地 .wrapped.json 报告文件（零上传）
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="mt-3 rounded-xl bg-[var(--bg-elevated-strong)] px-3 py-2 text-xs text-[var(--text-primary)]">
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
};
