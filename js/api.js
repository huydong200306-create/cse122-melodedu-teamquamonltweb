/**
 * MelodEdu - Shared Mock API Client (TASK-29)
 * ------------------------------------------------------------------
 * Kiến trúc dual-mode:
 *   1. mode: 'local' (MẶC ĐỊNH) - Đọc dữ liệu khởi tạo từ db.json qua
 *      fetch() (Live Server / HTTP server tĩnh) và lưu CRUD vào localStorage.
 *   2. mode: 'rest'  (TÙY CHỌN) - Gọi REST API qua json-server nếu máy
 *      thành viên đã cài Node.js (ví dụ: http://localhost:3000).
 *
 * LƯU Ý BẢO MẬT QUAN TRỌNG:
 *   - Đăng nhập, đăng ký và phân quyền trong tệp này CHỈ LÀ MÔ PHỎNG
 *     PHÍA CLIENT phục vụ học tập CSE122 (dữ liệu nằm trên trình duyệt).
 *   - KHÔNG được xem cơ chế này là bảo mật thực tế. Trong hệ thống thật,
 *     việc băm mật khẩu (bcrypt/Argon2), cấp token (JWT/cookie HttpOnly)
 *     và kiểm tra quyền truy cập bắt buộc phải thực hiện trên server.
 * ------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  const RESOURCES = [
    'users',
    'levels',
    'genres',
    'classes',
    'lessons',
    'songs',
    'sheetNotes',
    'listeningExams',
    'submissions',
    'feedbacks',
    'notifications'
  ];

  const ID_PREFIX = {
    users: 'usr',
    levels: 'lvl',
    genres: 'gen',
    classes: 'cls',
    lessons: 'les',
    songs: 'sng',
    sheetNotes: 'sht',
    listeningExams: 'exm',
    submissions: 'sub',
    feedbacks: 'fbk',
    notifications: 'ntf'
  };

  const DEFAULT_SEARCH_FIELDS = {
    users: ['fullName', 'email', 'id'],
    levels: ['name', 'code', 'description'],
    genres: ['name', 'code', 'description'],
    classes: ['name', 'code', 'description'],
    lessons: ['title', 'summary', 'topic'],
    songs: ['title', 'composer', 'description'],
    sheetNotes: ['title', 'songId'],
    listeningExams: ['title', 'description'],
    submissions: ['id', 'studentId', 'feedback'],
    feedbacks: ['senderName', 'senderEmail', 'subject', 'message'],
    notifications: ['title', 'message', 'userId']
  };

  const ENUMS = {
    userRole: ['admin', 'teacher', 'student'],
    userStatus: ['active', 'locked'],
    catalogStatus: ['active', 'inactive'],
    classStatus: ['active', 'archived'],
    lessonStatus: ['published', 'draft'],
    songStatus: ['published', 'hidden'],
    examStatus: ['published', 'draft'],
    submissionStatus: ['pending', 'draft', 'graded'],
    feedbackStatus: ['new', 'reviewed', 'resolved'],
    notificationType: ['info', 'warning', 'success', 'error']
  };

  function detectDefaultDbUrl() {
    if (typeof window === 'undefined' || !window.location) {
      return './db.json';
    }
    const path = window.location.pathname.replace(/\\/g, '/');
    return path.includes('/pages/') ? '../db.json' : './db.json';
  }

  const config = {
    mode: 'local',
    dbUrl: detectDefaultDbUrl(),
    baseUrl: 'http://localhost:3000',
    storageKey: 'melodedu_db_v1',
    sessionKey: 'melodedu_session_v1'
  };

  // Bộ nhớ dự phòng nếu môi trường không có localStorage/sessionStorage
  let memoryDb = null;
  let memorySession = null;

  // ------------------------------------------------------------------
  // Helper chuẩn hóa phản hồi & lỗi
  // ------------------------------------------------------------------
  function ok(data, meta) {
    return {
      ok: true,
      data: data,
      meta: meta || null,
      error: null
    };
  }

  function fail(code, message, details) {
    return {
      ok: false,
      data: null,
      meta: null,
      error: {
        code: code,
        message: message,
        details: details || null
      }
    };
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function assertResource(resource) {
    if (!RESOURCES.includes(resource)) {
      return fail(
        'UNKNOWN_RESOURCE',
        'Tài nguyên "' + resource + '" không tồn tại trong hệ thống.',
        { allowedResources: RESOURCES.slice() }
      );
    }
    return null;
  }

  function getInitials(fullName) {
    if (!fullName || typeof fullName !== 'string') return 'ME';
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function sanitizeUser(user) {
    if (!user) return null;
    const copy = deepClone(user);
    delete copy.demoPassword;
    return copy;
  }

  function sanitizeOutput(resource, data) {
    if (resource !== 'users') return data;
    if (Array.isArray(data)) return data.map(sanitizeUser);
    return sanitizeUser(data);
  }

  // ------------------------------------------------------------------
  // Quản lý lưu trữ cục bộ (localStorage & sessionStorage)
  // ------------------------------------------------------------------
  function readStorage(key) {
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      }
    } catch (err) {
      // Fallback sang memoryDb
    }
    return key === config.storageKey ? memoryDb : null;
  }

  function writeStorage(key, value) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, JSON.stringify(value));
        return;
      }
    } catch (err) {
      // Fallback sang memoryDb
    }
    if (key === config.storageKey) {
      memoryDb = deepClone(value);
    }
  }

  function readSession() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        const raw = sessionStorage.getItem(config.sessionKey);
        return raw ? JSON.parse(raw) : null;
      }
    } catch (err) {
      // Fallback sang memorySession
    }
    return memorySession;
  }

  function writeSession(user) {
    const clean = sanitizeUser(user);
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (clean) {
          sessionStorage.setItem(config.sessionKey, JSON.stringify(clean));
        } else {
          sessionStorage.removeItem(config.sessionKey);
        }
        return;
      }
    } catch (err) {
      // Fallback sang memorySession
    }
    memorySession = clean;
  }

  function emptyDatabase() {
    const db = {};
    RESOURCES.forEach(function (res) {
      db[res] = [];
    });
    return db;
  }

  async function fetchSeedFromDbJson() {
    const response = await fetch(config.dbUrl, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('Không tải được tệp dữ liệu ' + config.dbUrl + ' (HTTP ' + response.status + ').');
    }
    const seed = await response.json();
    const normalized = emptyDatabase();
    RESOURCES.forEach(function (res) {
      normalized[res] = Array.isArray(seed[res]) ? seed[res] : [];
    });
    return normalized;
  }

  async function ensureLocalDb() {
    const existing = readStorage(config.storageKey);
    if (existing && typeof existing === 'object') {
      RESOURCES.forEach(function (res) {
        if (!Array.isArray(existing[res])) existing[res] = [];
      });
      return existing;
    }
    const seeded = await fetchSeedFromDbJson();
    writeStorage(config.storageKey, seeded);
    return seeded;
  }

  function generateId(resource, list) {
    const prefix = ID_PREFIX[resource] || 'rec';
    let maxNum = 0;
    const regex = new RegExp('^' + prefix + '-(\\d+)$');
    list.forEach(function (item) {
      const match = item && typeof item.id === 'string' ? item.id.match(regex) : null;
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const next = String(maxNum + 1).padStart(2, '0');
    return prefix + '-' + next;
  }

  // ------------------------------------------------------------------
  // Validation schema theo từng resource
  // ------------------------------------------------------------------
  function validateForeignKey(db, field, targetResource, value, allowNull, errors) {
    if (value === undefined) return;
    if (value === null || value === '') {
      if (!allowNull) {
        errors[field] = 'Trường ' + field + ' là bắt buộc.';
      }
      return;
    }
    const exists = db[targetResource].some(function (item) {
      return item.id === value;
    });
    if (!exists) {
      errors[field] = 'Không tìm thấy bản ghi tham chiếu "' + value + '" trong ' + targetResource + '.';
    }
  }

  function validateRecord(resource, payload, options) {
    const isUpdate = Boolean(options && options.isUpdate);
    const currentId = options && options.currentId ? options.currentId : null;
    const db = options && options.db ? options.db : null;
    const errors = {};

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return fail('VALIDATION_ERROR', 'Dữ liệu gửi lên phải là một đối tượng JSON hợp lệ.', { body: 'Invalid object' });
    }

    function requireString(field, label) {
      const val = payload[field];
      if (!isUpdate || field in payload) {
        if (typeof val !== 'string' || !val.trim()) {
          errors[field] = label + ' không được để trống.';
        }
      }
    }

    function checkEnum(field, allowed, label) {
      if (field in payload && payload[field] !== undefined) {
        if (!allowed.includes(payload[field])) {
          errors[field] = label + ' không hợp lệ. Chỉ chấp nhận: ' + allowed.join(', ') + '.';
        }
      }
    }

    switch (resource) {
      case 'users':
        requireString('fullName', 'Họ tên');
        if (!isUpdate || 'email' in payload) {
          if (!isValidEmail(payload.email)) {
            errors.email = 'Email không đúng định dạng.';
          } else if (db) {
            const normEmail = payload.email.trim().toLowerCase();
            const dup = db.users.some(function (u) {
              return u.id !== currentId && u.email.toLowerCase() === normEmail;
            });
            if (dup) {
              return fail('DUPLICATE_EMAIL', 'Email "' + payload.email + '" đã tồn tại trong hệ thống.', {
                email: 'Email đã được sử dụng.'
              });
            }
          }
        }
        checkEnum('role', ENUMS.userRole, 'Vai trò');
        checkEnum('status', ENUMS.userStatus, 'Trạng thái người dùng');
        if (db) validateForeignKey(db, 'classId', 'classes', payload.classId, true, errors);
        break;

      case 'levels':
        requireString('name', 'Tên cấp độ');
        requireString('code', 'Mã cấp độ');
        checkEnum('status', ENUMS.catalogStatus, 'Trạng thái cấp độ');
        break;

      case 'genres':
        requireString('name', 'Tên thể loại');
        requireString('code', 'Mã thể loại');
        checkEnum('status', ENUMS.catalogStatus, 'Trạng thái thể loại');
        break;

      case 'classes':
        requireString('name', 'Tên lớp học');
        requireString('code', 'Mã lớp học');
        checkEnum('status', ENUMS.classStatus, 'Trạng thái lớp học');
        if (db) {
          validateForeignKey(db, 'teacherId', 'users', payload.teacherId, false, errors);
          validateForeignKey(db, 'levelId', 'levels', payload.levelId, false, errors);
        }
        break;

      case 'lessons':
        requireString('title', 'Tiêu đề bài học');
        checkEnum('status', ENUMS.lessonStatus, 'Trạng thái bài học');
        if ('durationMinutes' in payload && payload.durationMinutes !== undefined) {
          if (!isFiniteNumber(payload.durationMinutes) || payload.durationMinutes < 1) {
            errors.durationMinutes = 'Thời lượng bài học phải là số >= 1 phút.';
          }
        }
        if (db) {
          validateForeignKey(db, 'genreId', 'genres', payload.genreId, false, errors);
          validateForeignKey(db, 'levelId', 'levels', payload.levelId, false, errors);
          validateForeignKey(db, 'authorId', 'users', payload.authorId, false, errors);
        }
        break;

      case 'songs':
        requireString('title', 'Tên bài hát');
        checkEnum('status', ENUMS.songStatus, 'Trạng thái bài hát');
        if ('tempoBpm' in payload && payload.tempoBpm !== undefined) {
          if (!isFiniteNumber(payload.tempoBpm) || payload.tempoBpm < 40 || payload.tempoBpm > 240) {
            errors.tempoBpm = 'Tốc độ BPM phải nằm trong khoảng 40–240.';
          }
        }
        if (db) {
          validateForeignKey(db, 'genreId', 'genres', payload.genreId, false, errors);
          validateForeignKey(db, 'levelId', 'levels', payload.levelId, false, errors);
          validateForeignKey(db, 'authorId', 'users', payload.authorId, false, errors);
        }
        break;

      case 'sheetNotes':
        requireString('title', 'Tiêu đề bản nốt');
        if (!isUpdate || 'notes' in payload) {
          if (!Array.isArray(payload.notes) || payload.notes.length === 0) {
            errors.notes = 'Chuỗi nốt nhạc (notes) phải là mảng có ít nhất 1 nốt.';
          }
        }
        if (db) {
          validateForeignKey(db, 'songId', 'songs', payload.songId, false, errors);
          validateForeignKey(db, 'createdBy', 'users', payload.createdBy, false, errors);
        }
        break;

      case 'listeningExams':
        requireString('title', 'Tiêu đề bài luyện nghe');
        checkEnum('status', ENUMS.examStatus, 'Trạng thái đề luyện nghe');
        if ('questions' in payload && (!Array.isArray(payload.questions) || payload.questions.length === 0)) {
          errors.questions = 'Đề luyện nghe phải có ít nhất 1 câu hỏi.';
        }
        if (db) {
          validateForeignKey(db, 'classId', 'classes', payload.classId, false, errors);
          validateForeignKey(db, 'levelId', 'levels', payload.levelId, false, errors);
          validateForeignKey(db, 'createdBy', 'users', payload.createdBy, false, errors);
        }
        break;

      case 'submissions':
        checkEnum('status', ENUMS.submissionStatus, 'Trạng thái bài nộp');
        ['pitchScore', 'rhythmScore'].forEach(function (field) {
          if (field in payload && payload[field] !== null && payload[field] !== undefined) {
            if (!isFiniteNumber(payload[field]) || payload[field] < 0 || payload[field] > 5) {
              errors[field] = 'Điểm ' + field + ' phải là số trong khoảng 0–5 hoặc null (chưa chấm).';
            }
          }
        });
        if ('totalScore' in payload && payload.totalScore !== null && payload.totalScore !== undefined) {
          if (!isFiniteNumber(payload.totalScore) || payload.totalScore < 0 || payload.totalScore > 10) {
            errors.totalScore = 'Tổng điểm (totalScore) phải là số trong khoảng 0–10 hoặc null.';
          }
        }
        if (db) {
          validateForeignKey(db, 'examId', 'listeningExams', payload.examId, false, errors);
          validateForeignKey(db, 'studentId', 'users', payload.studentId, false, errors);
          validateForeignKey(db, 'classId', 'classes', payload.classId, false, errors);
          validateForeignKey(db, 'gradedBy', 'users', payload.gradedBy, true, errors);
        }
        break;

      case 'feedbacks':
        requireString('senderName', 'Tên người gửi');
        requireString('message', 'Nội dung góp ý');
        if (!isUpdate || 'senderEmail' in payload) {
          if (!isValidEmail(payload.senderEmail)) {
            errors.senderEmail = 'Email người gửi không đúng định dạng.';
          }
        }
        if ('rating' in payload && payload.rating !== undefined) {
          if (!isFiniteNumber(payload.rating) || payload.rating < 1 || payload.rating > 5) {
            errors.rating = 'Điểm đánh giá (rating) phải nằm trong khoảng 1–5.';
          }
        }
        checkEnum('status', ENUMS.feedbackStatus, 'Trạng thái phản hồi');
        if (db) {
          validateForeignKey(db, 'userId', 'users', payload.userId, true, errors);
          validateForeignKey(db, 'songId', 'songs', payload.songId, true, errors);
        }
        break;

      case 'notifications':
        requireString('title', 'Tiêu đề thông báo');
        requireString('message', 'Nội dung thông báo');
        checkEnum('type', ENUMS.notificationType, 'Loại thông báo');
        if (db) {
          validateForeignKey(db, 'userId', 'users', payload.userId, false, errors);
        }
        break;

      default:
        break;
    }

    if (db && (resource === 'levels' || resource === 'genres' || resource === 'classes')) {
      if (typeof payload.code === 'string' && payload.code.trim()) {
        const normCode = payload.code.trim().toLowerCase();
        const dupCode = db[resource].some(function (item) {
          return item.id !== currentId && typeof item.code === 'string' && item.code.toLowerCase() === normCode;
        });
        if (dupCode) {
          return fail('DUPLICATE_CODE', 'Mã "' + payload.code + '" đã tồn tại trong ' + resource + '.', {
            code: 'Mã đã được sử dụng.'
          });
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      return fail('VALIDATION_ERROR', 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại các trường thông tin.', errors);
    }

    return null;
  }

  // ------------------------------------------------------------------
  // Tìm kiếm, lọc, sắp xếp & phân trang dùng chung
  // ------------------------------------------------------------------
  function applyQuery(items, resource, options) {
    const opts = options || {};
    let result = items.slice();

    // Lọc chính xác theo object filters (hỗ trợ cả giá trị null)
    if (opts.filters && typeof opts.filters === 'object') {
      Object.keys(opts.filters).forEach(function (key) {
        const expected = opts.filters[key];
        if (expected === undefined || expected === 'all') return;
        result = result.filter(function (item) {
          return item[key] === expected;
        });
      });
    }

    // Tìm kiếm không phân biệt hoa thường
    if (typeof opts.search === 'string' && opts.search.trim()) {
      const keyword = opts.search.trim().toLowerCase();
      const fields = Array.isArray(opts.searchFields) && opts.searchFields.length > 0
        ? opts.searchFields
        : (DEFAULT_SEARCH_FIELDS[resource] || ['id']);

      result = result.filter(function (item) {
        return fields.some(function (field) {
          const val = item[field];
          return val !== null && val !== undefined && String(val).toLowerCase().includes(keyword);
        });
      });
    }

    // Sắp xếp
    if (opts.sortBy) {
      const field = opts.sortBy;
      const dir = String(opts.sortOrder || 'asc').toLowerCase() === 'desc' ? -1 : 1;
      result.sort(function (a, b) {
        const av = a[field];
        const bv = b[field];
        if (av === bv) return 0;
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * dir;
        }
        return String(av).localeCompare(String(bv), 'vi') * dir;
      });
    }

    const total = result.length;
    const limit = isFiniteNumber(opts.limit) && opts.limit > 0 ? Math.floor(opts.limit) : total || 10;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const page = isFiniteNumber(opts.page) && opts.page > 0 ? Math.floor(opts.page) : 1;
    const paginated = opts.limit ? result.slice((page - 1) * limit, page * limit) : result;

    return {
      items: paginated,
      meta: {
        total: total,
        page: page,
        limit: limit,
        totalPages: totalPages,
        mode: config.mode
      }
    };
  }

  // ------------------------------------------------------------------
  // Chuẩn hóa giá trị đặc biệt trước khi lưu (ví dụ điểm bài nộp)
  // ------------------------------------------------------------------
  function normalizeSubmissionScores(record) {
    const hasPitch = isFiniteNumber(record.pitchScore);
    const hasRhythm = isFiniteNumber(record.rhythmScore);

    if (record.status === 'pending') {
      record.pitchScore = null;
      record.rhythmScore = null;
      record.totalScore = null;
      record.gradedBy = null;
      record.gradedAt = null;
      return record;
    }

    if (hasPitch && hasRhythm) {
      record.totalScore = Math.round((record.pitchScore + record.rhythmScore) * 100) / 100;
    }
    if (record.status === 'graded' && !record.gradedAt) {
      record.gradedAt = nowIso();
    }
    return record;
  }

  // ------------------------------------------------------------------
  // REST mode helper (tùy chọn json-server)
  // ------------------------------------------------------------------
  async function restRequest(path, fetchOptions) {
    const url = config.baseUrl.replace(/\/$/, '') + path;
    const response = await fetch(url, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, fetchOptions || {}));
    if (response.status === 404) {
      return { notFound: true, data: null };
    }
    if (!response.ok) {
      throw new Error('REST API lỗi HTTP ' + response.status);
    }
    const text = await response.text();
    return { notFound: false, data: text ? JSON.parse(text) : null };
  }

  // ------------------------------------------------------------------
  // Public API: CRUD
  // ------------------------------------------------------------------
  async function list(resource, options) {
    const resErr = assertResource(resource);
    if (resErr) return resErr;

    try {
      let rawItems;
      if (config.mode === 'rest') {
        const res = await restRequest('/' + resource);
        rawItems = Array.isArray(res.data) ? res.data : [];
      } else {
        const db = await ensureLocalDb();
        rawItems = db[resource];
      }

      const queried = applyQuery(rawItems, resource, options);
      return ok(sanitizeOutput(resource, queried.items), queried.meta);
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể tải dữ liệu từ Mock API.');
    }
  }

  async function getById(resource, id) {
    const resErr = assertResource(resource);
    if (resErr) return resErr;

    try {
      let found = null;
      if (config.mode === 'rest') {
        const res = await restRequest('/' + resource + '/' + encodeURIComponent(id));
        if (!res.notFound) found = res.data;
      } else {
        const db = await ensureLocalDb();
        found = db[resource].find(function (item) {
          return item.id === id;
        }) || null;
      }

      if (!found) {
        return fail('NOT_FOUND', 'Không tìm thấy bản ghi "' + id + '" trong ' + resource + '.');
      }
      return ok(sanitizeOutput(resource, deepClone(found)), { mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể đọc chi tiết bản ghi.');
    }
  }

  async function create(resource, payload) {
    const resErr = assertResource(resource);
    if (resErr) return resErr;

    try {
      const db = config.mode === 'local' ? await ensureLocalDb() : null;
      const validationErr = validateRecord(resource, payload, { isUpdate: false, db: db });
      if (validationErr) return validationErr;

      const timestamp = nowIso();
      let record = Object.assign({}, deepClone(payload), {
        createdAt: timestamp,
        updatedAt: timestamp
      });

      if (resource === 'users') {
        record.email = record.email.trim().toLowerCase();
        record.role = record.role || 'student';
        record.status = record.status || 'active';
        record.classId = record.classId !== undefined ? record.classId : null;
        record.avatarInitials = record.avatarInitials || getInitials(record.fullName);
      }
      if (resource === 'submissions') {
        record.status = record.status || 'pending';
        if (!('pitchScore' in record)) record.pitchScore = null;
        if (!('rhythmScore' in record)) record.rhythmScore = null;
        if (!('totalScore' in record)) record.totalScore = null;
        if (!('gradedBy' in record)) record.gradedBy = null;
        if (!('gradedAt' in record)) record.gradedAt = null;
        if (!record.submittedAt) record.submittedAt = timestamp;
        record = normalizeSubmissionScores(record);
      }

      if (config.mode === 'rest') {
        const res = await restRequest('/' + resource, {
          method: 'POST',
          body: JSON.stringify(record)
        });
        return ok(sanitizeOutput(resource, res.data), { mode: config.mode });
      }

      record.id = generateId(resource, db[resource]);
      db[resource].push(record);
      writeStorage(config.storageKey, db);
      return ok(sanitizeOutput(resource, deepClone(record)), { mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể tạo bản ghi mới.');
    }
  }

  async function update(resource, id, payload) {
    const resErr = assertResource(resource);
    if (resErr) return resErr;

    try {
      const db = config.mode === 'local' ? await ensureLocalDb() : null;
      const validationErr = validateRecord(resource, payload, {
        isUpdate: true,
        currentId: id,
        db: db
      });
      if (validationErr) return validationErr;

      const patch = deepClone(payload);
      delete patch.id;
      delete patch.createdAt;
      patch.updatedAt = nowIso();

      if (resource === 'users' && typeof patch.email === 'string') {
        patch.email = patch.email.trim().toLowerCase();
      }

      if (config.mode === 'rest') {
        const res = await restRequest('/' + resource + '/' + encodeURIComponent(id), {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
        if (res.notFound) {
          return fail('NOT_FOUND', 'Không tìm thấy bản ghi "' + id + '" để cập nhật.');
        }
        return ok(sanitizeOutput(resource, res.data), { mode: config.mode });
      }

      const idx = db[resource].findIndex(function (item) {
        return item.id === id;
      });
      if (idx === -1) {
        return fail('NOT_FOUND', 'Không tìm thấy bản ghi "' + id + '" trong ' + resource + '.');
      }

      let updated = Object.assign({}, db[resource][idx], patch);
      if (resource === 'submissions') {
        updated = normalizeSubmissionScores(updated);
      }

      db[resource][idx] = updated;
      writeStorage(config.storageKey, db);
      return ok(sanitizeOutput(resource, deepClone(updated)), { mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể cập nhật bản ghi.');
    }
  }

  async function remove(resource, id) {
    const resErr = assertResource(resource);
    if (resErr) return resErr;

    try {
      if (config.mode === 'rest') {
        const res = await restRequest('/' + resource + '/' + encodeURIComponent(id), {
          method: 'DELETE'
        });
        if (res.notFound) {
          return fail('NOT_FOUND', 'Không tìm thấy bản ghi "' + id + '" để xóa.');
        }
        return ok({ deletedId: id }, { mode: config.mode });
      }

      const db = await ensureLocalDb();
      const idx = db[resource].findIndex(function (item) {
        return item.id === id;
      });
      if (idx === -1) {
        return fail('NOT_FOUND', 'Không tìm thấy bản ghi "' + id + '" trong ' + resource + '.');
      }
      db[resource].splice(idx, 1);
      writeStorage(config.storageKey, db);
      return ok({ deletedId: id }, { mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể xóa bản ghi.');
    }
  }

  // ------------------------------------------------------------------
  // Xác thực & phân quyền MÔ PHỎNG phía client
  // ------------------------------------------------------------------
  async function login(email, password) {
    if (!isValidEmail(email) || typeof password !== 'string' || !password.trim()) {
      return fail('VALIDATION_ERROR', 'Vui lòng nhập đầy đủ email hợp lệ và mật khẩu.', {
        email: !isValidEmail(email) ? 'Email không đúng định dạng.' : undefined,
        password: !password || !password.trim() ? 'Mật khẩu không được để trống.' : undefined
      });
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      let usersList = [];
      if (config.mode === 'rest') {
        const res = await restRequest('/users');
        usersList = Array.isArray(res.data) ? res.data : [];
      } else {
        const db = await ensureLocalDb();
        usersList = db.users;
      }

      const matched = usersList.find(function (u) {
        return u.email.toLowerCase() === normalizedEmail && u.demoPassword === password;
      });

      if (!matched) {
        return fail('INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác.');
      }

      if (matched.status === 'locked') {
        return fail('ACCOUNT_LOCKED', 'Tài khoản này đang bị tạm khóa. Vui lòng liên hệ quản trị viên.');
      }

      const safeUser = sanitizeUser(matched);
      writeSession(safeUser);
      return ok(safeUser, { simulatedAuth: true, mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể thực hiện đăng nhập mô phỏng.');
    }
  }

  async function register(payload) {
    if (!payload || typeof payload !== 'object') {
      return fail('VALIDATION_ERROR', 'Thông tin đăng ký không hợp lệ.');
    }
    const errors = {};
    if (typeof payload.fullName !== 'string' || !payload.fullName.trim()) {
      errors.fullName = 'Họ tên không được để trống.';
    }
    if (!isValidEmail(payload.email)) {
      errors.email = 'Email không đúng định dạng.';
    }
    if (typeof payload.password !== 'string' || payload.password.length < 6) {
      errors.password = 'Mật khẩu mô phỏng phải có ít nhất 6 ký tự.';
    }
    if (Object.keys(errors).length > 0) {
      return fail('VALIDATION_ERROR', 'Vui lòng kiểm tra lại thông tin đăng ký.', errors);
    }

    // CHỐT BẢO MẬT MÔ PHỎNG: Đăng ký công khai LUÔN ép role = 'student' & status = 'active'
    const newUserPayload = {
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      demoPassword: payload.password,
      role: 'student',
      status: 'active',
      classId: payload.classId || null,
      phone: payload.phone || '',
      bio: 'Tài khoản học sinh mới đăng ký qua biểu mẫu công khai.',
      preferences: {
        volume: 0.7,
        theme: 'light',
        emailNotifications: true
      }
    };

    const result = await create('users', newUserPayload);
    if (!result.ok) return result;

    if (payload.autoLogin) {
      writeSession(result.data);
    }
    return ok(result.data, { simulatedAuth: true, assignedRole: 'student', mode: config.mode });
  }

  function logout() {
    writeSession(null);
    return ok({ loggedOut: true });
  }

  function getCurrentUser() {
    return readSession();
  }

  function hasRole(allowedRoles) {
    const user = getCurrentUser();
    if (!user) return false;
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    return roles.includes(user.role);
  }

  function requireRole(allowedRoles, options) {
    const opts = options || {};
    const user = getCurrentUser();
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!user) {
      if (opts.redirectToLogin && typeof window !== 'undefined') {
        window.location.href = opts.redirectToLogin;
      }
      return fail('UNAUTHORIZED', 'Bạn cần đăng nhập để truy cập chức năng này.');
    }

    if (!roles.includes(user.role)) {
      if (opts.redirectToForbidden && typeof window !== 'undefined') {
        window.location.href = opts.redirectToForbidden;
      }
      return fail('FORBIDDEN', 'Vai trò "' + user.role + '" không có quyền truy cập chức năng này.', {
        requiredRoles: roles
      });
    }

    return ok(user, { simulatedAuth: true });
  }

  // ------------------------------------------------------------------
  // Cấu hình & tiện ích quản trị dữ liệu cục bộ
  // ------------------------------------------------------------------
  function configure(options) {
    if (options && typeof options === 'object') {
      if (options.mode === 'local' || options.mode === 'rest') {
        config.mode = options.mode;
      }
      if (typeof options.baseUrl === 'string') config.baseUrl = options.baseUrl;
      if (typeof options.dbUrl === 'string') config.dbUrl = options.dbUrl;
      if (typeof options.storageKey === 'string') config.storageKey = options.storageKey;
      if (typeof options.sessionKey === 'string') config.sessionKey = options.sessionKey;
    }
    return Object.assign({}, config);
  }

  async function resetDatabase() {
    if (config.mode === 'rest') {
      return fail('UNSUPPORTED_IN_REST', 'Chế độ REST (json-server) quản lý trực tiếp tệp db.json trên máy chủ.');
    }
    try {
      const fresh = await fetchSeedFromDbJson();
      writeStorage(config.storageKey, fresh);
      return ok({ reset: true, resources: RESOURCES.slice() }, { mode: config.mode });
    } catch (err) {
      return fail('NETWORK_ERROR', err.message || 'Không thể khôi phục dữ liệu mẫu từ db.json.');
    }
  }

  const api = {
    RESOURCES: RESOURCES,
    ENUMS: ENUMS,
    configure: configure,
    getConfig: function () { return Object.assign({}, config); },
    resetDatabase: resetDatabase,
    list: list,
    getById: getById,
    create: create,
    update: update,
    remove: remove,
    login: login,
    register: register,
    logout: logout,
    getCurrentUser: getCurrentUser,
    hasRole: hasRole,
    requireRole: requireRole
  };

  // Expose cho trình duyệt thuần (Live Server) & CommonJS nếu cần test
  global.MelodEduAPI = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
