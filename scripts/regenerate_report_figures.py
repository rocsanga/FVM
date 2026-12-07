"""
scripts/regenerate_report_figures.py
Tao lai 3 hinh ve chuan xuat ban cho bao cao KHKT FVM 3D:
1. reports/typst/assets/study_area_map.png (Hinh 1: co thang mau cao do, thuoc ty le km, mui ten Bac, 9 tram chinh + 3 nut bo sung)
2. reports/typst/assets/method_workflow.png (Hinh 2: so do luong du lieu 3 tang co mui ten)
3. reports/typst/assets/river_bathymetry_clean.png (Hinh 3: chu lon ro net, tach bach nguong QD 05/2020 va nguong uoc luong)
"""

import base64
import json
import math
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.colors import LightSource
import numpy as np

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DATA = os.path.join(ROOT_DIR, "public", "data")
ASSETS_DIR = os.path.join(ROOT_DIR, "reports", "typst", "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)


def make_study_area_map():
    from dem_grid_codec import load_dem_grid_json

    dem, elev_f64, _ = load_dem_grid_json(os.path.join(PUBLIC_DATA, "khanhhoa_ninhthuan_dem_grid.json"))
    with open(os.path.join(PUBLIC_DATA, "hydro", "riveratlas_khanhhoa_ninhthuan.geojson"), "r", encoding="utf-8") as f:
        rivers = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "stations", "hydrology_stations_unified.json"), "r", encoding="utf-8") as f:
        hydro_st = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "stations", "reservoirs_unified.json"), "r", encoding="utf-8") as f:
        reservoirs = json.load(f)
    with open(os.path.join(PUBLIC_DATA, "hydro", "fvm_hydro_raster_meta.json"), "r", encoding="utf-8") as f:
        hmeta = json.load(f)
    with open(os.path.join(ROOT_DIR, "src", "data", "khanhhoa_boundary_simplified.json"), "r", encoding="utf-8") as f:
        bnd = json.load(f)

    b = dem["bounds"]
    elev = elev_f64.astype(np.float32)

    fig, ax = plt.subplots(figsize=(8.6, 9.6), dpi=240)
    ls = LightSource(azdeg=315, altdeg=45)
    cmap = plt.cm.terrain
    rgb = ls.shade(np.clip(elev, 0, 2200), cmap=cmap, vert_exag=0.08, blend_mode="soft", vmin=0, vmax=2200)
    ax.imshow(rgb, extent=[b["west"], b["east"], b["south"], b["north"]], origin="upper", aspect="auto")

    # Dummy ScalarMappable for elevation colorbar
    sm = plt.cm.ScalarMappable(cmap=cmap, norm=plt.Normalize(vmin=0, vmax=2200))
    sm.set_array([])
    cbar = fig.colorbar(sm, ax=ax, fraction=0.036, pad=0.025, shrink=0.78)
    cbar.set_label("Cao độ địa hình FABDEM (m)", fontsize=11, fontweight="bold")
    cbar.ax.tick_params(labelsize=10)

    # Province boundary
    for ring in bnd["coordinates"]:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        ax.plot(xs, ys, color="#0f172a", linewidth=1.2, alpha=0.85, zorder=2)

    # Rivers Strahler >= 3
    for ft in rivers.get("features", []):
        props = ft.get("properties", {})
        if props.get("strahler", 1) >= 3:
            geom = ft.get("geometry", {})
            lines = [geom["coordinates"]] if geom["type"] == "LineString" else (geom["coordinates"] if geom["type"] == "MultiLineString" else [])
            for line in lines:
                ax.plot([p[0] for p in line], [p[1] for p in line], color="#0284c7", linewidth=1.1, alpha=0.85, zorder=3)

    # Split lines for ML
    ax.axhline(12.38, color="#dc2626", linestyle="--", linewidth=1.4, zorder=4)
    ax.axhline(12.00, color="#dc2626", linestyle="--", linewidth=1.4, zorder=4)

    # Split labels
    box_kw = dict(boxstyle="round,pad=0.35", alpha=0.9, linewidth=1.0)
    ax.text(108.54, 12.82, "Tập Thẩm định (Bắc: lat ≥ 12,38°)\nLưu vực Sông Dinh Ninh Hòa", fontsize=9.5, fontweight="bold",
            color="#991b1b", va="top", bbox=dict(facecolor="#fef2f2", edgecolor="#dc2626", **box_kw), zorder=6)
    ax.text(108.54, 12.06, "Tập Huấn luyện (Trung: 12,00°–12,38°)\nLưu vực Sông Cái Nha Trang", fontsize=9.5, fontweight="bold",
            color="#1e40af", va="bottom", bbox=dict(facecolor="#eff6ff", edgecolor="#2563eb", **box_kw), zorder=6)
    ax.text(108.54, 11.33, "Tập Kiểm tra độc lập (Nam: lat < 12,00°)\nLưu vực Sông Cái Phan Rang", fontsize=9.5, fontweight="bold",
            color="#065f46", va="bottom", bbox=dict(facecolor="#ecfdf5", edgecolor="#059669", **box_kw), zorder=6)

    # Stations: 9 catalog vs 3 supplementary nodes
    cat_ids = {s["id"] for s in hydro_st["stations"]}
    cat_lons = [s["lon"] for s in hmeta["stations"] if s["id"] in cat_ids]
    cat_lats = [s["lat"] for s in hmeta["stations"] if s["id"] in cat_ids]
    sup_lons = [s["lon"] for s in hmeta["stations"] if s["id"] not in cat_ids]
    sup_lats = [s["lat"] for s in hmeta["stations"] if s["id"] not in cat_ids]

    ax.scatter(cat_lons, cat_lats, marker="^", s=75, c="#facc15", edgecolors="#111827", linewidths=0.9, label="9 trạm thủy văn danh mục", zorder=7)
    ax.scatter(sup_lons, sup_lats, marker="^", s=75, c="#fb923c", edgecolors="#111827", linewidths=0.9, label="3 nút thủy văn bổ sung (mô phỏng 1D)", zorder=7)

    # Reservoirs (10)
    res_lons = [r["coordinates"][0] for r in reservoirs["reservoirs"]]
    res_lats = [r["coordinates"][1] for r in reservoirs["reservoirs"]]
    ax.scatter(res_lons, res_lats, marker="s", s=60, c="#2563eb", edgecolors="#ffffff", linewidths=0.9, label="10 hồ chứa trọng yếu", zorder=7)

    # Scale bar (25 km at ~12.0 deg N: 1 deg lon = 108.9 km -> 25 km = 0.2295 deg)
    km_deg = 25.0 / (111.320 * math.cos(math.radians(12.0)))
    sb_x0, sb_y0 = 109.38, 11.35
    ax.plot([sb_x0, sb_x0 + km_deg], [sb_y0, sb_y0], color="#0f172a", linewidth=3.0, zorder=8)
    ax.plot([sb_x0, sb_x0, sb_x0 + km_deg, sb_x0 + km_deg], [sb_y0 - 0.012, sb_y0 + 0.012, sb_y0 + 0.012, sb_y0 - 0.012], color="#0f172a", linewidth=1.6, zorder=8)
    ax.text(sb_x0 + km_deg / 2, sb_y0 + 0.022, "25 km", ha="center", va="bottom", fontsize=10, fontweight="bold",
            color="#0f172a", bbox=dict(facecolor="white", edgecolor="none", alpha=0.78, pad=1.5), zorder=8)

    # North Arrow
    na_x, na_y = 109.58, 12.74
    ax.annotate("B (N)", xy=(na_x, na_y + 0.07), xytext=(na_x, na_y - 0.04),
                ha="center", va="center", fontsize=11, fontweight="bold", color="#0f172a",
                arrowprops=dict(facecolor="#0f172a", edgecolor="#0f172a", width=3.5, headwidth=10, headlength=10),
                bbox=dict(facecolor="white", edgecolor="#cbd5e1", alpha=0.85, pad=2.0), zorder=8)

    ax.set_xlim(b["west"], b["east"])
    ax.set_ylim(b["south"], b["north"])
    ax.set_xlabel("Kinh độ Đông (°Đ)", fontsize=11, fontweight="bold")
    ax.set_ylabel("Vĩ độ Bắc (°B)", fontsize=11, fontweight="bold")
    ax.tick_params(labelsize=10)
    ax.grid(True, linestyle=":", linewidth=0.5, alpha=0.5)
    ax.set_title("Khu vực nghiên cứu Khánh Hòa – Ninh Thuận\n(Địa hình FABDEM, sông Strahler ≥ 3, 12 nút thủy văn, 10 hồ & phân vùng học máy)",
                 fontsize=10.5, fontweight="bold", pad=10)
    ax.legend(loc="lower right", bbox_to_anchor=(0.99, 0.09), fontsize=9.5, framealpha=0.93, edgecolor="#94a3b8")

    out_path = os.path.join(ASSETS_DIR, "study_area_map.png")
    fig.tight_layout()
    fig.savefig(out_path, dpi=240, bbox_inches="tight")
    plt.close(fig)
    print(f"Saved {out_path}")


