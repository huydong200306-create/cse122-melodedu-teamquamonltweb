/**
 * MelodEdu – Notifications Center Logic (TASK-25)
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Chức năng chính:
 * - Nạp danh sách thông báo từ MelodEduAPI.list("notifications"), sắp xếp mới nhất lên đầu.
 * - Lọc theo 3 Tab (Tất cả / Chưa đọc (N) / Hệ thống) + tìm kiếm + loại thông báo.
 * - Đánh dấu đã đọc / chưa đọc từng mục hoặc toàn bộ qua MelodEduAPI.update("notifications", ...).
 * - Xem chi tiết trong Modal (tự đánh dấu đã đọc) và Xóa thông báo qua MelodEduUI.confirm + MelodEduAPI.remove.
 * - Đồng bộ chấm đỏ trên chuông Topbar tức thì.
 */
(function (window, document) {
  "use strict";

  var TYPE_META = {
    info: { label: "Thông tin", icon: "i", boxClass: "icon-box", badgeClass: "badge badge--purple" },
    success: { label: "Thành công", icon: "✓", boxClass: "icon-box icon-box--green", badgeClass: "badge badge--success" },
    warning: { label: "Cảnh báo", icon: "!", boxClass: "icon-box icon-box--amber", badgeClass: "badge badge--warning" },
    error: { label: "Lỗi", icon: "×", boxClass: "icon-box icon-box--danger", badgeClass: "badge badge--danger" }
  };

  var state = {
    notifications: [],
    activeTab: "all",
    search: "",
    typeFilter: "all",
    selectedNotif: null
  };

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

  function setText(id, val) {
    var el = $(id);
    if (el) el.textContent = String(val);
  }

  function formatRelativeTime(isoString) {
    if (!isoString) return "";
    var d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";

    var diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diffSec >= 0 && diffSec < 3600) {
      return Math.max(1, Math.floor(diffSec / 60)) + " phút trước";
    }
    if (diffSec >= 3600 && diffSec < 86400) {
      return Math.floor(diffSec / 3600) + " giờ trước";
    }

    var dd = String(d.getDate()).padStart(2, "0");
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var hh = String(d.getHours()).padStart(2, "0");
    var min = String(d.getMinutes()).padStart(2, "0");
    return dd + "/" + mm + " · " + hh + ":" + min;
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
            if (ui) {
              ui.toast({
                type: "success",
                title: "Đã kích hoạt phiên Admin",
                message: "Đang xem thông báo với tài khoản " + res.data.fullName + "."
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
            message: "Phiên đăng nhập mô phỏng sẽ bị xóa khỏi trình duyệt.",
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
     2. NẠP & LỌC THÔNG BÁO
     ------------------------------------------------------------------------ */
  function setLoading(isLoading) {
    var loadingEl = $("notif-loading");
    var listEl = $("notif-list");
    var emptyEl = $("notif-empty");
    if (loadingEl) loadingEl.hidden = !isLoading;
    if (isLoading) {
      if (listEl) listEl.hidden = true;
      if (emptyEl) emptyEl.hidden = true;
    }
  }

  function loadNotifications() {
    var api = window.MelodEduAPI;
    if (!api) return;

    setLoading(true);
    $("notif-error").hidden = true;

    api.list("notifications", {
      sortBy: "createdAt",
      sortOrder: "desc"
    }).then(function (res) {
      setLoading(false);
      if (!res || !res.ok) {
        $("notif-error").hidden = false;
        setText("notif-error-msg", (res && res.error && res.error.message) || "Không thể đọc thông báo.");
        return;
      }

      state.notifications = res.data || [];
      syncCountersAndTopbar();
      renderNotifications();
    }).catch(function (err) {
      setLoading(false);
      $("notif-error").hidden = false;
      setText("notif-error-msg", (err && err.message) || "Lỗi tải dữ liệu.");
    });
  }

  function syncCountersAndTopbar() {
    var unreadCount = state.notifications.filter(function (n) {
      return n.isRead === false;
    }).length;

    setText("tab-notif-unread", "Chưa đọc (" + unreadCount + ")");

    var markAllBtn = $("btn-mark-all-read");
    if (markAllBtn) {
      markAllBtn.disabled = unreadCount === 0;
    }

    var dot = $("topbar-notif-dot");
    if (dot) {
      dot.hidden = unreadCount === 0;
    }
  }

  function getFilteredNotifications() {
    var kw = state.search.trim().toLowerCase();
    return state.notifications.filter(function (n) {
      if (state.activeTab === "unread" && n.isRead !== false) return false;
      if (state.activeTab === "system" && ["info", "warning", "success"].indexOf(n.type) === -1) return false;
      if (state.typeFilter !== "all" && n.type !== state.typeFilter) return false;
      if (kw) {
        var inTitle = n.title && n.title.toLowerCase().includes(kw);
        var inMsg = n.message && n.message.toLowerCase().includes(kw);
        if (!inTitle && !inMsg) return false;
      }
      return true;
    });
  }

  function renderNotifications() {
    var listEl = $("notif-list");
    var emptyEl = $("notif-empty");
    var emptyActions = $("notif-empty-actions");
    clearNode(listEl);

    var filtered = getFilteredNotifications();
    setText("notif-footer-count", filtered.length + " thông báo");

    if (!filtered.length) {
      if (listEl) listEl.hidden = true;
      if (emptyEl) emptyEl.hidden = false;
      var hasActiveFilter = Boolean(state.search.trim()) || state.typeFilter !== "all";
      if (emptyActions) emptyActions.hidden = !hasActiveFilter;
      return;
    }

    if (emptyEl) emptyEl.hidden = true;
    if (listEl) listEl.hidden = false;

    filtered.forEach(function (item) {
      var meta = TYPE_META[item.type] || TYPE_META.info;
      var isUnread = item.isRead === false;

      var row = createEl("div", "list-row notif-row" + (isUnread ? " notif-row--unread" : ""));

      var iconBox = createEl("span", meta.boxClass, meta.icon);
      iconBox.setAttribute("aria-hidden", "true");

      var main = createEl("div", "list-row__main");
      main.appendChild(createEl("p", "list-row__title", item.title));
      main.appendChild(
        createEl("p", "list-row__meta", item.message + " · " + formatRelativeTime(item.createdAt))
      );

      var actions = createEl("div", "list-row__actions");
      actions.appendChild(
        createEl(
          "span",
          isUnread ? "badge badge--purple" : "badge badge--neutral",
          isUnread ? "Chưa đọc" : "Đã đọc"
        )
      );

      var viewBtn = createEl("button", "btn btn--soft btn--xs", "Xem");
      viewBtn.type = "button";
      viewBtn.addEventListener("click", function () {
        openDetailModal(item, viewBtn);
      });
      actions.appendChild(viewBtn);

      var toggleReadBtn = createEl(
        "button",
        "btn btn--outline btn--xs",
        isUnread ? "Đánh dấu đã đọc" : "Chưa đọc"
      );
      toggleReadBtn.type = "button";
      toggleReadBtn.addEventListener("click", function () {
        toggleNotificationRead(item, !isUnread);
      });
      actions.appendChild(toggleReadBtn);

      var delBtn = createEl("button", "btn btn--danger-soft btn--xs", "Xóa");
      delBtn.type = "button";
      delBtn.addEventListener("click", function () {
        deleteNotification(item, delBtn);
      });
      actions.appendChild(delBtn);

      row.appendChild(iconBox);
      row.appendChild(main);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  /* ------------------------------------------------------------------------
     3. THAO TÁC CRUD (ĐỌC, ĐÁNH DẤU ĐÃ ĐỌC, XÓA)
     ------------------------------------------------------------------------ */
  function toggleNotificationRead(item, nextIsRead, silentToast) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return Promise.resolve();

    return api.update("notifications", item.id, { isRead: nextIsRead }).then(function (res) {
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

      item.isRead = nextIsRead;
      syncCountersAndTopbar();
      renderNotifications();

      if (!silentToast && ui) {
        ui.toast({
          type: "success",
          title: nextIsRead ? "Đã đánh dấu đã đọc" : "Đã chuyển về Chưa đọc",
          message: item.title
        });
      }
    });
  }

  function markAllAsRead() {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    var unreadItems = state.notifications.filter(function (n) {
      return n.isRead === false;
    });
    if (!unreadItems.length) return;

    var btn = $("btn-mark-all-read");
    if (ui) ui.setButtonLoading(btn, true);

    Promise.all(
      unreadItems.map(function (n) {
        return api.update("notifications", n.id, { isRead: true });
      })
    ).then(function (results) {
      if (ui) ui.setButtonLoading(btn, false);
      var anyError = results.some(function (r) { return !r || !r.ok; });
      if (anyError) {
        if (ui) {
          ui.toast({
            type: "warning",
            title: "Hoàn tất một phần",
            message: "Một số thông báo chưa cập nhật được."
          });
        }
        loadNotifications();
        return;
      }

      state.notifications.forEach(function (n) { n.isRead = true; });
      syncCountersAndTopbar();
      renderNotifications();
      if (ui) {
        ui.toast({
          type: "success",
          title: "Đã đọc tất cả thông báo",
          message: "Đã cập nhật " + unreadItems.length + " thông báo sang trạng thái Đã đọc."
        });
      }
    });
  }

  function deleteNotification(item, triggerBtn) {
    var api = window.MelodEduAPI;
    var ui = window.MelodEduUI;
    if (!api) return;

    function executeDelete() {
      api.remove("notifications", item.id).then(function (res) {
        if (!res || !res.ok) {
          if (ui) {
            ui.toast({
              type: "danger",
              title: "Xóa thất bại",
              message: (res && res.error && res.error.message) || "Không thể xóa thông báo."
            });
          }
          return;
        }

        state.notifications = state.notifications.filter(function (n) {
          return n.id !== item.id;
        });
        syncCountersAndTopbar();
        renderNotifications();

        if (ui) {
          ui.toast({
            type: "success",
            title: "Đã xóa thông báo",
            message: item.title
          });
        }
      });
    }

    if (ui && typeof ui.confirm === "function") {
      ui.confirm({
        title: "Xóa thông báo này?",
        message: "Thông báo \"" + item.title + "\" sẽ bị xóa khỏi danh sách.",
        confirmText: "Xóa",
        cancelText: "Hủy",
        danger: true,
        trigger: triggerBtn
      }).then(function (confirmed) {
        if (confirmed) executeDelete();
      });
    } else {
      executeDelete();
    }
  }

  function openDetailModal(item, triggerBtn) {
    var ui = window.MelodEduUI;
    var meta = TYPE_META[item.type] || TYPE_META.info;
    state.selectedNotif = item;

    setText("notif-modal-title", item.title);
    var badge = $("notif-modal-type-badge");
    if (badge) {
      badge.className = meta.badgeClass;
      badge.textContent = meta.label;
    }
    setText("notif-modal-time", formatRelativeTime(item.createdAt));
    setText("notif-modal-message", item.message);

    var linkEl = $("notif-modal-link");
    if (linkEl) {
      linkEl.href = item.relatedUrl || "./admin-dashboard.html";
    }

    if (ui && typeof ui.openModal === "function") {
      ui.openModal("notif-detail-modal", triggerBtn);
    }

    if (item.isRead === false) {
      toggleNotificationRead(item, true, true);
    }
  }

  /* ------------------------------------------------------------------------
     4. GẮN SỰ KIỆN & KHỞI CHẠY
     ------------------------------------------------------------------------ */
  function initControls() {
    document.addEventListener("melodedu:tabchange", function (event) {
      var tab = event.detail && event.detail.tab;
      if (!tab) return;
      var key = tab.getAttribute("data-notif-tab");
      if (key) {
        state.activeTab = key;
        renderNotifications();
      }
    });

    var searchInput = $("notif-search");
    if (searchInput) {
      searchInput.addEventListener("input", function (event) {
        state.search = event.target.value;
        renderNotifications();
      });
    }

    var typeSelect = $("notif-filter-type");
    if (typeSelect) {
      typeSelect.addEventListener("change", function (event) {
        state.typeFilter = event.target.value;
        renderNotifications();
      });
    }

    var resetBtn = $("btn-reset-notif-filters");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.search = "";
        state.typeFilter = "all";
        if (searchInput) searchInput.value = "";
        if (typeSelect) typeSelect.value = "all";
        renderNotifications();
      });
    }

    var markAllBtn = $("btn-mark-all-read");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", markAllAsRead);
    }

    var modalDelBtn = $("notif-modal-delete");
    if (modalDelBtn) {
      modalDelBtn.addEventListener("click", function () {
        var target = state.selectedNotif;
        if (!target) return;
        if (window.MelodEduUI) {
          window.MelodEduUI.closeModal("notif-detail-modal", false);
        }
        deleteNotification(target, modalDelBtn);
      });
    }

    var retryBtn = $("btn-retry-notif");
    if (retryBtn) {
      retryBtn.addEventListener("click", loadNotifications);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncHeaderFromSession();
    initHeaderActions();
    initControls();
    loadNotifications();
  });
})(window, document);
