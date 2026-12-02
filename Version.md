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

## Cách ghi nhận thay đổi từ nay

Với mỗi bản cập nhật mới, bổ sung:

1. Ngày và mã commit hoặc tag Git.
2. Tóm tắt thay đổi theo chức năng.
3. Kết quả kiểm tra đã thực sự chạy (build/test/deploy), kèm phạm vi; không ghi “đã triển khai” nếu chỉ mới có mã trong repository.

Xem [README.md](./README.md) để hiểu trạng thái hiện tại và [RUN.md](./RUN.md) để chạy/triển khai dự án.
