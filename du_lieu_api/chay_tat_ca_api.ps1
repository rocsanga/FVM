<#
.SYNOPSIS
    Gọi toàn bộ 6 API miễn phí (Open-Meteo x5 + OpenStreetMap Overpass) và lưu vào thư mục du_lieu_api/.
.EXAMPLE
    .\du_lieu_api\chay_tat_ca_api.ps1
.EXAMPLE
    .\du_lieu_api\chay_tat_ca_api.ps1 -Only "1,4,5"
.EXAMPLE
    .\du_lieu_api\chay_tat_ca_api.ps1 -Only "5" -ElevationPoint "12.245,109.185"
#>

param(
    [string]$Only = "1,2,3,4,5,6",
    [string]$Era5Start = "2015-01-01",
    [string]$ElevationPoint = ""
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$scriptPath = Join-Path $PSScriptRoot "fetch_all_apis.py"

$pyArgs = @($scriptPath, "--only", $Only, "--era5-start", $Era5Start)
if (-not [string]::IsNullOrWhiteSpace($ElevationPoint)) {
    $pyArgs += @("--elevation-point", $ElevationPoint)
}

Write-Host "Dang chay lenh thu thap du lieu API -> $PSScriptRoot ..." -ForegroundColor Cyan
python -u @pyArgs
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}
