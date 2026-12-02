# Learnwise / EduInsight

Learnwise là ứng dụng web minh họa phân tích dữ liệu học tập, quản lý CSV và gợi ý lộ trình học. Tên dự án Cloudflare Pages được cấu hình là `eduinsight`.

> **Phạm vi cần hiểu đúng:** dữ liệu học tập trên website là dữ liệu DEMO. Mô hình Random Forest trong `ml/` là pipeline huấn luyện ngoại tuyến; trang Dự đoán trên website hiện dùng heuristic, không gọi các mô hình đó. Các chỉ số trong tài liệu là kết quả trên dữ liệu tổng hợp, không chứng minh độ chính xác với sinh viên thật.

## Mục lục

- [Tổng quan](#tổng-quan)
- [Kiến trúc đang có trong repository](#kiến-trúc-đang-có-trong-repository)
- [Vì sao chọn Cloudflare](#vì-sao-chọn-cloudflare)
- [Chức năng theo vai trò](#chức-năng-theo-vai-trò)
- [Dữ liệu và Machine Learning](#dữ-liệu-và-machine-learning)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Chạy dự án](#chạy-dự-án)
- [Triển khai và các điểm cần xác nhận](#triển-khai-và-các-điểm-cần-xác-nhận)
- [Tài liệu liên quan](#tài-liệu-liên-quan)

## Tổng quan

| Thành phần | Hiện trạng trong mã nguồn |
|---|---|
| Giao diện | React, TypeScript, Vite |
| API của ứng dụng | Cloudflare Pages Functions; mã xử lý chính nằm trong `cloudflare/worker/pages-api.js` |
| Cơ sở dữ liệu | Cloudflare D1, binding `DB`; Pages config khai báo `learnwise-db` |
| Lưu trữ tệp | Cloudflare R2, binding `STORAGE`; bucket khai báo `learnwise-storage` |
| Xác thực | Google OAuth và tài khoản/mật khẩu; có quản lý phiên và phân quyền |
| ML ngoại tuyến | Python, scikit-learn; huấn luyện Random Forest trên dữ liệu tổng hợp |
| Pages production | `https://eduinsight.pages.dev/`; deploy hoàn tất ngày 02-12-2026. Trang gốc và `/api/me` trả HTTP 200; `/api/me` không có phiên trả `user: null`. Chưa xác minh đăng nhập theo vai trò hay luồng D1/R2 end-to-end |

## Kiến trúc đang có trong repository

```text
Trình duyệt
    |
    v
Cloudflare Pages
  React/Vite (frontend/)
  Pages Functions (frontend/functions/)
    |-- /api/*  -> cloudflare/worker/pages-api.js
    |-- /auth/* -> đăng nhập Google, callback và đăng xuất
    |-- middleware kiểm tra Origin và thêm security headers
    |
    +-- DB      -> Cloudflare D1 (learnwise-db)
    +-- STORAGE -> Cloudflare R2 (learnwise-storage)

Pipeline Python ngoại tuyến (ml/)
  dữ liệu tổng hợp -> huấn luyện/đánh giá -> model_metrics.json
```

Pages Functions và các module trong `cloudflare/worker/` là đường xử lý ứng dụng Pages. Repository cũng có `wrangler.jsonc` ở thư mục gốc để cấu hình một Worker riêng; `npm run deploy` hiện triển khai **Pages**, không phải Worker riêng đó. Không nhầm file `src/worker.ts` hoặc cấu hình Worker gốc với entry point Pages Functions.

## Vì sao chọn Cloudflare

Cloudflare được chọn vì dự án cần một nền tảng cloud có thể phục vụ giao diện web, API, dữ liệu quan hệ và tệp tải lên mà không phải tự quản lý máy chủ. Cách chọn này phù hợp với mục tiêu môn Điện toán đám mây: xây dựng và trình bày một ứng dụng serverless có nhiều dịch vụ liên kết với nhau.

- **Pages** phân phối giao diện React đã build; **Pages Functions** xử lý API và các luồng xác thực ngay trong cùng dự án triển khai.
- **D1** cung cấp cơ sở dữ liệu SQL cho tài khoản và dữ liệu DEMO, quản lý schema bằng migrations.
- **R2** lưu các tệp CSV do người dùng tải lên, tách lưu trữ tệp khỏi dữ liệu quan hệ trong D1.
- **Bindings** kết nối Functions tới D1 và R2 mà không cần tự dựng máy chủ backend riêng.
- **Wrangler và GitHub Actions** hỗ trợ build, migration và triển khai lặp lại từ mã nguồn.

Cloudflare giúp đơn giản hóa vận hành và thuận tiện cho bản demo, nhưng không đồng nghĩa hệ thống tự động an toàn, miễn phí hoặc sẵn sàng cho production. Cần cấu hình secrets, quyền truy cập, migrations và kiểm tra giới hạn/chi phí theo gói dịch vụ. Trong phạm vi hiện tại, D1/R2 được cấu hình cho ứng dụng; dự án **không sử dụng Workers AI hay Cron Triggers**. Việc chọn Cloudflare cũng không có nghĩa mô hình Random Forest Python đang chạy trên edge: mô hình đó là pipeline ngoại tuyến, còn trang Dự đoán hiện trả kết quả heuristic DEMO.

## Chức năng theo vai trò

- **Sinh viên:** dashboard cá nhân, dự đoán minh họa, lộ trình học và hồ sơ.
- **Giảng viên:** các chức năng trên cùng quản lý sinh viên, phân tích, quản lý CSV và xem kết quả phân tích mô hình.
- **Quản trị viên:** ngoài các chức năng được phân quyền, có thêm quản lý tài khoản, vai trò, trạng thái và cài đặt hệ thống.

Các màn hình chính trong ứng dụng gồm Dashboard, Sinh viên, Phân tích, Dự đoán, Lộ trình học, Quản lý dữ liệu, Mô hình ML, Hồ sơ và Cài đặt. Màn hình người dùng nhìn thấy phụ thuộc vào vai trò.

**Giới hạn phiên đăng nhập:** trong cùng browser profile chỉ cho phép duy trì một vai trò tại một thời điểm. Muốn chuyển giữa sinh viên, giảng viên và quản trị viên, hãy đăng xuất trước. Quy tắc này không nhận diện hay khóa các browser profile khác trên cùng thiết bị vật lý.

## Dữ liệu và Machine Learning

### Dữ liệu trên website

- D1 chứa tài khoản và dữ liệu học tập DEMO; migrations Pages nằm trong `cloudflare/migrations/`.
- Dữ liệu sinh viên và kết quả môn học mẫu không phải hồ sơ người học thật.
- CSV được tải lên R2 qua ứng dụng. Luồng CSV giới hạn kích thước tệp và số dòng; chi tiết được ghi trong mã xử lý và hướng dẫn tại [RUN.md](./RUN.md).

### Hai luồng ML khác nhau

1. **Pipeline Python ngoại tuyến:** `ml/train_model.py` huấn luyện Random Forest Regressor và Classifier trên 450 mẫu tổng hợp, chia 360 mẫu huấn luyện và 90 mẫu kiểm thử.
2. **Trang Dự đoán trên website:** tạo ước tính DEMO theo heuristic; hiện không nạp mô hình Random Forest đã huấn luyện.
3. **Trang Mô hình ML:** phân tích CSV được chọn khi có yêu cầu. Mã JavaScript dùng Gaussian Naive Bayes cho phân loại và Ridge Regression cho hồi quy khi CSV có nhãn điểm. Nếu thiếu nhãn thật, hệ thống có thể tạo nhãn DEMO và hiển thị cảnh báo; các metrics đó không phải đánh giá trên ground truth.

Kết quả của pipeline Python được ghi trong `ml/model_metrics.json`:

| Bài toán | Chỉ số trên tập kiểm thử tổng hợp |
|---|---:|
| Hồi quy Random Forest | MAE 0.3016; RMSE 0.3731; R² 0.9545 |
| Hồi quy Linear Regression đối chứng | R² 0.9612 |
| Phân loại Random Forest | Accuracy 0.9556; Macro Precision 0.9525; Macro Recall 0.9605; Macro F1 0.9558 |

Ma trận nhầm lẫn của mô hình phân loại (hàng là nhãn thật, cột là nhãn dự đoán; thứ tự **Thấp, Trung bình, Cao**):

|  | Dự đoán Thấp | Dự đoán Trung bình | Dự đoán Cao |
|---|---:|---:|---:|
| Thực tế Thấp | 23 | 1 | 0 |
| Thực tế Trung bình | 3 | 36 | 0 |
| Thực tế Cao | 0 | 0 | 27 |

Linear Regression đối chứng có R² cao hơn Random Forest trong bộ dữ liệu thử nghiệm này. Vì dữ liệu được tổng hợp theo quy tắc mô phỏng và tập kiểm thử chỉ có 90 mẫu, không nên diễn giải các chỉ số trên như chất lượng dự đoán ngoài thực tế.

## Cấu trúc thư mục

```text
DTDM/
├── frontend/
│   ├── functions/          # Pages Functions: API, OAuth, middleware
│   └── src/                # React pages, components, API client
├── cloudflare/
│   ├── migrations/         # Migrations dùng bởi Pages config
│   └── worker/             # API, auth, storage, CSV và các file test
├── ml/                     # Dataset, huấn luyện và metrics Python
├── migrations/             # Bộ migration riêng trong Wrangler config gốc
├── src/                    # Mã TypeScript Worker; không phải Pages API entry
├── .github/workflows/      # Quy trình GitHub Actions
├── frontend/wrangler.jsonc # Cấu hình Cloudflare Pages, D1 và R2
├── wrangler.jsonc          # Cấu hình Worker riêng ở thư mục gốc
├── package.json            # Lệnh npm cấp repository
├── RUN.md                  # Hướng dẫn chạy, cấu hình và cập nhật
└── Version.md              # Ghi chú phiên bản
```

## Chạy dự án

Xem [RUN.md](./RUN.md) để cài đặt, khởi động Pages Functions, cấu hình OAuth/secrets và triển khai. Dự án hiện không có `dev_server.js` hay workspace `backend`; không dùng các hướng dẫn chạy Backend Node/Express cũ.

## Triển khai và các điểm cần xác nhận

- Pages config nằm ở `frontend/wrangler.jsonc`; Pages dùng `cloudflare/migrations/`.
- Script `npm run deploy` build frontend rồi triển khai Cloudflare Pages.
- Workflow `.github/workflows/deploy-pages.yml` chạy lệnh migration từ thư mục gốc nhưng không truyền `--config`; trong khi Wrangler config gốc trỏ đến `migrations/`, khác với Pages config. Cần xác nhận/sửa cấu hình workflow trước khi dựa vào bước migration tự động.
- Root `package.json` vẫn khai báo workspace `backend` và các lệnh `server`/`start`, nhưng thư mục/workspace này không tồn tại trong checkout hiện tại.
- Repository có các file kiểm thử dưới `cloudflare/worker/`, nhưng chưa khai báo script `npm test`. Không công bố số test đã pass nếu chưa chạy và ghi nhận kết quả.
- Cấu hình repository không xác minh trạng thái triển khai production, trạng thái bucket public/private hoặc các secrets trên Cloudflare. Hãy xác nhận trong Cloudflare Dashboard trước khi demo.
- Không thấy cấu hình Workers AI hoặc Cron Triggers trong cấu hình ứng dụng Pages hiện tại.

## Tài liệu liên quan

- [RUN.md](./RUN.md) — hướng dẫn cài đặt, chạy local, cấu hình và deploy.
- [tong_quan_trang_thai_de_tai_cloud_computing.md](./tong_quan_trang_thai_de_tai_cloud_computing.md) — trạng thái và giới hạn hiện tại.
- [Version.md](./Version.md) — ghi chú các bản cập nhật.
