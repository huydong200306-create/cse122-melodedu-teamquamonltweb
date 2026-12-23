# Hướng dẫn tích hợp Mock API (`js/api.js`) & Web Audio (`js/audio.js`) – MelodEdu

> **Nhiệm vụ:** TASK-29 (nhánh `feature/task-29-mock-api-audio`)  
> **Người phụ trách:** Trần Đức Huy (SV2)  
> **Đối tượng sử dụng:** SV1 (Nguyễn Ngọc Khánh), SV2 (Đức Huy), SV3 (Đồng Duy Quang Huy)

---

## 1. Tệp dùng chung và cách nạp script

| Tệp | Vai trò |
|---|---|
| `db.json` | Dữ liệu mẫu trung tâm (11 collection, 5–8 bản ghi mỗi collection) |
| `js/api.js` | Module gọi Mock API dùng chung (`window.MelodEduAPI`) |
| `js/audio.js` | Module âm thanh Web Audio API dùng chung (`window.MelodEduAudio`) |
| `pages/api-audio-demo.html` | Trang demo kiểm thử độc lập CRUD, đăng nhập, phân quyền và âm thanh |

**Từ `index.html` (thư mục gốc):**
```html
<script src="./js/api.js"></script>
<script src="./js/audio.js"></script>
```

**Từ các trang trong `pages/*.html`:**
```html
<script src="../js/api.js"></script>
<script src="../js/audio.js"></script>
```

> `js/api.js` tự động phát hiện vị trí trang (`./db.json` hay `../db.json`). Chỉ nạp `js/audio.js` ở những trang có phát âm thanh.

---

## 2. Chế độ chạy Mock API (ưu tiên LocalStorage + Live Server)

### Chế độ 1: `local` (Mặc định – khuyến nghị cho cả nhóm)
- Chạy dự án bằng **VS Code Live Server** (hoặc HTTP server tĩnh bất kỳ).
- Lần gọi API đầu tiên sẽ đọc `db.json` qua `fetch()` và lưu vào `localStorage` (`melodedu_db_v1`).
- Mọi thay đổi CRUD đều được **giữ lại sau khi tải lại trang (F5)**.
- Muốn khôi phục dữ liệu gốc ban đầu: `await MelodEduAPI.resetDatabase()`.

### Chế độ 2: `rest` (Tùy chọn bổ sung – `json-server`)
Nếu máy thành viên **đã cài Node.js**, có thể chạy:
```bash
npx json-server --watch db.json --port 3000
```
Sau đó gọi cấu hình một lần ở đầu script mà **không phải sửa code các màn hình**:
```js
MelodEduAPI.configure({
  mode: 'rest',
  baseUrl: 'http://localhost:3000'
});
```
*(Ghi chú: Máy thực hiện TASK-29 chưa cài Node.js nên chế độ `rest` chưa được kiểm thử thực tế.)*

---

## 3. Tài khoản giả lập phục vụ kiểm thử

Tất cả đều là dữ liệu **giả lập** (đuôi `@melodedu.demo`):

| ID | Vai trò | Email | Mật khẩu giả lập (`demoPassword`) | Trạng thái |
|---|---|---|---|---|
| `usr-01` | `admin` | `admin@melodedu.demo` | `demo-password-admin` | `active` |
| `usr-02` | `teacher` | `linh.teacher@melodedu.demo` | `demo-password-teacher` | `active` |
| `usr-03` | `teacher` | `minh.teacher@melodedu.demo` | `demo-password-teacher` | `active` |
| `usr-04` | `student` | `minhanh.student@melodedu.demo` | `demo-password-student` | `active` |
| `usr-08` | `student` | `giabao.student@melodedu.demo` | `demo-password-student` | `locked` *(bị chặn đăng nhập)* |

---

## 4. Tóm tắt cấu trúc `db.json` và chuẩn trạng thái

11 collection: `users` (8), `levels` (5), `genres` (6), `classes` (5), `lessons` (6), `songs` (6), `sheetNotes` (6), `listeningExams` (5), `submissions` (7), `feedbacks` (5), `notifications` (6).

