# Phân công nhiệm vụ và mốc thời gian – MelodEdu

> **Trạng thái tài liệu:** Dự thảo (TASK-01) – chờ cả nhóm xác nhận.
>
> **Học phần:** CSE122 – Phát triển ứng dụng web cơ bản

---

## 1. Thành viên nhóm và vai trò phụ trách

| Mã | Họ và tên | Vai trò kỹ thuật & nghiệp vụ chính | Phạm vi giao diện (dự thảo) |
| :---: | :--- | :--- | :--- |
| **SV1** | **Nguyễn Ngọc Khánh** *(Khánh)* | Phụ trách phân hệ **Khách**, **Học sinh**, **giao diện dùng chung** được giao và đảm bảo **responsive** cho giao diện. | 7 giao diện nền tảng + 2 giao diện dùng chung (tổng 9 tệp HTML) |
| **SV2** | **Đức Huy** | Phụ trách phân hệ **Giáo viên**, kiến trúc **JavaScript**, **Mock API** (`db.json`), **Web Audio** và **review PR**. | 5 giao diện nền tảng + 2 giao diện dùng chung (tổng 7 tệp HTML) |
| **SV3** | **Đồng Duy Quang Huy** *(Quang Huy)* | Phụ trách phân hệ **Quản trị viên**, **điều hướng**, **tích hợp** tổng thể và **phát hành** (release). | 3 giao diện nền tảng + 5 giao diện dùng chung (tổng 8 tệp HTML) |

*(Chi tiết từng tệp HTML xem tại [screen-list.md](./screen-list.md).)*

---

## 2. Phân công chi tiết theo đầu việc

### 2.1. SV1 – Nguyễn Ngọc Khánh (Khánh)
- **Phân hệ Khách (3 giao diện nền tảng):** `pages/visitor-music-overview.html`, `pages/visitor-song-preview.html`, `pages/visitor-music-feedback.html`.
- **Phân hệ Học sinh (4 giao diện nền tảng):** `pages/student-dashboard.html`, `pages/student-note-piano.html`, `pages/student-song-library.html`, `pages/student-listening-test.html`.
- **Giao diện dùng chung (2 giao diện – chờ xác nhận phạm vi):** `index.html` *(thư mục gốc)*, `pages/profile.html`.
- **Trách nhiệm xuyên suốt:**
  - Xây dựng và rà soát **responsive** (máy tính, máy tính bảng, điện thoại) theo hệ thống CSS dùng chung trong `css/`.
  - Phối hợp với Đức Huy (SV2) để tích hợp **bàn phím piano Canvas**, **luyện nghe cao độ** và **mô phỏng giai điệu trên khuông nhạc từng bước** sử dụng Web Audio API và dữ liệu Mock API.

### 2.2. SV2 – Đức Huy
- **Phân hệ Giáo viên (5 giao diện nền tảng):** `pages/teacher-dashboard.html`, `pages/teacher-theory-manage.html`, `pages/teacher-song-manage.html`, `pages/teacher-listening-grading.html`, `pages/teacher-class-analysis.html`.
- **Giao diện dùng chung (2 giao diện – chờ xác nhận phạm vi):** `pages/login.html`, `pages/register.html`.
- **Trách nhiệm xuyên suốt:**
  - Định nghĩa cấu trúc **JavaScript** dùng chung trong `js/` (module helper, gọi API, validation, xử lý lỗi).
  - Thiết kế và duy trì cấu trúc dữ liệu `db.json` (ở thư mục gốc) cùng **Mock API**.
  - Xây dựng/hỗ trợ phần lõi **Web Audio API** phục vụ piano, luyện nghe cao độ và mô phỏng giai điệu.
  - **Review Pull Request (PR)** vào nhánh `dev` trước khi merge (kiểm tra logic, quy ước code, tránh xung đột tệp).

### 2.3. SV3 – Đồng Duy Quang Huy (Quang Huy)
- **Phân hệ Quản trị viên (3 giao diện nền tảng):** `pages/admin-dashboard.html`, `pages/admin-user-management.html`, `pages/admin-catalog-config.html`.
- **Giao diện dùng chung (5 giao diện – chờ xác nhận phạm vi):** `pages/forgot-password.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`.
- **Trách nhiệm xuyên suốt:**
  - Thiết kế sơ đồ và đảm bảo **điều hướng** (menu, liên kết nội bộ, sidebar/header, xử lý đường dẫn lỗi) xuyên suốt toàn bộ giao diện.
  - Phụ trách **tích hợp** mã nguồn giữa các phân hệ trên nhánh `dev`, rà soát đồng bộ giao diện/luồng dữ liệu.
  - Phụ trách quy trình **phát hành** (tạo PR từ `dev` sang `main` khi đã kiểm thử đầy đủ, kiểm tra đóng gói/tài liệu trước khi nộp).

