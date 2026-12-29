/**
 * MelodEdu – Teacher Class Analysis (TASK-15)
 * Classic script (IIFE), chống XSS bằng textContent.
 * Chỉ tính thống kê trên bài status === "graded" && totalScore !== null.
 */
(function () {
  'use strict';

  var BUCKETS = [
    { key: 'excellent', label: 'Giỏi', range: '>= 8.0', badge: 'badge--success', match: function (s) { return s >= 8; } },
    { key: 'good', label: 'Khá', range: '6.5 – 7.9', badge: 'badge--purple', match: function (s) { return s >= 6.5 && s < 8; } },
    { key: 'average', label: 'Trung bình', range: '5.0 – 6.4', badge: 'badge--warning', match: function (s) { return s >= 5 && s < 6.5; } },
    { key: 'needs_help', label: 'Cần luyện thêm', range: '< 5.0', badge: 'badge--danger', match: function (s) { return s < 5; } }
  ];

  var state = {
    submissions: [],
    users: [],
    classes: [],
    selectedBucket: ''
  };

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

  function getBucket(score) {
    return BUCKETS.find(function (b) { return b.match(score); }) || BUCKETS[BUCKETS.length - 1];
  }

  function formatNumber(val, suffix) {
    return String(val).replace('.', ',') + (suffix || '');
  }

  function setTableState(mode) {
    $('analysis-loading').hidden = mode !== 'loading';
    $('analysis-empty').hidden = mode !== 'empty';
    $('analysis-table-wrap').hidden = mode !== 'table';
  }

  function getScopedGradedSubmissions() {
    var classFilter = $('analysis-filter-class').value;
    var keyword = ($('analysis-search').value || '').trim().toLowerCase();

    return state.submissions.filter(function (sub) {
      // QUY TẮC QUAN TRỌNG: Chỉ tính bài đã chấm và có điểm số (loại null, giữ nguyên 0)
      if (sub.status !== 'graded' || sub.totalScore === null || sub.totalScore === undefined) {
        return false;
      }
      if (classFilter !== 'all' && sub.classId !== classFilter) return false;
      if (keyword) {
        var student = findById(state.users, sub.studentId);
        var name = student ? student.fullName.toLowerCase() : '';
        if (!name.includes(keyword)) return false;
      }
      return true;
    });
  }

  function renderAverages(graded) {
    if (graded.length === 0) {
      $('avg-pitch').textContent = '--';
      $('avg-rhythm').textContent = '--';
      $('avg-total').textContent = '--';
      $('avg-graded-count').textContent = '0 bài đã chấm';
      return;
    }

    var pitchSum = 0;
    var pitchCount = 0;
    var rhythmSum = 0;
    var rhythmCount = 0;
    var totalSum = 0;

    graded.forEach(function (s) {
      if (typeof s.pitchScore === 'number') {
        pitchSum += s.pitchScore;
        pitchCount += 1;
      }
      if (typeof s.rhythmScore === 'number') {
        rhythmSum += s.rhythmScore;
        rhythmCount += 1;
      }
      totalSum += s.totalScore;
    });

    $('avg-pitch').textContent = pitchCount > 0 ? formatNumber(Math.round((pitchSum / pitchCount) * 10) / 10, '/5') : '--';
    $('avg-rhythm').textContent = rhythmCount > 0 ? formatNumber(Math.round((rhythmSum / rhythmCount) * 10) / 10, '/5') : '--';
    $('avg-total').textContent = formatNumber(Math.round((totalSum / graded.length) * 10) / 10, '/10');
    $('avg-graded-count').textContent = 'Tính trên ' + graded.length + ' bài đã chấm';
  }

  function renderChart(graded) {
    var counts = {};
    BUCKETS.forEach(function (b) { counts[b.key] = 0; });
    graded.forEach(function (s) {
      var bucket = getBucket(s.totalScore);
      counts[bucket.key] += 1;
    });

    var maxCount = Math.max.apply(null, BUCKETS.map(function (b) { return counts[b.key]; }).concat([1]));
    var box = $('score-chart-bars');
    box.textContent = '';

    BUCKETS.forEach(function (bucket) {
      var count = counts[bucket.key];
      var pct = count === 0 ? 6 : Math.round((count / maxCount) * 100);

      var col = document.createElement('button');
      col.type = 'button';
      col.className = 'ta-chart__col' + (state.selectedBucket === bucket.key ? ' is-selected' : '');
      col.setAttribute('data-bucket', bucket.key);
      col.setAttribute('aria-pressed', state.selectedBucket === bucket.key ? 'true' : 'false');
      col.title = bucket.label + ' (' + bucket.range + '): ' + count + ' bài';

      var countEl = document.createElement('span');
      countEl.className = 'ta-chart__count';
      countEl.textContent = String(count);

      var track = document.createElement('div');
      track.className = 'ta-chart__bar-track';

      var bar = document.createElement('div');
      bar.className = 'ta-chart__bar';
      bar.style.height = pct + '%';
      track.appendChild(bar);

      var label = document.createElement('span');
      label.className = 'ta-chart__label';
      label.textContent = bucket.label;

      var range = document.createElement('span');
      range.className = 'ta-chart__range';
      range.textContent = bucket.range;

      col.appendChild(countEl);
      col.appendChild(track);
      col.appendChild(label);
      col.appendChild(range);

      col.addEventListener('click', function () {
        state.selectedBucket = state.selectedBucket === bucket.key ? '' : bucket.key;
        renderAnalysis();
      });

      box.appendChild(col);
    });

    $('chart-total-label').textContent = graded.length + ' bài đã chấm';
    var clearBtn = $('btn-clear-bucket');
    var hint = $('chart-selection-hint');
    if (state.selectedBucket) {
      var selectedObj = BUCKETS.find(function (b) { return b.key === state.selectedBucket; });
      clearBtn.hidden = false;
      hint.textContent = 'Đang lọc học sinh thuộc mức: ' + (selectedObj ? selectedObj.label + ' (' + selectedObj.range + ')' : state.selectedBucket);
    } else {
      clearBtn.hidden = true;
      hint.textContent = 'Nhấn vào một cột để lọc danh sách học sinh theo mức điểm tương ứng.';
    }
  }

  function renderTable(graded) {
    var rows = state.selectedBucket
      ? graded.filter(function (s) { return getBucket(s.totalScore).key === state.selectedBucket; })
      : graded;

    $('student-table-count').textContent = rows.length + ' bản ghi';

    if (rows.length === 0) {
      setTableState('empty');
      return;
    }

    var tbody = $('analysis-tbody');
    tbody.textContent = '';

    rows.forEach(function (sub) {
      var student = findById(state.users, sub.studentId);
      var cls = findById(state.classes, sub.classId);
      var bucket = getBucket(sub.totalScore);

      var tr = document.createElement('tr');

      var tdStudent = document.createElement('td');
      tdStudent.setAttribute('data-label', 'Học sinh');
      var strong = document.createElement('strong');
      strong.textContent = student ? student.fullName : sub.studentId;
      tdStudent.appendChild(strong);
      tr.appendChild(tdStudent);

      var tdClass = document.createElement('td');
      tdClass.setAttribute('data-label', 'Lớp');
      tdClass.textContent = cls ? cls.name : sub.classId;
      tr.appendChild(tdClass);

      var tdPitch = document.createElement('td');
      tdPitch.setAttribute('data-label', 'Cao độ (/5)');
      tdPitch.textContent = sub.pitchScore !== null && sub.pitchScore !== undefined ? formatNumber(sub.pitchScore, '/5') : '—';
      tr.appendChild(tdPitch);

      var tdRhythm = document.createElement('td');
      tdRhythm.setAttribute('data-label', 'Nhịp điệu (/5)');
      tdRhythm.textContent = sub.rhythmScore !== null && sub.rhythmScore !== undefined ? formatNumber(sub.rhythmScore, '/5') : '—';
      tr.appendChild(tdRhythm);

      var tdTotal = document.createElement('td');
      tdTotal.setAttribute('data-label', 'Tổng điểm (/10)');
      var scoreStrong = document.createElement('strong');
      scoreStrong.textContent = formatNumber(sub.totalScore, '/10');
      tdTotal.appendChild(scoreStrong);
      tr.appendChild(tdTotal);

      var tdRank = document.createElement('td');
      tdRank.setAttribute('data-label', 'Xếp loại');
      var badge = document.createElement('span');
      badge.className = 'badge ' + bucket.badge;
      badge.textContent = bucket.label;
      tdRank.appendChild(badge);
      tr.appendChild(tdRank);

      tbody.appendChild(tr);
    });

    setTableState('table');
  }

  function renderAnalysis() {
    var graded = getScopedGradedSubmissions();
    renderAverages(graded);
    renderChart(graded);
    renderTable(graded);
  }

  function resetFilters() {
    $('analysis-search').value = '';
    $('analysis-filter-class').value = 'all';
    state.selectedBucket = '';
    renderAnalysis();
  }

  async function loadAnalysis() {
    $('analysis-error').hidden = true;
    setTableState('loading');

    try {
      var results = await Promise.all([
        window.MelodEduAPI.list('submissions', { sortBy: 'totalScore', sortOrder: 'desc' }),
        window.MelodEduAPI.list('users'),
        window.MelodEduAPI.list('classes')
      ]);

      var firstErr = results.find(function (r) { return !r.ok; });
      if (firstErr) {
        $('analysis-error-msg').textContent = firstErr.error.message;
        $('analysis-error').hidden = false;
        setTableState('empty');
        return;
      }

      state.submissions = results[0].data;
      state.users = results[1].data;
      state.classes = results[2].data;

      var select = $('analysis-filter-class');
      var prevVal = select.value;
      select.textContent = '';
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'Tất cả lớp';
      select.appendChild(allOpt);
      state.classes.forEach(function (cls) {
        var opt = document.createElement('option');
        opt.value = cls.id;
        opt.textContent = cls.name;
        select.appendChild(opt);
      });
      select.value = prevVal || 'all';

      renderAnalysis();
    } catch (err) {
      $('analysis-error-msg').textContent = 'Không thể kết nối Mock API để tải báo cáo lớp.';
      $('analysis-error').hidden = false;
      setTableState('empty');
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

    $('analysis-search').addEventListener('input', renderAnalysis);
    $('analysis-filter-class').addEventListener('change', renderAnalysis);
    $('btn-reset-analysis-filter').addEventListener('click', resetFilters);
    $('btn-empty-reset').addEventListener('click', resetFilters);
    $('btn-clear-bucket').addEventListener('click', function () {
      state.selectedBucket = '';
      renderAnalysis();
    });
    $('btn-retry-analysis').addEventListener('click', loadAnalysis);

    loadAnalysis();
  });
})();
