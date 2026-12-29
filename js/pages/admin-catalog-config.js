/**
 * MelodEdu – Admin Catalog & Materials Config Logic (TASK-18)
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Chức năng chính:
 * - Phân quyền mô phỏng giống admin-dashboard.html (vai trò khác admin -> ./403.html;
 *   chưa đăng nhập -> banner xem trước + nút kích hoạt nhanh phiên Admin).
 * - Quản lý Thể loại (genres): tìm kiếm, lọc trạng thái, phân trang, đếm số bài hát
 *   liên kết từ collection songs, thêm mới/sửa/vô hiệu hóa (status: "inactive").
 * - Quản lý Cấp độ (levels): lưới thẻ 3 cột + modal thêm/sửa/vô hiệu hóa.
 * - Quản lý Tài liệu thư viện (lessons): xem chi tiết & cập nhật trạng thái xuất bản/nháp.
 */
(function (window, document) {
  "use strict";

  var GENRE_PAGE_SIZE = 4;

  var state = {
    genres: [],
    levels: [],
    songs: [],
    lessons: [],
    genrePage: 1,
    genreTotalPages: 1,
    genreSearch: "",
    genreStatus: "all",
    editingGenreId: null,
    originalGenreStatus: null,
    editingLevelId: null,
    originalLevelStatus: null,
    editingLessonId: null,
    lessonSearch: "",
    lessonStatus: "all"
  };

  /* ------------------------------------------------------------------------
     1. TIỆN ÍCH DOM & VALIDATION
     ------------------------------------------------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  function createEl(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function setText(id, value) {
    var el = $(id);
    if (el) el.textContent = String(value);
  }

  function setFieldError(inputId, errorId, message) {
    var input = $(inputId);
    var err = $(errorId);
    if (input) {
      if (message) {
        input.classList.add("is-invalid");
        input.setAttribute("aria-invalid", "true");
      } else {
        input.classList.remove("is-invalid");
        input.removeAttribute("aria-invalid");
      }
    }
    if (err) {
      err.textContent = message || "";
      err.hidden = !message;
    }
  }

  function clearGenreErrors() {
    setFieldError("genre-code", "genre-code-error", "");
    setFieldError("genre-name", "genre-name-error", "");
  }

  function clearLevelErrors() {
    setFieldError("level-code", "level-code-error", "");
    setFieldError("level-name", "level-name-error", "");
  }

  function getLevelMap() {
    var map = {};
    state.levels.forEach(function (lvl) {
      map[lvl.id] = lvl;
    });
    return map;
  }

  function getGenreMap() {
    var map = {};
    state.genres.forEach(function (gen) {
      map[gen.id] = gen;
    });
    return map;
  }

  function countSongsByGenre(genreId) {
    return state.songs.filter(function (s) {
      return s.genreId === genreId;
    }).length;
  }

  /* ------------------------------------------------------------------------
     2. PHÂN QUYỀN MÔ PHỎNG & TOPBAR
     ------------------------------------------------------------------------ */
  function checkAccessAndSyncHeader() {
    var api = window.MelodEduAPI;
    var banner = $("admin-session-banner");

    if (!api || typeof api.getCurrentUser !== "function") {
      return true;
    }

    var currentUser = api.getCurrentUser();
    if (currentUser && currentUser.role !== "admin") {
      api.requireRole(["admin"], { redirectToForbidden: "./403.html" });
      return false;
    }

    if (currentUser) {
      if (banner) banner.hidden = true;
      setText("admin-avatar", currentUser.avatarInitials || "AD");
      setText("admin-user-name", currentUser.fullName || "Quản trị viên");
    } else {
      if (banner) banner.hidden = false;
      setText("admin-avatar", "QH");
      setText("admin-user-name", "Quang Huy");
    }
    return true;
  }

  function initHeaderActions() {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;

    var demoLoginBtn = $("btn-demo-admin-login");
    if (demoLoginBtn && api) {
      demoLoginBtn.addEventListener("click", function () {
        if (ui) ui.setButtonLoading(demoLoginBtn, true);
        api.login("admin@melodedu.demo", "demo-password-admin").then(function (res) {
          if (ui) ui.setButtonLoading(demoLoginBtn, false);
          if (res && res.ok) {
            checkAccessAndSyncHeader();
            loadAllData();
            if (ui) {
              ui.toast({
                type: "success",
                title: "Đã kích hoạt phiên Admin",
                message: "Đăng nhập mô phỏng thành công với " + res.data.fullName + "."
              });
            }
          } else if (ui) {
            ui.toast({
              type: "danger",
              title: "Không thể kích hoạt phiên",
              message: (res && res.error && res.error.message) || "Đã có lỗi xảy ra."
            });
          }
        });
      });
    }

    var logoutBtn = $("admin-logout-btn");
    if (logoutBtn && api) {
      logoutBtn.addEventListener("click", function () {
        if (ui && typeof ui.confirm === "function") {
          ui.confirm({
            title: "Đăng xuất khỏi phiên Quản trị?",
            message: "Phiên đăng nhập mô phỏng hiện tại sẽ bị xóa.",
            confirmText: "Đăng xuất",
            cancelText: "Ở lại",
            danger: true
          }).then(function (confirmed) {
            if (!confirmed) return;
            api.logout();
            checkAccessAndSyncHeader();
            ui.toast({ type: "info", title: "Đã đăng xuất" });
          });
        } else {
          api.logout();
          checkAccessAndSyncHeader();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. THỂ LOẠI (GENRES): BẢNG, TÌM KIẾM, LỌC, PHÂN TRANG & FORM
     ------------------------------------------------------------------------ */
  function setGenresLoading(isLoading) {
    var loadingEl = $("genres-loading");
    var wrapEl = $("genres-table-wrap");
    var emptyEl = $("genres-empty");
    var pageEl = $("genres-pagination");

    if (loadingEl) loadingEl.hidden = !isLoading;
    if (isLoading) {
      if (wrapEl) wrapEl.hidden = true;
      if (emptyEl) emptyEl.hidden = true;
      if (pageEl) pageEl.hidden = true;
    }
  }

  function showLoadError(message) {
    var box = $("catalog-error");
    var msg = $("catalog-error-msg");
    if (msg) msg.textContent = message || "Không thể tải dữ liệu danh mục.";
    if (box) box.hidden = false;
  }

  function hideLoadError() {
    var box = $("catalog-error");
    if (box) box.hidden = true;
  }

  function fetchAndRenderGenresTable() {
    var api = window.MelodEduAPI;
    if (!api) return Promise.resolve();

    setGenresLoading(true);
    var filters = {};
    if (state.genreStatus !== "all") {
      filters.status = state.genreStatus;
    }

    return api.list("genres", {
      search: state.genreSearch,
      filters: filters,
      sortBy: "id",
      sortOrder: "asc",
      page: state.genrePage,
      limit: GENRE_PAGE_SIZE
    }).then(function (res) {
      setGenresLoading(false);

      if (!res || !res.ok) {
        showLoadError((res && res.error && res.error.message) || "Lỗi tải danh sách thể loại.");
        return;
      }

      hideLoadError();
      var items = res.data || [];
      var meta = res.meta || { total: items.length, page: 1, totalPages: 1 };
      state.genreTotalPages = Math.max(1, meta.totalPages || 1);

      if (state.genrePage > state.genreTotalPages) {
        state.genrePage = 1;
        return fetchAndRenderGenresTable();
      }

      renderGenresRows(items, meta.total);
      renderGenresPagination(meta);
    });
  }

  function renderGenresRows(genres, total) {
    var tbody = $("genres-table-body");
    var wrapEl = $("genres-table-wrap");
    var emptyEl = $("genres-empty");
    var pageEl = $("genres-pagination");

    clearNode(tbody);

    if (!genres.length) {
      if (wrapEl) wrapEl.hidden = true;
      if (pageEl) pageEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (wrapEl) wrapEl.hidden = false;
    if (pageEl) pageEl.hidden = false;

    genres.forEach(function (genre) {
      var tr = document.createElement("tr");
      if (state.editingGenreId === genre.id) {
        tr.classList.add("is-selected");
      }

      var tdName = document.createElement("td");
      tdName.appendChild(createEl("span", "table__primary", genre.name));
      tdName.appendChild(createEl("span", "table__sub", genre.code));

      var tdCount = createEl("td", "", String(countSongsByGenre(genre.id)));
      tdCount.setAttribute("data-label", "Bài hát");

      var isInactive = genre.status === "inactive";
      var tdStatus = document.createElement("td");
      tdStatus.setAttribute("data-label", "Trạng thái");
      tdStatus.appendChild(
        createEl(
          "span",
          isInactive ? "badge badge--neutral" : "badge badge--success",
          isInactive ? "Vô hiệu hóa" : "Hoạt động"
        )
      );

      var tdActions = document.createElement("td");
      tdActions.setAttribute("data-label", "Thao tác");
      var actions = createEl("div", "table__actions");

      var editBtn = createEl("button", "btn btn--soft btn--xs", "Sửa");
      editBtn.type = "button";
      editBtn.addEventListener("click", function () {
        startEditGenre(genre);
      });
      actions.appendChild(editBtn);

      var toggleBtn = createEl(
        "button",
        isInactive ? "btn btn--outline btn--xs" : "btn btn--danger-soft btn--xs",
        isInactive ? "Kích hoạt" : "Vô hiệu hóa"
      );
      toggleBtn.type = "button";
      toggleBtn.addEventListener("click", function () {
        toggleGenreStatus(genre, toggleBtn);
      });
      actions.appendChild(toggleBtn);

      tdActions.appendChild(actions);

      tr.appendChild(tdName);
      tr.appendChild(tdCount);
      tr.appendChild(tdStatus);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });

    setText("genre-pagination-info", "Hiển thị " + genres.length + " / " + total + " thể loại");
  }

  function renderGenresPagination(meta) {
    var listEl = $("genre-pagination-list");
    if (!listEl) return;
    clearNode(listEl);

    var current = meta.page || 1;
    var totalPages = Math.max(1, meta.totalPages || 1);

    function addBtn(label, page, disabled, active, aria) {
      var li = document.createElement("li");
      var btn = createEl("button", "pagination__btn" + (active ? " is-active" : ""), String(label));
      btn.type = "button";
      btn.disabled = Boolean(disabled);
      if (active) btn.setAttribute("aria-current", "page");
      if (aria) btn.setAttribute("aria-label", aria);
      if (!disabled && !active) {
        btn.addEventListener("click", function () {
          state.genrePage = page;
          fetchAndRenderGenresTable();
        });
      }
      li.appendChild(btn);
      listEl.appendChild(li);
    }

    addBtn("‹", current - 1, current <= 1, false, "Trang trước");
    for (var p = 1; p <= totalPages; p++) {
      addBtn(p, p, false, p === current, "Trang " + p);
    }
    addBtn("›", current + 1, current >= totalPages, false, "Trang sau");
  }

  function startCreateGenre() {
    state.editingGenreId = null;
    state.originalGenreStatus = null;

    setText("genre-form-title", "Thêm thể loại mới");
    setText("genre-form-subtitle", "Nhập mã và tên thể loại mới.");
    var badge = $("genre-form-badge");
    if (badge) {
      badge.textContent = "Tạo mới";
      badge.className = "badge badge--purple";
    }
    setText("btn-save-genre", "Tạo thể loại");

    $("genre-code").value = "";
    $("genre-name").value = "";
    $("genre-description").value = "";
    $("genre-status").value = "active";
    clearGenreErrors();

    var selected = document.querySelectorAll("#genres-table-body tr.is-selected");
    for (var i = 0; i < selected.length; i++) {
      selected[i].classList.remove("is-selected");
    }
    $("genre-code").focus();
  }

  function startEditGenre(genre) {
    state.editingGenreId = genre.id;
    state.originalGenreStatus = genre.status;

    setText("genre-form-title", "Chỉnh sửa thể loại");
    setText("genre-form-subtitle", "Đang chỉnh sửa mã: " + genre.id);
    var badge = $("genre-form-badge");
    if (badge) {
      badge.textContent = genre.id;
      badge.className = "badge badge--outline";
    }
    setText("btn-save-genre", "Lưu thay đổi");

    $("genre-code").value = genre.code || "";
    $("genre-name").value = genre.name || "";
    $("genre-description").value = genre.description || "";
    $("genre-status").value = genre.status || "active";
    clearGenreErrors();

    fetchAndRenderGenresTable();
    $("genre-name").focus();
  }

  function validateGenreForm(payload) {
    clearGenreErrors();
    var valid = true;

    if (!payload.code) {
      setFieldError("genre-code", "genre-code-error", "Mã thể loại không được để trống.");
      valid = false;
    } else {
      var normCode = payload.code.toLowerCase();
      var dup = state.genres.some(function (g) {
        return g.id !== state.editingGenreId && g.code && g.code.toLowerCase() === normCode;
      });
      if (dup) {
        setFieldError("genre-code", "genre-code-error", "Mã thể loại \"" + payload.code + "\" đã tồn tại.");
        valid = false;
      }
    }

    if (!payload.name) {
      setFieldError("genre-name", "genre-name-error", "Tên thể loại không được để trống.");
      valid = false;
    }

    return valid;
  }

  function submitGenreForm(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var payload = {
      code: $("genre-code").value.trim(),
      name: $("genre-name").value.trim(),
      description: $("genre-description").value.trim(),
      status: $("genre-status").value
    };

    if (!validateGenreForm(payload)) {
      if (ui) {
        ui.toast({
          type: "warning",
          title: "Dữ liệu chưa hợp lệ",
          message: "Vui lòng kiểm tra lại mã và tên thể loại."
        });
      }
      return;
    }

    var isEdit = Boolean(state.editingGenreId);
    var disabling = isEdit && payload.status === "inactive" && state.originalGenreStatus !== "inactive";

    function performSave() {
      var saveBtn = $("btn-save-genre");
      if (ui) ui.setButtonLoading(saveBtn, true);

      var promise = isEdit
        ? api.update("genres", state.editingGenreId, payload)
        : api.create("genres", payload);

      promise.then(function (res) {
        if (ui) ui.setButtonLoading(saveBtn, false);
        if (!res || !res.ok) {
          var code = res && res.error ? res.error.code : "";
          if (code === "DUPLICATE_CODE") {
            setFieldError("genre-code", "genre-code-error", res.error.message);
          } else if (res && res.error && res.error.details) {
            if (res.error.details.code) setFieldError("genre-code", "genre-code-error", res.error.details.code);
            if (res.error.details.name) setFieldError("genre-name", "genre-name-error", res.error.details.name);
          }
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Lưu thể loại thất bại",
              message: (res && res.error && res.error.message) || "Không thể lưu dữ liệu."
            });
          }
          return;
        }

        state.editingGenreId = res.data.id;
        state.originalGenreStatus = res.data.status;

        if (ui) {
          ui.toast({
            type: "success",
            title: isEdit ? "Đã cập nhật thể loại" : "Đã thêm thể loại mới",
            message: res.data.name + " (" + res.data.code + ")."
          });
        }
        refreshGenresAndLessons();
      });
    }

    if (disabling && ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Vô hiệu hóa thể loại?",
        message: "Thể loại \"" + payload.name + "\" sẽ chuyển sang Vô hiệu hóa. Các bài hát liên quan vẫn được giữ nguyên.",
        confirmText: "Vô hiệu hóa",
        cancelText: "Hủy",
        danger: true,
        trigger: $("btn-save-genre")
      }).then(function (confirmed) {
        if (confirmed) performSave();
      });
      return;
    }

    performSave();
  }

  function toggleGenreStatus(genre, triggerBtn) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var willDisable = genre.status !== "inactive";
    var nextStatus = willDisable ? "inactive" : "active";

    function execute() {
      api.update("genres", genre.id, { status: nextStatus }).then(function (res) {
        if (!res || !res.ok) {
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Cập nhật thất bại",
              message: (res && res.error && res.error.message) || "Không thể đổi trạng thái."
            });
          }
          return;
        }
        if (state.editingGenreId === genre.id) {
          state.originalGenreStatus = nextStatus;
          $("genre-status").value = nextStatus;
        }
        if (ui) {
          ui.toast({
            type: "success",
            title: willDisable ? "Đã vô hiệu hóa thể loại" : "Đã kích hoạt thể loại",
            message: genre.name + (willDisable ? " (không xóa bài hát liên quan)." : " đã hoạt động trở lại.")
          });
        }
        refreshGenresAndLessons();
      });
    }

    if (willDisable && ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Vô hiệu hóa thể loại?",
        message: "Thể loại \"" + genre.name + "\" đang gắn với " + countSongsByGenre(genre.id) + " bài hát. Vô hiệu hóa sẽ ẩn khỏi lựa chọn mới mà không xóa bài hát liên quan.",
        confirmText: "Vô hiệu hóa",
        cancelText: "Hủy",
        danger: true,
        trigger: triggerBtn
      }).then(function (confirmed) {
        if (confirmed) execute();
      });
    } else {
      execute();
    }
  }

  /* ------------------------------------------------------------------------
     4. CẤP ĐỘ (LEVELS): LƯỚI THẺ 3 CỘT & MODAL CRUD
     ------------------------------------------------------------------------ */
  function renderLevelsContainer(containerId) {
    var container = $(containerId);
    if (!container) return;
    clearNode(container);

    if (!state.levels.length) {
      var empty = createEl("div", "empty-state");
      empty.appendChild(createEl("h3", "empty-state__title", "Chưa có cấp độ"));
      empty.appendChild(createEl("p", "empty-state__desc", "Bấm + Thêm cấp độ để khởi tạo bậc trình độ học tập."));
      container.appendChild(empty);
      return;
    }

    state.levels.forEach(function (lvl) {
      var isInactive = lvl.status === "inactive";
      var card = createEl("article", "card card--compact level-card");

      var header = createEl("div", "card__header");
      var titleWrap = document.createElement("div");
      titleWrap.appendChild(createEl("h3", "card__title", lvl.name));
      titleWrap.appendChild(createEl("p", "card__subtitle", lvl.code + " · Thứ tự " + (lvl.order || 1)));
      header.appendChild(titleWrap);

      var desc = createEl("p", "level-card__desc", lvl.description || "Chưa có mô tả.");

      var footer = createEl("div", "level-card__footer");
      footer.appendChild(
        createEl(
          "span",
          isInactive ? "badge badge--neutral" : "badge badge--success",
          isInactive ? "Vô hiệu hóa" : "Hoạt động"
        )
      );

      var actions = createEl("div", "level-card__actions");
      var editBtn = createEl("button", "btn btn--soft btn--xs", "Sửa");
      editBtn.type = "button";
      editBtn.addEventListener("click", function () {
        openLevelModal(lvl, editBtn);
      });
      actions.appendChild(editBtn);

      var toggleBtn = createEl(
        "button",
        isInactive ? "btn btn--outline btn--xs" : "btn btn--danger-soft btn--xs",
        isInactive ? "Kích hoạt" : "Vô hiệu hóa"
      );
      toggleBtn.type = "button";
      toggleBtn.addEventListener("click", function () {
        toggleLevelStatus(lvl, toggleBtn);
      });
      actions.appendChild(toggleBtn);

      footer.appendChild(actions);
      card.appendChild(header);
      card.appendChild(desc);
      card.appendChild(footer);
      container.appendChild(card);
    });
  }

  function renderAllLevelsViews() {
    renderLevelsContainer("levels-overview-grid");
    renderLevelsContainer("levels-tab-grid");
  }

  function openLevelModal(levelObj, triggerBtn) {
    var ui = window.MelodEduUI;
    clearLevelErrors();

    if (levelObj) {
      state.editingLevelId = levelObj.id;
      state.originalLevelStatus = levelObj.status;
      setText("level-modal-title", "Chỉnh sửa cấp độ: " + levelObj.name);
      $("level-code").value = levelObj.code || "";
      $("level-name").value = levelObj.name || "";
      $("level-order").value = levelObj.order || 1;
      $("level-status").value = levelObj.status || "active";
      $("level-description").value = levelObj.description || "";
    } else {
      state.editingLevelId = null;
      state.originalLevelStatus = null;
      setText("level-modal-title", "Thêm cấp độ mới");
      $("level-code").value = "";
      $("level-name").value = "";
      $("level-order").value = state.levels.length + 1;
      $("level-status").value = "active";
      $("level-description").value = "";
    }

    if (ui && typeof ui.openModal === "function") {
      ui.openModal("level-modal", triggerBtn);
    }
  }

  function submitLevelForm(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    clearLevelErrors();
    var payload = {
      code: $("level-code").value.trim(),
      name: $("level-name").value.trim(),
      order: Number($("level-order").value) || 1,
      status: $("level-status").value,
      description: $("level-description").value.trim()
    };

    var valid = true;
    if (!payload.code) {
      setFieldError("level-code", "level-code-error", "Mã cấp độ không được để trống.");
      valid = false;
    } else {
      var norm = payload.code.toLowerCase();
      var dup = state.levels.some(function (l) {
        return l.id !== state.editingLevelId && l.code && l.code.toLowerCase() === norm;
      });
      if (dup) {
        setFieldError("level-code", "level-code-error", "Mã cấp độ \"" + payload.code + "\" đã tồn tại.");
        valid = false;
      }
    }
    if (!payload.name) {
      setFieldError("level-name", "level-name-error", "Tên cấp độ không được để trống.");
      valid = false;
    }
    if (!valid) return;

    var isEdit = Boolean(state.editingLevelId);
    var disabling = isEdit && payload.status === "inactive" && state.originalLevelStatus !== "inactive";

    function performSave() {
      var saveBtn = $("btn-save-level");
      if (ui) ui.setButtonLoading(saveBtn, true);

      var promise = isEdit
        ? api.update("levels", state.editingLevelId, payload)
        : api.create("levels", payload);

      promise.then(function (res) {
        if (ui) ui.setButtonLoading(saveBtn, false);
        if (!res || !res.ok) {
          if (res && res.error && res.error.code === "DUPLICATE_CODE") {
            setFieldError("level-code", "level-code-error", res.error.message);
          }
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Lưu cấp độ thất bại",
              message: (res && res.error && res.error.message) || "Không thể lưu cấp độ."
            });
          }
          return;
        }

        if (ui) {
          ui.closeModal("level-modal", true);
          ui.toast({
            type: "success",
            title: isEdit ? "Đã cập nhật cấp độ" : "Đã thêm cấp độ mới",
            message: res.data.name + " (" + res.data.code + ")."
          });
        }
        loadAllData();
      });
    }

    if (disabling && ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Vô hiệu hóa cấp độ?",
        message: "Cấp độ \"" + payload.name + "\" sẽ chuyển sang Vô hiệu hóa mà không xóa các bài học/bài hát hiện có.",
        confirmText: "Vô hiệu hóa",
        cancelText: "Hủy",
        danger: true
      }).then(function (ok) {
        if (ok) performSave();
      });
      return;
    }

    performSave();
  }

  function toggleLevelStatus(lvl, triggerBtn) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var willDisable = lvl.status !== "inactive";
    var nextStatus = willDisable ? "inactive" : "active";

    function execute() {
      api.update("levels", lvl.id, { status: nextStatus }).then(function (res) {
        if (!res || !res.ok) {
          if (ui) ui.toast({ type: "danger", title: "Lỗi", message: (res && res.error && res.error.message) || "Không thể cập nhật." });
          return;
        }
        if (ui) {
          ui.toast({
            type: "success",
            title: willDisable ? "Đã vô hiệu hóa cấp độ" : "Đã kích hoạt cấp độ",
            message: lvl.name
          });
        }
        loadAllData();
      });
    }

    if (willDisable && ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Vô hiệu hóa cấp độ?",
        message: "Vô hiệu hóa cấp độ \"" + lvl.name + "\" sẽ không xóa các bài học và bài hát liên quan.",
        confirmText: "Vô hiệu hóa",
        cancelText: "Hủy",
        danger: true,
        trigger: triggerBtn
      }).then(function (ok) {
        if (ok) execute();
      });
    } else {
      execute();
    }
  }

  /* ------------------------------------------------------------------------
     5. TÀI LIỆU THƯ VIỆN (LESSONS): XEM CHI TIẾT & ĐỔI TRẠNG THÁI
     ------------------------------------------------------------------------ */
  function buildLessonRow(lesson, levelMap, genreMap, index) {
    var row = createEl("div", "list-row");
    var iconColors = ["icon-box", "icon-box icon-box--green", "icon-box icon-box--amber"];
    var icon = createEl("span", iconColors[index % iconColors.length]);
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = lesson.status === "published" ? "♪" : "✎";

    var lvl = levelMap[lesson.levelId];
    var gen = genreMap[lesson.genreId];
    var statusText = lesson.status === "published" ? "Đã xuất bản" : "Bản nháp";

    var main = createEl("div", "list-row__main");
    main.appendChild(createEl("p", "list-row__title", lesson.title));
    main.appendChild(
      createEl(
        "p",
        "list-row__meta",
        (lesson.topic || "Nhạc lý") +
          " · " + (lvl ? lvl.name : "Cơ bản") +
          (gen ? " · " + gen.name : "") +
          " · " + statusText
      )
    );

    var actions = createEl("div", "list-row__actions");
    var viewBtn = createEl("button", "btn btn--outline btn--xs", "Xem");
    viewBtn.type = "button";
    viewBtn.addEventListener("click", function () {
      openLessonModal(lesson, viewBtn);
    });
    actions.appendChild(viewBtn);

    var editBtn = createEl(
      "button",
      "btn btn--soft btn--xs",
      lesson.status === "published" ? "Chuyển nháp" : "Xuất bản"
    );
    editBtn.type = "button";
    editBtn.addEventListener("click", function () {
      quickToggleLessonStatus(lesson);
    });
    actions.appendChild(editBtn);

    row.appendChild(icon);
    row.appendChild(main);
    row.appendChild(actions);
    return row;
  }

  function renderLessonsViews() {
    var levelMap = getLevelMap();
    var genreMap = getGenreMap();

    // 1. Khối tổng quan (hiện tối đa 4 tài liệu gọn gàng giống mockup)
    var overviewEl = $("lessons-overview-list");
    if (overviewEl) {
      clearNode(overviewEl);
      state.lessons.slice(0, 4).forEach(function (lesson, idx) {
        overviewEl.appendChild(buildLessonRow(lesson, levelMap, genreMap, idx));
      });
    }

    // 2. Tab Tài liệu (lọc theo search & status)
    var tabListEl = $("lessons-tab-list");
    var emptyEl = $("lessons-empty");
    if (!tabListEl) return;

    clearNode(tabListEl);
    var kw = state.lessonSearch.trim().toLowerCase();
    var filtered = state.lessons.filter(function (l) {
      var matchStatus = state.lessonStatus === "all" || l.status === state.lessonStatus;
      var matchKw = !kw ||
        (l.title && l.title.toLowerCase().includes(kw)) ||
        (l.topic && l.topic.toLowerCase().includes(kw));
      return matchStatus && matchKw;
    });

    setText("lessons-count-badge", filtered.length + " tài liệu");

    if (!filtered.length) {
      tabListEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    tabListEl.hidden = false;
    filtered.forEach(function (lesson, idx) {
      tabListEl.appendChild(buildLessonRow(lesson, levelMap, genreMap, idx));
    });
  }

  function openLessonModal(lesson, triggerBtn) {
    var ui = window.MelodEduUI;
    var levelMap = getLevelMap();
    var lvl = levelMap[lesson.levelId];

    state.editingLessonId = lesson.id;
    setText("lesson-modal-title", lesson.title);
    setText(
      "lesson-detail-meta",
      (lesson.topic || "Nhạc lý") + " · " + (lvl ? lvl.name : "Cơ bản") + " · " + (lesson.durationMinutes || 20) + " phút"
    );
    setText("lesson-detail-summary", lesson.summary || "");
    setText("lesson-detail-content", lesson.content || "");
    $("lesson-status-select").value = lesson.status || "published";

    if (ui && typeof ui.openModal === "function") {
      ui.openModal("lesson-modal", triggerBtn);
    }
  }

  function quickToggleLessonStatus(lesson) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var nextStatus = lesson.status === "published" ? "draft" : "published";
    api.update("lessons", lesson.id, { status: nextStatus }).then(function (res) {
      if (!res || !res.ok) {
        if (ui) ui.toast({ type: "danger", title: "Cập nhật thất bại", message: (res && res.error && res.error.message) || "Lỗi API." });
        return;
      }
      if (ui) {
        ui.toast({
          type: "success",
          title: "Đã cập nhật tài liệu",
          message: lesson.title + " → " + (nextStatus === "published" ? "Đã xuất bản" : "Bản nháp") + "."
        });
      }
      loadAllData();
    });
  }

  function saveLessonStatusFromModal() {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api || !state.editingLessonId) return;

    var nextStatus = $("lesson-status-select").value;
    var btn = $("btn-save-lesson-status");
    if (ui) ui.setButtonLoading(btn, true);

    api.update("lessons", state.editingLessonId, { status: nextStatus }).then(function (res) {
      if (ui) ui.setButtonLoading(btn, false);
      if (!res || !res.ok) {
        if (ui) ui.toast({ type: "danger", title: "Lỗi", message: (res && res.error && res.error.message) || "Không thể cập nhật." });
        return;
      }
      if (ui) {
        ui.closeModal("lesson-modal", true);
        ui.toast({
          type: "success",
          title: "Đã cập nhật trạng thái tài liệu",
          message: res.data.title + " → " + (nextStatus === "published" ? "Đã xuất bản" : "Bản nháp") + "."
        });
      }
      loadAllData();
    });
  }

  /* ------------------------------------------------------------------------
     6. NẠP DỮ LIỆU TỔNG & GẮN SỰ KIỆN
     ------------------------------------------------------------------------ */
  function refreshGenresAndLessons() {
    var api = window.MelodEduAPI;
    if (!api) return;

    api.list("genres").then(function (genresRes) {
      if (genresRes && genresRes.ok) {
        state.genres = genresRes.data || [];
      }
      fetchAndRenderGenresTable();
      renderLessonsViews();
    });
  }

  function loadAllData() {
    var api = window.MelodEduAPI;
    if (!api) return;

    setGenresLoading(true);
    Promise.all([
      api.list("genres"),
      api.list("levels", { sortBy: "order", sortOrder: "asc" }),
      api.list("songs"),
      api.list("lessons"),
      api.list("notifications")
    ]).then(function (results) {
      var genresRes = results[0];
      var levelsRes = results[1];
      var songsRes = results[2];
      var lessonsRes = results[3];
      var notifRes = results[4];

      if (!genresRes.ok || !levelsRes.ok) {
        setGenresLoading(false);
        showLoadError((genresRes.error && genresRes.error.message) || (levelsRes.error && levelsRes.error.message));
        return;
      }

      hideLoadError();
      state.genres = genresRes.data || [];
      state.levels = levelsRes.data || [];
      state.songs = songsRes.ok ? (songsRes.data || []) : [];
      state.lessons = lessonsRes.ok ? (lessonsRes.data || []) : [];

      var notifDot = $("topbar-notif-dot");
      if (notifDot && notifRes.ok) {
        var hasUnread = (notifRes.data || []).some(function (n) { return n.isRead === false; });
        notifDot.hidden = !hasUnread;
      }

      fetchAndRenderGenresTable();
      renderAllLevelsViews();
      renderLessonsViews();

      // Nạp sẵn thể loại đầu tiên lên form chỉnh sửa ở lần tải đầu
      if (!state.editingGenreId && state.genres.length > 0 && !$("genre-code").value && !$("genre-name").value) {
        var first = state.genres[0];
        state.editingGenreId = first.id;
        state.originalGenreStatus = first.status;
        setText("genre-form-title", "Chỉnh sửa thể loại");
        setText("genre-form-subtitle", "Đang chỉnh sửa mã: " + first.id);
        var badge = $("genre-form-badge");
        if (badge) {
          badge.textContent = first.id;
          badge.className = "badge badge--outline";
        }
        setText("btn-save-genre", "Lưu thay đổi");
        $("genre-code").value = first.code || "";
        $("genre-name").value = first.name || "";
        $("genre-description").value = first.description || "";
        $("genre-status").value = first.status || "active";
      }
    }).catch(function (err) {
      setGenresLoading(false);
      showLoadError(err && err.message ? err.message : "Đã xảy ra lỗi khi tải dữ liệu.");
    });
  }

  function initControls() {
    var ui = window.MelodEduUI;

    var genreSearch = $("genre-search");
    if (genreSearch) {
      genreSearch.addEventListener("input", function (event) {
        state.genreSearch = event.target.value;
        state.genrePage = 1;
        fetchAndRenderGenresTable();
      });
    }

    var genreStatus = $("genre-filter-status");
    if (genreStatus) {
      genreStatus.addEventListener("change", function (event) {
        state.genreStatus = event.target.value;
        state.genrePage = 1;
        fetchAndRenderGenresTable();
      });
    }

    var resetGenreBtn = $("btn-reset-genre-filters");
    if (resetGenreBtn) {
      resetGenreBtn.addEventListener("click", function () {
        state.genreSearch = "";
        state.genreStatus = "all";
        state.genrePage = 1;
        if (genreSearch) genreSearch.value = "";
        if (genreStatus) genreStatus.value = "all";
        fetchAndRenderGenresTable();
      });
    }

    var newCatalogBtn = $("btn-new-catalog");
    if (newCatalogBtn) {
      newCatalogBtn.addEventListener("click", function () {
        var levelsTab = $("tab-levels");
        if (levelsTab && levelsTab.getAttribute("aria-selected") === "true") {
          openLevelModal(null, newCatalogBtn);
          return;
        }
        var genresTab = $("tab-genres");
        if (genresTab && ui && typeof ui.selectTab === "function") {
          ui.selectTab(genresTab, false);
        }
        startCreateGenre();
      });
    }

    var cancelGenreBtn = $("btn-cancel-genre");
    if (cancelGenreBtn) {
      cancelGenreBtn.addEventListener("click", startCreateGenre);
    }

    var genreForm = $("genre-form");
    if (genreForm) {
      genreForm.addEventListener("submit", submitGenreForm);
    }

    var addLevelBtns = document.querySelectorAll("[data-open-new-level]");
    for (var i = 0; i < addLevelBtns.length; i++) {
      addLevelBtns[i].addEventListener("click", function (event) {
        openLevelModal(null, event.currentTarget);
      });
    }

    var levelForm = $("level-form");
    if (levelForm) {
      levelForm.addEventListener("submit", submitLevelForm);
    }

    var lessonSearch = $("lesson-search");
    if (lessonSearch) {
      lessonSearch.addEventListener("input", function (event) {
        state.lessonSearch = event.target.value;
        renderLessonsViews();
      });
    }

    var lessonStatus = $("lesson-filter-status");
    if (lessonStatus) {
      lessonStatus.addEventListener("change", function (event) {
        state.lessonStatus = event.target.value;
        renderLessonsViews();
      });
    }

    var resetLessonBtn = $("btn-reset-lesson-filters");
    if (resetLessonBtn) {
      resetLessonBtn.addEventListener("click", function () {
        state.lessonSearch = "";
        state.lessonStatus = "all";
        if (lessonSearch) lessonSearch.value = "";
        if (lessonStatus) lessonStatus.value = "all";
        renderLessonsViews();
      });
    }

    var saveLessonBtn = $("btn-save-lesson-status");
    if (saveLessonBtn) {
      saveLessonBtn.addEventListener("click", saveLessonStatusFromModal);
    }

    var retryBtn = $("btn-retry-catalog");
    if (retryBtn) {
      retryBtn.addEventListener("click", loadAllData);
    }
  }

  /* ------------------------------------------------------------------------
     7. KHỞI CHẠY
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    if (!checkAccessAndSyncHeader()) {
      return;
    }
    initHeaderActions();
    initControls();
    loadAllData();
  });
})(window, document);
