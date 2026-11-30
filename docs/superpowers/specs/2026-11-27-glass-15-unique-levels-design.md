# Thiết Kế Đại Tu 15 Màn Độc Bản & Hình Ảnh Trừu Tượng Map/Màn (PAWS Duo Co-op 3D)

## 1. Vấn Đề Cần Giải Quyết
Bộ 15 màn Bê Kính (`3 Map × 5 Màn`) trước đây bị cảm giác giống nhau cả lúc chọn ở sảnh lẫn khi vào chơi vì 2 nguyên nhân gốc:
1. **Trong gameplay 3D:** Cả 15 màn đều đi thẳng dọc trục `+Z` trong dải `x ∈ [-4.6, 4.6]`, 5 màn của mỗi Map dùng chung 1 bảng màu `GlassMapTheme`, và chưa khai thác cầu tách đôi hai bên vực, đường cua chữ S/L, phà chạy dọc `axis: 'z'`, cửa trượt ngang `moveAxis: 'x'`, hay thang nâng đôi lệch pha.
2. **Trên sảnh `GlassLobby`:** Thẻ `CHỌN MAP` (Tầng 2) và ô `CHỌN MÀN` (Tầng 3) chỉ toàn chữ thuần, người chơi không thể hình dung trước bối cảnh Map hay cấu trúc đường đi/chướng ngại của từng Màn trước khi vào trận.

## 2. Mục Tiêu Kiến Trúc (Phương án 1 + Phương án A)
Giữ nguyên 100% luật chơi cốt lõi, `physics.ts` determinism, protocol online và **giữ nguyên 100% key tiến độ `coopLevelRecords` (`cabin_bridge:1..candy_factory:5`)** để không mất sao/kỷ lục đã lưu của người chơi:
1. **15 Theme Bầu Không Khí Riêng (`GLASS_LEVEL_THEMES`):** Mỗi màn có `GlassMapTheme` riêng (Bình minh, Trưa sáng, Hoàng hôn, Đêm đèn lồng/đèn pha, Bão cực quang/Neon), tách `biome: 'cabin_bridge' | 'sky_scaffold' | 'candy_factory'` khỏi `id` để giữ chất liệu/kiến trúc từng Map mà màu sắc, ánh sáng, bầu trời và sương mù biến hóa rõ rệt qua từng màn.
2. **Camera Bám Cua Ngang & Tách Làn (`GlassCamera.tsx`):** Tăng hệ số bám `X` (`midX * 0.88`, lookAt `midX * 0.94`) và nới `spanZoom` tới `5.5` để đường cua rộng `x = -11..+11` và cầu tách đôi luôn nằm gọn, cân khung hình.
3. **Render Bám Hình Dạng Đường Đua (`GlassCourseMesh.tsx`):**
   - Cổng Checkpoint và Cổng Đích căn tự động theo tâm `X` và bề rộng cụm sàn bên dưới `triggerZ` / `finishZ`.
   - Chân trụ `Pendulum`, `Spinner` và dải cảnh báo `BarrierVisual` (`lowGap`, `highWall`, `moveAxis: 'y'`) tự neo vào `topY` mặt sàn bên dưới thay vì mặc định `y = 0`.
   - Hỗ trợ thanh chắn xoay 90° (`d > w`) trên các nhánh cầu rẽ ngang `+X`/`-X`.
   - Vật trang trí bên hông (thông tuyết, tháp cẩu, kẹo mút khổng lồ) né động ngoài biên `[trackMinX(z) - 6.0, trackMaxX(z) + 6.0]` để ôm theo đường cua S/L không cắt vào cầu.
