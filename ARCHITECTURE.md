# ShipNote — Technical & System Architecture

Tài liệu tổng hợp kiến trúc hệ thống, luồng dữ liệu, thiết kế cơ sở dữ liệu, tự động hóa Telegram và các quyết định kỹ thuật của dự án **ShipNote**.

> Tất cả biểu đồ sử dụng chuẩn **Mermaid** — hiển thị trực tiếp trên GitHub, VS Code Markdown Preview hoặc Antigravity.

---

## 1. Tổng quan Kiến trúc Hệ thống (System Architecture)

ShipNote được thiết kế theo mô hình **Serverless Jamstack**: Frontend là Static SPA triển khai miễn phí trên **GitHub Pages**, toàn bộ Auth, Database (kèm RLS), Webhook và Cron Job chạy trên **Supabase**, và thông báo đẩy gửi qua **Telegram Bot API**.

```mermaid
flowchart TB
  subgraph Client["Client (Mobile / Desktop Browser)"]
    SPA["ShipNote SPA (React 19 + Vite + TypeScript + Tailwind v4)"]
    LocalFB["localStorage Fallback (Demo mode khi thiếu .env)"]
  end

  subgraph Hosting["GitHub"]
    GHA["GitHub Actions (.github/workflows/deploy.yml)"]
    GHP["GitHub Pages Static Hosting"]
  end

  subgraph Supabase["Supabase Platform"]
    Auth["Supabase Auth (Email/Password JWT)"]
    DB["PostgreSQL + Row Level Security (profiles, orders)"]
    Cron["pg_cron + pg_net (08:00 & 18:00 VN)"]
    EF_Webhook["Edge Function: telegram-webhook (Deno)"]
    EF_Remind["Edge Function: send-delivery-reminders (Deno)"]
  end

  subgraph External["Telegram"]
    TGBot["Telegram Bot API (@annajolie_bot)"]
    TGApp["Ứng dụng Telegram của Chủ Shop"]
  end

  GHA -->|"npm run build + VITE_* Secrets"| GHP
  GHP -->|"Phục vụ Static Assets (base: './')"| SPA

  SPA <-->|"JWT Auth (Publishable/Anon Key)"| Auth
  SPA <-->|"CRUD trực tiếp qua RLS"| DB
  SPA -.->|"Khi chưa cấu hình .env"| LocalFB
  SPA -->|"Gửi tin nhắn test (mode: test)"| EF_Remind
  SPA -->|"Deep link: t.me/bot?start=user_id"| TGApp

  TGApp <-->|"Nhấn Start / Nhận tin nhắc lịch"| TGBot
  TGBot -->|"POST Webhook (/start user_id)"| EF_Webhook
  EF_Webhook -->|"Service Role Key: upsert telegram_chat_id"| DB
  EF_Webhook -->|"sendMessage xác nhận"| TGBot

  Cron -->|"HTTP POST (0 1 * * * & 0 11 * * *)"| EF_Remind
  EF_Remind -->|"Service Role Key: đọc orders & cập nhật reminded_*"| DB
  EF_Remind -->|"sendMessage (HTML pre table + blockquote)"| TGBot
```

---

## 2. Kiến trúc Frontend & Phân tầng Module

Frontend được tách lớp rõ ràng giữa **UI Components**, **Service Layer** và **Pure Utilities**. Toàn bộ hàm trong `services/` trả về `Promise` giúp chuyển đổi liền mạch giữa `localStorage` và Supabase mà không phá vỡ UI.

```mermaid
flowchart TD
  Main["src/main.tsx"] --> App["src/App.tsx (State điều phối, Auth Session, Tab & Filter)"]

  subgraph UI["UI Layer (src/components/)"]
    AuthView["AuthView.tsx (Đăng nhập / Đăng ký)"]
    Header["Header.tsx (Logo, + Thêm đơn, Telegram, User)"]
    StatsBar["StatsBar.tsx (Cần gói, Giao hôm nay, COD hôm nay)"]
    SearchTabs["SearchAndTabs.tsx (5 Tab lọc + Tìm kiếm không dấu)"]
    OrderCard["OrderCard.tsx (React.memo, 1 thanh thao tác gọn)"]
    Modals["Conditionally Mounted Modals (OrderFormModal, TelegramModal, ConfirmDialog, Toast)"]
  end

  subgraph Services["Service Layer (src/services/)"]
    AuthSvc["authService.ts (signIn, signUp, signOut, onAuthStateChange)"]
    OrderSvc["orderService.ts (list, create, update, delete, togglePacked, setDelivered)"]
    ProfileSvc["profileService.ts (getProfile, disconnectTelegram, sendTestReminder)"]
    MockData["mockData.ts (8 đơn hàng mẫu theo ngày hiện tại)"]
  end

  subgraph Infra["Core & Utils"]
    SupaClient["src/lib/supabase.ts (Singleton Client + isSupabaseConfigured)"]
    DateUtil["src/utils/date.ts (Local YYYY-MM-DD, visual status)"]
    FmtUtil["src/utils/format.ts (VNĐ, Regex SĐT VN, Copy Shipper)"]
    Types["src/types/order.ts (Order, UserProfile, TelegramState)"]
  end

  App --> AuthView
  App --> Header
  App --> StatsBar
  App --> SearchTabs
  App --> OrderCard
  App --> Modals

  App --> AuthSvc
  App --> OrderSvc
  App --> ProfileSvc
  AuthView --> AuthSvc
  OrderSvc --> MockData

  AuthSvc --> SupaClient
  OrderSvc --> SupaClient
  ProfileSvc --> SupaClient

  App --> DateUtil
  App --> FmtUtil
  OrderCard --> DateUtil
  OrderCard --> FmtUtil
  Modals --> DateUtil
  Modals --> FmtUtil
```

