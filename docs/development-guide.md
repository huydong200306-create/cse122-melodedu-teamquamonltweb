# Quy ước phát triển chung – MelodEdu

> **Trạng thái tài liệu:** Dự thảo (TASK-01) – chờ nhóm rà soát và thống nhất trước khi khởi tạo mã nguồn.
>
> **Học phần:** CSE122 – Phát triển ứng dụng web cơ bản

---

## 1. Cấu trúc thư mục và quy ước đặt tên tệp

### 1.1. Cấu trúc thư mục thống nhất với TASK-03

Cấu trúc dự án được thống nhất theo **TASK-03** như sau (các thư mục `design/mockups/`, `pages/`, `assets/`, `css/`, `js/`, `db.json` và `index.html` sẽ được khởi tạo ở các task tương ứng; tại thời điểm TASK-01 kho mã nguồn mới có `README.md` và `docs/`):

```text
cse122-melodedu-teamquamonltweb/
├── docs/                           # Tài liệu dự án (phân tích, kiểm kê, phân công, quy ước)
│   ├── project-proposal.md
│   ├── screen-list.md
│   ├── team-assignment.md
│   └── development-guide.md
├── design/
│   └── mockups/                    # Bản phác thảo, mockup giao diện
├── pages/                          # Toàn bộ các giao diện HTML còn lại (23 tệp trừ index.html)
├── assets/                         # Tài nguyên tĩnh dùng chung
│   ├── images/                     # Hình ảnh
│   ├── icons/                      # Biểu tượng (icon)
│   ├── audio/                      # Tệp âm thanh mẫu (nếu có)
│   └── data/                       # Dữ liệu tĩnh/mẫu hỗ trợ (không thay thế db.json)
├── css/                            # CSS dùng chung ở thư mục gốc (reset, variables, layout, components, responsive)
├── js/                             # JavaScript dùng chung và theo từng chức năng/vai trò ở thư mục gốc
│   ├── api/                        # Module gọi Mock API thống nhất
│   ├── components/                 # Thành phần dùng chung (header, sidebar, footer, modal, toast)
│   ├── audio/                      # Module Web Audio API
│   ├── canvas/                     # Module bàn phím piano Canvas & khuông nhạc từng bước
│   ├── utils/                      # Hàm tiện ích, validation, format, phân trang/lọc/tìm kiếm
│   └── pages/                      # Logic riêng cho từng trang HTML
├── index.html                      # Trang chủ / điểm vào chính ở thư mục gốc
├── db.json                         # Tệp dữ liệu trung tâm của Mock API ở thư mục gốc
└── README.md
```

### 1.2. Quy ước đặt tên tệp và tài nguyên
- Sử dụng chữ thường, phân tách bằng dấu gạch nối (**kebab-case**), không dấu tiếng Việt, không khoảng trắng.
- **Tệp HTML:** Đặt `index.html` ở thư mục gốc; toàn bộ 23 giao diện còn lại đặt trong thư mục `pages/` với tiền tố theo vai trò, đúng theo [screen-list.md](./screen-list.md):
  - Thư mục gốc: `index.html`
  - Khách: `pages/visitor-*.html`
  - Học sinh: `pages/student-*.html`
  - Giáo viên: `pages/teacher-*.html`
  - Quản trị viên: `pages/admin-*.html`
  - Dùng chung khác: `pages/login.html`, `pages/register.html`, `pages/forgot-password.html`, `pages/profile.html`, `pages/settings.html`, `pages/notifications.html`, `pages/403.html`, `pages/404.html`
- **Tài nguyên & mã nguồn:** CSS đặt trong `css/`, JavaScript đặt trong `js/`, bản thiết kế/mockup đặt trong `design/mockups/`, hình ảnh/biểu tượng/âm thanh/dữ liệu tĩnh đặt lần lượt trong `assets/images/`, `assets/icons/`, `assets/audio/`, `assets/data/`.
- **Tệp CSS / JS / hình ảnh:** Dùng `kebab-case` rõ nghĩa (ví dụ: `base.css`, `layout.css`, `piano-canvas.js`, `listening-test.js`, `api-client.js`).
- **Không đổi tên tệp HTML đã thống nhất** khi chưa báo cả nhóm vì sẽ ảnh hưởng tới điều hướng và tài liệu kiểm kê.

---

## 2. Dùng chung CSS, component, điều hướng và thiết kế Figma

### 2.1. Thiết kế Figma
- **Liên kết Figma chính thức:** *[Chưa cập nhật – nhóm bổ sung sau khi hoàn thiện file thiết kế chung]*
- Giao diện cần bám sát hệ thống màu sắc, kiểu chữ, khoảng cách, nút bấm, biểu mẫu và trạng thái (hover/focus/error/empty/loading) đã thống nhất trên Figma.
- Khi có thay đổi thiết kế ảnh hưởng nhiều trang, cần cập nhật thiết kế và thông báo nhóm trước khi sửa CSS dùng chung.

