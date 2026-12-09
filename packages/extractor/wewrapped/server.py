"""Zero-cloud local + LAN HTTP server for viewing WeWrapped on both PC and Phone."""

from __future__ import annotations

import ipaddress
import json
import mimetypes
import socket
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from .analytics import WeWrappedAnalyzer
from .crypto_reader import LocalWeChatReader
from .share_bundle import build_standalone_html


def detect_lan_ips() -> list[str]:
    """Detect reachable local LAN IPv4 addresses (prioritizing active Wi-Fi/Ethernet NIC)."""
    candidates: list[str] = []

    # 1. Default route probe (does not send packets over network)
    for target in (("223.5.5.5", 80), ("8.8.8.8", 80)):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(target)
                ip = s.getsockname()[0]
                if ip and not ip.startswith("127.") and ip not in candidates:
                    candidates.append(ip)
        except OSError:
            pass

    # 2. Hostname addresses
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith(("127.", "169.254.")) and ip not in candidates:
                candidates.append(ip)
    except OSError:
        pass

    def _priority(ip_str: str) -> tuple[int, str]:
        try:
            addr = ipaddress.IPv4Address(ip_str)
            # Prefer common home/office Wi-Fi ranges over Tailscale (100.64/10) or WSL/Docker (172.16-31)
            if ip_str.startswith("192.168."):
                return (0, ip_str)
            if ip_str.startswith("10."):
                return (1, ip_str)
            if ip_str.startswith("172.") and addr.is_private:
                return (3, ip_str)
            if ip_str.startswith("100."):
                return (4, ip_str)
            return (2, ip_str)
        except ValueError:
            return (9, ip_str)

    # Keep primary default-route IP first if it's a normal LAN IP; otherwise sort by priority
    if len(candidates) > 1:
        first = candidates[0]
        rest = sorted(candidates[1:], key=_priority)
        if _priority(first)[0] <= 1:
            candidates = [first] + rest
        else:
            candidates = sorted(candidates, key=_priority)

    return candidates


