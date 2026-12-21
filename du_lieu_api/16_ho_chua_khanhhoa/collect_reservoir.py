#!/usr/bin/env python3
"""
collect_reservoir.py
Thu thập và lưu dữ liệu vận hành hồ chứa tỉnh Khánh Hòa từ nguồn công khai:
  1. PDF bản tin Cục KTTV tại kttv.gov.vn (dbqg_holu & dbqg_lulu, thuyvan1 & thuyvan2)
  2. API JSON của https://luquetsatlo.nchmf.gov.vn (/LayerMapBox/InitVectorMucNuoc, ...)
  3. Google News RSS (ghi tách riêng vào events_news.csv, tuyệt đối không trộn vào file chính)

Nguyên tắc: append-only, không nội suy, thiếu dữ liệu để trống, truy vết nguồn đầy đủ.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import email.utils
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

# Các tên dễ trùng với tên sông/địa danh nếu đứng một mình ngoài bảng hồ chứa
AMBIGUOUS_NAME_KEYS = {"song cai", "cam ranh", "hoa son", "suoi dau", "song cho"}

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

# Khung giờ phổ biến bản tin thủy văn / hồ chứa quốc gia (UTC+7)
KTTV_FOLDERS = ("thuyvan1", "thuyvan2")
KTTV_DOC_TYPES = ("holu", "lulu")
KTTV_TIME_SLOTS = (
    "0330", "0400", "0700", "0800", "0900", "0930",
    "1100", "1300", "1400", "1500", "1530", "1700",
    "1900", "2000", "2100", "2130", "2300",
)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) KhanhHoaReservoirCollector/1.0",
    "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
}


# ---------------------------------------------------------------------------
# Tiện ích chuẩn hóa chuỗi, số, thời gian & HTTP có retry/delay
# ---------------------------------------------------------------------------
def strip_accents(text: str) -> str:
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_str = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", ascii_str).strip().lower()


def build_alias_lookup() -> list[tuple[str, str]]:
    """Trả về danh sách (alias_norm, canonical_name) sắp xếp dài -> ngắn để tránh khớp nhầm chuỗi con."""
    pairs: list[tuple[str, str]] = []
    for canonical, aliases in RESERVOIR_ALIASES.items():
        all_names = set(aliases) | {strip_accents(canonical)}
        for a in all_names:
            pairs.append((strip_accents(a), canonical))
    pairs.sort(key=lambda x: len(x[0]), reverse=True)
    return pairs


ALIAS_LOOKUP = build_alias_lookup()


def match_reservoir_name(raw_text: str, require_reservoir_context: bool = False) -> tuple[str, str] | None:
    """
    Trả về (ten_ho_chuan, ten_goc_khop) nếu khớp 1 trong 17 hồ Khánh Hòa.
    Khi require_reservoir_context=True (đọc văn bản xuôi), các tên dễ trùng sông/địa danh
    phải có từ khóa ngữ cảnh 'hồ', 'hồ chứa', 'thủy điện' đứng gần.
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
            # Kiểm tra 25 ký tự trước vị trí khớp phải có từ khóa hồ/thủy điện (tránh 'sông Cái Nha Trang', 'TP Cam Ranh')
            prefix = norm[max(0, m.start() - 25): m.start()]
            if not re.search(r"\b(ho chua nuoc|ho chua|ho|thuy dien|dap)\s*$", prefix):
                continue
        elif require_reservoir_context and not has_res_ctx:
            continue
        # Trích đoạn gốc gần đúng từ raw_text
        raw_match = extract_raw_span(raw_text, canonical)
        return canonical, raw_match
    return None


def extract_raw_span(raw_text: str, canonical: str) -> str:
    """Lấy lại tên gốc gần nhất trong chuỗi chưa bỏ dấu."""
    cleaned = re.sub(r"\s+", " ", raw_text).strip()
    if len(cleaned) <= 60:
        return cleaned
    # Tìm cụm từ gần khớp theo regex không phân biệt hoa thường
    words = canonical.split()
    if words:
        m = re.search(rf"(?:hồ\s+chứa(?:\s+nước)?\s+|hồ\s+|thủy\s+điện\s+)?\S*{re.escape(words[-1])}\S*", cleaned, re.I)
        if m:
            return m.group(0).strip(" ,.;:()")
    return canonical


