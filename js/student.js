// Application state for the Student Dashboard
const StudentState = {
  session: null,
  selectedDate: "2026-12-15",
  rescheduleRef: null,
  pendingCancelRef: null
};

// Initialize SmartQueueDB, enforce student route protection, and render dashboard
document.addEventListener("DOMContentLoaded", async () => {
  await SmartQueueDB.init();

  const session = SmartQueueDB.getSession();
  if (!session || session.role !== "student") {
    window.location.href = "index.html";
    return;
  }

  StudentState.session = session;
  renderStudentHeader(session);
  bindStaticEvents();
  refreshDashboard();
});

// Display student name and index number in the top bar
function renderStudentHeader(session) {
  document.getElementById("navStudentName").textContent = session.fullName;
  document.getElementById("navStudentIndex").textContent = session.indexNumber;
}

// Wire up top bar controls, booking modal, and cancel confirmation modal
function bindStaticEvents() {
  document.getElementById("logoutBtn").addEventListener("click", () => {
    SmartQueueDB.logout();
  });

  document.getElementById("themeToggleBtn").addEventListener("click", toggleTheme);

  document.getElementById("openBookModalBtn").addEventListener("click", () => {
    openBookingModal(null);
  });

  document.getElementById("closeBookingModalBtn").addEventListener("click", closeBookingModal);
  document.getElementById("bookingModal").addEventListener("click", (e) => {
    if (e.target.id === "bookingModal") closeBookingModal();
  });

  document.getElementById("modalDateInput").addEventListener("change", (e) => {
    if (!e.target.value) return;
    StudentState.selectedDate = e.target.value;
    renderModalSlots();
  });

  document.getElementById("closeCancelModalBtn").addEventListener("click", closeCancelModal);
  document.getElementById("confirmCancelBtn").addEventListener("click", handleConfirmCancel);
  document.getElementById("cancelModal").addEventListener("click", (e) => {
    if (e.target.id === "cancelModal") closeCancelModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeBookingModal();
      closeCancelModal();
    }
  });
}

// Toggle [data-theme="dark"] on <html> using css/theme.css tokens
function toggleTheme() {
  const html = document.documentElement;
  const isDark = html.getAttribute("data-theme") === "dark";
  const icon = document.getElementById("themeIcon");

  if (isDark) {
    html.removeAttribute("data-theme");
    icon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
  } else {
    html.setAttribute("data-theme", "dark");
    icon.innerHTML = `
      <circle cx="12" cy="12" r="5"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    `;
  }
}

// Re-render live serving badge, active pass ticket(s), and history table
function refreshDashboard() {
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
  const serving = SmartQueueDB.getNowServing(dateStr);
  document.getElementById("navNowServing").textContent = serving ? serving.queueNumber : "None";
}

// Render active (Confirmed) queue pass ticket card(s)
function renderActivePasses(activeBookings) {
  const container = document.getElementById("activePassesSection");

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
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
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
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="9" y="9" width="13" height="13" rx="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </button>

            <button type="button" class="btn-primary js-print-pass" style="height: 36px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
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
      try {
        await navigator.clipboard.writeText(ref);
      } catch {
        // Clipboard permission fallback: still show confirmation
      }
      showBanner(`Copied reference ${ref} to clipboard.`, "success");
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
    const badgeClass = `status-${b.status.toLowerCase()}`;
    return `
      <tr>
        <td class="history-queue mono">${escapeHtml(b.queueNumber)}</td>
        <td class="mono">${escapeHtml(formatDisplayDate(b.date))}</td>
        <td class="mono">${escapeHtml(b.time)}</td>
        <td><span class="status-badge ${badgeClass}">${escapeHtml(b.status)}</span></td>
      </tr>
    `;
  }).join("");
}

// Open Book / Reschedule modal and load available slots
function openBookingModal(rescheduleRef = null) {
  StudentState.rescheduleRef = rescheduleRef;

  const eyebrow = document.getElementById("bookingModalEyebrow");
  const title = document.getElementById("bookingModalTitle");
  const hint = document.getElementById("rescheduleHint");
  const hintText = document.getElementById("rescheduleHintText");

  if (rescheduleRef) {
    const target = SmartQueueDB
      .getStudentBookings(StudentState.session.indexNumber)
      .find((b) => b.ref === rescheduleRef);

    if (target) {
      StudentState.selectedDate = target.date;
      eyebrow.textContent = "Reschedule Appointment";
      title.textContent = `Move Queue ${target.queueNumber}`;
      hintText.textContent = `Current slot: ${formatDisplayDate(target.date)} at ${target.time}. Choose a new slot below.`;
      hint.classList.add("show");
    }
  } else {
    eyebrow.textContent = "New Appointment";
    title.textContent = "Book Bursar Time Slot";
    hint.classList.remove("show");
  }

  document.getElementById("modalDateInput").value = StudentState.selectedDate;
  renderModalSlots();
  document.getElementById("bookingModal").classList.add("open");
}

