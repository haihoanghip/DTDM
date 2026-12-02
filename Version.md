# Nhật ký cập nhật

## Các mốc được ghi nhận trước đây

Các nhãn V1–V8 dưới đây được giữ từ ghi chú cũ. Ghi chú ban đầu không có ngày, mã commit hoặc tag Git đi kèm; vì vậy **không thể suy ra chính xác commit nào thuộc từng mốc hoặc bản nào đang chạy trên production**.

| Mốc | Nội dung đã ghi nhận |
|---|---|
| V1 | Cập nhật giao diện |
| V2 | Kết nối Cloudflare |
| V3 | Sửa lỗi kết nối R2 |
| V4 | Triển khai lên Pages |
| V5 | Sửa lỗi môi trường production |
| V6 | Cập nhật bản vá giao diện |
| V7 | Sửa lỗi ML |
| V8 | Sửa lỗi server |

Đây là tóm tắt lịch sử được lưu trong repository, không phải xác nhận trạng thái triển khai hiện tại.

## Phiên bản được khai báo trong repository

- Phiên bản package gốc: `1.0.0` (`package.json`).
- Phiên bản bộ metrics Random Forest: `v1.2.0-rf` (`ml/model_metrics.json`).

Hai giá trị trên thuộc hai thành phần khác nhau; không dùng phiên bản mô hình làm phiên bản phát hành ứng dụng.

## Cập nhật ngày 02-12-2026

- Chặn đăng nhập bằng vai trò khác khi browser profile đang có phiên hoạt động; áp dụng cho mật khẩu và Google OAuth. Đăng xuất trước khi đổi vai trò.
- Đã chạy frontend build và 52 test Worker; cả hai đều đạt.
- `npm run deploy` hoàn tất cho Pages project `eduinsight`, nhánh `main`. Trang gốc production và `/api/me` đều trả HTTP 200; `/api/me` khi chưa đăng nhập trả `user: null`. Preview: `https://e9bbe197.eduinsight.pages.dev/`.
- Deploy dùng `--commit-dirty=true`; thay đổi chưa có commit hash. Kiểm tra HTTP 200 chưa xác minh đăng nhập hoặc kết nối D1/R2 end-to-end.

## Cách ghi nhận thay đổi từ nay

Với mỗi bản cập nhật mới, bổ sung:

1. Ngày và mã commit hoặc tag Git.
2. Tóm tắt thay đổi theo chức năng.
3. Kết quả kiểm tra đã thực sự chạy (build/test/deploy), kèm phạm vi; không ghi “đã triển khai” nếu chỉ mới có mã trong repository.

Xem [README.md](./README.md) để hiểu trạng thái hiện tại và [RUN.md](./RUN.md) để chạy/triển khai dự án.
