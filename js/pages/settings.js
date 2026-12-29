/**
 * MelodEdu – Settings Page Logic (TASK-24)
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Chức năng chính:
 * - Lưu bền toàn bộ tùy chọn vào localStorage ("melodedu_settings_v1").
 * - Áp dụng ngay Chế độ tối (data-theme="dark") và Giảm chuyển động (MelodEduUI.setReducedMotion).
 * - Đồng bộ preferences (theme, volume, emailNotifications) lên MelodEduAPI.update("users", ...)
 *   khi đang có phiên đăng nhập mô phỏng.
 * - Modal đổi mật khẩu mô phỏng có thanh đo độ mạnh mật khẩu & validation đầy đủ.
 */
(function (window, document) {
  "use strict";

  var STORAGE_KEY = "melodedu_settings_v1";
  var DEFAULT_SETTINGS = {
    darkMode: false,
    reducedMotion: false,
    soundFeedback: true,
    language: "vi",
    timezone: "Asia/Ho_Chi_Minh",
    notifNewLesson: true,
    notifSystem: true,
    notifSchedule: false,
    defaultTimeSignature: "4/4",
    defaultBpm: "80",
    defaultVolume: 70
  };

  var state = {
    settings: Object.assign({}, DEFAULT_SETTINGS),
    dirty: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function setText(id, val) {
    var el = $(id);
    if (el) el.textContent = String(val);
  }

  function safeGetStorage() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function safeSetStorage(data) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_err) {
      /* Bỏ qua nếu môi trường chặn localStorage */
    }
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

  /* ------------------------------------------------------------------------
     1. PHÂN QUYỀN XEM TRƯỚC & TOPBAR
     ------------------------------------------------------------------------ */
  function syncHeaderFromSession() {
    var api = window.MelodEduAPI;
    var banner = $("admin-session-banner");
    var currentUser = api && typeof api.getCurrentUser === "function" ? api.getCurrentUser() : null;

    if (currentUser) {
      if (banner) banner.hidden = true;
      setText("admin-avatar", currentUser.avatarInitials || "ME");
      setText("admin-user-name", currentUser.fullName || "Thành viên");
    } else {
      if (banner) banner.hidden = false;
      setText("admin-avatar", "QH");
      setText("admin-user-name", "Quang Huy");
    }
    return currentUser;
  }

  function syncTopbarNotificationDot() {
    var api = window.MelodEduAPI;
    var dot = $("topbar-notif-dot");
    if (!api || !dot) return;

    api.list("notifications").then(function (res) {
      if (res && res.ok) {
        var hasUnread = (res.data || []).some(function (n) { return n.isRead === false; });
        dot.hidden = !hasUnread;
      }
    });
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
            syncHeaderFromSession();
            loadSettings();
            if (ui) {
              ui.toast({
                type: "success",
                title: "Đã kích hoạt phiên Admin",
                message: "Cài đặt sẽ được đồng bộ với " + res.data.fullName + "."
              });
            }
          }
        });
      });
    }

    var logoutBtn = $("admin-logout-btn");
    if (logoutBtn && api) {
      logoutBtn.addEventListener("click", function () {
        if (ui && typeof ui.confirm === "function") {
          ui.confirm({
            title: "Đăng xuất khỏi phiên hiện tại?",
            message: "Phiên đăng nhập mô phỏng sẽ được xóa khỏi trình duyệt.",
            confirmText: "Đăng xuất",
            cancelText: "Ở lại",
            danger: true
          }).then(function (ok) {
            if (!ok) return;
            api.logout();
            syncHeaderFromSession();
            ui.toast({ type: "info", title: "Đã đăng xuất" });
          });
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     2. ÁP DỤNG THEME, REDUCED MOTION & TRẠNG THÁI ĐỒNG BỘ
     ------------------------------------------------------------------------ */
  function applyDarkMode(enabled) {
    var themeVal = enabled ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", themeVal);
    document.body.setAttribute("data-theme", themeVal);
  }

  function markDirty(isDirty) {
    state.dirty = Boolean(isDirty);
    var badge = $("settings-sync-badge");
    if (!badge) return;
    if (state.dirty) {
      badge.textContent = "Có thay đổi chưa lưu";
      badge.className = "badge badge--warning badge--pill";
    } else {
      badge.textContent = "Đã đồng bộ";
      badge.className = "badge badge--success badge--pill";
    }
  }

  function readFormIntoState() {
    state.settings = {
      darkMode: Boolean($("setting-dark-mode").checked),
      reducedMotion: Boolean($("setting-reduced-motion").checked),
      soundFeedback: Boolean($("setting-sound-feedback").checked),
      language: $("setting-language").value,
      timezone: $("setting-timezone").value,
      notifNewLesson: Boolean($("setting-notif-new-lesson").checked),
      notifSystem: Boolean($("setting-notif-system").checked),
      notifSchedule: Boolean($("setting-notif-schedule").checked),
      defaultTimeSignature: $("setting-time-sig").value,
      defaultBpm: $("setting-bpm").value,
      defaultVolume: Number($("setting-volume").value)
    };
  }

  function writeStateToForm(settings) {
    $("setting-dark-mode").checked = Boolean(settings.darkMode);
    $("setting-reduced-motion").checked = Boolean(settings.reducedMotion);
    $("setting-sound-feedback").checked = Boolean(settings.soundFeedback);
    $("setting-language").value = settings.language || "vi";
    $("setting-timezone").value = settings.timezone || "Asia/Ho_Chi_Minh";
    $("setting-notif-new-lesson").checked = Boolean(settings.notifNewLesson);
    $("setting-notif-system").checked = Boolean(settings.notifSystem);
    $("setting-notif-schedule").checked = Boolean(settings.notifSchedule);
    $("setting-time-sig").value = settings.defaultTimeSignature || "4/4";
    $("setting-bpm").value = String(settings.defaultBpm || "80");
    $("setting-volume").value = String(typeof settings.defaultVolume === "number" ? settings.defaultVolume : 70);
    setText("setting-volume-label", $("setting-volume").value + "%");

    applyDarkMode(settings.darkMode);
    if (window.MelodEduUI && typeof window.MelodEduUI.setReducedMotion === "function") {
      window.MelodEduUI.setReducedMotion(Boolean(settings.reducedMotion));
    }
  }

  /* ------------------------------------------------------------------------
     3. NẠP, LƯU & KHÔI PHỤC MẶC ĐỊNH
     ------------------------------------------------------------------------ */
  function loadSettings() {
    var loadingEl = $("settings-loading");
    var contentEl = $("settings-content");
    var errorEl = $("settings-error");
    var api = window.MelodEduAPI;

    if (errorEl) errorEl.hidden = true;
    if (loadingEl) loadingEl.hidden = false;
    if (contentEl) contentEl.hidden = true;

    var saved = safeGetStorage();
    var merged = Object.assign({}, DEFAULT_SETTINGS, saved || {});

    // Nếu chưa có cài đặt cục bộ riêng, ưu tiên preferences của tài khoản đang đăng nhập
    var currentUser = api && typeof api.getCurrentUser === "function" ? api.getCurrentUser() : null;
    if (!saved && currentUser && currentUser.preferences) {
      var prefs = currentUser.preferences;
      if (prefs.theme === "dark") merged.darkMode = true;
      if (typeof prefs.volume === "number") merged.defaultVolume = Math.round(prefs.volume * 100);
      if (typeof prefs.emailNotifications === "boolean") merged.notifNewLesson = prefs.emailNotifications;
    }

    state.settings = merged;
    writeStateToForm(merged);
    markDirty(false);

    if (loadingEl) loadingEl.hidden = true;
    if (contentEl) contentEl.hidden = false;
  }

  function saveSettings() {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    var saveBtn = $("btn-save-settings");

    readFormIntoState();
    safeSetStorage(state.settings);
    applyDarkMode(state.settings.darkMode);
    if (ui && typeof ui.setReducedMotion === "function") {
      ui.setReducedMotion(state.settings.reducedMotion);
    }

    var currentUser = api && typeof api.getCurrentUser === "function" ? api.getCurrentUser() : null;
    if (!currentUser || !api) {
      markDirty(false);
      if (ui) {
        ui.toast({
          type: "success",
          title: "Đã lưu cấu hình cục bộ",
          message: "Tùy chọn đã được lưu vào localStorage trên trình duyệt."
        });
      }
      return;
    }

    if (ui) ui.setButtonLoading(saveBtn, true);

    var updatedPrefs = {
      theme: state.settings.darkMode ? "dark" : "light",
      volume: Math.round(state.settings.defaultVolume) / 100,
      emailNotifications: state.settings.notifNewLesson || state.settings.notifSystem
    };

    api.update("users", currentUser.id, { preferences: updatedPrefs }).then(function (res) {
      if (ui) ui.setButtonLoading(saveBtn, false);
      if (!res || !res.ok) {
        $("settings-error").hidden = false;
        setText("settings-error-msg", (res && res.error && res.error.message) || "Không thể đồng bộ lên Mock API.");
        if (ui) {
          ui.toast({
            type: "danger",
            title: "Đồng bộ API thất bại",
            message: "Đã lưu cục bộ nhưng chưa cập nhật được vào tài khoản."
          });
        }
        return;
      }

      $("settings-error").hidden = true;
      markDirty(false);
      if (ui) {
        ui.toast({
          type: "success",
          title: "Đã lưu và đồng bộ cài đặt",
          message: "Tùy chọn đã được lưu cho tài khoản " + currentUser.fullName + "."
        });
      }
    });
  }

  function resetDefaults() {
    var ui = window.MelodEduUI;
    var trigger = $("btn-reset-settings");

    function executeReset() {
      state.settings = Object.assign({}, DEFAULT_SETTINGS);
      writeStateToForm(state.settings);
      safeSetStorage(state.settings);
      markDirty(false);
      if (ui) {
        ui.toast({
          type: "info",
          title: "Đã khôi phục mặc định",
          message: "Toàn bộ tùy chọn giao diện và học tập đã trở về ban đầu."
        });
      }
    }

    if (ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Khôi phục cài đặt mặc định?",
        message: "Các tùy chọn giao diện, thông báo và tốc độ học tập sẽ quay về giá trị mặc định (Nhịp 4/4 · 80 BPM · 70%).",
        confirmText: "Khôi phục",
        cancelText: "Hủy",
        danger: true,
        trigger: trigger
      }).then(function (ok) {
        if (ok) executeReset();
      });
    } else {
      executeReset();
    }
  }

  /* ------------------------------------------------------------------------
     4. MODAL ĐỔI MẬT KHẨU MÔ PHỎNG
     ------------------------------------------------------------------------ */
  function updatePasswordStrength(pwd) {
    var bar = $("pwd-strength-bar");
    var label = $("pwd-strength-label");
    if (!bar || !label) return;

    bar.className = "password-strength__bar";
    if (!pwd) {
      label.textContent = "Độ mạnh mật khẩu: Chưa nhập";
      return;
    }

    var score = 0;
    if (pwd.length >= 6) score++;
    if (pwd.length >= 9 && /[A-Z0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) {
      bar.classList.add("password-strength__bar--weak");
      label.textContent = "Độ mạnh mật khẩu: Yếu";
    } else if (score === 2) {
      bar.classList.add("password-strength__bar--medium");
      label.textContent = "Độ mạnh mật khẩu: Trung bình";
    } else {
      bar.classList.add("password-strength__bar--strong");
      label.textContent = "Độ mạnh mật khẩu: Mạnh";
    }
  }

  function handlePasswordSubmit(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;

    setFieldError("pwd-current", "pwd-current-error", "");
    setFieldError("pwd-new", "pwd-new-error", "");
    setFieldError("pwd-confirm", "pwd-confirm-error", "");

    var curPwd = $("pwd-current").value;
    var newPwd = $("pwd-new").value;
    var confirmPwd = $("pwd-confirm").value;
    var valid = true;

    if (!curPwd.trim()) {
      setFieldError("pwd-current", "pwd-current-error", "Vui lòng nhập mật khẩu hiện tại.");
      valid = false;
    }
    if (!newPwd || newPwd.length < 6) {
      setFieldError("pwd-new", "pwd-new-error", "Mật khẩu mới phải có ít nhất 6 ký tự.");
      valid = false;
    }
    if (confirmPwd !== newPwd) {
      setFieldError("pwd-confirm", "pwd-confirm-error", "Mật khẩu xác nhận không khớp.");
      valid = false;
    }

    if (!valid) return;

    var currentUser = api && typeof api.getCurrentUser === "function" ? api.getCurrentUser() : null;
    if (!currentUser || !api) {
      if (ui) {
        ui.closeModal("password-modal", true);
        ui.toast({
          type: "success",
          title: "Đổi mật khẩu (xem trước)",
          message: "Thao tác hợp lệ trong nguyên mẫu. Kích hoạt phiên Admin để lưu vào tài khoản."
        });
      }
      $("password-form").reset();
      updatePasswordStrength("");
      return;
    }

    var submitBtn = $("btn-submit-password");
    if (ui) ui.setButtonLoading(submitBtn, true);

    api.update("users", currentUser.id, { demoPassword: newPwd }).then(function (res) {
      if (ui) ui.setButtonLoading(submitBtn, false);
      if (!res || !res.ok) {
        if (ui) {
          ui.toast({
            type: "danger",
            title: "Đổi mật khẩu thất bại",
            message: (res && res.error && res.error.message) || "Không thể cập nhật mật khẩu."
          });
        }
        return;
      }

      $("password-form").reset();
      updatePasswordStrength("");
      if (ui) {
        ui.closeModal("password-modal", true);
        ui.toast({
          type: "success",
          title: "Đã cập nhật mật khẩu",
          message: "Mật khẩu mô phỏng mới đã được lưu cho " + currentUser.fullName + "."
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. GẮN SỰ KIỆN & KHỞI CHẠY
     ------------------------------------------------------------------------ */
  function initControls() {
    var darkToggle = $("setting-dark-mode");
    if (darkToggle) {
      darkToggle.addEventListener("change", function (event) {
        applyDarkMode(event.target.checked);
        markDirty(true);
      });
    }

    var volRange = $("setting-volume");
    if (volRange) {
      volRange.addEventListener("input", function (event) {
        setText("setting-volume-label", event.target.value + "%");
        markDirty(true);
      });
    }

    var trackedIds = [
      "setting-reduced-motion",
      "setting-sound-feedback",
      "setting-language",
      "setting-timezone",
      "setting-notif-new-lesson",
      "setting-notif-system",
      "setting-notif-schedule",
      "setting-time-sig",
      "setting-bpm"
    ];
    trackedIds.forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener("change", function () {
          markDirty(true);
        });
      }
    });

    var saveBtn = $("btn-save-settings");
    if (saveBtn) saveBtn.addEventListener("click", saveSettings);

    var resetBtn = $("btn-reset-settings");
    if (resetBtn) resetBtn.addEventListener("click", resetDefaults);

    var retryBtn = $("btn-retry-settings");
    if (retryBtn) retryBtn.addEventListener("click", loadSettings);

    var pwdNew = $("pwd-new");
    if (pwdNew) {
      pwdNew.addEventListener("input", function (event) {
        updatePasswordStrength(event.target.value);
      });
    }

    var pwdForm = $("password-form");
    if (pwdForm) {
      pwdForm.addEventListener("submit", handlePasswordSubmit);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncHeaderFromSession();
    syncTopbarNotificationDot();
    initHeaderActions();
    initControls();
    loadSettings();
  });
})(window, document);
