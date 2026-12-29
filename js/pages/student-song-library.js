/**
 * MelodEdu – Thư viện bài hát học sinh (TASK-09)
 * Nhánh: feature/task-07-09-10-23-student-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var FAV_STORAGE_KEY = "melodedu_student_favorites";

  var state = {
    songs: [],
    sheetsBySongId: {},
    genresById: {},
    levelsById: {},
    favorites: [],
    search: "",
    genreId: "",
    levelId: "",
    onlyFavorites: false,
    playingSongId: null,
    playingNoteText: ""
  };

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function getInitials(name) {
    if (!name) return "MA";
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function loadFavorites() {
    try {
      var raw = window.localStorage.getItem(FAV_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      state.favorites = Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      state.favorites = [];
    }
  }

  function saveFavorites() {
    try {
      window.localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(state.favorites));
    } catch (_e) {}
    var favCountEl = document.getElementById("fav-count-header");
    if (favCountEl) favCountEl.textContent = String(state.favorites.length);
  }

  function isFavorite(songId) {
    return state.favorites.indexOf(songId) !== -1;
  }

  function toggleFavorite(songId) {
    var idx = state.favorites.indexOf(songId);
    if (idx === -1) {
      state.favorites.push(songId);
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({ type: "success", title: "Đã thêm vào Yêu thích", message: "Bài hát đã được lưu vào danh sách yêu thích." });
      }
    } else {
      state.favorites.splice(idx, 1);
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({ type: "info", title: "Đã bỏ Yêu thích", message: "Bài hát đã được gỡ khỏi danh sách yêu thích." });
      }
    }
    saveFavorites();
    renderSongsGrid();
  }

  /* ------------------------------------------------------------------------
     1. PHIÊN HỌC SINH MÔ PHỎNG
     ------------------------------------------------------------------------ */
  function syncSessionUI() {
    var banner = document.getElementById("student-auth-banner");
    var avatar = document.getElementById("topbar-avatar");
    var nameEl = document.getElementById("topbar-user-name");
    var user = window.MelodEduAPI ? window.MelodEduAPI.getCurrentUser() : null;

    if (user) {
      if (banner) banner.hidden = true;
      if (avatar) avatar.textContent = getInitials(user.fullName);
      if (nameEl) nameEl.textContent = user.fullName;
    } else {
      if (banner) banner.hidden = false;
      if (avatar) avatar.textContent = "MA";
      if (nameEl) nameEl.textContent = "Minh Anh (Mẫu)";
    }
  }

  function initSessionControls() {
    var activateBtn = document.getElementById("btn-activate-student");
    var logoutBtn = document.getElementById("topbar-logout-btn");

    if (activateBtn) {
      activateBtn.addEventListener("click", function () {
        if (!window.MelodEduAPI) return;
        window.MelodEduAPI.login("minhanh.student@melodedu.demo", "demo-password-student").then(function (res) {
          if (res && res.ok) {
            syncSessionUI();
            if (window.MelodEduUI) {
              window.MelodEduUI.toast({ type: "success", title: "Đã kích hoạt phiên Học sinh", message: "Xin chào " + res.data.fullName + "!" });
            }
          }
        });
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.MelodEduAPI) window.MelodEduAPI.logout();
        syncSessionUI();
      });
    }

    syncSessionUI();
  }

  /* ------------------------------------------------------------------------
     2. PHÁT THỬ GIAI ĐIỆU TỪ sheetNotes (WEB AUDIO API)
     ------------------------------------------------------------------------ */
  function stopSongPreview() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === "function") {
      window.MelodEduAudio.stopSequence();
    }
    state.playingSongId = null;
    state.playingNoteText = "";
    var banner = document.getElementById("songs-playing-banner");
    if (banner) banner.hidden = true;
    renderSongsGrid();
  }

  function toggleSongPreview(song) {
    if (state.playingSongId === song.id) {
      stopSongPreview();
      return;
    }

    var sheet = state.sheetsBySongId[song.id];
    var notes = sheet && Array.isArray(sheet.notes) && sheet.notes.length
      ? sheet.notes
      : [
          { note: "C4", label: "Đô", durationBeats: 1 },
          { note: "E4", label: "Mi", durationBeats: 1 },
          { note: "G4", label: "Sol", durationBeats: 1 },
          { note: "C5", label: "Đô", durationBeats: 1 }
        ];

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) {
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({ type: "warning", title: "Không hỗ trợ Web Audio", message: "Thiết bị này không thể phát giai điệu mẫu." });
      }
      return;
    }

    window.MelodEduAudio.unlock().then(function () {
      state.playingSongId = song.id;
      var banner = document.getElementById("songs-playing-banner");

      window.MelodEduAudio.playSequence(notes, {
        tempoBpm: song.tempoBpm || (sheet && sheet.tempoBpm) || 84,
        waveform: "triangle",
        onStep: function (idx, item) {
          var label = item.label || window.MelodEduAudio.getNoteLabelVi(item.note) || item.note;
          state.playingNoteText = "♪ Đang phát: " + label + " (" + item.note + ") · " + (idx + 1) + "/" + notes.length;
          if (banner) {
            banner.hidden = false;
            banner.textContent = song.title + " — " + state.playingNoteText;
          }
          var pill = document.querySelector('[data-playing-pill="' + song.id + '"]');
          if (pill) {
            pill.hidden = false;
            pill.textContent = state.playingNoteText;
          }
        },
        onComplete: function () {
          stopSongPreview();
        }
      });

      renderSongsGrid();
    });
  }

  /* ------------------------------------------------------------------------
     3. LỌC & RENDER LƯỚI BÀI HÁT
     ------------------------------------------------------------------------ */
  function createThumbSVG(index) {
    var palette = [
      { bg: "", circle: "#C3AAF1", stroke: "#5133B3" },
      { bg: "media-card__thumb--amber", circle: "#E9C77B", stroke: "#805000" },
      { bg: "media-card__thumb--green", circle: "#9DD5C9", stroke: "#0A625C" }
    ];
    var theme = palette[index % palette.length];
    var thumb = document.createElement("div");
    thumb.className = "media-card__thumb" + (theme.bg ? " " + theme.bg : "");
    thumb.setAttribute("aria-hidden", "true");
    thumb.innerHTML =
      '<svg class="song-card__art" viewBox="0 0 180 100" fill="none">' +
      '<circle cx="74" cy="50" r="34" stroke="' + theme.circle + '" stroke-width="1.5" fill="rgba(255,255,255,0.25)"></circle>' +
      '<path d="M110 66V30l20-4v34" stroke="' + theme.stroke + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      '<ellipse cx="104" cy="68" rx="7" ry="5" transform="rotate(-18 104 68)" fill="' + theme.stroke + '"></ellipse>' +
      '<ellipse cx="124" cy="62" rx="7" ry="5" transform="rotate(-18 124 62)" fill="' + theme.stroke + '"></ellipse>' +
      "</svg>";
    return thumb;
  }

  function getFilteredSongs() {
    var q = state.search.trim().toLowerCase();
    var list = [];

    for (var i = 0; i < state.songs.length; i++) {
      var s = state.songs[i];
      if (state.onlyFavorites && !isFavorite(s.id)) continue;
      if (state.genreId && s.genreId !== state.genreId) continue;
      if (state.levelId && s.levelId !== state.levelId) continue;
      if (q) {
        var hay = ((s.title || "") + " " + (s.composer || "") + " " + (s.description || "")).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      list.push(s);
    }
    return list;
  }

  function renderSongsGrid() {
    var grid = document.getElementById("songs-grid");
    var emptyEl = document.getElementById("songs-empty");
    var countEl = document.getElementById("songs-result-count");
    if (!grid) return;

    var filtered = getFilteredSongs();
    if (countEl) {
      countEl.textContent = filtered.length + " bài hát" + (state.onlyFavorites ? " yêu thích" : " phù hợp");
    }

    if (!filtered.length) {
      grid.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    grid.hidden = false;
    clearNode(grid);

    for (var i = 0; i < filtered.length; i++) {
      var song = filtered[i];
      var genre = state.genresById[song.genreId];
      var level = state.levelsById[song.levelId];
      var fav = isFavorite(song.id);
      var isPlaying = state.playingSongId === song.id;

      var card = document.createElement("article");
      card.className = "media-card song-card";

      // Nút trái tim yêu thích
      var favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = "song-card__fav" + (fav ? " is-favorite" : "");
      favBtn.setAttribute("aria-pressed", fav ? "true" : "false");
      favBtn.setAttribute("aria-label", fav ? "Bỏ yêu thích " + song.title : "Yêu thích " + song.title);
      favBtn.textContent = fav ? "♥" : "♡";
      (function (id) {
        favBtn.addEventListener("click", function () {
          toggleFavorite(id);
        });
      })(song.id);

      var thumb = createThumbSVG(i);

      var header = document.createElement("div");
      header.className = "media-card__header";
      var title = document.createElement("h2");
      title.className = "media-card__title";
      title.textContent = song.title;
      var lvlBadge = document.createElement("span");
      lvlBadge.className = "badge " + (i % 3 === 1 ? "badge--warning" : "badge--success");
      lvlBadge.textContent = level ? level.name : "Cơ bản";
      header.appendChild(title);
      header.appendChild(lvlBadge);

      var meta = document.createElement("p");
      meta.className = "media-card__meta";
      meta.textContent =
        (genre ? genre.name : "Giai điệu mẫu") +
        " · " + (song.timeSignature || "4/4") +
        " · " + (song.tempoBpm || 80) + " BPM";

      var desc = document.createElement("p");
      desc.className = "song-card__desc";
      desc.textContent = song.description || ("Biên soạn: " + (song.composer || "MelodEdu"));

      var playingPill = document.createElement("div");
      playingPill.className = "song-card__playing-pill";
      playingPill.setAttribute("data-playing-pill", song.id);
      playingPill.hidden = !isPlaying;
      playingPill.textContent = isPlaying ? (state.playingNoteText || "♪ Đang phát giai điệu...") : "";

      var actions = document.createElement("div");
      actions.className = "media-card__actions";

      var playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = isPlaying ? "btn btn--danger btn--sm" : "btn btn--soft btn--sm";
      playBtn.textContent = isPlaying ? "■ Dừng" : "▶ Nghe thử";
      (function (sObj) {
        playBtn.addEventListener("click", function () {
          toggleSongPreview(sObj);
        });
      })(song);

      var pianoLink = document.createElement("a");
      pianoLink.className = "btn btn--outline btn--sm";
      pianoLink.setAttribute("href", "./student-note-piano.html");
      pianoLink.textContent = "Luyện trên Piano";

      actions.appendChild(playBtn);
      actions.appendChild(pianoLink);

      card.appendChild(favBtn);
      card.appendChild(thumb);
      card.appendChild(header);
      card.appendChild(meta);
      card.appendChild(desc);
      card.appendChild(playingPill);
      card.appendChild(actions);
      grid.appendChild(card);
    }
  }

  /* ------------------------------------------------------------------------
     4. NẠP DỮ LIỆU TỪ MelodEduAPI
     ------------------------------------------------------------------------ */
  function loadLibraryData() {
    var loadingEl = document.getElementById("songs-loading");
    var errorEl = document.getElementById("songs-error");
    var errorMsg = document.getElementById("songs-error-msg");
    var emptyEl = document.getElementById("songs-empty");
    var grid = document.getElementById("songs-grid");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    if (grid) grid.hidden = true;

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
          if (errorMsg) errorMsg.textContent = (songsRes && songsRes.error && songsRes.error.message) || "Lỗi tải bài hát.";
          return;
        }

        state.songs = songsRes.data || [];
        state.sheetsBySongId = {};
        if (sheetsRes && sheetsRes.ok && Array.isArray(sheetsRes.data)) {
          for (var i = 0; i < sheetsRes.data.length; i++) {
            state.sheetsBySongId[sheetsRes.data[i].songId] = sheetsRes.data[i];
          }
        }

        var genreSel = document.getElementById("filter-genre");
        state.genresById = {};
        if (genresRes && genresRes.ok && Array.isArray(genresRes.data)) {
          if (genreSel) {
            clearNode(genreSel);
            var defG = document.createElement("option");
            defG.value = "";
            defG.textContent = "Tất cả thể loại";
            genreSel.appendChild(defG);
          }
          for (var g = 0; g < genresRes.data.length; g++) {
            state.genresById[genresRes.data[g].id] = genresRes.data[g];
            if (genreSel) {
              var optG = document.createElement("option");
              optG.value = genresRes.data[g].id;
              optG.textContent = genresRes.data[g].name;
              genreSel.appendChild(optG);
            }
          }
        }

        var levelSel = document.getElementById("filter-level");
        state.levelsById = {};
        if (levelsRes && levelsRes.ok && Array.isArray(levelsRes.data)) {
          if (levelSel) {
            clearNode(levelSel);
            var defL = document.createElement("option");
            defL.value = "";
            defL.textContent = "Tất cả cấp độ";
            levelSel.appendChild(defL);
          }
          for (var l = 0; l < levelsRes.data.length; l++) {
            state.levelsById[levelsRes.data[l].id] = levelsRes.data[l];
            if (levelSel) {
              var optL = document.createElement("option");
              optL.value = levelsRes.data[l].id;
              optL.textContent = levelsRes.data[l].name;
              levelSel.appendChild(optL);
            }
          }
        }

        renderSongsGrid();
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  /* ------------------------------------------------------------------------
     5. GẮN SỰ KIỆN & KHỞI TẠO
     ------------------------------------------------------------------------ */
  function bindEvents() {
    var searchInput = document.getElementById("song-search");
    var genreSel = document.getElementById("filter-genre");
    var levelSel = document.getElementById("filter-level");
    var clearBtn = document.getElementById("btn-clear-filters");
    var resetEmptyBtn = document.getElementById("btn-songs-reset-empty");
    var retryBtn = document.getElementById("btn-songs-retry");
    var quickFavBtn = document.getElementById("btn-quick-fav-filter");
    var tabAll = document.getElementById("tab-all-songs");
    var tabFav = document.getElementById("tab-fav-songs");

    function resetAllFilters() {
      state.search = "";
      state.genreId = "";
      state.levelId = "";
      state.onlyFavorites = false;
      if (searchInput) searchInput.value = "";
      if (genreSel) genreSel.value = "";
      if (levelSel) levelSel.value = "";
      if (tabAll && window.MelodEduUI) window.MelodEduUI.selectTab(tabAll, false);
      renderSongsGrid();
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = searchInput.value;
        renderSongsGrid();
      });
    }
    if (genreSel) {
      genreSel.addEventListener("change", function () {
        state.genreId = genreSel.value;
        renderSongsGrid();
      });
    }
    if (levelSel) {
      levelSel.addEventListener("change", function () {
        state.levelId = levelSel.value;
        renderSongsGrid();
      });
    }
    if (clearBtn) clearBtn.addEventListener("click", resetAllFilters);
    if (resetEmptyBtn) resetEmptyBtn.addEventListener("click", resetAllFilters);
    if (retryBtn) retryBtn.addEventListener("click", loadLibraryData);

    if (quickFavBtn) {
      quickFavBtn.addEventListener("click", function () {
        state.onlyFavorites = !state.onlyFavorites;
        var targetTab = state.onlyFavorites ? tabFav : tabAll;
        if (targetTab && window.MelodEduUI) window.MelodEduUI.selectTab(targetTab, false);
        renderSongsGrid();
      });
    }

    document.addEventListener("melodedu:tabchange", function (event) {
      if (!event.detail || !event.detail.tab) return;
      var mode = event.detail.tab.getAttribute("data-filter-tab");
      if (mode === "favorites") {
        state.onlyFavorites = true;
        renderSongsGrid();
      } else if (mode === "all") {
        state.onlyFavorites = false;
        renderSongsGrid();
      }
    });

    window.addEventListener("beforeunload", stopSongPreview);
  }

  function init() {
    loadFavorites();
    saveFavorites();
    initSessionControls();
    bindEvents();
    loadLibraryData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
