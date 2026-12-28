/**
 * MelodEdu – Admin User Management Logic (TASK-17)
 * Nhánh: feature/task-16-admin-dashboard (TASK-17)
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Chức năng chính:
 * - Phân quyền mô phỏng (chuyển sang ./403.html nếu không phải admin;
 *   hiện banner xem trước nếu chưa đăng nhập).
 * - Đọc / Tìm kiếm / Lọc / Phân trang danh sách người dùng từ MelodEduAPI.list("users").
 * - Tạo mới (create), Chỉnh sửa (update), Lưu trữ / Khôi phục (status: "locked" / "active").
 * - Xác thực biểu mẫu client-side (.is-invalid + .field__error) & xác nhận qua MelodEduUI.confirm().
 * - Hiển thị & cập nhật danh sách lớp từ MelodEduAPI.list("classes") qua Modal.
 */
(function (window, document) {
  "use strict";

  var PAGE_SIZE = 4;
  var ROLE_LABELS = {
    student: "Học sinh",
    teacher: "Giáo viên",
    admin: "Quản trị viên"
  };

  var state = {
    allUsers: [],
    classes: [],
    levels: [],
    page: 1,
    totalPages: 1,
    search: "",
    roleFilter: "all",
    statusFilter: "all",
    editingUserId: null,
    originalRole: null,
    originalStatus: null,
    editingClassId: null
  };

  /* ------------------------------------------------------------------------
     1. TIỆN ÍCH DOM & TRẠNG THÁI CHUNG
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

  function isValidEmail(email) {
    return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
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

  function clearUserFormErrors() {
    setFieldError("user-full-name", "user-full-name-error", "");
    setFieldError("user-email", "user-email-error", "");
  }

  function clearClassFormErrors() {
    setFieldError("class-name", "class-name-error", "");
  }

  function getClassMap() {
    var map = {};
    state.classes.forEach(function (cls) {
      map[cls.id] = cls;
    });
    return map;
  }

  function getUserMap() {
    var map = {};
    state.allUsers.forEach(function (u) {
      map[u.id] = u;
    });
    return map;
  }

  /* ------------------------------------------------------------------------
     2. PHÂN QUYỀN MÔ PHỎNG & ĐỒNG BỘ TOPBAR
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
            message: "Phiên đăng nhập mô phỏng hiện tại sẽ được xóa khỏi trình duyệt.",
            confirmText: "Đăng xuất",
            cancelText: "Ở lại",
            danger: true
          }).then(function (confirmed) {
            if (!confirmed) return;
            api.logout();
            checkAccessAndSyncHeader();
            ui.toast({
              type: "info",
              title: "Đã đăng xuất",
              message: "Trang chuyển về chế độ xem trước."
            });
          });
        } else {
          api.logout();
          checkAccessAndSyncHeader();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. NẠP DỮ LIỆU & TÍNH KPI
     ------------------------------------------------------------------------ */
  function setUsersLoading(isLoading) {
    var loadingEl = $("users-loading");
    var tableWrap = $("users-table-wrap");
    var emptyEl = $("users-empty");
    var paginationEl = $("users-pagination");

    if (loadingEl) loadingEl.hidden = !isLoading;
    if (isLoading) {
      if (tableWrap) tableWrap.hidden = true;
      if (emptyEl) emptyEl.hidden = true;
      if (paginationEl) paginationEl.hidden = true;
    }
  }

  function showLoadError(message) {
    var errBox = $("users-error");
    var errMsg = $("users-error-msg");
    if (errMsg) errMsg.textContent = message || "Không thể kết nối tới Mock API.";
    if (errBox) errBox.hidden = false;
  }

  function hideLoadError() {
    var errBox = $("users-error");
    if (errBox) errBox.hidden = true;
  }

  function renderKpis() {
    var total = state.allUsers.length;
    var activeCount = 0;
    var lockedCount = 0;
    var rolesPresent = {};

    state.allUsers.forEach(function (u) {
      if (u.status === "locked") lockedCount++;
      else activeCount++;
      if (u.role) rolesPresent[u.role] = true;
    });

    var activePct = total > 0 ? Math.round((activeCount / total) * 100) : 0;
    var roleCount = Object.keys(rolesPresent).length;

    setText("kpi-total-users", total);
    setText("kpi-total-meta", roleCount + " vai trò truy cập");
    setText("kpi-active-users", activeCount);
    setText("kpi-active-meta", activePct + "% tổng số");
    setText("kpi-locked-users", lockedCount);
  }

  function populateClassSelects() {
    var userClassSelect = $("user-class");
    if (userClassSelect) {
      var prevVal = userClassSelect.value;
      clearNode(userClassSelect);
      var noneOpt = createEl("option", "", "Chưa phân lớp");
      noneOpt.value = "";
      userClassSelect.appendChild(noneOpt);

      state.classes.forEach(function (cls) {
        var opt = createEl("option", "", cls.name + (cls.status === "archived" ? " (Đã lưu trữ)" : ""));
        opt.value = cls.id;
        userClassSelect.appendChild(opt);
      });
      userClassSelect.value = prevVal;
    }

    var classTeacherSelect = $("class-teacher");
    if (classTeacherSelect) {
      clearNode(classTeacherSelect);
      state.allUsers
        .filter(function (u) { return u.role === "teacher" || u.role === "admin"; })
        .forEach(function (t) {
          var opt = createEl("option", "", t.fullName + " (" + (ROLE_LABELS[t.role] || t.role) + ")");
          opt.value = t.id;
          classTeacherSelect.appendChild(opt);
        });
    }

    var classLevelSelect = $("class-level");
    if (classLevelSelect) {
      clearNode(classLevelSelect);
      state.levels.forEach(function (lvl) {
        var opt = createEl("option", "", lvl.name);
        opt.value = lvl.id;
        classLevelSelect.appendChild(opt);
      });
    }
  }

  /* ------------------------------------------------------------------------
     4. BẢNG TÀI KHOẢN & PHÂN TRANG (MelodEduAPI.list)
     ------------------------------------------------------------------------ */
  function fetchAndRenderUsersTable() {
    var api = window.MelodEduAPI;
    if (!api) return Promise.resolve();

    setUsersLoading(true);

    var filters = {};
    if (state.roleFilter !== "all") filters.role = state.roleFilter;
    if (state.statusFilter !== "all") filters.status = state.statusFilter;

    return api.list("users", {
      search: state.search,
      filters: filters,
      sortBy: "id",
      sortOrder: "asc",
      page: state.page,
      limit: PAGE_SIZE
    }).then(function (res) {
      setUsersLoading(false);

      if (!res || !res.ok) {
        showLoadError((res && res.error && res.error.message) || "Không tải được danh sách người dùng.");
        return;
      }

      hideLoadError();
      var items = res.data || [];
      var meta = res.meta || { total: items.length, page: 1, totalPages: 1 };
      state.totalPages = Math.max(1, meta.totalPages || 1);

      // Nếu trang hiện tại vượt quá totalPages (vd sau khi lọc), quay về trang 1
      if (state.page > state.totalPages) {
        state.page = 1;
        return fetchAndRenderUsersTable();
      }

      renderUsersRows(items, meta.total);
      renderPagination(meta);
    });
  }

  function renderUsersRows(users, totalCount) {
    var tbody = $("users-table-body");
    var tableWrap = $("users-table-wrap");
    var emptyEl = $("users-empty");
    var paginationEl = $("users-pagination");

    clearNode(tbody);

    if (!users.length) {
      if (tableWrap) tableWrap.hidden = true;
      if (paginationEl) paginationEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (tableWrap) tableWrap.hidden = false;
    if (paginationEl) paginationEl.hidden = false;

    var classMap = getClassMap();

    users.forEach(function (user) {
      var tr = document.createElement("tr");
      if (state.editingUserId === user.id) {
        tr.classList.add("is-selected");
      }

      // Cột 1: Người dùng (tên + email)
      var tdUser = document.createElement("td");
      tdUser.appendChild(createEl("span", "table__primary", user.fullName));
      tdUser.appendChild(createEl("span", "table__sub", user.email));

      // Cột 2: Vai trò / lớp
      var roleLabel = ROLE_LABELS[user.role] || user.role;
      var clsObj = user.classId ? classMap[user.classId] : null;
      var roleClassText = clsObj ? roleLabel + " · " + clsObj.code : roleLabel;
      var tdRole = createEl("td", "", roleClassText);
      tdRole.setAttribute("data-label", "Vai trò / lớp");

      // Cột 3: Trạng thái
      var tdStatus = document.createElement("td");
      tdStatus.setAttribute("data-label", "Trạng thái");
      var isLocked = user.status === "locked";
      var badge = createEl(
        "span",
        isLocked ? "badge badge--neutral" : "badge badge--success",
        isLocked ? "Lưu trữ" : "Hoạt động"
      );
      tdStatus.appendChild(badge);

      // Cột 4: Thao tác (Sửa, Lưu trữ / Khôi phục)
      var tdActions = document.createElement("td");
      tdActions.setAttribute("data-label", "Thao tác");
      var actionsWrap = createEl("div", "table__actions");

      var editBtn = createEl("button", "btn btn--soft btn--xs", "Sửa");
      editBtn.type = "button";
      editBtn.addEventListener("click", function () {
        startEditUser(user);
      });
      actionsWrap.appendChild(editBtn);

      var archiveBtn = createEl(
        "button",
        isLocked ? "btn btn--outline btn--xs" : "btn btn--danger-soft btn--xs",
        isLocked ? "Khôi phục" : "Lưu trữ"
      );
      archiveBtn.type = "button";
      archiveBtn.addEventListener("click", function () {
        handleToggleArchiveUser(user, archiveBtn);
      });
      actionsWrap.appendChild(archiveBtn);

      tdActions.appendChild(actionsWrap);

      tr.appendChild(tdUser);
      tr.appendChild(tdRole);
      tr.appendChild(tdStatus);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    });

    setText("pagination-info", "Hiển thị " + users.length + " / " + totalCount + " tài khoản");
  }

  function renderPagination(meta) {
    var listEl = $("pagination-list");
    if (!listEl) return;
    clearNode(listEl);

    var current = meta.page || 1;
    var totalPages = Math.max(1, meta.totalPages || 1);

    function addPageBtn(label, targetPage, isDisabled, isActive, ariaLabel) {
      var li = document.createElement("li");
      var btn = createEl("button", "pagination__btn" + (isActive ? " is-active" : ""), String(label));
      btn.type = "button";
      btn.disabled = Boolean(isDisabled);
      if (isActive) btn.setAttribute("aria-current", "page");
      if (ariaLabel) btn.setAttribute("aria-label", ariaLabel);
      if (!isDisabled && !isActive) {
        btn.addEventListener("click", function () {
          state.page = targetPage;
          fetchAndRenderUsersTable();
        });
      }
      li.appendChild(btn);
      listEl.appendChild(li);
    }

    addPageBtn("‹", current - 1, current <= 1, false, "Trang trước");
    for (var p = 1; p <= totalPages; p++) {
      addPageBtn(p, p, false, p === current, "Trang " + p);
    }
    addPageBtn("›", current + 1, current >= totalPages, false, "Trang sau");
  }

  /* ------------------------------------------------------------------------
     5. BIỂU MẪU THÊM / CHỈNH SỬA NGƯỜI DÙNG (VALIDATION + CONFIRM)
     ------------------------------------------------------------------------ */
  function startCreateUser() {
    state.editingUserId = null;
    state.originalRole = null;
    state.originalStatus = null;

    setText("user-form-title", "Thêm người dùng mới");
    setText("user-form-subtitle", "Tạo tài khoản mới và phân quyền vai trò.");
    var modeBadge = $("user-form-mode-badge");
    if (modeBadge) {
      modeBadge.textContent = "Tạo mới";
      modeBadge.className = "badge badge--purple";
    }
    setText("btn-save-user", "Tạo người dùng");

    $("user-full-name").value = "";
    $("user-email").value = "";
    $("user-role").value = "student";
    $("user-class").value = "";
    $("user-status").value = "active";
    clearUserFormErrors();

    // Bỏ highlight hàng đang chọn trong bảng
    var selectedRows = document.querySelectorAll("#users-table-body tr.is-selected");
    for (var i = 0; i < selectedRows.length; i++) {
      selectedRows[i].classList.remove("is-selected");
    }

    $("user-full-name").focus();
  }

  function startEditUser(user) {
    state.editingUserId = user.id;
    state.originalRole = user.role;
    state.originalStatus = user.status;

    setText("user-form-title", "Chỉnh sửa tài khoản");
    setText("user-form-subtitle", "Đang chỉnh sửa mã: " + user.id);
    var modeBadge = $("user-form-mode-badge");
    if (modeBadge) {
      modeBadge.textContent = user.id;
      modeBadge.className = "badge badge--outline";
    }
    setText("btn-save-user", "Lưu thay đổi");

    $("user-full-name").value = user.fullName || "";
    $("user-email").value = user.email || "";
    $("user-role").value = user.role || "student";
    $("user-class").value = user.classId || "";
    $("user-status").value = user.status || "active";
    clearUserFormErrors();

    fetchAndRenderUsersTable();
    $("user-full-name").focus();
  }

  function validateUserForm(payload) {
    clearUserFormErrors();
    var valid = true;

    if (!payload.fullName) {
      setFieldError("user-full-name", "user-full-name-error", "Vui lòng nhập họ tên người dùng.");
      valid = false;
    }

    if (!payload.email) {
      setFieldError("user-email", "user-email-error", "Vui lòng nhập địa chỉ email.");
      valid = false;
    } else if (!isValidEmail(payload.email)) {
      setFieldError("user-email", "user-email-error", "Email không đúng định dạng (vd: ten@melodedu.demo).");
      valid = false;
    } else {
      var norm = payload.email.toLowerCase();
      var duplicate = state.allUsers.some(function (u) {
        return u.id !== state.editingUserId && u.email && u.email.toLowerCase() === norm;
      });
      if (duplicate) {
        setFieldError("user-email", "user-email-error", "Email này đã tồn tại trong hệ thống.");
        valid = false;
      }
    }

    return valid;
  }

  function submitUserForm(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var payload = {
      fullName: $("user-full-name").value.trim(),
      email: $("user-email").value.trim(),
      role: $("user-role").value,
      classId: $("user-class").value || null,
      status: $("user-status").value
    };

    if (!validateUserForm(payload)) {
      if (ui) {
        ui.toast({
          type: "warning",
          title: "Thông tin chưa hợp lệ",
          message: "Vui lòng kiểm tra lại các trường được đánh dấu đỏ."
        });
      }
      return;
    }

    var isEdit = Boolean(state.editingUserId);
    var roleChanged = isEdit && payload.role !== state.originalRole;
    var lockingAccount = isEdit && payload.status === "locked" && state.originalStatus !== "locked";

    function performSave() {
      var saveBtn = $("btn-save-user");
      if (ui) ui.setButtonLoading(saveBtn, true);

      var promise;
      if (isEdit) {
        promise = api.update("users", state.editingUserId, payload);
      } else {
        payload.demoPassword = "demo-password-" + payload.role;
        promise = api.create("users", payload);
      }

      promise.then(function (res) {
        if (ui) ui.setButtonLoading(saveBtn, false);
        if (!res || !res.ok) {
          var errCode = res && res.error ? res.error.code : "";
          if (errCode === "DUPLICATE_EMAIL") {
            setFieldError("user-email", "user-email-error", res.error.message);
          } else if (res && res.error && res.error.details) {
            if (res.error.details.fullName) setFieldError("user-full-name", "user-full-name-error", res.error.details.fullName);
            if (res.error.details.email) setFieldError("user-email", "user-email-error", res.error.details.email);
          }
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Lưu tài khoản thất bại",
              message: (res && res.error && res.error.message) || "Không thể lưu dữ liệu."
            });
          }
          return;
        }

        if (ui) {
          ui.toast({
            type: "success",
            title: isEdit ? "Đã cập nhật tài khoản" : "Đã tạo tài khoản mới",
            message: res.data.fullName + " (" + (ROLE_LABELS[res.data.role] || res.data.role) + ")."
          });
        }

        state.editingUserId = res.data.id;
        state.originalRole = res.data.role;
        state.originalStatus = res.data.status;
        refreshAfterUserMutation();
      });
    }

    // Bắt buộc xác nhận khi đổi vai trò hoặc lưu trữ tài khoản (theo mockup TASK-17)
    if ((roleChanged || lockingAccount) && ui && typeof ui.confirm === "function") {
      var reasons = [];
      if (roleChanged) {
        reasons.push("đổi vai trò từ " + (ROLE_LABELS[state.originalRole] || state.originalRole) + " sang " + (ROLE_LABELS[payload.role] || payload.role));
      }
      if (lockingAccount) {
        reasons.push("lưu trữ (khóa đăng nhập) tài khoản");
      }

      ui.confirm({
        title: "Xác nhận thay đổi nhạy cảm",
        message: "Bạn chuẩn bị " + reasons.join(" và ") + " cho " + payload.fullName + ". Tiếp tục?",
        confirmText: lockingAccount ? "Xác nhận lưu trữ" : "Xác nhận đổi",
        cancelText: "Hủy",
        danger: lockingAccount,
        trigger: $("btn-save-user")
      }).then(function (confirmed) {
        if (confirmed) performSave();
      });
      return;
    }

    performSave();
  }

  function handleToggleArchiveUser(user, triggerBtn) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var willLock = user.status !== "locked";
    var nextStatus = willLock ? "locked" : "active";

    function executeUpdate() {
      api.update("users", user.id, { status: nextStatus }).then(function (res) {
        if (!res || !res.ok) {
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Không thể cập nhật trạng thái",
              message: (res && res.error && res.error.message) || "Đã có lỗi xảy ra."
            });
          }
          return;
        }

        if (state.editingUserId === user.id) {
          state.originalStatus = nextStatus;
          $("user-status").value = nextStatus;
        }

        if (ui) {
          ui.toast({
            type: "success",
            title: willLock ? "Đã lưu trữ tài khoản" : "Đã khôi phục tài khoản",
            message: user.fullName + (willLock ? " không thể đăng nhập cho tới khi được khôi phục." : " đã hoạt động trở lại.")
          });
        }
        refreshAfterUserMutation();
      });
    }

    if (ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: willLock ? "Lưu trữ tài khoản?" : "Khôi phục tài khoản?",
        message: willLock
          ? "Tài khoản \"" + user.fullName + "\" sẽ chuyển sang trạng thái Lưu trữ (locked) và không thể đăng nhập."
          : "Khôi phục quyền đăng nhập cho tài khoản \"" + user.fullName + "\"?",
        confirmText: willLock ? "Lưu trữ" : "Khôi phục",
        cancelText: "Hủy",
        danger: willLock,
        trigger: triggerBtn
      }).then(function (confirmed) {
        if (confirmed) executeUpdate();
      });
    } else {
      executeUpdate();
    }
  }

  /* ------------------------------------------------------------------------
     6. QUẢN LÝ LỚP HỌC & MODAL CẬP NHẬT LỚP
     ------------------------------------------------------------------------ */
  function renderClassesList() {
    var loadingEl = $("classes-loading");
    var emptyEl = $("classes-empty");
    var listEl = $("classes-list");

    if (loadingEl) loadingEl.hidden = true;
    clearNode(listEl);

    if (!state.classes.length) {
      if (listEl) listEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (listEl) listEl.hidden = false;

    var userMap = getUserMap();
    var boxColors = ["icon-box", "icon-box icon-box--green", "icon-box icon-box--amber"];

    state.classes.forEach(function (cls, index) {
      var studentCount = state.allUsers.filter(function (u) {
        return u.role === "student" && u.classId === cls.id;
      }).length;
      var teacher = userMap[cls.teacherId];
      var teacherName = teacher ? teacher.fullName : "Chưa phân công";
      var statusNote = cls.status === "archived" ? " · Đã lưu trữ" : "";

      var row = createEl("div", "list-row");

      var iconBox = createEl("span", boxColors[index % boxColors.length]);
      iconBox.setAttribute("aria-hidden", "true");
      iconBox.textContent = cls.code ? cls.code.slice(0, 3) : "LP";

      var main = createEl("div", "list-row__main");
      main.appendChild(createEl("p", "list-row__title", cls.name));
      main.appendChild(
        createEl("p", "list-row__meta", studentCount + " học sinh · " + teacherName + statusNote)
      );

      var actions = createEl("div", "list-row__actions");
      var updateBtn = createEl("button", "btn btn--soft btn--sm", "Cập nhật lớp");
      updateBtn.type = "button";
      updateBtn.addEventListener("click", function () {
        openClassModal(cls, updateBtn);
      });
      actions.appendChild(updateBtn);

      row.appendChild(iconBox);
      row.appendChild(main);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function openClassModal(cls, triggerBtn) {
    var ui = window.MelodEduUI;
    state.editingClassId = cls.id;

    clearClassFormErrors();
    setText("class-modal-title", "Cập nhật " + cls.name);
    $("class-name").value = cls.name || "";
    $("class-teacher").value = cls.teacherId || "";
    $("class-level").value = cls.levelId || "";
    $("class-status").value = cls.status || "active";
    $("class-description").value = cls.description || "";

    if (ui && typeof ui.openModal === "function") {
      ui.openModal("class-modal", triggerBtn);
    }
  }

  function submitClassForm(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api || !state.editingClassId) return;

    clearClassFormErrors();
    var nameVal = $("class-name").value.trim();
    if (!nameVal) {
      setFieldError("class-name", "class-name-error", "Tên lớp học không được để trống.");
      return;
    }

    var saveBtn = $("btn-save-class");
    if (ui) ui.setButtonLoading(saveBtn, true);

    api.update("classes", state.editingClassId, {
      name: nameVal,
      teacherId: $("class-teacher").value,
      levelId: $("class-level").value,
      status: $("class-status").value,
      description: $("class-description").value.trim()
    }).then(function (res) {
      if (ui) ui.setButtonLoading(saveBtn, false);
      if (!res || !res.ok) {
        if (ui) {
          ui.toast({
            type: "danger",
            title: "Cập nhật lớp thất bại",
            message: (res && res.error && res.error.message) || "Không thể lưu thông tin lớp."
          });
        }
        return;
      }

      if (ui) {
        ui.closeModal("class-modal", true);
        ui.toast({
          type: "success",
          title: "Đã cập nhật lớp học",
          message: "Thông tin lớp " + res.data.name + " đã được lưu."
        });
      }
      loadAllData();
    });
  }

  /* ------------------------------------------------------------------------
     7. TẢI DỮ LIỆU TỔNG & GẮN SỰ KIỆN
     ------------------------------------------------------------------------ */
  function refreshAfterUserMutation() {
    var api = window.MelodEduAPI;
    if (!api) return;

    api.list("users").then(function (usersRes) {
      if (usersRes && usersRes.ok) {
        state.allUsers = usersRes.data || [];
        renderKpis();
        renderClassesList();
      }
      fetchAndRenderUsersTable();
    });
  }

  function loadAllData() {
    var api = window.MelodEduAPI;
    if (!api) return;

    setUsersLoading(true);
    Promise.all([
      api.list("users"),
      api.list("classes", { sortBy: "code", sortOrder: "asc" }),
      api.list("levels", { sortBy: "order", sortOrder: "asc" }),
      api.list("notifications")
    ]).then(function (results) {
      var usersRes = results[0];
      var classesRes = results[1];
      var levelsRes = results[2];
      var notifRes = results[3];

      if (!usersRes.ok || !classesRes.ok) {
        setUsersLoading(false);
        showLoadError((usersRes.error && usersRes.error.message) || (classesRes.error && classesRes.error.message));
        return;
      }

      hideLoadError();
      state.allUsers = usersRes.data || [];
      state.classes = classesRes.data || [];
      state.levels = levelsRes.ok ? (levelsRes.data || []) : [];

      var notifDot = $("topbar-notif-dot");
      if (notifDot && notifRes.ok) {
        var hasUnread = (notifRes.data || []).some(function (n) { return n.isRead === false; });
        notifDot.hidden = !hasUnread;
      }

      renderKpis();
      populateClassSelects();
      renderClassesList();
      fetchAndRenderUsersTable();

      // Nạp sẵn người dùng đầu tiên lên form chỉnh sửa nếu đang ở trạng thái ban đầu
      if (!state.editingUserId && state.allUsers.length > 0 && !$("user-full-name").value) {
        var firstStudent = state.allUsers.find(function (u) { return u.role === "student"; }) || state.allUsers[0];
        if (firstStudent) {
          state.editingUserId = firstStudent.id;
          state.originalRole = firstStudent.role;
          state.originalStatus = firstStudent.status;
          setText("user-form-title", "Chỉnh sửa tài khoản");
          setText("user-form-subtitle", "Đang chỉnh sửa mã: " + firstStudent.id);
          var badge = $("user-form-mode-badge");
          if (badge) {
            badge.textContent = firstStudent.id;
            badge.className = "badge badge--outline";
          }
          setText("btn-save-user", "Lưu thay đổi");
          $("user-full-name").value = firstStudent.fullName || "";
          $("user-email").value = firstStudent.email || "";
          $("user-role").value = firstStudent.role || "student";
          $("user-class").value = firstStudent.classId || "";
          $("user-status").value = firstStudent.status || "active";
        }
      }
    }).catch(function (err) {
      setUsersLoading(false);
      showLoadError(err && err.message ? err.message : "Đã xảy ra lỗi khi tải dữ liệu.");
    });
  }

  function initControls() {
    var searchInput = $("user-search");
    if (searchInput) {
      searchInput.addEventListener("input", function (event) {
        state.search = event.target.value;
        state.page = 1;
        fetchAndRenderUsersTable();
      });
    }

    var roleSelect = $("filter-role");
    if (roleSelect) {
      roleSelect.addEventListener("change", function (event) {
        state.roleFilter = event.target.value;
        state.page = 1;
        fetchAndRenderUsersTable();
      });
    }

    var statusSelect = $("filter-status");
    if (statusSelect) {
      statusSelect.addEventListener("change", function (event) {
        state.statusFilter = event.target.value;
        state.page = 1;
        fetchAndRenderUsersTable();
      });
    }

    var resetFilterBtn = $("btn-reset-filters");
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener("click", function () {
        state.search = "";
        state.roleFilter = "all";
        state.statusFilter = "all";
        state.page = 1;
        if (searchInput) searchInput.value = "";
        if (roleSelect) roleSelect.value = "all";
        if (statusSelect) statusSelect.value = "all";
        fetchAndRenderUsersTable();
      });
    }

    var newUserBtn = $("btn-new-user");
    if (newUserBtn) {
      newUserBtn.addEventListener("click", startCreateUser);
    }

    var cancelUserBtn = $("btn-cancel-user");
    if (cancelUserBtn) {
      cancelUserBtn.addEventListener("click", startCreateUser);
    }

    var userForm = $("user-form");
    if (userForm) {
      userForm.addEventListener("submit", submitUserForm);
    }

    var classForm = $("class-form");
    if (classForm) {
      classForm.addEventListener("submit", submitClassForm);
    }

    var retryBtn = $("btn-retry-users");
    if (retryBtn) {
      retryBtn.addEventListener("click", loadAllData);
    }
  }

  /* ------------------------------------------------------------------------
     8. KHỞI CHẠY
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
