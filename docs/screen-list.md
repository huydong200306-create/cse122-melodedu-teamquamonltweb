# Danh sách kiểm kê giao diện (Screen List) – MelodEdu

> **Trạng thái tài liệu:** Dự thảo (TASK-01) – chờ nhóm rà soát và thống nhất phạm vi.
>
> Tài liệu này phân tách rõ **15 giao diện nền tảng bắt buộc** và **9 giao diện dùng chung đang chờ xác nhận phạm vi** (tổng cộng **24 tệp HTML**). Theo cấu trúc thống nhất **TASK-03**, `index.html` nằm ở **thư mục gốc**, toàn bộ **23 giao diện còn lại nằm trong thư mục `pages/`**. Chưa có giao diện nào được lập trình hoặc kiểm thử tại thời điểm lập tài liệu.

---

## 1. Tổng hợp số lượng giao diện

| Thành viên | Vai trò phụ trách | Nền tảng bắt buộc | Dùng chung (chờ xác nhận) | Tổng số tệp HTML |
| :--- | :--- | :---: | :---: | :---: |
| **Nguyễn Ngọc Khánh (SV1)** | Khách, học sinh, giao diện dùng chung | 7 | 2 | 9 |
| **Đức Huy (SV2)** | Giáo viên, giao diện dùng chung | 5 | 2 | 7 |
| **Đồng Duy Quang Huy (SV3)** | Quản trị viên, giao diện dùng chung | 3 | 5 | 8 |
| **Tổng cộng** | | **15** | **9** | **24** |

> **Quy ước ghi chú CRUD:**
> - **C** (Create): Tạo mới · **R** (Read): Xem/đọc · **U** (Update): Cập nhật · **D** (Delete): Xóa.
> - **Không áp dụng (N/A):** Giao diện tĩnh, điều hướng hoặc thông báo lỗi không thao tác CRUD trực tiếp.
> - Cột CRUD mang tính **dự thảo đề xuất** theo nghiệp vụ từng màn hình, cần nhóm đối chiếu lại khi chốt thiết kế `db.json`.

---

## 2. Nhóm A – 15 giao diện nền tảng bắt buộc

### 2.1. Vai trò Khách & Học sinh – Phụ trách: Khánh (SV1)

| STT | Tệp HTML | Vai trò | Chức năng chính (dự kiến) | CRUD (dự kiến) | Trực quan bắt buộc | Người phụ trách | Trạng thái |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `pages/visitor-music-overview.html` | Khách | Giới thiệu tổng quan hệ thống MelodEdu, lộ trình/chủ đề nhạc lý, tìm kiếm & lọc bài giới thiệu nổi bật. | R | — | Khánh (SV1) | Dự thảo |
| 2 | `pages/visitor-song-preview.html` | Khách | Xem thông tin và nghe/xem trước bài hát mẫu; tìm kiếm, lọc bài mẫu theo thể loại/độ khó. | R | Mô phỏng giai điệu trên khuông nhạc từng bước *(đề xuất – chờ chốt)* | Khánh (SV1) | Dự thảo |
| 3 | `pages/visitor-music-feedback.html` | Khách | Gửi phản hồi/góp ý về nội dung âm nhạc (có validation) và quản lý/xem phản hồi đã gửi theo phạm vi cho phép. | C, R, U, D *(tùy phạm vi dữ liệu khách)* | — | Khánh (SV1) | Dự thảo |
| 4 | `pages/student-dashboard.html` | Học sinh | Bảng điều khiển học tập: tổng quan tiến độ, bài hát gợi ý, kết quả luyện nghe gần đây và lối tắt chức năng. | R | — | Khánh (SV1) | Dự thảo |
| 5 | `pages/student-note-piano.html` | Học sinh | Trang thực hành bàn phím piano tương tác, hiển thị nốt/tần số, hỗ trợ ghi chú hoặc lưu bản luyện tập. | R *(mở rộng C, D nếu lưu bản luyện tập)* | **Bàn phím piano Canvas** (Canvas + Web Audio API) | Khánh (SV1) | Dự thảo |
| 6 | `pages/student-song-library.html` | Học sinh | Thư viện bài hát cho học sinh: tìm kiếm, lọc theo độ khó/thể loại, xem chi tiết, đánh dấu yêu thích và phát mô phỏng. | R *(mở rộng C, U, D cho danh sách yêu thích/ghi chú học tập)* | **Mô phỏng giai điệu trên khuông nhạc từng bước** *(đề xuất – chờ chốt)* | Khánh (SV1) | Dự thảo |
| 7 | `pages/student-listening-test.html` | Học sinh | Làm bài kiểm tra luyện nghe cao độ bằng âm thanh, có validation lựa chọn, nộp bài và xem kết quả/lịch sử làm bài. | C, R | **Luyện nghe cao độ** (Web Audio API) | Khánh (SV1) | Dự thảo |

