/**
 * MelodEdu – Teacher Listening Grading (TASK-14)
 * Classic script (IIFE), chống XSS bằng textContent.
 * Phân biệt rõ chưa chấm (totalScore === null) và 0 điểm (totalScore === 0).
 */
(function () {
  'use strict';

  var STATUS_META = {
    pending: { label: 'Đang chờ', badge: 'badge--warning' },
    draft: { label: 'Bản nháp', badge: 'badge--purple' },
    graded: { label: 'Đã chấm', badge: 'badge--success' }
  };

  var state = {
    submissions: [],
    exams: [],
    users: [],
    classes: [],
    selectedId: ''
  };

  function $(id) {
    return document.getElementById(id);
  }

  function toast(type, title, message) {
    if (window.MelodEduUI && typeof window.MelodEduUI.toast === 'function') {
      window.MelodEduUI.toast({ type: type, title: title, message: message });
    }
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

  function getCurrentGraderId() {
    var user = window.MelodEduAPI ? window.MelodEduAPI.getCurrentUser() : null;
    if (user && (user.role === 'teacher' || user.role === 'admin')) return user.id;
    return 'usr-02';
  }

  function findById(list, id) {
    return list.find(function (item) { return item.id === id; }) || null;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    return dd + '/' + mm + ' ' + hh + ':' + mi;
  }

  function formatScoreDisplay(score) {
    // QUAN TRỌNG: Kiểm tra nghiêm ngặt null/undefined để không nhầm điểm 0 thành "Chưa chấm"
    if (score === null || score === undefined) return 'Chưa chấm';
    return String(score).replace('.', ',') + '/10';
  }

  function buildWaveBars() {
    var box = $('grading-audio-wave');
    if (!box) return;
    box.textContent = '';
    for (var i = 0; i < 32; i++) {
      var bar = document.createElement('span');
      bar.className = 'audio-wave__bar';
      box.appendChild(bar);
    }
  }

  function clearAudioHighlight() {
    document.querySelectorAll('#grading-ref-chips .note-chip').forEach(function (el) {
      el.classList.remove('is-playing');
    });
    var wave = $('grading-audio-wave');
    if (wave) wave.classList.remove('is-playing');
  }

  function stopRefAudio() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === 'function') {
      window.MelodEduAudio.stopSequence();
    }
    clearAudioHighlight();
  }

  function setViewState(mode, msg) {
    $('sub-loading').hidden = mode !== 'loading';
    $('sub-error').hidden = mode !== 'error';
    $('sub-empty').hidden = mode !== 'empty';
    $('sub-list').hidden = mode !== 'list';
    if (mode === 'error' && msg) {
      $('sub-error-msg').textContent = msg;
    }
  }

  function renderStats() {
    var pending = state.submissions.filter(function (s) { return s.status === 'pending'; }).length;
    var graded = state.submissions.filter(function (s) {
      return s.status === 'graded' && typeof s.totalScore === 'number';
    });

    $('stat-pending-subs').textContent = String(pending);
    $('stat-graded-subs').textContent = String(graded.length);

    if (graded.length === 0) {
      $('stat-avg-score').textContent = '--';
      $('stat-avg-meta').textContent = 'Chưa có bài đã chấm';
      return;
    }
    var sum = graded.reduce(function (acc, s) { return acc + s.totalScore; }, 0);
    var avg = Math.round((sum / graded.length) * 10) / 10;
    $('stat-avg-score').textContent = String(avg).replace('.', ',') + '/10';
    $('stat-avg-meta').textContent = 'Trung bình ' + graded.length + ' bài đã chấm';
  }

  function renderSubmissionList() {
    var keyword = ($('sub-search').value || '').trim().toLowerCase();
    var classFilter = $('sub-filter-class').value;
    var statusFilter = $('sub-filter-status').value;

    var filtered = state.submissions.filter(function (sub) {
      if (classFilter !== 'all' && sub.classId !== classFilter) return false;
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
      if (keyword) {
        var student = findById(state.users, sub.studentId);
        var studentName = student ? student.fullName.toLowerCase() : '';
        var exam = findById(state.exams, sub.examId);
        var examTitle = exam ? exam.title.toLowerCase() : '';
        if (!studentName.includes(keyword) && !examTitle.includes(keyword)) return false;
      }
      return true;
    });

    $('sub-count-label').textContent = filtered.length + ' bài nộp';

    if (filtered.length === 0) {
      setViewState('empty');
      return;
    }

    var listBox = $('sub-list');
    listBox.textContent = '';

    filtered.forEach(function (sub) {
      var student = findById(state.users, sub.studentId);
      var exam = findById(state.exams, sub.examId);
      var cls = findById(state.classes, sub.classId);
      var meta = STATUS_META[sub.status] || { label: sub.status, badge: 'badge--neutral' };

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'submission-item' + (state.selectedId === sub.id ? ' is-selected' : '');
      btn.setAttribute('data-sub-id', sub.id);

      var main = document.createElement('div');
      main.className = 'submission-item__main';

      var title = document.createElement('span');
      title.className = 'submission-item__title';
      title.textContent = (student ? student.fullName : sub.studentId) + ' · ' + (exam ? exam.title.split('–')[0].trim() : sub.examId);

      var metaLine = document.createElement('span');
      metaLine.className = 'submission-item__meta';
      metaLine.textContent = (cls ? cls.name : sub.classId) + ' · ' + formatDateTime(sub.submittedAt);

      main.appendChild(title);
      main.appendChild(metaLine);

      var right = document.createElement('div');
      right.className = 'submission-item__right';

      var badge = document.createElement('span');
      badge.className = 'badge ' + meta.badge;
      badge.textContent = meta.label;

      var scoreLine = document.createElement('span');
      scoreLine.className = 'teacher-meta-text';
      scoreLine.textContent = formatScoreDisplay(sub.totalScore);

      right.appendChild(badge);
      right.appendChild(scoreLine);

      btn.appendChild(main);
      btn.appendChild(right);
      btn.addEventListener('click', function () {
        selectSubmission(sub.id);
      });
      listBox.appendChild(btn);
    });

    setViewState('list');
  }

  function updateLiveTotal() {
    var rawPitch = $('score-pitch').value.trim();
    var rawRhythm = $('score-rhythm').value.trim();
    var totalEl = $('grading-total-value');
    var noteEl = $('grading-score-note');

    if (rawPitch === '' && rawRhythm === '') {
      totalEl.textContent = 'Chưa chấm';
      noteEl.textContent = 'Giá trị lưu trữ: null (chưa chấm).';
      return;
    }

    var pitch = rawPitch === '' ? 0 : Number(rawPitch);
    var rhythm = rawRhythm === '' ? 0 : Number(rawRhythm);
    if (!Number.isFinite(pitch) || !Number.isFinite(rhythm) || pitch < 0 || pitch > 5 || rhythm < 0 || rhythm > 5) {
      totalEl.textContent = 'Lỗi';
      noteEl.textContent = 'Điểm cao độ và nhịp phải nằm trong khoảng 0–5.';
      return;
    }

    var total = Math.round((pitch + rhythm) * 100) / 100;
    totalEl.textContent = String(total).replace('.', ',') + '/10';
    noteEl.textContent = total === 0
      ? 'Đã nhập 0 điểm (khác với chưa chấm null).'
      : 'Tự động tính từ Điểm cao độ + Điểm nhịp.';
  }

  function selectSubmission(subId) {
    stopRefAudio();
    state.selectedId = subId;
    var sub = findById(state.submissions, subId);

    renderSubmissionList();

    if (!sub) {
      $('grading-empty-detail').hidden = false;
      $('grading-panel').hidden = true;
      $('grading-detail-title').textContent = 'Chọn một bài nộp';
      $('grading-status-badge').className = 'badge badge--neutral';
      $('grading-status-badge').textContent = 'Chưa chọn';
      return;
    }

    var student = findById(state.users, sub.studentId);
    var exam = findById(state.exams, sub.examId);
    var meta = STATUS_META[sub.status] || { label: sub.status, badge: 'badge--neutral' };

    $('grading-empty-detail').hidden = true;
    $('grading-panel').hidden = false;
    $('grading-detail-title').textContent = (student ? student.fullName : sub.studentId) + ' · ' + (exam ? exam.title : sub.examId);
    $('grading-status-badge').className = 'badge ' + meta.badge;
    $('grading-status-badge').textContent = meta.label;
    $('grading-exam-title').textContent = exam ? exam.title : 'Chuỗi nốt tham chiếu';
    $('grading-exam-meta').textContent =
      (exam ? (exam.tempoBpm + ' BPM · ') : '80 BPM · ') +
      'Nộp lúc ' + formatDateTime(sub.submittedAt);

    // Chip nốt tham chiếu
    var chipsBox = $('grading-ref-chips');
    chipsBox.textContent = '';
    var refNotes = Array.isArray(sub.referenceNotes) && sub.referenceNotes.length > 0
      ? sub.referenceNotes
      : (exam && exam.questions && exam.questions[0] ? exam.questions[0].notes : ['C4', 'D4', 'E4']);

    refNotes.forEach(function (noteName, idx) {
      var chip = document.createElement('span');
      chip.className = 'note-chip';
      chip.setAttribute('data-step-idx', String(idx));
      chip.textContent = noteName;
      if (window.MelodEduAudio) {
        var vi = window.MelodEduAudio.getNoteLabelVi(noteName);
        if (vi) {
          var subSpan = document.createElement('span');
          subSpan.className = 'note-chip__sub';
          subSpan.textContent = vi;
          chip.appendChild(subSpan);
        }
      }
      chipsBox.appendChild(chip);
    });

    // Đối chiếu đáp án
    var compareBox = $('grading-answer-compare');
    compareBox.textContent = '';
    var answers = Array.isArray(sub.answers) ? sub.answers : [];
    var questions = exam && Array.isArray(exam.questions) ? exam.questions : [];

    if (answers.length === 0) {
      var noAns = document.createElement('p');
      noAns.className = 'teacher-meta-text mb-0';
      noAns.textContent = 'Bài nộp này chưa có dữ liệu câu trả lời chi tiết.';
      compareBox.appendChild(noAns);
    } else {
      answers.forEach(function (ans, idx) {
        var q = questions.find(function (item) { return item.id === ans.questionId; }) || questions[idx];
        var item = document.createElement('div');
        item.className = 'answer-compare';

        var prompt = document.createElement('div');
        prompt.className = 'answer-compare__prompt';
        prompt.textContent = (idx + 1) + '. ' + (q ? q.prompt : ('Câu ' + ans.questionId));
        item.appendChild(prompt);

        var row = document.createElement('div');
        row.className = 'answer-compare__row';

        var chosen = document.createElement('span');
        chosen.textContent = 'Học sinh chọn: ' + (ans.selectedOption || 'Bỏ trống');
        row.appendChild(chosen);

        if (q) {
          var isCorrect = ans.selectedOption === q.correctOption;
          var badge = document.createElement('span');
          badge.className = 'badge ' + (isCorrect ? 'badge--success' : 'badge--danger');
          badge.textContent = isCorrect ? 'Đúng' : ('Đáp án: ' + q.correctOption);
          row.appendChild(badge);

          if (Array.isArray(q.notes) && q.notes.length > 0) {
            var playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'btn btn--xs btn--outline';
            playBtn.textContent = 'Nghe quãng';
            playBtn.addEventListener('click', async function () {
              if (!window.MelodEduAudio) return;
              await window.MelodEduAudio.unlock();
              window.MelodEduAudio.playInterval(q.notes, { mode: 'melodic', duration: 0.55, gap: 0.15 });
            });
            row.appendChild(playBtn);
          }
        }

        item.appendChild(row);
        compareBox.appendChild(item);
      });
    }

    // Nạp điểm (null -> ô rỗng, 0 -> "0")
    $('score-pitch').value = sub.pitchScore === null || sub.pitchScore === undefined ? '' : String(sub.pitchScore);
    $('score-rhythm').value = sub.rhythmScore === null || sub.rhythmScore === undefined ? '' : String(sub.rhythmScore);
    $('grading-feedback').value = sub.feedback || '';
    setFieldError($('score-pitch'), $('score-pitch-error'), '');
    setFieldError($('score-rhythm'), $('score-rhythm-error'), '');
    updateLiveTotal();
  }

  async function playReferenceSequence() {
    var sub = findById(state.submissions, state.selectedId);
    if (!sub) return;
    var exam = findById(state.exams, sub.examId);
    var refNotes = Array.isArray(sub.referenceNotes) && sub.referenceNotes.length > 0
      ? sub.referenceNotes
      : (exam && exam.questions && exam.questions[0] ? exam.questions[0].notes : []);

    if (refNotes.length === 0) {
      toast('warning', 'Không có nốt mẫu', 'Bài nộp này chưa có chuỗi nốt tham chiếu.');
      return;
    }
    if (!window.MelodEduAudio) return;

    await window.MelodEduAudio.unlock();
    clearAudioHighlight();
    var wave = $('grading-audio-wave');
    if (wave) wave.classList.add('is-playing');

    window.MelodEduAudio.playSequence(refNotes, {
      tempoBpm: exam ? (exam.tempoBpm || 80) : 80,
      onStep: function (idx) {
        document.querySelectorAll('#grading-ref-chips .note-chip').forEach(function (chip) {
          chip.classList.toggle('is-playing', chip.getAttribute('data-step-idx') === String(idx));
        });
      },
      onComplete: clearAudioHighlight
    });
  }

  async function saveGrading(targetStatus) {
    var sub = findById(state.submissions, state.selectedId);
    if (!sub) {
      toast('warning', 'Chưa chọn bài nộp', 'Vui lòng chọn bài nộp bên trái.');
      return;
    }

    setFieldError($('score-pitch'), $('score-pitch-error'), '');
    setFieldError($('score-rhythm'), $('score-rhythm-error'), '');

    var rawPitch = $('score-pitch').value.trim();
    var rawRhythm = $('score-rhythm').value.trim();
    var feedback = $('grading-feedback').value.trim();

    if (targetStatus === 'graded' && (rawPitch === '' || rawRhythm === '')) {
      if (rawPitch === '') {
        setFieldError($('score-pitch'), $('score-pitch-error'), 'Vui lòng nhập điểm cao độ (0–5) trước khi hoàn tất.');
      }
      if (rawRhythm === '') {
        setFieldError($('score-rhythm'), $('score-rhythm-error'), 'Vui lòng nhập điểm nhịp điệu (0–5) trước khi hoàn tất.');
      }
      return;
    }

    var pitchScore = rawPitch === '' ? null : Number(rawPitch);
    var rhythmScore = rawRhythm === '' ? null : Number(rawRhythm);
    var hasErr = false;

    if (pitchScore !== null && (!Number.isFinite(pitchScore) || pitchScore < 0 || pitchScore > 5)) {
      setFieldError($('score-pitch'), $('score-pitch-error'), 'Điểm cao độ phải từ 0 đến 5.');
      hasErr = true;
    }
    if (rhythmScore !== null && (!Number.isFinite(rhythmScore) || rhythmScore < 0 || rhythmScore > 5)) {
      setFieldError($('score-rhythm'), $('score-rhythm-error'), 'Điểm nhịp điệu phải từ 0 đến 5.');
      hasErr = true;
    }
    if (hasErr) return;

    var patch = {
      status: targetStatus,
      pitchScore: pitchScore,
      rhythmScore: rhythmScore,
      feedback: feedback,
      gradedBy: getCurrentGraderId()
    };

    var btn = targetStatus === 'graded' ? $('btn-finish-grading') : $('btn-save-draft');
    setButtonLoading(btn, true);

    try {
      var res = await window.MelodEduAPI.update('submissions', sub.id, patch);
      if (!res.ok) {
        toast('danger', 'Lưu điểm thất bại', res.error.message);
        return;
      }

      toast(
        'success',
        targetStatus === 'graded' ? 'Đã hoàn tất chấm bài' : 'Đã lưu nháp chấm điểm',
        'Tổng điểm: ' + formatScoreDisplay(res.data.totalScore)
      );
      await loadData();
    } finally {
      setButtonLoading(btn, false);
    }
  }

  async function loadData() {
    setViewState('loading');
    try {
      var results = await Promise.all([
        window.MelodEduAPI.list('submissions', { sortBy: 'submittedAt', sortOrder: 'desc' }),
        window.MelodEduAPI.list('listeningExams'),
        window.MelodEduAPI.list('users'),
        window.MelodEduAPI.list('classes')
      ]);

      var firstErr = results.find(function (r) { return !r.ok; });
      if (firstErr) {
        setViewState('error', firstErr.error.message);
        return;
      }

      state.submissions = results[0].data;
      state.exams = results[1].data;
      state.users = results[2].data;
      state.classes = results[3].data;

      var prevClass = $('sub-filter-class').value;
      var clsSelect = $('sub-filter-class');
      clsSelect.textContent = '';
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'Tất cả lớp';
      clsSelect.appendChild(allOpt);
      state.classes.forEach(function (cls) {
        var opt = document.createElement('option');
        opt.value = cls.id;
        opt.textContent = cls.name;
        clsSelect.appendChild(opt);
      });
      clsSelect.value = prevClass || 'all';

      if (!state.selectedId && state.submissions.length > 0) {
        state.selectedId = state.submissions[0].id;
      }

      renderStats();
      selectSubmission(state.selectedId);
    } catch (err) {
      setViewState('error', 'Không thể kết nối Mock API để tải bài nộp.');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!checkTeacherAccess()) return;
    buildWaveBars();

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

    $('sub-search').addEventListener('input', renderSubmissionList);
    $('sub-filter-class').addEventListener('change', renderSubmissionList);
    $('sub-filter-status').addEventListener('change', renderSubmissionList);
    $('btn-retry-subs').addEventListener('click', loadData);
    $('btn-clear-sub-filters').addEventListener('click', function () {
      $('sub-search').value = '';
      $('sub-filter-class').value = 'all';
      $('sub-filter-status').value = 'all';
      renderSubmissionList();
    });

    $('score-pitch').addEventListener('input', updateLiveTotal);
    $('score-rhythm').addEventListener('input', updateLiveTotal);
    $('btn-play-ref-notes').addEventListener('click', playReferenceSequence);
    $('btn-stop-ref-notes').addEventListener('click', stopRefAudio);
    $('btn-save-draft').addEventListener('click', function () {
      saveGrading('draft');
    });
    $('grading-form').addEventListener('submit', function (e) {
      e.preventDefault();
      saveGrading('graded');
    });

    window.addEventListener('pagehide', stopRefAudio);
    loadData();
  });
})();