| Collection | Giá trị `status` hợp lệ | Lưu ý quan trọng |
|---|---|---|
| `users` | `active`, `locked` | API luôn xóa `demoPassword` trước khi trả về. |
| `levels`, `genres` | `active`, `inactive` | Kiểm tra trùng `code`. |
| `classes` | `active`, `archived` | Gắn `teacherId`, `levelId`. |
| `lessons`, `listeningExams` | `published`, `draft` | Gắn `levelId`, `authorId`/`createdBy`. |
| `songs` | `published`, `hidden` | `tempoBpm` trong khoảng `40–240`. |
| `submissions` | `pending`, `draft`, `graded` | **Chưa chấm = `null`**; **đã chấm 0 điểm = `0`**. Luôn kiểm tra `totalScore !== null` thay vì `if (totalScore)`. |
| `feedbacks` | `new`, `reviewed`, `resolved` | `rating` từ `1–5`. |
| `notifications` | *(dùng `isRead: boolean`)* | `type`: `info`, `warning`, `success`, `error`. |

Mọi hàm của `MelodEduAPI` trả về cùng định dạng:
```js
// Thành công
{ ok: true, data: ..., meta: { total, page, limit, totalPages, mode }, error: null }

// Thất bại
{ ok: false, data: null, meta: null, error: { code: 'VALIDATION_ERROR', message: '...', details: { ... } } }
```

---

## 5. Ví dụ tích hợp cho từng nhóm màn hình

### 5.1. SV1 – Khách & Học sinh
**Thư viện bài hát (`student-song-library.html`, `visitor-song-preview.html`):**
```js
const res = await MelodEduAPI.list('songs', {
  search: 'bình minh',
  filters: { status: 'published', levelId: 'lvl-01' },
  sortBy: 'title',
  page: 1,
  limit: 6
});
if (!res.ok) alert(res.error.message);
```

**Bàn phím piano Canvas & phát chuỗi từng bước (`student-note-piano.html`):**
```js
// Lấy danh sách phím quãng tám 4 (A S D F G H J K + phím đen W E T Y U)
const keys = MelodEduAudio.getKeyboardLayout();

// Phát một nốt khi nhấn chuột/phím
await MelodEduAudio.unlock();
const key = MelodEduAudio.findKeyByComputerKey(event.key);
if (key) MelodEduAudio.playNote(key.note, { duration: 0.55 });

// Phát chuỗi nốt từ db.json kèm callback tô sáng
const sheet = await MelodEduAPI.getById('sheetNotes', 'sht-01');
if (sheet.ok) {
  MelodEduAudio.playSequence(sheet.data.notes, {
    tempoBpm: sheet.data.tempoBpm,
    onStep: (index, noteObj) => console.log('Tô sáng bước:', index, noteObj.note),
    onComplete: () => console.log('Hoàn tất giai điệu')
  });
}
```

**Luyện nghe cao độ & nhịp 4/4 (`student-listening-test.html`):**
```js
const exam = await MelodEduAPI.getById('listeningExams', 'exm-01');
const q = exam.data.questions[1]; // ["C4", "E4"]
await MelodEduAudio.unlock();
MelodEduAudio.playInterval(q.notes, { mode: 'melodic', duration: 0.6, gap: 0.15 });

// Nộp bài luyện nghe (chưa chấm => điểm mặc định null)
await MelodEduAPI.create('submissions', {
  examId: 'exm-01',
  studentId: MelodEduAPI.getCurrentUser().id,
  classId: 'cls-01',
  answers: [{ questionId: 'q2', selectedOption: 'Quãng 3 trưởng' }],
  status: 'pending'
});
```

### 5.2. SV2 – Giáo viên & Xác thực
**Đăng nhập & phân quyền (`login.html`, `teacher-*.html`):**
```js
const loginRes = await MelodEduAPI.login(email, password);
if (!loginRes.ok) {
  // Có thể là INVALID_CREDENTIALS hoặc ACCOUNT_LOCKED
  showError(loginRes.error.message);
}

// Đầu trang teacher-*.html:
const guard = MelodEduAPI.requireRole(['teacher', 'admin'], {
  redirectToLogin: './login.html',
  redirectToForbidden: './403.html'
});
```

**Đăng ký công khai (`register.html`):**
```js
// API luôn tự ép role = 'student' và status = 'active'
const regRes = await MelodEduAPI.register({ fullName, email, password });
```

