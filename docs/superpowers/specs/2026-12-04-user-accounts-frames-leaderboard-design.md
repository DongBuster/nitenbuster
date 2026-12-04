# PAWS Arcade 3D — Design Spec: User Accounts, Cross-Game Frames, Achievements & Global Leaderboard

**Date:** 2026-12-04  
**Status:** Draft for user review  
**Workspace:** `d:\Codes\LandingPageFunny\paws-game`  
**Approved Choices:** `1A` (Username + Password via Supabase Auth + RLS), `2A` (Multi-category Global Leaderboard), `3A` (Expanded Cross-Game Avatar Frames + Unified Achievements)

---

## 1. Objectives & User Experience Goals

1. **Tài khoản người chơi đồng bộ Cloud (`1A`):**
   - Người chơi đăng ký / đăng nhập nhanh bằng **Username + Mật khẩu** (không cần xác nhận email), được bảo vệ bởi **Supabase Auth + Row Level Security (RLS)**.
   - Hỗ trợ chơi ngay ở chế độ **Khách (Guest / localStorage)**; khi đăng ký tài khoản mới, toàn bộ dữ liệu khách hiện có (Cookies, khung, phụ kiện, kỷ lục các game) tự động hợp nhất lên tài khoản cloud.
   - Hỗ trợ đổi tên hiển thị, đổi mật khẩu, xem trạng thái đồng bộ Cloud, và đăng xuất an toàn (không làm rò dữ liệu tài khoản trước sang phiên khách).
2. **Hệ thống Khung Avatar & Thành tích toàn hệ thống (`3A`):**
   - Giữ nguyên 4 khung Block Blast (`frame_stage_5/10/15/20`) và mở rộng thêm **5 khung thành tích đa game** (tổng **9 khung**).
   - Bổ sung **17 thành tích (Achievements)** trải dài các chế độ (PAWS Cards, Brawl, Block Blast, Survival 2D, Duo Co-op 3D, Bộ sưu tập & Ví Cookies), tự động đánh giá tiến độ và cộng **Điểm Thành Tích**.
   - Cập nhật `AvatarFramePickerModal` và `BlockBlastScreen` để hiển thị nhãn mở khóa linh hoạt (`unlockLabel`) cho cả 9 khung thay vì gắn cứng mốc Stage.
   - Hiển thị Khung Avatar đồng bộ tại Header trang chủ, Sảnh các game, Bảng Xếp Hạng và các phòng chơi Online.
3. **Bảng Xếp Hạng toàn bộ User (`2A`):**
   - Bảng xếp hạng trực tuyến đa danh mục với **6 tab**: **Điểm Thành Tích**, **Cookies**, **Block Blast**, **Survival 2D**, **Duo Co-op (★)** và **Số Trận Thắng**.
   - Hiển thị Top 3 Podium, bảng Top 50, dòng **Thứ hạng của bản thân** ghim cố định ở cuối bảng, và cho phép nhấn vào bất kỳ người chơi nào để xem thẻ hồ sơ chi tiết (nhân vật, khung, thành tích, thống kê các game).

---

## 2. Global Constraints & Safety

- **Tech Stack:** React 19, TypeScript 5.8, Vite 6.2, Tailwind CSS v4, `@supabase/supabase-js` `^2.119.2`, `lucide-react`. Không cài thêm package npm mới.
- **No Auto-Migration:** Chỉ tạo file SQL migration (`supabase/migrations/001_user_accounts_and_leaderboard.sql`) và cập nhật hướng dẫn `SUPABASE_SETUP.md`; tuyệt đối không tự ý chạy lệnh mutate database.
- **Backward Compatibility:**
  - Các module pure TypeScript (`src/store/*.ts`, `src/blockblast/engine/*.ts`) phải giữ đuôi `.ts` ở import tương đối để `node --test` chạy trực tiếp.
  - Tất cả unit tests hiện có trong `src/store/__tests__/profileStore.test.ts` và `src/blockblast/engine/__tests__/game.test.ts` tiếp tục pass 100%.
- **Security & Anti-Tamper:**
  - `user_profiles` bật RLS chỉ cho phép chính chủ (`auth.uid() = id`) đọc/ghi trực tiếp; dữ liệu BXH công khai chỉ truy vấn qua `SECURITY DEFINER` RPC / public view đã lọc bỏ thông tin nhạy cảm (`settings`, `settled_match_ids`).
  - Mọi dữ liệu nhận từ Cloud hoặc Client đều đi qua `sanitizeProfileData` với giới hạn trần (`MAX_COOKIES`, `MAX_BLOCK_BLAST_SCORE`, v.v.) và kiểm tra tính hợp lệ của thành tích/khung.

