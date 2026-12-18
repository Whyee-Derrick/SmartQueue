// Schedule & Time Slots management (Admin Portal)
(function () {
  "use strict";

  // State variables for the Admin Slots page
  let currentDate = "";
  let selectedDuration = 15;
  let currentSlots = [];
  let bannerTimer = null;

  // Initialize page on load
  document.addEventListener("DOMContentLoaded", async () => {
    if (typeof SmartQueueDB === "undefined") {
      showBanner("Unable to load app storage. Please refresh the page.", "error");
      return;
    }

    await SmartQueueDB.init();

    // Route protection: only admins may access this page
    const session = SmartQueueDB.getSession();
    if (!session || session.role !== "admin") {
      window.location.href = "index.html";
      return;
    }

    // Show logged-in admin name in navbar
    const adminNameEl = document.getElementById("admin-name");
    if (adminNameEl && session.name) {
      adminNameEl.textContent = session.name;
    }

    currentDate = SmartQueueDB.getTodayDate();
    setupEventListeners();
    loadDateSchedule(currentDate);
  });

  // Wire up navbar, date picker, slot rules, and action buttons
  function setupEventListeners() {
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        SmartQueueDB.logout();
      });
    }

    const dateInput = document.getElementById("schedule-date-input");
    if (dateInput) {
      dateInput.addEventListener("change", (event) => {
        if (!event.target.value) return;
        currentDate = event.target.value;
        loadDateSchedule(currentDate);
      });
    }

    // Slot duration segmented buttons (15 min / 20 min / 30 min)
    const durationButtons = document.querySelectorAll(".segment-btn");
    durationButtons.forEach((button) => {
      button.addEventListener("click", () => {
        selectedDuration = Number(button.dataset.duration) || 15;
        durationButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");
      });
    });

    const addSlotBtn = document.getElementById("add-slot-btn");
    if (addSlotBtn) {
      addSlotBtn.addEventListener("click", handleAddSlot);
    }

    const saveScheduleBtn = document.getElementById("save-schedule-btn");
    if (saveScheduleBtn) {
      saveScheduleBtn.addEventListener("click", handleSaveSchedule);
    }
  }

  // Load slots from SmartQueueDB for the selected date and update UI
  function loadDateSchedule(date) {
    const formattedDate = formatDisplayDate(date);
    const selectedDateEl = document.getElementById("selected-date-display");
    const rulesDateEl = document.getElementById("rules-date-display");
    const dateInput = document.getElementById("schedule-date-input");

    if (selectedDateEl) selectedDateEl.textContent = formattedDate;
    if (rulesDateEl) rulesDateEl.textContent = formattedDate;
    if (dateInput) dateInput.value = date;

    currentSlots = SmartQueueDB.getSlots(date).map((slot) => ({ ...slot }));
    renderSlots();
  }

  // Format YYYY-MM-DD into "Dec 18, 2026" without timezone shift
  function formatDisplayDate(isoDate) {
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;

    const year = Number(parts[0]);
    const monthIndex = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    if (!months[monthIndex]) return isoDate;
    return `${months[monthIndex]} ${day}, ${year}`;
  }

  // Render all slot rows into the Active Time Slots container
  function renderSlots() {
    const listEl = document.getElementById("slots-list");
    if (!listEl) return;

    listEl.innerHTML = "";

    if (currentSlots.length === 0) {
      const emptyBox = document.createElement("div");
      emptyBox.className = "empty-slots";
      emptyBox.textContent = "No time slots configured for this date. Click \"+ Add Time Slot\" to create one.";
      listEl.appendChild(emptyBox);
      return;
    }

    currentSlots.forEach((slot, index) => {
      const row = createSlotRow(slot, index);
      listEl.appendChild(row);
    });
  }

  // Build a single interactive slot row element
  function createSlotRow(slot, index) {
    const row = document.createElement("div");
    row.className = "slot-row";

    // 1. Time input cell
    const timeCell = document.createElement("div");
    timeCell.className = "slot-cell";

    const timeLabel = document.createElement("span");
    timeLabel.className = "mobile-label";
    timeLabel.textContent = "Time";

    const timeInput = document.createElement("input");
    timeInput.type = "text";
    timeInput.className = "text-input mono slot-time-input";
    timeInput.value = slot.time;
    timeInput.setAttribute("aria-label", `Time for slot ${index + 1}`);
    timeInput.addEventListener("input", (event) => {
      const nextTime = event.target.value;
      currentSlots[index].time = nextTime;
      const labelTime = nextTime.trim() || `slot ${index + 1}`;
      capInput.setAttribute("aria-label", `Maximum capacity for ${labelTime}`);
      toggleBtn.setAttribute("aria-label", `Toggle availability for ${labelTime}`);
      removeBtn.setAttribute("aria-label", `Remove ${labelTime} time slot`);
    });

    timeCell.appendChild(timeLabel);
    timeCell.appendChild(timeInput);

    // 2. Max Capacity input cell
    const capCell = document.createElement("div");
    capCell.className = "slot-cell";

    const capLabel = document.createElement("span");
    capLabel.className = "mobile-label";
    capLabel.textContent = "Max Cap.";

    const capInput = document.createElement("input");
    capInput.type = "number";
    capInput.min = "1";
    capInput.max = "100";
    capInput.className = "text-input mono slot-cap-input";
    capInput.value = slot.maxCapacity;
    capInput.setAttribute("aria-label", `Maximum capacity for ${slot.time}`);
    capInput.addEventListener("input", (event) => {
      const parsed = parseInt(event.target.value, 10);
      if (!Number.isNaN(parsed) && parsed >= 1) {
        currentSlots[index].maxCapacity = parsed;
        bookedValue.textContent = `${currentSlots[index].booked || 0}/${parsed}`;
      } else {
        currentSlots[index].maxCapacity = 0;
      }
    });
    capInput.addEventListener("blur", (event) => {
      const parsed = parseInt(event.target.value, 10);
      const validCap = Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
      currentSlots[index].maxCapacity = validCap;
      event.target.value = validCap;
      bookedValue.textContent = `${currentSlots[index].booked || 0}/${validCap}`;
    });

    capCell.appendChild(capLabel);
    capCell.appendChild(capInput);

    // 3. Booked count cell
    const bookedCell = document.createElement("div");
    bookedCell.className = "slot-cell";

    const bookedLabel = document.createElement("span");
    bookedLabel.className = "mobile-label";
    bookedLabel.textContent = "Booked";

    const bookedValue = document.createElement("span");
    bookedValue.className = "mono slot-booked";
    bookedValue.textContent = `${slot.booked || 0}/${slot.maxCapacity}`;

    bookedCell.appendChild(bookedLabel);
    bookedCell.appendChild(bookedValue);

    // 4. Availability toggle cell
    const availCell = document.createElement("div");
    availCell.className = "slot-cell";

    const availLabel = document.createElement("span");
    availLabel.className = "mobile-label";
    availLabel.textContent = "Availability";

    const availWrap = document.createElement("div");
    availWrap.className = "availability-wrap";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "switch-btn";
    toggleBtn.setAttribute("role", "switch");
    toggleBtn.setAttribute("aria-checked", String(Boolean(slot.isOpen)));
    toggleBtn.setAttribute("aria-label", `Toggle availability for ${slot.time}`);

    const thumb = document.createElement("span");
    thumb.className = "switch-thumb";
    toggleBtn.appendChild(thumb);

    const statusText = document.createElement("span");
    statusText.className = slot.isOpen ? "availability-text is-open" : "availability-text";
    statusText.textContent = slot.isOpen ? "Open" : "Closed";

    toggleBtn.addEventListener("click", () => {
      const nextOpen = !currentSlots[index].isOpen;
      currentSlots[index].isOpen = nextOpen;
      toggleBtn.setAttribute("aria-checked", String(nextOpen));
      statusText.textContent = nextOpen ? "Open" : "Closed";
      statusText.className = nextOpen ? "availability-text is-open" : "availability-text";
    });

    availWrap.appendChild(toggleBtn);
    availWrap.appendChild(statusText);
    availCell.appendChild(availLabel);
    availCell.appendChild(availWrap);

    // 5. Remove button cell
    const removeCell = document.createElement("div");
    removeCell.className = "slot-cell remove-cell";

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "remove-btn";
    removeBtn.setAttribute("aria-label", `Remove ${slot.time} time slot`);
    removeBtn.title = "Remove time slot";
    removeBtn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6"></polyline>
        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
        <path d="M10 11v6"></path>
        <path d="M14 11v6"></path>
        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
      </svg>
    `;
    removeBtn.addEventListener("click", () => handleRemoveSlot(index));

    removeCell.appendChild(removeBtn);

    row.appendChild(timeCell);
    row.appendChild(capCell);
    row.appendChild(bookedCell);
    row.appendChild(availCell);
    row.appendChild(removeCell);

    return row;
  }

  // Add a new time slot using the selected duration and default capacity
  function handleAddSlot() {
    const capInput = document.getElementById("default-capacity-input");
    const defaultCap = Math.max(1, parseInt(capInput ? capInput.value : "5", 10) || 5);
    const nextTime = calculateNextSlotTime(currentSlots, selectedDuration);

    currentSlots.push({
      id: `slot-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: currentDate,
      time: nextTime,
      maxCapacity: defaultCap,
      isOpen: true,
      booked: 0
    });

    renderSlots();
  }

  // Calculate the next formatted time (e.g., "09:45 AM" + 15 min -> "10:00 AM")
  function calculateNextSlotTime(slots, durationMinutes) {
    if (slots.length === 0) return "09:00 AM";

    const lastTime = String(slots[slots.length - 1].time || "").trim();
    const match = lastTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return "09:00 AM";

    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const period = match[3].toUpperCase();

    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;

    const totalMinutes = (hours * 60 + minutes + durationMinutes) % (24 * 60);
    const nextHour24 = Math.floor(totalMinutes / 60);
    const nextMin = totalMinutes % 60;
    const nextPeriod = nextHour24 >= 12 ? "PM" : "AM";
    const nextHour12 = nextHour24 % 12 === 0 ? 12 : nextHour24 % 12;

    return `${String(nextHour12).padStart(2, "0")}:${String(nextMin).padStart(2, "0")} ${nextPeriod}`;
  }

  // Remove a slot from the current list
  function handleRemoveSlot(index) {
    currentSlots.splice(index, 1);
    renderSlots();
  }

  // Validate and save all slots for the current date via SmartQueueDB
  function handleSaveSchedule() {
    const seenTimes = new Set();

    for (let i = 0; i < currentSlots.length; i++) {
      const time = String(currentSlots[i].time || "").trim();
      if (!time) {
        showBanner("Please enter a valid time for every slot before saving.", "error");
        return;
      }

      const normalizedTime = time.toUpperCase();
      if (seenTimes.has(normalizedTime)) {
        showBanner(`Duplicate time slot "${time}" found. Each slot must have a unique time.`, "error");
        return;
      }
      seenTimes.add(normalizedTime);

      if (!currentSlots[i].maxCapacity || currentSlots[i].maxCapacity < 1) {
        showBanner("Maximum capacity must be at least 1 for every slot.", "error");
        return;
      }
    }

    // Strip computed fields (booked/remaining) so storage keeps clean slot records
    const slotsToSave = currentSlots.map((slot) => ({
      id: slot.id,
      date: currentDate,
      time: String(slot.time).trim(),
      maxCapacity: Math.floor(Number(slot.maxCapacity)),
      isOpen: Boolean(slot.isOpen)
    }));

    SmartQueueDB.saveSlotsForDate(currentDate, slotsToSave);
    loadDateSchedule(currentDate);
    showBanner(`Schedule saved for ${formatDisplayDate(currentDate)}.`, "success");
  }

  // Display a temporary inline status message
  function showBanner(message, type) {
    const banner = document.getElementById("status-banner");
    if (!banner) return;

    banner.textContent = message;
    banner.className = `status-banner ${type}`;
    banner.hidden = false;

    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      banner.hidden = true;
    }, 3500);
  }
})();
