/**
 * MelodEdu – Góp ý bài hát & học liệu (TASK-06)
 * Nhánh: feature/task-04-05-06-visitor-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var STAR_LABELS = {
    1: "1 / 5 sao · Cần cải thiện",
    2: "2 / 5 sao · Chưa hài lòng",
    3: "3 / 5 sao · Bình thường",
    4: "4 / 5 sao · Hài lòng",
    5: "5 / 5 sao · Rất hài lòng"
  };

  var state = {
    rating: 5,
    songsById: {},
    feedbacks: [],
    statusFilter: ""
  };

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleDateString("vi-VN");
    } catch (_e) {
      return iso;
    }
  }

  function setFieldError(inputId, errId, msg) {
    var input = document.getElementById(inputId);
    var errEl = document.getElementById(errId);
    var hasErr = Boolean(msg);
    if (input) {
      input.classList.toggle("is-invalid", hasErr);
      input.setAttribute("aria-invalid", hasErr ? "true" : "false");
    }
    if (errEl) {
      errEl.textContent = msg || "";
      errEl.hidden = !hasErr;
    }
  }

  function clearErrors() {
    setFieldError("fb-name", "fb-name-err", "");
    setFieldError("fb-email", "fb-email-err", "");
    setFieldError("fb-message", "fb-message-err", "");
  }

  function setStarRating(value) {
    state.rating = Math.min(5, Math.max(1, Number(value) || 5));
    var btns = document.querySelectorAll(".star-rating__btn[data-star]");
    for (var i = 0; i < btns.length; i++) {
      var val = Number(btns[i].getAttribute("data-star"));
      btns[i].classList.toggle("is-active", val <= state.rating);
      btns[i].setAttribute("aria-checked", val === state.rating ? "true" : "false");
    }
    var lbl = document.getElementById("star-rating-label");
    if (lbl) lbl.textContent = STAR_LABELS[state.rating] || (state.rating + " / 5 sao");
  }

  function renderFeedbackList() {
    var listEl = document.getElementById("fb-list");
    var emptyEl = document.getElementById("fb-empty");
    var countEl = document.getElementById("fb-count-text");
    if (!listEl) return;

    var items = [];
    for (var i = 0; i < state.feedbacks.length; i++) {
      var fb = state.feedbacks[i];
      if (state.statusFilter && fb.status !== state.statusFilter) continue;
      items.push(fb);
    }

    if (countEl) countEl.textContent = "Hiển thị " + items.length + " góp ý gần đây.";

    if (!items.length) {
      listEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    listEl.hidden = false;
    clearNode(listEl);

    for (var j = 0; j < items.length; j++) {
      var item = items[j];
      var card = document.createElement("article");
      card.className = "feedback-item";

      var head = document.createElement("div");
      head.className = "feedback-item__head";

      var left = document.createElement("div");
      var subject = document.createElement("strong");
      subject.className = "text-sm";
      subject.textContent = item.subject || "Góp ý học liệu";
      var stars = document.createElement("span");
      stars.className = "feedback-item__stars";
      var r = Math.min(5, Math.max(1, Number(item.rating) || 5));
      stars.textContent = " " + "★".repeat(r) + "☆".repeat(5 - r);
      left.appendChild(subject);
      left.appendChild(stars);

      var statusBadge = document.createElement("span");
      if (item.status === "resolved") {
        statusBadge.className = "badge badge--success";
        statusBadge.textContent = "Đã xử lý";
      } else if (item.status === "reviewed") {
        statusBadge.className = "badge badge--warning";
        statusBadge.textContent = "Đã xem xét";
      } else {
        statusBadge.className = "badge badge--purple";
        statusBadge.textContent = "Mới gửi";
      }

      head.appendChild(left);
      head.appendChild(statusBadge);

      var msg = document.createElement("p");
      msg.className = "feedback-item__msg";
      msg.textContent = item.message || "";

      var foot = document.createElement("div");
      foot.className = "feedback-item__foot";
      var songObj = item.songId ? state.songsById[item.songId] : null;
      var sender = document.createElement("span");
      sender.textContent = (item.senderName || "Khách") + (songObj ? " · Bài hát: " + songObj.title : " · Góp ý chung");
      var date = document.createElement("span");
      date.textContent = formatDate(item.createdAt);
      foot.appendChild(sender);
      foot.appendChild(date);

      card.appendChild(head);
      card.appendChild(msg);
      card.appendChild(foot);
      listEl.appendChild(card);
    }
  }

  function loadFeedbackData() {
    var loadingEl = document.getElementById("fb-loading");
    var errorEl = document.getElementById("fb-error");
    var errorMsg = document.getElementById("fb-error-msg");
    var emptyEl = document.getElementById("fb-empty");
    var listEl = document.getElementById("fb-list");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    if (listEl) listEl.hidden = true;

    if (!window.MelodEduAPI) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    Promise.all([
      window.MelodEduAPI.list("songs", { filters: { status: "published" }, limit: 30 }),
      window.MelodEduAPI.list("feedbacks", { sortBy: "createdAt", sortOrder: "desc", limit: 30 })
    ])
      .then(function (results) {
        var songsRes = results[0];
        var fbRes = results[1];
        if (loadingEl) loadingEl.hidden = true;

        if (!fbRes || !fbRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = "Lỗi tải danh sách góp ý.";
          return;
        }

        state.songsById = {};
        var songSel = document.getElementById("fb-song");
        if (songsRes && songsRes.ok && Array.isArray(songsRes.data)) {
          if (songSel) {
            clearNode(songSel);
            var defOpt = document.createElement("option");
            defOpt.value = "";
            defOpt.textContent = "Góp ý chung về hệ thống / học liệu";
            songSel.appendChild(defOpt);
          }
          for (var i = 0; i < songsRes.data.length; i++) {
            var s = songsRes.data[i];
            state.songsById[s.id] = s;
            if (songSel) {
              var opt = document.createElement("option");
              opt.value = s.id;
              opt.textContent = s.title;
              songSel.appendChild(opt);
            }
          }
          // Pre-select songId từ URL query nếu khách đi từ trang nghe thử
          try {
            var params = new URLSearchParams(window.location.search);
            var preSong = params.get("songId");
            if (preSong && state.songsById[preSong] && songSel) {
              songSel.value = preSong;
            }
          } catch (_e) {}
        }

        state.feedbacks = fbRes.data || [];
        renderFeedbackList();
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  function handleSubmit(event) {
    event.preventDefault();
    clearErrors();
    if (!window.MelodEduAPI) return;

    var nameVal = (document.getElementById("fb-name").value || "").trim();
    var emailVal = (document.getElementById("fb-email").value || "").trim();
    var songVal = document.getElementById("fb-song").value || null;
    var subjectVal = (document.getElementById("fb-subject").value || "").trim();
    var msgVal = (document.getElementById("fb-message").value || "").trim();

    var hasErr = false;
    if (nameVal.length < 2) {
      setFieldError("fb-name", "fb-name-err", "Vui lòng nhập họ và tên (tối thiểu 2 ký tự).");
      hasErr = true;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      setFieldError("fb-email", "fb-email-err", "Vui lòng nhập địa chỉ email hợp lệ.");
      hasErr = true;
    }
    if (msgVal.length < 10) {
      setFieldError("fb-message", "fb-message-err", "Nội dung góp ý cần tối thiểu 10 ký tự.");
      hasErr = true;
    }

    if (hasErr) return;

    var submitBtn = document.getElementById("btn-fb-submit");
    if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, true);

    var currentUser = window.MelodEduAPI.getCurrentUser ? window.MelodEduAPI.getCurrentUser() : null;
    var songTitle = songVal && state.songsById[songVal] ? state.songsById[songVal].title : "";

    window.MelodEduAPI.create("feedbacks", {
      senderName: nameVal,
      senderEmail: emailVal,
      userId: currentUser ? currentUser.id : null,
      songId: songVal || null,
      subject: subjectVal || (songTitle ? "Góp ý bài hát: " + songTitle : "Góp ý học liệu MelodEdu"),
      message: msgVal,
      rating: state.rating,
      status: "new"
    })
      .then(function (res) {
        if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, false);
        if (res && res.ok && res.data) {
          document.getElementById("feedback-form").reset();
          setStarRating(5);
          state.feedbacks.unshift(res.data);
          renderFeedbackList();
          if (window.MelodEduUI) {
            window.MelodEduUI.toast({
              type: "success",
              title: "Gửi góp ý thành công",
              message: "Cảm ơn " + nameVal + "! Góp ý của bạn đã được ghi nhận."
            });
          }
        } else if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Không thể gửi góp ý",
            message: (res && res.error && res.error.message) || "Dữ liệu không hợp lệ."
          });
        }
      })
      .catch(function (err) {
        if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, false);
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Lỗi gửi góp ý",
            message: (err && err.message) || "Không thể kết nối Mock API."
          });
        }
      });
  }

  function bindEvents() {
    var form = document.getElementById("feedback-form");
    var resetBtn = document.getElementById("btn-fb-reset");
    var retryBtn = document.getElementById("btn-fb-retry");
    var statusFilter = document.getElementById("fb-status-filter");
    var starBtns = document.querySelectorAll(".star-rating__btn[data-star]");

    if (form) form.addEventListener("submit", handleSubmit);
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        clearErrors();
        if (form) form.reset();
        setStarRating(5);
      });
    }
    if (retryBtn) retryBtn.addEventListener("click", loadFeedbackData);
    if (statusFilter) {
      statusFilter.addEventListener("change", function () {
        state.statusFilter = statusFilter.value;
        renderFeedbackList();
      });
    }

    for (var i = 0; i < starBtns.length; i++) {
      starBtns[i].addEventListener("click", function (event) {
        setStarRating(event.currentTarget.getAttribute("data-star"));
      });
    }
  }

  function init() {
    setStarRating(5);
    bindEvents();
    loadFeedbackData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
