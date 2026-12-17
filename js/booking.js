
const dateInput = document.getElementById("appointmentDate");
const slotsContainer = document.getElementById("slotsContainer");
const bookButton = document.getElementById("bookButton");
const slotCount = document.getElementById("slotCount");
const message = document.getElementById("message");

let selectedTime = null;
let currentSession = null;

function getLocalDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function showMessage(text, isError = false) {
    message.textContent = text;
    message.className = isError ? "message error" : "message";
    message.style.display = "block";
}

function hideMessage() {
    message.style.display = "none";
}

async function startBookingPage() {
    await SmartQueueDB.init();

    currentSession = SmartQueueDB.getSession();

    if (!currentSession || currentSession.role !== "student") {
        document.body.innerHTML = `
            <main class="page-container">
                <h2>Student login required</h2>
                <p>Please log in through the SmartQueue login page.</p>
                <a href="index.html">Return to login</a>
            </main>
        `;
        return;
    }

    document.getElementById("studentName").textContent =
        currentSession.fullName;

    dateInput.min = getLocalDate();
    dateInput.value = getLocalDate();

    loadSlots();
    displayAppointment();
    displayQueue();
}

function loadSlots() {
    const date = dateInput.value;

    selectedTime = null;
    bookButton.disabled = true;
    hideMessage();

    const slots = SmartQueueDB.getSlots(date);

    slotsContainer.innerHTML = "";
    slotCount.textContent = `${slots.length} slots`;

    if (slots.length === 0) {
        slotsContainer.innerHTML =
            `<p class="empty-message">No time slots have been scheduled for this date.</p>`;
        return;
    }

    slots.forEach(slot => {
        const button = document.createElement("button");
        button.className = "slot";
        button.type = "button";

        const available =
            slot.isOpen && slot.remaining > 0;

        button.disabled = !available;

        let availabilityText;

        if (!slot.isOpen) {
            availabilityText = "Closed";
        } else if (slot.remaining === 0) {
            availabilityText = "Fully booked";
        } else {
            availabilityText = `${slot.remaining} spaces remaining`;
        }

        button.innerHTML = `
            <strong>${slot.time}</strong>
            <small>${availabilityText}</small>
        `;

        if (available) {
            button.addEventListener("click", () => {
                document.querySelectorAll(".slot").forEach(item => {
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

    const result = SmartQueueDB.createBooking(
        currentSession.indexNumber,
        dateInput.value,
        selectedTime
    );

    if (!result.ok) {
        showMessage(result.error, true);
        loadSlots();
        return;
    }

    selectedTime = null;
    bookButton.disabled = true;

    showMessage(
        `Appointment confirmed! Your queue number is ${result.booking.queueNumber}.`
    );

    loadSlots();
    displayAppointment();
    displayQueue();
}

function displayAppointment() {
    const bookings = SmartQueueDB.getStudentBookings(
        currentSession.indexNumber
    );

    const activeBookings = bookings.filter(
        booking => booking.status === "Confirmed"
    );

    const container = document.getElementById("appointmentDetails");

    if (activeBookings.length === 0) {
        container.innerHTML =
            `<p class="empty-message">No active appointment.</p>`;
        return;
    }

    const booking = activeBookings[activeBookings.length - 1];

    container.innerHTML = `
        <p class="detail-line">
            <strong>Reference:</strong> ${booking.ref}
        </p>
        <p class="detail-line">
            <strong>Queue number:</strong> ${booking.queueNumber}
        </p>
        <p class="detail-line">
            <strong>Date:</strong> ${booking.date}
        </p>
        <p class="detail-line">
            <strong>Time:</strong> ${booking.time}
        </p>
        <p class="detail-line">
            <strong>Status:</strong> ${booking.status}
        </p>
        <button class="cancel-button" id="cancelBooking">
            Cancel Appointment
        </button>
    `;

    document.getElementById("cancelBooking").addEventListener("click", () => {
        const confirmed = window.confirm(
            "Are you sure you want to cancel this appointment?"
        );

        if (!confirmed) return;

        SmartQueueDB.updateBookingStatus(booking.ref, "Cancelled");

        showMessage("Your appointment has been cancelled.");

        displayAppointment();
        displayQueue();
        loadSlots();
    });
}

function displayQueue() {
    const container = document.getElementById("queueDetails");
    const nowServing = SmartQueueDB.getNowServing(dateInput.value);

    if (!nowServing) {
        container.innerHTML =
            `<p class="empty-message">No confirmed queue for this date.</p>`;
        return;
    }

    container.innerHTML = `
        <p class="detail-line">
            <strong>Now serving:</strong> ${nowServing.queueNumber}
        </p>
        <p class="detail-line">
            <strong>Student:</strong> ${nowServing.studentName}
        </p>
        <p class="detail-line">
            <strong>Appointment:</strong> ${nowServing.time}
        </p>
    `;
}

dateInput.addEventListener("change", () => {
    selectedTime = null;
    loadSlots();
    displayQueue();
});

bookButton.addEventListener("click", confirmBooking);

document.getElementById("themeToggle").addEventListener("click", () => {
    const isDark =
        document.documentElement.getAttribute("data-theme") === "dark";

    document.documentElement.setAttribute(
        "data-theme",
        isDark ? "light" : "dark"
    );

    localStorage.setItem("smartqueue_theme", isDark ? "light" : "dark");
});

document.getElementById("logoutButton").addEventListener("click", () => {
    SmartQueueDB.logout();
});

const savedTheme = localStorage.getItem("smartqueue_theme");

if (savedTheme === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
}

startBookingPage();
