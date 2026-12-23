/**
 * MelodEdu – Shared UI Interactions (TASK-28)
 * Nhánh: feature/task-28-shared-ui
 * Phụ trách: Đồng Duy Quang Huy (SV3)
 *
 * Phạm vi:
 * - Chỉ xử lý tương tác giao diện dùng chung (nav, sidebar drawer, mobile menu,
 *   modal focus trap, confirm dialog, dropdown, tabs, toast, reduced motion).
 * - Không triển khai Mock API (js/api.js), Web Audio (js/audio.js) hay nghiệp vụ riêng.
 * - Dùng dạng classic script (window.MelodEduUI) để chạy ổn định trên cả file://
 *   lẫn Live Server mà không phát sinh lỗi CORS.
 */
(function (window, document) {
  "use strict";

  if (window.MelodEduUI && window.MelodEduUI._initialized) {
    return;
  }

  /* ------------------------------------------------------------------------
     1. HẰNG SỐ & TRẠNG THÁI DÙNG CHUNG
     ------------------------------------------------------------------------ */
  var FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
  ].join(", ");

  var REDUCED_MOTION_KEY = "melodedu_reduced_motion";
  var BREAKPOINT_TABLET = 1024;
  var BREAKPOINT_MOBILE = 768;

  var state = {
    openModal: null,
    lastFocusBeforeModal: null,
    sidebarOpen: false,
    lastFocusBeforeSidebar: null,
    confirmModalEl: null,
    confirmResolver: null
  };

  /* ------------------------------------------------------------------------
     2. TIỆN ÍCH CHUNG & ĐƯỜNG DẪN TƯƠNG ĐỐI (index.html <-> pages/)
     ------------------------------------------------------------------------ */
  function isVisible(el) {
    if (!el || el.hidden) return false;
    var style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function getFocusableElements(container) {
    if (!container) return [];
    var nodes = container.querySelectorAll(FOCUSABLE_SELECTOR);
    var result = [];
    for (var i = 0; i < nodes.length; i++) {
      if (isVisible(nodes[i])) {
        result.push(nodes[i]);
      }
    }
    return result;
  }

  function trapFocus(event, container) {
    if (event.key !== "Tab" || !container) return;
    var focusable = getFocusableElements(container);
    if (focusable.length === 0) {
      event.preventDefault();
      container.focus();
      return;
    }

    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !container.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !container.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function updateBodyScrollLock() {
    var shouldLock = Boolean(state.openModal) || state.sidebarOpen;
    document.body.classList.toggle("no-scroll", shouldLock);
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      /* Bỏ qua nếu trình duyệt chặn localStorage (vd: chế độ riêng tư chặt). */
    }
  }

  /**
   * Trả về tiền tố đường dẫn tương đối về thư mục gốc dự án.
   * - Trong index.html (gốc): "./"
   * - Trong pages/*.html:     "../"
   */
  function getBasePath() {
    var path = window.location.pathname || "";
    return /\/pages\/[^/]*$/i.test(path) ? "../" : "./";
  }

  /**
   * Chuẩn hóa đường dẫn nội bộ tương đối theo vị trí file HTML hiện tại.
   * Ví dụ: resolvePath("pages/student-dashboard.html")
   *   -> từ index.html trả về "./pages/student-dashboard.html"
   *   -> từ pages/login.html trả về "./student-dashboard.html"
   */
  function resolvePath(targetPath) {
    if (!targetPath) return "#";
    if (/^(https?:|mailto:|tel:|#)/i.test(targetPath)) {
      return targetPath;
    }
    var clean = targetPath.replace(/^\.\//, "");
    var isInPages = /\/pages\/[^/]*$/i.test(window.location.pathname || "");

    if (isInPages && clean.indexOf("pages/") === 0) {
      return "./" + clean.slice("pages/".length);
    }
    return getBasePath() + clean;
  }

  function getCurrentPageName() {
    var path = window.location.pathname || "";
    var segments = path.split("/");
    var file = segments[segments.length - 1];
    return (file || "index.html").split("?")[0].split("#")[0].toLowerCase();
  }

  /**
   * Tự động đánh dấu trạng thái active + aria-current="page" cho menu điều hướng
   * dựa trên tên tệp HTML hiện tại hoặc thuộc tính data-nav-key.
   */
  function setActiveNav(explicitKey) {
    var currentFile = getCurrentPageName();
    var targetKey = explicitKey ? String(explicitKey).toLowerCase() : currentFile;
    var navLinks = document.querySelectorAll(
      ".site-nav__link, .site-mobile-menu__link, .sidebar__link, .bottom-nav__item"
    );
    if (!navLinks.length) return;

    for (var i = 0; i < navLinks.length; i++) {
      var link = navLinks[i];
      // Không ghi đè nếu trang demo/tĩnh đã đặt data-nav-manual="true"
      if (link.hasAttribute("data-nav-manual")) continue;

      var linkKey = (link.getAttribute("data-nav-key") || "").toLowerCase();
      var href = link.getAttribute("href") || "";
      var hrefFile = "";

      if (href && !/^(https?:|mailto:|tel:|#)/i.test(href)) {
        var cleanHref = href.split("?")[0].split("#")[0];
        var parts = cleanHref.split("/");
        hrefFile = (parts[parts.length - 1] || "").toLowerCase();
      }

      var isMatch = (linkKey && linkKey === targetKey) || (hrefFile && hrefFile === currentFile);
      if (isMatch) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      } else if (!explicitKey && link.hasAttribute("data-nav-auto")) {
        link.classList.remove("is-active");
        link.removeAttribute("aria-current");
      }
    }
  }

  /* ------------------------------------------------------------------------
     3. MENU MOBILE (VAI TRÒ KHÁCH TRUY CẬP)
     ------------------------------------------------------------------------ */
  function getMobileMenuParts() {
    var toggle = document.querySelector(
      "[data-mobile-menu-toggle], .site-header__toggle"
    );
    if (!toggle) return null;

    var menuId = toggle.getAttribute("aria-controls") || toggle.getAttribute("data-mobile-menu-toggle");
    var menu = menuId ? document.getElementById(menuId) : document.querySelector(".site-mobile-menu");
    if (!menu) return null;

    return { toggle: toggle, menu: menu };
  }

  function closeMobileMenu(restoreFocus) {
    var parts = getMobileMenuParts();
    if (!parts || parts.menu.hidden) return;

    parts.menu.hidden = true;
    parts.toggle.setAttribute("aria-expanded", "false");
    if (restoreFocus) {
      parts.toggle.focus();
    }
  }

  function toggleMobileMenu() {
    var parts = getMobileMenuParts();
    if (!parts) return;

    var willOpen = parts.menu.hidden;
    parts.menu.hidden = !willOpen;
    parts.toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");

    if (willOpen) {
      var focusable = getFocusableElements(parts.menu);
      if (focusable.length) {
        focusable[0].focus();
      }
    }
  }

  function initMobileMenu() {
    var parts = getMobileMenuParts();
    if (!parts) return;

    parts.toggle.addEventListener("click", function () {
      toggleMobileMenu();
    });

    parts.menu.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        closeMobileMenu(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. SIDEBAR DRAWER (HỌC SINH / GIÁO VIÊN / QUẢN TRỊ VIÊN)
     ------------------------------------------------------------------------ */
  function getSidebarParts() {
    var sidebar = document.querySelector(".sidebar");
    if (!sidebar) return null;

    return {
      sidebar: sidebar,
      backdrop: document.querySelector(".sidebar-backdrop"),
      toggles: document.querySelectorAll("[data-sidebar-toggle], .topbar__menu-btn"),
      closers: document.querySelectorAll("[data-sidebar-close], .sidebar__close")
    };
  }

  function setSidebarToggleExpanded(toggles, expanded) {
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].setAttribute("aria-expanded", expanded ? "true" : "false");
    }
  }

  function openSidebar(triggerEl) {
    var parts = getSidebarParts();
    if (!parts || window.innerWidth >= BREAKPOINT_TABLET) return;

    state.lastFocusBeforeSidebar = triggerEl || document.activeElement;
    state.sidebarOpen = true;
    parts.sidebar.classList.add("is-open");
    if (parts.backdrop) {
      parts.backdrop.hidden = false;
    }
    setSidebarToggleExpanded(parts.toggles, true);
    updateBodyScrollLock();

    var focusable = getFocusableElements(parts.sidebar);
    if (focusable.length) {
      focusable[0].focus();
    }
  }

  function closeSidebar(restoreFocus) {
    var parts = getSidebarParts();
    if (!parts || !state.sidebarOpen) return;

    state.sidebarOpen = false;
    parts.sidebar.classList.remove("is-open");
    if (parts.backdrop) {
      parts.backdrop.hidden = true;
    }
    setSidebarToggleExpanded(parts.toggles, false);
    updateBodyScrollLock();

    if (restoreFocus && state.lastFocusBeforeSidebar && typeof state.lastFocusBeforeSidebar.focus === "function") {
      state.lastFocusBeforeSidebar.focus();
    }
    state.lastFocusBeforeSidebar = null;
  }

  function initSidebar() {
    var parts = getSidebarParts();
    if (!parts) return;

    for (var i = 0; i < parts.toggles.length; i++) {
      parts.toggles[i].addEventListener("click", function (event) {
        if (state.sidebarOpen) {
          closeSidebar(true);
        } else {
          openSidebar(event.currentTarget);
        }
      });
    }

    for (var j = 0; j < parts.closers.length; j++) {
      parts.closers[j].addEventListener("click", function () {
        closeSidebar(true);
      });
    }

    if (parts.backdrop) {
      parts.backdrop.addEventListener("click", function () {
        closeSidebar(true);
      });
    }

    parts.sidebar.addEventListener("click", function (event) {
      if (state.sidebarOpen && event.target.closest("a.sidebar__link")) {
        closeSidebar(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. DROPDOWN (.dropdown)
     ------------------------------------------------------------------------ */
  function closeDropdowns(exceptDropdown) {
    var openMenus = document.querySelectorAll(".dropdown__menu:not([hidden])");
    for (var i = 0; i < openMenus.length; i++) {
      var menu = openMenus[i];
      var wrapper = menu.closest(".dropdown");
      if (exceptDropdown && wrapper === exceptDropdown) continue;

      menu.hidden = true;
      if (wrapper) {
        wrapper.classList.remove("is-open");
        var trigger = wrapper.querySelector("[data-dropdown-toggle], .dropdown__trigger");
        if (trigger) {
          trigger.setAttribute("aria-expanded", "false");
        }
      }
    }
  }

  function initDropdowns() {
    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-dropdown-toggle], .dropdown__trigger");
      if (trigger) {
        var wrapper = trigger.closest(".dropdown");
        if (!wrapper) return;

        var menu = wrapper.querySelector(".dropdown__menu");
        if (!menu) return;

        var willOpen = menu.hidden;
        closeDropdowns(willOpen ? wrapper : null);
        menu.hidden = !willOpen;
        wrapper.classList.toggle("is-open", willOpen);
        trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");

        if (willOpen) {
          var firstItem = getFocusableElements(menu)[0];
          if (firstItem) {
            firstItem.focus();
          }
        }
        return;
      }

      if (!event.target.closest(".dropdown")) {
        closeDropdowns(null);
      } else if (event.target.closest(".dropdown__item")) {
        closeDropdowns(null);
      }
    });

    document.addEventListener("keydown", function (event) {
      var activeMenu = document.activeElement && document.activeElement.closest(".dropdown__menu:not([hidden])");
      if (!activeMenu) return;

      var items = getFocusableElements(activeMenu);
      if (!items.length) return;

      var index = items.indexOf(document.activeElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(index + 1) % items.length].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(index - 1 + items.length) % items.length].focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        items[0].focus();
      } else if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1].focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. MODAL & CONFIRM DIALOG (Focus Trap, Escape, Trả Focus)
     ------------------------------------------------------------------------ */
  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === "string") {
      return document.getElementById(target) || document.querySelector(target);
    }
    return target;
  }

  function openModal(modalOrId, triggerEl) {
    var modal = resolveElement(modalOrId);
    if (!modal) return;

    closeDropdowns(null);
    if (state.openModal && state.openModal !== modal) {
      closeModal(state.openModal, false);
    }

    state.lastFocusBeforeModal = triggerEl || document.activeElement;
    state.openModal = modal;

    var dialog = modal.querySelector(".modal__dialog") || modal;
    if (!dialog.hasAttribute("role")) {
      dialog.setAttribute("role", "dialog");
    }
    if (!dialog.hasAttribute("aria-modal")) {
      dialog.setAttribute("aria-modal", "true");
    }
    if (!dialog.hasAttribute("tabindex")) {
      dialog.setAttribute("tabindex", "-1");
    }

    modal.hidden = false;
    updateBodyScrollLock();

    var autoFocusEl = modal.querySelector("[data-modal-autofocus]");
    if (autoFocusEl && isVisible(autoFocusEl)) {
      autoFocusEl.focus();
    } else {
      var focusable = getFocusableElements(dialog);
      if (focusable.length) {
        focusable[0].focus();
      } else {
        dialog.focus();
      }
    }

    modal.dispatchEvent(new CustomEvent("melodedu:modalopen", { bubbles: true }));
  }

  function closeModal(modalOrId, restoreFocus) {
    var modal = modalOrId ? resolveElement(modalOrId) : state.openModal;
    if (!modal || modal.hidden) return;

    modal.hidden = true;

    if (state.openModal === modal) {
      state.openModal = null;
    }

    updateBodyScrollLock();

    if (modal === state.confirmModalEl && state.confirmResolver) {
      var resolver = state.confirmResolver;
      state.confirmResolver = null;
      resolver(false);
    }

    if (restoreFocus !== false && state.lastFocusBeforeModal && typeof state.lastFocusBeforeModal.focus === "function") {
      state.lastFocusBeforeModal.focus();
    }
    if (restoreFocus !== false) {
      state.lastFocusBeforeModal = null;
    }

    modal.dispatchEvent(new CustomEvent("melodedu:modalclose", { bubbles: true }));
  }

  function ensureConfirmModal() {
    if (state.confirmModalEl) return state.confirmModalEl;

    var modal = document.createElement("div");
    modal.id = "melodedu-confirm-modal";
    modal.className = "modal";
    modal.hidden = true;

    var backdrop = document.createElement("div");
    backdrop.className = "modal__backdrop";
    backdrop.setAttribute("data-modal-close", "");

    var dialog = document.createElement("div");
    dialog.className = "modal__dialog modal__dialog--sm";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "melodedu-confirm-title");
    dialog.setAttribute("aria-describedby", "melodedu-confirm-desc");

    var header = document.createElement("div");
    header.className = "modal__header";

    var title = document.createElement("h2");
    title.id = "melodedu-confirm-title";
    title.className = "modal__title";

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "modal__close";
    closeBtn.setAttribute("aria-label", "Đóng hộp thoại");
    closeBtn.setAttribute("data-modal-close", "");
    closeBtn.textContent = "×";

    header.appendChild(title);
    header.appendChild(closeBtn);

    var body = document.createElement("div");
    body.className = "modal__body";

    var desc = document.createElement("p");
    desc.id = "melodedu-confirm-desc";
    desc.className = "text-secondary mb-0";
    body.appendChild(desc);

    var footer = document.createElement("div");
    footer.className = "modal__footer";

    var cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn btn--outline";
    cancelBtn.setAttribute("data-confirm-cancel", "");

    var okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = "btn btn--primary";
    okBtn.setAttribute("data-confirm-ok", "");

    footer.appendChild(cancelBtn);
    footer.appendChild(okBtn);

    dialog.appendChild(header);
    dialog.appendChild(body);
    dialog.appendChild(footer);
    modal.appendChild(backdrop);
    modal.appendChild(dialog);
    document.body.appendChild(modal);

    cancelBtn.addEventListener("click", function () {
      var resolve = state.confirmResolver;
      state.confirmResolver = null;
      closeModal(modal, true);
      if (resolve) resolve(false);
    });

    okBtn.addEventListener("click", function () {
      var resolve = state.confirmResolver;
      state.confirmResolver = null;
      closeModal(modal, true);
      if (resolve) resolve(true);
    });

    state.confirmModalEl = modal;
    return modal;
  }

  /**
   * Hộp thoại xác nhận dùng chung (vd: xóa, lưu trữ, đổi vai trò).
   * Trả về Promise<boolean> để dễ dùng với async/await hoặc .then().
   */
  function confirmDialog(options) {
    var opts = options || {};
    var modal = ensureConfirmModal();

    var titleEl = modal.querySelector("#melodedu-confirm-title");
    var descEl = modal.querySelector("#melodedu-confirm-desc");
    var cancelBtn = modal.querySelector("[data-confirm-cancel]");
    var okBtn = modal.querySelector("[data-confirm-ok]");

    titleEl.textContent = opts.title || "Xác nhận thao tác";
    descEl.textContent = opts.message || "Bạn có chắc chắn muốn thực hiện thao tác này?";
    cancelBtn.textContent = opts.cancelText || "Hủy";
    okBtn.textContent = opts.confirmText || "Xác nhận";
    okBtn.className = opts.danger ? "btn btn--danger" : "btn btn--primary";

    return new Promise(function (resolve) {
      state.confirmResolver = function (confirmed) {
        if (confirmed && typeof opts.onConfirm === "function") {
          opts.onConfirm();
        } else if (!confirmed && typeof opts.onCancel === "function") {
          opts.onCancel();
        }
        resolve(confirmed);
      };
      openModal(modal, opts.trigger || document.activeElement);
    });
  }

  function initModals() {
    document.addEventListener("click", function (event) {
      var opener = event.target.closest("[data-modal-open]");
      if (opener) {
        var modalId = opener.getAttribute("data-modal-open");
        if (modalId) {
          event.preventDefault();
          openModal(modalId, opener);
        }
        return;
      }

      var closer = event.target.closest("[data-modal-close]");
      if (closer) {
        var parentModal = closer.closest(".modal");
        if (parentModal) {
          closeModal(parentModal, true);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. TABS (.tabs, role="tablist" + mũi tên trái/phải/Home/End)
     ------------------------------------------------------------------------ */
  function selectTab(tabEl, shouldFocus) {
    if (!tabEl) return;
    var tablist = tabEl.closest('[role="tablist"], .tabs__list');
    if (!tablist) return;

    var container = tablist.closest(".tabs") || document;
    var tabs = tablist.querySelectorAll('[role="tab"], .tabs__tab');
    var targetId = tabEl.getAttribute("aria-controls") || tabEl.getAttribute("data-tab-target");
    var activePanel = null;

    for (var i = 0; i < tabs.length; i++) {
      var current = tabs[i];
      var isSelected = current === tabEl;

      current.classList.toggle("is-active", isSelected);
      current.setAttribute("aria-selected", isSelected ? "true" : "false");
      current.setAttribute("tabindex", isSelected ? "0" : "-1");

      var panelId = current.getAttribute("aria-controls") || current.getAttribute("data-tab-target");
      if (panelId) {
        var panel = container.querySelector("#" + panelId) || document.getElementById(panelId);
        if (panel) {
          panel.hidden = !isSelected;
          if (isSelected) activePanel = panel;
        }
      }
    }

    if (shouldFocus) {
      tabEl.focus();
    }

    tabEl.dispatchEvent(
      new CustomEvent("melodedu:tabchange", {
        bubbles: true,
        detail: { tab: tabEl, panel: activePanel, targetId: targetId }
      })
    );
  }

  function initTabs() {
    var tablists = document.querySelectorAll('.tabs__list, [role="tablist"]');
    for (var i = 0; i < tablists.length; i++) {
      var list = tablists[i];
      var tabs = list.querySelectorAll('.tabs__tab, [role="tab"]');
      if (!tabs.length) continue;

      var activeIndex = 0;
      for (var j = 0; j < tabs.length; j++) {
        if (tabs[j].getAttribute("aria-selected") === "true" || tabs[j].classList.contains("is-active")) {
          activeIndex = j;
          break;
        }
      }

      for (var k = 0; k < tabs.length; k++) {
        tabs[k].setAttribute("tabindex", k === activeIndex ? "0" : "-1");
      }
    }

    document.addEventListener("click", function (event) {
      var tab = event.target.closest('.tabs__tab, [role="tab"]');
      if (!tab) return;
      selectTab(tab, false);
    });

    document.addEventListener("keydown", function (event) {
      var tab = event.target.closest('.tabs__tab, [role="tab"]');
      if (!tab) return;

      var list = tab.closest('.tabs__list, [role="tablist"]');
      if (!list) return;

      var tabs = Array.prototype.slice.call(list.querySelectorAll('.tabs__tab, [role="tab"]'));
      var index = tabs.indexOf(tab);
      if (index === -1) return;

      var nextIndex = null;
      if (event.key === "ArrowRight") {
        nextIndex = (index + 1) % tabs.length;
      } else if (event.key === "ArrowLeft") {
        nextIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        selectTab(tabs[nextIndex], true);
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. TOAST NOTIFICATION (aria-live="polite", XSS-safe bằng textContent)
     ------------------------------------------------------------------------ */
  function ensureToastContainer() {
    var container = document.querySelector(".toast-container");
    if (container) return container;

    container = document.createElement("div");
    container.className = "toast-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "false");
    document.body.appendChild(container);
    return container;
  }

  function showToast(options) {
    var opts = typeof options === "string" ? { message: options } : (options || {});
    var type = opts.type || "info";
    var duration = typeof opts.duration === "number" ? opts.duration : 4000;
    var container = ensureToastContainer();

    var toast = document.createElement("div");
    toast.className = "toast toast--" + type;
    toast.setAttribute("role", type === "danger" ? "alert" : "status");

    var content = document.createElement("div");
    content.className = "toast__content";

    if (opts.title) {
      var titleEl = document.createElement("strong");
      titleEl.className = "toast__title";
      titleEl.textContent = opts.title;
      content.appendChild(titleEl);
    }

    if (opts.message) {
      var msgEl = document.createElement("span");
      msgEl.className = "toast__message";
      msgEl.textContent = opts.message;
      content.appendChild(msgEl);
    }

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast__close";
    closeBtn.setAttribute("aria-label", "Đóng thông báo");
    closeBtn.textContent = "×";

    toast.appendChild(content);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    var timerId = null;

    function dismiss() {
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }

    function startTimer() {
      if (duration > 0) {
        timerId = window.setTimeout(dismiss, duration);
      }
    }

    function pauseTimer() {
      if (timerId) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    }

    closeBtn.addEventListener("click", dismiss);
    toast.addEventListener("mouseenter", pauseTimer);
    toast.addEventListener("mouseleave", startTimer);
    toast.addEventListener("focusin", pauseTimer);
    toast.addEventListener("focusout", startTimer);

    startTimer();
    return { element: toast, dismiss: dismiss };
  }

  function initToastTriggers() {
    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-toast-message]");
      if (!trigger) return;

      showToast({
        title: trigger.getAttribute("data-toast-title") || "",
        message: trigger.getAttribute("data-toast-message") || "",
        type: trigger.getAttribute("data-toast-type") || "info"
      });
    });
  }

  /* ------------------------------------------------------------------------
     9. TRẠNG THÁI TƯƠNG TÁC CHUNG (Button Loading & Reduced Motion Toggle)
     ------------------------------------------------------------------------ */
  function setButtonLoading(buttonOrSelector, isLoading) {
    var btn = resolveElement(buttonOrSelector);
    if (!btn) return;

    btn.classList.toggle("is-loading", Boolean(isLoading));
    if (isLoading) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
    }
  }

  function setReducedMotion(enabled) {
    var value = enabled ? "true" : "false";
    document.documentElement.setAttribute("data-reduced-motion", value);
    safeStorageSet(REDUCED_MOTION_KEY, value);

    var toggles = document.querySelectorAll("[data-reduced-motion-toggle]");
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].checked = Boolean(enabled);
    }
  }

  function initReducedMotion() {
    var saved = safeStorageGet(REDUCED_MOTION_KEY);
    if (saved === "true" || saved === "false") {
      document.documentElement.setAttribute("data-reduced-motion", saved);
    }

    var toggles = document.querySelectorAll("[data-reduced-motion-toggle]");
    for (var i = 0; i < toggles.length; i++) {
      var toggle = toggles[i];
      if (saved === "true") {
        toggle.checked = true;
      } else if (saved === "false") {
        toggle.checked = false;
      }

      toggle.addEventListener("change", function (event) {
        setReducedMotion(event.target.checked);
      });
    }
  }

  /* ------------------------------------------------------------------------
     10. LẮNG NGHE PHÍM TOÀN CỤC (Escape, Focus Trap) & RESIZE
     ------------------------------------------------------------------------ */
  function initGlobalEvents() {
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        if (state.openModal) {
          event.preventDefault();
          closeModal(state.openModal, true);
          return;
        }

        var openMenu = document.querySelector(".dropdown__menu:not([hidden])");
        if (openMenu) {
          var wrapper = openMenu.closest(".dropdown");
          var trigger = wrapper && wrapper.querySelector("[data-dropdown-toggle], .dropdown__trigger");
          event.preventDefault();
          closeDropdowns(null);
          if (trigger) trigger.focus();
          return;
        }

        if (state.sidebarOpen) {
          event.preventDefault();
          closeSidebar(true);
          return;
        }

        var mobileParts = getMobileMenuParts();
        if (mobileParts && !mobileParts.menu.hidden) {
          event.preventDefault();
          closeMobileMenu(true);
        }
        return;
      }

      if (event.key === "Tab") {
        if (state.openModal) {
          trapFocus(event, state.openModal.querySelector(".modal__dialog") || state.openModal);
        } else if (state.sidebarOpen) {
          var sidebarParts = getSidebarParts();
          if (sidebarParts) {
            trapFocus(event, sidebarParts.sidebar);
          }
        }
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth >= BREAKPOINT_TABLET && state.sidebarOpen) {
        closeSidebar(false);
      }
      if (window.innerWidth >= BREAKPOINT_MOBILE) {
        closeMobileMenu(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     11. KHỞI TẠO & XUẤT API TOÀN CỤC (window.MelodEduUI)
     ------------------------------------------------------------------------ */
  function init() {
    initReducedMotion();
    initMobileMenu();
    initSidebar();
    initDropdowns();
    initModals();
    initTabs();
    initToastTriggers();
    initGlobalEvents();
    setActiveNav();
  }

  window.MelodEduUI = {
    _initialized: true,
    init: init,
    getBasePath: getBasePath,
    resolvePath: resolvePath,
    getCurrentPageName: getCurrentPageName,
    setActiveNav: setActiveNav,
    openSidebar: openSidebar,
    closeSidebar: closeSidebar,
    openModal: openModal,
    closeModal: closeModal,
    confirm: confirmDialog,
    closeDropdowns: closeDropdowns,
    selectTab: selectTab,
    toast: showToast,
    setButtonLoading: setButtonLoading,
    setReducedMotion: setReducedMotion
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
