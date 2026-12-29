/**
 * MelodEdu – Nghe thử bài hát mẫu (TASK-05)
 * Nhánh: feature/task-04-05-06-visitor-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var WAVE_HEIGHTS = [35, 68, 46, 86, 56, 94, 62, 40, 78, 88, 52, 66, 92, 70, 44, 80, 58, 72, 48, 64];

  var state = {
    songs: [],
    sheetsBySongId: {},
    genresById: {},
    levelsById: {},
    selectedSongId: null,
    isPlaying: false,
    activeStepIndex: -1,
    search: "",
    genreId: "",
    levelId: ""
  };

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function getSelectedSong() {
    for (var i = 0; i < state.songs.length; i++) {
      if (state.songs[i].id === state.selectedSongId) return state.songs[i];
    }
    return state.songs[0] || null;
  }

  function getSongNotes(song) {
    if (!song) return [];
    var sheet = state.sheetsBySongId[song.id];
    if (sheet && Array.isArray(sheet.notes) && sheet.notes.length) {
      return sheet.notes;
    }
    return [
      { step: 1, note: "C4", label: "Đô", durationBeats: 1 },
      { step: 2, note: "D4", label: "Rê", durationBeats: 1 },
      { step: 3, note: "E4", label: "Mi", durationBeats: 1 },
      { step: 4, note: "G4", label: "Sol", durationBeats: 1 }
    ];
  }

  function buildWaveform() {
    var wrap = document.getElementById("preview-waveform");
    if (!wrap) return;
    clearNode(wrap);
    for (var i = 0; i < WAVE_HEIGHTS.length; i++) {
      var bar = document.createElement("span");
      bar.className = "preview-waveform__bar";
      bar.style.setProperty("--bar-h", WAVE_HEIGHTS[i] + "%");
      bar.style.setProperty("--bar-delay", (i * 40) + "ms");
      wrap.appendChild(bar);
    }
  }

  function setPlayingUI(playing) {
    state.isPlaying = playing;
    var wave = document.getElementById("preview-waveform");
    var iconBtn = document.getElementById("btn-preview-play");
    var mainBtn = document.getElementById("btn-preview-play-main");
    var statusEl = document.getElementById("preview-player-status");

    if (wave) wave.classList.toggle("is-playing", playing);
    if (iconBtn) iconBtn.textContent = playing ? "■" : "▶";
    if (mainBtn) {
      mainBtn.textContent = playing ? "■ Dừng nghe" : "▶ Nghe mẫu";
      mainBtn.classList.toggle("btn--danger", playing);
      mainBtn.classList.toggle("btn--primary", !playing);
    }
    if (statusEl && !playing) {
      statusEl.textContent = "Bấm ▶ Nghe mẫu để phát từng nốt theo BPM";
    }
  }

  function stopPlayback() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === "function") {
      window.MelodEduAudio.stopSequence();
    }
    state.activeStepIndex = -1;
    setPlayingUI(false);
    renderNoteStepper();
  }

  function renderNoteStepper() {
    var song = getSelectedSong();
    var listEl = document.getElementById("note-stepper-list");
    var progEl = document.getElementById("note-stepper-progress");
    if (!listEl || !song) return;

    var notes = getSongNotes(song);
    if (progEl) {
      var cur = state.activeStepIndex >= 0 ? state.activeStepIndex + 1 : 0;
      progEl.textContent = "Bước " + cur + " / " + notes.length;
    }

    clearNode(listEl);
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      var pill = document.createElement("div");
      pill.className = "note-pill";
      if (i === state.activeStepIndex) {
        pill.classList.add("is-active");
      } else if (state.activeStepIndex > i) {
        pill.classList.add("is-passed");
      }

      var vi = document.createElement("span");
      vi.className = "note-pill__vi";
      vi.textContent = n.label || n.note;

      var code = document.createElement("span");
      code.className = "note-pill__code";
      code.textContent = n.note;

      pill.appendChild(vi);
      pill.appendChild(code);
      listEl.appendChild(pill);
    }
  }

  function playSelectedSong() {
    var song = getSelectedSong();
    if (!song) return;

    if (state.isPlaying) {
      stopPlayback();
      return;
    }

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) {
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({ type: "warning", title: "Không hỗ trợ Web Audio", message: "Trình duyệt này không hỗ trợ phát âm thanh." });
      }
      return;
    }

    var notes = getSongNotes(song);
    var statusEl = document.getElementById("preview-player-status");

    window.MelodEduAudio.unlock().then(function () {
      setPlayingUI(true);
      window.MelodEduAudio.playSequence(notes, {
        tempoBpm: song.tempoBpm || 80,
        waveform: "triangle",
        onStep: function (idx, item) {
          state.activeStepIndex = idx;
          renderNoteStepper();
          if (statusEl) {
            statusEl.textContent = "Đang phát nốt " + (item.label || item.note) + " (" + item.note + ") · " + (song.tempoBpm || 80) + " BPM";
          }
        },
        onComplete: function () {
          state.activeStepIndex = -1;
          setPlayingUI(false);
          renderNoteStepper();
        }
      });
    });
  }

  function selectSong(songId, autoPlay) {
    stopPlayback();
    state.selectedSongId = songId;
    renderActiveSong();
    renderOtherSongsList();
    if (autoPlay) {
      playSelectedSong();
    }
  }

  function renderActiveSong() {
    var song = getSelectedSong();
    if (!song) return;
    var genre = state.genresById[song.genreId];
    var level = state.levelsById[song.levelId];

    var titleEl = document.getElementById("active-song-title");
    var metaEl = document.getElementById("active-song-meta");
    var levelEl = document.getElementById("active-song-level");
    var descEl = document.getElementById("active-song-desc");
    var fbLink = document.getElementById("btn-song-feedback");

    if (titleEl) titleEl.textContent = song.title;
    if (metaEl) {
      metaEl.textContent =
        (genre ? genre.name : "Giai điệu mẫu") +
        " · Nhịp " + (song.timeSignature || "4/4") +
        " · " + (song.tempoBpm || 80) + " BPM";
    }
    if (levelEl) levelEl.textContent = level ? level.name : "Cơ bản";
    if (descEl) descEl.textContent = song.description || "";
    if (fbLink) fbLink.setAttribute("href", "./visitor-music-feedback.html?songId=" + encodeURIComponent(song.id));

    renderNoteStepper();
  }

  function renderOtherSongsList() {
    var listEl = document.getElementById("other-songs-list");
    if (!listEl) return;
    clearNode(listEl);

    var iconClasses = ["icon-box", "icon-box icon-box--green", "icon-box icon-box--amber"];
    for (var i = 0; i < state.songs.length; i++) {
      var s = state.songs[i];
      var genre = state.genresById[s.genreId];
      var level = state.levelsById[s.levelId];

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "other-song-item" + (s.id === state.selectedSongId ? " is-selected" : "");

      var icon = document.createElement("span");
      icon.className = iconClasses[i % iconClasses.length];
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "♪";

      var info = document.createElement("span");
      info.className = "other-song-item__info";
      var t = document.createElement("span");
      t.className = "other-song-item__title";
      t.textContent = s.title;
      var m = document.createElement("span");
      m.className = "other-song-item__meta";
      m.textContent = (genre ? genre.name : "Mẫu") + " · " + (level ? level.name : "Cơ bản");
      info.appendChild(t);
      info.appendChild(m);

      var tempo = document.createElement("span");
      tempo.className = "badge badge--purple";
      tempo.textContent = (s.tempoBpm || 80) + " BPM";

      btn.appendChild(icon);
      btn.appendChild(info);
      btn.appendChild(tempo);

      (function (id) {
        btn.addEventListener("click", function () {
          selectSong(id, false);
        });
      })(s.id);

      listEl.appendChild(btn);
    }
  }

  function renderFilteredGrid() {
    var grid = document.getElementById("preview-songs-grid");
    var emptyEl = document.getElementById("preview-empty");
    if (!grid) return;

    var q = state.search.trim().toLowerCase();
    var filtered = [];
    for (var i = 0; i < state.songs.length; i++) {
      var s = state.songs[i];
      if (state.genreId && s.genreId !== state.genreId) continue;
      if (state.levelId && s.levelId !== state.levelId) continue;
      if (q) {
        var hay = ((s.title || "") + " " + (s.composer || "") + " " + (s.description || "")).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      filtered.push(s);
    }

    if (!filtered.length) {
      grid.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    grid.hidden = false;
    clearNode(grid);

    var thumbBg = ["", "media-card__thumb--amber", "media-card__thumb--green"];
    for (var j = 0; j < filtered.length; j++) {
      var song = filtered[j];
      var genre = state.genresById[song.genreId];
      var level = state.levelsById[song.levelId];

      var card = document.createElement("article");
      card.className = "media-card";

      var thumb = document.createElement("div");
      thumb.className = "media-card__thumb" + (thumbBg[j % 3] ? " " + thumbBg[j % 3] : "");
      thumb.setAttribute("aria-hidden", "true");
      thumb.textContent = "♫";

      var header = document.createElement("div");
      header.className = "media-card__header";
      var h3 = document.createElement("h3");
      h3.className = "media-card__title";
      h3.textContent = song.title;
      var lvlBadge = document.createElement("span");
      lvlBadge.className = "badge badge--success";
      lvlBadge.textContent = level ? level.name : "Cơ bản";
      header.appendChild(h3);
      header.appendChild(lvlBadge);

      var meta = document.createElement("p");
      meta.className = "media-card__meta";
      meta.textContent = (genre ? genre.name : "Giai điệu mẫu") + " · " + (song.timeSignature || "4/4") + " · " + (song.tempoBpm || 80) + " BPM";

      var actions = document.createElement("div");
      actions.className = "media-card__actions";

      var playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "btn btn--soft btn--sm";
      playBtn.textContent = "▶ Nghe mẫu";
      (function (id) {
        playBtn.addEventListener("click", function () {
          selectSong(id, true);
          var ws = document.getElementById("preview-workspace");
          if (ws) ws.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      })(song.id);

      var fbBtn = document.createElement("a");
      fbBtn.className = "btn btn--outline btn--sm";
      fbBtn.setAttribute("href", "./visitor-music-feedback.html?songId=" + encodeURIComponent(song.id));
      fbBtn.textContent = "Góp ý";

      actions.appendChild(playBtn);
      actions.appendChild(fbBtn);

      card.appendChild(thumb);
      card.appendChild(header);
      card.appendChild(meta);
      card.appendChild(actions);
      grid.appendChild(card);
    }
  }

  function loadPreviewData() {
    var loadingEl = document.getElementById("preview-loading");
    var errorEl = document.getElementById("preview-error");
    var errorMsg = document.getElementById("preview-error-msg");
    var workspace = document.getElementById("preview-workspace");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (workspace) workspace.hidden = true;

    if (!window.MelodEduAPI) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    Promise.all([
      window.MelodEduAPI.list("songs", { filters: { status: "published" }, limit: 30 }),
      window.MelodEduAPI.list("sheetNotes", { limit: 30 }),
      window.MelodEduAPI.list("genres", { filters: { status: "active" }, limit: 20 }),
      window.MelodEduAPI.list("levels", { filters: { status: "active" }, limit: 20 })
    ])
      .then(function (results) {
        var songsRes = results[0];
        var sheetsRes = results[1];
        var genresRes = results[2];
        var levelsRes = results[3];

        if (loadingEl) loadingEl.hidden = true;

        if (!songsRes || !songsRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = "Lỗi tải danh sách bài hát mẫu.";
          return;
        }

        state.songs = songsRes.data || [];
        state.sheetsBySongId = {};
        if (sheetsRes && sheetsRes.ok && Array.isArray(sheetsRes.data)) {
          for (var i = 0; i < sheetsRes.data.length; i++) {
            state.sheetsBySongId[sheetsRes.data[i].songId] = sheetsRes.data[i];
          }
        }

        var gSel = document.getElementById("preview-genre-filter");
        state.genresById = {};
        if (genresRes && genresRes.ok && Array.isArray(genresRes.data)) {
          if (gSel) {
            clearNode(gSel);
            var dg = document.createElement("option");
            dg.value = "";
            dg.textContent = "Tất cả thể loại";
            gSel.appendChild(dg);
          }
          for (var g = 0; g < genresRes.data.length; g++) {
            state.genresById[genresRes.data[g].id] = genresRes.data[g];
            if (gSel) {
              var og = document.createElement("option");
              og.value = genresRes.data[g].id;
              og.textContent = genresRes.data[g].name;
              gSel.appendChild(og);
            }
          }
        }

        var lSel = document.getElementById("preview-level-filter");
        state.levelsById = {};
        if (levelsRes && levelsRes.ok && Array.isArray(levelsRes.data)) {
          if (lSel) {
            clearNode(lSel);
            var dl = document.createElement("option");
            dl.value = "";
            dl.textContent = "Tất cả cấp độ";
            lSel.appendChild(dl);
          }
          for (var l = 0; l < levelsRes.data.length; l++) {
            state.levelsById[levelsRes.data[l].id] = levelsRes.data[l];
            if (lSel) {
              var ol = document.createElement("option");
              ol.value = levelsRes.data[l].id;
              ol.textContent = levelsRes.data[l].name;
              lSel.appendChild(ol);
            }
          }
        }

        if (state.songs.length) {
          state.selectedSongId = state.songs[0].id;
          if (workspace) workspace.hidden = false;
          renderActiveSong();
          renderOtherSongsList();
        }
        renderFilteredGrid();
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  function bindEvents() {
    var playIconBtn = document.getElementById("btn-preview-play");
    var playMainBtn = document.getElementById("btn-preview-play-main");
    var retryBtn = document.getElementById("btn-preview-retry");
    var searchEl = document.getElementById("preview-search");
    var genreSel = document.getElementById("preview-genre-filter");
    var levelSel = document.getElementById("preview-level-filter");
    var clearBtn = document.getElementById("btn-preview-clear");
    var resetBtn = document.getElementById("btn-preview-reset");

    function resetFilters() {
      state.search = "";
      state.genreId = "";
      state.levelId = "";
      if (searchEl) searchEl.value = "";
      if (genreSel) genreSel.value = "";
      if (levelSel) levelSel.value = "";
      renderFilteredGrid();
    }

    if (playIconBtn) playIconBtn.addEventListener("click", playSelectedSong);
    if (playMainBtn) playMainBtn.addEventListener("click", playSelectedSong);
    if (retryBtn) retryBtn.addEventListener("click", loadPreviewData);
    if (searchEl) searchEl.addEventListener("input", function () { state.search = searchEl.value; renderFilteredGrid(); });
    if (genreSel) genreSel.addEventListener("change", function () { state.genreId = genreSel.value; renderFilteredGrid(); });
    if (levelSel) levelSel.addEventListener("change", function () { state.levelId = levelSel.value; renderFilteredGrid(); });
    if (clearBtn) clearBtn.addEventListener("click", resetFilters);
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);

    window.addEventListener("beforeunload", stopPlayback);
  }

  function init() {
    buildWaveform();
    bindEvents();
    loadPreviewData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
