/**
 * MelodEdu – Hồ sơ cá nhân (TASK-23)
 * Nhánh: feature/task-07-09-10-23-student-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var ROLE_LABELS = {
    student: "Học sinh",
    teacher: "Giáo viên",
    admin: "Quản trị viên"
  };

  var state = {
    user: null,
    classesById: {}
  };

  function getInitials(name) {
    if (!name) return "MA";
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function setFieldError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var errEl = document.getElementById(errorId);
    var hasErr = Boolean(message);
    if (input) {
      input.classList.toggle("is-invalid", hasErr);
      input.setAttribute("aria-invalid", hasErr ? "true" : "false");
    }
    if (errEl) {
      errEl.textContent = message || "";
      errEl.hidden = !hasErr;
    }
  }

  function clearAllErrors() {
    setFieldError("input-fullname", "error-fullname", "");
    setFieldError("input-phone", "error-phone", "");
    setFieldError("input-bio", "error-bio", "");
  }

  function renderUserToUI(user) {
    if (!user) return;
    var initials = user.avatarInitials || getInitials(user.fullName);
    var roleText = ROLE_LABELS[user.role] || "Học sinh";
    var cls = user.classId ? state.classesById[user.classId] : null;
    var classText = cls ? cls.name : "Chưa phân lớp";

    var topbarAvatar = document.getElementById("topbar-avatar");
    var topbarName = document.getElementById("topbar-user-name");
    var profileAvatar = document.getElementById("profile-avatar");
    var displayName = document.getElementById("profile-display-name");
    var roleClass = document.getElementById("profile-role-class");
    var statusBadge = document.getElementById("profile-status-badge");
    var emailBadge = document.getElementById("profile-email-badge");

    if (topbarAvatar) topbarAvatar.textContent = initials;
    if (topbarName) topbarName.textContent = user.fullName || "Học sinh";
    if (profileAvatar) profileAvatar.textContent = initials;
    if (displayName) displayName.textContent = user.fullName || "Học sinh";
    if (roleClass) roleClass.textContent = roleText + " · " + classText;
    if (statusBadge) {
      statusBadge.textContent = user.status === "locked" ? "Đang khóa" : "Đang hoạt động";
      statusBadge.className = user.status === "locked" ? "badge badge--danger" : "badge badge--success";
    }
    if (emailBadge) emailBadge.textContent = user.email || "";

    var inputName = document.getElementById("input-fullname");
    var inputEmail = document.getElementById("input-email");
    var inputPhone = document.getElementById("input-phone");
    var inputBio = document.getElementById("input-bio");

    if (inputName) inputName.value = user.fullName || "";
    if (inputEmail) inputEmail.value = user.email || "";
    if (inputPhone) inputPhone.value = user.phone || "";
    if (inputBio) inputBio.value = user.bio || "";
  }

  function syncSessionBanner() {
    var banner = document.getElementById("student-auth-banner");
    var loggedIn = window.MelodEduAPI ? window.MelodEduAPI.getCurrentUser() : null;
    if (banner) banner.hidden = Boolean(loggedIn);
  }

  function loadProfileData() {
    var loadingEl = document.getElementById("profile-loading");
    var errorEl = document.getElementById("profile-error");
    var errorMsg = document.getElementById("profile-error-msg");
    var contentEl = document.getElementById("profile-content");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (contentEl) contentEl.hidden = true;

    if (!window.MelodEduAPI) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    syncSessionBanner();
    var sessionUser = window.MelodEduAPI.getCurrentUser();
    var targetUserId = sessionUser ? sessionUser.id : "usr-04";

    Promise.all([
      window.MelodEduAPI.getById("users", targetUserId),
      window.MelodEduAPI.list("classes", { limit: 20 }),
      window.MelodEduAPI.list("submissions", { filters: { studentId: targetUserId }, limit: 20 })
    ])
      .then(function (results) {
        var userRes = results[0];
        var clsRes = results[1];
        var subRes = results[2];

        if (loadingEl) loadingEl.hidden = true;

        if (!userRes || !userRes.ok || !userRes.data) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = (userRes && userRes.error && userRes.error.message) || "Không tìm thấy hồ sơ người dùng.";
          return;
        }

        state.classesById = {};
        if (clsRes && clsRes.ok && Array.isArray(clsRes.data)) {
          for (var i = 0; i < clsRes.data.length; i++) {
            state.classesById[clsRes.data[i].id] = clsRes.data[i];
          }
        }

        state.user = userRes.data;
        renderUserToUI(state.user);

        var subs = subRes && subRes.ok && Array.isArray(subRes.data) ? subRes.data : [];
        var statSubs = document.getElementById("profile-stat-subs");
        if (statSubs) statSubs.textContent = String(subs.length);

        if (contentEl) contentEl.hidden = false;
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc dữ liệu hồ sơ từ db.json.";
      });
  }

  function handleSaveProfile(event) {
    event.preventDefault();
    clearAllErrors();
    if (!state.user || !window.MelodEduAPI) return;

    var fullName = (document.getElementById("input-fullname").value || "").trim();
    var phone = (document.getElementById("input-phone").value || "").trim();
    var bio = (document.getElementById("input-bio").value || "").trim();

    var hasError = false;
    if (fullName.length < 2) {
      setFieldError("input-fullname", "error-fullname", "Vui lòng nhập họ và tên tối thiểu 2 ký tự.");
      hasError = true;
    }
    if (phone && !/^[0-9+\-\s]{9,15}$/.test(phone)) {
      setFieldError("input-phone", "error-phone", "Số điện thoại không hợp lệ (cần 9–15 chữ số).");
      hasError = true;
    }
    if (bio.length > 300) {
      setFieldError("input-bio", "error-bio", "Giới thiệu bản thân tối đa 300 ký tự.");
      hasError = true;
    }

    if (hasError) return;

    var saveBtn = document.getElementById("btn-save-profile");
    if (window.MelodEduUI && saveBtn) window.MelodEduUI.setButtonLoading(saveBtn, true);

    var newInitials = getInitials(fullName);
    window.MelodEduAPI.update("users", state.user.id, {
      fullName: fullName,
      phone: phone,
      bio: bio,
      avatarInitials: newInitials
    })
      .then(function (res) {
        if (window.MelodEduUI && saveBtn) window.MelodEduUI.setButtonLoading(saveBtn, false);
        if (res && res.ok && res.data) {
          state.user = res.data;
          renderUserToUI(state.user);
          if (window.MelodEduUI) {
            window.MelodEduUI.toast({
              type: "success",
              title: "Đã cập nhật hồ sơ",
              message: "Thông tin cá nhân của " + state.user.fullName + " đã được lưu."
            });
          }
        } else if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Không thể lưu thay đổi",
            message: (res && res.error && res.error.message) || "Dữ liệu không hợp lệ."
          });
        }
      })
      .catch(function (err) {
        if (window.MelodEduUI && saveBtn) window.MelodEduUI.setButtonLoading(saveBtn, false);
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Lỗi cập nhật",
            message: (err && err.message) || "Không thể kết nối Mock API."
          });
        }
      });
  }

  function bindEvents() {
    var form = document.getElementById("profile-form");
    var cancelBtn = document.getElementById("btn-cancel-profile");
    var retryBtn = document.getElementById("btn-profile-retry");
    var activateBtn = document.getElementById("btn-activate-student");
    var logoutBtn = document.getElementById("topbar-logout-btn");

    if (form) form.addEventListener("submit", handleSaveProfile);
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        clearAllErrors();
        renderUserToUI(state.user);
      });
    }
    if (retryBtn) retryBtn.addEventListener("click", loadProfileData);

    if (activateBtn) {
      activateBtn.addEventListener("click", function () {
        if (!window.MelodEduAPI) return;
        window.MelodEduAPI.login("minhanh.student@melodedu.demo", "demo-password-student").then(function (res) {
          if (res && res.ok) {
            syncSessionBanner();
            loadProfileData();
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
        syncSessionBanner();
        loadProfileData();
      });
    }
  }

  function init() {
    bindEvents();
    loadProfileData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