def parse_vn_number(raw: str | None) -> float | None:
    """Chuyển số định dạng Việt Nam (dấu phẩy thập phân, dấu chấm phân nghìn) sang float."""
    if raw is None:
        return None
    s = str(raw).strip()
    if not s or s in {"-", "--", "—", "N/A", "na", "null", "None"}:
        return None
    s = re.sub(r"[^\d.,\-]", "", s)
    if not s or s in {"-", ".", ","}:
        return None
    # Trường hợp có cả '.' và ',' -> xác định dấu thập phân là dấu đứng sau cùng
    if "." in s and "," in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "," in s:
        # Nếu chỉ có 1 dấu phẩy và sau đó != 3 chữ số -> thập phân VN (vd 12,45 hoặc 0,5)
        parts = s.split(",")
        if len(parts) == 2 and len(parts[1]) != 3:
            s = s.replace(",", ".")
        elif len(parts) == 2 and len(parts[0]) <= 3 and len(parts[1]) == 3:
            # Có thể là 1,250 m3/s hoặc 12,345 m — giữ nguyên nhận diện thập phân nếu < 1000? Không đoán liều
            s = s.replace(",", ".")
        else:
            s = s.replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None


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
    """Gọi HTTP với delay 1–2s, timeout, retry tối đa 3 lần; bỏ qua ngay 404."""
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
# Quản lý CSV append-only & chống trùng lặp
# ---------------------------------------------------------------------------
class AppendOnlyStore:
    def __init__(self, out_dir: Path) -> None:
        self.out_dir = out_dir
        self.ts_path = out_dir / "reservoir_timeseries.csv"
        self.news_path = out_dir / "events_news.csv"
        self.raw_dir = out_dir / "raw"
        self.err_log_path = out_dir / "parse_errors.log"
        self.out_dir.mkdir(parents=True, exist_ok=True)
        self.raw_dir.mkdir(parents=True, exist_ok=True)

        self._ensure_csv(self.ts_path, TIMESERIES_COLUMNS)
        self._ensure_csv(self.news_path, NEWS_COLUMNS)

        # (ten_ho, thoi_gian_quan_trac, loai_so_lieu) -> thoi_gian_phat_tin mới nhất đã ghi
        self.latest_release: dict[tuple[str, str, str], str] = {}
        # Tránh lặp dòng y hệt khi thoi_gian_quan_trac bị trống
        self.existing_ts_signatures: set[tuple[str, str, str, str, str]] = set()
        self.existing_news_keys: set[tuple[str, str]] = set()
        self._load_existing()

    @staticmethod
    def _ensure_csv(path: Path, columns: list[str]) -> None:
        if not path.exists() or path.stat().st_size == 0:
            with path.open("w", encoding="utf-8-sig", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(columns)

    def _load_existing(self) -> None:
        with self.ts_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                key = (
                    row.get("ten_ho", ""),
                    row.get("thoi_gian_quan_trac", ""),
                    row.get("loai_so_lieu", ""),
                )
                rel = row.get("thoi_gian_phat_tin", "")
                if key[0] and key[1]:
                    prev = self.latest_release.get(key, "")
                    if rel > prev:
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
            reader = csv.DictReader(f)
            for row in reader:
                self.existing_news_keys.add((row.get("url", ""), row.get("ten_ho", "")))

    def append_timeseries_batch(self, rows: list[dict[str, str]]) -> int:
        """
        Giữ file append-only (không sửa/xóa dòng cũ):
        - Trong cùng lô thu thập, cùng (ten_ho, thoi_gian_quan_trac, loai_so_lieu) chỉ giữ dòng có thoi_gian_phat_tin sau cùng.
        - So với file đã ghi: bỏ qua nếu bản tin cũ hơn hoặc bằng bản tin mới nhất đã lưu.
        """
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
# NGUỒN 1: PDF CỤC KTTV (kttv.gov.vn — dbqg_holu & dbqg_lulu)
# ---------------------------------------------------------------------------
def parse_release_time_from_pdf(full_text: str, filename: str) -> str:
    """Trích thoi_gian_phat_tin (+07:00) từ văn bản PDF hoặc fallback tên file YYYYMMDD_HHMM."""
    # Tìm ngày phát trong tiêu đề: "ngày 20 tháng 11 năm 2025"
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
    """Trích thời gian quan trắc ghi trong bảng/đoạn văn bản (KHÔNG lấy giờ phát tin)."""
    ref_year = int(ref_release_iso[:4]) if len(ref_release_iso) >= 4 and ref_release_iso[:4].isdigit() else dt.datetime.now(TZ_VN).year
    ref_month = int(ref_release_iso[5:7]) if len(ref_release_iso) >= 7 else 1
    ref_day = int(ref_release_iso[8:10]) if len(ref_release_iso) >= 10 else 1

    # Dạng đầy đủ: "07h00 ngày 20/11/2025" hoặc "07 giờ 30 ngày 20/11" hoặc "20/11/2025 07:00"
    m1 = re.search(
        r"(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?\s*(?:phút|phut)?\s*(?:,?\s*ng[àa]y)?\s*(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?",
        text,
        re.I,
    )
    if m1:
        hh = int(m1.group(1))
        mm = int(m1.group(2) or 0)
        dd = int(m1.group(3))
        mo = int(m1.group(4))
        yr_raw = m1.group(5)
        yr = int(yr_raw) if yr_raw else ref_year
        if yr < 100:
            yr += 2000
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 1 <= mo <= 12 and 1 <= dd <= 31:
            try:
                return to_iso_vn(yr, mo, dd, hh, mm)
            except ValueError:
                pass

    # Dạng "ngày 20/11/2025 lúc 07h00"
    m2 = re.search(
        r"(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{2,4}))?\s*(?:l[úu]c|v[àa]o|t[ạa]i)?\s*(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?",
        text,
        re.I,
    )
    if m2:
        dd = int(m2.group(1))
        mo = int(m2.group(2))
        yr_raw = m2.group(3)
        yr = int(yr_raw) if yr_raw else ref_year
        if yr < 100:
            yr += 2000
        hh = int(m2.group(4))
        mm = int(m2.group(5) or 0)
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 1 <= mo <= 12 and 1 <= dd <= 31:
            try:
                return to_iso_vn(yr, mo, dd, hh, mm)
            except ValueError:
                pass

    # Chỉ có giờ trong ngày phát tin: "lúc 7 giờ" / "hồi 08h00"
    m3 = re.search(r"(?:l[úu]c|h[ồo]i|v[àa]o\s+l[úu]c|t[ạa]i)\s*(\d{1,2})\s*(?:h|giờ|gio|:)\s*(\d{2})?", text, re.I)
    if m3 and ref_release_iso:
        hh = int(m3.group(1))
        mm = int(m3.group(2) or 0)
        if 0 <= hh <= 23 and 0 <= mm <= 59:
            try:
                return to_iso_vn(ref_year, ref_month, ref_day, hh, mm)
            except ValueError:
                pass

    return ""


def detect_datum_note(text: str) -> str:
    norm = strip_accents(text)
    notes = []
    if "hon dau" in norm:
        notes.append("he_cao_do: Hon Dau")
    elif "vn2000" in norm or "vn-2000" in norm:
        notes.append("he_cao_do: VN-2000")
    elif "cao do quoc gia" in norm or "he quoc gia" in norm:
        notes.append("he_cao_do: Quoc gia")
    elif "gia dinh" in norm:
        notes.append("he_cao_do: Gia dinh")
    return "; ".join(notes)


def classify_data_type(context_text: str) -> str:
    norm = strip_accents(context_text)
    if any(k in norm for k in ["du kien", "ke hoach dieu tiet", "kich ban", "se dieu tiet", "se xa"]):
        return "du_kien"
    if any(k in norm for k in ["du bao", "trong 6 gio toi", "trong 12 gio toi", "trong 24 gio toi", "co kha nang"]):
        return "du_bao"
    return "quan_trac"


def map_table_headers(header_row: list[str | None]) -> dict[str, int]:
    """Ánh xạ linh hoạt tiêu đề cột bảng hồ chứa PDF sang trường chuẩn."""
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
        elif any(k in h for k in ["q den", "luu luong den", "den ho", "qden"]):
            col_map.setdefault("q_in", idx)
        elif any(k in h for k in ["tong luu luong", "tong xa", "tong q", "q ra", "luu luong ra", "qra"]):
            col_map.setdefault("q_out_total", idx)
        elif any(k in h for k in ["chay may", "nha may", "q cm", "qcm", "phat dien"]):
            col_map.setdefault("q_turbine", idx)
        elif any(k in h for k in ["xa mat", "qua tran", "xa tran", "q tran", "qtran", "q xm"]):
            col_map.setdefault("q_spill", idx)
        elif any(k in h for k in ["xa day", "cua day", "q day", "qday"]):
            col_map.setdefault("q_bottom", idx)
        elif any(k in h for k in ["so cua", "cua xa", "cua tran"]):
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

    for tbl in tables:
        if not tbl or len(tbl) < 2:
            continue
        # Gộp 2 dòng tiêu đề đầu nếu bảng bị gộp header
        header_candidates = [tbl[0]]
        if len(tbl) >= 3:
            merged_h = [
                f"{tbl[0][i] or ''} {tbl[1][i] or ''}".strip() if i < len(tbl[1]) else (tbl[0][i] or "")
                for i in range(len(tbl[0]))
            ]
            header_candidates.insert(0, merged_h)

        col_map: dict[str, int] = {}
        start_row = 1
        for cand_idx, hc in enumerate(header_candidates):
            cm = map_table_headers(hc)
            if len(cm) >= 2:
                col_map = cm
                start_row = 2 if cand_idx == 0 and len(tbl) >= 3 else 1
                break

        if not col_map:
            continue

        # Kiểm tra đơn vị tiêu đề
        header_blob = strip_accents(" ".join(str(c or "") for c in tbl[0]))
        level_in_cm = "cm" in header_blob and "muc nuoc" in header_blob
        flow_in_ls = "l/s" in header_blob

        for r_idx, row in enumerate(tbl[start_row:], start=start_row):
            if not row or not any(row):
                continue
            name_cell = str(row[col_map["name"]] or "") if "name" in col_map and col_map["name"] < len(row) else " ".join(str(c or "") for c in row[:2])
            matched = match_reservoir_name(name_cell, require_reservoir_context=False)
            if not matched:
                continue
            ten_ho, ten_goc = matched

            notes: list[str] = []
            err_notes: list[str] = []
            if datum_note:
                notes.append(datum_note)

            def get_cell(k: str) -> str:
                if k not in col_map or col_map[k] >= len(row):
                    return ""
                return str(row[col_map[k]] or "").strip()

            raw_time = get_cell("time")
            obs_iso = parse_obs_time_from_text(raw_time, release_iso) or page_obs_time
            if not obs_iso:
                err_notes.append("khong_parse_duoc_thoi_gian_quan_trac")

            level_val = parse_vn_number(get_cell("level"))
            if level_val is not None and level_in_cm:
                level_val = level_val / 100.0
                notes.append("don_vi_goc_muc_nuoc: cm")

            pct_val = parse_vn_number(get_cell("pct"))

            def parse_flow(col_key: str) -> str:
                raw_c = get_cell(col_key)
                norm_c = strip_accents(raw_c)
                if not raw_c:
                    return ""
                if "chua xa tran" in norm_c or "khong xa" in norm_c:
                    notes.append(f"{col_key}: {raw_c}")
                    return "0"
                v = parse_vn_number(raw_c)
                if v is None:
                    return ""
                if flow_in_ls:
                    v = v / 1000.0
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

            has_any_metric = any([level_val is not None, pct_val is not None, q_in, q_out_total, q_turb, q_spill, q_bottom, gates_val])
            if not has_any_metric:
                err_notes.append("khop_ten_ho_trong_bang_nhung_khong_doc_duoc_so_lieu")
                err_logger.warning("Bang thieu so lieu | file=%s | page=%d | ho=%s | row=%s", pdf_filename, page_num, ten_ho, row)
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
                "ghi_chu_loi": "; ".join(err_notes),
                "ghi_chu": "; ".join(dict.fromkeys(notes)),
            })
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
    """Trích xuất mô tả hồ đang xả / mực nước trong văn bản xuôi (chủ yếu ở bản tin dbqg_lulu)."""
    rows_out: list[dict[str, str]] = []
    if not page_text:
        return rows_out

    # Chia theo câu/đoạn để không trộn số liệu của 2 hồ cạnh nhau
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

        # Bắt buộc đoạn văn phải nhắc tới vận hành hồ (mực nước / xả / lưu lượng / tích nước), tránh câu liệt kê xã ngập
        if not re.search(r"(muc nuoc|luu luong|xa tran|xa dieu tiet|xa mat|xa day|chay may|cua xa|dung tich|tich nuoc|m3/s|chua xa)", norm_seg):
            continue

        loai = classify_data_type(seg_clean)
        if loai == "quan_trac" and current_section_type == "du_bao":
            loai = "du_bao"

        notes: list[str] = []
        err_notes: list[str] = []
        if datum_note:
            notes.append(datum_note)

        # Mực nước (m hoặc cm)
        muc_nuoc_m = ""
        m_lvl = re.search(r"m[ựư]c\s+n[ưu][ớo]c[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m|cm)\b", seg_clean, re.I)
        if m_lvl:
            v = parse_vn_number(m_lvl.group(1))
            if v is not None:
                if m_lvl.group(2).lower() == "cm":
                    v /= 100.0
                    notes.append("don_vi_goc_muc_nuoc: cm")
                muc_nuoc_m = fmt_num(v)

        # Tỷ lệ tích nước (%)
        ty_le_pct = ""
        m_pct = re.search(r"(?:dung\s+t[íi]ch|t[íi]ch\s+n[ưu][ớo]c)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*%", seg_clean, re.I)
        if m_pct:
            ty_le_pct = fmt_num(parse_vn_number(m_pct.group(1)))

        # Lưu lượng đến
        q_in = ""
        m_qin = re.search(r"(?:l[ưu]u\s+l[ưu][ợo]ng\s+[đd][ếe]n|q\s*[đd][ếe]n)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s|l/s)", seg_clean, re.I)
        if m_qin:
            v = parse_vn_number(m_qin.group(1))
            if v is not None:
                if m_qin.group(2).lower() == "l/s":
                    v /= 1000.0
                    notes.append("don_vi_goc_luu_luong: l/s")
                q_in = fmt_num(v)

        # Chạy máy / xả mặt (tràn) / xả đáy / tổng ra
        q_turb = ""
        m_qt = re.search(r"(?:ch[ạa]y\s+m[áa]y|nh[àa]\s+m[áa]y)[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s)", seg_clean, re.I)
        if m_qt:
            q_turb = fmt_num(parse_vn_number(m_qt.group(1)))

        q_spill = ""
        if "chua xa tran" in norm_seg:
            q_spill = "0"
            notes.append("chua xa tran")
        elif "khong xa" in norm_seg:
            q_spill = "0"
            notes.append("khong xa")
        else:
            m_qs = re.search(r"(?:x[ảa]\s+tr[àa]n|qua\s+tr[àa]n|x[ảa]\s+m[ặa]t)[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s)", seg_clean, re.I)
            if m_qs:
                q_spill = fmt_num(parse_vn_number(m_qs.group(1)))

        q_bottom = ""
        m_qb = re.search(r"x[ảa]\s+[đd][áa]y[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s)", seg_clean, re.I)
        if m_qb:
            q_bottom = fmt_num(parse_vn_number(m_qb.group(1)))

        q_out = ""
        m_qo = re.search(
            r"(?:t[ổo]ng\s+l[ưu]u\s+l[ưu][ợo]ng\s+(?:x[ảa]|ra)|l[ưu]u\s+l[ưu][ợo]ng\s+x[ảa]\s+(?:[đd]i[ềe]u\s+ti[ếe]t|v[ềe]\s+h[ạa]\s+du|ra)?|[đd]ang\s+x[ảa])[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(m3/s|m³/s)",
            seg_clean,
            re.I,
        )
        if m_qo:
            q_out = fmt_num(parse_vn_number(m_qo.group(1)))
        elif "khong xa" in norm_seg:
            q_out = "0"

        so_cua = ""
        m_gates = re.search(r"(\d+)\s*c[ửu]a\s*(?:x[ảa]|tr[àa]n)", seg_clean, re.I)
        if m_gates:
            so_cua = m_gates.group(1)

        # Ghi nhận thời điểm bắt đầu / kết thúc xả vào ghi_chu nếu có
        m_start = re.search(r"(b[ắa]t\s+[đd][ầa]u\s+x[ảa][^.,;]{0,45})", seg_clean, re.I)
        if m_start:
            notes.append(m_start.group(1).strip())
        m_end = re.search(r"(k[ếe]t\s+th[úu]c\s+x[ảa][^.,;]{0,45}|[đd][óo]ng\s+c[ửu]a\s+tr[àa]n[^.,;]{0,45})", seg_clean, re.I)
        if m_end:
            notes.append(m_end.group(1).strip())

        if not any([muc_nuoc_m, ty_le_pct, q_in, q_out, q_turb, q_spill, q_bottom, so_cua]):
            err_logger.info("Doan van nhac ho nhung khong trich duoc so | file=%s | page=%d | ho=%s | seg=%s", pdf_filename, page_num, ten_ho, seg_clean[:180])
            continue

        obs_iso = seg_obs or last_obs_iso
        if not obs_iso:
            err_notes.append("khong_parse_duoc_thoi_gian_quan_trac")

        # Văn bản xuôi luôn có rủi ro mơ hồ hơn bảng biểu -> chỉ đánh 'cao' khi có giờ quan trắc trực tiếp trong câu
        conf = "cao" if (seg_obs and not err_notes) else "thap"
        if not seg_obs and obs_iso:
            err_notes.append("thoi_gian_quan_trac_suy_tu_doan_truoc")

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
            "ghi_chu_loi": "; ".join(err_notes),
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


