# Đề xuất dự án – MelodEdu

> **Trạng thái tài liệu:** Dự thảo (TASK-01) – chờ nhóm rà soát, góp ý và thống nhất trước khi bắt đầu triển khai mã nguồn.
>
> **Nhánh thực hiện:** `feature/task-01-project-analysis`

---

## 1. Thông tin chung

| Hạng mục | Nội dung |
| :--- | :--- |
| **Tên dự án** | MelodEdu |
| **Học phần** | CSE122 – Phát triển ứng dụng web cơ bản |
| **Lĩnh vực** | Giáo dục – Giảng dạy và học tập môn Âm nhạc |
| **Nhóm thực hiện** | SV1: Nguyễn Ngọc Khánh · SV2: Đức Huy · SV3: Đồng Duy Quang Huy |
| **Deadline nội bộ** | 29/12/2026 |
| **Hạn nộp chính thức** | 30/12/2026 |
| **Liên kết Figma / Demo / API** | *[Chưa cập nhật – nhóm bổ sung khi có tài nguyên chính thức]* |

---

## 2. Mục tiêu dự án

MelodEdu là ứng dụng web hỗ trợ giảng dạy và học tập môn Âm nhạc, giúp kết nối hoạt động tự học của học sinh, quản lý bài giảng/đánh giá của giáo viên, quản trị hệ thống của quản trị viên và trải nghiệm tham khảo ban đầu cho khách.

Các mục tiêu chính (dự thảo):
- Cung cấp không gian học tập nhạc lý và thực hành âm nhạc trực quan ngay trên trình duyệt.
- Cho phép giáo viên quản lý nội dung lý thuyết, kho bài hát, chấm bài luyện nghe và theo dõi kết quả học tập của lớp.
- Cho phép quản trị viên quản lý tài khoản người dùng và cấu hình danh mục hệ thống.
- Cho phép khách tìm hiểu tổng quan chương trình, xem trước bài hát và gửi phản hồi.
- Đảm bảo trải nghiệm nhất quán, thích ứng đa thiết bị (responsive) và dữ liệu thống nhất thông qua Mock API.

---

## 3. Đối tượng sử dụng (4 vai trò)

| STT | Vai trò | Mã vai trò (dự kiến) | Mục đích sử dụng chính |
| :---: | :--- | :--- | :--- |
| 1 | **Khách** | `visitor` | Xem tổng quan học âm nhạc, nghe/xem trước bài hát mẫu và gửi phản hồi. |
| 2 | **Học sinh** | `student` | Theo dõi tiến độ học tập, thực hành piano trên Canvas, duyệt thư viện bài hát và làm bài kiểm tra luyện nghe cao độ. |
| 3 | **Giáo viên** | `teacher` | Theo dõi tình hình lớp học, quản lý bài nhạc lý và bài hát (CRUD), chấm bài luyện nghe và phân tích kết quả lớp. |
| 4 | **Quản trị viên** | `admin` | Theo dõi tổng quan hệ thống, quản lý người dùng (CRUD) và cấu hình danh mục dùng chung (CRUD). |

---

## 4. Công nghệ sử dụng

| Nhóm công nghệ | Công nghệ dự kiến | Mục đích sử dụng |
| :--- | :--- | :--- |
| Cấu trúc giao diện | **HTML** (HTML5) | Xây dựng bố cục ngữ nghĩa cho các trang giao diện. |
| Trình bày & Responsive | **CSS** (CSS3) | Định kiểu dùng chung, hệ thống biến giao diện, bố cục responsive. |
| Xử lý logic | **JavaScript** (Vanilla JS) | Xử lý tương tác, CRUD, tìm kiếm, bộ lọc, validation, gọi API. |
| Đồ họa tương tác | **Canvas** (HTML5 Canvas API) | Vẽ bàn phím piano tương tác và mô phỏng giai điệu trên khuông nhạc từng bước. |
| Âm thanh trình duyệt | **Web Audio API** | Tổng hợp và phát âm thanh nốt nhạc, giai điệu cho piano và bài luyện nghe cao độ. |
| Dữ liệu & Backend giả lập | **Mock API** (`db.json` ở thư mục gốc) | Cung cấp API dữ liệu thống nhất cho các thao tác CRUD. *(Công cụ chạy Mock API cụ thể chờ nhóm thống nhất).* |

---

## 5. Yêu cầu chức năng và phi chức năng bắt buộc