---

## 3. Database & Supabase Architecture

### 3.1 Client Configuration (`src/online/supabaseClient.ts`)
- Cập nhật `createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true }, realtime: ... })` để giữ phiên đăng nhập Supabase Auth qua các lần tải lại trang mà không ảnh hưởng Realtime Presence/Broadcast.
- Username hợp lệ: `^[a-z0-9_]{3,20}$` (tự động lowercase + trim). Khi gọi Supabase Auth, map nội bộ sang email tổng hợp `${username}@paws.local` (ẩn hoàn toàn khỏi giao diện người dùng).
- Trong `SUPABASE_SETUP.md`, bổ sung bước chạy SQL migration và lưu ý tắt **Confirm email** tại `Authentication → Providers → Email` để đăng ký bằng Username vào chơi được ngay.

### 3.2 Schema (`supabase/migrations/001_user_accounts_and_leaderboard.sql`)

```sql
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL CHECK (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 2 AND 24),
  selected_animal text NOT NULL DEFAULT 'dog',
  equipped_avatar_frame text NULL,
  unlocked_avatar_frames text[] NOT NULL DEFAULT '{}',
  equipped_accessory jsonb NOT NULL DEFAULT '{}'::jsonb,
  unlocked_accessories text[] NOT NULL DEFAULT ARRAY['mu_jersey'],
  cookies integer NOT NULL DEFAULT 100 CHECK (cookies >= 0 AND cookies <= 1000000),
  games_played integer NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  games_won integer NOT NULL DEFAULT 0 CHECK (games_won >= 0),
  block_blast_best_score integer NOT NULL DEFAULT 0 CHECK (block_blast_best_score >= 0),
  block_blast_best_stage integer NOT NULL DEFAULT 1 CHECK (block_blast_best_stage >= 1),
  survival_best_score integer NOT NULL DEFAULT 0 CHECK (survival_best_score >= 0),
  survival_best_time_sec integer NOT NULL DEFAULT 0 CHECK (survival_best_time_sec >= 0),
  survival_wins integer NOT NULL DEFAULT 0 CHECK (survival_wins >= 0),
  coop_total_stars integer NOT NULL DEFAULT 0 CHECK (coop_total_stars >= 0),
  coop_records jsonb NOT NULL DEFAULT '{}'::jsonb,
  coop_level_records jsonb NOT NULL DEFAULT '{}'::jsonb,
  glass_best_stars integer NOT NULL DEFAULT 0 CHECK (glass_best_stars >= 0 AND glass_best_stars <= 3),
  glass_best_time_sec double precision NULL,
  achievements jsonb NOT NULL DEFAULT '{}'::jsonb,
  achievement_points integer NOT NULL DEFAULT 0 CHECK (achievement_points >= 0),
  settled_match_ids text[] NOT NULL DEFAULT '{}',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

- **Indexes cho 6 danh mục BXH:**
  - `(achievement_points DESC, games_won DESC, updated_at ASC)`
  - `(cookies DESC, updated_at ASC)`
  - `(block_blast_best_score DESC, block_blast_best_stage DESC, updated_at ASC)`
  - `(survival_best_score DESC, survival_wins DESC, updated_at ASC)`
  - `(coop_total_stars DESC, glass_best_time_sec ASC NULLS LAST, updated_at ASC)`
  - `(games_won DESC, games_played DESC, updated_at ASC)`
- **RLS Policies trên `public.user_profiles`:**
  - `SELECT`, `INSERT`, `UPDATE` chỉ cho phép khi `auth.uid() = id`.
- **RPC Functions (`SECURITY DEFINER`):**
  1. `is_username_available(p_username text) RETURNS boolean`: Kiểm tra username đã tồn tại chưa trước khi đăng ký.
  2. `get_global_leaderboard(p_category text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0)`: Trả về danh sách xếp hạng công khai kèm `rank` (`ROW_NUMBER()`), không lộ `settings` hay `settled_match_ids`. Cho phép `anon` và `authenticated` gọi để cả khách vãng lai cũng xem được BXH.
  3. `get_user_leaderboard_rank(p_user_id uuid, p_category text)`: Trả về dòng thứ hạng chính xác của 1 user bất kỳ trong danh mục tương ứng (để ghim dòng "Vị trí của bạn" kể cả khi ngoài Top 50).

---

## 4. Data Contracts & Store Architecture

### 4.1 Avatar Frames (`src/blockblast/engine/avatarFrames.ts` & `src/components/AnimalAvatar.tsx`)
Mở rộng `AvatarFrameId` từ 4 lên **9 khung** (giữ nguyên toàn bộ 4 ID cũ):

| Frame ID | Tên khung | Nguồn mở khóa | Độ hiếm |
|---|---|---|---|
| `frame_stage_5` | Khung Tinh Tú | Block Blast Stage 5 | Hiếm |
| `frame_stage_10` | Khung Thái Cực Prism | Block Blast Stage 10 | Sử Thi |
| `frame_stage_15` | Khung Phượng Hoàng Lửa | Block Blast Stage 15 | Huyền Thoại |
| `frame_stage_20` | Khung Chí Tôn Ngân Hà | Block Blast Stage 20 | Thần Thoại |
| `frame_survivor_veteran` | Khung Rồng Tuyết Sinh Tồn | Thắng 1 chiến dịch Survival hoặc ≥ 15.000đ Survival | Hiếm |
| `frame_coop_harmony` | Khung Pha Lê Đồng Tâm | Đạt tổng ≥ 15★ trong Duo Co-op 3D | Hiếm |
| `frame_champion_10` | Khung Cúp Vô Địch | Đạt ≥ 10 trận thắng tổng hợp | Sử Thi |
| `frame_cookie_tycoon` | Khung Hoàng Gia Bánh Quy | Sở hữu ≥ 1.000 Cookies hoặc ≥ 6 phụ kiện | Huyền Thoại |
| `frame_paws_legend` | Khung Huyền Thoại PAWS | Đạt ≥ 500 Điểm Thành Tích | Thần Thoại |

- Cập nhật `renderAvatarFrameOverlay` trong `AnimalAvatar.tsx` để vẽ SVG sắc nét cho cả 5 khung mới.

### 4.2 Achievements System (`src/store/achievements.ts`)
Định nghĩa **17 thành tích** chuẩn hóa, gồm hàm tính tiến độ `getProgress(profile) -> { current, target }` và `evaluateAchievements(profile)`:
- **Tổng hợp:** `first_match` (1 ván, 20đ), `veteran_25` (25 ván, 50đ), `win_3` (3 thắng, 30đ), `win_10` (10 thắng, 75đ → mở `frame_champion_10`), `paws_legend` (500đ thành tích, 120đ → mở `frame_paws_legend`).
- **Block Blast:** `bb_score_5k` (5.000đ, 30đ), `bb_score_20k` (20.000đ, 60đ), `bb_stage_5` (Stage 5, 50đ), `bb_stage_10` (Stage 10, 80đ), `bb_stage_20` (Stage 20, 120đ).
- **Survival 2D:** `surv_win_1` (Thắng 1 chiến dịch hoặc ≥ 15.000đ, 60đ → mở `frame_survivor_veteran`), `surv_score_30k` (≥ 30.000đ, 90đ).
- **Duo Co-op 3D:** `coop_stars_5` (≥ 5★, 30đ), `coop_stars_15` (≥ 15★, 60đ → mở `frame_coop_harmony`), `coop_stars_40` (≥ 40★, 100đ).
- **Bộ sưu tập:** `fashion_6` (Mở ≥ 6 phụ kiện, 50đ), `cookie_1000` (≥ 1.000 Cookies hoặc ≥ 6 phụ kiện, 75đ → mở `frame_cookie_tycoon`). *(Lưu ý: `paws_legend` tự kiểm tra sau khi cộng tổng điểm các thành tích khác).*

### 4.3 `PlayerProfile` Extension (`src/store/profileSchema.ts`)
- Bổ sung trường:
  - `achievements: Record<string, string>` (map `achievementId -> ISO timestamp`)
  - `achievementPoints: number`
- Cập nhật `sanitizeProfileData(raw)`:
  - Tự động gọi `evaluateAchievements` để bảo toàn tính nhất quán (những người chơi cũ có sẵn kỷ lục sẽ tự động được mở khóa thành tích, điểm thành tích và khung tương ứng mà không bị mất dữ liệu).
  - Bổ sung `mergeGuestProfileIntoCloud(guest, cloud)` dùng một lần khi người dùng đăng ký tài khoản mới từ trạng thái khách (lấy `max` các kỷ lục, gộp danh sách khung/phụ kiện/thành tích, giữ `cookies = Math.max(guest.cookies, cloud.cookies)` để tránh ghi đè dữ liệu).

### 4.4 Account & Cloud Sync Store (`src/store/accountStore.ts` + `src/store/profileStore.ts`)
- `accountStore.ts` quản lý phiên Supabase Auth (`status`: `'unconfigured' | 'guest' | 'loading' | 'authenticated'`, `user`, `syncStatus`: `'idle' | 'syncing' | 'synced' | 'error'`, `syncError`).
- Khi khởi tạo app: kiểm tra `supabase.auth.getSession()`. Nếu có session hợp lệ → tải `user_profiles` từ Supabase → nạp vào `profileStore` qua `hydrateFromCloudProfile(...)` và cache vào key riêng hoặc `paws_3d_profile_v1` kèm `accountId`.
- Khi `profileStore` thay đổi (`persistAndNotify`): nếu đang đăng nhập → kích hoạt debounced sync (`800ms`) đẩy snapshot lên `public.user_profiles` (kèm flush khi đóng/chuyển tab bằng `visibilitychange`).
- Khi **Đăng xuất**: quay về trạng thái Khách sạch (`DEFAULT_PROFILE` hoặc khôi phục bản lưu khách riêng trước khi đăng nhập) để tránh lẫn dữ liệu giữa các tài khoản trên cùng máy.
- Tự động đồng bộ `displayName` vào `paws_online_display_name_v1` / `paws_online_player_name_v1` để các sảnh Online tự điền tên tài khoản và dùng luôn `equippedAvatarFrame`.

---

## 5. UI Components & Integration

| File | Vai trò |
|---|---|
| `src/account/AccountPillButton.tsx` | Thanh hiển thị thông tin tài khoản ở Header (Avatar + Khung + Tên + Điểm thành tích + nút mở Tài khoản & BXH). |
| `src/account/AccountModal.tsx` | Modal 3 tab: **Tài khoản** (Đăng nhập / Đăng ký / Đổi tên / Đổi mật khẩu / Đăng xuất), **Khung Avatar** (9 khung), **Thành tích & Thống kê** (17 thành tích + tiến độ). |
| `src/account/LeaderboardModal.tsx` | Modal BXH toàn server với 6 tab danh mục, Top 3 Podium, bảng Top 50, ghim hạng cá nhân, và xem hồ sơ người khác. |
| `src/account/PlayerInspectModal.tsx` | Thẻ xem nhanh hồ sơ người chơi khi bấm vào 1 dòng trên BXH. |
| `src/account/AchievementUnlockToast.tsx` | Toast thông báo góc màn hình khi mở khóa thành tích hoặc khung mới. |
| `src/screens/ModeSelectScreen.tsx` & `src/screens/MainMenuScreen.tsx` | Tích hợp `AccountPillButton` và các nút mở BXH / Hồ sơ nhanh. |
| Online Lobbies (`OnlineLobbyScreen`, `GlassLobby`, `SurvivalLobby`, `RoyaleLobby`, `BrawlOnlineLobby`, `BlockBlastRoomLobby`, `EventLobbyScreen`) | Đồng bộ tên mặc định từ tài khoản + hiển thị `equippedAvatarFrame` trên thẻ người chơi. |

---

## 6. Verification Plan

1. **Unit Tests (`node --test`):**
   - `src/store/__tests__/profileStore.test.ts`: Test 17 thành tích, 9 khung mới, `sanitizeProfileData` tự tính điểm & mở khung, và `mergeGuestProfileIntoCloud`.
   - `src/account/__tests__/leaderboardAndAccount.test.ts`: Test validate username/displayName/password, mapping dữ liệu `user_profiles` <-> `PlayerProfile`, và sort/rank fallback.
2. **Type-check & Build:**
   - Chạy `npm run build` (`tsc --noEmit && vite build`) đảm bảo không có lỗi TypeScript hoặc bundler.
3. **Browser Verification:**
   - Kiểm tra modal Đăng nhập/Đăng ký, chọn Khung Avatar, tab Thành tích và tab BXH 6 danh mục trên trình duyệt (bao gồm chế độ Khách và trạng thái đã cấu hình/chưa cấu hình Supabase).
