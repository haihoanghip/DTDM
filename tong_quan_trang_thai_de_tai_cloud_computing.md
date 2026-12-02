# Tổng quan và trạng thái Learnwise / EduInsight

**Ngày đối chiếu:** 02-12-2026
**Nguồn đối chiếu:** mã nguồn, cấu hình và migrations trong repository; báo cáo DOCX và slide trong `File-Bao-Cao/`.

## 1. Tóm tắt trạng thái

Đây không còn chỉ là đề xuất thiết kế: repository đã có frontend React, Pages Functions, các module xử lý D1/R2, chức năng đăng nhập, màn hình quản lý và pipeline ML ngoại tuyến. Tuy nhiên, cần phân biệt **mã đã có trong repository** với **tính năng đã xác minh đang chạy trên production**.

| Hạng mục | Trạng thái theo repository |
|---|---|
| Frontend | React, TypeScript, Vite; có các màn hình Dashboard, Sinh viên, Phân tích, Dự đoán, Lộ trình, Dữ liệu, Mô hình ML, Hồ sơ và Cài đặt |
| API / xác thực | Pages Functions cho `/api/*`, Google OAuth, tài khoản/mật khẩu và session; một browser profile chỉ giữ một vai trò |
| Lưu trữ | Cấu hình binding D1 `DB` và R2 `STORAGE`; Pages config khai báo `learnwise-db` và `learnwise-storage` |
| Dữ liệu trên website | Dữ liệu học tập DEMO; không phải hồ sơ sinh viên thật |
| ML Python | Có pipeline huấn luyện Random Forest ngoại tuyến trên dữ liệu tổng hợp |
| ML trên website | Trang Dự đoán dùng heuristic DEMO; trang Mô hình ML phân tích CSV khi được yêu cầu |
| Production | Deploy Pages hoàn tất ngày 02-12-2026; trang gốc và `/api/me` trả HTTP 200, `/api/me` không có phiên trả `user: null`. Đăng nhập theo vai trò, OAuth và luồng D1/R2 chưa được kiểm thử end-to-end |
| Kiểm thử | Có test files trong `cloudflare/worker/`; chưa xác nhận kết quả chạy test/build trong lần cập nhật tài liệu này |

## 2. Kiến trúc hiện tại

```text
Người dùng
    |
    v
Cloudflare Pages
  React/Vite + Pages Functions
    |-- /api/*: frontend/functions/api/[[path]].js
    |             -> cloudflare/worker/pages-api.js
    |-- /auth/*: Google OAuth, callback và logout
    |-- middleware: kiểm tra Origin và security headers
    |
    +-- DB      -> Cloudflare D1
    +-- STORAGE -> Cloudflare R2

Pipeline Python riêng: ml/ (sinh dữ liệu, train, evaluate)
```

Pages Functions dùng mã xử lý trong `cloudflare/worker/`. Ngoài ra, repository có Worker riêng được khai báo tại `wrangler.jsonc` gốc. Script `npm run deploy` triển khai Pages; không nên hiểu đó là triển khai Worker riêng. `src/worker.ts` cũng không phải entry point trong Wrangler config gốc hiện tại.

## 3. Chức năng theo vai trò

- **Sinh viên:** dashboard, dự đoán minh họa, lộ trình học cá nhân và hồ sơ.
- **Giảng viên:** quản lý sinh viên, phân tích, quản lý CSV, xem kết quả phân tích mô hình và lộ trình.
- **Quản trị viên:** ngoài các chức năng được phân quyền, có thêm quản lý tài khoản, vai trò, trạng thái và cài đặt hệ thống.

Danh sách màn hình và quyền hiển thị cụ thể được triển khai trong `frontend/src/App.tsx`; đây là 9 màn hình có tên trong ứng dụng, quyền truy cập phụ thuộc vai trò.

### Quy tắc đổi vai trò trên cùng browser

Nếu browser profile đang có phiên đăng nhập, API từ chối đăng nhập mật khẩu hoặc hoàn tất Google OAuth với tài khoản có vai trò khác. Người dùng phải đăng xuất trước khi đổi giữa sinh viên, giảng viên và quản trị viên. Quy tắc này dựa trên session cookie của browser profile; không nhận diện các browser profile khác trên cùng thiết bị vật lý.

## 4. Dữ liệu và giới hạn ML

### Dữ liệu DEMO

Dữ liệu học tập trong D1 được dùng để minh họa dashboard, danh sách và lộ trình. Báo cáo/slide mô tả bộ dữ liệu mẫu 60 hồ sơ với dữ liệu môn học tổng hợp. Không dùng dữ liệu này để kết luận về kết quả học tập thật.