4. **Hệ Thống Hình Ảnh Trừu Tượng Map & Màn (`CoopLobbyArt.tsx` + `GlassLobby.tsx`):**
   - **Tầng 2 (`CHỌN MAP`):** Mỗi Map Card (đủ cả 6 Map: `cabin_bridge`, `sky_scaffold`, `candy_factory`, `glacier_river`, `lantern_peaks`, `frost_mine`) có banner SVG trừu tượng sắc nét (`viewBox="0 0 280 96"`, cao ~`76–84px`) thể hiện bối cảnh + hình khối biểu trưng cơ chế chơi.
   - **Tầng 3 (`CHỌN MÀN 1–5`):** Mỗi ô Màn hiển thị **Sơ đồ Tuyến Đường Trừu Tượng (`CoopLevelBlueprintArt`)** (`viewBox="0 0 120 68"`, hướng tiến từ dưới lên trên `+Z` giống hệt góc nhìn camera trong game):
     - Với `glass_carry`: dựng **trực tiếp từ dữ liệu `CourseDef` & `GlassMapTheme` thật** của màn đó trong `levels.ts` (nền gradient theo màu trời `skyHex/fogHex` riêng của màn, từng sàn gỗ/băng/giòn/băng chuyền chevron/tầng cao đổ bóng, quỹ đạo phà `axis: 'x'|'y'|'z'`, búa lắc, trụ xoay, vùng gió, cổng chéo `Q+E`, 2 chấm `P1/P2` + thanh kính ở điểm xuất phát và vạch đích vàng).
     - Ô Màn đã mở và ô Màn đang khóa (`Qua Màn N-1`) vẫn hiển thị bản đồ tuyến đường thật (ô khóa phủ lớp mờ nhẹ + biểu tượng ổ khóa ở footer) giúp người chơi hình dung trước thử thách tiếp theo.
     - Với 3 kiểu còn lại: hiển thị glyph tuyến đường đặc trưng cho Màn 1 (`glacier_river`, `lantern_peaks`, `frost_mine`) và trạng thái mờ tối giản cho Màn 2–5 (`comingSoon`).

## 3. Thiết Kế 15 Màn Độc Bản (Signature Layouts)

### Map 1: Cầu Gỗ Cabin Tuyết (`cabin_bridge`)
1. **Màn 1 — Khởi Động Sương Sớm (`finishZ: 68`, 2 chặng):** Trời sương bình minh xanh dịu (`#152842`), đường rộng hơi lượn nhẹ sang phải ở chặng 2, làm quen nâng (`E`), hạ (`Q`), cổng hẹp và 1 búa lắc đơn.
2. **Màn 2 — Hẻm Vực Hai Cầu Băng (`finishZ: 92`, 3 chặng):** Trưa nắng băng tuyết sáng (`#1d4268`), đoạn **Twin-Rail Parallel Bridges** (`x ∈ [-3.2, -0.9]` và `x ∈ [0.9, 3.2]`, ở giữa hở `1.8m` vực!), chuyển sang sàn băng đôi kèm gió tạt và cột đèn.
3. **Màn 3 — Khúc Cua Rừng Thông (`finishZ: 112`, 3 chặng):** Hoàng hôn tím cam (`#361e3c`), **đường cua Chữ S rộng (`x: 0 → +7.0 → -7.0 → 0`)** với đoạn rẽ ngang có thanh chắn xoay 90° (`sideLowGap`/`sideHighWall`), phà ngang nối cua và cụm búa lắc.
4. **Màn 4 — Cầu Treo Đêm Lồng Đèn (`finishZ: 132`, 4 chặng):** Đêm tối sâu ấm ánh lồng đèn (`#08111f`), leo thang nâng lên `+1.8m` qua cầu hẹp trên cao, rồi **cưỡi Phà Dọc `axis: 'z'` (`z: 66→88`)** chui dưới thanh xà thấp, sau đó nhảy bậc hạ xuống tầng thấp về đích.
5. **Màn 5 — Đỉnh Bão Tuyết Cực Quang (`finishZ: 152`, 5 chặng):** Đêm Cực Quang ngọc lục bảo (`#071e24`), cầu tách đôi hẹp kèm trụ xoay giữa khe vực → cua vuông góc sang phải (`x = +7.5`) né rào di động → cầu nâng tầng `+1.8m` với 3 búa lắc so le → nước rút mặt băng gió bão.

