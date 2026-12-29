/**
 * MelodEdu – Admin Dashboard Logic (TASK-16)
 * Nhánh: feature/task-16-admin-dashboard
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Chức năng:
 * - Kiểm tra phân quyền mô phỏng: nếu đang đăng nhập bằng vai trò khác admin
 *   thì chuyển sang ./403.html; nếu chưa đăng nhập thì hiện banner xem trước
 *   kèm nút kích hoạt nhanh phiên Admin mẫu để thuận tiện kiểm thử khi trang
 *   login.html đang được thành viên khác phát triển.
 * - Nạp thống kê tổng quan (Tài khoản, Lớp học, Học liệu, Góp ý mới) từ
 *   window.MelodEduAPI.
 * - Tính tỷ lệ phân bố tài khoản (Học sinh, Giáo viên, Quản trị viên).
 * - Hiển thị biểu đồ cột hoạt động 7 ngày (T2 -> CN) có tương tác chọn cột.
 * - Tổng hợp bảng Hoạt động gần đây từ dữ liệu thật trong db.json / localStorage.
 */
(function (window, document) {
  "use strict";

  var WEEKLY_ACTIVITY = [
    { day: "T2", label: "Thứ 2", visits: 24 },
    { day: "T3", label: "Thứ 3", visits: 38 },
    { day: "T4", label: "Thứ 4", visits: 30 },
    { day: "T5", label: "Thứ 5", visits: 52 },
    { day: "T6", label: "Thứ 6", visits: 41 },
    { day: "T7", label: "Thứ 7", visits: 31 },
    { day: "CN", label: "Chủ nhật", visits: 44 }
  ];

  /* ------------------------------------------------------------------------
     1. TIỆN ÍCH DOM & ĐỊNH DẠNG AN TOÀN
     ------------------------------------------------------------------------ */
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

  function formatShortDateTime(isoString) {
    if (!isoString) return "--/-- · --:--";
    var date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "--/-- · --:--";
    var dd = String(date.getDate()).padStart(2, "0");
    var mm = String(date.getMonth() + 1).padStart(2, "0");
    var hh = String(date.getHours()).padStart(2, "0");
    var min = String(date.getMinutes()).padStart(2, "0");
    return dd + "/" + mm + " · " + hh + ":" + min;
  }

  function getTimestamp(item) {
    var raw = (item && (item.updatedAt || item.createdAt)) || "";
    var time = new Date(raw).getTime();
    return Number.isNaN(time) ? 0 : time;
  }

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = String(value);
  }

  /* ------------------------------------------------------------------------
     2. PHÂN QUYỀN MÔ PHỎNG & THÔNG TIN NGƯỜI DÙNG TOPBAR
     ------------------------------------------------------------------------ */
  function checkAccessAndSyncHeader() {
    var api = window.MelodEduAPI;
    var banner = document.getElementById("admin-session-banner");

    if (!api || typeof api.getCurrentUser !== "function") {
      return true;
    }

    var currentUser = api.getCurrentUser();

    // Nếu đã đăng nhập nhưng KHÔNG phải admin -> điều hướng sang 403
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

    var demoLoginBtn = document.getElementById("btn-demo-admin-login");
    if (demoLoginBtn && api) {
      demoLoginBtn.addEventListener("click", function () {
        if (ui) ui.setButtonLoading(demoLoginBtn, true);
        api.login("admin@melodedu.demo", "demo-password-admin").then(function (res) {
          if (ui) ui.setButtonLoading(demoLoginBtn, false);
          if (res && res.ok) {
            checkAccessAndSyncHeader();
            loadDashboardData();
            if (ui) {
              ui.toast({
                type: "success",
                title: "Đã kích hoạt phiên Admin",
                message: "Đăng nhập mô phỏng thành công với tài khoản " + res.data.fullName + "."
              });
            }
          } else if (ui) {
            ui.toast({
              type: "danger",
              title: "Không thể kích hoạt phiên",
              message: (res && res.error && res.error.message) || "Đã xảy ra lỗi."
            });
          }
        });
      });
    }

    var logoutBtn = document.getElementById("admin-logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        var doLogout = function () {
          if (api && typeof api.logout === "function") {
            api.logout();
          }
          window.location.href = "../index.html";
        };

        if (ui && typeof ui.confirm === "function") {
          ui.confirm({
            title: "Đăng xuất khỏi quản trị?",
            message: "Phiên làm việc mô phỏng hiện tại sẽ được đóng và quay về trang chủ MelodEdu.",
            confirmText: "Đăng xuất",
            cancelText: "Ở lại",
            danger: true,
            trigger: logoutBtn
          }).then(function (confirmed) {
            if (confirmed) doLogout();
          });
        } else {
          doLogout();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     3. BIỂU ĐỒ HOẠT ĐỘNG TUẦN (T2 -> CN)
     ------------------------------------------------------------------------ */
  function renderWeeklyChart(extraRecordsCount) {
    var barsContainer = document.getElementById("activity-chart-bars");
    var totalEl = document.getElementById("activity-footer-total");
    var hintEl = document.getElementById("activity-selected-hint");
    if (!barsContainer) return;

    clearNode(barsContainer);

    var maxVisits = 0;
    var totalVisits = 0;
    for (var i = 0; i < WEEKLY_ACTIVITY.length; i++) {
      var v = WEEKLY_ACTIVITY[i].visits;
      if (v > maxVisits) maxVisits = v;
      totalVisits += v;
    }

    // Cộng nhẹ số bản ghi thực tế từ db.json vào tổng hiển thị nếu cần
    var displayTotal = totalVisits + (typeof extraRecordsCount === "number" ? extraRecordsCount : 0);
    if (totalEl) {
      totalEl.textContent = displayTotal + " lượt";
    }

    for (var j = 0; j < WEEKLY_ACTIVITY.length; j++) {
      (function (item) {
        var pct = maxVisits > 0 ? Math.round((item.visits / maxVisits) * 100) : 20;
        var isPeak = item.visits === maxVisits;

        var colBtn = createEl("button", "activity-chart__col" + (isPeak ? " is-peak" : ""));
        colBtn.type = "button";
        colBtn.setAttribute("aria-label", item.label + ": " + item.visits + " lượt truy cập");

        var barWrap = createEl("span", "activity-chart__bar-wrap");
        var bar = createEl("span", "activity-chart__bar");
        bar.style.height = pct + "%";
        barWrap.appendChild(bar);

        var dayLabel = createEl("span", "activity-chart__day", item.day);

        colBtn.appendChild(barWrap);
        colBtn.appendChild(dayLabel);

        colBtn.addEventListener("click", function () {
          var allCols = barsContainer.querySelectorAll(".activity-chart__col");
          for (var k = 0; k < allCols.length; k++) {
            allCols[k].classList.remove("is-selected");
          }
          colBtn.classList.add("is-selected");
          if (hintEl) {
            hintEl.textContent = item.label + ": " + item.visits + " lượt truy cập";
          }
        });

        barsContainer.appendChild(colBtn);
      })(WEEKLY_ACTIVITY[j]);
    }
  }

  /* ------------------------------------------------------------------------
     4. RENDER KPI, PHÂN BỐ TÀI KHOẢN & HOẠT ĐỘNG GẦN ĐÂY
     ------------------------------------------------------------------------ */
  function setProgress(roleKey, pct) {
    var safePct = Math.max(0, Math.min(100, pct));
    setText("dist-" + roleKey + "-pct", safePct + "%");
    var track = document.getElementById("dist-" + roleKey + "-track");
    var fill = document.getElementById("dist-" + roleKey + "-fill");
    if (track) track.setAttribute("aria-valuenow", String(safePct));
    if (fill) fill.style.width = safePct + "%";
  }

  function renderKPIsAndDistribution(data) {
    var users = data.users || [];
    var classes = data.classes || [];
    var songs = data.songs || [];
    var lessons = data.lessons || [];
    var feedbacks = data.feedbacks || [];

    var studentCount = 0;
    var teacherCount = 0;
    var adminCount = 0;
    for (var i = 0; i < users.length; i++) {
      if (users[i].role === "student") studentCount++;
      else if (users[i].role === "teacher") teacherCount++;
      else if (users[i].role === "admin") adminCount++;
    }

    var activeClasses = classes.filter(function (c) {
      return c.status === "active";
    }).length;

    var newFeedbacks = feedbacks.filter(function (f) {
      return f.status === "new";
    }).length;

    // 4 thẻ KPI
    setText("kpi-users-value", users.length);
    setText("kpi-users-meta", teacherCount + " giáo viên · " + studentCount + " học sinh");

    setText("kpi-classes-value", activeClasses);
    setText("kpi-classes-meta", "Đang hoạt động (" + classes.length + " tổng)");

    setText("kpi-materials-value", songs.length + lessons.length);
    setText("kpi-materials-meta", songs.length + " bài hát · " + lessons.length + " bài học");

    setText("kpi-feedbacks-value", newFeedbacks);
    setText("kpi-feedbacks-meta", "Chờ xem xét (" + feedbacks.length + " tổng)");

    // Phân bố tài khoản
    var totalUsers = users.length || 1;
    var studentPct = Math.round((studentCount / totalUsers) * 100);
    var teacherPct = Math.round((teacherCount / totalUsers) * 100);
    var adminPct = Math.max(0, 100 - studentPct - teacherPct);

    setProgress("student", studentPct);
    setProgress("teacher", teacherPct);
    setProgress("admin", adminPct);
  }

  function buildRecentEvents(data) {
    var events = [];

    // 1. Tài khoản mới / cập nhật
    (data.users || []).forEach(function (u) {
      if (u.role === "admin") return;
      events.push({
        event: u.status === "locked" ? "Tạm khóa tài khoản" : "Đăng ký tài khoản",
        target: u.fullName || u.email,
        time: u.updatedAt || u.createdAt,
        timestamp: getTimestamp(u),
        statusText: u.status === "locked" ? "Đã khóa" : "Hoạt động",
        badgeClass: u.status === "locked" ? "badge--danger" : "badge--success"
      });
    });

    // 2. Bài hát cập nhật
    (data.songs || []).forEach(function (s) {
      events.push({
        event: "Cập nhật bài hát",
        target: s.title,
        time: s.updatedAt || s.createdAt,
        timestamp: getTimestamp(s),
        statusText: s.status === "published" ? "Đã lưu" : "Đã ẩn",
        badgeClass: s.status === "published" ? "badge--success" : "badge--neutral"
      });
    });

    // 3. Góp ý học liệu
    (data.feedbacks || []).forEach(function (f) {
      var badge = "badge--warning";
      var label = "Chờ xử lý";
      if (f.status === "reviewed") {
        badge = "badge--purple";
        label = "Đã xem";
      } else if (f.status === "resolved") {
        badge = "badge--success";
        label = "Đã xử lý";
      }
      events.push({
        event: "Góp ý học liệu mới",
        target: f.senderName || "Khách truy cập",
        time: f.updatedAt || f.createdAt,
        timestamp: getTimestamp(f),
        statusText: label,
        badgeClass: badge
      });
    });

    // 4. Thể loại bị vô hiệu hóa
    (data.genres || []).forEach(function (g) {
      if (g.status === "inactive") {
        events.push({
          event: "Vô hiệu hóa thể loại",
          target: g.name,
          time: g.updatedAt || g.createdAt,
          timestamp: getTimestamp(g),
          statusText: "Đã ẩn",
          badgeClass: "badge--neutral"
        });
      }
    });

    events.sort(function (a, b) {
      return b.timestamp - a.timestamp;
    });

    return events.slice(0, 6);
  }

  function renderRecentActivityTable(events) {
    var tbody = document.getElementById("recent-activity-tbody");
    if (!tbody) return;
    clearNode(tbody);

    if (!events.length) {
      var emptyRow = document.createElement("tr");
      var emptyCell = document.createElement("td");
      emptyCell.colSpan = 4;
      var emptyBox = createEl("div", "empty-state empty-state--centered");
      emptyBox.appendChild(createEl("h3", "empty-state__title", "Chưa có hoạt động gần đây"));
      emptyBox.appendChild(createEl("p", "empty-state__desc", "Các sự kiện mới từ người dùng và học liệu sẽ hiển thị tại đây."));
      emptyCell.appendChild(emptyBox);
      emptyRow.appendChild(emptyCell);
      tbody.appendChild(emptyRow);
      return;
    }

    for (var i = 0; i < events.length; i++) {
      var item = events[i];
      var tr = document.createElement("tr");

      var tdEvent = createEl("td");
      tdEvent.setAttribute("data-label", "Sự kiện");
      tdEvent.appendChild(createEl("span", "table__primary", item.event));

      var tdTarget = createEl("td", "", item.target);
      tdTarget.setAttribute("data-label", "Đối tượng");

      var tdTime = createEl("td", "", formatShortDateTime(item.time));
      tdTime.setAttribute("data-label", "Thời gian");

      var tdStatus = createEl("td");
      tdStatus.setAttribute("data-label", "Trạng thái");
      tdStatus.appendChild(createEl("span", "badge " + item.badgeClass, item.statusText));

      tr.appendChild(tdEvent);
      tr.appendChild(tdTarget);
      tr.appendChild(tdTime);
      tr.appendChild(tdStatus);
      tbody.appendChild(tr);
    }
  }

  function updateNotificationDot(notifications) {
    var dot = document.getElementById("topbar-notif-dot");
    if (!dot) return;
    var hasUnread = (notifications || []).some(function (n) {
      return n && n.isRead === false;
    });
    dot.hidden = !hasUnread;
  }

  /* ------------------------------------------------------------------------
     5. NẠP DỮ LIỆU TỔNG QUAN TỪ MelodEduAPI
     ------------------------------------------------------------------------ */
  function showError(message) {
    var errBox = document.getElementById("dashboard-error");
    var errMsg = document.getElementById("dashboard-error-msg");
    if (errMsg) errMsg.textContent = message;
    if (errBox) errBox.hidden = false;
  }

  function hideError() {
    var errBox = document.getElementById("dashboard-error");
    if (errBox) errBox.hidden = true;
  }

  function loadDashboardData() {
    var api = window.MelodEduAPI;
    var refreshBtn = document.getElementById("btn-refresh-dashboard");
    var ui = window.MelodEduUI;

    if (!api || typeof api.list !== "function") {
      showError("Module dữ liệu chung (js/api.js) chưa sẵn sàng.");
      return;
    }

    hideError();
    if (refreshBtn && ui) ui.setButtonLoading(refreshBtn, true);

    Promise.all([
      api.list("users", { limit: 100 }),
      api.list("classes", { limit: 100 }),
      api.list("songs", { limit: 100 }),
      api.list("lessons", { limit: 100 }),
      api.list("feedbacks", { limit: 100 }),
      api.list("genres", { limit: 100 }),
      api.list("notifications", { limit: 100 })
    ])
      .then(function (results) {
        if (refreshBtn && ui) ui.setButtonLoading(refreshBtn, false);

        var failed = results.find(function (r) {
          return !r || !r.ok;
        });
        if (failed) {
          showError((failed.error && failed.error.message) || "Không thể đọc dữ liệu từ db.json. Hãy mở dự án qua Live Server.");
          return;
        }

        var data = {
          users: results[0].data || [],
          classes: results[1].data || [],
          songs: results[2].data || [],
          lessons: results[3].data || [],
          feedbacks: results[4].data || [],
          genres: results[5].data || [],
          notifications: results[6].data || []
        };

        renderKPIsAndDistribution(data);
        renderWeeklyChart(data.users.length + data.feedbacks.length);
        renderRecentActivityTable(buildRecentEvents(data));
        updateNotificationDot(data.notifications);

        var cfg = typeof api.getConfig === "function" ? api.getConfig() : { mode: "local" };
        var envLabel = document.getElementById("dashboard-env-label");
        if (envLabel) {
          envLabel.textContent = cfg.mode === "rest"
            ? "Dữ liệu đang lấy từ REST API (json-server)."
            : "Dữ liệu đang lấy từ môi trường mô phỏng (db.json / localStorage).";
        }
      })
      .catch(function (err) {
        if (refreshBtn && ui) ui.setButtonLoading(refreshBtn, false);
        showError((err && err.message) || "Không thể tải dữ liệu. Vui lòng mở qua Live Server.");
      });
  }

  /* ------------------------------------------------------------------------
     6. KHỞI TẠO TRANG
     ------------------------------------------------------------------------ */
  function init() {
    if (!checkAccessAndSyncHeader()) {
      return;
    }

    initHeaderActions();
    renderWeeklyChart(0);
    loadDashboardData();

    var retryBtn = document.getElementById("btn-retry-dashboard");
    if (retryBtn) {
      retryBtn.addEventListener("click", loadDashboardData);
    }

    var refreshBtn = document.getElementById("btn-refresh-dashboard");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        loadDashboardData();
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "info",
            title: "Đã làm mới dữ liệu",
            message: "Các chỉ số tổng quan đã được đồng bộ lại.",
            duration: 2500
          });
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
