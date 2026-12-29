/**
 * MelodEdu – Register Page Logic (TASK-21: pages/register.html)
 * Classic script (IIFE), không dùng ES module.
 */
(function () {
  'use strict';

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

  var STRENGTH_LABELS = ['Chưa nhập', 'Yếu', 'Trung bình', 'Khá', 'Mạnh'];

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
    if (!errorEl) return;
    if (message) {
      if (inputEl) {
        inputEl.classList.add('is-invalid');
        inputEl.setAttribute('aria-invalid', 'true');
      }
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      if (inputEl) {
        inputEl.classList.remove('is-invalid');
        inputEl.removeAttribute('aria-invalid');
      }
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  function showAlert(title, message, variant) {
    var box = $('register-alert');
    var iconEl = $('register-alert-icon');
    var titleEl = $('register-alert-title');
    var msgEl = $('register-alert-msg');
    if (!box || !msgEl) return;

    box.className = 'alert alert--' + (variant || 'danger');
    if (iconEl) iconEl.textContent = variant === 'success' ? '✓' : '!';
    if (titleEl) titleEl.textContent = title || 'Thông báo';
    msgEl.textContent = message || '';
    box.hidden = false;
  }

  function hideAlert() {
    var box = $('register-alert');
    if (box) box.hidden = true;
  }

  // ------------------------------------------------------------------
  // Đánh giá độ mạnh mật khẩu (0..4)
  // ------------------------------------------------------------------
  function scorePassword(pwd) {
    if (!pwd) return 0;
    var score = 0;
    if (pwd.length >= 6) score += 1;
    if (pwd.length >= 8) score += 1;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1;
    if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score += 1;
    return Math.min(4, score);
  }

  function updateStrengthMeter(password) {
    var meter = $('register-password-strength');
    var label = $('strength-label');
    if (!meter || !label) return;
    var level = scorePassword(password);
    meter.setAttribute('data-level', String(level));
    label.textContent = STRENGTH_LABELS[level] || 'Chưa nhập';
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
  // Khởi tạo trang Đăng ký
  // ------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    initBeatMeter();
    initPasswordToggles();

    var form = $('register-form');
    var fullNameInput = $('register-fullname');
    var emailInput = $('register-email');
    var roleSelect = $('register-role');
    var roleHint = $('register-role-hint');
    var passwordInput = $('register-password');
    var confirmInput = $('register-confirm');
    var termsCheck = $('register-terms');
    var submitBtn = $('btn-register-submit');

    var fullNameError = $('register-fullname-error');
    var emailError = $('register-email-error');
    var passwordError = $('register-password-error');
    var confirmError = $('register-confirm-error');
    var termsError = $('register-terms-error');

    if (roleSelect && roleHint) {
      roleSelect.addEventListener('change', function () {
        if (roleSelect.value === 'teacher') {
          roleHint.innerHTML = 'Hệ thống vẫn tạo tài khoản <strong>Học sinh</strong> trước; quản trị viên sẽ xác nhận nâng cấp Giáo viên sau.';
        } else {
          roleHint.innerHTML = 'Đăng ký công khai mặc định cấp quyền <strong>Học sinh</strong>.';
        }
      });
    }

    if (fullNameInput) {
      fullNameInput.addEventListener('input', function () {
        setFieldError(fullNameInput, fullNameError, '');
        hideAlert();
      });
    }

    if (emailInput) {
      emailInput.addEventListener('input', function () {
        setFieldError(emailInput, emailError, '');
        hideAlert();
      });
    }

    if (passwordInput) {
      passwordInput.addEventListener('input', function () {
        updateStrengthMeter(passwordInput.value);
        setFieldError(passwordInput, passwordError, '');
        hideAlert();
      });
    }

    if (confirmInput) {
      confirmInput.addEventListener('input', function () {
        setFieldError(confirmInput, confirmError, '');
        hideAlert();
      });
    }

    if (termsCheck) {
      termsCheck.addEventListener('change', function () {
        setFieldError(termsCheck, termsError, '');
      });
    }

    if (!form) return;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      hideAlert();

      var fullName = fullNameInput ? fullNameInput.value.trim() : '';
      var email = emailInput ? emailInput.value.trim() : '';
      var password = passwordInput ? passwordInput.value : '';
      var confirmPassword = confirmInput ? confirmInput.value : '';
      var acceptedTerms = Boolean(termsCheck && termsCheck.checked);
      var firstInvalid = null;

      function markInvalid(inputEl, errorEl, msg) {
        setFieldError(inputEl, errorEl, msg);
        if (!firstInvalid && inputEl) firstInvalid = inputEl;
      }

      if (!fullName) {
        markInvalid(fullNameInput, fullNameError, 'Vui lòng nhập họ và tên.');
      } else {
        setFieldError(fullNameInput, fullNameError, '');
      }

      if (!email) {
        markInvalid(emailInput, emailError, 'Vui lòng nhập email.');
      } else if (!isValidEmail(email)) {
        markInvalid(emailInput, emailError, 'Email chưa đúng định dạng.');
      } else {
        setFieldError(emailInput, emailError, '');
      }

      if (!password) {
        markInvalid(passwordInput, passwordError, 'Vui lòng nhập mật khẩu.');
      } else if (password.length < 6) {
        markInvalid(passwordInput, passwordError, 'Mật khẩu tối thiểu 6 ký tự (khuyến nghị từ 8 ký tự).');
      } else {
        setFieldError(passwordInput, passwordError, '');
      }

      if (!confirmPassword) {
        markInvalid(confirmInput, confirmError, 'Vui lòng nhập lại mật khẩu.');
      } else if (confirmPassword !== password) {
        markInvalid(confirmInput, confirmError, 'Mật khẩu nhập lại chưa khớp.');
      } else {
        setFieldError(confirmInput, confirmError, '');
      }

      if (!acceptedTerms) {
        markInvalid(termsCheck, termsError, 'Bạn cần đồng ý với điều khoản sử dụng để tiếp tục.');
      } else {
        setFieldError(termsCheck, termsError, '');
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      if (!window.MelodEduAPI || typeof window.MelodEduAPI.register !== 'function') {
        showAlert('Lỗi hệ thống', 'Không tìm thấy module Mock API (js/api.js).', 'danger');
        return;
      }

      setButtonLoading(submitBtn, true);

      try {
        // API luôn tự ép role = 'student' và status = 'active' cho đăng ký công khai
        var res = await window.MelodEduAPI.register({
          fullName: fullName,
          email: email,
          password: password,
          autoLogin: false
        });

        if (!res.ok) {
          var code = res.error ? res.error.code : 'ERROR';
          var message = res.error ? res.error.message : 'Không thể tạo tài khoản mới.';
          if (code === 'DUPLICATE_EMAIL') {
            setFieldError(emailInput, emailError, 'Email này đã được đăng ký.');
            if (emailInput) emailInput.focus();
          }
          showAlert('Đăng ký không thành công', message, 'danger');
          notifyToast('danger', 'Đăng ký thất bại', message);
          return;
        }

        var successNote = roleSelect && roleSelect.value === 'teacher'
          ? 'Tài khoản Học sinh đã được tạo. Yêu cầu vai trò Giáo viên sẽ chờ quản trị viên xác nhận.'
          : 'Tài khoản đã được tạo thành công. Đang chuyển về trang đăng nhập...';

        showAlert('Tạo tài khoản thành công', successNote, 'success');
        notifyToast('success', 'Đăng ký thành công', 'Bạn có thể đăng nhập ngay bây giờ.');

        setTimeout(function () {
          window.location.href = './login.html';
        }, 900);
      } catch (err) {
        showAlert('Lỗi kết nối', 'Đã xảy ra sự cố khi tạo tài khoản.', 'danger');
      } finally {
        setButtonLoading(submitBtn, false);
      }
    });
  });
})();
