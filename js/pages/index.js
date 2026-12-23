/**
 * MelodEdu – Trang chủ (TASK-19)
 * Nhánh: feature/task-19-index
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 *
 * Chức năng:
 * - Khởi tạo tương tác minh họa nhịp 4/4 (80 BPM) bằng window.MelodEduAudio.
 * - Nạp bài học nhạc lý và bài hát mẫu từ dữ liệu chung (db.json) qua window.MelodEduAPI.
 * - Xử lý đầy đủ các trạng thái dữ liệu: loading (skeleton), empty, error (có nút thử lại).
 * - Cập nhật điều hướng nhanh nếu người dùng đã có phiên đăng nhập mô phỏng.
 */
(function (window, document) {
  "use strict";

  var SAMPLE_LIMIT = 3;
  var BEAT_LABELS = {
    1: "Phách 1 · Mạnh",
    2: "Phách 2 · Nhẹ",
    3: "Phách 3 · Vừa",
    4: "Phách 4 · Nhẹ"
  };

  /* ------------------------------------------------------------------------
     1. TIỆN ÍCH DOM AN TOÀN (CHỐNG XSS BẰNG textContent)
     ------------------------------------------------------------------------ */
  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) {
      el.className = className;
    }
    if (typeof text === "string") {
      el.textContent = text;
    }
    return el;
  }

  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function buildLookupMap(items) {
    var map = {};
    if (!Array.isArray(items)) return map;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].id) {
        map[items[i].id] = items[i];
      }
    }
    return map;
  }

  function getDashboardPathByRole(role) {
    if (role === "teacher") return "./pages/teacher-dashboard.html";
    if (role === "admin") return "./pages/admin-dashboard.html";
    return "./pages/student-dashboard.html";
  }

  /* ------------------------------------------------------------------------
     2. CẬP NHẬT ĐIỀU HƯỚNG NẾU ĐÃ CÓ PHIÊN ĐĂNG NHẬP MÔ PHỎNG
     ------------------------------------------------------------------------ */
  function syncSessionActions() {
    if (!window.MelodEduAPI || typeof window.MelodEduAPI.getCurrentUser !== "function") {
      return;
    }

    var currentUser = window.MelodEduAPI.getCurrentUser();
    if (!currentUser || !currentUser.role) {
      return;
    }

    var dashboardUrl = getDashboardPathByRole(currentUser.role);
    var headerLoginBtn = document.getElementById("header-login-btn");
    var mobileLoginBtn = document.getElementById("mobile-login-btn");
    var heroStartBtn = document.getElementById("hero-start-btn");
    var studentRoleBtn = document.getElementById("role-student-btn");
    var teacherRoleBtn = document.getElementById("role-teacher-btn");

    if (headerLoginBtn) {
      headerLoginBtn.textContent = "Vào không gian";
      headerLoginBtn.setAttribute("href", dashboardUrl);
    }
    if (mobileLoginBtn) {
      mobileLoginBtn.textContent = "Vào không gian";
      mobileLoginBtn.setAttribute("href", dashboardUrl);
    }
    if (heroStartBtn) {
      heroStartBtn.textContent = "Tiếp tục học";
      heroStartBtn.setAttribute("href", dashboardUrl);
    }
    if (currentUser.role === "student" && studentRoleBtn) {
      studentRoleBtn.textContent = "Vào học";
      studentRoleBtn.setAttribute("href", "./pages/student-dashboard.html");
    }
    if (currentUser.role === "teacher" && teacherRoleBtn) {
      teacherRoleBtn.textContent = "Vào giảng dạy";
      teacherRoleBtn.setAttribute("href", "./pages/teacher-dashboard.html");
    }
  }

  /* ------------------------------------------------------------------------
     3. TƯƠNG TÁC MINH HỌA NHỊP 4/4 (WEB AUDIO API)
     ------------------------------------------------------------------------ */
  function initBeatMeter() {
    var toggleBtn = document.getElementById("beat-meter-toggle");
    var toggleLabel = document.getElementById("beat-meter-toggle-label");
    var captionEl = document.getElementById("beat-meter-caption");
    var beatButtons = document.querySelectorAll(".beat-meter__beat[data-beat]");

    if (!toggleBtn || !beatButtons.length) return;

    var isPlaying = false;
    var activeFlashTimer = null;

    function highlightBeat(beatNumber, isRunning) {
      for (var i = 0; i < beatButtons.length; i++) {
        var btn = beatButtons[i];
        var num = Number(btn.getAttribute("data-beat"));
        btn.classList.toggle("is-current", num === beatNumber);
        btn.classList.toggle("is-accent", isRunning ? num === beatNumber : num === 1);
      }

      if (captionEl && BEAT_LABELS[beatNumber]) {
        captionEl.textContent = isRunning
          ? BEAT_LABELS[beatNumber] + " (80 BPM)"
          : BEAT_LABELS[beatNumber];
      }
    }

    function resetBeatVisual() {
      for (var i = 0; i < beatButtons.length; i++) {
        var btn = beatButtons[i];
        var num = Number(btn.getAttribute("data-beat"));
        btn.classList.remove("is-current");
        btn.classList.toggle("is-accent", num === 1);
      }
      if (captionEl) {
        captionEl.textContent = "Mạnh · Nhẹ · Vừa · Nhẹ";
      }
    }

    function stopDemoMetronome() {
      isPlaying = false;
      if (window.MelodEduAudio && typeof window.MelodEduAudio.stopMetronome === "function") {
        window.MelodEduAudio.stopMetronome();
      }
      toggleBtn.classList.remove("is-playing");
      toggleBtn.setAttribute("aria-pressed", "false");
      toggleBtn.setAttribute("aria-label", "Phát thử nhịp 4/4 tốc độ 80 BPM");
      var iconEl = toggleBtn.querySelector(".beat-meter__toggle-icon");
      if (iconEl) iconEl.textContent = "▶";
      if (toggleLabel) toggleLabel.textContent = "♩ = 80 BPM";
      resetBeatVisual();
    }

    toggleBtn.addEventListener("click", function () {
      if (isPlaying) {
        stopDemoMetronome();
        return;
      }

      if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) {
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "warning",
            title: "Trình duyệt không hỗ trợ Web Audio",
            message: "Không thể phát âm thanh nhịp 4/4 trên thiết bị này."
          });
        }
        return;
      }

      window.MelodEduAudio.unlock().then(function () {
        isPlaying = true;
        toggleBtn.classList.add("is-playing");
        toggleBtn.setAttribute("aria-pressed", "true");
        toggleBtn.setAttribute("aria-label", "Dừng phát nhịp 4/4");
        var iconEl = toggleBtn.querySelector(".beat-meter__toggle-icon");
        if (iconEl) iconEl.textContent = "■";
        if (toggleLabel) toggleLabel.textContent = "Đang phát · 80 BPM";

        window.MelodEduAudio.startMetronome({
          bpm: 80,
          beatsPerBar: 4,
          onBeat: function (beatNumber) {
            highlightBeat(beatNumber, true);
          }
        });
      });
    });

    for (var i = 0; i < beatButtons.length; i++) {
      beatButtons[i].addEventListener("click", function (event) {
        var btn = event.currentTarget;
        var beatNum = Number(btn.getAttribute("data-beat"));
        var accent = btn.getAttribute("data-accent") || "light";

        if (isPlaying) {
          stopDemoMetronome();
        }

        highlightBeat(beatNum, false);
        if (activeFlashTimer) {
          window.clearTimeout(activeFlashTimer);
        }
        activeFlashTimer = window.setTimeout(resetBeatVisual, 700);

        if (window.MelodEduAudio && window.MelodEduAudio.isSupported()) {
          window.MelodEduAudio.unlock().then(function () {
            window.MelodEduAudio.playBeat(accent);
          });
        }
      });
    }

    window.addEventListener("beforeunload", function () {
      if (isPlaying) {
        stopDemoMetronome();
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. RENDER CÁC TRẠNG THÁI DỮ LIỆU & THẺ HỌC LIỆU MẪU
     ------------------------------------------------------------------------ */
  function renderSkeletons(container) {
    clearNode(container);
    for (var i = 0; i < SAMPLE_LIMIT; i++) {
      var card = createEl("div", "card sample-skeleton");
      card.setAttribute("aria-hidden", "true");
      card.appendChild(createEl("div", "skeleton skeleton--short"));
      card.appendChild(createEl("div", "skeleton skeleton--title"));
      card.appendChild(createEl("div", "skeleton skeleton--line"));
      card.appendChild(createEl("div", "skeleton skeleton--line"));
      container.appendChild(card);
    }
  }

  function renderEmptyState(container, title, description, linkHref, linkText) {
    clearNode(container);
    var box = createEl("div", "empty-state empty-state--centered sample-state");
    box.appendChild(createEl("h3", "empty-state__title", title));
    box.appendChild(createEl("p", "empty-state__desc", description));

    if (linkHref && linkText) {
      var action = createEl("a", "btn btn--soft btn--sm", linkText);
      action.setAttribute("href", linkHref);
      box.appendChild(action);
    }
    container.appendChild(box);
  }

  function renderErrorState(container, message, onRetry) {
    clearNode(container);
    var wrapper = createEl("div", "sample-state");
    var alertBox = createEl("div", "alert alert--danger");
    alertBox.setAttribute("role", "alert");

    var icon = createEl("span", "alert__icon", "!");
    icon.setAttribute("aria-hidden", "true");

    var content = createEl("div", "alert__content");
    content.appendChild(createEl("strong", "alert__title", "Không thể tải học liệu mẫu"));
    content.appendChild(createEl("span", "", message || "Vui lòng kiểm tra kết nối máy chủ cục bộ (Live Server) và thử lại."));

    alertBox.appendChild(icon);
    alertBox.appendChild(content);

    if (typeof onRetry === "function") {
      var retryBtn = createEl("button", "btn btn--outline btn--sm", "Thử tải lại");
      retryBtn.type = "button";
      retryBtn.addEventListener("click", onRetry);
      alertBox.appendChild(retryBtn);
    }

    wrapper.appendChild(alertBox);
    container.appendChild(wrapper);
  }

  function renderLessons(container, lessons, levelMap) {
    if (!lessons.length) {
      renderEmptyState(
        container,
        "Chưa có bài học công khai",
        "Kho bài học nhạc lý hiện chưa có bài học nào được xuất bản.",
        "./pages/visitor-music-overview.html",
        "Xem tổng quan khóa học"
      );
      return;
    }

    clearNode(container);
    for (var i = 0; i < lessons.length; i++) {
      var lesson = lessons[i];
      var level = levelMap[lesson.levelId];
      var levelName = level ? level.name : "Cơ bản";

      var card = createEl("article", "card card--hoverable sample-card");

      var top = createEl("div", "sample-card__top");
      top.appendChild(createEl("span", "badge badge--purple", levelName));
      top.appendChild(createEl("span", "sample-card__meta-tag", lesson.topic || "Nhạc lý"));

      var title = createEl("h3", "sample-card__title", lesson.title || "Bài học nhạc lý");
      var summary = createEl("p", "sample-card__summary", lesson.summary || "Khám phá kiến thức âm nhạc nền tảng cùng MelodEdu.");

      var footer = createEl("div", "sample-card__footer");
      var durationText = lesson.durationMinutes ? lesson.durationMinutes + " phút" : "Tự học";
      footer.appendChild(createEl("span", "sample-card__extra", "Thời lượng: " + durationText));

      var link = createEl("a", "btn btn--soft btn--xs", "Xem bài học");
      link.setAttribute("href", "./pages/visitor-music-overview.html");
      footer.appendChild(link);

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(summary);
      card.appendChild(footer);
      container.appendChild(card);
    }
  }

  function renderSongs(container, songs, levelMap, genreMap) {
    if (!songs.length) {
      renderEmptyState(
        container,
        "Chưa có bài hát mẫu",
        "Thư viện hiện chưa có bài hát mẫu nào ở trạng thái công khai.",
        "./pages/visitor-song-preview.html",
        "Mở thư viện bài hát"
      );
      return;
    }

    clearNode(container);
    for (var i = 0; i < songs.length; i++) {
      var song = songs[i];
      var level = levelMap[song.levelId];
      var genre = genreMap[song.genreId];
      var levelName = level ? level.name : "Cơ bản";
      var genreName = genre ? genre.name : "Giai điệu mẫu";

      var card = createEl("article", "card card--hoverable sample-card");

      var top = createEl("div", "sample-card__top");
      top.appendChild(createEl("span", "badge badge--success", genreName));
      top.appendChild(createEl("span", "sample-card__meta-tag", levelName));

      var title = createEl("h3", "sample-card__title", song.title || "Bài hát mẫu");
      var desc = createEl("p", "sample-card__summary", song.description || "Nghe thử giai điệu và luyện đọc nốt từng bước.");

      var footer = createEl("div", "sample-card__footer");
      var tempoInfo = (song.timeSignature || "4/4") + " · " + (song.tempoBpm || 80) + " BPM";
      footer.appendChild(createEl("span", "sample-card__extra", tempoInfo));

      var link = createEl("a", "btn btn--soft btn--xs", "Nghe mẫu");
      link.setAttribute("href", "./pages/visitor-song-preview.html");
      footer.appendChild(link);

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(footer);
      container.appendChild(card);
    }
  }

  /* ------------------------------------------------------------------------
     5. NẠP DỮ LIỆU CHUNG TỪ MelodEduAPI (db.json)
     ------------------------------------------------------------------------ */
  function loadFeaturedContent() {
    var lessonsContainer = document.getElementById("lessons-container");
    var songsContainer = document.getElementById("songs-container");
    if (!lessonsContainer || !songsContainer) return;

    if (!window.MelodEduAPI || typeof window.MelodEduAPI.list !== "function") {
      var missingMsg = "Module dữ liệu chung (js/api.js) chưa sẵn sàng.";
      renderErrorState(lessonsContainer, missingMsg, loadFeaturedContent);
      renderErrorState(songsContainer, missingMsg, loadFeaturedContent);
      return;
    }

    renderSkeletons(lessonsContainer);
    renderSkeletons(songsContainer);

    Promise.all([
      window.MelodEduAPI.list("lessons", {
        filters: { status: "published" },
        sortBy: "createdAt",
        sortOrder: "asc",
        page: 1,
        limit: SAMPLE_LIMIT
      }),
      window.MelodEduAPI.list("songs", {
        filters: { status: "published" },
        sortBy: "createdAt",
        sortOrder: "asc",
        page: 1,
        limit: SAMPLE_LIMIT
      }),
      window.MelodEduAPI.list("levels", { filters: { status: "active" }, limit: 20 }),
      window.MelodEduAPI.list("genres", { filters: { status: "active" }, limit: 20 })
    ])
      .then(function (results) {
        var lessonsRes = results[0];
        var songsRes = results[1];
        var levelsRes = results[2];
        var genresRes = results[3];

        var levelMap = levelsRes && levelsRes.ok ? buildLookupMap(levelsRes.data) : {};
        var genreMap = genresRes && genresRes.ok ? buildLookupMap(genresRes.data) : {};

        if (lessonsRes && lessonsRes.ok) {
          renderLessons(lessonsContainer, lessonsRes.data || [], levelMap);
        } else {
          renderErrorState(
            lessonsContainer,
            lessonsRes && lessonsRes.error ? lessonsRes.error.message : "Lỗi tải danh sách bài học.",
            loadFeaturedContent
          );
        }

        if (songsRes && songsRes.ok) {
          renderSongs(songsContainer, songsRes.data || [], levelMap, genreMap);
        } else {
          renderErrorState(
            songsContainer,
            songsRes && songsRes.error ? songsRes.error.message : "Lỗi tải danh sách bài hát mẫu.",
            loadFeaturedContent
          );
        }
      })
      .catch(function (err) {
        var msg = (err && err.message) || "Không thể đọc tệp db.json. Hãy mở dự án qua Live Server.";
        renderErrorState(lessonsContainer, msg, loadFeaturedContent);
        renderErrorState(songsContainer, msg, loadFeaturedContent);
      });
  }

  /* ------------------------------------------------------------------------
     6. KHỞI TẠO TRANG CHỦ
     ------------------------------------------------------------------------ */
  function init() {
    syncSessionActions();
    initBeatMeter();
    loadFeaturedContent();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