### 2.2. CSS và responsive dùng chung
- Khai báo biến thiết kế tập trung bằng CSS Custom Properties (`:root`) cho màu sắc, font chữ, kích thước chữ, bo góc, bóng đổ và khoảng cách.
- Hạn chế viết CSS nội tuyến (`style="..."`) hoặc ghi đè tùy tiện bằng `!important`.
- Áp dụng bộ quy tắc responsive thống nhất (máy tính để bàn, máy tính bảng, điện thoại), kiểm tra không bị tràn ngang, che khuất nút thao tác hoặc vỡ bố cục trên bàn phím piano Canvas và khuông nhạc.
- Tên class CSS cần nhất quán, tránh xung đột giữa các trang.

### 2.3. Component và điều hướng dùng chung
- Các thành phần lặp lại (header, navbar, sidebar theo vai trò, footer, thông báo toast/alert, modal xác nhận xóa, phân trang) nên được tách thành component dùng chung để dễ bảo trì.
- Điều hướng giữa các trang phải sử dụng đường dẫn tương đối chính xác theo cấu trúc TASK-03:
  - Từ `index.html` (thư mục gốc) liên kết đến trang con bằng `./pages/<ten-file>.html` và nạp tài nguyên qua `./css/`, `./js/`, `./assets/`.
  - Từ các trang trong `pages/` liên kết về trang chủ bằng `../index.html`, sang trang khác cùng thư mục bằng `./<ten-file>.html`, và nạp tài nguyên qua `../css/`, `../js/`, `../assets/`.
- SV3 (Đồng Duy Quang Huy) làm đầu mối rà soát tính thống nhất của điều hướng trên toàn bộ dự án.

---

## 3. Dữ liệu thống nhất qua `db.json` và Mock API

- Toàn bộ dữ liệu nghiệp vụ giả lập của ứng dụng được quản lý tập trung tại một tệp **`db.json` ở thư mục gốc** và truy cập thông qua **Mock API** (không hard-code dữ liệu rời rạc khác nhau ở từng trang HTML/JS). Thư mục `assets/data/` chỉ dùng cho dữ liệu tĩnh/tài nguyên mẫu nếu cần, không thay thế `db.json`.
- **Công cụ chạy Mock API và địa chỉ cổng cục bộ:** *[Chưa chốt – SV2 đề xuất và nhóm thống nhất trước khi code]*
- Tất cả các thao tác **CRUD**, **tìm kiếm**, **bộ lọc** phải gọi thông qua lớp helper/module API dùng chung (ví dụ `api-client.js`), có xử lý lỗi cơ bản và thông báo rõ ràng cho người dùng khi API không phản hồi hoặc dữ liệu không hợp lệ.
- Khi cần thêm collection mới hoặc đổi tên trường trong `db.json`, thành viên phải trao đổi với SV2 (Đức Huy) và cập nhật thống nhất cho các trang có liên quan.
- Quy ước dữ liệu dự kiến cần thống nhất trước khi triển khai (ví dụ: `users`, `lessons`, `songs`, `feedbacks`, `listeningTests`, `submissions`, `categories`, `notifications`, `settings`) — *chi tiết schema sẽ được nhóm chốt riêng sau TASK-01*.

---

## 4. Quy trình làm việc với Git và GitHub

### 4.1. Chiến lược nhánh (Branching Strategy)
- **`main`:** Nhánh ổn định phục vụ phát hành và nộp bài. **Tuyệt đối không push trực tiếp vào `main`.**
- **`dev`:** Nhánh tích hợp chung của cả nhóm.
- **Nhánh tính năng (`feature branch`):** Mỗi task có **một feature branch riêng**, được tạo từ `dev` (hoặc nhánh được trưởng nhóm chỉ định theo từng task), theo cú pháp đề xuất:
  - `feature/<task-id>-<mo-ta-ngan>` (ví dụ: `feature/task-01-project-analysis`, `feature/student-note-piano`)
  - `fix/<task-id>-<mo-ta-ngan>` (khi sửa lỗi)
  - `docs/<task-id>-<mo-ta-ngan>` (khi chỉ cập nhật tài liệu)

### 4.2. Quy trình Pull Request (PR) và merge
1. Kéo cập nhật mới nhất từ `dev` trước khi tách nhánh làm task mới.
2. Làm việc đúng phạm vi task và tệp được phân công.
3. Kiểm tra lại `git status` và `git diff` để chắc chắn không lẫn tệp thừa hoặc chỉnh sửa nhầm tệp của thành viên khác.
4. Tạo **Pull Request (PR) vào nhánh `dev`**, mô tả rõ: mục tiêu task, danh sách tệp thay đổi, cách kiểm tra và các lưu ý liên quan (không ghi kết quả kiểm thử giả).
5. **SV2 (Đức Huy)** thực hiện review PR (hoặc phối hợp review chéo nếu PR do chính SV2 tạo); chỉ merge vào `dev` khi PR đã được xem xét và không có xung đột.
6. Khi hoàn tất tích hợp và kiểm thử trước hạn nộp, **SV3 (Đồng Duy Quang Huy)** tạo PR tổng hợp từ `dev` vào `main` để phát hành.

### 4.3. Quy ước commit (Conventional Commits)
Tất cả commit tuân theo định dạng **Conventional Commits**:

