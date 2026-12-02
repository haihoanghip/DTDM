# Hướng dẫn cài đặt và chạy Learnwise

Tài liệu này dành cho repository hiện tại: frontend React chạy cùng Cloudflare Pages Functions, D1 và R2. **Không có Backend Node/Express riêng** và không có workspace `backend`.

## 1. Yêu cầu

- Node.js 22 (cùng phiên bản với GitHub Actions) và npm.
- Python 3 chỉ cần nếu muốn chạy pipeline huấn luyện ngoại tuyến trong `ml/`.
- Tài khoản Cloudflare chỉ cần cho các bước dùng dịch vụ thật, remote migration hoặc deploy.

Mở PowerShell tại thư mục repository:

```powershell
Set-Location C:\xampp\htdocs\DTDM
npm ci
```

Nếu dự án được đặt ở nơi khác, thay đường dẫn bằng thư mục thực tế.

## 2. Chạy ứng dụng local

### Cách khuyến nghị: Pages Functions cùng frontend

Build frontend trước, sau đó chạy Pages dev:

```powershell
npm run build
npm run pages:dev
```

Mở URL mà Wrangler in ra trong terminal. `pages:dev` chạy nội dung trong `frontend/dist` cùng Pages Functions và bindings được khai báo trong `frontend/wrangler.jsonc`.

Để tạo database D1 local từ migrations Pages trước khi chạy ứng dụng:

```powershell
npx wrangler d1 migrations apply learnwise-db --local --config frontend/wrangler.jsonc
```

Nếu cần đăng nhập Google hoặc gửi email khi chạy local, tạo `frontend\.dev.vars` và điền giá trị phù hợp. Không commit file này:

```dotenv
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
SESSION_SECRET=...
APP_URL=http://localhost:<port-Wrangler-in-ra>
GOOGLE_REDIRECT_URI=http://localhost:<port-Wrangler-in-ra>/auth/google/callback
ADMIN_EMAIL=...
RESEND_API_KEY=...
MAIL_FROM=...
```

`SESSION_SECRET` cần là chuỗi ngẫu nhiên đủ mạnh (ít nhất 32 byte). Đăng nhập Google chỉ hoạt động khi URI callback local khớp với cấu hình OAuth trong Google Cloud. Resend là tùy chọn; cần `RESEND_API_KEY` và `MAIL_FROM` nếu muốn gửi mã đặt lại mật khẩu.

Một browser profile chỉ được đăng nhập với một vai trò tại một thời điểm. Hãy đăng xuất tài khoản hiện tại trước khi đăng nhập tài khoản thuộc vai trò khác. Quy tắc này áp dụng cho cả đăng nhập mật khẩu và Google OAuth; nó không ràng buộc các browser profile khác trên cùng thiết bị vật lý.

### Chỉ chạy giao diện Vite

```powershell
npm run dev
```

Lệnh này chạy giao diện Vite, không tự khởi động Pages Functions. Cấu hình Vite proxy API tới `http://localhost:8787`; vì vậy các chức năng gọi API sẽ không hoạt động nếu không có API tương ứng chạy tại địa chỉ đó. Để thử ứng dụng đầy đủ, dùng cách Pages dev ở trên.

## 3. Huấn luyện/đánh giá ML ngoại tuyến (tùy chọn)

Pipeline Python chỉ phục vụ thử nghiệm mô hình trên dữ liệu tổng hợp; website chưa dùng Random Forest này để trả kết quả ở trang Dự đoán.

```powershell
python -m pip install -r ml/requirements.txt
python ml/train_model.py
python ml/evaluate_model.py
```