**Chấm điểm bài luyện nghe (`teacher-listening-grading.html`):**
```js
const res = await MelodEduAPI.update('submissions', 'sub-01', {
  status: 'graded',
  pitchScore: 4.0,
  rhythmScore: 3.5,
  gradedBy: 'usr-02',
  feedback: 'Cao độ khá chính xác; luyện giữ phách đều hơn.'
});
// API tự tính totalScore = 7.5 và gắn gradedAt
```

### 5.3. SV3 – Quản trị viên & Thông báo
**Quản lý người dùng / khóa tài khoản (`admin-user-management.html`):**
```js
const users = await MelodEduAPI.list('users', {
  search: 'Minh',
  filters: { role: 'student' }
});
await MelodEduAPI.update('users', 'usr-08', { status: 'active' }); // mở khóa
```

**Quản lý danh mục dùng chung (`admin-catalog-config.html`):**
```js
await MelodEduAPI.create('genres', { code: 'jazz', name: 'Jazz', description: '...', status: 'active' });
await MelodEduAPI.create('levels', { code: 'master', name: 'Chuyên sâu', order: 6, status: 'active' });
await MelodEduAPI.create('classes', { code: '12A', name: 'Lớp 12A', teacherId: 'usr-02', levelId: 'lvl-03', status: 'active' });
```

**Đánh dấu đã đọc thông báo (`notifications.html`):**
```js
await MelodEduAPI.update('notifications', 'ntf-01', { isRead: true });
```

---

## 6. Phân biệt mô phỏng client và bảo mật thực tế

| Nội dung | Trong MelodEdu (CSE122 – Mô phỏng) | Hệ thống Production thực tế |
|---|---|---|
| Lưu dữ liệu | `localStorage` / `db.json` trên máy người dùng | Cơ sở dữ liệu trên máy chủ (PostgreSQL/MySQL/MongoDB) |
| Mật khẩu | Trường `demoPassword` dạng văn bản giả lập (ẩn khi trả API) | Băm mật khẩu bằng `bcrypt` hoặc `Argon2` |
| Phiên đăng nhập | `sessionStorage` phía trình duyệt | JWT / Cookie `HttpOnly` + `Secure` do server cấp |
| Phân quyền | `requireRole()` kiểm tra ở client để điều hướng UI | Bắt buộc kiểm tra quyền tại middleware trên server |

---

## 7. Nhật ký sử dụng AI (phục vụ báo cáo CSE122)

| Giai đoạn | Công cụ AI sử dụng | Mục đích hỗ trợ | Cách sinh viên kiểm tra & chịu trách nhiệm |
|---|---|---|---|
| Phân tích & lập kế hoạch | AI Agent (Antigravity) | Đọc `docs/`, đối chiếu mockup `TASK-08/10/13/14`, đề xuất kiến trúc dual-mode | Rà soát kế hoạch, xác nhận phạm vi không chạm `TASK-28` |
| Giai đoạn 1 (`db.json`) | AI Agent (Antigravity) | Soạn dữ liệu mẫu 11 collection, kiểm tra khóa ngoại và quy ước `null` vs `0` | Chạy script kiểm tra cấu trúc JSON & khóa ngoại, tự đối chiếu mockup |
| Giai đoạn 2 (`js/api.js`) | AI Agent (Antigravity) | Xây dựng module CRUD, search/filter/pagination, validation, auth mô phỏng | Kiểm thử 22/22 test case trên Chrome headless và thử trên `pages/api-audio-demo.html` |
| Giai đoạn 3 (`js/audio.js`) | AI Agent (Antigravity) | Xây dựng module Web Audio (tần số, ADSR, quãng âm, chuỗi nốt, metronome) | Kiểm thử 27/27 test case trên Chrome headless; tự nghe âm thanh thực tế qua loa |
| Giai đoạn 4 (Demo & Docs) | AI Agent (Antigravity) | Tạo trang demo `pages/api-audio-demo.html` và tài liệu `docs/shared-api-guide.md` | Rà soát ví dụ code, chạy kiểm thử lưu bền sau tải lại trang, quay OBS minh chứng |

*(Lưu ý: Sinh viên cần cập nhật thêm kết quả tự kiểm thử loa thật, kiểm thử tay trên trình duyệt và đường dẫn video OBS khi hoàn thiện báo cáo môn học.)*