function closeBookingModal() {
  StudentState.rescheduleRef = null;
  document.getElementById("bookingModal").classList.remove("open");
}

// Render slots for the selected date with remaining capacity bars
function renderModalSlots() {
  const container = document.getElementById("modalSlotsList");
  const slots = SmartQueueDB.getSlots(StudentState.selectedDate);
  const myConfirmed = SmartQueueDB
    .getStudentBookings(StudentState.session.indexNumber)
    .filter((b) => b.status === "Confirmed");

  if (!slots.length) {
    container.innerHTML = `<div class="empty-state">No bursar windows available for ${escapeHtml(formatDisplayDate(StudentState.selectedDate))}.</div>`;
    return;
  }

  container.innerHTML = slots.map((slot) => {
    const pct = slot.maxCapacity > 0
      ? Math.round((slot.remaining / slot.maxCapacity) * 100)
      : 0;

    const alreadyMine = myConfirmed.some(
      (b) => b.date === StudentState.selectedDate && b.time === slot.time
    );

    let btnLabel = StudentState.rescheduleRef ? "Move Here" : "Book";
    let disabled = false;

    if (!slot.isOpen) {
      btnLabel = "Closed";
      disabled = true;
    } else if (slot.remaining === 0) {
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
          <div class="capacity-caption mono">${slot.remaining} of ${slot.maxCapacity} spots left</div>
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
  const indexNumber = StudentState.session.indexNumber;
  const date = StudentState.selectedDate;

  const result = SmartQueueDB.createBooking(indexNumber, date, time);
  if (!result.ok) {
    showBanner(result.error, "danger");
    return;
  }

  if (StudentState.rescheduleRef) {
    const oldRef = StudentState.rescheduleRef;
    SmartQueueDB.updateBookingStatus(oldRef, "Cancelled");
    showBanner(`Rescheduled to ${formatDisplayDate(date)} at ${time}. New Queue #: ${result.booking.queueNumber}.`, "success");
  } else {
    showBanner(`Booked ${formatDisplayDate(date)} at ${time}. Assigned Queue #: ${result.booking.queueNumber}.`, "success");
  }

  closeBookingModal();
  refreshDashboard();
}

// Open Cancel Confirmation Modal
function openCancelModal(ref) {
  const booking = SmartQueueDB
    .getStudentBookings(StudentState.session.indexNumber)
    .find((b) => b.ref === ref);

  if (!booking) return;

  StudentState.pendingCancelRef = ref;
  document.getElementById("cancelModalDesc").textContent =
    `Cancel queue pass ${booking.queueNumber} scheduled for ${formatDisplayDate(booking.date)} at ${booking.time}?`;
  document.getElementById("cancelModal").classList.add("open");
}

function closeCancelModal() {
  StudentState.pendingCancelRef = null;
  document.getElementById("cancelModal").classList.remove("open");
}

function handleConfirmCancel() {
  if (!StudentState.pendingCancelRef) return;

  const ref = StudentState.pendingCancelRef;
  SmartQueueDB.updateBookingStatus(ref, "Cancelled");
  closeCancelModal();
  refreshDashboard();
  showBanner(`Appointment ${ref} has been cancelled.`, "warning");
}

// Print pass cleanly in light mode, then restore dark mode if it was active
function printTicketPass() {
  const html = document.documentElement;
  const wasDark = html.getAttribute("data-theme") === "dark";

  if (wasDark) html.removeAttribute("data-theme");
  window.print();
  if (wasDark) html.setAttribute("data-theme", "dark");
}

// Format "2026-12-15" -> "Dec 15, 2026"
function formatDisplayDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

// Format "2026-12-15" -> "Dec 15"
function formatShortMonthDay(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;

  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric"
  });
}

// Show auto-dismissing banner message
let bannerTimer = null;
function showBanner(message, type = "success") {
  const banner = document.getElementById("statusBanner");
  const text = document.getElementById("statusBannerText");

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