def collect_from_kttv(
    session: requests.Session,
    store: AppendOnlyStore,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
) -> tuple[int, int]:
    """Quét PDF kttv.gov.vn (thuyvan1 & thuyvan2, holu & lulu) theo khoảng ngày; không tải lại file đã có."""
    all_rows: list[dict[str, str]] = []
    pdfs_parsed = 0
    holu_files_seen = 0
    holu_kh_hits = 0

    cur = start_date
    while cur <= end_date:
        ymd_slash = cur.strftime("%Y/%m/%d")
        ymd = cur.strftime("%Y%m%d")
        for doc_type in KTTV_DOC_TYPES:
            for hhmm in KTTV_TIME_SLOTS:
                filename = f"dbqg_{doc_type}_{ymd}_{hhmm}.pdf"
                local_path = store.raw_dir / filename
                source_url = f"https://kttv.gov.vn/upload/thuyvan1/{ymd_slash}/{filename}"

                if local_path.exists() and local_path.stat().st_size > 500:
                    # Đã tải trước đó -> không tải lại, chỉ parse nếu cần bổ sung dòng mới
                    recs = parse_kttv_pdf(local_path, source_url, doc_type, err_logger)
                    pdfs_parsed += 1
                    if doc_type == "holu":
                        holu_files_seen += 1
                        holu_kh_hits += len(recs)
                    all_rows.extend(recs)
                    continue

                found_for_slot = False
                for folder in KTTV_FOLDERS:
                    url = f"https://kttv.gov.vn/upload/{folder}/{ymd_slash}/{filename}"
                    resp = request_with_retry(session, "GET", url, max_retries=3, timeout=15, delay=True)
                    if resp is None or resp.status_code == 404:
                        continue
                    ct = resp.headers.get("Content-Type", "").lower()
                    if resp.status_code == 200 and ("pdf" in ct or resp.content[:4] == b"%PDF"):
                        local_path.write_bytes(resp.content)
                        source_url = url
                        found_for_slot = True
                        print(f"  [KTTV] Tai thanh cong: {filename} ({folder}, {len(resp.content):,} B)")
                        recs = parse_kttv_pdf(local_path, source_url, doc_type, err_logger)
                        pdfs_parsed += 1
                        if doc_type == "holu":
                            holu_files_seen += 1
                            holu_kh_hits += len(recs)
                        all_rows.extend(recs)
                        break
                if found_for_slot:
                    continue
        cur += dt.timedelta(days=1)

    if holu_files_seen > 0 and holu_kh_hits == 0:
        err_logger.info("Kiem tra thuc te: da doc %d file dbqg_holu nhung 0 dong khop 17 ho Khanh Hoa.", holu_files_seen)
        print(f"  [KTTV] Luu y: da kiem tra {holu_files_seen} file dbqg_holu nhung khong co ho Khanh Hoa (chi dung dbqg_lulu).")

    added = store.append_timeseries_batch(all_rows)
    return pdfs_parsed, added


