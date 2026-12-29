/**
 * MelodEdu – Login Page Logic (TASK-20: pages/login.html)
 * Classic script (IIFE), không dùng ES module.
 */
(function () {
  'use strict';

  var REMEMBER_KEY = 'melodedu_remember_email';

  var DEMO_ACCOUNTS = {
    student: {
      label: 'Học sinh (Minh Anh)',
      email: 'minhanh.student@melodedu.demo',
      password: 'demo-password-student'
    },
    teacher: {
      label: 'Giáo viên (Cô Linh)',
      email: 'linh.teacher@melodedu.demo',
      password: 'demo-password-teacher'
    },
    admin: {
      label: 'Quản trị viên (Admin)',
      email: 'admin@melodedu.demo',
      password: 'demo-password-admin'
    }
  };

  var ROLE_DASHBOARD = {
    admin: './admin-dashboard.html',
    teacher: './teacher-dashboard.html',
    student: './student-dashboard.html'
  };

  var EYE_OPEN_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>' +
    '<circle cx="12" cy="12" r="3"></circle></svg>';

  var EYE_OFF_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94"></path>' +
    '<path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19"></path>' +
    '<path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"></path>' +
    '<line x1="1" y1="1" x2="23" y2="23"></line></svg>';

  function $(id) {
    return document.getElementById(id);
  }

  function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }

  function notifyToast(type, title, message) {
    if (window.MelodEduUI && typeof window.MelodEduUI.toast === 'function') {
      window.MelodEduUI.toast({ type: type, title: title, message: message });
    }
  }

  function setButtonLoading(btn, isLoading) {
    if (!btn) return;
    if (window.MelodEduUI && typeof window.MelodEduUI.setButtonLoading === 'function') {
      window.MelodEduUI.setButtonLoading(btn, isLoading);
    } else {
      btn.disabled = Boolean(isLoading);
      btn.classList.toggle('is-loading', Boolean(isLoading));
    }
  }

  function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    if (message) {
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      inputEl.classList.remove('is-invalid');
      inputEl.removeAttribute('aria-invalid');
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function showAlert(title, message, variant) {
    var box = $('login-alert');
    var iconEl = $('login-alert-icon');
    var titleEl = $('login-alert-title');
    var msgEl = $('login-alert-msg');
    if (!box || !msgEl) return;

    box.className = 'alert alert--' + (variant || 'danger');
    if (iconEl) iconEl.textContent = variant === 'success' ? '✓' : '!';
    if (titleEl) titleEl.textContent = title || 'Thông báo';
    msgEl.textContent = message || '';
    box.hidden = false;
  }

  function hideAlert() {
    var box = $('login-alert');
    if (box) box.hidden = true;
  }

  // ------------------------------------------------------------------
  // Khối nhịp 4/4 tương tác (Web Audio API)
  // ------------------------------------------------------------------
  function initBeatMeter() {
    var beatButtons = document.querySelectorAll('.beat-meter__beat[data-beat]');
    var previewBtn = $('btn-beat-preview');

    function pulseBeat(beatNumber) {
      beatButtons.forEach(function (btn) {
        var active = btn.getAttribute('data-beat') === String(beatNumber);
        btn.classList.toggle('is-playing', active);
        if (active) {
          setTimeout(function () {
            btn.classList.remove('is-playing');
          }, 220);
        }
      });
    }

    function stopPreview() {
      if (window.MelodEduAudio && typeof window.MelodEduAudio.stopMetronome === 'function') {
        window.MelodEduAudio.stopMetronome();
      }
      if (previewBtn) {
        previewBtn.classList.remove('is-active');
        previewBtn.setAttribute('aria-pressed', 'false');
        previewBtn.textContent = '▶ Nghe thử';
      }
    }

    beatButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var beatNum = btn.getAttribute('data-beat');
        var accent = btn.getAttribute('data-accent') || 'light';
        pulseBeat(beatNum);
        if (window.MelodEduAudio) {
          if (typeof window.MelodEduAudio.unlock === 'function') {
            window.MelodEduAudio.unlock();
          }
          if (typeof window.MelodEduAudio.playBeat === 'function') {
            window.MelodEduAudio.playBeat(accent);
          }
        }
      });
    });

    if (previewBtn) {
      previewBtn.addEventListener('click', function () {
        if (!window.MelodEduAudio || typeof window.MelodEduAudio.startMetronome !== 'function') return;
        if (window.MelodEduAudio.isMetronomeRunning && window.MelodEduAudio.isMetronomeRunning()) {
          stopPreview();
          return;
        }
        if (typeof window.MelodEduAudio.unlock === 'function') {
          window.MelodEduAudio.unlock();
        }
        previewBtn.classList.add('is-active');
        previewBtn.setAttribute('aria-pressed', 'true');
        previewBtn.textContent = '■ Dừng nhịp';
        window.MelodEduAudio.startMetronome({
          bpm: 80,
          beatsPerBar: 4,
          onBeat: function (beatNumber) {
            pulseBeat(beatNumber);
          }
        });
      });
    }

    window.addEventListener('pagehide', stopPreview);
  }

  // ------------------------------------------------------------------
  // Hiện / ẩn mật khẩu
  // ------------------------------------------------------------------
  function initPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-toggle-password');
        var input = $(targetId);
        if (!input) return;
        var isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';
        btn.setAttribute('aria-pressed', isHidden ? 'true' : 'false');
        btn.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        btn.innerHTML = isHidden ? EYE_OFF_SVG : EYE_OPEN_SVG;
      });
    });
  }

  // ------------------------------------------------------------------
  // Khởi tạo trang Đăng nhập
  // ------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    initBeatMeter();
    initPasswordToggles();

    var form = $('login-form');
    var emailInput = $('login-email');
    var passwordInput = $('login-password');
    var rememberCheck = $('login-remember');
    var emailError = $('login-email-error');
    var passwordError = $('login-password-error');
    var submitBtn = $('btn-login-submit');

    // Khôi phục email đã ghi nhớ nếu có
    try {
      var savedEmail = localStorage.getItem(REMEMBER_KEY);
      if (savedEmail && emailInput) {
        emailInput.value = savedEmail;
      }
    } catch (err) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }

    // Xóa lỗi khi người dùng sửa lại input
    if (emailInput) {
      emailInput.addEventListener('input', function () {
        setFieldError(emailInput, emailError, '');
        hideAlert();
      });
    }
    if (passwordInput) {
      passwordInput.addEventListener('input', function () {
        setFieldError(passwordInput, passwordError, '');
        hideAlert();
      });
    }

    // Nút điền nhanh tài khoản mẫu
    document.querySelectorAll('[data-demo-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var role = btn.getAttribute('data-demo-role');
        var account = DEMO_ACCOUNTS[role];
        if (!account || !emailInput || !passwordInput) return;
        emailInput.value = account.email;
        passwordInput.value = account.password;
        setFieldError(emailInput, emailError, '');
        setFieldError(passwordInput, passwordError, '');
        hideAlert();
        notifyToast('info', 'Đã điền tài khoản mẫu', account.label);
      });
    });

    if (!form) return;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      hideAlert();

      var email = emailInput ? emailInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';
      var hasError = false;

      if (!email) {
        setFieldError(emailInput, emailError, 'Vui lòng nhập email.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        setFieldError(emailInput, emailError, 'Email chưa đúng định dạng.');
        hasError = true;
      } else {
        setFieldError(emailInput, emailError, '');
      }

      if (!password || !password.trim()) {
        setFieldError(passwordInput, passwordError, 'Vui lòng nhập mật khẩu.');
        hasError = true;
      } else {
        setFieldError(passwordInput, passwordError, '');
      }

      if (hasError) {
        if (emailInput && emailInput.classList.contains('is-invalid')) {
          emailInput.focus();
        } else if (passwordInput) {
          passwordInput.focus();
        }
        return;
      }

      if (!window.MelodEduAPI || typeof window.MelodEduAPI.login !== 'function') {
        showAlert('Lỗi hệ thống', 'Không tìm thấy module Mock API (js/api.js).', 'danger');
        return;
      }

      setButtonLoading(submitBtn, true);

      try {
        var res = await window.MelodEduAPI.login(email, password);

        if (!res.ok) {
          var code = res.error ? res.error.code : 'ERROR';
          var message = res.error ? res.error.message : 'Đăng nhập không thành công.';

          if (code === 'ACCOUNT_LOCKED') {
            showAlert('Tài khoản đang bị tạm khóa', message, 'warning');
          } else if (code === 'INVALID_CREDENTIALS') {
            setFieldError(passwordInput, passwordError, 'Email hoặc mật khẩu chưa chính xác.');
            showAlert('Sai thông tin đăng nhập', message, 'danger');
          } else {
            showAlert('Không thể đăng nhập', message, 'danger');
          }

          notifyToast('danger', 'Đăng nhập thất bại', message);
          return;
        }

        // Lưu hoặc xóa email ghi nhớ
        try {
          if (rememberCheck && rememberCheck.checked) {
            localStorage.setItem(REMEMBER_KEY, email);
          } else {
            localStorage.removeItem(REMEMBER_KEY);
          }
        } catch (err) {}

        var user = res.data;
        var targetUrl = ROLE_DASHBOARD[user.role] || '../index.html';

        showAlert(
          'Đăng nhập thành công',
          'Xin chào ' + user.fullName + '. Đang chuyển đến khu vực của bạn...',
          'success'
        );
        notifyToast('success', 'Đăng nhập thành công', 'Chào mừng ' + user.fullName + '!');

        setTimeout(function () {
          window.location.href = targetUrl;
        }, 700);
      } catch (err) {
        showAlert('Lỗi kết nối', 'Đã xảy ra sự cố khi xử lý đăng nhập.', 'danger');
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  });
})();
