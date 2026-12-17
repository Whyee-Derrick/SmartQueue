// js/admin-dashboard.js
(function () {
  "use strict";

  const DEFAULT_DATE = "2026-12-15";

  const state = {
    selectedDate: DEFAULT_DATE,
    statusFilter: "All",
    searchQuery: "",
    activeMenuRef: null,
    bannerTimer: null
  };

  function getDB() {
    if (typeof SmartQueueDB !== "undefined") return SmartQueueDB;
    return window.SmartQueueDB || null;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDateDisplay(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) {
      return String(isoDate || "");
    }
    const parts = isoDate.split("-");
    const year = Number(parts[0]);
    const monthIndex = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const utcDate = new Date(Date.UTC(year, monthIndex, day));

    return utcDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC"
    });
  }

  function showBanner(message, type) {
    const banner = document.getElementById("status-banner");
    if (!banner) return;

    if (state.bannerTimer) {
      window.clearTimeout(state.bannerTimer);
      state.bannerTimer = null;
    }

    banner.textContent = message;
    banner.className = "status-banner " + (type === "error" ? "error" : "success");
    banner.hidden = false;

    state.bannerTimer = window.setTimeout(function () {
      banner.hidden = true;
    }, 3500);
  }

  function closeRowActionMenu() {
    const menu = document.getElementById("row-action-menu");
    if (menu) {
      menu.hidden = true;
    }
    state.activeMenuRef = null;

    const triggers = document.querySelectorAll(".row-menu-btn[aria-expanded='true']");
    triggers.forEach(function (btn) {
      btn.setAttribute("aria-expanded", "false");
    });
  }

  function openRowActionMenu(triggerBtn, ref, currentStatus) {
    const menu = document.getElementById("row-action-menu");
    if (!menu || !triggerBtn) return;

    const wasSame = state.activeMenuRef === ref && !menu.hidden;
    closeRowActionMenu();
    if (wasSame) return;

    state.activeMenuRef = ref;
    triggerBtn.setAttribute("aria-expanded", "true");

    const items = menu.querySelectorAll(".row-menu-item[data-action]");
    items.forEach(function (item) {
      const actionStatus = item.getAttribute("data-action");
      item.disabled = actionStatus === currentStatus;
    });

    menu.hidden = false;

    const rect = triggerBtn.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || 172;
    const menuHeight = menu.offsetHeight || 116;

    const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
    const left = Math.min(maxLeft, Math.max(8, rect.right - menuWidth));

    let top = rect.bottom + 6;
    if (top + menuHeight > window.innerHeight - 8) {
      top = Math.max(8, rect.top - menuHeight - 6);
    }

    menu.style.left = left + "px";
    menu.style.top = top + "px";
  }

  function getStatusBadgeClass(status) {
    if (status === "Completed") return "status-completed";
    if (status === "Cancelled") return "status-cancelled";
    return "status-confirmed";
  }

  function renderKPIs(bookings, slots) {
    const activeBookings = bookings.filter(function (b) {
      return b.status !== "Cancelled";
    });
    const completedCount = bookings.filter(function (b) {
      return b.status === "Completed";
    }).length;
    const waitingCount = bookings.filter(function (b) {
      return b.status === "Confirmed";
    }).length;

    const totalCapacity = slots.reduce(function (sum, slot) {
      return sum + (Number(slot.maxCapacity) || 0);
    }, 0);

    const capacityPct = totalCapacity > 0
      ? Math.min(100, Math.round((activeBookings.length / totalCapacity) * 100))
      : 0;

    const bookedEl = document.getElementById("kpi-booked");
    const completedEl = document.getElementById("kpi-completed");
    const waitingEl = document.getElementById("kpi-waiting");
    const capacityEl = document.getElementById("kpi-capacity");
    const capacityBarEl = document.getElementById("kpi-capacity-bar");

    if (bookedEl) bookedEl.textContent = String(activeBookings.length);
    if (completedEl) completedEl.textContent = String(completedCount);
    if (waitingEl) waitingEl.textContent = String(waitingCount);
    if (capacityEl) capacityEl.textContent = capacityPct + "%";
    if (capacityBarEl) capacityBarEl.style.width = capacityPct + "%";
  }

  function renderNowServing(bookings) {
    const db = getDB();
    if (!db) return;

    const queueEl = document.getElementById("now-serving-queue");
    const studentEl = document.getElementById("now-serving-student");
    const ctaBtn = document.getElementById("complete-next-btn");

    const current = db.getNowServing(state.selectedDate);
    const waitingList = bookings.filter(function (b) {
      return b.status === "Confirmed";
    });
    const nextInQueue = waitingList.length > 1 ? waitingList[1] : null;

    if (!current) {
      if (queueEl) queueEl.textContent = "—";
      if (studentEl) {
        studentEl.innerHTML = '<span class="now-serving-empty">No students waiting in queue</span>';
      }
      if (ctaBtn) {
        ctaBtn.disabled = true;
        ctaBtn.textContent = "No Students Waiting";
      }
      return;
    }

    if (queueEl) {
      queueEl.textContent = current.queueNumber || "—";
    }

    if (studentEl) {
      studentEl.innerHTML =
        '<span>' + escapeHtml(current.studentName) + '</span>' +
        '<span class="now-serving-index mono">&bull; ' + escapeHtml(current.indexNumber) + '</span>' +
        '<span class="time-chip mono">' + escapeHtml(current.time) + '</span>';
    }

    if (ctaBtn) {
      ctaBtn.disabled = false;
      ctaBtn.textContent = nextInQueue
        ? "Complete & Call Next (" + nextInQueue.queueNumber + ")"
        : "Complete (" + current.queueNumber + ")";
    }
  }

  function renderQueueTable(bookings) {
    const tbody = document.getElementById("queue-table-body");
    if (!tbody) return;

    const query = state.searchQuery.trim().toLowerCase();

    const filtered = bookings.filter(function (booking) {
      const matchesStatus =
        state.statusFilter === "All" || booking.status === state.statusFilter;

      if (!matchesStatus) return false;
      if (!query) return true;

      const qNum = String(booking.queueNumber || "").toLowerCase();
      const idx = String(booking.indexNumber || "").toLowerCase();
      const name = String(booking.studentName || "").toLowerCase();
      const ref = String(booking.ref || "").toLowerCase();

      return (
        qNum.includes(query) ||
        idx.includes(query) ||
        name.includes(query) ||
        ref.includes(query)
      );
    });

    if (!filtered.length) {
      tbody.innerHTML =
        '<tr>' +
          '<td colspan="6" class="empty-roster-cell">' +
            (bookings.length
              ? "No queue records match the current search or filter."
              : "No student bookings found for this date.") +
          '</td>' +
        '</tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map(function (booking) {
        const isConfirmed = booking.status === "Confirmed";
        const badgeClass = getStatusBadgeClass(booking.status);

        return (
          '<tr>' +
            '<td class="queue-code mono">' + escapeHtml(booking.queueNumber) + '</td>' +
            '<td class="mono">' + escapeHtml(booking.time) + '</td>' +
            '<td>' + escapeHtml(booking.studentName) + '</td>' +
            '<td class="index-code mono">' + escapeHtml(booking.indexNumber) + '</td>' +
            '<td><span class="status-badge ' + badgeClass + '">' + escapeHtml(booking.status) + '</span></td>' +
            '<td class="col-actions">' +
              '<div class="actions-cell">' +
                '<button type="button" class="action-complete-btn" data-complete-ref="' + escapeHtml(booking.ref) + '"' + (isConfirmed ? "" : " disabled") + '>Complete</button>' +
                '<button type="button" class="row-menu-btn" data-menu-ref="' + escapeHtml(booking.ref) + '" data-menu-status="' + escapeHtml(booking.status) + '" aria-label="More actions for ' + escapeHtml(booking.queueNumber) + '" aria-haspopup="menu" aria-expanded="false">' +
                  '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
                    '<circle cx="12" cy="5" r="2"></circle>' +
                    '<circle cx="12" cy="12" r="2"></circle>' +
                    '<circle cx="12" cy="19" r="2"></circle>' +
                  '</svg>' +
                '</button>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      })
      .join("");
  }

  function renderDashboard() {
    const db = getDB();
    if (!db) return;

    closeRowActionMenu();

    const dateDisplay = document.getElementById("selected-date-display");
    if (dateDisplay) {
      dateDisplay.textContent = formatDateDisplay(state.selectedDate);
    }

    const bookings = db.getBookings(state.selectedDate);
    const slots = db.getSlots(state.selectedDate);

    renderKPIs(bookings, slots);
    renderNowServing(bookings);
    renderQueueTable(bookings);
  }

  function handleStatusUpdate(ref, newStatus) {
    const db = getDB();
    if (!db || !ref || !newStatus) return;

    const updated = db.updateBookingStatus(ref, newStatus);
    if (!updated) {
      showBanner("Could not update booking status.", "error");
      return;
    }
    showBanner("Booking updated to " + newStatus + ".", "success");
    renderDashboard();
  }

  function bindEvents() {
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        const db = getDB();
        if (db) db.logout();
      });
    }

    const dateInput = document.getElementById("queue-date-input");
    if (dateInput) {
      dateInput.addEventListener("change", function (event) {
        const nextDate = event.target.value;
        if (!nextDate) return;
        state.selectedDate = nextDate;
        renderDashboard();
      });
    }

    const completeNextBtn = document.getElementById("complete-next-btn");
    if (completeNextBtn) {
      completeNextBtn.addEventListener("click", function () {
        const db = getDB();
        if (!db) return;

        const current = db.getNowServing(state.selectedDate);
        if (!current) return;

        const next = db.completeAndCallNext(state.selectedDate);
        if (next) {
          showBanner(
            current.queueNumber + " marked Completed. Now serving " + next.queueNumber + ".",
            "success"
          );
        } else {
          showBanner(
            current.queueNumber + " marked Completed. Queue is now clear.",
            "success"
          );
        }
        renderDashboard();
      });
    }

    const searchInput = document.getElementById("queue-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function (event) {
        state.searchQuery = event.target.value || "";
        renderDashboard();
      });
    }

    const filterButtons = document.querySelectorAll(".filter-btn[data-status]");
    filterButtons.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.classList.contains("active")));

      btn.addEventListener("click", function () {
        const nextStatus = btn.getAttribute("data-status") || "All";
        state.statusFilter = nextStatus;

        filterButtons.forEach(function (other) {
          const isActive = other === btn;
          other.classList.toggle("active", isActive);
          other.setAttribute("aria-pressed", String(isActive));
        });

        renderDashboard();
      });
    });

    const tableBody = document.getElementById("queue-table-body");
    if (tableBody) {
      tableBody.addEventListener("click", function (event) {
        const completeBtn = event.target.closest("[data-complete-ref]");
        if (completeBtn && !completeBtn.disabled) {
          const ref = completeBtn.getAttribute("data-complete-ref");
          handleStatusUpdate(ref, "Completed");
          return;
        }

        const menuBtn = event.target.closest("[data-menu-ref]");
        if (menuBtn) {
          event.stopPropagation();
          const ref = menuBtn.getAttribute("data-menu-ref");
          const currentStatus = menuBtn.getAttribute("data-menu-status");
          openRowActionMenu(menuBtn, ref, currentStatus);
        }
      });
    }

    const actionMenu = document.getElementById("row-action-menu");
    if (actionMenu) {
      actionMenu.addEventListener("click", function (event) {
        const item = event.target.closest(".row-menu-item[data-action]");
        if (!item || item.disabled || !state.activeMenuRef) return;

        const targetRef = state.activeMenuRef;
        const targetStatus = item.getAttribute("data-action");
        closeRowActionMenu();
        handleStatusUpdate(targetRef, targetStatus);
      });
    }

    document.addEventListener("click", function (event) {
      if (!event.target.closest("#row-action-menu") && !event.target.closest(".row-menu-btn")) {
        closeRowActionMenu();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeRowActionMenu();
      }
    });

    window.addEventListener("resize", closeRowActionMenu);
    window.addEventListener("scroll", closeRowActionMenu, true);

    window.addEventListener("storage", function (event) {
      if (event.key === "smartqueue_db_v1" || event.key === null) {
        renderDashboard();
      }
    });
  }

  async function initDashboard() {
    const db = getDB();
    if (!db) {
      showBanner("Unable to load app storage. Please refresh the page.", "error");
      return;
    }

    await db.init();

    const session = db.getSession();
    if (!session || session.role !== "admin") {
      window.location.replace("index.html");
      return;
    }

    const adminNameEl = document.getElementById("admin-name");
    if (adminNameEl) {
      adminNameEl.textContent = session.name || "Admin Officer";
    }

    const dateInput = document.getElementById("queue-date-input");
    if (dateInput && dateInput.value) {
      state.selectedDate = dateInput.value;
    } else if (dateInput) {
      dateInput.value = DEFAULT_DATE;
      state.selectedDate = DEFAULT_DATE;
    }

    bindEvents();
    renderDashboard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDashboard);
  } else {
    initDashboard();
  }
})();