# ---------------------------------------------------------------------------
# NGUỒN 2: API JSON luquetsatlo.nchmf.gov.vn
# ---------------------------------------------------------------------------
def parse_luquetsatlo_timestamp(raw_val: Any) -> str:
    if not raw_val:
        return ""
    s = str(raw_val).strip()
    # Dạng Microsoft JSON date: /Date(1700000000000)/
    m_ms = re.search(r"/Date\((\d+)\)/", s)
    if m_ms:
        ts = int(m_ms.group(1)) / 1000.0
        return dt.datetime.fromtimestamp(ts, tz=TZ_VN).isoformat()
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M"):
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
) -> int:
    """
    Gọi trực tiếp API JSON đã xác minh từ luquetsatlo.nchmf.gov.vn:
      POST /LayerMapBox/InitVectorMucNuoc (trả GeoJSON danh sách điểm mực nước)
      POST /DuLieuQuanTrac/getDataDuLieuMucNuocQuanTrac (nếu tìm thấy mã trạm hồ Khánh Hòa)
    Chỉ ghi bản ghi nếu tên khớp 1 trong 17 hồ Khánh Hòa (không trộn trạm sông thường).
    """
    url_vec = "https://luquetsatlo.nchmf.gov.vn/LayerMapBox/InitVectorMucNuoc"
    now_vn = dt.datetime.now(TZ_VN)
    query_dt = min(
        dt.datetime(end_date.year, end_date.month, end_date.day, 15, 0, 0, tzinfo=TZ_VN),
        now_vn.replace(minute=0, second=0, microsecond=0),
    )
    release_iso = now_vn.replace(microsecond=0).isoformat()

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
        return 0

    try:
        parsed = resp.json()
        if isinstance(parsed, str):
            parsed = json.loads(parsed)
        features = parsed.get("features", []) if isinstance(parsed, dict) else []
    except Exception as exc:
        err_logger.error("Parse JSON luquetsatlo loi | err=%s", exc)
        return 0

    rows_out: list[dict[str, str]] = []
    for feat in features:
        props = feat.get("properties", {}) if isinstance(feat, dict) else {}
        ten_raw = str(props.get("ten") or props.get("TenTram") or props.get("name") or "").strip()
        if not ten_raw:
            continue
        matched = match_reservoir_name(ten_raw, require_reservoir_context=True)
        if not matched:
            continue
        ten_ho, ten_goc = matched

        obs_iso = parse_luquetsatlo_timestamp(props.get("thoigian") or props.get("ThoiGian") or props.get("ngaydo"))
        muc_nuoc = parse_vn_number(props.get("giatri") or props.get("mucnuoc") or props.get("GiaTri"))
        if muc_nuoc is None:
            continue

        err_notes = [] if obs_iso else ["khong_parse_duoc_thoi_gian_quan_trac"]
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
            "do_tin_cay_parse": "cao" if obs_iso else "thap",
            "ghi_chu_loi": "; ".join(err_notes),
            "ghi_chu": f"mahieu={props.get('mahieu', '')}",
        })

    return store.append_timeseries_batch(rows_out)


