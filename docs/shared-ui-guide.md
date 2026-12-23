# Hướng dẫn sử dụng Hệ thống Giao diện dùng chung – MelodEdu (TASK-28)

> **Phụ trách:** Đồng Duy Quang Huy (SV3) · **Nhánh:** `feature/task-28-shared-ui`
>
> Tài liệu này giúp cả 3 thành viên (SV1 Khánh, SV2 Đức Huy, SV3 Quang Huy) tái sử dụng thống nhất Design System, class BEM, bố cục 4 vai trò và các hàm tương tác `window.MelodEduUI` khi lập trình 24 màn hình riêng.

---

## 1. Các tệp dùng chung

| Tệp | Vai trò | Lưu ý |
| :--- | :--- | :--- |
| `css/style.css` | Design Tokens (`:root`), reset, trợ năng, component BEM, khung bố cục 4 vai trò + Auth + Error | Không sửa tùy tiện khi chưa báo nhóm |
| `css/responsive.css` | Breakpoints `<=1199px`, `<=1023px`, `<=767px`, `<=479px`, sidebar drawer, bottom-nav, `.table--responsive` | Luôn nạp **sau** `style.css` |
| `js/main.js` | Tương tác UI chung qua `window.MelodEduUI` (menu, sidebar, modal, confirm, dropdown, tabs, toast, reduced motion) | Classic script, không dùng ES module |
| `pages/shared-ui-demo.html` | Trang minh họa & kiểm thử trực quan toàn bộ component | **Không** thuộc 24 màn hình nộp chính thức |

> **Tuyệt đối giữ nguyên** phạm vi: không nhúng logic Mock API (`js/api.js`), Web Audio (`js/audio.js`) hoặc dữ liệu nghiệp vụ vào `js/main.js`.

---

## 2. Cách nhúng vào trang HTML & quy ước đường dẫn tương đối

### 2.1. Từ `index.html` (thư mục gốc)
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="./css/style.css">
<link rel="stylesheet" href="./css/responsive.css">
...
<script defer src="./js/main.js"></script>
```
- Liên kết tới trang con: `./pages/student-dashboard.html`.

### 2.2. Từ mọi tệp trong `pages/`
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../css/style.css">
<link rel="stylesheet" href="../css/responsive.css">
...
<script defer src="../js/main.js"></script>
```
- Liên kết về trang chủ: `../index.html`.
- Liên kết sang trang khác trong `pages/`: `./admin-user-management.html`.
- Hàm hỗ trợ trong JS: `MelodEduUI.getBasePath()` và `MelodEduUI.resolvePath("pages/student-dashboard.html")`.

---

## 3. Quy ước đặt tên class (BEM)

Hệ thống dùng quy ước **`Block__Element--Modifier`** và tiền tố trạng thái **`is-*`**:
- **Block:** `.btn`, `.card`, `.field`, `.table`, `.modal`, `.sidebar`, `.topbar`
- **Element:** `.card__header`, `.modal__footer`, `.table__actions`, `.sidebar__link`
- **Modifier:** `.btn--primary`, `.badge--warning`, `.app-shell--teacher`, `.stat-card--green`
- **Trạng thái động:** `.is-active`, `.is-open`, `.is-loading`, `.is-invalid`, `.is-valid`, `.is-selected`

---

## 4. Design Tokens chính (`:root` trong `css/style.css`)

- **Màu sắc:**
  - Thương hiệu: `--color-primary` (`#6D48D9`), `--color-primary-hover` (`#5133B3`), `--color-primary-soft` (`#EEE9FB`)
  - Bề mặt tối (Hero / Footer / Auth panel): `--color-dark` (`#21183D`), `--color-dark-surface` (`#32264B`)
  - Nền & chữ: `--color-bg` (`#F5F7FB`), `--color-surface` (`#FFFFFF`), `--color-border` (`#E5E8F0`), `--color-text` (`#162238`), `--color-text-muted` (`#626A7B`)
  - Trạng thái: `--color-success` (`#0D9488`), `--color-warning` (`#F59E0B`), `--color-danger` (`#C62F49`) cùng các biến `-soft`, `-text`, `-border`.
