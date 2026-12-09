"""Zero-friction Windows/cross-platform bootstrapper for WeWrapped double-click launch.

Responsibilities:
1. Auto-verify & install lightweight Python dependencies (pycryptodome, zstandard) if missing.
2. Verify pre-built web frontend (auto-build via npm.cmd only if dist/ is missing).
3. Detect if WeWrapped is already running on the target port (re-open browser gracefully!).
4. Check WeChat 4.x local data/keys with friendly Chinese guidance (zero cryptic tracebacks).
5. Start the local + LAN server, wait until healthy, and automatically open the user's browser.
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from datetime import datetime
from pathlib import Path

EXTRACTOR_DIR = Path(__file__).resolve().parent
REPO_ROOT = EXTRACTOR_DIR.parents[1]
WEB_DIR = REPO_ROOT / "packages" / "web"
WEB_DIST = WEB_DIR / "dist"
OUT_DIR = REPO_ROOT / "dist-reports"
REQ_FILE = EXTRACTOR_DIR / "requirements.txt"

sys.path.insert(0, str(EXTRACTOR_DIR))


def _banner(title: str) -> None:
    print("\n" + "=" * 64)
    print(f"  {title}")
    print("=" * 64, flush=True)


def _ensure_python_deps() -> None:
    missing: list[str] = []
    for mod, pkg in (("Crypto", "pycryptodome"), ("zstandard", "zstandard")):
        try:
            __import__(mod)
        except ImportError:
            missing.append(pkg)

    if not missing:
        return

    print(f"[1/4] 首次运行，正在自动安装 Python 依赖: {', '.join(missing)} ...", flush=True)
    cmds = [
        [sys.executable, "-m", "pip", "install", "-r", str(REQ_FILE), "--quiet"],
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "-r",
            str(REQ_FILE),
            "-i",
            "https://pypi.tuna.tsinghua.edu.cn/simple",
            "--quiet",
        ],
    ]
    for idx, cmd in enumerate(cmds):
        r = subprocess.run(cmd, check=False)
        if r.returncode == 0:
            print("      依赖安装完成！", flush=True)
            return
        if idx == 0:
            print("      官方源较慢，正在切换国内清华镜像重试...", flush=True)

    raise RuntimeError(
        "自动安装 Python 依赖失败，请手动执行：pip install pycryptodome zstandard"
    )


def _ensure_web_dist() -> None:
    if (WEB_DIST / "index.html").exists():
        return

    print("[2/4] 检测到前端尚未构建，正在自动编译跨端 Web 页面（仅首次需要）...", flush=True)
    npm = "npm.cmd" if os.name == "nt" else "npm"
    try:
        if not (WEB_DIR / "node_modules").is_dir():
            r1 = subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=str(WEB_DIR), check=False)
            if r1.returncode != 0:
                raise RuntimeError("npm install 失败")
        r2 = subprocess.run([npm, "run", "build"], cwd=str(WEB_DIR), check=False)
        if r2.returncode != 0 or not (WEB_DIST / "index.html").exists():
            raise RuntimeError("npm run build 失败")
        print("      前端构建完成！", flush=True)
    except FileNotFoundError as exc:
        raise RuntimeError(
            "未检测到 Node.js，且 packages/web/dist 不存在。请安装 Node.js 或下载预构建发布包。"
        ) from exc


def _probe_existing_wewrapped(port: int) -> dict | None:
    try:
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(f"http://127.0.0.1:{port}/api/info", timeout=1.5) as resp:
            if resp.status == 200:
                data = json.loads(resp.read().decode("utf-8"))
                if data.get("ok") and data.get("localMode"):
                    return data
    except Exception:
        return None
    return None


def _is_port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) != 0


def _pick_port(preferred: int) -> int:
    for p in range(preferred, preferred + 20):
        if _is_port_free(p):
            return p
    raise RuntimeError(f"端口 {preferred}-{preferred + 19} 均被占用，请关闭占用程序后重试。")


def _open_browser_when_ready(port: int, no_open: bool = False) -> None:
    if no_open:
        return
    url = f"http://localhost:{port}"
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for _ in range(40):
        time.sleep(0.25)
        try:
            with opener.open(f"http://127.0.0.1:{port}/api/info", timeout=1.0) as resp:
                if resp.status == 200:
                    webbrowser.open(url)
                    return
        except Exception:
            continue


def _run_serve(year: int, preferred_port: int, no_open: bool, smoke_test: bool) -> int:
    _banner(f"WeWrapped {year} · 本地微信年度报告一键启动器")
    _ensure_python_deps()
    _ensure_web_dist()

    # If WeWrapped is already running on the preferred port, reuse cleanly!
    existing = _probe_existing_wewrapped(preferred_port)
    if existing:
        print(f"[OK] 检测到 WeWrapped 服务已经在端口 {preferred_port} 运行中！", flush=True)
        print(f"     电脑访问:  {existing['localUrl']}")
        if existing.get("lanUrls"):
            print(f"     手机访问:  {existing['lanUrls'][0]}")
        if not no_open:
            print("\n正在为你直接打开浏览器...", flush=True)
            webbrowser.open(existing["localUrl"])
        return 0

    port = _pick_port(preferred_port)
    if port != preferred_port:
        print(f"[提示] 端口 {preferred_port} 已被其他程序占用，自动切换到 {port}", flush=True)

    print(f"[3/4] 正在本地只读解析你的 {year} 年微信记录（100% 本地计算，零上传）...", flush=True)

    from wewrapped.analytics import WeWrappedAnalyzer
    from wewrapped.crypto_reader import LocalWeChatReader
    from wewrapped.server import WeWrappedLocalServer

    reader = LocalWeChatReader()
    analyzer = WeWrappedAnalyzer(reader)
    t0 = time.time()
    personal = analyzer.generate_personal_report(year)
    elapsed = time.time() - t0
    ov = personal["overview"]
    print(
        f"      解析完成 ({elapsed:.1f}s)：有效互动 {ov['totalMessages']:,} 条 · "
        f"你发出 {ov['myMessages']:,} 条 ({ov['myTotalChars']:,} 字) · 活跃 {ov['activeDays']} 天",
        flush=True,
    )

    if smoke_test:
        print("[SMOKE OK] 自检全部通过，服务与数据均正常！", flush=True)
        return 0

    print("[4/4] 正在启动本地跨端服务，并自动打开浏览器...", flush=True)
    print("      提示1：若弹出 Windows 防火墙提示，请勾选「专用网络」并点允许，手机扫码即可连上。")
    print("      提示2：关闭此窗口即停止本地服务；网页右上角可一键「手机扫码看」或「导出离线 HTML」。\n", flush=True)

    threading.Thread(target=_open_browser_when_ready, args=(port, no_open), daemon=True).start()

    server = WeWrappedLocalServer(
        web_dist_dir=WEB_DIST,
        year=year,
        port=port,
        host="0.0.0.0",
        precomputed_personal=personal,
        analyzer=analyzer,
    )
    server.serve_forever()
    return 0


def _run_export_html(year: int, reveal: bool) -> int:
    _banner(f"WeWrapped {year} · 离线单文件 HTML 一键导出")
    _ensure_python_deps()
    _ensure_web_dist()

    from wewrapped.analytics import WeWrappedAnalyzer
    from wewrapped.crypto_reader import LocalWeChatReader
    from wewrapped.share_bundle import build_standalone_html

    print(f"[1/2] 正在本地只读解析 {year} 年微信数据...", flush=True)
    reader = LocalWeChatReader()
    analyzer = WeWrappedAnalyzer(reader)
    personal = analyzer.generate_personal_report(year)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    json_path = OUT_DIR / f"personal-{year}.wrapped.json"
    html_path = OUT_DIR / f"personal-{year}.wrapped.html"
    json_path.write_text(json.dumps(personal, ensure_ascii=False, indent=2), encoding="utf-8")
    html_path.write_text(build_standalone_html(personal, WEB_DIST), encoding="utf-8")

    print(f"[2/2] 导出成功！({html_path.stat().st_size / 1024:.1f} KB，纯聚合统计，零聊天原文)", flush=True)
    print(f"      文件位置: {html_path}")
    print("      你可以直接把这个 .html 文件拖进微信「文件传输助手」，手机点开就能离线翻看！\n", flush=True)

    if reveal and os.name == "nt":
        subprocess.Popen(["explorer.exe", f"/select,{html_path}"])
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="WeWrapped double-click bootstrapper")
    parser.add_argument("action", nargs="?", default="serve", choices=("serve", "export-html"))
    parser.add_argument("--year", type=int, default=datetime.now().year)
    parser.add_argument("--port", type=int, default=8787)
    parser.add_argument("--no-open", action="store_true")
    parser.add_argument("--smoke-test", action="store_true")
    parser.add_argument("--no-reveal", action="store_true")
    args = parser.parse_args()

    try:
        if args.action == "export-html":
            return _run_export_html(args.year, reveal=not args.no_reveal)
        return _run_serve(args.year, args.port, no_open=args.no_open, smoke_test=args.smoke_test)
    except KeyboardInterrupt:
        print("\n服务已停止，再见！")
        return 0
    except Exception as exc:
        print("\n" + "!" * 64)
        print("  启动遇到问题：")
        print(f"  {exc}")
        print("!" * 64)
        print("\n常见排查建议：")
        print("  1. 请先打开并登录 Windows 电脑版微信（4.x 版本）；")
        print("  2. 若手机记录尚未同步到电脑，请先在手机微信 -> 设置 -> 通用 -> 聊天记录迁移与备份 中同步。")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
