/**
 * MelodEdu – Teacher Theory Management (TASK-12)
 * Classic script (IIFE), chống XSS bằng textContent.
 */
(function () {
  'use strict';

  var TOPIC_BADGE_MAP = {
    'Đọc nốt': 'badge--purple',
    'Nhịp điệu': 'badge--warning',
    'Luyện nghe': 'badge--success',
    'Hòa âm': 'badge--danger',
    'Bàn phím': 'badge--neutral'
  };

  var state = {
    lessons: [],
    levels: [],
    genres: [],
    editingId: ''
  };

  function $(id) {
    return document.getElementById(id);
  }

  function toast(type, title, message) {
    if (window.MelodEduUI && typeof window.MelodEduUI.toast === 'function') {
      window.MelodEduUI.toast({ type: type, title: title, message: message });
    }
  }

  async function askConfirm(options) {
    if (window.MelodEduUI && typeof window.MelodEduUI.confirm === 'function') {
      return window.MelodEduUI.confirm(options);
    }
    return window.confirm(options.message || 'Xác nhận thao tác?');
  }

  function setButtonLoading(btn, isLoading) {
    if (!btn) return;
    if (window.MelodEduUI && typeof window.MelodEduUI.setButtonLoading === 'function') {
      window.MelodEduUI.setButtonLoading(btn, isLoading);
    } else {
      btn.disabled = Boolean(isLoading);
    }
  }

  function setFieldError(inputEl, errorEl, msg) {
    if (!inputEl || !errorEl) return;
    if (msg) {
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
      errorEl.textContent = msg;
      errorEl.hidden = false;
    } else {
      inputEl.classList.remove('is-invalid');
      inputEl.removeAttribute('aria-invalid');
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function updateTeacherIdentity(user) {
    var avatar = $('teacher-avatar');
    var name = $('teacher-name');
    if (!user) return;
    if (avatar) avatar.textContent = user.avatarInitials || 'GV';
    if (name) name.textContent = user.fullName || 'Giáo viên';
  }

  function checkTeacherAccess() {
    if (!window.MelodEduAPI) return;
    var user = window.MelodEduAPI.getCurrentUser();
    var banner = $('auth-preview-banner');

    if (user && user.role === 'student') {
      window.location.href = './403.html';
      return false;
    }
    if (!user) {
      if (banner) banner.hidden = false;
    } else {
      if (banner) banner.hidden = true;
      updateTeacherIdentity(user);
    }
    return true;
  }

  function getCurrentAuthorId() {
    var user = window.MelodEduAPI ? window.MelodEduAPI.getCurrentUser() : null;
    if (user && (user.role === 'teacher' || user.role === 'admin')) return user.id;
    return 'usr-02';
  }

  function findNameById(list, id, fallback) {
    var found = list.find(function (item) { return item.id === id; });
    return found ? found.name : (fallback || id);
  }

  function populateSelect(selectEl, items, includeAllLabel) {
    if (!selectEl) return;
    selectEl.textContent = '';
    if (includeAllLabel) {
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = includeAllLabel;
      selectEl.appendChild(allOpt);
    }
    items.forEach(function (item) {
      var opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.name;
      selectEl.appendChild(opt);
    });
  }

  function setViewState(mode, message) {
    $('lesson-loading').hidden = mode !== 'loading';
    $('lesson-error').hidden = mode !== 'error';
    $('lesson-empty').hidden = mode !== 'empty';
    $('lesson-table-wrap').hidden = mode !== 'table';
    if (mode === 'error' && message) {
      $('lesson-error-msg').textContent = message;
    }
  }

  function renderStats(allLessons) {
    var published = allLessons.filter(function (l) { return l.status === 'published'; }).length;
    var draft = allLessons.filter(function (l) { return l.status === 'draft'; }).length;
    var topics = {};
    allLessons.forEach(function (l) {
      if (l.topic) topics[l.topic] = true;
    });
    $('stat-total-lessons').textContent = String(allLessons.length);
    $('stat-topics-meta').textContent = Object.keys(topics).length + ' chủ đề';
    $('stat-published-lessons').textContent = String(published);
    $('stat-draft-lessons').textContent = String(draft);
  }

  function createActionButton(label, cls, onClick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--xs ' + cls;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderLessonsTable() {
    var keyword = ($('lesson-search').value || '').trim().toLowerCase();
    var levelFilter = $('lesson-filter-level').value;
    var statusFilter = $('lesson-filter-status').value;

    var filtered = state.lessons.filter(function (lesson) {
      if (levelFilter !== 'all' && lesson.levelId !== levelFilter) return false;
      if (statusFilter !== 'all' && lesson.status !== statusFilter) return false;
      if (keyword) {
        var title = String(lesson.title || '').toLowerCase();
        var topic = String(lesson.topic || '').toLowerCase();
        if (!title.includes(keyword) && !topic.includes(keyword)) return false;
      }
      return true;
    });

    $('lesson-count-label').textContent = filtered.length + ' bản ghi';

    if (filtered.length === 0) {
      setViewState('empty');
      return;
    }

    var tbody = $('lesson-tbody');
    tbody.textContent = '';

    filtered.forEach(function (lesson) {
      var tr = document.createElement('tr');
      if (state.editingId === lesson.id) {
        tr.classList.add('teacher-row-selected');
      }

      var tdTitle = document.createElement('td');
      tdTitle.setAttribute('data-label', 'Bài giảng');
      var titleStrong = document.createElement('strong');
      titleStrong.textContent = lesson.title;
      tdTitle.appendChild(titleStrong);
      tr.appendChild(tdTitle);

      var tdTopic = document.createElement('td');
      tdTopic.setAttribute('data-label', 'Chủ đề');
      var topicBadge = document.createElement('span');
      topicBadge.className = 'badge ' + (TOPIC_BADGE_MAP[lesson.topic] || 'badge--neutral');
      topicBadge.textContent = lesson.topic || 'Nhạc lý';
      tdTopic.appendChild(topicBadge);
      tr.appendChild(tdTopic);

      var tdLevel = document.createElement('td');
      tdLevel.setAttribute('data-label', 'Cấp độ');
      tdLevel.textContent = findNameById(state.levels, lesson.levelId, 'Cơ bản');
      tr.appendChild(tdLevel);

      var tdDuration = document.createElement('td');
      tdDuration.setAttribute('data-label', 'Thời lượng');
      tdDuration.textContent = (lesson.durationMinutes || 0) + ' phút';
      tr.appendChild(tdDuration);

      var tdStatus = document.createElement('td');
      tdStatus.setAttribute('data-label', 'Trạng thái');
      var statusBadge = document.createElement('span');
      var isPub = lesson.status === 'published';
      statusBadge.className = 'badge ' + (isPub ? 'badge--success' : 'badge--neutral');
      statusBadge.textContent = isPub ? 'Đã xuất bản' : 'Bản nháp';
      tdStatus.appendChild(statusBadge);
      tr.appendChild(tdStatus);

      var tdActions = document.createElement('td');
      tdActions.setAttribute('data-label', 'Thao tác');
      var actions = document.createElement('div');
      actions.className = 'table__actions';

      actions.appendChild(createActionButton('Sửa', 'btn--soft', function () {
        fillForm(lesson);
      }));
      actions.appendChild(createActionButton(isPub ? 'Chuyển nháp' : 'Xuất bản', 'btn--outline', function () {
        toggleLessonStatus(lesson);
      }));
      actions.appendChild(createActionButton('Xóa', 'btn--danger-soft', function () {
        deleteLesson(lesson);
      }));

      tdActions.appendChild(actions);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });

    setViewState('table');
  }

  function clearFormErrors() {
    setFieldError($('lesson-title'), $('lesson-title-error'), '');
    setFieldError($('lesson-duration'), $('lesson-duration-error'), '');
    setFieldError($('lesson-level'), $('lesson-level-error'), '');
    setFieldError($('lesson-genre'), $('lesson-genre-error'), '');
    setFieldError($('lesson-content'), $('lesson-content-error'), '');
  }

  function resetForm() {
    state.editingId = '';
    $('lesson-id').value = '';
    $('lesson-title').value = '';
    $('lesson-topic').value = 'Đọc nốt';
    $('lesson-duration').value = '20';
    $('lesson-summary').value = '';
    $('lesson-content').value = '';
    $('lesson-status').value = 'draft';
    if (state.levels.length > 0) $('lesson-level').value = state.levels[0].id;
    if (state.genres.length > 0) $('lesson-genre').value = state.genres[0].id;
    $('lesson-form-title').textContent = 'Soạn bài giảng mới';
    $('lesson-mode-badge').textContent = 'Thêm mới';
    $('btn-save-lesson').textContent = 'Lưu bài giảng';
    clearFormErrors();
    renderLessonsTable();
  }

  function fillForm(lesson) {
    state.editingId = lesson.id;
    $('lesson-id').value = lesson.id;
    $('lesson-title').value = lesson.title || '';
    $('lesson-topic').value = lesson.topic || 'Đọc nốt';
    $('lesson-duration').value = String(lesson.durationMinutes || 20);
    $('lesson-level').value = lesson.levelId || '';
    $('lesson-genre').value = lesson.genreId || '';
    $('lesson-summary').value = lesson.summary || '';
    $('lesson-content').value = lesson.content || '';
    $('lesson-status').value = lesson.status || 'draft';
    $('lesson-form-title').textContent = 'Chỉnh sửa: ' + lesson.id;
    $('lesson-mode-badge').textContent = 'Đang sửa';
    $('btn-save-lesson').textContent = 'Cập nhật bài giảng';
    clearFormErrors();
    renderLessonsTable();
    $('lesson-title').focus();
  }

  async function toggleLessonStatus(lesson) {
    var nextStatus = lesson.status === 'published' ? 'draft' : 'published';
    var nextLabel = nextStatus === 'published' ? 'Xuất bản' : 'Chuyển về Bản nháp';
    var confirmed = await askConfirm({
      title: nextLabel + ' bài giảng?',
      message: 'Bạn có chắc muốn chuyển "' + lesson.title + '" sang trạng thái ' + (nextStatus === 'published' ? 'Đã xuất bản' : 'Bản nháp') + '?',
      confirmText: nextLabel,
      cancelText: 'Hủy'
    });
    if (!confirmed) return;

    var res = await window.MelodEduAPI.update('lessons', lesson.id, { status: nextStatus });
    if (!res.ok) {
      toast('danger', 'Cập nhật thất bại', res.error.message);
      return;
    }
    toast('success', 'Đã cập nhật trạng thái', lesson.title + ' → ' + (nextStatus === 'published' ? 'Đã xuất bản' : 'Bản nháp'));
    await loadData();
  }

  async function deleteLesson(lesson) {
    var confirmed = await askConfirm({
      title: 'Xóa bài giảng?',
      message: 'Bạn chắc chắn muốn xóa bài giảng "' + lesson.title + '"?',
      confirmText: 'Xóa bài giảng',
      cancelText: 'Hủy',
      danger: true
    });
    if (!confirmed) return;

    var res = await window.MelodEduAPI.remove('lessons', lesson.id);
    if (!res.ok) {
      toast('danger', 'Xóa thất bại', res.error.message);
      return;
    }
    if (state.editingId === lesson.id) resetForm();
    toast('success', 'Đã xóa bài giảng', 'Đã xóa "' + lesson.title + '".');
    await loadData();
  }

  async function loadData() {
    setViewState('loading');
    try {
      var results = await Promise.all([
        window.MelodEduAPI.list('levels'),
        window.MelodEduAPI.list('genres'),
        window.MelodEduAPI.list('lessons', { sortBy: 'createdAt', sortOrder: 'desc' })
      ]);

      if (!results[0].ok || !results[1].ok || !results[2].ok) {
        var firstErr = results.find(function (r) { return !r.ok; });
        setViewState('error', firstErr.error.message);
        return;
      }

      state.levels = results[0].data;
      state.genres = results[1].data;
      state.lessons = results[2].data;

      var prevFilterLevel = $('lesson-filter-level').value;
      populateSelect($('lesson-filter-level'), state.levels, 'Tất cả cấp độ');
      $('lesson-filter-level').value = prevFilterLevel || 'all';

      var prevLevel = $('lesson-level').value;
      var prevGenre = $('lesson-genre').value;
      populateSelect($('lesson-level'), state.levels);
      populateSelect($('lesson-genre'), state.genres);
      if (prevLevel) $('lesson-level').value = prevLevel;
      if (prevGenre) $('lesson-genre').value = prevGenre;

      renderStats(state.lessons);
      renderLessonsTable();
    } catch (err) {
      setViewState('error', 'Không thể kết nối Mock API để tải bài giảng.');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    var title = $('lesson-title').value.trim();
    var duration = Number($('lesson-duration').value);
    var levelId = $('lesson-level').value;
    var genreId = $('lesson-genre').value;
    var content = $('lesson-content').value.trim();
    var hasError = false;

    if (!title) {
      setFieldError($('lesson-title'), $('lesson-title-error'), 'Vui lòng nhập tên bài giảng.');
      hasError = true;
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > 180) {
      setFieldError($('lesson-duration'), $('lesson-duration-error'), 'Thời lượng phải nằm trong khoảng 1–180 phút.');
      hasError = true;
    }
    if (!levelId) {
      setFieldError($('lesson-level'), $('lesson-level-error'), 'Vui lòng chọn cấp độ.');
      hasError = true;
    }
    if (!genreId) {
      setFieldError($('lesson-genre'), $('lesson-genre-error'), 'Vui lòng chọn thể loại.');
      hasError = true;
    }
    if (!content) {
      setFieldError($('lesson-content'), $('lesson-content-error'), 'Vui lòng nhập nội dung bài giảng.');
      hasError = true;
    }
    if (hasError) return;

    var payload = {
      title: title,
      topic: $('lesson-topic').value,
      durationMinutes: duration,
      levelId: levelId,
      genreId: genreId,
      summary: $('lesson-summary').value.trim() || title,
      content: content,
      status: $('lesson-status').value,
      authorId: getCurrentAuthorId()
    };

    var submitBtn = $('btn-save-lesson');
    setButtonLoading(submitBtn, true);

    try {
      var res = state.editingId
        ? await window.MelodEduAPI.update('lessons', state.editingId, payload)
        : await window.MelodEduAPI.create('lessons', payload);

      if (!res.ok) {
        toast('danger', 'Lưu thất bại', res.error.message);
        return;
      }

      toast('success', state.editingId ? 'Đã cập nhật bài giảng' : 'Đã tạo bài giảng mới', res.data.title);
      resetForm();
      await loadData();
    } finally {
      setButtonLoading(submitBtn, false);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!checkTeacherAccess()) return;

    $('btn-quick-teacher-login').addEventListener('click', async function () {
      var res = await window.MelodEduAPI.login('linh.teacher@melodedu.demo', 'demo-password-teacher');
      if (res.ok) {
        $('auth-preview-banner').hidden = true;
        updateTeacherIdentity(res.data);
        toast('success', 'Đã kích hoạt phiên Giáo viên', 'Xin chào ' + res.data.fullName + '!');
      } else {
        toast('danger', 'Đăng nhập thất bại', res.error.message);
      }
    });

    $('btn-new-lesson').addEventListener('click', function () {
      resetForm();
      $('lesson-title').focus();
    });
    $('btn-cancel-lesson').addEventListener('click', resetForm);
    $('btn-retry-lessons').addEventListener('click', loadData);
    $('btn-clear-lesson-filters').addEventListener('click', function () {
      $('lesson-search').value = '';
      $('lesson-filter-level').value = 'all';
      $('lesson-filter-status').value = 'all';
      renderLessonsTable();
    });

    $('lesson-search').addEventListener('input', renderLessonsTable);
    $('lesson-filter-level').addEventListener('change', renderLessonsTable);
    $('lesson-filter-status').addEventListener('change', renderLessonsTable);
    $('lesson-form').addEventListener('submit', handleSubmit);

    loadData();
  });
})();
