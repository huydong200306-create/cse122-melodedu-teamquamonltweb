/**
 * MelodEdu – Teacher Dashboard (TASK-11)
 * Classic script (IIFE), chống XSS bằng textContent.
 */
(function () {
  'use strict';

  function $(id) {
    return document.getElementById(id);
  }

  function toast(type, title, message) {
    if (window.MelodEduUI && typeof window.MelodEduUI.toast === 'function') {
      window.MelodEduUI.toast({ type: type, title: title, message: message });
    }
  }

  function updateTeacherIdentity(user) {
    if (!user) return;
    if ($('teacher-avatar')) $('teacher-avatar').textContent = user.avatarInitials || 'GV';
    if ($('teacher-name')) $('teacher-name').textContent = user.fullName || 'Giáo viên';
    if ($('dashboard-greeting')) $('dashboard-greeting').textContent = 'Chào ' + user.fullName + '!';
  }

  function checkTeacherAccess() {
    if (!window.MelodEduAPI) return false;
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

  function findById(list, id) {
    return list.find(function (item) { return item.id === id; }) || null;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return String(d.getDate()).padStart(2, '0') + '/' +
      String(d.getMonth() + 1).padStart(2, '0') + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0');
  }

  function setSectionState(prefix, mode) {
    var loadEl = $(prefix + '-loading');
    var emptyEl = $(prefix + '-empty');
    var contentEl = $(prefix + '-list') || $(prefix + '-wrap');
    if (loadEl) loadEl.hidden = mode !== 'loading';
    if (emptyEl) emptyEl.hidden = mode !== 'empty';
    if (contentEl) contentEl.hidden = mode !== 'ready';
  }

  async function loadDashboard() {
    $('dash-error').hidden = true;
    setSectionState('dash-pending', 'loading');
    setSectionState('dash-classes', 'loading');

    try {
      var results = await Promise.all([
        window.MelodEduAPI.list('classes'),
        window.MelodEduAPI.list('lessons'),
        window.MelodEduAPI.list('songs'),
        window.MelodEduAPI.list('submissions', { sortBy: 'submittedAt', sortOrder: 'desc' }),
        window.MelodEduAPI.list('users'),
        window.MelodEduAPI.list('listeningExams')
      ]);

      var firstErr = results.find(function (r) { return !r.ok; });
      if (firstErr) {
        $('dash-error-msg').textContent = firstErr.error.message;
        $('dash-error').hidden = false;
        setSectionState('dash-pending', 'empty');
        setSectionState('dash-classes', 'empty');
        return;
      }

      var classes = results[0].data;
      var lessons = results[1].data;
      var songs = results[2].data;
      var submissions = results[3].data;
      var users = results[4].data;
      var exams = results[5].data;

      var activeClasses = classes.filter(function (c) { return c.status === 'active'; });
      var draftLessons = lessons.filter(function (l) { return l.status === 'draft'; });
      var publishedSongs = songs.filter(function (s) { return s.status === 'published'; });
      var pendingSubs = submissions.filter(function (s) { return s.status === 'pending'; });

      $('kpi-classes').textContent = String(activeClasses.length);
      $('kpi-classes-meta').textContent = classes.length + ' lớp trong hệ thống';
      $('kpi-lessons').textContent = String(lessons.length);
      $('kpi-lessons-meta').textContent = draftLessons.length + ' bản nháp';
      $('kpi-songs').textContent = String(songs.length);
      $('kpi-songs-meta').textContent = publishedSongs.length + ' công khai';
      $('kpi-pending').textContent = String(pendingSubs.length);

      // Render danh sách bài nộp chờ chấm gần nhất
      var pendingBox = $('dash-pending-list');
      pendingBox.textContent = '';

      if (pendingSubs.length === 0) {
        setSectionState('dash-pending', 'empty');
      } else {
        pendingSubs.slice(0, 5).forEach(function (sub) {
          var student = findById(users, sub.studentId);
          var exam = findById(exams, sub.examId);
          var cls = findById(classes, sub.classId);

          var row = document.createElement('div');
          row.className = 'ta-pending-item';

          var info = document.createElement('div');
          info.className = 'ta-pending-item__info';

          var title = document.createElement('span');
          title.className = 'ta-pending-item__title';
          title.textContent = (student ? student.fullName : sub.studentId) + ' · ' + (exam ? exam.title.split('–')[0].trim() : sub.examId);

          var meta = document.createElement('span');
          meta.className = 'ta-pending-item__meta';
          meta.textContent = (cls ? cls.name : sub.classId) + ' · Nộp lúc ' + formatDateTime(sub.submittedAt);

          info.appendChild(title);
          info.appendChild(meta);

          var link = document.createElement('a');
          link.className = 'btn btn--primary btn--sm';
          link.href = './teacher-listening-grading.html';
          link.textContent = 'Chấm ngay';

          row.appendChild(info);
          row.appendChild(link);
          pendingBox.appendChild(row);
        });
        setSectionState('dash-pending', 'ready');
      }

      // Render bảng lớp đang giảng dạy
      var tbody = $('dash-classes-tbody');
      tbody.textContent = '';
      $('classes-count-label').textContent = classes.length + ' lớp';

      if (classes.length === 0) {
        setSectionState('dash-classes', 'empty');
      } else {
        classes.forEach(function (cls) {
          var tr = document.createElement('tr');
          var pendingInClass = pendingSubs.filter(function (s) { return s.classId === cls.id; }).length;

          var tdName = document.createElement('td');
          tdName.setAttribute('data-label', 'Lớp');
          var strong = document.createElement('strong');
          strong.textContent = cls.name;
          tdName.appendChild(strong);
          tr.appendChild(tdName);

          var tdCode = document.createElement('td');
          tdCode.setAttribute('data-label', 'Mã lớp');
          tdCode.textContent = cls.code || cls.id;
          tr.appendChild(tdCode);

          var tdStatus = document.createElement('td');
          tdStatus.setAttribute('data-label', 'Trạng thái');
          var badge = document.createElement('span');
          badge.className = 'badge ' + (cls.status === 'active' ? 'badge--success' : 'badge--neutral');
          badge.textContent = cls.status === 'active' ? 'Đang dạy' : 'Đã lưu trữ';
          tdStatus.appendChild(badge);
          tr.appendChild(tdStatus);

          var tdPending = document.createElement('td');
          tdPending.setAttribute('data-label', 'Bài nộp chờ chấm');
          tdPending.textContent = String(pendingInClass);
          tr.appendChild(tdPending);

          var tdAction = document.createElement('td');
          tdAction.setAttribute('data-label', 'Thao tác');
          var a = document.createElement('a');
          a.className = 'btn btn--xs btn--soft';
          a.href = './teacher-class-analysis.html';
          a.textContent = 'Phân tích';
          tdAction.appendChild(a);
          tr.appendChild(tdAction);

          tbody.appendChild(tr);
        });
        setSectionState('dash-classes', 'ready');
      }
    } catch (err) {
      $('dash-error-msg').textContent = 'Không thể kết nối Mock API để tải tổng quan.';
      $('dash-error').hidden = false;
      setSectionState('dash-pending', 'empty');
      setSectionState('dash-classes', 'empty');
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

    $('btn-retry-dash').addEventListener('click', loadDashboard);
    loadDashboard();
  });
})();
