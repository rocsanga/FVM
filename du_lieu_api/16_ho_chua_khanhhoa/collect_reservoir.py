#!/usr/bin/env python3
"""
collect_reservoir.py
Thu thập và lưu dữ liệu vận hành 17 hồ chứa tỉnh Khánh Hòa từ nguồn công khai:
  1. PDF Cục KTTV (kttv.gov.vn): đọc danh sách bài viết thủy văn + khung giờ chuẩn
     dbqg_lulu (0330, 0900, 1530, 2100, 2130) ở thuyvan1; bỏ dò mù dbqg_holu mặc định
     (chỉ bật khi truyền --include-holu). Lưu manifest raw/manifest.json để truy vết URL
     chính xác và không tải lại / không parse lại PDF đã xử lý khi chạy cron.
  2. API JSON https://luquetsatlo.nchmf.gov.vn (/LayerMapBox/InitVectorMucNuoc):
     dùng đúng trường thực tế (mucnuoc, thoigian), chỉ ghi nếu khớp 1 trong 17 hồ Khánh Hòa
     (tuyệt đối không trộn 11 trạm thủy văn sông vào file hồ chứa).
  3. Google News RSS (ghi tách riêng vào events_news.csv): tách lưu lượng m3/s theo ngữ cảnh
     cục bộ quanh từng tên hồ và lọc bỏ tin ngoài tỉnh không liên quan.

Nguyên tắc: append-only, không nội suy, thiếu dữ liệu để trống, truy vết nguồn đầy đủ.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import email.utils
import hashlib
import html as html_lib
import json
import logging
import random
import re
import time
import unicodedata
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import pdfplumber
import requests
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

TZ_VN = dt.timezone(dt.timedelta(hours=7))

# ---------------------------------------------------------------------------
# Danh mục 17 hồ chứa Khánh Hòa & từ điển chuẩn hóa tên (alias -> tên chuẩn)
# ---------------------------------------------------------------------------
RESERVOIR_ALIASES: dict[str, list[str]] = {
    "Đá Bàn": ["da ban", "ho da ban", "ho chua da ban", "ho chua nuoc da ban"],
    "Cam Ranh": ["cam ranh", "ho cam ranh", "ho chua cam ranh", "cam ranh thuong"],
    "Suối Dầu": ["suoi dau", "ho suoi dau", "ho chua suoi dau", "ho chua nuoc suoi dau"],
    "Hoa Sơn": ["hoa son", "ho hoa son", "ho chua hoa son"],
    "Tà Rục": ["ta ruc", "ho ta ruc", "ho chua ta ruc"],
    "Suối Trầu": ["suoi trau", "ho suoi trau", "ho chua suoi trau"],
    "Suối Hành": ["suoi hanh", "ho suoi hanh", "ho chua suoi hanh"],
    "Sông Cái": ["song cai", "ho song cai", "ho chua song cai", "ho chua nuoc song cai"],
    "Sông Sắt": ["song sat", "ho song sat", "ho chua song sat", "ho chua nuoc song sat"],
    "Sông Trâu": ["song trau", "ho song trau", "ho chua song trau"],
    "Sông Biêu": ["song bieu", "ho song bieu", "ho chua song bieu"],
    "Sông Than": ["song than", "ho song than", "ho chua song than", "ho chua nuoc song than"],
    "Sông Chò 1": ["song cho 1", "ho song cho 1", "ho chua song cho 1", "song cho", "ho song cho"],
    "Am Chúa": ["am chua", "ho am chua", "ho chua am chua"],
    "Ea Krông Rou": [
        "ea krong rou",
        "eakrong rou",
        "ea krongrou",
        "eakrongrou",
        "ho ea krong rou",
        "thuy dien ea krong rou",
        "krong rou",
    ],
    "Tiên Du": ["tien du", "ho tien du", "ho chua tien du"],
    "Láng Nhớt": ["lang nhot", "ho lang nhot", "ho chua lang nhot"],
}

# Các tên dễ trùng với tên sông hoặc tên xã/phường/thành phố trong văn bản xuôi
AMBIGUOUS_NAME_KEYS = {"song cai", "cam ranh", "hoa son", "suoi dau", "song cho"}

# Từ khóa nhận diện tin báo chí về hồ/tỉnh ngoài Khánh Hòa (dùng lọc nhiễu khi không khớp 17 hồ)
OUT_OF_PROVINCE_HINTS = (
    "song ba ha",
    "song hinh",
    "a vuong",
    "song tranh",
    "dak mi",
    "pleikrong",
    "ialy",
    "ban ve",
    "thac ba",
    "hoa binh",
    "tuyen quang",
    "tri an",
    "dau tieng",
    "don duong",
    "dai ninh",
    "dak lak",
    "gia lai",
    "phu yen",
    "quang ngai",
    "quang nam",
    "da nang",
    "thua thien hue",
    "lam dong",
)

# Ngưỡng mực nước tham khảo rộng (m) mặc định và theo hồ đã xác minh hồ sơ thiết kế
# CHỈ dùng để gắn cờ do_tin_cay_parse='thap' nếu nghi ngờ parse nhầm dấu thập phân (KHÔNG sửa/xóa số gốc).
DEFAULT_LEVEL_BOUNDS_M = (0.5, 650.0)
RESERVOIR_DESIGN_LIMITS_M: dict[str, tuple[float, float]] = {
    "Đá Bàn": (15.0, 75.0),         # MNC ~25m, MNDBT ~47.5m, đỉnh đập ~68.5m
    "Suối Dầu": (10.0, 55.0),       # MNC ~16m, MNDBT ~30.4m/40.81m, đỉnh đập ~47m
    "Hoa Sơn": (12.0, 55.0),        # MNC ~20m, MNDBT ~38.5m, đỉnh đập ~42.5m
    "Cam Ranh": (8.0, 45.0),        # MNC ~12m, MNDBT ~27.3m, đỉnh đập ~34.5m
    "Ea Krông Rou": (570.0, 620.0), # MNC ~590m, MNDBT ~606m, đỉnh đập ~610.5m
    "Sông Than": (140.0, 215.0),    # MNC ~165m, MNDBT ~199.8m, đỉnh đập ~208.5m
    "Sông Sắt": (110.0, 175.0),     # MNC ~125m, MNDBT ~153m, đỉnh đập ~160m
    "Sông Trâu": (45.0, 100.0),     # MNC ~58m, MNDBT ~83m, đỉnh đập ~90m
    "Sông Cái": (140.0, 210.0),     # Hồ Sông Cái (Bác Ái): MNC ~161m, MNDBT ~193m, đỉnh đập ~199m
}
SANITY_FLOW_MAX_M3S = 15000.0

TIMESERIES_COLUMNS = [
    "thoi_gian_quan_trac",
    "thoi_gian_phat_tin",
    "ten_ho",
    "ten_goc",
    "loai_so_lieu",
    "muc_nuoc_m",
    "ty_le_tich_nuoc_pct",
    "luu_luong_den_m3s",
    "luu_luong_ra_tong_m3s",
    "luu_luong_chay_may_m3s",
    "luu_luong_xa_mat_m3s",
    "luu_luong_xa_day_m3s",
    "so_cua_xa",
    "nguon",
    "url",
    "ten_file_pdf",
    "trang_pdf",
    "do_tin_cay_parse",
    "ghi_chu_loi",
    "ghi_chu",
]

NEWS_COLUMNS = [
    "thoi_gian_tin",
    "ten_ho",
    "luu_luong_xa_m3s",
    "trich_doan",
    "url",
]

# Đã kiểm chứng thực tế Giai đoạn 1: dbqg_lulu phát ở thuyvan1 theo chu kỳ chuẩn (<= 5 request/ngày)
KTTV_LULU_FOLDER = "thuyvan1"
KTTV_LULU_TIME_SLOTS = ("0330", "0900", "1530", "2100", "2130")
KTTV_HOLU_FOLDERS = ("thuyvan1", "thuyvan2")
KTTV_HOLU_TIME_SLOTS = ("0700", "0900", "1100", "1500", "1530", "1900", "2100")

# Khung tọa độ tỉnh Khánh Hòa (mở rộng gồm Ninh Thuận cũ) dùng kiểm kê trạm luquetsatlo
KHANHHOA_BBOX = (108.50, 11.30, 109.60, 12.90)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) KhanhHoaReservoirCollector/1.1",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
}


# ---------------------------------------------------------------------------
# Tiện ích chuẩn hóa chuỗi, số theo ngữ cảnh, thời gian & HTTP có retry/delay
# ---------------------------------------------------------------------------
def strip_accents(text: str) -> str:
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_str = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", ascii_str).strip().lower()


def build_alias_lookup() -> list[tuple[str, str]]:
    pairs: list[tuple[str, str]] = []
    for canonical, aliases in RESERVOIR_ALIASES.items():
        all_names = set(aliases) | {strip_accents(canonical)}
        for a in all_names:
            pairs.append((strip_accents(a), canonical))
    pairs.sort(key=lambda x: len(x[0]), reverse=True)
    return pairs


ALIAS_LOOKUP = build_alias_lookup()


def extract_raw_span(raw_text: str, canonical: str) -> str:
    cleaned = re.sub(r"\s+", " ", raw_text).strip()
    if len(cleaned) <= 60:
        return cleaned
    words = canonical.split()
    if words:
        m = re.search(
            rf"(?:hồ\s+chứa(?:\s+nước)?\s+|hồ\s+|thủy\s+điện\s+)?\S*{re.escape(words[-1])}\S*",
            cleaned,
            re.I,
        )
        if m:
            return m.group(0).strip(" ,.;:()")
    return canonical


def match_reservoir_name(raw_text: str, require_reservoir_context: bool = False) -> tuple[str, str] | None:
    """
    Trả về (ten_ho_chuan, ten_goc_khop) nếu khớp 1 trong 17 hồ Khánh Hòa.
    Khi require_reservoir_context=True, các tên dễ trùng sông/địa danh bắt buộc có từ khóa 'hồ/thủy điện' đứng ngay trước.
    """
    norm = strip_accents(raw_text)
    if not norm:
        return None
    has_res_ctx = bool(re.search(r"\b(ho chua|ho thuy|ho |thuy dien|dap tran|xa tran)\b", norm))
    for alias_norm, canonical in ALIAS_LOOKUP:
        pattern = rf"(?<![a-z0-9]){re.escape(alias_norm)}(?![a-z0-9])"
        m = re.search(pattern, norm)
        if not m:
            continue
        if require_reservoir_context and alias_norm in AMBIGUOUS_NAME_KEYS:
            prefix = norm[max(0, m.start() - 28): m.start()]
            if not re.search(r"\b(ho chua nuoc|ho chua|ho|thuy dien|dap)\s*$", prefix):
                continue
        elif require_reservoir_context and not has_res_ctx:
            continue
        return canonical, extract_raw_span(raw_text, canonical)
    return None


def find_all_reservoirs_with_spans(raw_text: str, require_context: bool = True) -> list[tuple[str, int, int]]:
    """Tìm TẤT CẢ các hồ Khánh Hòa xuất hiện trong chuỗi kèm vị trí (start, end) trên chuỗi chuẩn hóa."""
    norm = strip_accents(raw_text)
    if not norm:
        return []
    found: dict[str, tuple[int, int]] = {}
    has_res_ctx = bool(re.search(r"\b(ho chua|ho thuy|ho |thuy dien|dap tran|xa tran|xa lu|cua van)\b", norm))

    for alias_norm, canonical in ALIAS_LOOKUP:
        if canonical in found:
            continue
        pattern = rf"(?<![a-z0-9]){re.escape(alias_norm)}(?![a-z0-9])"
        for m in re.finditer(pattern, norm):
            if require_context and alias_norm in AMBIGUOUS_NAME_KEYS:
                prefix = norm[max(0, m.start() - 28): m.start()]
                suffix = norm[m.end(): min(len(norm), m.end() + 28)]
                # Chấp nhận nếu ngay trước có 'hồ/đập/thủy điện' hoặc ngay sau có 'hồ chứa'
                if not (
                    re.search(r"\b(ho chua nuoc|ho chua|ho|thuy dien|dap)\s*$", prefix)
                    or re.search(r"^\s*[-–—]?\s*(ho chua|ho nuoc)", suffix)
                ):
                    continue
            elif require_context and not has_res_ctx:
                continue
            found[canonical] = (m.start(), m.end())
            break

    return sorted([(ho, st, en) for ho, (st, en) in found.items()], key=lambda x: x[1])


def check_level_design_bounds(val_m: float, ten_ho: str, raw_str: str) -> str:
    lo_m, hi_m = RESERVOIR_DESIGN_LIMITS_M.get(ten_ho, DEFAULT_LEVEL_BOUNDS_M)
    if not (lo_m <= val_m <= hi_m):
        return f"muc_nuoc_ngoai_nguong_thiet_ke({lo_m}..{hi_m}m):{raw_str}"
    return ""


def parse_vn_number(raw: str | None, kind: str = "generic", ten_ho: str = "") -> tuple[float | None, bool, str]:
    """
    Chuyển số định dạng Việt Nam sang float theo ngữ cảnh cột (kind: 'level' | 'flow' | 'pct' | 'generic').
    Trả về (value, is_ambiguous, note). Không tự đoán liều khi định dạng hàng nghìn/thập phân mơ hồ.
    """
    if raw is None:
        return None, False, ""
    s_orig = str(raw).strip()
    if not s_orig or s_orig in {"-", "--", "—", "N/A", "na", "null", "None"}:
        return None, False, ""
    s = re.sub(r"[^\d.,\-]", "", s_orig)
    if not s or s in {"-", ".", ","}:
        return None, False, ""

    ambiguous = False
    note = ""

    if "." in s and "," in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "," in s:
        parts = s.split(",")
        if len(parts) == 2 and len(parts[1]) == 3 and parts[0].lstrip("-").isdigit() and int(parts[0].lstrip("-")) >= 1:
            if kind == "flow":
                # Lưu lượng xả dạng '1,250 m3/s' rất dễ là phân nghìn EN thay vì 1.25 m3/s -> đánh dấu mơ hồ
                ambiguous = True
                note = f"so_mo_ho_dau_phay_3_chu_so:{s_orig}"
                s = s.replace(",", "")
            else:
                s = s.replace(",", ".")
                ambiguous = True
                note = f"so_mo_ho_dau_phay_3_chu_so:{s_orig}"
        elif len(parts) == 2:
            s = s.replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "." in s:
        parts = s.split(".")
        if len(parts) == 2 and len(parts[1]) == 3 and parts[0].lstrip("-").isdigit() and int(parts[0].lstrip("-")) >= 1:
            if kind == "flow":
                # Chuẩn Việt Nam cho lưu lượng: '1.250 m3/s' = 1250 m3/s
                s = s.replace(".", "")
                ambiguous = True
                note = f"so_phan_nghin_dau_cham:{s_orig}"
        elif len(parts) > 2:
            s = s.replace(".", "")

    try:
        val = float(s)
    except ValueError:
        return None, True, f"khong_parse_duoc_so:{s_orig}"

    # Kiểm tra biên vật lý cơ bản cho flow & pct (level kiểm tra sau khi quy đổi cm -> m)
    if kind == "flow" and (val < 0 or val > SANITY_FLOW_MAX_M3S):
        ambiguous = True
        note = "; ".join(filter(None, [note, f"luu_luong_ngoai_nguong_tham_khao:{s_orig}"]))
    elif kind == "pct" and (val < 0 or val > 200):
        ambiguous = True
        note = "; ".join(filter(None, [note, f"ty_le_ngoai_nguong_tham_khao:{s_orig}"]))

    return val, ambiguous, note


def fmt_num(val: float | None, decimals: int = 2) -> str:
    if val is None:
        return ""
    if abs(val - round(val)) < 1e-9:
        return str(int(round(val)))
    return f"{val:.{decimals}f}".rstrip("0").rstrip(".")


def to_iso_vn(year: int, month: int, day: int, hour: int = 0, minute: int = 0, second: int = 0) -> str:
    return dt.datetime(year, month, day, hour, minute, second, tzinfo=TZ_VN).isoformat()


def polite_sleep(min_s: float = 1.0, max_s: float = 2.0) -> None:
    time.sleep(random.uniform(min_s, max_s))


def request_with_retry(
    session: requests.Session,
    method: str,
    url: str,
    *,
    max_retries: int = 3,
    timeout: int = 15,
    delay: bool = True,
    **kwargs: Any,
) -> requests.Response | None:
    for attempt in range(1, max_retries + 1):
        if delay:
            polite_sleep(1.0, 2.0)
        try:
            resp = session.request(method, url, timeout=timeout, verify=False, **kwargs)
            if resp.status_code == 404:
                return resp
            if 200 <= resp.status_code < 300:
                return resp
            if resp.status_code >= 500 or resp.status_code == 429:
                if attempt < max_retries:
                    time.sleep(1.5 * attempt)
                    continue
            return resp
        except requests.RequestException:
            if attempt < max_retries:
                time.sleep(1.5 * attempt)
                continue
            return None
    return None


# ---------------------------------------------------------------------------
# Quản lý CSV append-only, chống trùng lặp & manifest raw/
# ---------------------------------------------------------------------------
class AppendOnlyStore:
    def __init__(self, out_dir: Path) -> None:
        self.out_dir = out_dir
        self.ts_path = out_dir / "reservoir_timeseries.csv"
        self.news_path = out_dir / "events_news.csv"
        self.raw_dir = out_dir / "raw"
        self.manifest_path = self.raw_dir / "manifest.json"
        self.err_log_path = out_dir / "parse_errors.log"

        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.raw_dir.mkdir(parents=True, exist_ok=True)

        self._ensure_csv(self.ts_path, TIMESERIES_COLUMNS)
        self._ensure_csv(self.news_path, NEWS_COLUMNS)

        self.manifest: dict[str, dict[str, Any]] = self._load_manifest()
        self.latest_release: dict[tuple[str, str, str], str] = {}
        self.existing_ts_signatures: set[tuple[str, str, str, str, str]] = set()
        self.existing_news_keys: set[tuple[str, str]] = set()
        self._load_existing()

    @staticmethod
    def _ensure_csv(path: Path, columns: list[str]) -> None:
        if not path.exists() or path.stat().st_size == 0:
            with path.open("w", encoding="utf-8-sig", newline="") as f:
                csv.writer(f).writerow(columns)

    def _load_manifest(self) -> dict[str, dict[str, Any]]:
        if self.manifest_path.exists():
            try:
                data = json.loads(self.manifest_path.read_text(encoding="utf-8"))
                if isinstance(data, dict):
                    return data
            except Exception:
                pass
        return {}

    def save_manifest(self) -> None:
        self.manifest_path.write_text(json.dumps(self.manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    def _load_existing(self) -> None:
        with self.ts_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                key = (row.get("ten_ho", ""), row.get("thoi_gian_quan_trac", ""), row.get("loai_so_lieu", ""))
                rel = row.get("thoi_gian_phat_tin", "")
                if key[0] and key[1] and rel > self.latest_release.get(key, ""):
                    self.latest_release[key] = rel
                sig = (
                    row.get("ten_ho", ""),
                    row.get("thoi_gian_quan_trac", ""),
                    row.get("thoi_gian_phat_tin", ""),
                    row.get("loai_so_lieu", ""),
                    row.get("ten_file_pdf", "") or row.get("url", ""),
                )
                self.existing_ts_signatures.add(sig)

        with self.news_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                self.existing_news_keys.add((row.get("url", ""), row.get("ten_ho", "")))

    def append_timeseries_batch(self, rows: list[dict[str, str]]) -> int:
        best_in_batch: dict[tuple[str, str, str], dict[str, str]] = {}
        no_obs_time_rows: list[dict[str, str]] = []

        for r in rows:
            key = (r["ten_ho"], r["thoi_gian_quan_trac"], r["loai_so_lieu"])
            if not key[1]:
                no_obs_time_rows.append(r)
                continue
            prev = best_in_batch.get(key)
            if prev is None or r["thoi_gian_phat_tin"] >= prev["thoi_gian_phat_tin"]:
                best_in_batch[key] = r

        to_write: list[dict[str, str]] = []
        for key, r in best_in_batch.items():
            prev_rel = self.latest_release.get(key, "")
            sig = (r["ten_ho"], r["thoi_gian_quan_trac"], r["thoi_gian_phat_tin"], r["loai_so_lieu"], r["ten_file_pdf"] or r["url"])
            if sig in self.existing_ts_signatures:
                continue
            if prev_rel and r["thoi_gian_phat_tin"] <= prev_rel:
                continue
            to_write.append(r)
            self.latest_release[key] = r["thoi_gian_phat_tin"]
            self.existing_ts_signatures.add(sig)

        for r in no_obs_time_rows:
            sig = (r["ten_ho"], r["thoi_gian_quan_trac"], r["thoi_gian_phat_tin"], r["loai_so_lieu"], r["ten_file_pdf"] or r["url"])
            if sig in self.existing_ts_signatures:
                continue
            to_write.append(r)
            self.existing_ts_signatures.add(sig)

        if not to_write:
            return 0

        with self.ts_path.open("a", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=TIMESERIES_COLUMNS)
            for r in to_write:
                writer.writerow({col: r.get(col, "") for col in TIMESERIES_COLUMNS})
        return len(to_write)

    def append_news_batch(self, rows: list[dict[str, str]]) -> int:
        to_write = []
        for r in rows:
            k = (r.get("url", ""), r.get("ten_ho", ""))
            if k in self.existing_news_keys:
                continue
            self.existing_news_keys.add(k)
            to_write.append(r)
        if not to_write:
            return 0
        with self.news_path.open("a", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=NEWS_COLUMNS)
            for r in to_write:
                writer.writerow({col: r.get(col, "") for col in NEWS_COLUMNS})
        return len(to_write)


def setup_error_logger(log_path: Path) -> logging.Logger:
    logger = logging.getLogger("parse_errors")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    fh = logging.FileHandler(log_path, encoding="utf-8")
    fh.setFormatter(logging.Formatter("%(asctime)s | %(levelname)s | %(message)s"))
    logger.addHandler(fh)
    return logger


# ---------------------------------------------------------------------------
# NGUỒN 1: PDF CỤC KTTV (kttv.gov.vn) — tối ưu <= 5 req/ngày + quét bài viết
# ---------------------------------------------------------------------------
def parse_release_time_from_pdf(full_text: str, filename: str) -> str:
    date_m = re.search(r"ng[àa]y\s+(\d{1,2})\s+th[áa]ng\s+(\d{1,2})\s+n[ăa]m\s+(\d{4})", full_text, re.I)
    time_m = re.search(r"tin\s+ph[áa]t\s+l[úu]c\s*[:\-]?\s*(\d{1,2})\s*[h:]\s*(\d{2})", full_text, re.I)
    if date_m and time_m:
        try:
            return to_iso_vn(int(date_m.group(3)), int(date_m.group(2)), int(date_m.group(1)), int(time_m.group(1)), int(time_m.group(2)))
        except ValueError:
            pass
    fn_m = re.search(r"(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})", filename)
    if fn_m:
        try:
            return to_iso_vn(int(fn_m.group(1)), int(fn_m.group(2)), int(fn_m.group(3)), int(fn_m.group(4)), int(fn_m.group(5)))
        except ValueError:
            pass
    return ""


def parse_obs_time_from_text(text: str, ref_release_iso: str) -> str:
    ref_year = int(ref_release_iso[:4]) if len(ref_release_iso) >= 4 and ref_release_iso[:4].isdigit() else dt.datetime.now(TZ_VN).year
    ref_month = int(ref_release_iso[5:7]) if len(ref_release_iso) >= 7 else 1
    ref_day = int(ref_release_iso[8:10]) if len(ref_release_iso) >= 10 else 1

    m1 = re.search(
        r"(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?\s*(?:phút|phut)?\s*(?:,?\s*ng[àa]y)?\s*(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?",
        text,
        re.I,
    )
    if m1:
        hh, mm = int(m1.group(1)), int(m1.group(2) or 0)
        dd, mo = int(m1.group(3)), int(m1.group(4))
        yr = int(m1.group(5)) if m1.group(5) else ref_year
        if yr < 100:
            yr += 2000
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 1 <= mo <= 12 and 1 <= dd <= 31:
            try:
                return to_iso_vn(yr, mo, dd, hh, mm)
            except ValueError:
                pass

    m2 = re.search(
        r"(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?\s*(?:l[úu]c|v[àa]o|t[ạa]i)?\s*(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?",
        text,
        re.I,
    )
    if m2:
        dd, mo = int(m2.group(1)), int(m2.group(2))
        yr = int(m2.group(3)) if m2.group(3) else ref_year
        if yr < 100:
            yr += 2000
        hh, mm = int(m2.group(4)), int(m2.group(5) or 0)
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 1 <= mo <= 12 and 1 <= dd <= 31:
            try:
                return to_iso_vn(yr, mo, dd, hh, mm)
            except ValueError:
                pass

    m3 = re.search(r"(?:l[úu]c|h[ồo]i|v[àa]o\s+l[úu]c|t[ạa]i)\s*(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?", text, re.I)
    if m3 and ref_release_iso:
        hh, mm = int(m3.group(1)), int(m3.group(2) or 0)
        if 0 <= hh <= 23 and 0 <= mm <= 59:
            try:
                return to_iso_vn(ref_year, ref_month, ref_day, hh, mm)
            except ValueError:
                pass
    return ""


def detect_datum_note(text: str) -> str:
    """Chỉ bắt cụm từ hệ cao độ tường minh (không bắt nhầm 'Khí tượng Thủy văn Quốc gia')."""
    norm = strip_accents(text)
    if re.search(r"(he\s+cao\s+do|cao\s+do|moc\s+cao\s+do)\s+hon\s+dau|\bhon\s+dau\b", norm):
        return "he_cao_do: Hon Dau"
    if re.search(r"he\s+cao\s+do\s+vn[\-\s]?2000|\bvn[\-\s]?2000\b", norm):
        return "he_cao_do: VN-2000"
    if re.search(r"(he\s+cao\s+do|cao\s+do|moc\s+cao\s+do)\s+quoc\s+gia", norm):
        return "he_cao_do: Quoc gia"
    if re.search(r"(he\s+cao\s+do|cao\s+do)\s+gia\s+dinh", norm):
        return "he_cao_do: Gia dinh"
    return "he_cao_do: chua_neu_trong_nguon"


def classify_data_type(context_text: str) -> str:
    norm = strip_accents(context_text)
    if any(k in norm for k in ["du kien", "ke hoach dieu tiet", "kich ban", "se dieu tiet", "se xa"]):
        return "du_kien"
    if any(k in norm for k in ["du bao", "trong 6 gio toi", "trong 12 gio toi", "trong 24 gio toi", "co kha nang"]):
        return "du_bao"
    return "quan_trac"


def map_table_headers(header_row: list[str | None]) -> dict[str, int]:
    col_map: dict[str, int] = {}
    for idx, cell in enumerate(header_row):
        h = strip_accents(str(cell or ""))
        if not h:
            continue
        if any(k in h for k in ["ten ho", "ho chua", "cong trinh", "thuy dien"]):
            col_map.setdefault("name", idx)
        elif any(k in h for k in ["thoi gian", "gio do", "ngay gio", "thoi diem"]):
            col_map.setdefault("time", idx)
        elif any(k in h for k in ["muc nuoc", "mn ho", "z ho", "z(m)", "htl", "mnh"]):
            if not any(k in h for k in ["dang binh thuong", "chet", "mnbt", "mnc", "thiet ke"]):
                col_map.setdefault("level", idx)
        elif any(k in h for k in ["ty le", "dung tich %", "% w", "% dung tich", "tich nuoc"]):
            col_map.setdefault("pct", idx)
        elif any(k in h for k in ["q den", "luu luong den", "den ho", "qden", "qve"]):
            col_map.setdefault("q_in", idx)
        elif any(k in h for k in ["tong luu luong", "tong xa", "tong q", "q ra", "luu luong ra", "qra", "sigma qx"]):
            col_map.setdefault("q_out_total", idx)
        elif any(k in h for k in ["chay may", "nha may", "q cm", "qcm", "phat dien", "qxm"]):
            col_map.setdefault("q_turbine", idx)
        elif any(k in h for k in ["xa mat", "qua tran", "xa tran", "q tran", "qtran", "q xm", "qxt"]):
            col_map.setdefault("q_spill", idx)
        elif any(k in h for k in ["xa day", "cua day", "q day", "qday"]):
            col_map.setdefault("q_bottom", idx)
        elif any(k in h for k in ["so cua", "cua xa", "cua tran", "ncxm", "ncxs"]):
            col_map.setdefault("gates", idx)
    return col_map


def parse_pdf_tables_on_page(
    page: Any,
    page_num: int,
    page_text: str,
    release_iso: str,
    url: str,
    pdf_filename: str,
    doc_type: str,
    datum_note: str,
    err_logger: logging.Logger,
) -> list[dict[str, str]]:
    rows_out: list[dict[str, str]] = []
    try:
        tables = page.extract_tables() or []
    except Exception as exc:
        err_logger.warning("extract_tables loi | file=%s | page=%d | err=%s", pdf_filename, page_num, exc)
        return rows_out

    page_obs_time = parse_obs_time_from_text(page_text[:600], release_iso)
    page_data_type = classify_data_type(page_text[:400])
    hydro_tables_detected = 0

    for tbl in tables:
        if not tbl or len(tbl) < 2:
            continue
        # Hỗ trợ gộp 2 hoặc 3 dòng tiêu đề (đã xác minh ở PDF KTTV thực tế)
        header_candidates: list[tuple[int, list[str]]] = []
        if len(tbl) >= 4:
            h3 = [
                " ".join(str(tbl[r][i] or "") for r in range(3) if i < len(tbl[r])).strip()
                for i in range(len(tbl[0]))
            ]
            header_candidates.append((3, h3))
        if len(tbl) >= 3:
            h2 = [
                " ".join(str(tbl[r][i] or "") for r in range(2) if i < len(tbl[r])).strip()
                for i in range(len(tbl[0]))
            ]
            header_candidates.append((2, h2))
        header_candidates.append((1, [str(c or "") for c in tbl[0]]))

        col_map: dict[str, int] = {}
        start_row = 1
        header_blob = ""
        for sr, hc in header_candidates:
            cm = map_table_headers(hc)
            # Phải có ít nhất 1 cột chỉ số thủy văn (loại bảng 'Tỉnh | Xã, phường')
            has_metric_col = any(k in cm for k in ("level", "pct", "q_in", "q_out_total", "q_turbine", "q_spill", "q_bottom", "gates"))
            if has_metric_col and len(cm) >= 2:
                col_map = cm
                start_row = sr
                header_blob = strip_accents(" ".join(hc))
                break

        if not col_map:
            continue

        hydro_tables_detected += 1
        level_in_cm = "cm" in header_blob and "muc nuoc" in header_blob
        flow_in_ls = "l/s" in header_blob

        for row in tbl[start_row:]:
            if not row or not any(row):
                continue
            name_cell = (
                str(row[col_map["name"]] or "")
                if "name" in col_map and col_map["name"] < len(row)
                else " ".join(str(c or "") for c in row[:2])
            )
            matched = match_reservoir_name(name_cell, require_reservoir_context=False)
            if not matched:
                continue
            ten_ho, ten_goc = matched

            notes: list[str] = [datum_note]
            err_notes: list[str] = []

            def get_cell(k: str) -> str:
                if k not in col_map or col_map[k] >= len(row):
                    return ""
                return str(row[col_map[k]] or "").strip()

            raw_time = get_cell("time")
            obs_iso = parse_obs_time_from_text(raw_time, release_iso) or page_obs_time
            if not obs_iso:
                err_notes.append("khong_parse_duoc_thoi_gian_quan_trac")

            raw_lvl_cell = get_cell("level")
            level_val, level_amb, level_note = parse_vn_number(raw_lvl_cell, kind="level", ten_ho=ten_ho)
            if level_val is not None and level_in_cm:
                level_val /= 100.0
                notes.append("don_vi_goc_muc_nuoc: cm")
            if level_amb and level_note:
                err_notes.append(level_note)
            if level_val is not None:
                b_note = check_level_design_bounds(level_val, ten_ho, raw_lvl_cell)
                if b_note:
                    err_notes.append(b_note)

            pct_val, pct_amb, pct_note = parse_vn_number(get_cell("pct"), kind="pct")
            if pct_amb and pct_note:
                err_notes.append(pct_note)

            def parse_flow(col_key: str) -> str:
                raw_c = get_cell(col_key)
                norm_c = strip_accents(raw_c)
                if not raw_c:
                    return ""
                if "chua xa tran" in norm_c or "khong xa" in norm_c:
                    notes.append(f"{col_key}: {raw_c}")
                    return "0"
                v, amb, anote = parse_vn_number(raw_c, kind="flow")
                if amb and anote:
                    err_notes.append(f"{col_key}:{anote}")
                if v is None:
                    return ""
                if flow_in_ls:
                    v /= 1000.0
                    notes.append("don_vi_goc_luu_luong: l/s")
                return fmt_num(v)

            q_in = parse_flow("q_in")
            q_out_total = parse_flow("q_out_total")
            q_turb = parse_flow("q_turbine")
            q_spill = parse_flow("q_spill")
            q_bottom = parse_flow("q_bottom")

            raw_gates = get_cell("gates")
            gates_val = ""
            if raw_gates:
                if "khong" in strip_accents(raw_gates) or "dong" in strip_accents(raw_gates):
                    gates_val = "0"
                    notes.append(f"cua_xa: {raw_gates}")
                else:
                    gm = re.search(r"\d+", raw_gates)
                    if gm:
                        gates_val = gm.group(0)

            if not any([level_val is not None, pct_val is not None, q_in, q_out_total, q_turb, q_spill, q_bottom, gates_val]):
                err_logger.warning("Bang khop ten ho nhung thieu so lieu | file=%s | page=%d | ho=%s", pdf_filename, page_num, ten_ho)
                continue

            conf = "cao" if (obs_iso and not err_notes) else "thap"
            rows_out.append({
                "thoi_gian_quan_trac": obs_iso,
                "thoi_gian_phat_tin": release_iso,
                "ten_ho": ten_ho,
                "ten_goc": ten_goc,
                "loai_so_lieu": page_data_type,
                "muc_nuoc_m": fmt_num(level_val),
                "ty_le_tich_nuoc_pct": fmt_num(pct_val),
                "luu_luong_den_m3s": q_in,
                "luu_luong_ra_tong_m3s": q_out_total,
                "luu_luong_chay_may_m3s": q_turb,
                "luu_luong_xa_mat_m3s": q_spill,
                "luu_luong_xa_day_m3s": q_bottom,
                "so_cua_xa": gates_val,
                "nguon": f"kttv_pdf_{doc_type}_table",
                "url": url,
                "ten_file_pdf": pdf_filename,
                "trang_pdf": str(page_num),
                "do_tin_cay_parse": conf,
                "ghi_chu_loi": "; ".join(dict.fromkeys(err_notes)),
                "ghi_chu": "; ".join(dict.fromkeys(notes)),
            })

    # Phát hiện bảng Phụ lục / bảng số liệu bị nhúng dạng ảnh raster (đã kiểm chứng trên dbqg_lulu 11/2025)
    norm_pg = strip_accents(page_text)
    if hydro_tables_detected == 0 and len(getattr(page, "images", []) or []) > 0:
        if re.search(r"(phu luc\s*1|bang\s+muc\s+nuoc|bang\s+so\s+lieu|bang.*ho\s+chua)", norm_pg):
            err_logger.warning(
                "bang_nhung_dang_anh_can_ocr | file=%s | page=%d | images=%d",
                pdf_filename,
                page_num,
                len(page.images),
            )

    return rows_out


def parse_pdf_prose_on_page(
    page_text: str,
    page_num: int,
    release_iso: str,
    url: str,
    pdf_filename: str,
    doc_type: str,
    datum_note: str,
    already_found_reservoirs: set[str],
    err_logger: logging.Logger,
) -> list[dict[str, str]]:
    rows_out: list[dict[str, str]] = []
    if not page_text:
        return rows_out

    segments = re.split(r"(?:\n\s*\n|(?<=[.;])\s+)", page_text)
    current_section_type = "quan_trac"
    last_obs_iso = parse_obs_time_from_text(page_text[:500], release_iso)

    for seg in segments:
        seg_clean = re.sub(r"\s+", " ", seg).strip()
        if len(seg_clean) < 12:
            continue
        norm_seg = strip_accents(seg_clean)
        if re.search(r"^\s*1\.\s*hien trang", norm_seg):
            current_section_type = "quan_trac"
        elif re.search(r"^\s*2\.\s*du bao", norm_seg):
            current_section_type = "du_bao"

        seg_obs = parse_obs_time_from_text(seg_clean, release_iso)
        if seg_obs:
            last_obs_iso = seg_obs

        matched = match_reservoir_name(seg_clean, require_reservoir_context=True)
        if not matched:
            continue
        ten_ho, ten_goc = matched
        if ten_ho in already_found_reservoirs:
            continue

        if not re.search(r"(muc nuoc|luu luong|xa tran|xa dieu tiet|xa mat|xa day|chay may|cua xa|dung tich|tich nuoc|m3/s|chua xa)", norm_seg):
            continue

        loai = classify_data_type(seg_clean)
        if loai == "quan_trac" and current_section_type == "du_bao":
            loai = "du_bao"

        notes: list[str] = [datum_note]
        err_notes: list[str] = []

        muc_nuoc_m = ""
        m_lvl = re.search(r"m[ựư]c\s+n[ưu][ớo]c[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m|cm)\b", seg_clean, re.I)
        if m_lvl:
            v, amb, anote = parse_vn_number(m_lvl.group(1), kind="level", ten_ho=ten_ho)
            if amb and anote:
                err_notes.append(anote)
            if v is not None:
                if m_lvl.group(2).lower() == "cm":
                    v /= 100.0
                    notes.append("don_vi_goc_muc_nuoc: cm")
                b_note = check_level_design_bounds(v, ten_ho, m_lvl.group(1))
                if b_note:
                    err_notes.append(b_note)
                muc_nuoc_m = fmt_num(v)

        ty_le_pct = ""
        m_pct = re.search(r"(?:dung\s+t[íi]ch|t[íi]ch\s+n[ưu][ớo]c)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*%", seg_clean, re.I)
        if m_pct:
            vp, amb, anote = parse_vn_number(m_pct.group(1), kind="pct")
            if amb and anote:
                err_notes.append(anote)
            ty_le_pct = fmt_num(vp)

        def extract_flow_regex(pat: str, label: str) -> str:
            m_f = re.search(pat, seg_clean, re.I)
            if not m_f:
                return ""
            vf, amb, anote = parse_vn_number(m_f.group(1), kind="flow")
            if amb and anote:
                err_notes.append(f"{label}:{anote}")
            if vf is None:
                return ""
            unit = m_f.group(2).lower()
            if unit == "l/s":
                vf /= 1000.0
                notes.append(f"don_vi_goc_{label}: l/s")
            return fmt_num(vf)

        q_in = extract_flow_regex(
            r"(?:l[ưu]u\s+l[ưu][ợo]ng\s+[đd][ếe]n|q\s*[đd][ếe]n)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)",
            "q_in",
        )
        q_turb = extract_flow_regex(
            r"(?:ch[ạa]y\s+m[áa]y|nh[àa]\s+m[áa]y)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)",
            "q_turb",
        )

        q_spill = ""
        if "chua xa tran" in norm_seg:
            q_spill = "0"
            notes.append("chua xa tran")
        elif "khong xa" in norm_seg:
            q_spill = "0"
            notes.append("khong xa")
        else:
            q_spill = extract_flow_regex(
                r"(?:x[ảa]\s+tr[àa]n|qua\s+tr[àa]n|x[ảa]\s+m[ặa]t)[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)",
                "q_spill",
            )

        q_bottom = extract_flow_regex(
            r"x[ảa]\s+[đd][áa]y[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)",
            "q_bottom",
        )

        q_out = extract_flow_regex(
            r"(?:t[ổo]ng\s+l[ưu]u\s+l[ưu][ợo]ng\s+(?:x[ảa]|ra)|l[ưu]u\s+l[ưu][ợo]ng\s+x[ảa]\s+(?:[đd]i[ềe]u\s+ti[ếe]t|v[ềe]\s+h[ạa]\s+du|ra)?|[đd]ang\s+x[ảa])[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)",
            "q_out",
        )
        if not q_out and "khong xa" in norm_seg:
            q_out = "0"

        so_cua = ""
        m_gates = re.search(r"(\d+)\s*c[ửu]a\s*(?:x[ảa]|tr[àa]n|van)", seg_clean, re.I)
        if m_gates:
            so_cua = m_gates.group(1)

        for pat_t in (
            r"(b[ắa]t\s+[đd][ầa]u\s+x[ảa][^.,;]{0,45})",
            r"(k[ếe]t\s+th[úu]c\s+x[ảa][^.,;]{0,45}|[đd][óo]ng\s+c[ửu]a\s+tr[àa]n[^.,;]{0,45})",
        ):
            mt = re.search(pat_t, seg_clean, re.I)
            if mt:
                notes.append(mt.group(1).strip())

        if not any([muc_nuoc_m, ty_le_pct, q_in, q_out, q_turb, q_spill, q_bottom, so_cua]):
            err_logger.info("Doan van nhac ho nhung khong trich duoc so | file=%s | page=%d | ho=%s", pdf_filename, page_num, ten_ho)
            continue

        obs_iso = seg_obs or last_obs_iso
        if not obs_iso:
            err_notes.append("khong_parse_duoc_thoi_gian_quan_trac")
        elif not seg_obs:
            err_notes.append("thoi_gian_quan_trac_suy_tu_doan_truoc")

        conf = "cao" if (seg_obs and not err_notes) else "thap"
        rows_out.append({
            "thoi_gian_quan_trac": obs_iso,
            "thoi_gian_phat_tin": release_iso,
            "ten_ho": ten_ho,
            "ten_goc": ten_goc,
            "loai_so_lieu": loai,
            "muc_nuoc_m": muc_nuoc_m,
            "ty_le_tich_nuoc_pct": ty_le_pct,
            "luu_luong_den_m3s": q_in,
            "luu_luong_ra_tong_m3s": q_out,
            "luu_luong_chay_may_m3s": q_turb,
            "luu_luong_xa_mat_m3s": q_spill,
            "luu_luong_xa_day_m3s": q_bottom,
            "so_cua_xa": so_cua,
            "nguon": f"kttv_pdf_{doc_type}_prose",
            "url": url,
            "ten_file_pdf": pdf_filename,
            "trang_pdf": str(page_num),
            "do_tin_cay_parse": conf,
            "ghi_chu_loi": "; ".join(dict.fromkeys(err_notes)),
            "ghi_chu": "; ".join(dict.fromkeys(notes)),
        })
    return rows_out


def parse_kttv_pdf(
    pdf_path: Path,
    url: str,
    doc_type: str,
    err_logger: logging.Logger,
) -> list[dict[str, str]]:
    records: list[dict[str, str]] = []
    try:
        with pdfplumber.open(pdf_path) as pdf:
            page_texts: list[str] = []
            for idx, pg in enumerate(pdf.pages, start=1):
                try:
                    page_texts.append(pg.extract_text() or "")
                except Exception as exc:
                    err_logger.error("extract_text loi | file=%s | page=%d | err=%s", pdf_path.name, idx, exc)
                    page_texts.append("")

            full_text = "\n".join(page_texts)
            if not full_text.strip():
                err_logger.warning("PDF rong hoac scan anh khong co lop text | file=%s", pdf_path.name)
                return records

            release_iso = parse_release_time_from_pdf(full_text, pdf_path.name)
            datum_note = detect_datum_note(full_text)

            for idx, (pg, pg_txt) in enumerate(zip(pdf.pages, page_texts), start=1):
                tbl_rows = parse_pdf_tables_on_page(
                    pg, idx, pg_txt, release_iso, url, pdf_path.name, doc_type, datum_note, err_logger
                )
                found_on_page = {r["ten_ho"] for r in tbl_rows}
                prose_rows = parse_pdf_prose_on_page(
                    pg_txt, idx, release_iso, url, pdf_path.name, doc_type, datum_note, found_on_page, err_logger
                )
                records.extend(tbl_rows)
                records.extend(prose_rows)
    except Exception as exc:
        err_logger.error("Khong mo duoc PDF | file=%s | url=%s | err=%s", pdf_path.name, url, exc)
    return records


def discover_kttv_recent_pdf_links(
    session: requests.Session,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
) -> list[tuple[str, str, str]]:
    """
    Quét trực tiếp danh sách bài viết thủy văn trên trang chủ kttv.gov.vn để lấy link PDF thật
    (nếu ngày bài viết nằm trong khoảng --start .. --end). Trả về [(url, filename, doc_type)].
    """
    discovered: list[tuple[str, str, str]] = []
    resp = request_with_retry(session, "GET", "https://kttv.gov.vn/", max_retries=2, timeout=12, delay=False)
    if resp is None or resp.status_code != 200:
        return discovered

    post_links = sorted(
        set(
            re.findall(
                r'href=["\'](https?://kttv\.gov\.vn/kttv/vi-VN/\d+/[^"\']*(?:lu|thuy-van|ho-chua)[^"\']*-post\d+\.html)["\']',
                resp.text,
                re.I,
            )
        )
    )
    # Chỉ đọc tối đa 8 bài thủy văn mới nhất trên trang chủ để tránh request thừa
    for post_u in post_links[:8]:
        r_post = request_with_retry(session, "GET", post_u, max_retries=2, timeout=12, delay=True)
        if r_post is None or r_post.status_code != 200:
            continue
        pdfs = sorted(set(re.findall(r'(?:https?://kttv\.gov\.vn)?/+upload/[^\s"\'<>]+\.pdf', r_post.text, re.I)))
        for p in pdfs:
            clean_u = p if p.startswith("http") else f"https://kttv.gov.vn/{p.lstrip('/')}"
            clean_u = re.sub(r"(?<!:)//+", "/", clean_u)
            fn = clean_u.rsplit("/", 1)[-1]
            dm = re.search(r"(\d{4})(\d{2})(\d{2})", fn)
            if dm:
                try:
                    f_date = dt.date(int(dm.group(1)), int(dm.group(2)), int(dm.group(3)))
                    if not (start_date <= f_date <= end_date):
                        continue
                except ValueError:
                    pass
            dtype = "holu" if "holu" in fn.lower() else ("lulu" if "lulu" in fn.lower() else "post")
            discovered.append((clean_u, fn, dtype))
    if discovered:
        err_logger.info("Kham pha %d link PDF truc tiep tu bai viet kttv.gov.vn", len(discovered))
    return discovered


def collect_from_kttv(
    session: requests.Session,
    store: AppendOnlyStore,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
    *,
    include_holu: bool = False,
    reparse: bool = False,
) -> tuple[int, int, int]:
    """
    Thu thập PDF từ kttv.gov.vn:
      - Mặc định CHỈ quét 5 khung giờ chuẩn dbqg_lulu ở thuyvan1 (<= 5 req/ngày) + khám phá từ bài viết kttv.gov.vn.
      - Bỏ dbqg_holu khỏi vòng lặp mặc định (đã kiểm chứng 0/288 file cho Khánh Hòa); bật lại bằng --include-holu.
      - Dùng raw/manifest.json để giữ đúng URL gốc và bỏ qua PDF đã parse ở lần chạy trước.
    Trả về (pdfs_downloaded, pdfs_parsed, rows_added).
    """
    all_rows: list[dict[str, str]] = []
    pdfs_downloaded = 0
    pdfs_parsed = 0
    candidate_urls: dict[str, tuple[str, str]] = {}  # filename -> (url, doc_type)

    # 1. Khám phá link PDF trực tiếp từ bài viết thủy văn trên kttv.gov.vn (nếu khoảng ngày gần hiện tại)
    today = dt.datetime.now(TZ_VN).date()
    if end_date >= today - dt.timedelta(days=14):
        for u, fn, dtype in discover_kttv_recent_pdf_links(session, start_date, end_date, err_logger):
            candidate_urls.setdefault(fn, (u, dtype))

    # 2. Danh sách ứng viên khung giờ chuẩn dbqg_lulu (thuyvan1, 5 slot/ngày)
    cur = start_date
    while cur <= end_date:
        ymd_slash = cur.strftime("%Y/%m/%d")
        ymd = cur.strftime("%Y%m%d")
        for hhmm in KTTV_LULU_TIME_SLOTS:
            fn = f"dbqg_lulu_{ymd}_{hhmm}.pdf"
            u = f"https://kttv.gov.vn/upload/{KTTV_LULU_FOLDER}/{ymd_slash}/{fn}"
            candidate_urls.setdefault(fn, (u, "lulu"))
        if include_holu:
            for hhmm in KTTV_HOLU_TIME_SLOTS:
                fn = f"dbqg_holu_{ymd}_{hhmm}.pdf"
                # Sẽ thử thuyvan1 trước, nếu 404 thử thuyvan2 trong vòng tải
                u = f"https://kttv.gov.vn/upload/thuyvan1/{ymd_slash}/{fn}"
                candidate_urls.setdefault(fn, (u, "holu"))
        cur += dt.timedelta(days=1)

    for fn, (primary_url, doc_type) in sorted(candidate_urls.items()):
        local_path = store.raw_dir / fn
        man_entry = store.manifest.get(fn)

        if local_path.exists() and local_path.stat().st_size > 500:
            # Đã tải về rồi -> không tải lại; nếu đã parse và không truyền --reparse -> bỏ qua luôn!
            if man_entry and man_entry.get("parsed_ok") and not reparse:
                continue
            exact_url = (man_entry or {}).get("url") or primary_url
            recs = parse_kttv_pdf(local_path, exact_url, doc_type, err_logger)
            pdfs_parsed += 1
            all_rows.extend(recs)
            store.manifest[fn] = {
                "url": exact_url,
                "doc_type": doc_type,
                "sha256": hashlib.sha256(local_path.read_bytes()).hexdigest(),
                "bytes": local_path.stat().st_size,
                "downloaded_at": (man_entry or {}).get("downloaded_at") or dt.datetime.now(TZ_VN).replace(microsecond=0).isoformat(),
                "parsed_ok": True,
                "rows_extracted": len(recs),
            }
            continue

        # Chưa có trong raw/ -> tải về
        urls_to_try = [primary_url]
        if doc_type == "holu" and "/thuyvan1/" in primary_url:
            urls_to_try.append(primary_url.replace("/thuyvan1/", "/thuyvan2/"))

        for try_url in urls_to_try:
            resp = request_with_retry(session, "GET", try_url, max_retries=3, timeout=15, delay=True)
            if resp is None or resp.status_code == 404:
                continue
            ct = resp.headers.get("Content-Type", "").lower()
            if resp.status_code == 200 and ("pdf" in ct or resp.content[:4] == b"%PDF"):
                local_path.write_bytes(resp.content)
                pdfs_downloaded += 1
                print(f"  [KTTV] Tai thanh cong: {fn} ({len(resp.content):,} B)")
                recs = parse_kttv_pdf(local_path, try_url, doc_type, err_logger)
                pdfs_parsed += 1
                all_rows.extend(recs)
                store.manifest[fn] = {
                    "url": try_url,
                    "doc_type": doc_type,
                    "sha256": hashlib.sha256(resp.content).hexdigest(),
                    "bytes": len(resp.content),
                    "downloaded_at": dt.datetime.now(TZ_VN).replace(microsecond=0).isoformat(),
                    "parsed_ok": True,
                    "rows_extracted": len(recs),
                }
                break

    store.save_manifest()
    added = store.append_timeseries_batch(all_rows)
    return pdfs_downloaded, pdfs_parsed, added


# ---------------------------------------------------------------------------
# NGUỒN 2: API JSON luquetsatlo.nchmf.gov.vn (đúng schema mucnuoc/thoigian)
# ---------------------------------------------------------------------------
def parse_luquetsatlo_timestamp(raw_val: Any) -> str:
    if not raw_val:
        return ""
    s = str(raw_val).strip()
    m_ms = re.search(r"/Date\((\d+)\)/", s)
    if m_ms:
        return dt.datetime.fromtimestamp(int(m_ms.group(1)) / 1000.0, tz=TZ_VN).isoformat()
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M"):
        try:
            return dt.datetime.strptime(s[:19], fmt).replace(tzinfo=TZ_VN).isoformat()
        except ValueError:
            continue
    return ""


def collect_from_luquetsatlo_api(
    session: requests.Session,
    store: AppendOnlyStore,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
) -> tuple[int, int]:
    """
    Gọi API JSON thực tế POST /LayerMapBox/InitVectorMucNuoc.
    Đọc đúng trường thực tế (mucnuoc, thoigian) và GIỮ NGHIÊM NGUYÊN TẮC 'CHỈ HỒ CHỨA':
    11 trạm sông trong vùng Khánh Hòa bị bỏ qua (không trộn vào reservoir_timeseries.csv) và ghi chú minh bạch.
    Trả về (khanhhoa_river_stations_seen, reservoir_rows_added).
    """
    url_vec = "https://luquetsatlo.nchmf.gov.vn/LayerMapBox/InitVectorMucNuoc"
    now_vn = dt.datetime.now(TZ_VN).replace(minute=0, second=0, microsecond=0)
    release_iso = dt.datetime.now(TZ_VN).replace(microsecond=0).isoformat()

    # Chỉ truy vấn 1 mốc đại diện trong khoảng ngày (hoặc giờ hiện tại nếu chạy cron)
    query_dt = min(dt.datetime(end_date.year, end_date.month, end_date.day, 15, 0, 0, tzinfo=TZ_VN), now_vn)
    resp = request_with_retry(
        session,
        "POST",
        url_vec,
        data={"layerid": "mucnuoc", "thoigian": query_dt.strftime("%Y-%m-%d %H:%M:%S"), "opthoigian": "1"},
        max_retries=3,
        timeout=15,
        delay=True,
    )
    if resp is None or resp.status_code != 200 or len(resp.text) < 50:
        err_logger.warning("luquetsatlo API khong tra du lieu | status=%s", getattr(resp, "status_code", "ERR"))
        return 0, 0

    try:
        parsed = resp.json()
        if isinstance(parsed, str):
            parsed = json.loads(parsed)
        features = parsed.get("features", []) if isinstance(parsed, dict) else []
    except Exception as exc:
        err_logger.error("Parse JSON luquetsatlo loi | err=%s", exc)
        return 0, 0

    rows_out: list[dict[str, str]] = []
    kh_non_reservoir_count = 0
    w, s_lat, e, n_lat = KHANHHOA_BBOX

    for feat in features:
        props = feat.get("properties", {}) if isinstance(feat, dict) else {}
        ten_raw = str(props.get("ten") or "").strip()
        lon = float(props.get("kinhdo") or 0.0)
        lat = float(props.get("vido") or 0.0)
        in_kh = (w <= lon <= e) and (s_lat <= lat <= n_lat)

        matched = match_reservoir_name(ten_raw, require_reservoir_context=True) if ten_raw else None
        if not matched:
            if in_kh:
                kh_non_reservoir_count += 1
            continue

        ten_ho, ten_goc = matched
        obs_iso = parse_luquetsatlo_timestamp(props.get("thoigian"))
        raw_lvl = props.get("mucnuoc")
        if raw_lvl is None:
            raw_lvl = props.get("giatri")
        muc_nuoc, amb, anote = parse_vn_number(str(raw_lvl) if raw_lvl is not None else None, kind="level", ten_ho=ten_ho)
        if muc_nuoc is None:
            continue

        err_notes = []
        if not obs_iso:
            err_notes.append("khong_parse_duoc_thoi_gian_quan_trac")
        if amb and anote:
            err_notes.append(anote)
        b_note = check_level_design_bounds(muc_nuoc, ten_ho, str(raw_lvl))
        if b_note:
            err_notes.append(b_note)

        rows_out.append({
            "thoi_gian_quan_trac": obs_iso,
            "thoi_gian_phat_tin": release_iso,
            "ten_ho": ten_ho,
            "ten_goc": ten_goc,
            "loai_so_lieu": "quan_trac",
            "muc_nuoc_m": fmt_num(muc_nuoc),
            "ty_le_tich_nuoc_pct": "",
            "luu_luong_den_m3s": "",
            "luu_luong_ra_tong_m3s": "",
            "luu_luong_chay_may_m3s": "",
            "luu_luong_xa_mat_m3s": "",
            "luu_luong_xa_day_m3s": "",
            "so_cua_xa": "",
            "nguon": "luquetsatlo_api_json",
            "url": url_vec,
            "ten_file_pdf": "",
            "trang_pdf": "",
            "do_tin_cay_parse": "cao" if (obs_iso and not err_notes) else "thap",
            "ghi_chu_loi": "; ".join(err_notes),
            "ghi_chu": f"he_cao_do: chua_neu_trong_nguon; mahieu={props.get('mahieu', '')}",
        })

    if not rows_out and kh_non_reservoir_count > 0:
        err_logger.info(
            "luquetsatlo: tim thay %d tram song trong vung Khanh Hoa, 0/17 ho chua khop (giu 0 dong de khong tron tram song).",
            kh_non_reservoir_count,
        )

    added = store.append_timeseries_batch(rows_out)
    return kh_non_reservoir_count, added


# ---------------------------------------------------------------------------
# NGUỒN 3: GOOGLE NEWS RSS (tách lưu lượng cục bộ từng hồ + lọc nhiễu ngoài tỉnh)
# ---------------------------------------------------------------------------
def extract_local_discharge_near_span(norm_text: str, start_idx: int, end_idx: int, total_reservoirs_in_text: int) -> str:
    """
    Trích lưu lượng xả (m3/s) trong cửa sổ ngữ cảnh cục bộ quanh tên hồ vừa khớp.
    Ưu tiên đoạn NGAY SAU tên hồ (0..90 ký tự), sau đó đoạn NGAY TRƯỚC (-75..0 ký tự).
    Nếu bài chỉ nhắc đúng 1 hồ duy nhất thì cho phép tìm rộng hơn trong cùng tiêu đề/mô tả.
    """
    flow_pat = r"(\d+(?:[.,]\d+)?)\s*(?:m3\s*/\s*(?:s|giay)|m\s*3\s*/\s*(?:s|giay))"
    # 1. Ngay sau tên hồ
    after = norm_text[end_idx: min(len(norm_text), end_idx + 95)]
    m_after = re.search(flow_pat, after)
    if m_after:
        v, _, _ = parse_vn_number(m_after.group(1), kind="flow")
        if v is not None:
            return fmt_num(v)
    # 2. Ngay trước tên hồ (vd: "xả tràn gần 674m3/s hồ Sông Cái")
    before = norm_text[max(0, start_idx - 85): start_idx]
    matches_before = list(re.finditer(flow_pat, before))
    if matches_before:
        v, _, _ = parse_vn_number(matches_before[-1].group(1), kind="flow")
        if v is not None:
            return fmt_num(v)
    # 3. Chỉ khi cả bài chỉ nhắc 1 hồ duy nhất mới tìm toàn đoạn
    if total_reservoirs_in_text == 1:
        m_any = re.search(flow_pat, norm_text)
        if m_any:
            v, _, _ = parse_vn_number(m_any.group(1), kind="flow")
            if v is not None:
                return fmt_num(v)
    return ""


def collect_from_google_news_rss(
    session: requests.Session,
    store: AppendOnlyStore,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
) -> tuple[int, int]:
    """Trả về (filtered_out_noise, rows_added) ghi tách riêng vào events_news.csv."""
    q = f'Khánh Hòa xả tràn hồ after:{start_date.isoformat()} before:{(end_date + dt.timedelta(days=1)).isoformat()}'
    rss_url = f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl=vi&gl=VN&ceid=VN:vi"
    resp = request_with_retry(session, "GET", rss_url, max_retries=3, timeout=15, delay=True)
    if resp is None or resp.status_code != 200:
        err_logger.warning("Google News RSS loi | status=%s", getattr(resp, "status_code", "ERR"))
        return 0, 0

    try:
        root = ET.fromstring(resp.content)
    except ET.ParseError as exc:
        err_logger.error("Parse XML Google News RSS loi | err=%s", exc)
        return 0, 0

    rows_out: list[dict[str, str]] = []
    filtered_noise = 0

    for item in root.findall("./channel/item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        pub_raw = (item.findtext("pubDate") or "").strip()
        desc_raw = re.sub(r"<[^>]+>", " ", html_lib.unescape(item.findtext("description") or ""))
        snippet = re.sub(r"\s+", " ", f"{html_lib.unescape(title)} — {desc_raw}").strip()
        norm_sn = strip_accents(snippet).replace("m³/s", "m3/s").replace("m³/giay", "m3/giay").replace("m³", "m3")
        norm_title = strip_accents(html_lib.unescape(title)).replace("m³/s", "m3/s").replace("m³/giay", "m3/giay").replace("m³", "m3")

        pub_iso = ""
        if pub_raw:
            try:
                pub_iso = email.utils.parsedate_to_datetime(pub_raw).astimezone(TZ_VN).isoformat()
            except Exception:
                pub_iso = ""

        # Tìm tất cả hồ Khánh Hòa kèm vị trí xuất hiện
        matched_spans = find_all_reservoirs_with_spans(snippet, require_context=True)

        if matched_spans:
            for ho, st_idx, en_idx in matched_spans:
                q_local = extract_local_discharge_near_span(norm_sn, st_idx, en_idx, len(matched_spans))
                rows_out.append({
                    "thoi_gian_tin": pub_iso,
                    "ten_ho": ho,
                    "luu_luong_xa_m3s": q_local,
                    "trich_doan": snippet[:400],
                    "url": link,
                })
        else:
            # Không khớp tên cụ thể 1 trong 17 hồ -> CHỈ giữ nếu tiêu đề/mô tả thật sự nói về hồ chứa Khánh Hòa
            # và KHÔNG phải tin của hồ/tỉnh ngoài (vd: Sông Ba Hạ, Đắk Lắk...)
            mentions_kh = "khanh hoa" in norm_title or "khanh hoa" in norm_sn
            mentions_reservoir_action = bool(re.search(r"\b(ho chua|xa lu|xa tran|dieu tiet|cua van|dap)\b", norm_title))
            is_out_of_prov = any(h in norm_title for h in OUT_OF_PROVINCE_HINTS) and "khanh hoa" not in norm_title
            if not mentions_kh or not mentions_reservoir_action or is_out_of_prov:
                filtered_noise += 1
                continue
            rows_out.append({
                "thoi_gian_tin": pub_iso,
                "ten_ho": "",
                "luu_luong_xa_m3s": "",
                "trich_doan": snippet[:400],
                "url": link,
            })

    added = store.append_news_batch(rows_out)
    return filtered_noise, added


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------
def parse_args() -> argparse.Namespace:
    today = dt.datetime.now(TZ_VN).date()
    p = argparse.ArgumentParser(description="Thu thập dữ liệu 17 hồ chứa tỉnh Khánh Hòa (append-only, truy vết nguồn).")
    p.add_argument("--start", default=today.isoformat(), help="Ngày bắt đầu YYYY-MM-DD (mặc định: hôm nay)")
    p.add_argument("--end", default=today.isoformat(), help="Ngày kết thúc YYYY-MM-DD (mặc định: hôm nay)")
    p.add_argument(
        "--out-dir",
        default=str(Path(__file__).resolve().parent),
        help="Thư mục lưu CSV/raw/log (mặc định: thư mục chứa script)",
    )
    p.add_argument("--include-holu", action="store_true", help="Bật thêm dò dbqg_holu (mặc định TẮT vì đã kiểm chứng không có hồ Khánh Hòa)")
    p.add_argument("--reparse", action="store_true", help="Buộc đọc lại các PDF đã có trong raw/manifest.json")
    p.add_argument("--skip-kttv", action="store_true", help="Bỏ qua nguồn PDF kttv.gov.vn")
    p.add_argument("--skip-luquetsatlo", action="store_true", help="Bỏ qua API luquetsatlo.nchmf.gov.vn")
    p.add_argument("--skip-news", action="store_true", help="Bỏ qua Google News RSS")
    return p.parse_args()


def main() -> int:
    args = parse_args()
    start_date = dt.date.fromisoformat(args.start)
    end_date = dt.date.fromisoformat(args.end)
    if end_date < start_date:
        raise SystemExit("Lỗi: --end phải lớn hơn hoặc bằng --start.")

    out_dir = Path(args.out_dir).resolve()
    store = AppendOnlyStore(out_dir)
    err_logger = setup_error_logger(store.err_log_path)

    session = requests.Session()
    session.headers.update(HEADERS)

    print(f"[FVM Reservoir Collector v1.1] Khoảng ngày: {start_date} .. {end_date} | Thư mục lưu: {out_dir}")

    if not args.skip_kttv:
        n_dl, n_parsed, n_ts_kttv = collect_from_kttv(
            session,
            store,
            start_date,
            end_date,
            err_logger,
            include_holu=args.include_holu,
            reparse=args.reparse,
        )
        print(f"  1) KTTV PDF       : tải mới {n_dl} PDF, parse {n_parsed} PDF, ghi mới {n_ts_kttv} dòng -> reservoir_timeseries.csv")

    if not args.skip_luquetsatlo:
        n_river_kh, n_ts_lq = collect_from_luquetsatlo_api(session, store, start_date, end_date, err_logger)
        print(
            f"  2) LuquetSatlo API: thấy {n_river_kh} trạm sông Khánh Hòa (bỏ qua theo nguyên tắc chỉ hồ chứa), "
            f"ghi mới {n_ts_lq} dòng -> reservoir_timeseries.csv"
        )

    if not args.skip_news:
        n_noise, n_news = collect_from_google_news_rss(session, store, start_date, end_date, err_logger)
        print(f"  3) Google News RSS: lọc bỏ {n_noise} tin nhiễu/ngoài tỉnh, ghi mới {n_news} dòng -> events_news.csv")

    print(f"Hoàn tất. Manifest PDF: {store.manifest_path} | Nhật ký lỗi: {store.err_log_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
