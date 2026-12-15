const DB_KEY = "smartqueue_db_v1";
const SESSION_KEY = "smartqueue_session";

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

const SmartQueueDB = {
  // 1. Load seed.json into localStorage on first run
  async init() {
    if (localStorage.getItem(DB_KEY)) return;
    try {
      const res = await fetch("./data/seed.json");
      const data = await res.json();
      localStorage.setItem(DB_KEY, JSON.stringify(data));
    } catch {
      localStorage.setItem(DB_KEY, JSON.stringify(FALLBACK_SEED));
    }
  },

  _read() {
    const raw = localStorage.getItem(DB_KEY);
    return raw ? JSON.parse(raw) : structuredClone(FALLBACK_SEED);
  },

  _write(data) {
    localStorage.setItem(DB_KEY, JSON.stringify(data));
  },

  // 2. Auth & Silent Role Routing (Member 3)
  login(idInput, password) {
    const db = this._read();
    const id = String(idInput).trim();

    // Check Admin first (silent routing)
    if (id === db.admin.id && password === db.admin.password) {
      const session = { role: "admin", name: db.admin.name, id: db.admin.id };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, role: "admin" };
    }

    // Check Student second
    const student = db.users.find(u => u.indexNumber === id && u.password === password);
    if (!student) return { ok: false, error: "Invalid credentials. Check your ID and password." };

    const session = { role: "student", fullName: student.fullName, indexNumber: student.indexNumber, email: student.email };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, role: "student" };
  },

  registerStudent({ fullName, indexNumber, email, password }) {
    const id = String(indexNumber).trim();
    if (!/^\d{10}$/.test(id)) return { ok: false, error: "Index number must be exactly 10 digits." };

    const db = this._read();
    if (db.users.some(u => u.indexNumber === id)) {
      return { ok: false, error: "This index number is already registered." };
    }

    const newUser = { fullName: fullName.trim(), indexNumber: id, email: email.trim(), password };
    db.users.push(newUser);
    this._write(db);

    const session = { role: "student", fullName: newUser.fullName, indexNumber: newUser.indexNumber, email: newUser.email };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true };
  },

  getSession() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  },

  logout() {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = "index.html";
  },

  // 3. Slots (Members 5 & 7)
  getSlots(date) {
    const db = this._read();
    return db.slots
      .filter(s => s.date === date)
      .map(slot => {
        const booked = db.bookings.filter(b => b.date === date && b.time === slot.time && b.status !== "Cancelled").length;
        return { ...slot, booked, remaining: Math.max(0, slot.maxCapacity - booked) };
      });
  },

  saveSlotsForDate(date, updatedSlots) {
    const db = this._read();
    db.slots = db.slots.filter(s => s.date !== date).concat(updatedSlots);
    this._write(db);
  },

  // 4. Bookings & Queue Numbers (Members 4, 5 & 6)
  getBookings(date = null) {
    const db = this._read();
    return date ? db.bookings.filter(b => b.date === date) : db.bookings;
  },

  getStudentBookings(indexNumber) {
    return this._read().bookings.filter(b => b.indexNumber === indexNumber);
  },

  createBooking(indexNumber, date, time) {
    const db = this._read();
    const student = db.users.find(u => u.indexNumber === indexNumber);
    const slot = db.slots.find(s => s.date === date && s.time === time);

    if (!student) return { ok: false, error: "Student account not found." };
    if (!slot || !slot.isOpen) return { ok: false, error: "Selected time slot is closed." };

    const activeCount = db.bookings.filter(b => b.date === date && b.time === time && b.status !== "Cancelled").length;
    if (activeCount >= slot.maxCapacity) return { ok: false, error: "This time slot is full." };

    const dayCount = db.bookings.filter(b => b.date === date).length + 1;
    const totalCount = db.bookings.length + 1;

    const booking = {
      ref: `SQ-2026-${String(totalCount).padStart(3, "0")}`,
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
    const db = this._read();
    const item = db.bookings.find(b => b.ref === ref);
    if (!item) return false;
    item.status = status; // "Confirmed" | "Completed" | "Cancelled"
    this._write(db);
    return true;
  },

  // 5. Live Queue Helpers (Members 4 & 6)
  getNowServing(date) {
    const confirmed = this.getBookings(date).filter(b => b.status === "Confirmed");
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
    localStorage.removeItem(DB_KEY);
    return this.init();
  }
};