### Map 2: Công Trường Cao Ốc (`sky_scaffold`)
1. **Màn 1 — Giàn Giáo Bình Minh (`finishZ: 72`, 2 chặng):** Bình minh xanh thép mát (`#182c42`), lên thang nâng tầng 2 (`y = +1.8m`) từ sớm và vượt 2 nhịp sàn ván giòn nối dầm cao.
2. **Màn 2 — Sân Cần Cẩu Hoàng Hôn (`finishZ: 98`, 3 chặng):** Hoàng hôn đỏ cam gắt (`#3b1822`), sân thép rộng (`x ∈ [-5.6, +5.6]`) với **cửa thép trượt ngang `moveAxis: 'x'`**, 2 cụm đảo nhảy so le và cặp cần cẩu xoay tầm kính (`centerY = 1.65`).
3. **Màn 3 — Tháp Thang Máy Lệch Tầng (`finishZ: 118`, 3 chặng):** Đêm Đèn Pha công trường (`#090f1c`), **cặp thang nâng tách đôi lệch pha (`0.75 rad`, `ΔY < 0.85m < 1.8m`)** leo qua 3 tầng (`y: 0 → +1.8m → +3.4m`) xen cầu tách đôi ván giòn và cần cẩu cao tầng.
4. **Màn 4 — Dầm Chữ L & Gió Cao Tầng (`finishZ: 136`, 4 chặng):** Trưa mù mây xám bạc (`#24303e`), **khúc cua vuông góc 90° (`x: 0 → +9.2 → 0`)** trên dầm thép mảnh (`2.4m`) chịu gió mạnh và rào xoay ngang 90°, nhảy chuỗi đảo ván siêu giòn để quay về trục Z.
5. **Màn 5 — Bão Sét Nóc Chọc Trời (`finishZ: 156`, 5 chặng):** Bão tím điện từ (`#1b1033`), thang nâng đôi lên `+2.2m` → mê cung cửa trượt ngang `moveAxis: 'x'` trên đảo ván giòn → leo `+4.0m` vào cặp ray thép tách đôi đỉnh tháp + phà dọc `axis: 'z'` qua 2 cần cẩu ngược chiều → dầm hẹp bãi đáp trực thăng.

### Map 3: Xưởng Kẹo Băng Chuyền (`candy_factory`)
1. **Màn 1 — Dây Chuyền Kẹo Dẻo (`finishZ: 72`, 2 chặng):** Xưởng kem dâu hồng pastel (`#361938`), 2 băng chuyền lùa chữ Z (`+Z` nối sang `+X`) và piston dập kẹo chậm.
2. **Màn 2 — Đường Trượt Bạc Hà (`finishZ: 98`, 3 chặng):** Phòng lạnh bạc hà xanh mint (`#0e303a`), **2 làn băng chuyền tách đôi chạy ngược chiều nhau (`P1: +2.0 m/s`, `P2: -1.9 m/s`)** qua khe vực, sau đó hội tụ vào **Cặp Cổng Chéo `Q+E`**.
3. **Màn 3 — Lò Dập Socola Đêm (`finishZ: 118`, 3 chặng):** Xưởng Socola ca cao tối (`#24130d`), **đường đua zic-zắc 3 nhịp (`x: -5.5 ↔ +5.5`)**, băng chuyền đẩy ngang dưới chuỗi piston dập nhịp lệch pha và kẹo mút xoay.
4. **Màn 4 — Mê Cung Đóng Gói Neon (`finishZ: 138`, 4 chặng):** Phân xưởng nho Neon (`#180c36`), băng chuyền tốc độ cao (`3.4 m/s`) phóng sang phà dọc `axis: 'z'` + **cửa trượt ngang `moveAxis: 'x'`** + 2 cổng chéo ngược dấu liên tiếp (`Q+E` rồi `E+Q`).
5. **Màn 5 — Đại Tiệc Kẹo Cầu Vồng (`finishZ: 158`, 5 chặng):** Lễ hội cầu vồng rực rỡ (`#231144`), hội tụ đầy đủ: 2 làn băng chuyền ngược chiều → cua S băng chuyền ngang `3.5 m/s` qua cửa trượt → lên thang nâng `+2.0m` dãy 3 piston kẹo + cổng chéo kép → cầu tách đôi nước rút qua 2 búa kẹo về đích.

## 4. Đồng Bộ Metadata & Tiêu Chí Kiểm Chứng
- Cập nhật tiêu đề, `finishZ`, `stageCount` và mốc `starThresholds` cho 15 màn trong [registry.ts](file:///d:/Codes/LandingPageFunny/paws-game/src/coop/maps/registry.ts).
- Tách hàm pure projection/layout trong `src/glass/ui/levelBlueprintModel.ts` (hoặc pure helper không phụ thuộc React DOM) để unit test kiểm chứng projection tất cả 15 `CourseDef` không tạo NaN/tọa độ ngoài khung `viewBox`, còn [levels.test.ts](file:///d:/Codes/LandingPageFunny/paws-game/src/glass/sim/__tests__/levels.test.ts) kiểm chứng đủ 15 bảng màu, địa hình đặc trưng, vị trí checkpoint hợp lệ và ổn định mô phỏng.
