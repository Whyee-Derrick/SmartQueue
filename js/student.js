// Student Dashboard — My Appointments & Queue Pass (SmartQueue)
(function () {
  "use strict";

  // Application state for the Student Dashboard
  const StudentState = {
    session: null,
    selectedDate: "",
    rescheduleRef: null,
    pendingCancelRef: null
  };

  let bannerTimer = null;

  // Initialize SmartQueueDB, enforce student route protection, and render dashboard
  async function init() {
    if (typeof SmartQueueDB === "undefined") {
      showBanner("Unable to load app storage. Please refresh the page.", "danger");
      return;
    }

    await SmartQueueDB.init();

    const session = SmartQueueDB.getSession();
    if (!session || session.role !== "student") {
      window.location.href = "index.html";
      return;
    }

    StudentState.session = session;
    StudentState.selectedDate = SmartQueueDB.getTodayDate();
    renderStudentHeader(session);
    bindStaticEvents();
    refreshDashboard();
  }

  // Display student name and index number in the top bar
  function renderStudentHeader(session) {
    const nameEl = document.getElementById("navStudentName");
    const indexEl = document.getElementById("navStudentIndex");

    if (nameEl) nameEl.textContent = session.fullName;
    if (indexEl) indexEl.textContent = session.indexNumber;
  }

  // Wire up top bar controls, booking modal, and cancel confirmation modal
  function bindStaticEvents() {
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        SmartQueueDB.logout();
      });
    }

    const openBookModalBtn = document.getElementById("openBookModalBtn");
    if (openBookModalBtn) {
      openBookModalBtn.addEventListener("click", () => {
        openBookingModal(null);
      });
    }

    const closeBookingModalBtn = document.getElementById("closeBookingModalBtn");
    if (closeBookingModalBtn) {
      closeBookingModalBtn.addEventListener("click", closeBookingModal);
    }

    const bookingModal = document.getElementById("bookingModal");
    if (bookingModal) {
      bookingModal.addEventListener("click", (e) => {
        if (e.target.id === "bookingModal") closeBookingModal();
      });
    }

    const modalDateInput = document.getElementById("modalDateInput");
    if (modalDateInput) {
      modalDateInput.addEventListener("change", (e) => {
        if (!e.target.value) return;
        StudentState.selectedDate = e.target.value;
        renderModalSlots();
      });
    }

    const closeCancelModalBtn = document.getElementById("closeCancelModalBtn");
    if (closeCancelModalBtn) {
      closeCancelModalBtn.addEventListener("click", closeCancelModal);
    }

    const confirmCancelBtn = document.getElementById("confirmCancelBtn");
    if (confirmCancelBtn) {
      confirmCancelBtn.addEventListener("click", handleConfirmCancel);
    }

    const cancelModal = document.getElementById("cancelModal");
    if (cancelModal) {
      cancelModal.addEventListener("click", (e) => {
        if (e.target.id === "cancelModal") closeCancelModal();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (bookingModal && bookingModal.classList.contains("open")) closeBookingModal();
      if (cancelModal && cancelModal.classList.contains("open")) closeCancelModal();
    });
  }

  // Re-render live serving badge, active pass ticket(s), and history table
  function refreshDashboard() {
    if (!StudentState.session) return;

    const allMine = SmartQueueDB.getStudentBookings(StudentState.session.indexNumber);
    const active = allMine.filter((b) => b.status === "Confirmed");
    const history = allMine.filter((b) => b.status !== "Confirmed");

    // Use active appointment date for Now Serving if available, else selectedDate
    const queueDate = active.length ? active[0].date : StudentState.selectedDate;
    renderNowServingBadge(queueDate);
    renderActivePasses(active);
    renderHistoryTable(history);
  }

  // Update the live "Now Serving" pill in the top navbar
  function renderNowServingBadge(dateStr) {
    const badgeEl = document.getElementById("navNowServing");
    if (!badgeEl) return;

    const serving = SmartQueueDB.getNowServing(dateStr);
    badgeEl.textContent = serving ? serving.queueNumber : "None";
  }

  // Render active (Confirmed) queue pass ticket card(s)
  function renderActivePasses(activeBookings) {
    const container = document.getElementById("activePassesSection");
    if (!container) return;

    if (!activeBookings.length) {
      container.innerHTML = `
        <div class="empty-state">
          You currently have no active bursar appointment. Click <strong>+ Book Appointment</strong> above to reserve a slot.
        </div>
      `;
      return;
    }

    container.innerHTML = activeBookings.map((booking) => {
      const shortDate = formatShortMonthDay(booking.date);
      const fullDate = formatDisplayDate(booking.date);

      return `
        <article class="ticket-card" data-ref="${escapeHtml(booking.ref)}">
          <div class="ticket-top-strip">
            <span class="status-badge status-confirmed">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              ${escapeHtml(booking.status)}
            </span>
            <span class="ticket-reminder mono">${escapeHtml(shortDate)} &bull; ${escapeHtml(booking.time)} &mdash; Arrive 5 min early</span>
          </div>

          <div class="ticket-hero">
            <div>
              <div class="eyebrow">Assigned Queue No.</div>
              <div class="ticket-number mono">${escapeHtml(booking.queueNumber)}</div>
            </div>

            <div class="ticket-hero-actions no-print">
              <button type="button" class="ref-copy-btn js-copy-ref" data-ref="${escapeHtml(booking.ref)}" title="Copy booking reference">
                <span>${escapeHtml(booking.ref)}</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>

              <button type="button" class="btn-primary js-print-pass" style="height: 36px;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <polyline points="6 9 6 2 18 2 18 9"></polyline>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                  <rect x="6" y="14" width="12" height="8"></rect>
                </svg>
                Print Pass
              </button>
            </div>
          </div>

          <div class="ticket-divider" aria-hidden="true"></div>

          <div class="ticket-details-grid">
            <div>
              <div class="detail-label">Student Name</div>
              <div class="detail-value">${escapeHtml(booking.studentName)}</div>
            </div>

            <div>
              <div class="detail-label">Index Number</div>
              <div class="detail-value mono">${escapeHtml(booking.indexNumber)}</div>
            </div>

            <div>
              <div class="detail-label">Date &amp; Time</div>
              <div class="detail-value mono">${escapeHtml(fullDate)} &bull; ${escapeHtml(booking.time)}</div>
            </div>

            <div>
              <div class="detail-label">Bursar Desk</div>
              <div class="detail-value">Student Dues Window 2</div>
            </div>
          </div>

          <div class="ticket-footer">
            <div class="ticket-bring">
              <strong>Bring:</strong> Valid Student ID Card &bull; Dues Assessment Slip
            </div>

            <div class="ticket-footer-actions no-print">
              <button type="button" class="btn-outline btn-reschedule js-reschedule" data-ref="${escapeHtml(booking.ref)}">Reschedule</button>
              <button type="button" class="btn-danger-soft js-cancel" data-ref="${escapeHtml(booking.ref)}">Cancel</button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    bindTicketCardActions(container);
  }

  // Attach Copy, Print, Reschedule, and Cancel handlers to active pass cards
  function bindTicketCardActions(container) {
    container.querySelectorAll(".js-copy-ref").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const ref = btn.dataset.ref;
        if (!ref) return;
        try {
          await navigator.clipboard.writeText(ref);
          showBanner(`Copied reference ${ref} to clipboard.`, "success");
        } catch {
          showBanner(`Could not copy automatically. Reference: ${ref}`, "warning");
        }
      });
    });

    container.querySelectorAll(".js-print-pass").forEach((btn) => {
      btn.addEventListener("click", printTicketPass);
    });

    container.querySelectorAll(".js-reschedule").forEach((btn) => {
      btn.addEventListener("click", () => openBookingModal(btn.dataset.ref));
    });

    container.querySelectorAll(".js-cancel").forEach((btn) => {
      btn.addEventListener("click", () => openCancelModal(btn.dataset.ref));
    });
  }

  // Render Completed and Cancelled appointments in the history table
  function renderHistoryTable(historyBookings) {
    const tbody = document.getElementById("historyTableBody");
    if (!tbody) return;

    const ordered = [...historyBookings].reverse();

    if (!ordered.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; padding: 28px 16px;">
            No past completed or cancelled appointments yet.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = ordered.map((b) => {
      const statusText = b.status || "Unknown";
      const badgeClass = `status-${statusText.toLowerCase().replace(/[^a-z0-9-]/g, "")}`;
      return `
        <tr>
          <td class="history-queue mono">${escapeHtml(b.queueNumber)}</td>
          <td class="mono">${escapeHtml(formatDisplayDate(b.date))}</td>
          <td class="mono">${escapeHtml(b.time)}</td>
          <td><span class="status-badge ${badgeClass}">${escapeHtml(statusText)}</span></td>
        </tr>
      `;
    }).join("");
  }

  // Open Book / Reschedule modal and load available slots
  function openBookingModal(rescheduleRef = null) {
    if (!StudentState.session) return;
    StudentState.rescheduleRef = rescheduleRef;

    const eyebrow = document.getElementById("bookingModalEyebrow");
    const title = document.getElementById("bookingModalTitle");
    const hint = document.getElementById("rescheduleHint");
    const hintText = document.getElementById("rescheduleHintText");
    const dateInput = document.getElementById("modalDateInput");
    const modal = document.getElementById("bookingModal");

    if (rescheduleRef) {
      const target = SmartQueueDB
        .getStudentBookings(StudentState.session.indexNumber)
        .find((b) => b.ref === rescheduleRef);

      if (!target) {
        StudentState.rescheduleRef = null;
        showBanner("Could not find that appointment to reschedule.", "danger");
        return;
      }

      StudentState.selectedDate = target.date;
      if (eyebrow) eyebrow.textContent = "Reschedule Appointment";
      if (title) title.textContent = `Move Queue ${target.queueNumber}`;
      if (hintText) {
        hintText.textContent = `Current slot: ${formatDisplayDate(target.date)} at ${target.time}. Choose a new slot below.`;
      }
      if (hint) hint.classList.add("show");
    } else {
      StudentState.selectedDate = SmartQueueDB.getTodayDate();
      if (eyebrow) eyebrow.textContent = "New Appointment";
      if (title) title.textContent = "Book Bursar Time Slot";
      if (hint) hint.classList.remove("show");
    }

    if (dateInput) dateInput.value = StudentState.selectedDate;
    renderModalSlots();
    if (modal) modal.classList.add("open");
  }

  function closeBookingModal() {
    StudentState.rescheduleRef = null;
    const modal = document.getElementById("bookingModal");
    if (modal) modal.classList.remove("open");
  }

  // Render slots for the selected date with remaining capacity bars
  function renderModalSlots() {
    const container = document.getElementById("modalSlotsList");
    if (!container || !StudentState.session) return;

    const slots = SmartQueueDB.getSlots(StudentState.selectedDate);
    const myConfirmed = SmartQueueDB
      .getStudentBookings(StudentState.session.indexNumber)
      .filter((b) => b.status === "Confirmed");

    if (!slots.length) {
      container.innerHTML = `<div class="empty-state">No bursar windows available for ${escapeHtml(formatDisplayDate(StudentState.selectedDate))}.</div>`;
      return;
    }

    container.innerHTML = slots.map((slot) => {
      const maxCap = Math.max(0, Number(slot.maxCapacity) || 0);
      const remaining = Math.max(0, Number(slot.remaining) || 0);
      const pct = maxCap > 0
        ? Math.min(100, Math.max(0, Math.round((remaining / maxCap) * 100)))
        : 0;

      const alreadyMine = myConfirmed.some(
        (b) => b.date === StudentState.selectedDate && b.time === slot.time
      );

      let btnLabel = StudentState.rescheduleRef ? "Move Here" : "Book";
      let disabled = false;

      if (!slot.isOpen) {
        btnLabel = "Closed";
        disabled = true;
      } else if (remaining === 0) {
        btnLabel = "Full";
        disabled = true;
      } else if (alreadyMine) {
        btnLabel = "Booked";
        disabled = true;
      }

      return `
        <div class="slot-option">
          <span class="slot-option-time mono">${escapeHtml(slot.time)}</span>

          <div>
            <div class="capacity-bar-track">
              <div class="capacity-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <div class="capacity-caption mono">${remaining} of ${maxCap} spots left</div>
          </div>

          <button
            type="button"
            class="btn-primary js-select-slot"
            data-time="${escapeHtml(slot.time)}"
            style="height: 34px; font-size: 12px;"
            ${disabled ? "disabled" : ""}
          >${btnLabel}</button>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".js-select-slot").forEach((btn) => {
      btn.addEventListener("click", () => handleSlotSelection(btn.dataset.time));
    });
  }

  // Book a new slot or safely reschedule an existing confirmed booking
  function handleSlotSelection(time) {
    if (!StudentState.session) return;

    const indexNumber = StudentState.session.indexNumber;
    const date = StudentState.selectedDate;
    const oldRef = StudentState.rescheduleRef;

    const result = SmartQueueDB.createBooking(indexNumber, date, time);
    if (!result.ok) {
      closeBookingModal();
      refreshDashboard();
      showBanner(result.error, "danger");
      return;
    }

    if (oldRef) {
      const cancelled = SmartQueueDB.updateBookingStatus(oldRef, "Cancelled");
      if (cancelled) {
        showBanner(`Rescheduled to ${formatDisplayDate(date)} at ${time}. New Queue #: ${result.booking.queueNumber}.`, "success");
      } else {
        showBanner(`Booked new Queue #: ${result.booking.queueNumber}, but could not cancel ${oldRef}. Please refresh.`, "warning");
      }
    } else {
      showBanner(`Booked ${formatDisplayDate(date)} at ${time}. Assigned Queue #: ${result.booking.queueNumber}.`, "success");
    }

    closeBookingModal();
    refreshDashboard();
  }

  // Open Cancel Confirmation Modal
  function openCancelModal(ref) {
    if (!StudentState.session) return;

    const booking = SmartQueueDB
      .getStudentBookings(StudentState.session.indexNumber)
      .find((b) => b.ref === ref);

    if (!booking) return;

    StudentState.pendingCancelRef = ref;

    const descEl = document.getElementById("cancelModalDesc");
    if (descEl) {
      descEl.textContent = `Cancel queue pass ${booking.queueNumber} scheduled for ${formatDisplayDate(booking.date)} at ${booking.time}?`;
    }

    const cancelModal = document.getElementById("cancelModal");
    if (cancelModal) cancelModal.classList.add("open");
  }

  function closeCancelModal() {
    StudentState.pendingCancelRef = null;
    const cancelModal = document.getElementById("cancelModal");
    if (cancelModal) cancelModal.classList.remove("open");
  }

  function handleConfirmCancel() {
    if (!StudentState.pendingCancelRef) return;

    const ref = StudentState.pendingCancelRef;
    const updated = SmartQueueDB.updateBookingStatus(ref, "Cancelled");
    closeCancelModal();
    refreshDashboard();

    if (updated) {
      showBanner(`Appointment ${ref} has been cancelled.`, "warning");
    } else {
      showBanner(`Could not cancel appointment ${ref}. Please refresh and try again.`, "danger");
    }
  }

  // Print pass cleanly in light mode, then restore dark mode if it was active
  function printTicketPass() {
    const html = document.documentElement;
    const prevTheme = html.getAttribute("data-theme");

    if (prevTheme === "dark") html.setAttribute("data-theme", "light");
    window.print();
    if (prevTheme === "dark") html.setAttribute("data-theme", "dark");
  }

  // Format "2026-12-18" -> "Dec 18, 2026"
  function formatDisplayDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;

    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  // Format "2026-12-18" -> "Dec 18"
  function formatShortMonthDay(dateStr) {
    if (!dateStr) return "";
    const d = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return dateStr;

    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric"
    });
  }

  // Show auto-dismissing banner message
  function showBanner(message, type = "success") {
    const banner = document.getElementById("statusBanner");
    const text = document.getElementById("statusBannerText");
    if (!banner || !text) return;

    banner.className = `status-banner show ${type}`;
    text.textContent = message;

    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      banner.classList.remove("show");
    }, 4000);
  }

  // Escape HTML entities in dynamic content
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