### 2.2. Vai trò Giáo viên – Phụ trách: Đức Huy (SV2)

| STT | Tệp HTML | Vai trò | Chức năng chính (dự kiến) | CRUD (dự kiến) | Trực quan bắt buộc | Người phụ trách | Trạng thái |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 8 | `pages/teacher-dashboard.html` | Giáo viên | Bảng điều khiển giáo viên: thống kê nhanh số bài nhạc lý, bài hát, bài luyện nghe chờ chấm và tình hình lớp. | R | — | Đức Huy (SV2) | Dự thảo |
| 9 | `pages/teacher-theory-manage.html` | Giáo viên | Quản lý bài học nhạc lý: tìm kiếm, lọc theo chủ đề/cấp độ, thêm/sửa/xóa bài (có validation). | C, R, U, D | — | Đức Huy (SV2) | Dự thảo |
| 10 | `pages/teacher-song-manage.html` | Giáo viên | Quản lý kho bài hát và chuỗi nốt phục vụ mô phỏng: tìm kiếm, lọc, thêm/sửa/xóa (có validation). | C, R, U, D | Phối hợp dữ liệu với module khuông nhạc | Đức Huy (SV2) | Dự thảo |
| 11 | `pages/teacher-listening-grading.html` | Giáo viên | Xem danh sách bài luyện nghe học sinh đã nộp, lọc theo trạng thái/lớp, chấm điểm, nhận xét, cập nhật hoặc xóa bản chấm lỗi. | R, U *(mở rộng C, D nhận xét/đề nghe)* | Nghe lại đề cao độ qua Web Audio API *(nếu áp dụng)* | Đức Huy (SV2) | Dự thảo |
| 12 | `pages/teacher-class-analysis.html` | Giáo viên | Phân tích kết quả học tập của lớp theo bài kiểm tra, mức điểm và tiến độ; tìm kiếm/lọc học sinh và lớp. | R *(mở rộng Canvas/biểu đồ nếu nhóm thống nhất)* | — | Đức Huy (SV2) | Dự thảo |

### 2.3. Vai trò Quản trị viên – Phụ trách: Quang Huy (SV3)

| STT | Tệp HTML | Vai trò | Chức năng chính (dự kiến) | CRUD (dự kiến) | Trực quan bắt buộc | Người phụ trách | Trạng thái |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 13 | `pages/admin-dashboard.html` | Quản trị viên | Bảng điều khiển tổng quan hệ thống: số lượng người dùng theo vai trò, danh mục, bài hát, phản hồi và hoạt động gần đây. | R | — | Quang Huy (SV3) | Dự thảo |
| 14 | `pages/admin-user-management.html` | Quản trị viên | Quản lý tài khoản người dùng: tìm kiếm, lọc theo vai trò/trạng thái, thêm/sửa/khóa/xóa tài khoản (có validation). | C, R, U, D | — | Quang Huy (SV3) | Dự thảo |
| 15 | `pages/admin-catalog-config.html` | Quản trị viên | Quản lý danh mục và cấu hình dùng chung (thể loại nhạc, cấp độ, chủ đề, lớp học...): tìm kiếm, lọc, thêm/sửa/xóa. | C, R, U, D | — | Quang Huy (SV3) | Dự thảo |

