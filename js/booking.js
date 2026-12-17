// Standalone Appointment Booking page (SmartQueue)
(function () {
  "use strict";

  const DEFAULT_DEMO_DATE = "2026-12-15";

  let dateInput = null;
  let slotsContainer = null;
  let bookButton = null;
  let slotCount = null;
  let messageEl = null;

  let selectedTime = null;
  let currentSession = null;

  function init() {
    dateInput = document.getElementById("appointmentDate");
    slotsContainer = document.getElementById("slotsContainer");
    bookButton = document.getElementById("bookButton");
    slotCount = document.getElementById("slotCount");
    messageEl = document.getElementById("message");

    const logoutButton = document.getElementById("logoutButton");
    if (logoutButton) {
      logoutButton.addEventListener("click", () => {
        if (typeof SmartQueueDB !== "undefined") {
          SmartQueueDB.logout();
        }
      });
    }

    if (dateInput) {
      dateInput.addEventListener("change", () => {
        selectedTime = null;
        loadSlots(true);
        displayQueue();
      });
    }

    if (bookButton) {
      bookButton.addEventListener("click", confirmBooking);
    }

    startBookingPage();
  }

  function getLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showMessage(text, isError = false) {
    if (!messageEl) return;
    messageEl.textContent = text;
    messageEl.className = isError ? "message error" : "message";
    messageEl.style.display = "block";
  }

  function hideMessage() {
    if (!messageEl) return;
    messageEl.textContent = "";
    messageEl.style.display = "none";
  }

  async function startBookingPage() {
    if (typeof SmartQueueDB === "undefined") {
      showMessage("Unable to load app storage. Please refresh the page.", true);
      return;
    }

    await SmartQueueDB.init();

    currentSession = SmartQueueDB.getSession();
    if (!currentSession || currentSession.role !== "student") {
      window.location.href = "index.html";
      return;
    }

    const studentNameEl = document.getElementById("studentName");
    if (studentNameEl) {
      studentNameEl.textContent = currentSession.fullName;
    }

    if (dateInput) {
      const today = getLocalDate();
      const hasTodaySlots = SmartQueueDB.getSlots(today).length > 0;
      dateInput.value = hasTodaySlots ? today : DEFAULT_DEMO_DATE;
    }

    loadSlots(true);
    displayAppointment();
    displayQueue();
  }

  function loadSlots(clearMsg = false) {
    if (!dateInput || !slotsContainer || !bookButton || !slotCount) return;

    const date = dateInput.value;

    selectedTime = null;
    bookButton.disabled = true;
    if (clearMsg) hideMessage();

    if (!date) {
      slotsContainer.innerHTML =
        `<p class="empty-message">Please choose an appointment date.</p>`;
      slotCount.textContent = "0 slots";
      return;
    }

    const slots = SmartQueueDB.getSlots(date);

    slotsContainer.innerHTML = "";
    slotCount.textContent = `${slots.length} ${slots.length === 1 ? "slot" : "slots"}`;

    if (slots.length === 0) {
      slotsContainer.innerHTML =
        `<p class="empty-message">No time slots have been scheduled for this date.</p>`;
      return;
    }

    slots.forEach((slot) => {
      const button = document.createElement("button");
      button.className = "slot";
      button.type = "button";

      const available = slot.isOpen && slot.remaining > 0;
      button.disabled = !available;

      let availabilityText;
      if (!slot.isOpen) {
        availabilityText = "Closed";
      } else if (slot.remaining === 0) {
        availabilityText = "Fully booked";
      } else {
        availabilityText = `${slot.remaining} ${slot.remaining === 1 ? "space" : "spaces"} remaining`;
      }

      button.innerHTML = `
        <strong>${escapeHtml(slot.time)}</strong>
        <small>${escapeHtml(availabilityText)}</small>
      `;

      if (available) {
        button.addEventListener("click", () => {
          slotsContainer.querySelectorAll(".slot").forEach((item) => {
            item.classList.remove("selected");
          });

          button.classList.add("selected");
          selectedTime = slot.time;
          bookButton.disabled = false;
          hideMessage();
        });
      }

      slotsContainer.appendChild(button);
    });
  }

  function confirmBooking() {
    if (!selectedTime) {
      showMessage("Please select a time slot.", true);
      return;
    }

    if (!dateInput || !dateInput.value) {
      showMessage("Please select an appointment date.", true);
      return;
    }

    const result = SmartQueueDB.createBooking(
      currentSession.indexNumber,
      dateInput.value,
      selectedTime
    );

    if (!result.ok) {
      showMessage(result.error, true);
      loadSlots(false);
      return;
    }

    selectedTime = null;
    if (bookButton) bookButton.disabled = true;

    showMessage(
      `Appointment confirmed! Your queue number is ${result.booking.queueNumber}.`
    );

    loadSlots(false);
    displayAppointment();
    displayQueue();
  }

  function displayAppointment() {
    const container = document.getElementById("appointmentDetails");
    if (!container || !currentSession) return;

    const bookings = SmartQueueDB.getStudentBookings(currentSession.indexNumber);
    const activeBookings = bookings.filter((booking) => booking.status === "Confirmed");

    if (activeBookings.length === 0) {
      container.innerHTML = `<p class="empty-message">No active appointment.</p>`;
      return;
    }

    const booking = activeBookings[activeBookings.length - 1];

    container.innerHTML = `
      <p class="detail-line">
        <strong>Reference:</strong> ${escapeHtml(booking.ref)}
      </p>
      <p class="detail-line">
        <strong>Queue number:</strong> ${escapeHtml(booking.queueNumber)}
      </p>
      <p class="detail-line">
        <strong>Date:</strong> ${escapeHtml(booking.date)}
      </p>
      <p class="detail-line">
        <strong>Time:</strong> ${escapeHtml(booking.time)}
      </p>
      <p class="detail-line">
        <strong>Status:</strong> ${escapeHtml(booking.status)}
      </p>
      <button type="button" class="cancel-button" id="cancelBooking">
        Cancel Appointment
      </button>
    `;

    const cancelBtn = document.getElementById("cancelBooking");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        const confirmed = window.confirm(
          "Are you sure you want to cancel this appointment?"
        );
        if (!confirmed) return;

        SmartQueueDB.updateBookingStatus(booking.ref, "Cancelled");
        showMessage("Your appointment has been cancelled.");

        displayAppointment();
        displayQueue();
        loadSlots(false);
      });
    }
  }

  function displayQueue() {
    const container = document.getElementById("queueDetails");
    if (!container || !dateInput) return;

    const nowServing = SmartQueueDB.getNowServing(dateInput.value);

    if (!nowServing) {
      container.innerHTML =
        `<p class="empty-message">No confirmed queue for this date.</p>`;
      return;
    }

    container.innerHTML = `
      <p class="detail-line">
        <strong>Now serving:</strong> ${escapeHtml(nowServing.queueNumber)}
      </p>
      <p class="detail-line">
        <strong>Student:</strong> ${escapeHtml(nowServing.studentName)}
      </p>
      <p class="detail-line">
        <strong>Appointment:</strong> ${escapeHtml(nowServing.time)}
      </p>
    `;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();