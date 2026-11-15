#!/usr/bin/env bash
# Sao lưu PostgreSQL bằng pg_dump (chạy trong container Docker). Dùng cho cron trên Linux/macOS/Git Bash.
# Ví dụ cron (2 giờ sáng mỗi ngày):  0 2 * * * /đường/dẫn/scripts/backup.sh
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

CONTAINER="${DB_CONTAINER:-library_db}"
DB_USER="${DB_USER:-library}"
DB_NAME="${DB_NAME:-library}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
FILE="$BACKUP_DIR/${DB_NAME}_$(date +%Y%m%d_%H%M%S).dump"

# -Fc: định dạng nén của pg_dump, khôi phục bằng pg_restore
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -Fc "$DB_NAME" > "$FILE"

# Bỏ file rỗng nếu pg_dump lỗi; xóa bản sao lưu cũ hơn KEEP_DAYS ngày
[ -s "$FILE" ] || { rm -f "$FILE"; echo "Sao lưu thất bại" >&2; exit 1; }
find "$BACKUP_DIR" -name "${DB_NAME}_*.dump" -mtime +"$KEEP_DAYS" -delete

echo "Đã sao lưu: $FILE"