# ---------------------------------------------------------------------------
# NGUỒN 3: GOOGLE NEWS RSS (CHỈ ghi vào events_news.csv, không trộn file chính)
# ---------------------------------------------------------------------------
def collect_from_google_news_rss(
    session: requests.Session,
    store: AppendOnlyStore,
    start_date: dt.date,
    end_date: dt.date,
    err_logger: logging.Logger,
) -> int:
    q = f'Khánh Hòa xả tràn hồ after:{start_date.isoformat()} before:{(end_date + dt.timedelta(days=1)).isoformat()}'
    rss_url = f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl=vi&gl=VN&ceid=VN:vi"
    resp = request_with_retry(session, "GET", rss_url, max_retries=3, timeout=15, delay=True)
    if resp is None or resp.status_code != 200:
        err_logger.warning("Google News RSS loi | status=%s", getattr(resp, "status_code", "ERR"))
        return 0

    rows_out: list[dict[str, str]] = []
    try:
        root = ET.fromstring(resp.content)
    except ET.ParseError as exc:
        err_logger.error("Parse XML Google News RSS loi | err=%s", exc)
        return 0

    for item in root.findall("./channel/item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        pub_raw = (item.findtext("pubDate") or "").strip()
        desc_raw = re.sub(r"<[^>]+>", " ", item.findtext("description") or "")
        snippet = re.sub(r"\s+", " ", f"{title} — {desc_raw}").strip()

        pub_iso = ""
        if pub_raw:
            try:
                parsed_dt = email.utils.parsedate_to_datetime(pub_raw)
                pub_iso = parsed_dt.astimezone(TZ_VN).isoformat()
            except Exception:
                pub_iso = ""

        # Trích lưu lượng xả (nếu tiêu đề/mô tả có nêu rõ m3/s)
        q_news = ""
        m_q = re.search(r"(\d+(?:[.,]\d+)?)\s*(?:m3/s|m³/s)", snippet, re.I)
        if m_q:
            q_news = fmt_num(parse_vn_number(m_q.group(1)))

        # Tìm tất cả hồ Khánh Hòa được nhắc trong tin
        norm_sn = strip_accents(snippet)
        matched_hos: list[str] = []
        for canonical in RESERVOIR_ALIASES:
            if match_reservoir_name(snippet, require_reservoir_context=False):
                # Kiểm tra từng hồ cụ thể để ghi 1 dòng / hồ
                for a in RESERVOIR_ALIASES[canonical]:
                    if re.search(rf"(?<![a-z0-9]){re.escape(strip_accents(a))}(?![a-z0-9])", norm_sn):
                        if canonical not in matched_hos:
                            matched_hos.append(canonical)
                        break

        if not matched_hos:
            matched_hos = [""]  # Vẫn lưu tin xả tràn Khánh Hòa chung để truy vết thủ công

        for ho in matched_hos:
            rows_out.append({
                "thoi_gian_tin": pub_iso,
                "ten_ho": ho,
                "luu_luong_xa_m3s": q_news,
                "trich_doan": snippet[:400],
                "url": link,
            })

    return store.append_news_batch(rows_out)


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------
def parse_args() -> argparse.Namespace:
    today = dt.datetime.now(TZ_VN).date()
    p = argparse.ArgumentParser(description="Thu thập dữ liệu hồ chứa tỉnh Khánh Hòa (append-only, truy vết nguồn).")
    p.add_argument("--start", default=today.isoformat(), help="Ngày bắt đầu YYYY-MM-DD (mặc định: hôm nay)")
    p.add_argument("--end", default=today.isoformat(), help="Ngày kết thúc YYYY-MM-DD (mặc định: hôm nay)")
    p.add_argument(
        "--out-dir",
        default=str(Path(__file__).resolve().parent),
        help="Thư mục lưu CSV/raw/log (mặc định: thư mục chứa script)",
    )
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

    print(f"[FVM Reservoir Collector] Khoảng ngày: {start_date} .. {end_date} | Thư mục lưu: {out_dir}")

    if not args.skip_kttv:
        n_pdf, n_ts_kttv = collect_from_kttv(session, store, start_date, end_date, err_logger)
        print(f"  1) KTTV PDF       : đã xử lý {n_pdf} PDF, ghi mới {n_ts_kttv} dòng -> reservoir_timeseries.csv")

    if not args.skip_luquetsatlo:
        n_ts_lq = collect_from_luquetsatlo_api(session, store, start_date, end_date, err_logger)
        print(f"  2) LuquetSatlo API: ghi mới {n_ts_lq} dòng -> reservoir_timeseries.csv")

    if not args.skip_news:
        n_news = collect_from_google_news_rss(session, store, start_date, end_date, err_logger)
        print(f"  3) Google News RSS: ghi mới {n_news} dòng -> events_news.csv")

    print(f"Hoàn tất. Kiểm tra lỗi parse tại: {store.err_log_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