---

## 3. Thiết kế Cơ sở dữ liệu & Bảo mật RLS (`supabase/schema.sql`)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1-1 (Trigger handle_new_user)"
  AUTH_USERS ||--o{ ORDERS : "1-N (user_id FK cascade)"

  AUTH_USERS {
    uuid id PK
    text email
    jsonb raw_user_meta_data
  }

  PROFILES {
    uuid id PK "FK -> auth.users.id"
    text telegram_chat_id "Nullable, ghi bởi webhook"
    text telegram_username "Nullable (@username)"
    text shop_name "Nullable"
    timestamptz created_at
  }

  ORDERS {
    uuid id PK "gen_random_uuid()"
    uuid user_id FK "-> auth.users.id"
    text customer_name "NOT NULL"
    text phone "Default ''"
    text address "Default ''"
    text note "Default ''"
    date delivery_date "NOT NULL (YYYY-MM-DD)"
    text delivery_time_slot "Default ''"
    bigint cod_amount "CHECK >= 0"
    boolean is_paid "Đã chuyển khoản"
    boolean is_packed "Đã đóng gói"
    text status "pending | delivered"
    boolean reminded_before_1_day "Cờ nhắc trước 1 ngày"
    boolean reminded_same_day "Cờ nhắc trong ngày"
    timestamptz created_at
    timestamptz updated_at "Trigger tự cập nhật"
  }
```

### Chính sách bảo mật & Tối ưu DB
- **Row Level Security (RLS):**
  - `public.profiles`: Chỉ cho phép `SELECT / INSERT / UPDATE` khi `id = auth.uid()`.
  - `public.orders`: Chỉ cho phép `SELECT / INSERT / UPDATE / DELETE` khi `user_id = auth.uid()`.
- **Triggers:**
  - `on_auth_user_created` → tự động tạo bản ghi trong `public.profiles` ngay khi user đăng ký.
  - `trg_orders_updated_at` → tự động cập nhật `updated_at = now()` mỗi khi sửa đơn.
- **Indexes:**
  - `idx_orders_user_delivery (user_id, delivery_date)` → tăng tốc truy vấn Dashboard.
  - `idx_orders_pending_reminders (status, delivery_date) WHERE status = 'pending'` → partial index tối ưu cho Cron Job quét đơn chưa giao.

---

## 4. Các luồng nghiệp vụ chính (Sequence & State Diagrams)

### 4.1. Luồng kết nối Telegram 1 chạm & Gửi tin nhắn Test

```mermaid
sequenceDiagram
  actor User as Chủ Shop
  participant Web as ShipNote Web (React)
  participant TG as Telegram App & Bot API
  participant WH as Edge Fn: telegram-webhook
  participant REM as Edge Fn: send-delivery-reminders
  participant DB as Supabase PostgreSQL

  User->>Web: Bấm "Kết nối Telegram 1 chạm"
  Web-->>User: Mở t.me/annajolie_bot?start=USER_UUID
  User->>TG: Nhấn nút Start trong Telegram
  TG->>WH: POST /telegram-webhook ("/start USER_UUID")
  WH->>WH: Kiểm tra UUID hợp lệ & xác thực user tồn tại
  WH->>DB: Upsert profiles (telegram_chat_id, telegram_username)
  WH->>TG: sendMessage ("Kết nối ShipNote thành công!")
  TG-->>User: Hiển thị tin nhắn xác nhận

  User->>Web: Quay lại tab trình duyệt (window focus / Làm mới)
  Web->>DB: SELECT telegram_chat_id FROM profiles (qua RLS)
  DB-->>Web: Trả về chat_id -> Hiển thị "Đã kết nối"

  User->>Web: Bấm "Gửi tin nhắn test"
  Web->>REM: invoke("send-delivery-reminders", { mode: "test", user_id })
  REM->>DB: Đọc profile & các đơn pending (không đổi cờ reminded_*)
  REM->>TG: sendMessage (Bảng pre + chi tiết blockquote)
  TG-->>User: Nhận ngay bản tổng hợp đơn mẫu trên Telegram
```

### 4.2. Luồng nhắc lịch tự động hàng ngày (Cron Job 08:00 & 18:00 VN)

```mermaid
sequenceDiagram
  participant Cron as pg_cron (0 1 * * * & 0 11 * * *)
  participant Net as pg_net (Async HTTP)
  participant REM as Edge Fn: send-delivery-reminders
  participant DB as Supabase PostgreSQL
  participant TG as Telegram Bot API

  Cron->>Net: Kích hoạt net.http_post với Service Role Key
  Net->>REM: POST { mode: "cron" }
  REM->>REM: Tính today & tomorrow theo múi giờ Asia/Ho_Chi_Minh (UTC+7)
  REM->>DB: SELECT profiles WHERE telegram_chat_id IS NOT NULL
  REM->>DB: SELECT orders WHERE status = 'pending' AND delivery_date <= tomorrow

  loop Cho từng user có đơn cần nhắc
    REM->>REM: Phân nhóm: 1) Gấp/Quá hạn chưa gói, 2) Đã gói giao hôm nay, 3) Chưa gói giao ngày mai
    REM->>REM: Gộp thành 1 tin nhắn (Bảng pre 34 ký tự + blockquote expandable + Tổng COD)
    REM->>TG: POST /sendMessage (parse_mode: HTML)
    alt Gửi Telegram thành công (HTTP 200)
      REM->>DB: UPDATE orders SET reminded_before_1_day = true / reminded_same_day = true
    else Gửi thất bại
      REM->>REM: Giữ nguyên cờ reminded_* để lần sau nhắc lại
    end
  end

  REM-->>Net: Trả JSON { ok: true, date_vn, users_notified, orders_reminded }
