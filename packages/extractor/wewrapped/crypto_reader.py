"""Strictly read-only WeChat 4.x SQLCipher 4 database reader & key discovery.

Security & Privacy Design:
- Opens decrypted cache SQLite files strictly in read-only URI mode (?mode=ro).
- Never modifies WeChat binaries, app directories, or live databases.
- Never prints or logs raw encryption keys.
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes as wt
import hashlib
import hmac as hmac_mod
import json
import os
import re
import sqlite3
import struct
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

from Crypto.Cipher import AES

PAGE_SZ = 4096
KEY_SZ = 32
SALT_SZ = 16
RESERVE_SZ = 80
SQLITE_HDR = b"SQLite format 3\x00"
WAL_HEADER_SZ = 32
WAL_FRAME_HEADER_SZ = 24

WINDOWS_CONFIG_CIPHER_NAME = b"com.Tencent.WCDB.Config.Cipher"
WINDOWS_CONFIG_XOR_MASK = bytes.fromhex(
    "d2c7442458020000004889442450488b"
    "450048844c2448488944254048584c24"
)
WINDOWS_MAX_USER_ADDRESS = 0x0000_8000_0000_0000
WINDOWS_CONFIG_BLOB_MAX = 1024
WINDOWS_CONFIG_LITERAL_RE = re.compile(rb"[xX]'([0-9a-fA-F]{64,192})'")


def default_state_dir() -> Path:
    return Path.home() / ".wewrapped"


def readonly_connect(db_path: str) -> sqlite3.Connection:
    uri = Path(db_path).resolve().as_uri() + "?mode=ro"
    conn = sqlite3.connect(uri, uri=True, timeout=15.0)
    conn.text_factory = lambda b: b.decode("utf-8", errors="replace")
    return conn


def discover_wechat_account_dir(configured_dir: str = "") -> Path | None:
    """Auto-discover the active WeChat 4.x xwechat_files account directory."""
    if configured_dir:
        p = Path(configured_dir).expanduser()
        if p.is_dir():
            return p

    candidates_root: list[Path] = [Path.home() / "Documents" / "xwechat_files"]
    if os.name == "nt":
        try:
            buf = ctypes.create_unicode_buffer(260)
            ctypes.windll.shell32.SHGetFolderPathW(None, 5, None, 0, buf)
            if buf.value:
                sh_docs = Path(buf.value) / "xwechat_files"
                if sh_docs not in candidates_root:
                    candidates_root.append(sh_docs)
        except Exception:
            pass

    best: tuple[float, Path] | None = None
    for root in candidates_root:
        if not root.is_dir():
            continue
        for child in root.iterdir():
            if not child.is_dir():
                continue
            if child.name.lower() in {"all_users", "backup", "applet"}:
                continue
            db_storage = child / "db_storage"
            if db_storage.is_dir():
                try:
                    mtime = (db_storage / "session" / "session.db").stat().st_mtime
                except OSError:
                    mtime = db_storage.stat().st_mtime
                if best is None or mtime > best[0]:
                    best = (mtime, child)
    return best[1] if best else None


def verify_enc_key(enc_key: bytes, db_page1: bytes) -> bool:
    salt = db_page1[:SALT_SZ]
    mac_salt = bytes(b ^ 0x3A for b in salt)
    try:
        mac_key = hashlib.pbkdf2_hmac("sha512", enc_key, mac_salt, 2, dklen=KEY_SZ)
        hmac_data = db_page1[SALT_SZ : PAGE_SZ - RESERVE_SZ + 16]
        stored_hmac = db_page1[PAGE_SZ - 64 : PAGE_SZ]
        hm = hmac_mod.new(mac_key, hmac_data, hashlib.sha512)
        hm.update(struct.pack("<I", 1))
        if hm.digest() == stored_hmac:
            return True
    except Exception:
        pass
    try:
        mac_key = hashlib.pbkdf2_hmac("sha1", enc_key, mac_salt, 64000, dklen=KEY_SZ)
        hmac_data = db_page1[SALT_SZ : PAGE_SZ - 32]
        stored_hmac = db_page1[PAGE_SZ - 32 : PAGE_SZ - 12]
        hm = hmac_mod.new(mac_key, hmac_data, hashlib.sha1)
        hm.update(struct.pack("<I", 1))
        return hm.digest()[:20] == stored_hmac
    except Exception:
        return False


def decrypt_page(enc_key: bytes, page_data: bytes, pgno: int) -> bytes:
    iv = page_data[PAGE_SZ - RESERVE_SZ : PAGE_SZ - RESERVE_SZ + 16]
    cipher = AES.new(enc_key, AES.MODE_CBC, iv)
    if pgno == 1:
        decrypted = cipher.decrypt(page_data[SALT_SZ : PAGE_SZ - RESERVE_SZ])
        return SQLITE_HDR + decrypted + b"\x00" * RESERVE_SZ
    decrypted = cipher.decrypt(page_data[: PAGE_SZ - RESERVE_SZ])
    return decrypted + b"\x00" * RESERVE_SZ


def full_decrypt(db_path: str, out_path: str, enc_key: bytes) -> int:
    file_size = os.path.getsize(db_path)
    total_pages = file_size // PAGE_SZ
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp_out = out_path + f".tmp.{os.getpid()}"
    chunk_pages = 256
    zero_res = b"\x00" * RESERVE_SZ
    try:
        with open(db_path, "rb") as fin, open(tmp_out, "wb") as fout:
            pgno = 1
            while pgno <= total_pages:
                n_pages = min(chunk_pages, total_pages - pgno + 1)
                raw = fin.read(n_pages * PAGE_SZ)
                if not raw:
                    break
                out_parts = []
                actual = len(raw) // PAGE_SZ
                for i in range(actual):
                    off = i * PAGE_SZ
                    page = raw[off : off + PAGE_SZ]
                    iv = page[PAGE_SZ - RESERVE_SZ : PAGE_SZ - RESERVE_SZ + 16]
                    cipher = AES.new(enc_key, AES.MODE_CBC, iv)
                    if pgno == 1:
                        dec = cipher.decrypt(page[SALT_SZ : PAGE_SZ - RESERVE_SZ])
                        out_parts.append(SQLITE_HDR + dec + zero_res)
                    else:
                        dec = cipher.decrypt(page[: PAGE_SZ - RESERVE_SZ])
                        out_parts.append(dec + zero_res)
                    pgno += 1
                fout.write(b"".join(out_parts))
        os.replace(tmp_out, out_path)
    except Exception:
        try:
            os.remove(tmp_out)
        except OSError:
            pass
        raise
    return total_pages


def read_wal_salts(wal_path: str) -> tuple[int, int, int]:
    if not os.path.exists(wal_path):
        return (0, 0, 0)
    try:
        sz = os.path.getsize(wal_path)
        if sz < WAL_HEADER_SZ:
            return (0, 0, sz)
        with open(wal_path, "rb") as f:
            hdr = f.read(WAL_HEADER_SZ)
        if len(hdr) < WAL_HEADER_SZ:
            return (0, 0, sz)
        s1, s2 = struct.unpack(">II", hdr[16:24])
        return (s1, s2, sz)
    except OSError:
        return (0, 0, 0)


def decrypt_wal(
    wal_path: str,
    out_path: str,
    enc_key: bytes,
    start_offset: int = WAL_HEADER_SZ,
) -> tuple[int, int]:
    if not os.path.exists(wal_path):
        return (0, 0)
    wal_size = os.path.getsize(wal_path)
    if wal_size <= WAL_HEADER_SZ:
        return (0, WAL_HEADER_SZ)
    patched = 0
    end_off = start_offset
    with open(wal_path, "rb") as wf, open(out_path, "r+b") as df:
        wal_hdr = wf.read(WAL_HEADER_SZ)
        if len(wal_hdr) < WAL_HEADER_SZ:
            return (0, 0)
        wal_salt1, wal_salt2 = struct.unpack(">II", wal_hdr[16:24])
        frame_size = WAL_FRAME_HEADER_SZ + PAGE_SZ
        pos = max(WAL_HEADER_SZ, start_offset)
        wf.seek(pos)
        while pos + frame_size <= wal_size:
            fh = wf.read(WAL_FRAME_HEADER_SZ)
            if len(fh) < WAL_FRAME_HEADER_SZ:
                break
            pgno = struct.unpack(">I", fh[0:4])[0]
            frame_salt1, frame_salt2 = struct.unpack(">II", fh[8:16])
            ep = wf.read(PAGE_SZ)
            if len(ep) < PAGE_SZ:
                break
            pos += frame_size
            end_off = pos
            if pgno == 0 or pgno > 2_000_000:
                continue
            if frame_salt1 != wal_salt1 or frame_salt2 != wal_salt2:
                continue
            dec = decrypt_page(enc_key, ep, pgno)
            df.seek((pgno - 1) * PAGE_SZ)
            df.write(dec)
            patched += 1
    return (patched, end_off)


def _normalize_key_lookup(all_keys: dict[str, Any], rel_key: str) -> dict[str, Any] | None:
    for v in (rel_key, rel_key.replace("/", "\\"), rel_key.replace("\\", "/")):
        if v in all_keys:
            return all_keys[v]
    return None


class FastDBCache:
    """Thread-safe mtime + incremental WAL decrypted SQLite cache."""

    def __init__(self, all_keys: dict[str, Any], db_dir: str, cache_dir: Path) -> None:
        self._all_keys = all_keys
        self._db_dir = db_dir
        self._cache_dir = cache_dir
        self._meta_file = cache_dir / "_mtimes.json"
        self._lock = threading.RLock()
        self._meta: dict[str, dict[str, Any]] = {}
        cache_dir.mkdir(parents=True, exist_ok=True)
        self._load_meta()

    def _cache_path(self, rel_key: str) -> str:
        norm = rel_key.replace("\\", "/")
        h = hashlib.md5(norm.encode("utf-8")).hexdigest()[:12]
        return str(self._cache_dir / f"{Path(norm).stem}_{h}.db")

    def _load_meta(self) -> None:
        if self._meta_file.exists():
            try:
                self._meta = json.loads(self._meta_file.read_text(encoding="utf-8"))
            except Exception:
                self._meta = {}

    def _save_meta(self) -> None:
        try:
            tmp = str(self._meta_file) + ".tmp"
            Path(tmp).write_text(json.dumps(self._meta, indent=2), encoding="utf-8")
            os.replace(tmp, self._meta_file)
        except OSError:
            pass

    def get(self, rel_key: str) -> str | None:
        with self._lock:
            key_info = _normalize_key_lookup(self._all_keys, rel_key)
            if not key_info:
                return None
            norm_key = rel_key.replace("\\", "/")
            db_path = os.path.join(self._db_dir, *norm_key.split("/"))
            wal_path = db_path + "-wal"
            if not os.path.exists(db_path):
                return None

            try:
                st = os.stat(db_path)
                db_mt, db_sz = st.st_mtime, st.st_size
                wal_mt = os.path.getmtime(wal_path) if os.path.exists(wal_path) else 0.0
            except OSError:
                return None

            wal_s1, wal_s2, wal_sz = read_wal_salts(wal_path)
            out_path = self._cache_path(norm_key)
            prev = self._meta.get(norm_key)

            if (
                prev
                and os.path.exists(out_path)
                and prev.get("db_mt") == db_mt
                and prev.get("db_sz") == db_sz
                and prev.get("wal_mt") == wal_mt
                and prev.get("wal_sz") == wal_sz
            ):
                return out_path

            enc_key = bytes.fromhex(key_info["enc_key"])

            if (
                prev
                and os.path.exists(out_path)
                and prev.get("db_mt") == db_mt
                and prev.get("db_sz") == db_sz
                and wal_s1 != 0
                and prev.get("wal_s1") == wal_s1
                and prev.get("wal_s2") == wal_s2
                and wal_sz >= int(prev.get("wal_end", WAL_HEADER_SZ))
            ):
                _, end_off = decrypt_wal(
                    wal_path,
                    out_path,
                    enc_key,
                    start_offset=int(prev.get("wal_end", WAL_HEADER_SZ)),
                )
            else:
                full_decrypt(db_path, out_path, enc_key)
                end_off = WAL_HEADER_SZ
                if os.path.exists(wal_path) and wal_sz > WAL_HEADER_SZ:
                    _, end_off = decrypt_wal(wal_path, out_path, enc_key, start_offset=WAL_HEADER_SZ)

            self._meta[norm_key] = {
                "db_mt": db_mt,
                "db_sz": db_sz,
                "wal_mt": wal_mt,
                "wal_sz": wal_sz,
                "wal_s1": wal_s1,
                "wal_s2": wal_s2,
                "wal_end": end_off,
                "path": out_path,
            }
            self._save_meta()
            return out_path


if os.name == "nt":
    _kernel32 = ctypes.windll.kernel32

    class _MBI(ctypes.Structure):
        _fields_ = [
            ("BaseAddress", ctypes.c_uint64),
            ("AllocationBase", ctypes.c_uint64),
            ("AllocationProtect", wt.DWORD),
            ("_pad1", wt.DWORD),
            ("RegionSize", ctypes.c_uint64),
            ("State", wt.DWORD),
            ("Protect", wt.DWORD),
            ("Type", wt.DWORD),
            ("_pad2", wt.DWORD),
        ]


def _get_weixin_pids() -> list[tuple[int, int]]:
    r = subprocess.run(
        ["tasklist", "/FI", "IMAGENAME eq Weixin.exe", "/FO", "CSV", "/NH"],
        capture_output=True,
        text=True,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    pids: list[tuple[int, int]] = []
    for line in r.stdout.strip().splitlines():
        if not line.strip():
            continue
        parts = line.strip('"').split('","')
        if len(parts) >= 5:
            pid = int(parts[1])
            mem = int(parts[4].replace(",", "").replace(" K", "").strip() or "0")
            pids.append((pid, mem))
    pids.sort(key=lambda x: x[1], reverse=True)
    return pids


def _read_proc_mem(h: int, addr: int, sz: int) -> bytes | None:
    buf = ctypes.create_string_buffer(sz)
    n = ctypes.c_size_t(0)
    if _kernel32.ReadProcessMemory(h, ctypes.c_uint64(addr), buf, sz, ctypes.byref(n)):
        return buf.raw[: n.value]
    return None


def _enum_proc_regions(h: int) -> list[tuple[int, int]]:
    regs: list[tuple[int, int]] = []
    addr = 0
    mbi = _MBI()
    readable = {0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80}
    while addr < 0x7FFFFFFFFFFF:
        if _kernel32.VirtualQueryEx(h, ctypes.c_uint64(addr), ctypes.byref(mbi), ctypes.sizeof(mbi)) == 0:
            break
        if mbi.State == 0x1000 and mbi.Protect in readable and 0 < mbi.RegionSize < 500 * 1024 * 1024:
            regs.append((mbi.BaseAddress, mbi.RegionSize))
        nxt = mbi.BaseAddress + mbi.RegionSize
        if nxt <= addr:
            break
        addr = nxt
    return regs


def _xor_repeat(data: bytes, mask: bytes) -> bytes:
    mlen = len(mask)
    return bytes(b ^ mask[i % mlen] for i, b in enumerate(data))


def _u64(data: bytes, off: int) -> int:
    if off < 0 or off + 8 > len(data):
        return 0
    return struct.unpack_from("<Q", data, off)[0]


def _probable_key(data: bytes) -> bool:
    return len(data) == KEY_SZ and len(set(data)) >= 15 and data not in {b"\x00" * KEY_SZ, b"\xff" * KEY_SZ}


def extract_all_db_keys(db_dir: str, output_path: Path) -> dict[str, Any]:
    """Read-only Config.Cipher scan on running Weixin.exe to derive verified DB keys."""
    if os.name != "nt":
        raise RuntimeError("Windows WeChat 4.x key discovery requires Windows")

    db_files: list[tuple[str, str, int, str, bytes]] = []
    salt_to_dbs: dict[str, list[str]] = {}
    for root, _, files in os.walk(db_dir):
        for name in files:
            if not name.endswith(".db") or name.endswith("-wal") or name.endswith("-shm"):
                continue
            fp = os.path.join(root, name)
            sz = os.path.getsize(fp)
            if sz < PAGE_SZ:
                continue
            with open(fp, "rb") as f:
                page1 = f.read(PAGE_SZ)
            rel = os.path.relpath(fp, db_dir)
            salt_hex = page1[:SALT_SZ].hex()
            db_files.append((rel, fp, sz, salt_hex, page1))
            salt_to_dbs.setdefault(salt_hex, []).append(rel)

    pids = _get_weixin_pids()
    if not pids:
        raise RuntimeError("未检测到正在运行的微信进程 (Weixin.exe)，请先登录电脑版微信后重试。")

    key_map: dict[str, str] = {}
    remaining = set(salt_to_dbs.keys())
    t0 = time.time()

    for pid, _ in pids:
        if not remaining:
            break
        h = _kernel32.OpenProcess(0x0410, False, pid)
        if not h:
            continue
        try:
            regs = _enum_proc_regions(h)
            needle_addrs: set[int] = set()
            for base, size in regs:
                data = _read_proc_mem(h, base, size)
                if not data:
                    continue
                pos = data.find(WINDOWS_CONFIG_CIPHER_NAME)
                while pos >= 0:
                    needle_addrs.add(base + pos)
                    pos = data.find(WINDOWS_CONFIG_CIPHER_NAME, pos + 1)

            if not needle_addrs:
                continue

            patterns = [
                struct.pack("<Q", a) + struct.pack("<Q", len(WINDOWS_CONFIG_CIPHER_NAME))
                for a in needle_addrs
            ]
            seen_cands: set[tuple[str, str | None]] = set()
            for base, size in regs:
                if not remaining:
                    break
                data = _read_proc_mem(h, base, size)
                if not data:
                    continue
                for pat in patterns:
                    pos = data.find(pat)
                    while pos >= 0:
                        node = _read_proc_mem(h, base + pos - 0x10, 0x50)
                        if node and len(node) >= 0x40:
                            if _u64(node, 0x10) in needle_addrs and _u64(node, 0x18) == len(WINDOWS_CONFIG_CIPHER_NAME):
                                cfg_ptr = _u64(node, 0x28)
                                if 0x10000 <= cfg_ptr < WINDOWS_MAX_USER_ADDRESS:
                                    obj = _read_proc_mem(h, cfg_ptr + 0x88, 0x28)
                                    if obj and len(obj) >= 0x18:
                                        dptr = _u64(obj, 0x8)
                                        dlen = _u64(obj, 0x10)
                                        if 0 < dlen <= WINDOWS_CONFIG_BLOB_MAX and 0x10000 <= dptr < WINDOWS_MAX_USER_ADDRESS:
                                            blob = _read_proc_mem(h, dptr, int(dlen))
                                            if blob and len(blob) == dlen:
                                                decoded = _xor_repeat(blob, WINDOWS_CONFIG_XOR_MASK)
                                                for m in WINDOWS_CONFIG_LITERAL_RE.finditer(decoded):
                                                    run = m.group(1).decode("ascii").lower()
                                                    if len(run) < 64:
                                                        continue
                                                    khex = run[:64]
                                                    esalt = run[64:96] if len(run) >= 96 else None
                                                    cand = (khex, esalt)
                                                    if cand in seen_cands:
                                                        continue
                                                    seen_cands.add(cand)
                                                    kbytes = bytes.fromhex(khex)
                                                    if not _probable_key(kbytes):
                                                        continue
                                                    targets = [esalt] if esalt in remaining else list(remaining)
                                                    for sh in targets:
                                                        for _rel, _fp, _sz, s, p1 in db_files:
                                                            if s == sh and verify_enc_key(kbytes, p1):
                                                                key_map[sh] = khex
                                                                remaining.discard(sh)
                                                                break
                        pos = data.find(pat, pos + 1)
        finally:
            _kernel32.CloseHandle(h)

    result: dict[str, Any] = {}
    for rel, _fp, sz, salt_hex, _p1 in db_files:
        if salt_hex in key_map:
            result[rel] = {
                "enc_key": key_map[salt_hex],
                "salt": salt_hex,
                "size_mb": round(sz / 1024 / 1024, 1),
            }

    if not result:
        raise RuntimeError("未能从微信进程中匹配到本地数据库密钥，请确认电脑版微信已登录并处于 4.x 版本。")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = str(output_path) + ".tmp"
    Path(tmp).write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, output_path)
    return {"matched": len(result), "total": len(db_files), "elapsed_sec": round(time.time() - t0, 2), "keys": result}


class LocalWeChatReader:
    """High-level read-only facade over WeChat 4.x local DBs."""

    def __init__(self, account_dir: str = "", state_dir: Path | None = None, refresh_keys: bool = False) -> None:
        self.state_dir = state_dir or default_state_dir()
        self.state_dir.mkdir(parents=True, exist_ok=True)

        acct = discover_wechat_account_dir(account_dir or os.environ.get("WECHAT_ACCOUNT_DIR", ""))
        if not acct:
            raise RuntimeError("未找到本地微信 4.x 数据目录 (Documents/xwechat_files)。")
        self.account_dir = acct
        self.db_dir = str(acct / "db_storage")

        # Prefer reusing existing verified cache dir if ~/.wechat-readonly-mcp already exists (zero duplicate disk space!)
        mcp_dir = Path.home() / ".wechat-readonly-mcp"
        if not refresh_keys and (mcp_dir / "all_keys.json").exists() and (mcp_dir / "db_cache").is_dir():
            self.keys_path = mcp_dir / "all_keys.json"
            self.cache_dir = mcp_dir / "db_cache"
        else:
            self.keys_path = self.state_dir / "all_keys.json"
            self.cache_dir = self.state_dir / "db_cache"

        if refresh_keys or not self.keys_path.exists():
            res = extract_all_db_keys(self.db_dir, self.keys_path)
            self.all_keys = res["keys"]
        else:
            self.all_keys = json.loads(self.keys_path.read_text(encoding="utf-8"))

        self.cache = FastDBCache(self.all_keys, self.db_dir, self.cache_dir)
        self.self_uid = self._infer_self_uid()

    def _infer_self_uid(self) -> str:
        name = self.account_dir.name
        m = re.fullmatch(r"(.+)_([0-9a-fA-F]{4,})", name)
        return m.group(1) if m else name

    def message_db_keys(self) -> list[str]:
        found = [
            k.replace("\\", "/")
            for k in self.all_keys
            if re.fullmatch(r"message/message_\d+\.db", k.replace("\\", "/"))
        ]
        found.sort()
        return found

    def get_db(self, rel_key: str) -> str | None:
        return self.cache.get(rel_key)
