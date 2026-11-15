# Vận hành: sao lưu và hiệu năng

## Sao lưu hằng ngày (pg_dump)

Script chạy `pg_dump -Fc` trong container, lưu vào `backups/` và xóa bản cũ hơn 14 ngày
(đổi bằng `BACKUP_KEEP_DAYS`, thư mục bằng `BACKUP_DIR`).

```bash
bash scripts/backup.sh                                            # Linux/macOS/Git Bash
powershell -ExecutionPolicy Bypass -File scripts/backup.ps1       # Windows
```

Đặt lịch chạy hằng ngày lúc 2 giờ sáng:

- Linux/macOS: `crontab -e` rồi thêm `0 2 * * * /đường/dẫn/scripts/backup.sh`
- Windows: `schtasks /Create /SC DAILY /ST 02:00 /TN "LibraryBackup" /TR "powershell -NoProfile -ExecutionPolicy Bypass -File \"<đường dẫn>\scripts\backup.ps1\""`

Khôi phục (vào DB mới, ví dụ `library_restore`):

```bash
docker cp backups/<file>.dump library_db:/tmp/restore.dump
docker exec library_db createdb -U library library_restore
docker exec library_db pg_restore -U library -d library_restore /tmp/restore.dump
```

## Hiệu năng (đã đo)

Với 10.030 sách và 50 người dùng đồng thời (mỗi người đăng nhập rồi 10 lượt tìm kiếm/liệt kê): 500 yêu cầu, 0 lỗi,
p50 ≈ 0,3 s, p95 ≈ 0,6 s, lớn nhất ≈ 1,1 s (yêu cầu < 2 s). Một người dùng: 13–36 ms mỗi trang danh sách.
