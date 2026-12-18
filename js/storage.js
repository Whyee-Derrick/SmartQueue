// Shared localStorage / sessionStorage data layer (SmartQueue)
(function (window) {
  "use strict";

  const DB_KEY = "smartqueue_db_v1";
  const SESSION_KEY = "smartqueue_session";
  const TEMPLATE_SEED_DATE = "2026-12-15";
  const VALID_STATUSES = new Set(["Confirmed", "Completed", "Cancelled"]);

  const FALLBACK_SEED = {
    admin: { id: "ADMIN01", password: "admin123", name: "Admin Officer" },
    users: [
      { fullName: "Kwame Mensah", indexNumber: "0325080455", email: "kwame.mensah@student.edu.gh", password: "password123" },
      { fullName: "Ama Boateng", indexNumber: "0325080112", email: "ama.boateng@student.edu.gh", password: "password123" }
    ],
    slots: [
      { id: "s1", date: "2026-12-15", time: "09:00 AM", maxCapacity: 5, isOpen: true },
      { id: "s2", date: "2026-12-15", time: "09:15 AM", maxCapacity: 5, isOpen: true },
      { id: "s3", date: "2026-12-15", time: "09:30 AM", maxCapacity: 5, isOpen: true },
      { id: "s4", date: "2026-12-15", time: "09:45 AM", maxCapacity: 5, isOpen: false }
    ],
    bookings: [
      { ref: "SQ-2026-001", queueNumber: "Q001", indexNumber: "0325080112", studentName: "Ama Boateng", date: "2026-12-15", time: "09:00 AM", status: "Completed" },
      { ref: "SQ-2026-002", queueNumber: "Q002", indexNumber: "0325080455", studentName: "Kwame Mensah", date: "2026-12-15", time: "09:15 AM", status: "Confirmed" }
    ]
  };

  function getTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function cloneSeed() {
    return typeof structuredClone === "function"
      ? structuredClone(FALLBACK_SEED)
      : JSON.parse(JSON.stringify(FALLBACK_SEED));
  }

  function applyTodayToSeed(data) {
    const today = getTodayDate();
    return {
      ...data,
      slots: data.slots.map((slot) => ({
        ...slot,
        date: slot.date === TEMPLATE_SEED_DATE ? today : slot.date
      })),
      bookings: data.bookings.map((booking) => ({
        ...booking,
        date: booking.date === TEMPLATE_SEED_DATE ? today : booking.date
      }))
    };
  }

  function isValidDbShape(data) {
    return (
      data &&
      typeof data === "object" &&
      data.admin &&
      typeof data.admin === "object" &&
      Array.isArray(data.users) &&
      Array.isArray(data.slots) &&
      Array.isArray(data.bookings)
    );
  }

  const SmartQueueDB = {
    // Helper: returns today's real local date as "YYYY-MM-DD"
    getTodayDate() {
      return getTodayDate();
    },

    // 1. Load seed.json into localStorage on first run (shifting template date to today)
    async init() {
      try {
        const existing = localStorage.getItem(DB_KEY);
        if (existing) {
          const parsed = JSON.parse(existing);
          if (isValidDbShape(parsed)) return;
        }
      } catch {
        // Fall through to re-seed from seed.json / FALLBACK_SEED
      }

      try {
        const res = await fetch("./data/seed.json");
        if (!res.ok) throw new Error(`Seed request failed: ${res.status}`);
        const data = await res.json();
        if (!isValidDbShape(data)) throw new Error("Invalid seed.json shape");
        this._write(applyTodayToSeed(data));
      } catch {
        this._write(applyTodayToSeed(cloneSeed()));
      }
    },

    _read() {
      try {
        const raw = localStorage.getItem(DB_KEY);
        if (!raw) return applyTodayToSeed(cloneSeed());
        const parsed = JSON.parse(raw);
        return isValidDbShape(parsed) ? parsed : applyTodayToSeed(cloneSeed());
      } catch {
        return applyTodayToSeed(cloneSeed());
      }
    },

    _write(data) {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage write errors (e.g., blocked storage or quota exceeded)
      }
    },

    // 2. Auth & Silent Role Routing (Member 3)
    login(idInput, password) {
      const db = this._read();
      const id = String(idInput || "").trim();

      // Check Admin first (silent routing)
      if (db.admin && id === db.admin.id && password === db.admin.password) {
        const session = { role: "admin", name: db.admin.name, id: db.admin.id };
        try {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
        } catch {
          // Ignore storage write errors
        }
        return { ok: true, role: "admin" };
      }

      // Check Student second
      const student = db.users.find(
        (u) => u.indexNumber === id && u.password === password
      );
      if (!student) {
        return { ok: false, error: "Invalid credentials. Check your ID and password." };
      }

      const session = {
        role: "student",
        fullName: student.fullName,
        indexNumber: student.indexNumber,
        email: student.email
      };
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } catch {
        // Ignore storage write errors
      }
      return { ok: true, role: "student" };
    },

    registerStudent({ fullName, indexNumber, email, password } = {}) {
      const cleanName = String(fullName || "").trim();
      const id = String(indexNumber || "").trim();
      const cleanEmail = String(email || "").trim();

      if (!cleanName) return { ok: false, error: "Please enter your full name." };
      if (!/^\d{10}$/.test(id)) return { ok: false, error: "Index number must be exactly 10 digits." };
      if (!cleanEmail) return { ok: false, error: "Please enter a valid email address." };
      if (!password) return { ok: false, error: "Please enter a password." };

      const db = this._read();
      if (db.users.some((u) => u.indexNumber === id)) {
        return { ok: false, error: "This index number is already registered." };
      }

      const newUser = {
        fullName: cleanName,
        indexNumber: id,
        email: cleanEmail,
        password
      };
      db.users.push(newUser);
      this._write(db);

      const session = {
        role: "student",
        fullName: newUser.fullName,
        indexNumber: newUser.indexNumber,
        email: newUser.email
      };
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } catch {
        // Ignore storage write errors
      }
      return { ok: true, role: "student" };
    },

    getSession() {
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    logout() {
      try {
        sessionStorage.removeItem(SESSION_KEY);
      } catch {
        // Ignore storage errors
      }
      window.location.href = "index.html";
    },

    // 3. Slots (Members 5 & 7)
    getSlots(date) {
      const db = this._read();
      return db.slots
        .filter((s) => s.date === date)
        .map((slot) => {
          const booked = db.bookings.filter(
            (b) => b.date === date && b.time === slot.time && b.status !== "Cancelled"
          ).length;
          return {
            ...slot,
            booked,
            remaining: Math.max(0, slot.maxCapacity - booked)
          };
        });
    },

    saveSlotsForDate(date, updatedSlots) {
      if (!Array.isArray(updatedSlots)) return;
      const db = this._read();
      db.slots = db.slots.filter((s) => s.date !== date).concat(updatedSlots);
      this._write(db);
    },

    // 4. Bookings & Queue Numbers (Members 4, 5 & 6)
    getBookings(date = null) {
      const db = this._read();
      return date ? db.bookings.filter((b) => b.date === date) : db.bookings;
    },

    getStudentBookings(indexNumber) {
      const id = String(indexNumber || "").trim();
      return this._read().bookings.filter((b) => b.indexNumber === id);
    },

    createBooking(indexNumber, date, time) {
      const db = this._read();
      const id = String(indexNumber || "").trim();
      const student = db.users.find((u) => u.indexNumber === id);
      const slot = db.slots.find((s) => s.date === date && s.time === time);

      if (!student) return { ok: false, error: "Student account not found." };
      if (!slot || !slot.isOpen) return { ok: false, error: "Selected time slot is closed." };

      const activeCount = db.bookings.filter(
        (b) => b.date === date && b.time === time && b.status !== "Cancelled"
      ).length;
      if (activeCount >= slot.maxCapacity) return { ok: false, error: "This time slot is full." };

      const dayCount = db.bookings.filter((b) => b.date === date).length + 1;
      const totalCount = db.bookings.length + 1;
      const year = String(date || "").slice(0, 4) || String(new Date().getFullYear());

      const booking = {
        ref: `SQ-${year}-${String(totalCount).padStart(3, "0")}`,
        queueNumber: `Q${String(dayCount).padStart(3, "0")}`,
        indexNumber: student.indexNumber,
        studentName: student.fullName,
        date,
        time,
        status: "Confirmed"
      };

      db.bookings.push(booking);
      this._write(db);
      return { ok: true, booking };
    },

    updateBookingStatus(ref, status) {
      if (!VALID_STATUSES.has(status)) return false;
      const db = this._read();
      const item = db.bookings.find((b) => b.ref === ref);
      if (!item) return false;
      item.status = status; // "Confirmed" | "Completed" | "Cancelled"
      this._write(db);
      return true;
    },

    // 5. Live Queue Helpers (Members 4 & 6)
    getNowServing(date) {
      const confirmed = this.getBookings(date).filter((b) => b.status === "Confirmed");
      return confirmed.length ? confirmed[0] : null;
    },

    completeAndCallNext(date) {
      const current = this.getNowServing(date);
      if (!current) return null;
      this.updateBookingStatus(current.ref, "Completed");
      return this.getNowServing(date);
    },

    // Reset button for testing / presentation day
    resetDemo() {
      try {
        localStorage.removeItem(DB_KEY);
      } catch {
        // Ignore storage errors
      }
      return this.init();
    }
  };

  window.SmartQueueDB = SmartQueueDB;
})(window);
