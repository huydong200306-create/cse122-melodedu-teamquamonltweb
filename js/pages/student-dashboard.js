/**
 * MelodEdu – Bảng điều khiển học sinh (TASK-07)
 * Nhánh: feature/task-07-09-10-23-student-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function getInitials(name) {
    if (!name) return "MA";
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getCurrentStudent() {
    if (!window.MelodEduAPI) return null;
    return window.MelodEduAPI.getCurrentUser();
  }

  function syncSessionUI() {
    var banner = document.getElementById("student-auth-banner");
    var avatar = document.getElementById("topbar-avatar");
    var nameEl = document.getElementById("topbar-user-name");
    var greetingEl = document.getElementById("dashboard-greeting");
    var user = getCurrentStudent();

    if (user) {
      if (banner) banner.hidden = true;
      if (avatar) avatar.textContent = getInitials(user.fullName);
      if (nameEl) nameEl.textContent = user.fullName;
      if (greetingEl) greetingEl.textContent = "Chào " + user.fullName + "!";
    } else {
      if (banner) banner.hidden = false;
      if (avatar) avatar.textContent = "MA";
      if (nameEl) nameEl.textContent = "Minh Anh (Mẫu)";
      if (greetingEl) greetingEl.textContent = "Chào Minh Anh!";
    }
  }

  function initSessionControls() {
    var activateBtn = document.getElementById("btn-activate-student");
    var logoutBtn = document.getElementById("topbar-logout-btn");

    if (activateBtn) {
      activateBtn.addEventListener("click", function () {
        if (!window.MelodEduAPI) return;
        window.MelodEduAPI.login("minhanh.student@melodedu.demo", "demo-password-student").then(function (res) {
          if (res && res.ok) {
            syncSessionUI();
            loadDashboardData();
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
        syncSessionUI();
        loadDashboardData();
      });
    }

    syncSessionUI();
  }

  function loadDashboardData() {
    var errorEl = document.getElementById("dashboard-error");
    var errorMsg = document.getElementById("dashboard-error-msg");
    var loadingEl = document.getElementById("dashboard-loading");
    var listEl = document.getElementById("dashboard-recent-list");

    if (errorEl) errorEl.hidden = true;
    if (loadingEl) loadingEl.hidden = false;
    if (listEl) listEl.hidden = true;

    if (!window.MelodEduAPI) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    var user = getCurrentStudent();
    var targetStudentId = user ? user.id : "usr-04";

    Promise.all([
      window.MelodEduAPI.list("submissions", { filters: { studentId: targetStudentId }, limit: 20 }),
      window.MelodEduAPI.list("songs", { filters: { status: "published" }, limit: 20 }),
      window.MelodEduAPI.list("lessons", { filters: { status: "published" }, limit: 20 })
    ])
      .then(function (results) {
        var subsRes = results[0];
        var songsRes = results[1];
        var lessonsRes = results[2];

        if (loadingEl) loadingEl.hidden = true;

        if (!subsRes.ok || !songsRes.ok || !lessonsRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = "Không thể tải đầy đủ thống kê từ db.json.";
          return;
        }

        var submissions = subsRes.data || [];
        var songs = songsRes.data || [];
        var lessons = lessonsRes.data || [];

        // Tính điểm trung bình từ bài đã chấm (totalScore !== null)
        var gradedSum = 0;
        var gradedCount = 0;
        var pendingCount = 0;
        for (var i = 0; i < submissions.length; i++) {
          if (submissions[i].totalScore !== null && submissions[i].totalScore !== undefined) {
            gradedSum += Number(submissions[i].totalScore);
            gradedCount += 1;
          } else {
            pendingCount += 1;
          }
        }

        var kpiSubs = document.getElementById("kpi-submissions");
        var kpiSubsMeta = document.getElementById("kpi-submissions-meta");
        var kpiAvg = document.getElementById("kpi-avg-score");
        var kpiAvgMeta = document.getElementById("kpi-avg-meta");
        var kpiSongs = document.getElementById("kpi-songs");
        var kpiLessons = document.getElementById("kpi-lessons");

        if (kpiSubs) kpiSubs.textContent = String(submissions.length);
        if (kpiSubsMeta) kpiSubsMeta.textContent = pendingCount + " bài đang chờ chấm";

        if (kpiAvg) {
          kpiAvg.textContent = gradedCount > 0 ? (gradedSum / gradedCount).toFixed(1) + "/10" : "Chưa có";
        }
        if (kpiAvgMeta) {
          kpiAvgMeta.textContent = gradedCount > 0 ? "Tính từ " + gradedCount + " bài có điểm" : "Chưa có bài được chấm";
        }

        if (kpiSongs) kpiSongs.textContent = String(songs.length);
        if (kpiLessons) kpiLessons.textContent = String(lessons.length);

        // Cập nhật kỹ năng luyện nghe theo điểm trung bình nếu có
        if (gradedCount > 0) {
          var listenPct = Math.min(100, Math.round((gradedSum / gradedCount) * 10));
          var pctEl = document.getElementById("skill-listening-pct");
          var fillEl = document.getElementById("skill-listening-fill");
          if (pctEl) pctEl.textContent = listenPct + "%";
          if (fillEl) fillEl.style.width = listenPct + "%";
        }

        // Cập nhật Hero bài học nổi bật đầu tiên
        if (lessons.length > 0) {
          var heroTitle = document.getElementById("next-lesson-title");
          var heroDesc = document.getElementById("next-lesson-desc");
          var featured = lessons[2] || lessons[0];
          if (heroTitle) heroTitle.textContent = featured.title;
          if (heroDesc) heroDesc.textContent = featured.summary || "Nghe mẫu, đếm phách và luyện theo nhịp để chắc nền tảng.";
        }

        // Danh sách bài mới nhất
        if (listEl) {
          clearNode(listEl);
          var recentLessons = lessons.slice(0, 4);
          for (var j = 0; j < recentLessons.length; j++) {
            var les = recentLessons[j];
            var row = document.createElement("div");
            row.className = "list-row";

            var main = document.createElement("div");
            main.className = "list-row__main";
            var t = document.createElement("p");
            t.className = "list-row__title";
            t.textContent = les.title;
            var m = document.createElement("p");
            m.className = "list-row__meta";
            m.textContent = (les.topic || "Nhạc lý") + " · " + (les.durationMinutes || 15) + " phút";
            main.appendChild(t);
            main.appendChild(m);

            var act = document.createElement("div");
            act.className = "list-row__actions";
            var link = document.createElement("a");
            link.className = "btn btn--soft btn--xs";
            link.setAttribute("href", "./student-note-piano.html");
            link.textContent = "Luyện tập";
            act.appendChild(link);

            row.appendChild(main);
            row.appendChild(act);
            listEl.appendChild(row);
          }
          listEl.hidden = false;
        }
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  function init() {
    initSessionControls();
    var retryBtn = document.getElementById("btn-dashboard-retry");
    if (retryBtn) retryBtn.addEventListener("click", loadDashboardData);
    loadDashboardData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