def make_method_workflow():
    fig, ax = plt.subplots(figsize=(12.2, 5.4), dpi=240)
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 48)
    ax.axis("off")

    def draw_box(x, y, w, h, title, lines, header_color, bg_color, border_color, step=2.9):
        rect = patches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=1.0",
                                      facecolor=bg_color, edgecolor=border_color, linewidth=1.4, zorder=2)
        ax.add_patch(rect)
        hdr = patches.FancyBboxPatch((x, y + h - 4.4), w, 4.4, boxstyle="round,pad=0.4,rounding_size=0.9",
                                     facecolor=header_color, edgecolor=border_color, linewidth=1.0, zorder=3)
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - 2.2, title, ha="center", va="center", fontsize=10.0, fontweight="bold", color="white", zorder=4)
        body_y = y + h - 6.3
        for ln in lines:
            ax.text(x + 1.0, body_y, ln, ha="left", va="top", fontsize=8.7, color="#0f172a", zorder=4)
            body_y -= step

    # Tier headers
    ax.text(15.5, 46.2, "TẦNG 1: DỮ LIỆU & HAI LƯỚI", ha="center", va="center", fontsize=10.5, fontweight="bold", color="#0b2545")
    ax.text(50.0, 46.2, "TẦNG 2: XỬ LÝ THỦY VĂN & HỌC MÁY", ha="center", va="center", fontsize=10.5, fontweight="bold", color="#0b2545")
    ax.text(84.5, 46.2, "TẦNG 3: HIỂN THỊ WEBGL 3D", ha="center", va="center", fontsize=10.5, fontweight="bold", color="#0b2545")

    # Tier 1 boxes
    draw_box(2.0, 25.0, 27.0, 18.5,
             "Địa hình kép & Thủy hệ",
             ["• FABDEM 30 m + NASADEM 30 m",
              "  → Lưới web 247,4 m (1,94 MB Int16)",
              "• RiverATLAS + LakeATLAS + GEBCO",
              "  → Lưới thủy lực 92,8 m (1,9 MB gz)"],
             "#134074", "#eff6ff", "#93c5fd", step=3.0)

    draw_box(2.0, 4.2, 27.0, 18.0,
             "Thời tiết & Ảnh vệ tinh",
             ["• Open-Meteo (ECMWF / GFS / ICON)",
              "• 32 điểm giám sát (9+3 trạm, 10 hồ)",
              "• 4 đa giác Sentinel-1 (Damrey 2017)",
              "• 65 ĐVHC, 11 điểm trú ẩn, 20 POI"],
             "#134074", "#f8fafc", "#cbd5e1", step=3.0)

    # Tier 2 boxes
    draw_box(36.5, 25.0, 27.0, 18.5,
             "Chuỗi Vật lý & HAND (92,8 m)",
             ["• Dòng chảy mặt SCS-CN (Ia = 0,2S)",
              "• Diễn toán Muskingum (K, X) & Manning",
              "• Priority-Flood 2 lượt (HAND & tràn)",
              "• Kiểm tra cuốn trôi v × h ≥ 0,64 m²/s"],
             "#0369a1", "#f0f9ff", "#7dd3fc", step=3.0)

    draw_box(36.5, 4.2, 27.0, 18.0,
             "Nội suy & Học máy (247,4 m)",
             ["• Nội suy song tuyến tính cao độ",
              "• Đặc trưng: cao độ, dốc Horn, sông, HAND*",
              "• Rừng ngẫu nhiên 60 cây (scikit-learn)",
              "• Chia khối Bắc–Trung–Nam (134.267 ô)"],
             "#0369a1", "#f8fafc", "#cbd5e1", step=3.0)

    # Tier 3 box
    draw_box(71.0, 7.5, 27.0, 32.5,
             "Giao diện Bản đồ Web 3D",
             ["• MapLibre GL JS v5.2 + React 19",
              "• Giao thức khanhhoa-dem:// cắt biên",
              "• 3 nền bản đồ & mặt cắt địa hình",
              "• Kịch bản +1..+6h (khóa sau +6h)",
              "• Điểm nguy cơ tương đối & GPS cục bộ",
              "• Nhãn nguồn dữ liệu & cảnh báo an toàn"],
             "#0f766e", "#f0fdfa", "#5eead4", step=3.9)

    # Arrows
    arrow_kw = dict(arrowstyle="-|>,head_width=0.55,head_length=0.8", color="#1e3a8a", lw=1.8, zorder=5)
    ax.annotate("", xy=(35.9, 34.0), xytext=(29.5, 34.0), arrowprops=arrow_kw)
    ax.annotate("", xy=(35.9, 16.5), xytext=(29.5, 28.0), arrowprops=dict(arrowstyle="-|>,head_width=0.5,head_length=0.7", color="#475569", lw=1.4, connectionstyle="arc3,rad=0.10", zorder=5))
    ax.annotate("", xy=(35.9, 29.0), xytext=(29.5, 16.5), arrowprops=dict(arrowstyle="-|>,head_width=0.5,head_length=0.7", color="#0284c7", lw=1.5, connectionstyle="arc3,rad=-0.10", zorder=5))
    ax.annotate("", xy=(35.9, 12.5), xytext=(29.5, 12.5), arrowprops=arrow_kw)
    ax.annotate("", xy=(70.4, 29.0), xytext=(64.1, 33.5), arrowprops=arrow_kw)
    ax.annotate("", xy=(70.4, 18.5), xytext=(64.1, 13.5), arrowprops=arrow_kw)

    ax.text(50.0, 1.3, "(*Ghi chú: HAND* ở lưới 247,4 m là ước lượng hiệu cao độ tới đỉnh sông gần nhất; khác với HAND thoát nước trên lưới 92,8 m.)",
            ha="center", va="center", fontsize=8.5, style="italic", color="#475569")

    out_path = os.path.join(ASSETS_DIR, "method_workflow.png")
    fig.tight_layout()
    fig.savefig(out_path, dpi=240, bbox_inches="tight")
    plt.close(fig)
    print(f"Saved {out_path}")


