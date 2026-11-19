import os
import json
import glob
import re

print("=== KIỂM TRA TOÀN BỘ NOTEBOOKS DỮ LIỆU TẠI NOTEBOOKS/ ===")
data_notebooks = sorted(glob.glob("notebooks/*.ipynb"))
print(f"Tổng số notebooks dữ liệu: {len(data_notebooks)}")
all_valid = True

for nb_path in data_notebooks:
    with open(nb_path, "r", encoding="utf-8") as f:
        nb = json.load(f)
    
    paths_found = set()
    for cell in nb.get("cells", []):
        src = "".join(cell.get("source", []))
        matches = re.findall(r'["\'](\.\./public/data/[^"\']+|\.\./data/[^"\']+|public/data/[^"\']+|data/[^"\']+)["\']', src)
        for m in matches:
            paths_found.add(m)
    
    name = os.path.basename(nb_path)
    print(f"[{len(nb.get('cells', []))} cells] {name}")
    for p in sorted(paths_found):
        resolved = os.path.normpath(os.path.join("notebooks", p))
        exists = os.path.exists(resolved)
        if not exists:
            all_valid = False
            print(f"   ❌ KHÔNG TỒN TẠI: {p} -> {resolved}")
        else:
            print(f"   ✓ {p} (OK)")

print("\n=== KIỂM TRA CÁC NOTEBOOKS CHUYÊN ĐỀ TẠI NOTEBOOKS/ANALYSIS/ ===")
analysis_notebooks = sorted(glob.glob("notebooks/analysis/*.ipynb"))
print(f"Tổng số notebooks phân tích: {len(analysis_notebooks)}")

for nb_path in analysis_notebooks:
    with open(nb_path, "r", encoding="utf-8") as f:
        nb = json.load(f)
    
    paths_found = set()
    for cell in nb.get("cells", []):
        src = "".join(cell.get("source", []))
        matches = re.findall(r'["\'](\.\./\.\./public/data/[^"\']+|\.\./\.\./data/[^"\']+)["\']', src)
        for m in matches:
            paths_found.add(m)
    
    name = os.path.basename(nb_path)
    print(f"[{len(nb.get('cells', []))} cells] {name}")
    for p in sorted(paths_found):
        resolved = os.path.normpath(os.path.join("notebooks/analysis", p))
        exists = os.path.exists(resolved)
        if not exists:
            all_valid = False
            print(f"   ❌ KHÔNG TỒN TẠI: {p} -> {resolved}")
        else:
            print(f"   ✓ {p} (OK)")

print(f"\nKẾT QUẢ KIỂM TRA ĐƯỜNG DẪN: {'100% HỢP LỆ' if all_valid else 'CÓ ĐƯỜNG DẪN LỖI'}")