### 5.1. Yêu cầu kỹ thuật chung
- **CRUD (Create, Read, Update, Delete):** Triển khai đầy đủ trên các nhóm dữ liệu chính như bài nhạc lý, bài hát, phản hồi, người dùng, danh mục và bài làm/điểm số tùy theo vai trò.
- **Responsive:** Giao diện hiển thị và thao tác tốt trên máy tính để bàn, máy tính bảng và điện thoại di động.
- **Tìm kiếm (Search):** Hỗ trợ tìm kiếm theo từ khóa trên các danh sách (bài hát, bài nhạc lý, người dùng, danh mục, bài cần chấm...).
- **Bộ lọc (Filter):** Hỗ trợ lọc theo thuộc tính phù hợp (cấp độ, thể loại, giọng/tone, trạng thái, vai trò, lớp...).
- **Kiểm tra dữ liệu (Validation):** Kiểm tra đầu vào phía client trước khi gửi dữ liệu cho biểu mẫu đăng nhập, đăng ký, phản hồi, thêm/sửa dữ liệu CRUD; hiển thị thông báo lỗi rõ ràng.

### 5.2. Ba chức năng trực quan bắt buộc

| STT | Chức năng bắt buộc | Công nghệ trọng tâm | Giao diện liên quan (dự kiến) | Mô tả phạm vi dự kiến |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Bàn phím piano Canvas** | Canvas + Web Audio API + JavaScript | `pages/student-note-piano.html` | Vẽ các phím trắng/đen trên Canvas, hỗ trợ nhấn chuột/bàn phím (và cảm ứng nếu đáp ứng), hiển thị tên nốt/tần số đang phát và phát âm thanh tương ứng qua Web Audio API. |
| 2 | **Luyện nghe cao độ** | Web Audio API + JavaScript | `pages/student-listening-test.html` *(chấm bài: `pages/teacher-listening-grading.html`)* | Phát ngẫu nhiên hoặc theo bộ đề các nốt/quãng/cao độ để học sinh nghe, trả lời, gửi bài và ghi nhận kết quả qua Mock API. |
| 3 | **Mô phỏng giai điệu trên khuông nhạc từng bước** | Canvas + Web Audio API + JavaScript | `pages/visitor-song-preview.html` và/hoặc `pages/student-song-library.html` *(cần nhóm chốt vị trí chính xác)* | Vẽ khuông nhạc và nốt nhạc bằng Canvas, phát lại giai điệu theo từng bước (step-by-step), làm nổi bật nốt hiện tại và đồng bộ âm thanh qua Web Audio API. |

---

## 6. Phạm vi giao diện dự kiến

Chi tiết kiểm kê từng tệp HTML, CRUD và người phụ trách được trình bày trong [screen-list.md](./screen-list.md). Tóm tắt:
- **15 giao diện nền tảng bắt buộc** (Khách: 3, Học sinh: 4, Giáo viên: 5, Quản trị viên: 3).
- **9 giao diện dùng chung** đang chờ nhóm xác nhận phạm vi đưa vào bản nộp chính thức.
- **Tổng số tệp HTML trong danh mục dự thảo:** 24 tệp (`index.html` ở thư mục gốc và 23 giao diện còn lại trong `pages/`, thống nhất với cấu trúc **TASK-03** tại [development-guide.md](./development-guide.md)).

---

## 7. Các nội dung cần nhóm thảo luận và chốt

- [ ] Xác nhận phạm vi đối với 9 giao diện dùng chung (`index.html`, `pages/profile.html`, `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`).
- [ ] Chốt chính xác trang đặt chức năng **mô phỏng giai điệu trên khuông nhạc từng bước** (chỉ đặt ở `pages/student-song-library.html`, ở `pages/visitor-song-preview.html`, hay dùng chung một module trên cả hai trang).
- [ ] Chốt công cụ/cách chạy **Mock API** với `db.json` ở thư mục gốc (ví dụ: `json-server` hoặc giải pháp tương đương).
- [ ] Chốt lược đồ dữ liệu `db.json` (các bảng/collection, trường dữ liệu, quan hệ).
- [ ] Bổ sung liên kết thiết kế **Figma** chính thức và bảng màu/font chữ chung.
- [ ] Xác nhận quy tắc phân quyền giả lập ở phía client (chuyển hướng đến `pages/403.html` khi không đúng vai trò nếu triển khai `pages/403.html`).

---

## 8. Tài liệu liên quan

- Danh sách giao diện: [screen-list.md](./screen-list.md)
- Phân công và tiến độ nhóm: [team-assignment.md](./team-assignment.md)
- Quy ước phát triển chung: [development-guide.md](./development-guide.md)
- Tổng quan kho mã nguồn: [../README.md](../README.md)
