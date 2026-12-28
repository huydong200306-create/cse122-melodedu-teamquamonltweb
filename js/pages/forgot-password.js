/**
 * MelodEdu – Forgot Password Simulation Logic (TASK-22)
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Luồng mô phỏng bằng dữ liệu cục bộ (db.json / localStorage qua MelodEduAPI):
 * - Bước 1: Kiểm tra định dạng email, tra cứu trong MelodEduAPI.list("users").
 *   + Không tồn tại -> cảnh báo rõ ràng.
 *   + Tài khoản bị khóa (status === "locked") -> thông báo bị khóa, không cho đổi.
 *   + Hợp lệ -> cấp mã xác nhận mẫu "123456" và mở Bước 2.
 * - Bước 2: Kiểm tra mã "123456" và mật khẩu mới (>= 6 ký tự, khớp xác nhận),
 *   cập nhật demoPassword trong localStorage qua MelodEduAPI.update("users", ...).
 */
(function (window, document) {
  "use strict";

  var DEMO_CODE = "123456";
  var state = {
    targetUser: null
  };

  function $(id) {
    return document.getElementById(id);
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

  function showStatusAlert(type, title, message) {
    var box = $("forgot-status-alert");
    var icon = $("forgot-status-icon");
    var titleEl = $("forgot-status-title");
    var msgEl = $("forgot-status-msg");
    if (!box) return;

    box.className = "alert alert--" + (type || "info");
    if (icon) {
      icon.textContent = type === "success" ? "✓" : (type === "danger" ? "×" : "!");
    }
    if (titleEl) titleEl.textContent = title || "Thông báo";
    if (msgEl) msgEl.textContent = message || "";
    box.hidden = false;
  }

  function hideStatusAlert() {
    var box = $("forgot-status-alert");
    if (box) box.hidden = true;
  }

  function handleRequestRecovery(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    var emailInput = $("forgot-email");
    var submitBtn = $("btn-send-recovery");

    setFieldError("forgot-email", "forgot-email-error", "");
    hideStatusAlert();

    var email = emailInput ? emailInput.value.trim() : "";
    if (!email) {
      setFieldError("forgot-email", "forgot-email-error", "Vui lòng nhập email đã đăng ký.");
      if (emailInput) emailInput.focus();
      return;
    }
    if (!isValidEmail(email)) {
      setFieldError("forgot-email", "forgot-email-error", "Email không đúng định dạng.");
      if (emailInput) emailInput.focus();
      return;
    }

    if (!api) {
      showStatusAlert("danger", "Thiếu module API", "Không tìm thấy MelodEduAPI. Vui lòng mở qua Live Server.");
      return;
    }

    if (ui) ui.setButtonLoading(submitBtn, true);

    api.list("users", { search: email }).then(function (res) {
      if (ui) ui.setButtonLoading(submitBtn, false);

      if (!res || !res.ok) {
        showStatusAlert(
          "danger",
          "Không thể tra cứu tài khoản",
          (res && res.error && res.error.message) || "Đã xảy ra lỗi khi đọc dữ liệu cục bộ."
        );
        return;
      }

      var norm = email.toLowerCase();
      var matched = (res.data || []).find(function (u) {
        return u.email && u.email.toLowerCase() === norm;
      });

      if (!matched) {
        setFieldError("forgot-email", "forgot-email-error", "Email này chưa được đăng ký trong hệ thống.");
        showStatusAlert(
          "warning",
          "Không tìm thấy tài khoản",
          "Không có người dùng nào khớp với email \"" + email + "\" trong dữ liệu mẫu."
        );
        if (ui) {
          ui.toast({
            type: "warning",
            title: "Email không tồn tại",
            message: "Hãy kiểm tra lại hoặc thử email mẫu như minhanh.student@melodedu.demo."
          });
        }
        return;
      }

      if (matched.status === "locked") {
        showStatusAlert(
          "danger",
          "Tài khoản đang bị khóa",
          "Tài khoản \"" + matched.fullName + "\" hiện ở trạng thái Lưu trữ (locked). Vui lòng liên hệ quản trị viên để mở khóa."
        );
        if (ui) {
          ui.toast({
            type: "danger",
            title: "Tài khoản bị khóa",
            message: "Không thể khôi phục mật khẩu cho tài khoản đang bị khóa."
          });
        }
        return;
      }

      state.targetUser = matched;
      $("forgot-request-form").hidden = true;
      $("forgot-reset-form").hidden = false;

      showStatusAlert(
        "success",
        "Đã gửi mã xác nhận mô phỏng",
        "Tìm thấy tài khoản " + matched.fullName + " (" + matched.email + "). Nhập mã " + DEMO_CODE + " bên dưới để đặt lại mật khẩu."
      );
      if (ui) {
        ui.toast({
          type: "success",
          title: "Đã tạo mã khôi phục",
          message: "Mã xác nhận mô phỏng là " + DEMO_CODE + "."
        });
      }
      $("recovery-code").focus();
    });
  }

  function handleResetPassword(event) {
    event.preventDefault();
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api || !state.targetUser) return;

    setFieldError("recovery-code", "recovery-code-error", "");
    setFieldError("new-password", "new-password-error", "");
    setFieldError("confirm-password", "confirm-password-error", "");

    var code = $("recovery-code").value.trim();
    var pass = $("new-password").value;
    var confirmPass = $("confirm-password").value;
    var valid = true;

    if (!code) {
      setFieldError("recovery-code", "recovery-code-error", "Vui lòng nhập mã xác nhận mẫu.");
      valid = false;
    } else if (code !== DEMO_CODE) {
      setFieldError("recovery-code", "recovery-code-error", "Mã xác nhận chưa đúng (mã mẫu: " + DEMO_CODE + ").");
      valid = false;
    }

    if (!pass || pass.length < 6) {
      setFieldError("new-password", "new-password-error", "Mật khẩu mới phải có ít nhất 6 ký tự.");
      valid = false;
    }

    if (confirmPass !== pass) {
      setFieldError("confirm-password", "confirm-password-error", "Mật khẩu xác nhận không khớp.");
      valid = false;
    }

    if (!valid) return;

    var btn = $("btn-reset-password");
    if (ui) ui.setButtonLoading(btn, true);

    api.update("users", state.targetUser.id, { demoPassword: pass }).then(function (res) {
      if (ui) ui.setButtonLoading(btn, false);
      if (!res || !res.ok) {
        showStatusAlert(
          "danger",
          "Đặt lại mật khẩu thất bại",
          (res && res.error && res.error.message) || "Không thể cập nhật mật khẩu."
        );
        return;
      }

      $("forgot-reset-form").hidden = true;
      $("forgot-done-box").hidden = false;
      showStatusAlert(
        "success",
        "Đặt lại mật khẩu thành công",
        "Mật khẩu mô phỏng cho tài khoản " + state.targetUser.email + " đã được cập nhật trong dữ liệu cục bộ."
      );
      if (ui) {
        ui.toast({
          type: "success",
          title: "Khôi phục thành công",
          message: "Bạn có thể quay lại trang Đăng nhập ngay."
        });
      }
    });
  }

  function backToStep1() {
    state.targetUser = null;
    $("forgot-reset-form").hidden = true;
    $("forgot-done-box").hidden = true;
    $("forgot-request-form").hidden = false;
    hideStatusAlert();
    setFieldError("recovery-code", "recovery-code-error", "");
    setFieldError("new-password", "new-password-error", "");
    setFieldError("confirm-password", "confirm-password-error", "");
    $("forgot-email").focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var reqForm = $("forgot-request-form");
    if (reqForm) reqForm.addEventListener("submit", handleRequestRecovery);

    var resetForm = $("forgot-reset-form");
    if (resetForm) resetForm.addEventListener("submit", handleResetPassword);

    var backBtn = $("btn-back-step1");
    if (backBtn) backBtn.addEventListener("click", backToStep1);
  });
})(window, document);
