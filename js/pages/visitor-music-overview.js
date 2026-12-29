/**
 * MelodEdu – Khám phá khóa học âm nhạc (TASK-04)
 * Nhánh: feature/task-04-05-06-visitor-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var state = {
    levels: [],
    levelsById: {},
    lessons: [],
    search: "",
    levelId: "",
    topic: ""
  };

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function createLevelThumb(index) {
    var themes = [
      { bg: "", circle: "#C3AAF1", stroke: "#5133B3" },
      { bg: "media-card__thumb--green", circle: "#9DD5C9", stroke: "#0A625C" },
      { bg: "media-card__thumb--amber", circle: "#E9C77B", stroke: "#805000" }
    ];
    var t = themes[index % themes.length];
    var div = document.createElement("div");
    div.className = "media-card__thumb" + (t.bg ? " " + t.bg : "");
    div.setAttribute("aria-hidden", "true");
    div.innerHTML =
      '<svg class="level-card__art" viewBox="0 0 180 100" fill="none">' +
      '<circle cx="72" cy="50" r="34" stroke="' + t.circle + '" stroke-width="1.5" fill="rgba(255,255,255,0.22)"></circle>' +
      '<path d="M110 66V30l20-4v34" stroke="' + t.stroke + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      '<ellipse cx="104" cy="68" rx="7" ry="5" transform="rotate(-18 104 68)" fill="' + t.stroke + '"></ellipse>' +
      '<ellipse cx="124" cy="62" rx="7" ry="5" transform="rotate(-18 124 62)" fill="' + t.stroke + '"></ellipse>' +
      "</svg>";
    return div;
  }

  function renderLevelsGrid() {
    var grid = document.getElementById("levels-grid");
    if (!grid) return;
    clearNode(grid);

    var featured = state.levels.slice(0, 3);
    for (var i = 0; i < featured.length; i++) {
      var lvl = featured[i];
      var count = 0;
      for (var j = 0; j < state.lessons.length; j++) {
        if (state.lessons[j].levelId === lvl.id) count += 1;
      }

      var card = document.createElement("article");
      card.className = "media-card";
      card.appendChild(createLevelThumb(i));

      var header = document.createElement("div");
      header.className = "media-card__header";
      var h3 = document.createElement("h3");
      h3.className = "media-card__title";
      h3.textContent = lvl.name;
      var badge = document.createElement("span");
      badge.className = "badge " + (i === 0 ? "badge--purple" : (i === 1 ? "badge--success" : "badge--warning"));
      badge.textContent = count + " bài học";
      header.appendChild(h3);
      header.appendChild(badge);

      var desc = document.createElement("p");
      desc.className = "media-card__meta";
      desc.textContent = lvl.description || "Lộ trình thực hành âm nhạc bài bản từng bước.";

      var actions = document.createElement("div");
      actions.className = "media-card__actions";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn--soft btn--sm";
      btn.textContent = "Xem nội dung";
      (function (id) {
        btn.addEventListener("click", function () {
          state.levelId = id;
          var sel = document.getElementById("lesson-level-filter");
          if (sel) sel.value = id;
          renderLessonsGrid();
          var catalog = document.getElementById("lessons-catalog");
          if (catalog) catalog.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      })(lvl.id);
      actions.appendChild(btn);

      card.appendChild(header);
      card.appendChild(desc);
      card.appendChild(actions);
      grid.appendChild(card);
    }
  }

  function openLessonPreviewModal(lesson, triggerEl) {
    var titleEl = document.getElementById("preview-modal-title");
    var levelEl = document.getElementById("preview-modal-level");
    var metaEl = document.getElementById("preview-modal-meta");
    var sumEl = document.getElementById("preview-modal-summary");
    var contentEl = document.getElementById("preview-modal-content");
    var lvl = state.levelsById[lesson.levelId];

    if (titleEl) titleEl.textContent = lesson.title;
    if (levelEl) levelEl.textContent = lvl ? lvl.name : "Cơ bản";
    if (metaEl) metaEl.textContent = (lesson.topic || "Nhạc lý") + " · " + (lesson.durationMinutes || 15) + " phút";
    if (sumEl) sumEl.textContent = lesson.summary || "";
    if (contentEl) contentEl.textContent = lesson.content || "Đăng ký tài khoản miễn phí để mở toàn bộ bài tập tương tác và thực hành trên bàn phím Piano.";

    if (window.MelodEduUI) {
      window.MelodEduUI.openModal("lesson-preview-modal", triggerEl);
    }
  }

  function getFilteredLessons() {
    var q = state.search.trim().toLowerCase();
    var list = [];
    for (var i = 0; i < state.lessons.length; i++) {
      var l = state.lessons[i];
      if (state.levelId && l.levelId !== state.levelId) continue;
      if (state.topic && l.topic !== state.topic) continue;
      if (q) {
        var hay = ((l.title || "") + " " + (l.summary || "") + " " + (l.topic || "")).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      list.push(l);
    }
    return list;
  }

  function renderLessonsGrid() {
    var grid = document.getElementById("lessons-grid");
    var emptyEl = document.getElementById("overview-empty");
    var countEl = document.getElementById("lessons-count-text");
    if (!grid) return;

    var filtered = getFilteredLessons();
    if (countEl) countEl.textContent = "Hiển thị " + filtered.length + " bài học nhạc lý công khai.";

    if (!filtered.length) {
      grid.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    grid.hidden = false;
    clearNode(grid);

    for (var i = 0; i < filtered.length; i++) {
      var lesson = filtered[i];
      var lvl = state.levelsById[lesson.levelId];

      var card = document.createElement("article");
      card.className = "card card--hoverable lesson-card";

      var top = document.createElement("div");
      top.className = "lesson-card__top";
      var lvlBadge = document.createElement("span");
      lvlBadge.className = "badge badge--purple";
      lvlBadge.textContent = lvl ? lvl.name : "Cơ bản";
      var topicTag = document.createElement("span");
      topicTag.className = "text-xs text-muted";
      topicTag.textContent = lesson.topic || "Nhạc lý";
      top.appendChild(lvlBadge);
      top.appendChild(topicTag);

      var title = document.createElement("h3");
      title.className = "lesson-card__title";
      title.textContent = lesson.title;

      var summary = document.createElement("p");
      summary.className = "lesson-card__summary";
      summary.textContent = lesson.summary || "";

      var footer = document.createElement("div");
      footer.className = "lesson-card__footer";
      var dur = document.createElement("span");
      dur.className = "text-xs text-muted";
      dur.textContent = (lesson.durationMinutes || 15) + " phút";

      var previewBtn = document.createElement("button");
      previewBtn.type = "button";
      previewBtn.className = "btn btn--soft btn--xs";
      previewBtn.textContent = "Xem trước nội dung";
      (function (item) {
        previewBtn.addEventListener("click", function (event) {
          openLessonPreviewModal(item, event.currentTarget);
        });
      })(lesson);

      footer.appendChild(dur);
      footer.appendChild(previewBtn);

      card.appendChild(top);
      card.appendChild(title);
      card.appendChild(summary);
      card.appendChild(footer);
      grid.appendChild(card);
    }
  }

  function loadOverviewData() {
    var loadingEl = document.getElementById("overview-loading");
    var errorEl = document.getElementById("overview-error");
    var errorMsg = document.getElementById("overview-error-msg");
    var emptyEl = document.getElementById("overview-empty");
    var grid = document.getElementById("lessons-grid");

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
      window.MelodEduAPI.list("levels", { filters: { status: "active" }, sortBy: "order", sortOrder: "asc", limit: 20 }),
      window.MelodEduAPI.list("lessons", { filters: { status: "published" }, sortBy: "createdAt", sortOrder: "asc", limit: 30 })
    ])
      .then(function (results) {
        var lvlRes = results[0];
        var lesRes = results[1];
        if (loadingEl) loadingEl.hidden = true;

        if (!lvlRes.ok || !lesRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = "Không thể nạp dữ liệu khóa học từ db.json.";
          return;
        }

        state.levels = lvlRes.data || [];
        state.levelsById = {};
        var lvlSel = document.getElementById("lesson-level-filter");
        if (lvlSel) {
          clearNode(lvlSel);
          var defL = document.createElement("option");
          defL.value = "";
          defL.textContent = "Tất cả cấp độ";
          lvlSel.appendChild(defL);
        }
        for (var i = 0; i < state.levels.length; i++) {
          state.levelsById[state.levels[i].id] = state.levels[i];
          if (lvlSel) {
            var opt = document.createElement("option");
            opt.value = state.levels[i].id;
            opt.textContent = state.levels[i].name;
            lvlSel.appendChild(opt);
          }
        }

        state.lessons = lesRes.data || [];
        var topicSet = {};
        var topicSel = document.getElementById("lesson-topic-filter");
        if (topicSel) {
          clearNode(topicSel);
          var defT = document.createElement("option");
          defT.value = "";
          defT.textContent = "Tất cả chủ đề";
          topicSel.appendChild(defT);
        }
        for (var j = 0; j < state.lessons.length; j++) {
          var tp = state.lessons[j].topic;
          if (tp && !topicSet[tp]) {
            topicSet[tp] = true;
            if (topicSel) {
              var optT = document.createElement("option");
              optT.value = tp;
              optT.textContent = tp;
              topicSel.appendChild(optT);
            }
          }
        }

        renderLevelsGrid();
        renderLessonsGrid();
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  function bindEvents() {
    var searchEl = document.getElementById("lesson-search");
    var levelSel = document.getElementById("lesson-level-filter");
    var topicSel = document.getElementById("lesson-topic-filter");
    var clearBtn = document.getElementById("btn-lesson-clear");
    var resetBtn = document.getElementById("btn-overview-reset");
    var retryBtn = document.getElementById("btn-overview-retry");

    function resetFilters() {
      state.search = "";
      state.levelId = "";
      state.topic = "";
      if (searchEl) searchEl.value = "";
      if (levelSel) levelSel.value = "";
      if (topicSel) topicSel.value = "";
      renderLessonsGrid();
    }

    if (searchEl) searchEl.addEventListener("input", function () { state.search = searchEl.value; renderLessonsGrid(); });
    if (levelSel) levelSel.addEventListener("change", function () { state.levelId = levelSel.value; renderLessonsGrid(); });
    if (topicSel) topicSel.addEventListener("change", function () { state.topic = topicSel.value; renderLessonsGrid(); });
    if (clearBtn) clearBtn.addEventListener("click", resetFilters);
    if (resetBtn) resetBtn.addEventListener("click", resetFilters);
    if (retryBtn) retryBtn.addEventListener("click", loadOverviewData);
  }

  function init() {
    bindEvents();
    loadOverviewData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
