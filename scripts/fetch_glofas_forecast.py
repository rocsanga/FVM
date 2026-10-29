"""
Script thu thập dữ liệu dự báo dòng chảy lũ GloFAS từ Copernicus Climate Data Store (CDS)
Phục vụ phân hệ dự báo T+1 đến T+10 cho hệ thống FVM 3D Khánh Hòa - Ninh Thuận
Endpoint: https://cds.climate.copernicus.eu
"""

import os
import json
import sys

def fetch_glofas_forecast():
    try:
        import cdsapi
        c = cdsapi.Client()
    except ImportError:
        print("⚠️ Thư viện cdsapi chưa được cài đặt. Để kết nối Copernicus CDS thực tế, chạy: pip install cdsapi")
        print("ℹ️ Dữ liệu mô phỏng dự báo T+1 đến T+10 đã được khởi tạo sẵn trong public/data/hydro/glofas_forecast_timeline.json")
        return

    output_netcdf = os.path.join(os.path.dirname(__file__), "..", "public", "data", "hydro", "glofas_khanhhoa_ninhthuan_latest.nc")
    
    # Bounding box: [North, West, South, East]
    # Khu vực liên tỉnh Khánh Hòa - Ninh Thuận
    area_bbox = [12.85, 108.51, 11.29, 109.67]
    
    print("⏳ Đang gửi yêu cầu trích xuất dữ liệu GloFAS từ Copernicus CDS...")
    try:
        c.retrieve(
            'cems-glofas-forecast',
            {
                'system_version': 'operational',
                'hydrological_model': 'lisflood',
                'product_type': 'control_forecast',
                'variable': 'river_discharge_in_the_last_24_hours',
                'leadtime_hour': [
                    '24', '48', '72', '96', '120', '144', '168', '192', '216', '240'
                ],
                'year': '2026',
                'month': '10',
                'day': '29',
                'area': area_bbox,
                'format': 'netcdf',
            },
            output_netcdf
        )
        print(f"✅ Đã tải thành công dữ liệu GloFAS dự báo 10 ngày về: {output_netcdf}")
    except Exception as e:
        print(f"⚠️ Lỗi kết nối CDS API (Cần file ~/.cdsapirc với API Key): {e}")

if __name__ == "__main__":
    fetch_glofas_forecast()

