"""
Shared codec for FVM 3D DEM grids (supports both legacy raw Int16 and base64_delta_rle_v2).
"""

import base64
import json
from typing import Optional, Tuple

import numpy as np


def encode_delta_rle_v2(arr_2d: np.ndarray) -> bytes:
    """
    Losslessly encode a 2D Int16 array using a 2D (left + top) >> 1 predictor,
    pair packing for [-5, 5], zero-RLE for runs >= 3, and 1/2-byte residual escapes.
    """
    rows, cols = arr_2d.shape
    a = arr_2d.astype(np.int32)
    pred = np.zeros_like(a)
    pred[:, 1:] = a[:, :-1]
    pred[1:, 0] = a[:-1, 0]
    if rows > 1 and cols > 1:
        pred[1:, 1:] = (a[1:, :-1] + a[:-1, 1:]) >> 1
    flat_res = (a - pred).ravel()
    flat_a = a.ravel()

    out = bytearray()
    i = 0
    n = len(flat_res)
    while i < n:
        v = int(flat_res[i])
        if v == 0:
            run = 1
            while i + run < n and flat_res[i + run] == 0 and run < 66:
                run += 1
            if run >= 3:
                out.append(0x79 + (run - 3))
                i += run
                continue
        if i + 1 < n and -5 <= v <= 5 and -5 <= int(flat_res[i + 1]) <= 5:
            v2 = int(flat_res[i + 1])
            out.append((v + 5) * 11 + (v2 + 5))
            i += 2
            continue
        if -32 <= v <= 31:
            out.append(0xB9 + (v + 32))
        elif -768 <= v <= 767:
            val = v + 768
            out.append(0xF9 + (val >> 8))
            out.append(val & 0xFF)
        else:
            out.append(0xFF)
            out.extend(int(flat_a[i]).to_bytes(2, "little", signed=True))
        i += 1
    return bytes(out)


def decode_delta_rle_v2(raw_bytes: bytes, rows: int, cols: int) -> np.ndarray:
    """Decode a base64_delta_rle_v2 byte stream back into a 2D Int16 array."""
    total = rows * cols
    out = np.empty(total, dtype=np.int16)
    ptr = 0
    idx = 0
    r = 0
    c = 0
    n_bytes = len(raw_bytes)

    def push_residual(res: int) -> None:
        nonlocal idx, r, c
        if r == 0 and c > 0:
            pred = int(out[idx - 1])
        elif c == 0 and r > 0:
            pred = int(out[idx - cols])
        elif r > 0 and c > 0:
            pred = (int(out[idx - 1]) + int(out[idx - cols])) >> 1
        else:
            pred = 0
        out[idx] = pred + res
        idx += 1
        c += 1
        if c == cols:
            c = 0
            r += 1

    while idx < total and ptr < n_bytes:
        code = raw_bytes[ptr]
        ptr += 1
        if code <= 0x78:
            r1 = (code // 11) - 5
            r2 = (code % 11) - 5
            push_residual(r1)
            if idx < total:
                push_residual(r2)
        elif code <= 0xB8:
            run = code - 0x79 + 3
            for _ in range(run):
                if idx >= total:
                    break
                push_residual(0)
        elif code <= 0xF8:
            push_residual(code - 0xB9 - 32)
        elif code <= 0xFE:
            b1 = raw_bytes[ptr]
            ptr += 1
            val = (((code - 0xF9) << 8) | b1) - 768
            push_residual(val)
        else:
            raw_val = int.from_bytes(raw_bytes[ptr : ptr + 2], "little", signed=True)
            ptr += 2
            out[idx] = raw_val
            idx += 1
            c += 1
            if c == cols:
                c = 0
                r += 1

    return out.reshape((rows, cols))


def decode_grid_layer(b64: str, rows: int, cols: int, encoding: str) -> np.ndarray:
    """Decode either raw Int16 or delta-RLE v2 base64 layer."""
    raw_bytes = base64.b64decode(b64)
    if encoding == "base64_delta_rle_v2":
        return decode_delta_rle_v2(raw_bytes, rows, cols)
    return np.frombuffer(raw_bytes, dtype=np.int16).reshape((rows, cols))


def load_dem_grid_json(path: str) -> Tuple[dict, np.ndarray, Optional[np.ndarray]]:
    """
    Load public/data/khanhhoa_ninhthuan_dem_grid.json and return
    (metadata_dict, dtm_meters_float64, dsm_meters_float64_or_None).
    """
    with open(path, "r", encoding="utf-8") as f:
        d = json.load(f)

    dims = d["dimensions"]
    rows, cols = int(dims["rows"]), int(dims["cols"])
    meta = d.get("metadata", {})
    encoding = meta.get("encoding", "base64_int16_le")
    elev_scale = float(meta.get("elevationScale", 1.0))

    dtm_q = decode_grid_layer(d["elevationsBase64"], rows, cols, encoding)
    dtm_m = dtm_q.astype(np.float64) * elev_scale

    dsm_m: Optional[np.ndarray] = None
    if d.get("dsmElevationsBase64"):
        dsm_q = decode_grid_layer(d["dsmElevationsBase64"], rows, cols, encoding)
        dsm_m = dsm_q.astype(np.float64) * elev_scale
    elif d.get("chmElevationsBase64"):
        chm_q = decode_grid_layer(d["chmElevationsBase64"], rows, cols, encoding)
        canopy_scale = float(meta.get("canopyScale", 1.0))
        dsm_m = dtm_m + chm_q.astype(np.float64) * canopy_scale

    return d, dtm_m, dsm_m