---

## 3. Nhóm B – 9 giao diện dùng chung (đang chờ xác nhận phạm vi)

> **Lưu ý:** Các giao diện dưới đây **chưa chốt** có đưa toàn bộ vào bản nộp cuối cùng hay ưu tiên triển khai theo mức độ cần thiết. Nhóm cần xác nhận trước khi giao task lập trình cụ thể.

| STT | Tệp HTML | Nhóm chức năng | Chức năng chính (dự kiến) | CRUD (dự kiến) | Người phụ trách | Trạng thái phạm vi |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 16 | `index.html` *(thư mục gốc)* | Điều hướng / Trang chủ | Trang vào chung của hệ thống MelodEdu, điều hướng tới khu vực Khách hoặc Đăng nhập/Đăng ký. | R (N/A dữ liệu nghiệp vụ) | Khánh (SV1) | Chờ xác nhận phạm vi |
| 17 | `pages/profile.html` | Hồ sơ cá nhân | Xem và cập nhật thông tin cá nhân của người dùng đang đăng nhập (có validation). | R, U | Khánh (SV1) | Chờ xác nhận phạm vi |
| 18 | `pages/login.html` | Xác thực | Form đăng nhập, validation email/mật khẩu, kiểm tra tài khoản qua Mock API và điều hướng theo vai trò. | R (xác thực phiên) | Đức Huy (SV2) | Chờ xác nhận phạm vi |
| 19 | `pages/register.html` | Xác thực | Form đăng ký tài khoản học sinh/người dùng mới, validation đầu vào và kiểm tra trùng lặp. | C | Đức Huy (SV2) | Chờ xác nhận phạm vi |
| 20 | `pages/forgot-password.html` | Xác thực | Luồng mô phỏng yêu cầu khôi phục mật khẩu (có validation email). | R, U *(mô phỏng)* | Quang Huy (SV3) | Chờ xác nhận phạm vi |
| 21 | `pages/settings.html` | Cài đặt | Cài đặt tùy chọn hiển thị/âm thanh/thông báo cho người dùng. | R, U | Quang Huy (SV3) | Chờ xác nhận phạm vi |
| 22 | `pages/notifications.html` | Thông báo | Danh sách thông báo (lọc theo trạng thái đã đọc/chưa đọc), đánh dấu đã đọc hoặc xóa thông báo. | R, U, D | Quang Huy (SV3) | Chờ xác nhận phạm vi |
| 23 | `pages/403.html` | Trang lỗi | Thông báo từ chối truy cập khi không đủ quyền theo vai trò, kèm nút quay lại. | N/A | Quang Huy (SV3) | Chờ xác nhận phạm vi |
| 24 | `pages/404.html` | Trang lỗi | Thông báo không tìm thấy trang, kèm điều hướng quay về trang chủ. | N/A | Quang Huy (SV3) | Chờ xác nhận phạm vi |

---

## 4. Điểm cần xác nhận trước khi triển khai

- [ ] Quyết định giữ lại, gộp hoặc giản lược từng màn hình trong 9 giao diện dùng chung (đặc biệt `index.html`, `pages/login.html`, `pages/register.html` có ảnh hưởng trực tiếp đến luồng điều hướng toàn hệ thống).
- [ ] Xác nhận màn hình chính thức đặt **mô phỏng giai điệu trên khuông nhạc từng bước** (đề xuất hiện tại: `pages/visitor-song-preview.html` và/hoặc `pages/student-song-library.html`).
- [ ] Xác nhận phạm vi CRUD chi tiết cho `pages/visitor-music-feedback.html`, `pages/student-note-piano.html` và `pages/student-song-library.html` để thống nhất endpoint trong `db.json` (ở thư mục gốc).
- [x] Thống nhất vị trí tệp HTML theo **TASK-03**: `index.html` ở thư mục gốc, 23 giao diện còn lại nằm trong `pages/` (chi tiết tại [development-guide.md](./development-guide.md)).