- **Khoảng cách (lưới 4px):** `--space-1` (`4px`) → `--space-16` (`64px`).
- **Bo góc:** `--radius-xs` (`6px`), `--radius-sm` (`8px`), `--radius-md` (`12px`), `--radius-lg` (`16px`), `--radius-xl` (`20px`), `--radius-full`.
- **Font chữ:** `Be Vietnam Pro` + fallback `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.

> **Hạn chế** viết mã hex rời rạc hoặc `style="..."` nội tuyến — hãy ưu tiên `var(--...)` để đồng bộ toàn bộ 24 màn hình.

---

## 5. Khung HTML mẫu cho 4 vai trò

### 5.1. Khách truy cập (`index.html`, `pages/visitor-*.html`)
```html
<a class="skip-link" href="#main">Bỏ qua đến nội dung chính</a>
<div class="site-shell">
  <header class="site-header">
    <div class="container site-header__inner">
      <a class="brand" href="./index.html">
        <span class="brand__mark brand__mark--sm" aria-hidden="true">♪</span>
        <span>MelodEdu</span>
      </a>
      <nav class="site-nav" aria-label="Điều hướng chính">
        <a class="site-nav__link" href="./index.html">Trang chủ</a>
        <a class="site-nav__link" href="./pages/visitor-music-overview.html">Khóa học</a>
        <a class="site-nav__link" href="./pages/visitor-song-preview.html">Thư viện</a>
        <a class="site-nav__link" href="./pages/visitor-music-feedback.html">Góp ý</a>
      </nav>
      <div class="site-header__actions">
        <a class="btn btn--ghost site-header__register" href="./pages/register.html">Đăng ký</a>
        <a class="btn btn--primary" href="./pages/login.html">Đăng nhập</a>
        <button class="site-header__toggle" type="button" aria-label="Mở menu" aria-expanded="false" aria-controls="mobile-menu" data-mobile-menu-toggle="mobile-menu">☰</button>
      </div>
    </div>
    <div id="mobile-menu" class="site-mobile-menu" hidden>...</div>
  </header>
  <main id="main" class="site-main">
    <div class="container site-main__stack">...</div>
  </main>
  <footer class="site-footer">...</footer>
