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
    StudentState.resche
