import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Smartphone, Wifi, X } from "lucide-react";
import type { LocalServerInfo } from "../types/report";

interface PhoneQrModalProps {
  open: boolean;
  onClose: () => void;
  serverInfo: LocalServerInfo | null;
}

export const PhoneQrModal: React.FC<PhoneQrModalProps> = ({ open, onClose, serverInfo }) => {
  const urls = serverInfo?.lanUrls?.length ? serverInfo.lanUrls : [window.location.origin];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!open) return null;
  const activeUrl = urls[Math.min(selectedIdx, urls.length - 1)] || window.location.origin;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors on non-https origins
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
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-[var(--accent-emerald)]" />
            <h3 className="text-base font-bold">手机扫码直连观看（零云端上传）</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          确保手机和电脑连接在<strong>同一个 Wi-Fi 局域网</strong>下，直接用手机微信「扫一扫」或相机扫描下方二维码，即可在手机上全屏滑动翻看并导出海报。
        </p>

        <div className="my-5 flex flex-col items-center justify-center rounded-3xl bg-white p-5">
          <QRCodeSVG value={activeUrl} size={208} level="M" includeMargin={false} />
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2">
          <Wifi className="h-4 w-4 shrink-0 text-[var(--accent-emerald)]" />
          <code className="flex-1 truncate text-xs text-[var(--text-primary)]">{activeUrl}</code>
          <button
            type="button"
            onClick={copyUrl}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--bg-elevated-strong)] px-2.5 py-1 text-xs font-medium hover:brightness-110"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--accent-emerald)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "已复制" : "复制"}
          </button>
        </div>

        {urls.length > 1 && (
          <div className="mt-3">
            <div className="mb-1.5 text-[11px] text-[var(--text-muted)]">若扫不开，切换本机其他网卡地址：</div>
            <div className="flex flex-wrap gap-1.5">
              {urls.map((u, idx) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    idx === selectedIdx
                      ? "bg-[var(--accent-emerald)] text-[#04140d]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  {u.replace(/^http:\/\//, "")}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-[var(--bg-elevated)] p-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
          💡 想发给<strong>不在同一 Wi-Fi 的朋友或微信群</strong>？点击顶部「导出 / 分享」→「生成离线单文件 HTML」，把那一个文件直接甩进微信，对方手机点开就能离线看！
        </div>
      </div>
    </div>
  );
};