</div>
```

### 5.2. Học sinh / Giáo viên / Quản trị viên
Thay đổi class vai trò trên `.app-shell`, nhãn `.sidebar__label` và danh sách link:
- **Học sinh (SV1):** `.app-shell.app-shell--student` · *Không gian học* · Tổng quan, Bài học, Luyện tập, Tiến độ, Thư viện, Hồ sơ.
- **Giáo viên (SV2):** `.app-shell.app-shell--teacher` · *Không gian giảng dạy* · Tổng quan, Bài giảng, Bài hát, Chấm bài, Báo cáo, Hồ sơ.
- **Quản trị viên (SV3):** `.app-shell.app-shell--admin` · *Quản trị hệ thống* · Tổng quan, Người dùng, Danh mục, Thông báo, Cài đặt.

Thêm `class="has-bottom-nav"` vào `<body>` để trên mobile (`< 768px`) `.toast-container` tự động nâng lên trên thanh `.bottom-nav`.

### 5.3. Xác thực & Trang lỗi
- **Auth (`login`, `register`, `forgot-password`):** `.auth-layout` > `.auth-layout__aside` + `.auth-layout__panel`.
- **Error (`403`, `404`):** `.site-shell` > `.site-header` tối giản + `.error-layout` + `.site-footer`.

---

## 6. Bảng Component & trạng thái chuẩn

| Component | Class chính | Ghi chú áp dụng |
| :--- | :--- | :--- |
| Button | `.btn`, `--primary`, `--soft`, `--outline`, `--white`, `--danger`, `--danger-soft`, `--ghost`, `--xs/sm/lg`, `.is-loading` | Gọi `MelodEduUI.setButtonLoading(el, true/false)` khi gọi API |
| Input / Form | `.form-grid`, `.field`, `.input`, `.select`, `.textarea`, `.search-box`, `.check-control`, `.switch` | Trạng thái lỗi: thêm `.is-invalid` + `aria-invalid="true"` + `.field__error` |
| Card | `.card`, `--tint-purple/green/amber`, `--dark`, `.stat-grid`/`.stat-card`, `.media-grid`/`.media-card`, `.list-card`/`.list-row` | Dùng `.content-grid--asymmetric` hoặc `--crud` để chia cột |
| Bảng | `.toolbar`, `.table-wrap`, `.table.table--responsive`, `.pagination` | Gắn `data-label="Tên cột"` trên `<td>` để tự chuyển thẻ dọc ở mobile |
| Badge / Alert | `.badge--purple/success/warning/danger/neutral`, `.alert--info/success/warning/danger` | Trạng thái thông báo rõ ràng |
| Loading / Empty | `.skeleton--title/line/short/block`, `.empty-state` (`--centered`) | Hiển thị khi chờ API hoặc không có kết quả lọc |
| Modal / Dropdown / Tabs | `.modal`, `.dropdown`, `.tabs` | Tự động hoạt động qua `js/main.js` |

---

## 7. API JavaScript dùng chung (`window.MelodEduUI`)

| Phương thức | Mô tả & ví dụ |
| :--- | :--- |
| `openModal(id, trigger)` | Mở modal theo ID và bật focus trap. Hoặc gắn `data-modal-open="id"` lên nút HTML. |
| `closeModal(id)` | Đóng modal và trả focus về nút vừa mở. Hoặc gắn `data-modal-close`. |
| `confirm(options)` | Mở hộp thoại xác nhận (`role="alertdialog"`), trả về `Promise<boolean>`. Ví dụ: `const ok = await MelodEduUI.confirm({ title: "Lưu trữ?", message: "...", danger: true });` |
| `toast(options)` | Hiển thị toast (`info`, `success`, `warning`, `danger`), an toàn XSS (`textContent`), `aria-live="polite"`. |
| `selectTab(tabEl)` | Chuyển tab bằng JS; mặc định đã hỗ trợ click + phím `←`/`→`/`Home`/`End`. |
| `setButtonLoading(btn, bool)` | Bật/tắt spinner, `disabled` và `aria-busy="true"`. |
| `setReducedMotion(bool)` | Bật/tắt `[data-reduced-motion="true"]` và lưu vào `localStorage`. |
| `getBasePath()` / `resolvePath(p)` | Chuẩn hóa đường dẫn tương đối giữa `index.html` và `pages/`. |
| `setActiveNav(key?)` | Đánh dấu `.is-active` + `aria-current="page"` theo tên tệp hoặc `data-nav-key`. |

---

## 8. Quy định Responsive & Trợ năng (Checklist khi code trang mới)

- [ ] Luôn đặt `<a class="skip-link" href="#main">...</a>` đầu `<body>` và `<main id="main">`.
- [ ] Kiểm tra không tràn ngang tại `1440px`, `1024px`, `768px`, `390px`, `360px`.
- [ ] Mọi nút chỉ có icon đều phải có `aria-label`.
- [ ] Không dùng `display: none` để ẩn checkbox `.switch__input` (để giữ focus bàn phím).
- [ ] Đảm bảo bảng dữ liệu có `.table--responsive` và `data-label` trên các `<td>`.
- [ ] Dùng `MelodEduUI.confirm(...)` thay cho `window.confirm()` mặc định của trình duyệt.

---

## 9. Ghi nhận sử dụng AI & lịch sử thay đổi (phục vụ báo cáo môn học)

- **Công cụ hỗ trợ:** AI coding assistant hỗ trợ phân tích tài liệu/mockup, sinh mã khung CSS/JS/HTML và rà soát cấu trúc.
- **Phạm vi thực hiện ở `TASK-28` (`feature/task-28-shared-ui`):**
  - Chỉnh sửa: `css/style.css`, `css/responsive.css`, `js/main.js`.
  - Tạo mới: `pages/shared-ui-demo.html`, `docs/shared-ui-guide.md`.
  - Không chỉnh sửa: `db.json`, `js/api.js`, `js/audio.js`, `index.html`, ảnh mockup; không tự commit/push/merge Git.
- **Trách nhiệm thành viên (SV3 – Đồng Duy Quang Huy):** Rà soát mã nguồn, hiểu rõ cơ chế BEM/CSS Variables/focus trap/responsive, tự kiểm chứng và thực hiện các bài tập thực hành từng giai đoạn trước khi tạo PR vào nhánh `dev`.