class WeWrappedLocalServer:
    """Serves built web frontend + strictly read-only live local analytics endpoints."""

    def __init__(
        self,
        web_dist_dir: Path,
        year: int = 2026,
        port: int = 8787,
        host: str = "0.0.0.0",
        precomputed_personal: dict[str, Any] | None = None,
        analyzer: WeWrappedAnalyzer | None = None,
    ) -> None:
        self.web_dist_dir = web_dist_dir.resolve()
        self.year = year
        self.port = port
        self.host = host
        self._lock = threading.RLock()
        self._analyzer = analyzer
        self._personal_cache: dict[int, dict[str, Any]] = {}
        self._duo_cache: dict[tuple[int, str], dict[str, Any]] = {}
        self._group_cache: dict[tuple[int, str], dict[str, Any]] = {}
        if precomputed_personal is not None:
            self._personal_cache[year] = precomputed_personal

    def _get_analyzer(self) -> WeWrappedAnalyzer:
        with self._lock:
            if self._analyzer is None:
                reader = LocalWeChatReader()
                self._analyzer = WeWrappedAnalyzer(reader)
            return self._analyzer

    def get_personal(self, year: int) -> dict[str, Any]:
        with self._lock:
            if year not in self._personal_cache:
                self._personal_cache[year] = self._get_analyzer().generate_personal_report(year)
            return self._personal_cache[year]

    def get_duo(self, chat_id: str, year: int) -> dict[str, Any]:
        key = (year, chat_id)
        with self._lock:
            if key not in self._duo_cache:
                self._duo_cache[key] = self._get_analyzer().generate_duo_report(chat_id, year)
            return self._duo_cache[key]

    def get_group(self, chat_id: str, year: int) -> dict[str, Any]:
        key = (year, chat_id)
        with self._lock:
            if key not in self._group_cache:
                self._group_cache[key] = self._get_analyzer().generate_group_report(chat_id, year)
            return self._group_cache[key]

    def get_info(self) -> dict[str, Any]:
        personal = self.get_personal(self.year)
        ips = detect_lan_ips()
        lan_urls = [f"http://{ip}:{self.port}" for ip in ips]
        return {
            "ok": True,
            "localMode": True,
            "year": self.year,
            "selfName": personal["meta"]["selfName"],
            "localUrl": f"http://localhost:{self.port}",
            "primaryLanUrl": lan_urls[0] if lan_urls else f"http://localhost:{self.port}",
            "lanUrls": lan_urls,
            "topFriends": [
                {"chatId": f["chatId"], "name": f["name"], "total": f["total"]}
                for f in personal.get("topFriends", [])
            ],
            "topGroups": [
                {"chatId": g["chatId"], "name": g["name"], "mine": g["mine"], "total": g["total"]}
                for g in personal.get("topGroups", [])
            ],
        }

    def serve_forever(self) -> None:
        app = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, fmt: str, *args: Any) -> None:
                # Keep server stdout clean & privacy-safe (no query strings with names)
                pass

            def _send_json(self, payload: Any, status: int = 200) -> None:
                body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(body)

            def _send_bytes(self, body: bytes, content_type: str, extra_headers: dict[str, str] | None = None) -> None:
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                if extra_headers:
                    for k, v in extra_headers.items():
                        self.send_header(k, v)
                self.end_headers()
                self.wfile.write(body)

            def do_OPTIONS(self) -> None:
                self.send_response(HTTPStatus.NO_CONTENT)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
                self.end_headers()

            def do_GET(self) -> None:
                parsed = urlparse(self.path)
                path = parsed.path
                qs = parse_qs(parsed.query)

                try:
                    if path == "/api/info":
                        return self._send_json(app.get_info())

                    if path == "/api/report/personal":
                        yr = int(qs.get("year", [str(app.year)])[0])
                        return self._send_json(app.get_personal(yr))

                    if path == "/api/report/duo":
                        cid = qs.get("chat_id", [""])[0]
                        yr = int(qs.get("year", [str(app.year)])[0])
                        if not cid:
                            return self._send_json({"error": "missing chat_id"}, 400)
                        return self._send_json(app.get_duo(cid, yr))

                    if path == "/api/report/group":
                        cid = qs.get("chat_id", [""])[0]
                        yr = int(qs.get("year", [str(app.year)])[0])
                        if not cid:
                            return self._send_json({"error": "missing chat_id"}, 400)
                        return self._send_json(app.get_group(cid, yr))
                except Exception as exc:
                    return self._send_json({"error": str(exc)}, 500)

                # Static file hosting from packages/web/dist
                rel = path.lstrip("/") or "index.html"
                candidate = (app.web_dist_dir / rel).resolve()
                if not candidate.exists() or not candidate.is_file() or app.web_dist_dir not in candidate.parents and candidate != app.web_dist_dir / "index.html":
                    candidate = app.web_dist_dir / "index.html"

                if not candidate.exists():
                    return self._send_json({"error": "Web frontend not built yet. Run npm run build in packages/web."}, 404)

                ctype, _ = mimetypes.guess_type(str(candidate))
                ctype = ctype or "application/octet-stream"
                if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
                    ctype += "; charset=utf-8"
                self._send_bytes(candidate.read_bytes(), ctype)

            def do_POST(self) -> None:
                parsed = urlparse(self.path)
                if parsed.path == "/api/export-html":
                    try:
                        length = int(self.headers.get("Content-Length", "0"))
                        if length <= 0 or length > 8 * 1024 * 1024:
                            return self._send_json({"error": "invalid payload size"}, 400)
                        body = json.loads(self.rfile.read(length).decode("utf-8"))
                        report = body.get("report")
                        if not isinstance(report, dict):
                            return self._send_json({"error": "missing report object"}, 400)
                        html = build_standalone_html(report, app.web_dist_dir)
                        mode = report.get("mode", "personal")
                        yr = report.get("meta", {}).get("year", app.year)
                        fname = f"WeWrapped-{yr}-{mode}.html"
                        return self._send_bytes(
                            html.encode("utf-8"),
                            "text/html; charset=utf-8",
                            {"Content-Disposition": f'attachment; filename="{fname}"'},
                        )
                    except Exception as exc:
                        return self._send_json({"error": str(exc)}, 500)

                return self._send_json({"error": "not found"}, 404)

        httpd = ThreadingHTTPServer((self.host, self.port), Handler)
        info = self.get_info()
        print("\n" + "=" * 62)
        print(f"  WeWrapped {self.year} 本地跨端年度报告服务已启动 (纯本地·零上传)")
        print("=" * 62)
        print(f"  电脑访问:  {info['localUrl']}")
        for idx, url in enumerate(info["lanUrls"]):
            tag = "推荐手机扫码" if idx == 0 else "备用局域网"
            print(f"  手机访问 ({tag}): {url}")
        print("=" * 62 + "\n", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            httpd.server_close()