def make_river_bathymetry():
    with open(os.path.join(PUBLIC_DATA, "hydro", "khanhhoa_ninhthuan_river_bathymetry.json"), "r", encoding="utf-8") as f:
        bathy = json.load(f)

    # First 3 stations: Dong Trang, Vinh Phuong, Xom Bong
    stations = bathy["stations"][:3]
    fig, axes = plt.subplots(1, 3, figsize=(15.5, 5.2), dpi=240)

    titles = [
        "Trạm Đồng Trăng (Sông Cái Nha Trang)\nĐáy +0,8 m | Rộng 140 m",
        "Cầu Vĩnh Phương (Hạ lưu Sông Cái)\nĐáy ước lượng −1,5 m | Rộng 180 m",
        "Cầu Xóm Bóng / Cửa Lớn (Cửa sông thủy triều)\nĐáy ước lượng −4,2 m | Rộng 220 m",
    ]
    ref_labels = [
        ("BĐ3 QĐ 05/2020 (11,0 m)", "Đỉnh Damrey 2017 (12,18 m)"),
        ("Ngưỡng tràn ước lượng (7,2 m)", "Mức cực trị giả định (8,6 m)"),
        ("Ngưỡng tràn ước lượng (3,9 m)", "Mức cực trị giả định (4,6 m)"),
    ]

    for idx, (ax, st, ttl, (lbl3, lbl100)) in enumerate(zip(axes, stations, titles, ref_labels)):
        pts = np.array(st["points"], dtype=float)
        xs, zs = pts[:, 0], pts[:, 1]
        wl = st["water_levels"]
        dry = wl["base_flow_dry_m"]
        al3 = wl["alarm_3_m"]
        rp100 = 12.18 if idx == 0 else wl["rp100_peak_m"]

        z_min = min(float(zs.min()), 0.0) - 1.2
        z_max = max(float(zs.max()), rp100) + 1.4

        ax.fill_between(xs, zs, al3, where=(zs <= al3), interpolate=True, color="#bae6fd", alpha=0.7)
        ax.fill_between(xs, z_min, zs, color="#e2e8f0", alpha=0.9)
        ax.plot(xs, zs, color="#0f172a", linewidth=2.6, label="Mặt cắt lòng sông")
        ax.axhline(0.0, color="#64748b", linestyle=":", linewidth=1.4, label="Mực nước biển TB (0 m)")
        ax.axhline(dry, color="#0284c7", linestyle="--", linewidth=2.0, label="Mực nước mùa cạn")
        ax.axhline(al3, color="#dc2626", linestyle="-", linewidth=2.2, label="BĐ3 (QĐ 05/2020 tại Đồng Trăng) / Ngưỡng tràn ước lượng")
        ax.axhline(rp100, color="#7f1d1d", linestyle="-.", linewidth=2.2, label="Đỉnh Damrey 2017 (Đồng Trăng) / Kịch bản giả định")

        ax.text(xs[-1] * 0.03, al3 + 0.18, lbl3, fontsize=9.5, fontweight="bold", color="#b91c1c")
        ax.text(xs[-1] * 0.03, rp100 + 0.18, lbl100, fontsize=9.5, fontweight="bold", color="#7f1d1d")

        ax.set_title(ttl, fontsize=11.5, fontweight="bold", pad=8)
        ax.set_xlabel("Khoảng cách ngang (m)", fontsize=10.5, fontweight="bold")
        if idx == 0:
            ax.set_ylabel("Cao độ Z (m)", fontsize=10.5, fontweight="bold")
        ax.tick_params(labelsize=10)
        ax.set_ylim(z_min, z_max)
        ax.grid(True, linestyle=":", linewidth=0.6, alpha=0.6)

    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=3, fontsize=9.8, frameon=True, edgecolor="#cbd5e1", bbox_to_anchor=(0.5, -0.02))
    fig.suptitle("Ba mặt cắt lòng sông tiêu biểu (tham số ước lượng thủy lực Manning 1D; Cầu Vĩnh Phương & Xóm Bóng không thuộc danh mục trạm QĐ 05/2020)",
                 fontsize=12.5, fontweight="bold", y=0.99)
    fig.tight_layout(rect=[0, 0.09, 1, 0.94])

    out_path = os.path.join(ASSETS_DIR, "river_bathymetry_clean.png")
    fig.savefig(out_path, dpi=240, bbox_inches="tight")
    plt.close(fig)
    print(f"Saved {out_path}")


if __name__ == "__main__":
    make_study_area_map()
    make_method_workflow()
    make_river_bathymetry()