```

### 4.3. Vòng đời & Phân cấp màu sắc Đơn hàng

```mermaid
stateDiagram-v2
  [*] --> ChuaGoi_SapToi : Tạo đơn (mặc định ngày mai)
  ChuaGoi_SapToi --> DonGap : Đến ngày giao mà chưa gói (Màu Đỏ)
  DonGap --> QuaHan : Qua ngày giao mà chưa giao (Màu Đỏ)
  ChuaGoi_SapToi --> DaGoi : Gạt công tắc Đã gói (Màu Xanh lá)
  DonGap --> DaGoi : Gạt công tắc Đã gói (Chuyển sang Cần giao hôm nay)
  QuaHan --> DaGoi : Gạt công tắc Đã gói
  DaGoi --> ChuaGoi_SapToi : Gạt lại Chưa gói
  DaGoi --> DaGiao : Bấm "Đã giao" (status = delivered)
  DonGap --> DaGiao : Bấm "Đã giao" (tự set is_packed = true)
  QuaHan --> DaGiao : Bấm "Đã giao"
  DaGiao --> DaGoi : Bấm "Hoàn tác" (status = pending)
```

> **Lưu ý về nhắc lịch khi sửa đơn:** Nếu chủ shop đổi `deliveryDate` trong `orderService.updateOrder()`, hệ thống tự động reset `reminded_before_1_day = false` và `reminded_same_day = false` để Cron Job nhắc lại đúng theo ngày hẹn mới.

---

## 5. Luồng CI/CD & Phân quyền Bảo mật

```mermaid
flowchart LR
  Dev["Developer (git push main)"] --> GH["GitHub Repo (main)"]
  GH --> Build["Job: build (Node 22 + npm run build)"]
  Secrets["GitHub Secrets (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_TELEGRAM_BOT_USERNAME)"] --> Build
  Build --> Artifact["Upload ./dist (upload-pages-artifact)"]
  Artifact --> Deploy["Job: deploy (deploy-pages)"]
  Deploy --> Live["https://q9gaming111.github.io/shipnote/"]