### Pipeline Python ngoại tuyến

`ml/student_learning_data.csv` có 450 mẫu tổng hợp; pipeline chia 360 mẫu huấn luyện và 90 mẫu kiểm thử. Kết quả được lưu trong `ml/model_metrics.json`:

| Mô hình/bài toán | Kết quả |
|---|---|
| Random Forest hồi quy | MAE 0.3016; RMSE 0.3731; R² 0.9545 |
| Linear Regression đối chứng | R² 0.9612 |
| Random Forest phân loại | Accuracy 0.9556; Macro Precision 0.9525; Macro Recall 0.9605; Macro F1 0.9558 |

Linear Regression đối chứng có R² cao hơn Random Forest ở lần đánh giá này. Vì dữ liệu mô phỏng và tập kiểm thử nhỏ, các chỉ số chỉ minh họa quy trình; chúng không chứng minh mô hình có hiệu quả tương đương trên dữ liệu thực.

### Hai luồng trên website

1. Trang **Dự đoán** trả ước tính heuristic DEMO, chưa gọi Random Forest từ pipeline Python.
2. Trang **Mô hình ML** phân tích CSV lúc được yêu cầu: phân loại bằng Gaussian Naive Bayes; hồi quy Ridge khi có cột điểm. Nếu thiếu nhãn thật, hệ thống có thể tạo nhãn DEMO và cảnh báo rằng không có ground truth.

## 5. Đối chiếu với `File-Bao-Cao`

Báo cáo DOCX và slide trong thư mục này mô tả đúng các điểm cốt lõi đã đối chiếu được với repository: Pages/Pages Functions, D1/R2, dữ liệu DEMO, sự khác nhau giữa Random Forest ngoại tuyến và dự đoán heuristic trên website, cùng luồng phân tích CSV.

Một số nội dung trong tài liệu báo cáo không được xem là trạng thái runtime đã xác minh chỉ dựa trên nội dung tài liệu:

- Báo cáo/slide có nêu thêm kết quả kiểm thử/production. Trong lần cập nhật này frontend build và 52 test Worker đã đạt; deploy Pages hoàn tất, trang gốc và `/api/me` trả HTTP 200. `/api/me` không có phiên trả `user: null`. Những kiểm tra đó không xác nhận đăng nhập theo vai trò, OAuth hoặc thao tác D1/R2 trên production.
- Slide có chỗ ghi tìm thấy workspace backend, trong khi checkout hiện tại không có thư mục `backend`; `npm run server` thất bại với lỗi không tìm thấy workspace.
- Workflow GitHub Actions gọi lệnh D1 migration từ thư mục gốc nhưng không truyền `--config frontend/wrangler.jsonc`. Cấu hình Wrangler gốc trỏ `migrations/`, còn Pages config trỏ `cloudflare/migrations/`; cần kiểm tra và đồng bộ trước khi tin cậy bước migration tự động.

Vì vậy, tài liệu này ưu tiên trạng thái có thể đọc trực tiếp từ mã nguồn/cấu hình; kết quả production hoặc test chỉ nên ghi là đạt sau khi có bằng chứng chạy tương ứng.

## 6. Các điểm cần hoàn thiện / xác minh

1. **Chạy ứng dụng local theo Pages dev:** xem [RUN.md](./RUN.md), không dùng các lệnh `npm run server` hoặc `npm start` hiện gọi workspace backend không tồn tại.
2. **Đồng bộ migration CI:** xác định workflow phải dùng `frontend/wrangler.jsonc` và bộ `cloudflare/migrations/`, hay chủ ý dùng config gốc.
3. **Xác minh production:** sau deploy, tiếp tục kiểm tra đăng nhập, OAuth callback, D1 migrations, R2 bucket và secrets trong Cloudflare Dashboard.
4. **Kiểm thử:** chạy bộ test phù hợp dưới `cloudflare/worker/` và frontend build; ghi kết quả kèm lệnh, ngày chạy và commit.
5. **Đánh giá ML:** chỉ dùng dữ liệu học tập được phép sử dụng, có nhãn thật và cách đánh giá độc lập trước khi đưa ra kết luận ngoài phạm vi DEMO.
6. **Quản lý phiên bản:** bổ sung ngày/commit cho các mục trong [Version.md](./Version.md), tách rõ phiên bản mã nguồn và phiên bản mô hình.

## 7. Tài liệu trong repository

- [README.md](./README.md) — giới thiệu, kiến trúc và giới hạn của sản phẩm.
- [RUN.md](./RUN.md) — cài đặt, chạy local, cấu hình và deploy.
- [Version.md](./Version.md) — ghi chú các bản cập nhật.
