/**
 * MelodEdu – Teacher Song & Sheet Notes Management (TASK-13)
 * Classic script (IIFE), chống XSS bằng textContent.
 */
(function () {
  'use strict';

  var state = {
    songs: [],
    sheetNotes: [],
    genres: [],
    levels: [],
    editingId: '',
    selectedSongId: ''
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

  function getCurrentAuthorId() {
    var user = window.MelodEduAPI ? window.MelodEduAPI.getCurrentUser() : null;
    if (user && (user.role === 'teacher' || user.role === 'admin')) return user.id;
    return 'usr-02';
  }

  function findNameById(list, id, fallback) {
    var found = list.find(function (item) { return item.id === id; });
    return found ? found.name : (fallback || id);
  }

  function findSheetBySongId(songId) {
    return state.sheetNotes.find(function (s) { return s.songId === songId; }) || null;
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

  function buildWaveBars() {
    var box = $('preview-audio-wave');
    if (!box) return;
    box.textContent = '';
    for (var i = 0; i < 36; i++) {
      var bar = document.createElement('span');
      bar.className = 'audio-wave__bar';
      box.appendChild(bar);
    }
  }

  function setViewState(mode, message) {
    $('song-loading').hidden = mode !== 'loading';
    $('song-error').hidden = mode !== 'error';
    $('song-empty').hidden = mode !== 'empty';
    $('song-table-wrap').hidden = mode !== 'table';
    if (mode === 'error' && message) {
      $('song-error-msg').textContent = message;
    }
  }

  function renderStats(allSongs) {
    var published = allSongs.filter(function (s) { return s.status === 'published'; }).length;
    var hidden = allSongs.filter(function (s) { return s.status === 'hidden'; }).length;
    $('stat-total-songs').textContent = String(allSongs.length);
    $('stat-genres-meta').textContent = state.genres.length + ' thể loại';
    $('stat-published-songs').textContent = String(published);
    $('stat-hidden-songs').textContent = String(hidden);
  }

  function clearPlayingHighlight() {
    document.querySelectorAll('#preview-note-chips .note-chip').forEach(function (el) {
      el.classList.remove('is-playing');
    });
    var wave = $('preview-audio-wave');
    if (wave) wave.classList.remove('is-playing');
  }

  function stopAudioPreview() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === 'function') {
      window.MelodEduAudio.stopSequence();
    }
    clearPlayingHighlight();
  }

  function renderPreview(songId) {
    stopAudioPreview();
    state.selectedSongId = songId;
    var song = state.songs.find(function (s) { return s.id === songId; });
    var chipsBox = $('preview-note-chips');
    chipsBox.textContent = '';

    if (!song) {
      $('preview-song-title').textContent = 'Chọn một bài hát để nghe thử';
      $('preview-song-meta').textContent = 'Chuỗi nốt từ sheetNotes trong db.json';
      return;
    }

    var sheet = findSheetBySongId(song.id);
    $('preview-song-title').textContent = song.title;
    $('preview-song-meta').textContent =
      (song.timeSignature || '4/4') + ' · ' + (song.tempoBpm || 80) + ' BPM · ' +
      findNameById(state.genres, song.genreId, 'Khác') +
      (sheet ? (' · ' + sheet.notes.length + ' nốt') : ' · Chưa có chuỗi nốt');

    if (!sheet || !Array.isArray(sheet.notes) || sheet.notes.length === 0) {
      var emptyNote = document.createElement('span');
      emptyNote.className = 'teacher-meta-text';
      emptyNote.textContent = 'Bài hát này chưa gắn chuỗi nốt nhạc. Hãy nhập nốt ở form bên phải.';
      chipsBox.appendChild(emptyNote);
      return;
    }

    sheet.notes.forEach(function (n, idx) {
      var chip = document.createElement('span');
      chip.className = 'note-chip';
      chip.setAttribute('data-step-idx', String(idx));
      chip.textContent = n.note;
      if (n.label) {
        var sub = document.createElement('span');
        sub.className = 'note-chip__sub';
        sub.textContent = n.label;
        chip.appendChild(sub);
      }
      chipsBox.appendChild(chip);
    });
  }

  async function playSelectedSong() {
    var song = state.songs.find(function (s) { return s.id === state.selectedSongId; });
    if (!song) {
      toast('warning', 'Chưa chọn bài hát', 'Vui lòng chọn một bài hát trong danh sách.');
      return;
    }
    var sheet = findSheetBySongId(song.id);
    if (!sheet || !Array.isArray(sheet.notes) || sheet.notes.length === 0) {
      toast('warning', 'Thiếu chuỗi nốt', 'Bài hát "' + song.title + '" chưa có dữ liệu sheetNotes.');
      return;
    }
    if (!window.MelodEduAudio) {
      toast('danger', 'Thiếu Web Audio', 'Không tìm thấy js/audio.js.');
      return;
    }

    await window.MelodEduAudio.unlock();
    clearPlayingHighlight();
    var wave = $('preview-audio-wave');
    if (wave) wave.classList.add('is-playing');

    window.MelodEduAudio.playSequence(sheet.notes, {
      tempoBpm: song.tempoBpm || sheet.tempoBpm || 80,
      onStep: function (idx) {
        document.querySelectorAll('#preview-note-chips .note-chip').forEach(function (chip) {
          chip.classList.toggle('is-playing', chip.getAttribute('data-step-idx') === String(idx));
        });
      },
      onComplete: function () {
        clearPlayingHighlight();
      }
    });
  }

  function createActionButton(label, cls, onClick) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--xs ' + cls;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderSongsTable() {
    var keyword = ($('song-search').value || '').trim().toLowerCase();
    var genreFilter = $('song-filter-genre').value;
    var levelFilter = $('song-filter-level').value;
    var statusFilter = $('song-filter-status').value;

    var filtered = state.songs.filter(function (song) {
      if (genreFilter !== 'all' && song.genreId !== genreFilter) return false;
      if (levelFilter !== 'all' && song.levelId !== levelFilter) return false;
      if (statusFilter !== 'all' && song.status !== statusFilter) return false;
      if (keyword) {
        var title = String(song.title || '').toLowerCase();
        var composer = String(song.composer || '').toLowerCase();
        if (!title.includes(keyword) && !composer.includes(keyword)) return false;
      }
      return true;
    });

    $('song-count-label').textContent = filtered.length + ' bản ghi';

    if (filtered.length === 0) {
      setViewState('empty');
      return;
    }

    var tbody = $('song-tbody');
    tbody.textContent = '';

    filtered.forEach(function (song) {
      var tr = document.createElement('tr');
      if (state.selectedSongId === song.id || state.editingId === song.id) {
        tr.classList.add('teacher-row-selected');
      }

      var tdTitle = document.createElement('td');
      tdTitle.setAttribute('data-label', 'Bài hát');
      var titleEl = document.createElement('strong');
      titleEl.textContent = song.title;
      tdTitle.appendChild(titleEl);
      tr.appendChild(tdTitle);

      var tdLevel = document.createElement('td');
      tdLevel.setAttribute('data-label', 'Cấp độ');
      tdLevel.textContent = findNameById(state.levels, song.levelId, 'Cơ bản');
      tr.appendChild(tdLevel);

      var tdBpm = document.createElement('td');
      tdBpm.setAttribute('data-label', 'Nhịp / BPM');
      tdBpm.textContent = (song.timeSignature || '4/4') + ' · ' + (song.tempoBpm || 80) + ' BPM';
      tr.appendChild(tdBpm);

      var tdStatus = document.createElement('td');
      tdStatus.setAttribute('data-label', 'Trạng thái');
      var isPub = song.status === 'published';
      var badge = document.createElement('span');
      badge.className = 'badge ' + (isPub ? 'badge--success' : 'badge--neutral');
      badge.textContent = isPub ? 'Công khai' : 'Đã ẩn';
      tdStatus.appendChild(badge);
      tr.appendChild(tdStatus);

      var tdActions = document.createElement('td');
      tdActions.setAttribute('data-label', 'Thao tác');
      var actions = document.createElement('div');
      actions.className = 'table__actions';

      actions.appendChild(createActionButton('Nghe', 'btn--outline', function () {
        renderPreview(song.id);
        renderSongsTable();
      }));
      actions.appendChild(createActionButton('Sửa', 'btn--soft', function () {
        fillForm(song);
      }));
      actions.appendChild(createActionButton(isPub ? 'Ẩn' : 'Công khai', 'btn--outline', function () {
        toggleSongStatus(song);
      }));
      actions.appendChild(createActionButton('Xóa', 'btn--danger-soft', function () {
        deleteSong(song);
      }));

      tdActions.appendChild(actions);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });

    setViewState('table');
  }

  function parseNotesInput(raw) {
    if (!raw || !raw.trim()) return [];
    var parts = raw.split(/[\s,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var parsed = [];
    for (var i = 0; i < parts.length; i++) {
      var token = parts[i];
      var freq = window.MelodEduAudio ? window.MelodEduAudio.noteToFrequency(token) : null;
      if (!freq) {
        return { error: 'Nốt nhạc "' + token + '" không hợp lệ. Ví dụ hợp lệ: C4, D4, E4, F#4, G4.' };
      }
      var label = window.MelodEduAudio ? window.MelodEduAudio.getNoteLabelVi(token) : '';
      parsed.push({
        step: i + 1,
        note: token.toUpperCase(),
        label: label,
        frequency: freq,
        durationBeats: 1
      });
    }
    return parsed;
  }

  function clearFormErrors() {
    setFieldError($('song-title'), $('song-title-error'), '');
    setFieldError($('song-genre'), $('song-genre-error'), '');
    setFieldError($('song-level'), $('song-level-error'), '');
    setFieldError($('song-bpm'), $('song-bpm-error'), '');
    setFieldError($('song-notes'), $('song-notes-error'), '');
  }

  function resetForm() {
    state.editingId = '';
    $('song-id').value = '';
    $('song-title').value = '';
    $('song-composer').value = '';
    $('song-time-sig').value = '4/4';
    $('song-bpm').value = '80';
    $('song-notes').value = '';
    $('song-status').value = 'published';
    if (state.genres.length > 0) $('song-genre').value = state.genres[0].id;
    if (state.levels.length > 0) $('song-level').value = state.levels[0].id;
    $('song-form-title').textContent = 'Thông tin bài hát';
    $('song-mode-badge').textContent = 'Thêm mới';
    $('btn-save-song').textContent = 'Lưu bài hát';
    clearFormErrors();
    renderSongsTable();
  }

  function fillForm(song) {
    state.editingId = song.id;
    $('song-id').value = song.id;
    $('song-title').value = song.title || '';
    $('song-genre').value = song.genreId || '';
    $('song-level').value = song.levelId || '';
    $('song-time-sig').value = song.timeSignature || '4/4';
    $('song-bpm').value = String(song.tempoBpm || 80);
    $('song-composer').value = song.composer || '';
    $('song-status').value = song.status || 'published';

    var sheet = findSheetBySongId(song.id);
    $('song-notes').value = sheet && Array.isArray(sheet.notes)
      ? sheet.notes.map(function (n) { return n.note; }).join(', ')
      : '';

    $('song-form-title').textContent = 'Chỉnh sửa: ' + song.id;
    $('song-mode-badge').textContent = 'Đang sửa';
    $('btn-save-song').textContent = 'Cập nhật bài hát';
    clearFormErrors();
    renderPreview(song.id);
    renderSongsTable();
    $('song-title').focus();
  }

  async function toggleSongStatus(song) {
    var nextStatus = song.status === 'published' ? 'hidden' : 'published';
    var nextLabel = nextStatus === 'hidden' ? 'Ẩn bài hát' : 'Công khai bài hát';
    var confirmed = await askConfirm({
      title: nextLabel + '?',
      message: 'Bạn có chắc muốn chuyển "' + song.title + '" sang trạng thái ' + (nextStatus === 'hidden' ? 'Đã ẩn' : 'Công khai') + '?',
      confirmText: nextLabel,
      cancelText: 'Hủy'
    });
    if (!confirmed) return;

    var res = await window.MelodEduAPI.update('songs', song.id, { status: nextStatus });
    if (!res.ok) {
      toast('danger', 'Cập nhật thất bại', res.error.message);
      return;
    }
    toast('success', 'Đã cập nhật trạng thái', song.title + ' → ' + (nextStatus === 'hidden' ? 'Đã ẩn' : 'Công khai'));
    await loadData();
  }

  async function deleteSong(song) {
    var confirmed = await askConfirm({
      title: 'Xóa bài hát?',
      message: 'Xóa "' + song.title + '" sẽ đồng thời xóa chuỗi nốt liên kết. Bạn chắc chắn chứ?',
      confirmText: 'Xóa bài hát',
      cancelText: 'Hủy',
      danger: true
    });
    if (!confirmed) return;

    var sheet = findSheetBySongId(song.id);
    if (sheet) {
      await window.MelodEduAPI.remove('sheetNotes', sheet.id);
    }
    var res = await window.MelodEduAPI.remove('songs', song.id);
    if (!res.ok) {
      toast('danger', 'Xóa thất bại', res.error.message);
      return;
    }
    if (state.editingId === song.id) resetForm();
    if (state.selectedSongId === song.id) state.selectedSongId = '';
    toast('success', 'Đã xóa bài hát', 'Đã xóa "' + song.title + '".');
    await loadData();
  }

  async function loadData() {
    setViewState('loading');
    try {
      var results = await Promise.all([
        window.MelodEduAPI.list('genres'),
        window.MelodEduAPI.list('levels'),
        window.MelodEduAPI.list('songs', { sortBy: 'id', sortOrder: 'asc' }),
        window.MelodEduAPI.list('sheetNotes')
      ]);

      var firstErr = results.find(function (r) { return !r.ok; });
      if (firstErr) {
        setViewState('error', firstErr.error.message);
        return;
      }

      state.genres = results[0].data;
      state.levels = results[1].data;
      state.songs = results[2].data;
      state.sheetNotes = results[3].data;

      var prevFG = $('song-filter-genre').value;
      var prevFL = $('song-filter-level').value;
      populateSelect($('song-filter-genre'), state.genres, 'Tất cả thể loại');
      populateSelect($('song-filter-level'), state.levels, 'Tất cả cấp độ');
      $('song-filter-genre').value = prevFG || 'all';
      $('song-filter-level').value = prevFL || 'all';

      var prevG = $('song-genre').value;
      var prevL = $('song-level').value;
      populateSelect($('song-genre'), state.genres);
      populateSelect($('song-level'), state.levels);
      if (prevG) $('song-genre').value = prevG;
      if (prevL) $('song-level').value = prevL;

      if (!state.selectedSongId && state.songs.length > 0) {
        state.selectedSongId = state.songs[0].id;
      }

      renderStats(state.songs);
      renderSongsTable();
      renderPreview(state.selectedSongId);
    } catch (err) {
      setViewState('error', 'Không thể kết nối Mock API để tải kho bài hát.');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    var title = $('song-title').value.trim();
    var genreId = $('song-genre').value;
    var levelId = $('song-level').value;
    var tempoBpm = Number($('song-bpm').value);
    var rawNotes = $('song-notes').value;
    var hasError = false;

    if (!title) {
      setFieldError($('song-title'), $('song-title-error'), 'Vui lòng nhập tên bài hát.');
      hasError = true;
    }
    if (!genreId) {
      setFieldError($('song-genre'), $('song-genre-error'), 'Vui lòng chọn thể loại.');
      hasError = true;
    }
    if (!levelId) {
      setFieldError($('song-level'), $('song-level-error'), 'Vui lòng chọn độ khó.');
      hasError = true;
    }
    if (!Number.isFinite(tempoBpm) || tempoBpm < 40 || tempoBpm > 240) {
      setFieldError($('song-bpm'), $('song-bpm-error'), 'Tốc độ BPM phải nằm trong khoảng 40–240.');
      hasError = true;
    }

    var parsedNotes = parseNotesInput(rawNotes);
    if (parsedNotes && parsedNotes.error) {
      setFieldError($('song-notes'), $('song-notes-error'), parsedNotes.error);
      hasError = true;
    }
    if (hasError) return;

    var songPayload = {
      title: title,
      genreId: genreId,
      levelId: levelId,
      composer: $('song-composer').value.trim() || 'Giáo viên MelodEdu',
      keySignature: 'C major',
      timeSignature: $('song-time-sig').value,
      tempoBpm: tempoBpm,
      durationSeconds: Math.max(20, (Array.isArray(parsedNotes) ? parsedNotes.length : 5) * 4),
      description: 'Bài hát quản lý từ trang giáo viên.',
      status: $('song-status').value,
      authorId: getCurrentAuthorId()
    };

    var submitBtn = $('btn-save-song');
    setButtonLoading(submitBtn, true);

    try {
      var res = state.editingId
        ? await window.MelodEduAPI.update('songs', state.editingId, songPayload)
        : await window.MelodEduAPI.create('songs', songPayload);

      if (!res.ok) {
        toast('danger', 'Lưu thất bại', res.error.message);
        return;
      }

      var savedSong = res.data;
      if (Array.isArray(parsedNotes) && parsedNotes.length > 0) {
        var existingSheet = findSheetBySongId(savedSong.id);
        var sheetPayload = {
          songId: savedSong.id,
          title: 'Chuỗi nốt – ' + savedSong.title,
          clef: 'treble',
          tempoBpm: savedSong.tempoBpm,
          createdBy: getCurrentAuthorId(),
          notes: parsedNotes
        };
        if (existingSheet) {
          await window.MelodEduAPI.update('sheetNotes', existingSheet.id, sheetPayload);
        } else {
          await window.MelodEduAPI.create('sheetNotes', sheetPayload);
        }
      }

      state.selectedSongId = savedSong.id;
      toast('success', state.editingId ? 'Đã cập nhật bài hát' : 'Đã thêm bài hát mới', savedSong.title);
      resetForm();
      await loadData();
    } finally {
      setButtonLoading(submitBtn, false);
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

    $('btn-new-song').addEventListener('click', function () {
      resetForm();
      $('song-title').focus();
    });
    $('btn-cancel-song').addEventListener('click', resetForm);
    $('btn-retry-songs').addEventListener('click', loadData);
    $('btn-clear-song-filters').addEventListener('click', function () {
      $('song-search').value = '';
      $('song-filter-genre').value = 'all';
      $('song-filter-level').value = 'all';
      $('song-filter-status').value = 'all';
      renderSongsTable();
    });

    $('song-search').addEventListener('input', renderSongsTable);
    $('song-filter-genre').addEventListener('change', renderSongsTable);
    $('song-filter-level').addEventListener('change', renderSongsTable);
    $('song-filter-status').addEventListener('change', renderSongsTable);
    $('song-form').addEventListener('submit', handleSubmit);

    $('btn-play-song-seq').addEventListener('click', playSelectedSong);
    $('btn-stop-song-seq').addEventListener('click', stopAudioPreview);
    $('song-volume').addEventListener('input', function (e) {
      var pct = Number(e.target.value);
      $('song-volume-label').textContent = pct + '%';
      if (window.MelodEduAudio) window.MelodEduAudio.setVolume(pct / 100);
    });

    window.addEventListener('pagehide', stopAudioPreview);
    loadData();
  });
})();