---

## 3. Các mốc thời gian (Milestones)

### 3.1. Mốc cố định đã thống nhất
- **Deadline nội bộ:** **29/12/2026**
- **Hạn chính thức:** **30/12/2026**

### 3.2. Lộ trình đề xuất (dự thảo – chờ nhóm điều chỉnh)

| Giai đoạn | Thời gian dự kiến | Đầu ra kỳ vọng | Đầu mối chính | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| Khởi tạo & phân tích (TASK-01) | 20/12/2026 | Hoàn thành 4 tài liệu dự thảo trong `docs/` để nhóm duyệt. | Cả nhóm | Đang thực hiện |
| Chốt thiết kế & nền tảng chung | 21/12/2026 *(đề xuất)* | Chốt phạm vi 9 trang dùng chung, Figma, khởi tạo khung thư mục TASK-03 (`design/mockups/`, `pages/`, `assets/`, `css/`, `js/`, `db.json`, `index.html`) và CSS/JS dùng chung. | Cả nhóm (SV2: API/JS, SV1: responsive/CSS, SV3: điều hướng) | Chưa bắt đầu |
| Triển khai 15 giao diện nền tảng & 3 chức năng trực quan | 22/12 – 26/12/2026 *(đề xuất)* | Hoàn thiện HTML/CSS/JS cho 15 trang bắt buộc, Canvas piano, luyện nghe cao độ, mô phỏng khuông nhạc từng bước. | SV1, SV2, SV3 theo phân công | Chưa bắt đầu |
| Triển khai giao diện dùng chung được duyệt & tích hợp | 27/12 – 28/12/2026 *(đề xuất)* | Hoàn thiện các trang dùng chung đã chốt, nối đầy đủ điều hướng, review PR và tích hợp vào `dev`. | SV3 tích hợp, SV2 review PR, SV1 kiểm tra responsive | Chưa bắt đầu |
| Kiểm thử, quay OBS, khai báo AI (**Deadline nội bộ**) | **29/12/2026** | Kiểm thử toàn bộ chức năng, sửa lỗi tồn đọng, hoàn thành video OBS và khai báo AI cho các giao diện đã duyệt; sẵn sàng phát hành. | Cả nhóm (SV3 tổng hợp phát hành) | Chưa bắt đầu |
| Rà soát cuối & nộp bài (**Hạn chính thức**) | **30/12/2026** | Kiểm tra lại kho mã nguồn, nhánh `main`, tài liệu và hoàn tất nộp bài. | Cả nhóm | Chưa bắt đầu |

---

## 4. Nguyên tắc phối hợp và phụ thuộc

1. **Không tự ý sửa tệp của thành viên khác:** Khi cần chỉnh sửa tệp thuộc phân công người khác (ví dụ sửa CSS/JS chung, điều hướng hoặc `db.json`), cần trao đổi trước trong nhóm và tách PR rõ ràng.
2. **Thống nhất hợp đồng dữ liệu trước khi code:** SV2 đề xuất cấu trúc `db.json` và endpoint Mock API sớm để SV1 và SV3 bám theo cùng một schema.
3. **Review chéo & tích hợp sớm:** Không dồn PR đến sát ngày 29/12/2026; mỗi giao diện hoàn thành sớm nên tạo PR vào `dev` để SV2 review và SV3 kiểm tra điều hướng/tích hợp.
4. **Minh chứng cá nhân:** Mỗi thành viên tự chịu trách nhiệm hiểu mã nguồn, kiểm thử, khai báo AI và quay video OBS cho các giao diện do mình phụ trách đã được duyệt.

---

## 5. Xác nhận thống nhất nội bộ

| Thành viên | Xác nhận nhiệm vụ & deadline | Ghi chú |
| :--- | :--- | :--- |
| Nguyễn Ngọc Khánh (SV1) | *[Chờ xác nhận]* | |
| Đức Huy (SV2) | *[Chờ xác nhận]* | |
| Đồng Duy Quang Huy (SV3) | *[Chờ xác nhận]* | |