```text
<type>(<scope>): <mô tả ngắn gọn bằng động từ>
```

Các loại (`type`) thường dùng:
- `feat`: Thêm chức năng hoặc giao diện mới (ví dụ: `feat(student): add canvas piano keyboard layout`)
- `fix`: Sửa lỗi (ví dụ: `fix(api): handle empty song search result`)
- `docs`: Thêm hoặc cập nhật tài liệu (ví dụ: `docs(task-01): add draft project documentation`)
- `style`: Định dạng code, chỉnh CSS không đổi logic (ví dụ: `style(layout): refine responsive sidebar spacing`)
- `refactor`: Tái cấu trúc mã nguồn không đổi hành vi (ví dụ: `refactor(audio): extract shared note frequency map`)
- `test`: Thêm hoặc cập nhật kiểm thử
- `chore`: Cập nhật cấu hình, tệp hỗ trợ không thuộc mã nghiệp vụ

---

## 5. Quy định sử dụng AI Agent

Khi các thành viên sử dụng AI Agent (hoặc công cụ hỗ trợ lập trình bằng AI) trong dự án MelodEdu:
1. **Đọc tài liệu trước khi chỉnh sửa mã nguồn:** AI Agent **bắt buộc** phải đọc `README.md` và các tài liệu trong `docs/` (`project-proposal.md`, `screen-list.md`, `team-assignment.md`, `development-guide.md`) để nắm rõ phạm vi, công nghệ, phân công và quy ước trước khi đề xuất hoặc sửa code.
2. **Tôn trọng phạm vi phân công:** AI Agent **không tự ý thay đổi tệp thuộc nhiệm vụ của thành viên khác** nếu người dùng chưa xác nhận đã phối hợp với chủ sở hữu tệp đó.
3. **Không bịa đặt thông tin:** Không tự tạo link Figma/PR/video, dữ liệu minh chứng hoặc kết quả kiểm thử chưa được chạy thật.
4. **Kiểm soát thao tác Git:** Không tự động `commit`, `push`, hoặc `merge` khi thành viên chưa trực tiếp yêu cầu và kiểm tra lại thay đổi.
5. **Con người chịu trách nhiệm cuối cùng:** Thành viên phải đọc lại, kiểm thử và hiểu rõ toàn bộ đoạn mã/tài liệu do AI hỗ trợ tạo ra.

---

## 6. Kiểm thử, hiểu mã nguồn, khai báo AI và quay OBS

Đối với **từng giao diện đã được nhóm duyệt**, thành viên phụ trách cần hoàn thành đủ 4 yêu cầu sau trước hạn nội bộ (**29/12/2026**):

### 6.1. Kiểm thử (chưa thực hiện ở giai đoạn dự thảo)
Checklist mẫu để sử dụng khi giao diện đã được lập trình:
- [ ] Giao diện hiển thị đúng bố cục trên desktop, tablet và mobile (responsive).
- [ ] Điều hướng/liên kết tới các trang liên quan hoạt động chính xác.
- [ ] CRUD hoạt động đúng với `db.json` / Mock API (nếu giao diện có CRUD).
- [ ] Tìm kiếm, bộ lọc và validation hiển thị thông báo rõ ràng (nếu giao diện có chức năng tương ứng).
- [ ] Chức năng Canvas / Web Audio hoạt động đúng (đối với bàn phím piano, luyện nghe cao độ, mô phỏng khuông nhạc từng bước).
- [ ] Không phát sinh lỗi nghiêm trọng trong Console của trình duyệt.

*(Lưu ý: Không đánh dấu hoàn thành hoặc ghi kết quả kiểm thử khi chưa thực sự chạy kiểm thử.)*

### 6.2. Hiểu mã nguồn
- Thành viên phụ trách phải tự nắm rõ cấu trúc HTML, CSS, luồng JavaScript, cách gọi Mock API, cách hoạt động của Canvas/Web Audio (nếu có) và có thể giải thích/tự sửa khi giảng viên hỏi hoặc yêu cầu chỉnh sửa trực tiếp.

### 6.3. Khai báo sử dụng AI
- Ghi nhận trung thực công cụ AI đã sử dụng, mục đích/phần việc được hỗ trợ và cách thành viên đã kiểm tra, chỉnh sửa lại đầu ra.
- **Vị trí lưu bảng khai báo AI:** *[Chưa cập nhật – nhóm thống nhất mẫu khai báo theo yêu cầu học phần]*

### 6.4. Quay video OBS cho từng giao diện đã duyệt
- Mỗi giao diện đã duyệt cần có video quay màn hình bằng **OBS** trình bày rõ giao diện, các thao tác chức năng (CRUD, search, filter, validation, responsive, Canvas/Web Audio nếu có) để làm minh chứng quá trình thực hiện.
- **Quy ước đặt tên file video đề xuất:** `melodedu-<role>-<screen-name>-<sv>.mp4` *(chờ nhóm thống nhất)*.
- **Liên kết / thư mục lưu trữ minh chứng OBS:** *[Chưa cập nhật – không gắn link giả]*