```

### Phân tách khóa bảo mật (Security Boundary)

| Biến / Key | Nơi lưu trữ | Phạm vi sử dụng | Bảo vệ |
| :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | `.env` / GitHub Secrets | Frontend (Build-time) | Công khai (URL dự án) |
| `VITE_SUPABASE_ANON_KEY` (`sb_publishable_...`) | `.env` / GitHub Secrets | Frontend (Browser) | An toàn nhờ **RLS** trên PostgreSQL |
| `VITE_TELEGRAM_BOT_USERNAME` | `.env` / GitHub Secrets | Frontend (Tạo deep link) | Công khai (`@annajolie_bot`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Secrets / `cron.sql` | **Chỉ Backend** (Edge Functions & Cron) | **Bí mật tuyệt đối**, không đưa vào repo/frontend |
| `TELEGRAM_BOT_TOKEN` | Supabase Edge Function Secrets | **Chỉ Backend** (Gọi Telegram Bot API) | **Bí mật tuyệt đối**, tự động trim/lọc tiền tố `bot` |

---

## 6. Các Quyết định Kỹ thuật Quan trọng (Engineering Decisions)

1. **Xử lý múi giờ Việt Nam (UTC+7) không lệch ngày:**
   - Frontend (`src/utils/date.ts`) tạo chuỗi `YYYY-MM-DD` từ `getFullYear() / getMonth() / getDate()` cục bộ, **không** dùng `toISOString().slice(0, 10)` (vốn bị lùi 1 ngày từ 00:00–07:00 sáng tại Việt Nam).
   - Edge Function (`send-delivery-reminders`) dùng `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })` để tính `today` và `tomorrow` chính xác tuyệt đối bất kể server chạy ở vùng nào.
2. **Tối ưu hiệu năng UI/UX không lag (60fps):**
   - Loại bỏ hoàn toàn `backdrop-blur` trên các overlay toàn màn hình (nguyên nhân chính gây tụt FPS khi mở popup) và dùng animation GPU `translate3d` (`0.14s`).
   - Mount có điều kiện (`{formOpen && <OrderFormModal key={...} />}`) để khởi tạo state 1 lần duy nhất, loại bỏ double-render từ `useEffect`.
   - Bọc `OrderCard` trong `React.memo` kết hợp `useCallback` tại `App.tsx` để mở modal hoặc hiển thị Toast không làm re-render lại danh sách đơn.
3. **GitHub Pages Routing an toàn:**
   - Cấu hình `base: './'` trong `vite.config.ts` và quản lý màn hình/tab bằng React State (không dùng `BrowserRouter`) nên reload trang trên subpath `/shipnote/` không bao giờ gặp lỗi `404`.
4. **Định dạng tin nhắn Telegram tối ưu cho cả Mobile & Desktop:**
   - Kết hợp bảng ASCII `<pre>` cố định độ rộng 34 ký tự (không vỡ cột trên điện thoại) cùng khối `<blockquote expandable>` chứa SĐT bấm gọi nhanh, địa chỉ và ghi chú; có kiểm tra giới hạn `4096` ký tự của Telegram.

---

## 7. Bản đồ Thư mục Dự án (Directory Map)

| Đường dẫn | Vai trò |
| :--- | :--- |
| `index.html`, `vite.config.ts` | Điểm vào SPA, font `Be Vietnam Pro`, cấu hình `base: './'` cho GitHub Pages |
| `src/App.tsx` | Điều phối Auth session, tải đơn hàng, lọc tab/search, tính stats, quản lý modal |
| `src/lib/supabase.ts` | Khởi tạo Supabase client an toàn + cờ `isSupabaseConfigured` |
| `src/services/authService.ts` | Đăng nhập, đăng ký, đăng xuất, lắng nghe session Supabase Auth |
| `src/services/orderService.ts` | Toàn bộ CRUD đơn hàng (Supabase thật + fallback `localStorage`) |
| `src/services/profileService.ts` | Đọc trạng thái `telegram_chat_id`, ngắt kết nối và gọi Edge Function test |
| `src/components/*` | `Header`, `StatsBar`, `SearchAndTabs`, `OrderCard`, `OrderFormModal`, `TelegramModal`, `AuthView`, `ConfirmDialog`, `Toast` |
| `src/utils/date.ts`, `format.ts` | Xử lý ngày giờ cục bộ, format VNĐ, Regex bắt SĐT VN 10 số, copy gửi shipper |
| `supabase/schema.sql` | Schema idempotent cho `profiles`, `orders`, triggers, indexes và RLS policies |
| `supabase/cron.sql` | Cấu hình `pg_cron` + `pg_net` chạy lúc 08:00 & 18:00 giờ Việt Nam |
| `supabase/functions/telegram-webhook/index.ts` | Webhook nhận `/start <user_id>` và lưu `telegram_chat_id` |
| `supabase/functions/send-delivery-reminders/index.ts` | Engine gửi nhắc lịch tự động (Cron) & gửi thử (Test) dạng bảng Telegram |
| `.github/workflows/deploy.yml` | CI/CD tự động build & deploy lên GitHub Pages khi push nhánh `main` |
