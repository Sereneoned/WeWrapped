"""CLI entrypoint for WeWrapped local extractor & cross-device preview server."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from .analytics import WeWrappedAnalyzer
from .crypto_reader import LocalWeChatReader
from .server import WeWrappedLocalServer
from .share_bundle import build_standalone_html, encrypt_report_envelope

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_WEB_DIST = REPO_ROOT / "packages" / "web" / "dist"
DEFAULT_OUT_DIR = REPO_ROOT / "dist-reports"


def _write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="wewrapped",
        description="WeWrapped — 100% 本地只读微信年度报告生成器（支持个人版 / 双人版 / 群聊版 + 手机扫码观看 + 单文件离线 HTML）",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    # extract
    p_ext = sub.add_parser("extract", help="从本地微信 4.x 提取个人年度报告 JSON（可选同步导出单文件离线 HTML）")
    p_ext.add_argument("--year", type=int, default=2026)
    p_ext.add_argument("--out", type=Path, default=None)
    p_ext.add_argument("--html", action="store_true", help="同时生成可微信发送的单文件离线 HTML")
    p_ext.add_argument("--refresh-keys", action="store_true", help="强制从运行中的 Weixin.exe 重新刷新本地数据库密钥")

    # duo
    p_duo = sub.add_parser("duo", help="生成我和某个好友的双人年度报告")
    p_duo.add_argument("target", help="好友备注名、昵称或 wxid")
    p_duo.add_argument("--year", type=int, default=2026)
    p_duo.add_argument("--out", type=Path, default=None)
    p_duo.add_argument("--html", action="store_true", help="同时生成可微信发送的单文件离线 HTML")

    # group
    p_grp = sub.add_parser("group", help="生成某个群聊的年度报告（全群手机点开都能看）")
    p_grp.add_argument("target", help="群名或 @chatroom ID")
    p_grp.add_argument("--year", type=int, default=2026)
    p_grp.add_argument("--out", type=Path, default=None)
    p_grp.add_argument("--html", action="store_true", help="同时生成可发到群里的单文件离线 HTML")

    # serve
    p_srv = sub.add_parser("serve", help="启动本地局域网服务（电脑访问 + 手机扫码直连 + 实时切换个人/双人/群聊报告）")
    p_srv.add_argument("--year", type=int, default=2026)
    p_srv.add_argument("--port", type=int, default=8787)
    p_srv.add_argument("--host", default="0.0.0.0")
    p_srv.add_argument("--dist", type=Path, default=DEFAULT_WEB_DIST)

    # encrypt
    p_enc = sub.add_parser("encrypt", help="将脱敏报告 JSON 用 AES-256-GCM 加密，输出密文信封与 URL #key 片段")
    p_enc.add_argument("json_file", type=Path)

    args = parser.parse_args(argv)

    if args.cmd == "encrypt":
        data = json.loads(args.json_file.read_text(encoding="utf-8"))
        env = encrypt_report_envelope(data)
        print(json.dumps(env, ensure_ascii=False, indent=2))
        return 0

    reader = LocalWeChatReader(refresh_keys=getattr(args, "refresh_keys", False))
    analyzer = WeWrappedAnalyzer(reader)

    if args.cmd == "extract":
        report = analyzer.generate_personal_report(args.year)
        out_path = args.out or (DEFAULT_OUT_DIR / f"personal-{args.year}.wrapped.json")
        _write_json(out_path, report)
        print(f"[OK] 已生成 {args.year} 个人年度报告 JSON: {out_path}")
        ov = report["overview"]
        print(f"     全年有效消息 {ov['totalMessages']:,} 条 | 你发出 {ov['myMessages']:,} 条 ({ov['myTotalChars']:,} 字) | 活跃 {ov['activeDays']} 天")
        if args.html:
            html_out = out_path.with_suffix(".html")
            html_out.write_text(build_standalone_html(report, DEFAULT_WEB_DIST), encoding="utf-8")
            print(f"[OK] 已生成单文件离线 HTML（手机/电脑直接打开）: {html_out}")
        return 0

    if args.cmd == "duo":
        report = analyzer.generate_duo_report(args.target, args.year)
        safe_name = "".join(c for c in report["meta"]["partnerName"] if c.isalnum() or "\u4e00" <= c <= "\u9fff")[:16] or "partner"
        out_path = args.out or (DEFAULT_OUT_DIR / f"duo-{args.year}-{safe_name}.wrapped.json")
        _write_json(out_path, report)
        print(f"[OK] 已生成双人年度报告 JSON: {out_path}")
        if args.html:
            html_out = out_path.with_suffix(".html")
            html_out.write_text(build_standalone_html(report, DEFAULT_WEB_DIST), encoding="utf-8")
            print(f"[OK] 已生成双人单文件离线 HTML: {html_out}")
        return 0

    if args.cmd == "group":
        report = analyzer.generate_group_report(args.target, args.year)
        safe_name = "".join(c for c in report["meta"]["groupName"] if c.isalnum() or "\u4e00" <= c <= "\u9fff")[:16] or "group"
        out_path = args.out or (DEFAULT_OUT_DIR / f"group-{args.year}-{safe_name}.wrapped.json")
        _write_json(out_path, report)
        print(f"[OK] 已生成群聊年度报告 JSON: {out_path}")
        if args.html:
            html_out = out_path.with_suffix(".html")
            html_out.write_text(build_standalone_html(report, DEFAULT_WEB_DIST), encoding="utf-8")
            print(f"[OK] 已生成群聊单文件离线 HTML: {html_out}")
        return 0

    if args.cmd == "serve":
        personal = analyzer.generate_personal_report(args.year)
        server = WeWrappedLocalServer(
            web_dist_dir=args.dist,
            year=args.year,
            port=args.port,
            host=args.host,
            precomputed_personal=personal,
            analyzer=analyzer,
        )
        server.serve_forever()
        return 0

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
