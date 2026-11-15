# Sao lưu PostgreSQL bằng pg_dump (chạy trong container Docker). Dùng cho Windows Task Scheduler.
# Đăng ký chạy hằng ngày lúc 2 giờ sáng (chạy một lần, PowerShell quản trị không bắt buộc):
#   schtasks /Create /SC DAILY /ST 02:00 /TN "LibraryBackup" /TR "powershell -NoProfile -ExecutionPolicy Bypass -File \"<đường dẫn>\scripts\backup.ps1\""
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

# Đọc .env (nếu có) nhưng không ghi đè biến môi trường đã đặt
if (Test-Path .env) {
  Get-Content .env | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_]+)\s*=\s*(.*)\s*$' -and -not (Test-Path "Env:$($Matches[1])")) {
      Set-Item "Env:$($Matches[1])" $Matches[2]
    }
  }
}
function Get-Setting($name, $default) { $v = [Environment]::GetEnvironmentVariable($name); if ($v) { $v } else { $default } }

$container = Get-Setting 'DB_CONTAINER' 'library_db'
$dbUser    = Get-Setting 'DB_USER' 'library'
$dbName    = Get-Setting 'DB_NAME' 'library'
$dir       = Get-Setting 'BACKUP_DIR' './backups'
$keepDays  = [int](Get-Setting 'BACKUP_KEEP_DAYS' '14')

New-Item -ItemType Directory -Force $dir | Out-Null
$file = Join-Path $dir ("{0}_{1}.dump" -f $dbName, (Get-Date -Format 'yyyyMMdd_HHmmss'))

# Ghi nhị phân trực tiếp trong container rồi sao chép ra (tránh PowerShell làm hỏng dữ liệu nhị phân qua pipe)
$tmp = "/tmp/backup_$PID.dump"
docker exec $container pg_dump -U $dbUser -Fc -f $tmp $dbName
if ($LASTEXITCODE -ne 0) { throw 'pg_dump thất bại' }
docker cp "${container}:$tmp" $file
docker exec $container rm -f $tmp | Out-Null
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $file) -or (Get-Item $file).Length -eq 0) { throw 'Sao lưu thất bại' }

Get-ChildItem $dir -Filter "${dbName}_*.dump" |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$keepDays) } | Remove-Item -Force

Write-Host "Đã sao lưu: $file"