Kết quả huấn luyện được lưu trong thư mục `ml/`. Đọc [README.md](./README.md#dữ-liệu-và-machine-learning) để hiểu cách phân biệt pipeline Python với phân tích CSV trên website.

## 4. Deploy lên Cloudflare Pages

Trước khi deploy, xác nhận `frontend/wrangler.jsonc` trỏ đến đúng D1 và tên bucket R2 trong tài khoản/môi trường đích. Các lệnh dưới đây có thể thay đổi tài nguyên remote; chỉ chạy khi đã chọn đúng tài khoản và database.

```powershell
npx wrangler login
npx wrangler d1 migrations apply learnwise-db --remote --config frontend/wrangler.jsonc
npm run deploy
```

`npm run deploy` build frontend rồi chạy lệnh Pages deploy trong `package.json`. Nó không chạy bộ migration và không deploy Worker riêng được cấu hình ở `wrangler.jsonc` thư mục gốc.

### Secrets và biến môi trường trên Pages

Thiết lập trong Cloudflare Pages project `eduinsight`. Nhập từng giá trị khi Wrangler yêu cầu; không đặt secret trực tiếp vào mã nguồn hoặc dòng lệnh:

```powershell
npx wrangler pages secret put GOOGLE_CLIENT_ID --project-name=eduinsight
npx wrangler pages secret put GOOGLE_CLIENT_SECRET --project-name=eduinsight
npx wrangler pages secret put SESSION_SECRET --project-name=eduinsight
npx wrangler pages secret put RESEND_API_KEY --project-name=eduinsight
npx wrangler pages secret put MAIL_FROM --project-name=eduinsight
```

`RESEND_API_KEY` và `MAIL_FROM` chỉ cần nếu bật email đặt lại mật khẩu. `MAIL_FROM` phải là địa chỉ gửi được xác minh với Resend. Một số giá trị không bí mật như `APP_URL` và `GOOGLE_REDIRECT_URI` đang có trong `frontend/wrangler.jsonc`; xác nhận chúng phù hợp môi trường production và URI callback được khai báo trong Google Cloud. Sau khi đổi biến hoặc secret, deploy lại Pages.

Nếu gửi email thất bại, thông báo sẽ phân biệt các nhóm lỗi Resend: `401` là API key không hợp lệ; `403` là quyền gửi hoặc giới hạn sender; `422` thường là địa chỉ/định dạng `MAIL_FROM` hoặc domain chưa xác minh; `429` là giới hạn tần suất. Kiểm tra sender domain và API key trong Resend, sau đó cập nhật đúng secret/variable trên **Pages project `eduinsight`** (Production hoặc Preview tương ứng). Không gửi API key qua chat hoặc ghi vào log. Lỗi 422 cụ thể có thể được xác nhận trong nhật ký gửi của Resend.

## 5. Lưu ý về migration và GitHub Actions

- Bộ migration dành cho Pages ở `cloudflare/migrations/`; lệnh chạy thủ công ở trên chỉ rõ `--config frontend/wrangler.jsonc`.
- Có một bộ migration khác ở `migrations/`, được khai báo trong `wrangler.jsonc` gốc. Không dùng lẫn hai bộ này.
- `.github/workflows/deploy-pages.yml` hiện chạy lệnh migration từ thư mục gốc nhưng không truyền `--config frontend/wrangler.jsonc`. Vì vậy cần kiểm tra cấu hình migration mà workflow thực sự dùng trước khi dựa vào deploy tự động.
- Sau khi deploy, kiểm tra trạng thái migrations, bindings D1/R2, đăng nhập và API trong môi trường đích. Repository không thể xác nhận trạng thái production hiện tại.

## 6. Kiểm thử

Repository có các file kiểm thử dưới `cloudflare/worker/`, nhưng `package.json` chưa khai báo script `test`. Không dùng kết quả `33/33` từ tài liệu cũ làm kết quả hiện tại; chỉ báo cáo số test sau khi chạy bộ kiểm thử phù hợp và xác nhận thành công.

`npm run server` và `npm start` hiện gọi workspace `backend`, nhưng workspace đó không tồn tại trong repository. Lệnh `npm run server` đã được thử và npm trả về lỗi “No workspaces found”; không dùng hai lệnh này để khởi động ứng dụng.

## 7. Cập nhật mã nguồn từ GitHub

Kiểm tra thay đổi local trước khi cập nhật để tránh mất công việc chưa commit:

```powershell
Set-Location C:\xampp\htdocs\DTDM
git status
git switch main
git pull --ff-only origin main
npm ci
```

Nếu có thay đổi local cần giữ, hãy commit hoặc sao lưu trước. Nếu nhóm dùng nhánh khác, thay `main` bằng tên nhánh đó. Sau khi cập nhật, có thể kiểm tra:

```powershell
git log -5 --oneline
git status
```

Git chỉ cập nhật mã nguồn; không tự cập nhật migrations remote, cấu hình Cloudflare hoặc secrets. Không chạy `git reset --hard` để xử lý cập nhật thông thường.
