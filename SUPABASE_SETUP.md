# Hướng Dẫn Bật Chơi Online, Tài Khoản & Bảng Xếp Hạng (Supabase Free)

**PAWS Arcade 3D** sử dụng **Supabase** (gói miễn phí) cho 2 tính năng:
1. **Phòng chơi Online (Realtime Broadcast & Presence)** — chỉ cần tạo Project và điền `.env.local`.
2. **Tài khoản người chơi, Lưu Khung/Thành tích Cloud & Bảng Xếp Hạng toàn server** — cần chạy thêm 1 file SQL migration và tắt xác thực Email.

---

## Phần 1: Cấu hình cơ bản (2 phút)

### Bước 1: Tạo Project Supabase miễn phí
1. Truy cập [https://supabase.com](https://supabase.com) và đăng nhập.
2. Nhấn **New Project**, chọn tên bất kỳ (ví dụ `paws-3d-online`) và khu vực gần bạn (Singapore).

### Bước 2: Lấy Project URL & Anon Key
1. Trong bảng điều khiển Supabase, vào **Project Settings → API** (hoặc **Connect → App Frameworks**).
2. Copy 2 giá trị:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **Anon / Publishable Key** (`eyJ...` hoặc `sb_publishable_...`)

### Bước 3: Tạo file `.env.local` và khởi động lại
1. Tạo file `.env.local` ở thư mục gốc dự án (copy từ `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://xxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```
2. Khởi động lại dev server:
   ```bash
   npm run dev
   ```

---

## Phần 2: Bật Tài khoản (Username + Mật khẩu) & Bảng Xếp Hạng toàn bộ User

### Bước 4: Tắt xác nhận Email (để đăng ký nhanh bằng Username)
1. Vào **Authentication → Providers → Email**.
2. Bật **Enable Email provider** và **TẮT (Uncheck) "Confirm email"**, sau đó nhấn **Save**.

### Bước 5: Chạy SQL Migration tạo bảng & hàm Bảng Xếp Hạng
1. Trong Supabase Dashboard, mở **SQL Editor → New Query**.
2. Copy toàn bộ nội dung file `supabase/migrations/001_user_accounts_and_leaderboard.sql` dán vào và nhấn **Run**.
3. Sau khi chạy thành công, người chơi có thể:
   - Đăng ký / Đăng nhập bằng **Username + Mật khẩu** ngay ở Header trang chủ.
   - Tự động gộp & đồng bộ Cookies, phụ kiện, 9 Khung Avatar và 17 Thành tích lên Cloud.
   - Xem **Bảng Xếp Hạng toàn bộ User** theo 6 danh mục (Điểm Thành Tích, Cookies, Block Blast, Survival 2D, Duo Co-op ★, Số Trận Thắng).
