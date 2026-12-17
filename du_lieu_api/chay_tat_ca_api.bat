@echo off
chcp 65001 >nul
python -u "%~dp0fetch_all_apis.py" %*
