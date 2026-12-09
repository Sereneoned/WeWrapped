"""Offline single-file HTML packager & WebCrypto-compatible AES-256-GCM E2E share envelope."""

from __future__ import annotations

import base64
import json
import os
import re
from pathlib import Path
from typing import Any

from Crypto.Cipher import AES


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def encrypt_report_envelope(report: dict[str, Any]) -> dict[str, str]:
    """Encrypt report JSON with AES-256-GCM compatible with browser window.crypto.subtle.

    Returns:
      - key: base64url 32-byte AES key (intended ONLY for URL #fragment, never sent to servers)
      - iv: base64url 12-byte nonce
      - ciphertext: base64url(ciphertext || 16-byte GCM auth tag)
    """
    raw = json.dumps(report, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    key = os.urandom(32)
    iv = os.urandom(12)
    cipher = AES.new(key, AES.MODE_GCM, nonce=iv)
    ct, tag = cipher.encrypt_and_digest(raw)
    return {
        "v": "1",
        "alg": "A256GCM",
        "iv": _b64url(iv),
        "ct": _b64url(ct + tag),
        "key": _b64url(key),
    }


def _safe_json_for_script(obj: Any) -> str:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return raw.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def build_standalone_html(report: dict[str, Any], web_dist_dir: Path) -> str:
    """Inline compiled Vite CSS/JS assets and embed report data into a single offline HTML file."""
    index_path = web_dist_dir / "index.html"
    if not index_path.exists():
        raise FileNotFoundError(
            f"未找到前端构建产物 {index_path}，请先在 packages/web 目录执行 npm run build。"
        )

    html = index_path.read_text(encoding="utf-8")

    # Inline stylesheet links
    def _inline_css(m: re.Match[str]) -> str:
        href = m.group(1).lstrip("/")
        asset = (web_dist_dir / href).resolve()
        if asset.exists() and web_dist_dir.resolve() in asset.parents:
            css = asset.read_text(encoding="utf-8")
            return f"<style>{css}</style>"
        return m.group(0)

    html = re.sub(
        r'<link\s+[^>]*rel=["\']stylesheet["\'][^>]*href=["\']([^"\']+)["\'][^>]*/?>',
        _inline_css,
        html,
    )

    # Inline module scripts
    def _inline_js(m: re.Match[str]) -> str:
        src = m.group(1).lstrip("/")
        asset = (web_dist_dir / src).resolve()
        if asset.exists() and web_dist_dir.resolve() in asset.parents:
            js = asset.read_text(encoding="utf-8").replace("</script>", "<\\/script>")
            return f'<script type="module">{js}</script>'
        return m.group(0)

    html = re.sub(
        r'<script\s+[^>]*type=["\']module["\'][^>]*src=["\']([^"\']+)["\'][^>]*>\s*</script>',
        _inline_js,
        html,
    )

    # Embed report payload right before </head>
    mode = report.get("mode", "personal")
    meta = report.get("meta", {})
    year = meta.get("year", 2026)
    if mode == "duo":
        title = f"WeWrapped {year} · 我和 {meta.get('partnerName', 'TA')} 的双人年度报告"
    elif mode == "group":
        title = f"WeWrapped {year} · {meta.get('groupName', '群聊')} 年度报告"
    else:
        title = f"WeWrapped {year} · {meta.get('selfName', '我')} 的微信年度报告"

    html = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", html, count=1, flags=re.S)
    inject = f"<script>window.__WEWRAPPED_EMBEDDED_REPORT__={_safe_json_for_script(report)};</script>\n</head>"
    html = html.replace("</head>", inject, 1)
    return html
