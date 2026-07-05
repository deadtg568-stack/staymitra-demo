/* ------------------------------------------------------------------
   DEMO DATA LAYER
   ------------------------------------------------------------------
   This file stands in for the real backend (server/) so the app can
   run as a static, frontend-only build (e.g. on Vercel) with no
   server, database, or API keys required.

   It exposes the exact same `api` object, `setAuthToken`, and
   `loadStoredToken` functions that the real src/api.js exposes, so
   nothing in App.jsx needs to change. All "requests" resolve against
   an in-memory dataset that is seeded once and then persisted to
   localStorage, so edits made during a demo (new booking, status
   changes, etc.) survive a page refresh.

   To go live with the real backend later, swap this file back for
   the original fetch-based src/api.js — no other code changes needed.
   ------------------------------------------------------------------ */

const DB_KEY = "sm_demo_db_v1";
const TOKEN_KEY = "sm_token";

const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const today = () => new Date().toISOString().split("T")[0];
const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};
const delay = (ms = 220) => new Promise((r) => setTimeout(r, ms));

const ROLE_PAGES = {
  superadmin: ["dash", "book", "rooms", "guests", "billing", "pos", "kitchen", "hk", "staff", "crm", "nightaudit", "reports", "ai", "cctv", "admin"],
  admin: ["dash", "book", "rooms", "guests", "billing", "pos", "kitchen", "hk", "staff", "crm", "nightaudit", "reports", "ai", "cctv"],
  receptionist: ["dash", "book", "rooms", "guests", "billing", "pos", "crm"],
  housekeeping: ["dash", "rooms", "hk"],
  chef: ["dash", "kitchen"],
};

const TYPES = ["Standard", "Deluxe", "Suite", "Premium", "Executive"];
const PRICES = { Standard: 1500, Deluxe: 2500, Suite: 5000, Premium: 3500, Executive: 4000 };
const FLOORS = [1, 2, 3, 4];

/* ---------------- seed data ---------------- */

function seedRooms() {
  const statusCycle = ["Available", "Available", "Available", "Occupied", "Occupied", "Blocked", "Cleaning", "Maintenance", "Available", "Occupied"];
  const rooms = [];
  let n = 100;
  let i = 0;
  for (const f of FLOORS) {
    for (let r = 1; r <= 10; r++) {
      n++;
      const type = TYPES[i % TYPES.length];
      const status = statusCycle[i % statusCycle.length];
      const amenities = ["AC", "TV", "WiFi"].slice(0, (i % 3) + 1);
      rooms.push({
        id: `R${n}`,
        number: `${f}${String(r).padStart(2, "0")}`,
        floor: f,
        type,
        price: PRICES[type],
        status,
        amenities,
        notes: "",
        lastCleaned: today(),
        currentBookingId: null,
      });
      i++;
    }
  }
  return rooms;
}

function seedGuests() {
  const guests = [
    { name: "Rahul Sharma", phone: "9876543210", email: "rahul@gmail.com", aadhaar: "1234-5678-9012", city: "Delhi", nationality: "Indian", dob: "1988-05-14", vip: true, blacklisted: false, visits: 4, totalSpend: 18400, notes: "Prefers corner room" },
    { name: "Priya Nair", phone: "9123456780", email: "priya@email.com", aadhaar: "9876-5432-1098", city: "Mumbai", nationality: "Indian", dob: "1993-09-22", vip: false, blacklisted: false, visits: 1, totalSpend: 5200, notes: "" },
    { name: "Mohammed Ali", phone: "9001234567", email: "mali@email.com", aadhaar: "5678-1234-5678", city: "Hyderabad", nationality: "Indian", dob: "1979-03-08", vip: false, blacklisted: false, visits: 2, totalSpend: 9000, notes: "Late checkout" },
    { name: "Sarah Johnson", phone: "9988776655", email: "sarah@usa.com", aadhaar: "", city: "New York", nationality: "American", dob: "1985-11-30", vip: true, blacklisted: false, visits: 3, totalSpend: 42000, notes: "VIP corporate" },
    { name: "Ravi Sharma", phone: "9000000000", email: "", aadhaar: "", city: "Pune", nationality: "Indian", dob: "", vip: false, blacklisted: true, visits: 1, totalSpend: 0, notes: "Property damage" },
  ];
  return guests.map((g) => ({ id: uid(), ...g }));
}

function seedBookings(rooms) {
  const r0 = rooms[0], r1 = rooms[1], r2 = rooms[2];
  const mk = (id, guestName, phone, room, checkin, checkout, pax, status, source, payMethod, advance, paid) => {
    const nights = Math.max(1, Math.round((new Date(checkout) - new Date(checkin)) / 86400000));
    const base = room.price * nights;
    const gst = Math.round(base * 0.18);
    const total = base + gst;
    const balance = Math.max(0, total - advance);
    return {
      id, guestName, phone, roomId: room.id, roomNumber: room.number, roomType: room.type, floor: room.floor,
      checkin, checkout, pax, price: room.price, nights, gst, total, advance, balance,
      status, source, payMethod, paid, notes: "", createdAt: new Date().toISOString(),
    };
  };
  const bookings = [
    mk("BK-001", "Rahul Sharma", "9876543210", r0, today(), addDays(3), 2, "Checked In", "Direct Call", "UPI", 8850, true),
    mk("BK-002", "Sarah Johnson", "9988776655", r1, today(), addDays(5), 1, "Expected", "OTA", "Card", 10000, false),
    mk("BK-003", "Priya Nair", "9123456780", r2, addDays(-2), today(), 1, "Due Out", "Walk-in", "Cash", 3540, true),
  ];
  r0.status = "Occupied"; r0.currentBookingId = "BK-001";
  return bookings;
}

function seedStaff() {
  return [
    { name: "Meera Devi", role: "Housekeeper", shift: "Morning", phone: "9111000001", active: true, attendance: "Present" },
    { name: "Suresh Kumar", role: "Receptionist", shift: "Evening", phone: "9111000002", active: true, attendance: "Present" },
    { name: "Anwar Khan", role: "Security", shift: "Night", phone: "9111000003", active: true, attendance: "Present" },
    { name: "Lakshmi Rao", role: "Housekeeper", shift: "Morning", phone: "9111000004", active: false, attendance: "Absent" },
  ].map((s) => ({ id: uid(), ...s }));
}

function seedUsers() {
  return [
    { id: "U001", name: "Rajesh Verma", username: "superadmin", password: "super123", role: "superadmin", hotel: "All Branches", active: true, lastLogin: null },
    { id: "U002", name: "Anita Sharma", username: "admin", password: "admin123", role: "admin", hotel: "Staymitra Delhi", active: true, lastLogin: null },
    { id: "U003", name: "Ravi Kumar", username: "reception", password: "recep123", role: "receptionist", hotel: "Staymitra Delhi", active: true, lastLogin: null },
    { id: "U004", name: "Sunita Devi", username: "housekeep", password: "house123", role: "housekeeping", hotel: "Staymitra Delhi", active: true, lastLogin: null },
    { id: "U005", name: "Vikram Rathore", username: "chef", password: "chef123", role: "chef", hotel: "Staymitra Delhi", active: true, lastLogin: null },
  ];
}

function freshState() {
  const rooms = seedRooms();
  return {
    v: 1,
    rooms,
    guests: seedGuests(),
    bookings: seedBookings(rooms),
    staff: seedStaff(),
    users: seedUsers(),
    hkTasks: [],
    lostFound: [],
    laundry: [],
    posOrders: [],
    complaints: [],
    feedback: [],
    activityLog: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.v === 1) return parsed;
    }
  } catch {}
  return freshState();
}

let state = loadState();
function persist() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(state)); } catch {}
}

function logActivity(username, message, level = "info") {
  state.activityLog.unshift({ id: uid(), username, message, level, createdAt: new Date().toISOString() });
  state.activityLog = state.activityLog.slice(0, 100);
}

/* ---------------- auth/session helpers ---------------- */

let authToken = null;

export function setAuthToken(token) {
  authToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function loadStoredToken() {
  authToken = localStorage.getItem(TOKEN_KEY);
  return authToken;
}

function decodeToken(token) {
  try { return JSON.parse(atob(token)); } catch { return null; }
}

function currentUser() {
  if (!authToken) throw new Error("Missing authentication token.");
  const user = decodeToken(authToken);
  if (!user) throw new Error("Invalid or expired token.");
  return user;
}

function ensurePage(pageKey) {
  const user = currentUser();
  const allowed = ROLE_PAGES[user.role] || [];
  if (!allowed.includes(pageKey)) throw new Error("Your role does not have access to this module.");
  return user;
}

function ensureAnyPage(...pageKeys) {
  const user = currentUser();
  const allowed = ROLE_PAGES[user.role] || [];
  if (!pageKeys.some((p) => allowed.includes(p))) throw new Error("Your role does not have access to this module.");
  return user;
}

function ensureRole(...roles) {
  const user = currentUser();
  if (!roles.includes(user.role)) throw new Error("You do not have permission to perform this action.");
  return user;
}

/* ---------------- endpoint implementations ---------------- */

async function login(username, password) {
  await delay();
  const user = state.users.find((u) => u.username === username);
  if (!user) {
    logActivity(username, "Failed login attempt — unknown username", "error");
    persist();
    throw new Error("Incorrect credentials.");
  }
  if (!user.active) throw new Error("This account is inactive.");
  if (user.password !== password) {
    logActivity(username, "Failed login attempt — wrong password", "error");
    persist();
    throw new Error("Incorrect credentials.");
  }
  user.lastLogin = "Just now";
  const payload = { id: user.id, username: user.username, name: user.name, role: user.role, hotel: user.hotel };
  logActivity(user.username, "Logged in", "info");
  persist();
  return { token: btoa(JSON.stringify(payload)), user: payload, pages: ROLE_PAGES[user.role] || [] };
}

async function me() {
  await delay(80);
  const user = currentUser();
  return { user, pages: ROLE_PAGES[user.role] || [] };
}

async function logout() {
  await delay(80);
  const user = currentUser();
  logActivity(user.username, "Logged out", "info");
  persist();
  return { ok: true };
}

/* rooms */
async function getRooms() {
  await delay();
  ensurePage("rooms");
  return [...state.rooms].sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number));
}
async function updateRoom(id, patch) {
  await delay();
  const user = ensurePage("rooms");
  const room = state.rooms.find((r) => r.id === id);
  if (!room) throw new Error("Room not found.");
  const validStatuses = ["Available", "Occupied", "Blocked", "Cleaning", "Maintenance"];
  if (patch.status && !validStatuses.includes(patch.status)) throw new Error("Invalid status.");
  if (patch.status === "Available" && room.status === "Cleaning") room.lastCleaned = today();
  if (patch.status && patch.status !== room.status) logActivity(user.username, `Room ${room.number} status changed to ${patch.status}`, "info");
  if (patch.status !== undefined) room.status = patch.status;
  if (patch.notes !== undefined) room.notes = patch.notes;
  persist();
  return { ...room };
}

/* bookings */
async function getBookings() {
  await delay();
  ensurePage("book");
  return [...state.bookings].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
async function createBooking(body) {
  await delay();
  const user = ensurePage("book");
  const { guestName, phone, roomId, checkin, checkout, pax, source, payMethod, advance, notes } = body || {};
  if (!guestName || !roomId || !checkin || !checkout) throw new Error("guestName, roomId, checkin, and checkout are required.");
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room) throw new Error("Room not found.");
  if (room.status !== "Available") throw new Error(`Room ${room.number} is not available (currently ${room.status}).`);
  const nights = Math.max(1, Math.round((new Date(checkout) - new Date(checkin)) / 86400000));
  const base = room.price * nights;
  const gst = Math.round(base * 0.18);
  const total = base + gst;
  const adv = Math.max(0, Number(advance) || 0);
  const balance = Math.max(0, total - adv);
  const id = "BK-" + uid();
  const booking = {
    id, guestName, phone: phone || "", roomId: room.id, roomNumber: room.number, roomType: room.type, floor: room.floor,
    checkin, checkout, pax: Number(pax) || 1, price: room.price, nights, gst, total, advance: adv, balance,
    status: "Expected", source: source || "Walk-in", payMethod: payMethod || "Cash", paid: balance <= 0, notes: notes || "",
    createdAt: new Date().toISOString(),
  };
  state.bookings.push(booking);
  room.status = "Occupied"; room.currentBookingId = id;
  logActivity(user.username, `Booking ${id} created for ${guestName} (Room ${room.number})`, "info");
  persist();
  return { ...booking };
}
async function setBookingStatus(id, status) {
  await delay();
  const user = ensurePage("book");
  const valid = ["Checked In", "Checked Out", "Cancelled", "Due Out"];
  if (!valid.includes(status)) throw new Error("Invalid status.");
  const booking = state.bookings.find((b) => b.id === id);
  if (!booking) throw new Error("Booking not found.");
  booking.status = status;
  const room = state.rooms.find((r) => r.id === booking.roomId);
  if (room) {
    if (status === "Checked In") room.status = "Occupied";
    else if (status === "Checked Out") { room.status = "Cleaning"; room.currentBookingId = null; }
    else if (status === "Cancelled") { room.status = "Available"; room.currentBookingId = null; }
  }
  logActivity(user.username, `Booking ${booking.id} marked ${status}`, "info");
  persist();
  return { ...booking };
}
async function collectPayment(id, amount, method) {
  await delay();
  const user = ensurePage("book");
  const booking = state.bookings.find((b) => b.id === id);
  if (!booking) throw new Error("Booking not found.");
  const amt = Number(amount) > 0 ? Number(amount) : booking.balance;
  booking.balance = Math.max(0, booking.balance - amt);
  booking.advance = booking.advance + amt;
  booking.paid = booking.balance <= 0;
  if (method) booking.payMethod = method;
  logActivity(user.username, `Collected ₹${amt} for booking ${booking.id}`, "info");
  persist();
  return { ...booking };
}

/* guests */
async function getGuests() {
  await delay();
  ensurePage("guests");
  return [...state.guests];
}
async function createGuest(body) {
  await delay();
  const user = ensurePage("guests");
  const { name, phone } = body || {};
  if (!name || !phone) throw new Error("Name and phone are required.");
  const guest = {
    id: uid(), name, phone, email: body.email || "", aadhaar: body.aadhaar || "", city: body.city || "",
    nationality: body.nationality || "Indian", dob: body.dob || "", vip: !!body.vip, blacklisted: !!body.blacklisted,
    visits: 0, totalSpend: 0, notes: body.notes || "",
  };
  state.guests.unshift(guest);
  logActivity(user.username, `Guest "${name}" added`, "info");
  persist();
  return { ...guest };
}
async function updateGuest(id, patch) {
  await delay();
  ensurePage("guests");
  const guest = state.guests.find((g) => g.id === id);
  if (!guest) throw new Error("Guest not found.");
  Object.assign(guest, patch);
  persist();
  return { ...guest };
}

/* billing */
async function getBillingSummary() {
  await delay();
  ensurePage("billing");
  const paid = state.bookings.filter((b) => b.paid && b.status !== "Cancelled");
  const pending = state.bookings.filter((b) => !b.paid && b.status !== "Cancelled");
  return {
    totalRevenue: paid.reduce((s, b) => s + b.total, 0),
    totalGST: paid.reduce((s, b) => s + b.gst, 0),
    totalPending: pending.reduce((s, b) => s + b.balance, 0),
    paidCount: paid.length,
    pendingCount: pending.length,
  };
}

/* staff */
async function getStaff() {
  await delay();
  ensurePage("staff");
  return [...state.staff];
}
async function createStaff(body) {
  await delay();
  const user = ensurePage("staff");
  if (!body?.name) throw new Error("Name is required.");
  const member = { id: uid(), name: body.name, role: body.role || "Receptionist", shift: body.shift || "Morning", phone: body.phone || "", active: body.active !== false, attendance: "Present" };
  state.staff.unshift(member);
  logActivity(user.username, `Staff member "${member.name}" added`, "info");
  persist();
  return { ...member };
}
async function updateStaff(id, patch) {
  await delay();
  ensurePage("staff");
  const s = state.staff.find((x) => x.id === id);
  if (!s) throw new Error("Staff member not found.");
  Object.assign(s, patch);
  persist();
  return { ...s };
}

/* housekeeping */
async function getTasks() { await delay(); ensurePage("hk"); return [...state.hkTasks]; }
async function createTask(body) {
  await delay(); ensurePage("hk");
  if (!body?.room || !body?.task) throw new Error("Room and task are required.");
  const t = { id: uid(), room: body.room, task: body.task, assignee: body.assignee || "", priority: body.priority || "Normal", status: "Open", date: today() };
  state.hkTasks.unshift(t); persist(); return { ...t };
}
async function updateTask(id, status) {
  await delay(); ensurePage("hk");
  const t = state.hkTasks.find((x) => x.id === id);
  if (!t) throw new Error("Task not found.");
  t.status = status; persist(); return { ...t };
}
async function deleteTask(id) {
  await delay(); ensurePage("hk");
  state.hkTasks = state.hkTasks.filter((x) => x.id !== id);
  persist(); return { ok: true };
}
async function getLostFound() { await delay(); ensurePage("hk"); return [...state.lostFound]; }
async function createLostFound(body) {
  await delay(); ensurePage("hk");
  if (!body?.item) throw new Error("Item name is required.");
  const lf = { id: uid(), item: body.item, room: body.room || "", found: body.found || today(), desc: body.desc || "", status: "Unclaimed" };
  state.lostFound.unshift(lf); persist(); return { ...lf };
}
async function updateLostFound(id, status) {
  await delay(); ensurePage("hk");
  const lf = state.lostFound.find((x) => x.id === id);
  if (!lf) throw new Error("Item not found.");
  lf.status = status; persist(); return { ...lf };
}
async function getLaundry() { await delay(); ensurePage("hk"); return [...state.laundry]; }
async function createLaundry(body) {
  await delay(); ensurePage("hk");
  if (!body?.room || !body?.items) throw new Error("Room and items are required.");
  const l = { id: uid(), room: body.room, items: body.items, status: "Received", date: today() };
  state.laundry.unshift(l); persist(); return { ...l };
}
async function updateLaundry(id, status) {
  await delay(); ensurePage("hk");
  const l = state.laundry.find((x) => x.id === id);
  if (!l) throw new Error("Laundry item not found.");
  l.status = status; persist(); return { ...l };
}
async function resolveRoom(id) {
  await delay();
  const user = ensurePage("hk");
  const room = state.rooms.find((r) => r.id === id);
  if (!room) throw new Error("Room not found.");
  if (room.status === "Cleaning") { room.status = "Available"; room.lastCleaned = today(); logActivity(user.username, `Room ${room.number} cleaning completed`, "info"); }
  else if (room.status === "Maintenance") { room.status = "Available"; logActivity(user.username, `Room ${room.number} maintenance resolved`, "info"); }
  persist();
  return { ...room };
}

/* pos */
async function getOrders() { await delay(); ensureAnyPage("pos", "kitchen"); return [...state.posOrders]; }
async function createOrder(body) {
  await delay(); ensurePage("pos");
  const { items, table, room } = body || {};
  if (!Array.isArray(items) || !items.length) throw new Error("Order must include at least one item.");
  const sub = items.reduce((s, x) => s + x.price * x.qty, 0);
  const tax = Math.round(sub * 0.05);
  const order = { id: "POS-" + uid(), items, table: table || "", room: room || "", sub, tax, total: sub + tax, status: "Placed", time: new Date().toLocaleTimeString("en-IN", { hour12: true }), date: today() };
  state.posOrders.unshift(order); persist(); return { ...order };
}
async function updateOrderStatus(id, status) {
  await delay(); ensureAnyPage("pos", "kitchen");
  const o = state.posOrders.find((x) => x.id === id);
  if (!o) throw new Error("Order not found.");
  o.status = status; persist(); return { ...o };
}

/* crm */
async function getComplaints() { await delay(); ensurePage("crm"); return [...state.complaints]; }
async function createComplaint(body) {
  await delay(); const user = ensurePage("crm");
  if (!body?.name || !body?.issue) throw new Error("Guest name and issue are required.");
  const c = { id: uid(), name: body.name, room: body.room || "", issue: body.issue, priority: body.priority || "Medium", status: "Open", date: today() };
  state.complaints.unshift(c); logActivity(user.username, `Complaint logged for ${c.name}`, "warn"); persist(); return { ...c };
}
async function updateComplaint(id, status) {
  await delay(); ensurePage("crm");
  const c = state.complaints.find((x) => x.id === id);
  if (!c) throw new Error("Complaint not found.");
  c.status = status; persist(); return { ...c };
}
async function getFeedback() { await delay(); ensurePage("crm"); return [...state.feedback]; }
async function createFeedback(body) {
  await delay(); ensurePage("crm");
  if (!body?.name) throw new Error("Guest name is required.");
  const f = { id: uid(), name: body.name, room: body.room || "", rating: Number(body.rating) || 5, comment: body.comment || "", date: today() };
  state.feedback.unshift(f); persist(); return { ...f };
}

/* admin */
async function getUsers() {
  await delay(); ensurePage("admin");
  return state.users.map(({ password, ...u }) => u);
}
async function createUser(body) {
  await delay();
  const user = ensurePage("admin");
  ensureRole("superadmin");
  const { name, username, password, role, hotel, active } = body || {};
  if (!name || !username || !password || !role) throw new Error("name, username, password, and role are required.");
  if (state.users.some((u) => u.username === username)) throw new Error("Username already exists.");
  const created = { id: "U" + uid(), name, username, password, role, hotel: hotel || "Staymitra Delhi", active: active !== false, lastLogin: null };
  state.users.unshift(created);
  logActivity(user.username, `Created user "${username}" (${role})`, "info");
  persist();
  const { password: _pw, ...safe } = created;
  return safe;
}
async function updateUser(id, patch) {
  await delay();
  const user = ensurePage("admin");
  ensureRole("superadmin");
  const target = state.users.find((u) => u.id === id);
  if (!target) throw new Error("User not found.");
  const { password, ...rest } = patch || {};
  Object.assign(target, rest);
  if (password) target.password = password;
  logActivity(user.username, `Updated user "${target.username}"`, "info");
  persist();
  const { password: _pw, ...safe } = target;
  return safe;
}
async function getLogs() {
  await delay(); ensurePage("admin");
  return state.activityLog.slice(0, 100);
}

/* reports */
async function getDashboard() {
  await delay();
  currentUser();
  const rooms = state.rooms, bookings = state.bookings, guests = state.guests;
  const occupied = rooms.filter((r) => r.status === "Occupied").length;
  const available = rooms.filter((r) => r.status === "Available").length;
  const inHouse = bookings.filter((b) => b.status === "Checked In");
  const expectedToday = bookings.filter((b) => b.status === "Expected" && b.checkin === today());
  const dueToday = bookings.filter((b) => b.checkout === today() && b.status === "Checked In");
  const paid = bookings.filter((b) => b.paid);
  return {
    totalRooms: rooms.length, occupied, available,
    occupancyPct: rooms.length ? Math.round((occupied / rooms.length) * 100) : 0,
    inHouseCount: inHouse.length, inHousePax: inHouse.reduce((s, b) => s + b.pax, 0),
    expectedTodayCount: expectedToday.length, dueTodayCount: dueToday.length,
    revenue: paid.reduce((s, b) => s + b.total, 0),
    pending: bookings.filter((b) => !b.paid && b.status !== "Cancelled").reduce((s, b) => s + b.balance, 0),
    gst: paid.reduce((s, b) => s + b.gst, 0),
    vipGuests: guests.filter((g) => g.vip).length,
    blacklistedGuests: guests.filter((g) => g.blacklisted).length,
  };
}
async function getFullReport() {
  await delay();
  ensurePage("reports");
  const bookings = state.bookings, rooms = state.rooms;
  const paid = bookings.filter((b) => b.paid);
  const revenue = paid.reduce((s, b) => s + b.total, 0);
  const gst = paid.reduce((s, b) => s + b.gst, 0);
  const occ = rooms.length ? Math.round((rooms.filter((r) => r.status === "Occupied").length / rooms.length) * 100) : 0;
  const adr = paid.length ? Math.round(paid.reduce((s, b) => s + b.price, 0) / paid.length) : 0;
  const revpar = rooms.length ? Math.round(revenue / rooms.length) : 0;
  const byType = {}; for (const b of paid) byType[b.roomType] = (byType[b.roomType] || 0) + b.total;
  const bySource = {}; for (const b of bookings) bySource[b.source] = (bySource[b.source] || 0) + 1;
  const byStatus = {}; for (const b of bookings) byStatus[b.status] = (byStatus[b.status] || 0) + 1;
  return { revenue, gst, occupancyPct: occ, adr, revpar, byType, bySource, byStatus };
}

/* ai concierge — demo mode, answers from local data only, no external API call */
async function askConcierge(messages) {
  await delay(500);
  ensurePage("ai");
  const rooms = state.rooms, bookings = state.bookings, guests = state.guests;
  const paid = bookings.filter((b) => b.paid);
  const ctx = {
    occupied: rooms.filter((r) => r.status === "Occupied").length,
    totalRooms: rooms.length,
    available: rooms.filter((r) => r.status === "Available").length,
    checkedIn: bookings.filter((b) => b.status === "Checked In").length,
    expected: bookings.filter((b) => b.status === "Expected").length,
    vipGuests: guests.filter((g) => g.vip).length,
    revenue: paid.reduce((s, b) => s + b.total, 0),
    pendingRevenue: bookings.filter((b) => !b.paid && b.status !== "Cancelled").reduce((s, b) => s + b.balance, 0),
  };
  const last = messages[messages.length - 1]?.content || "";
  const occPct = ctx.totalRooms ? Math.round((ctx.occupied / ctx.totalRooms) * 100) : 0;
  const reply =
    `(Demo mode — this reply is generated from local sample data, no AI service is connected)\n\n` +
    `Right now the property is at ${occPct}% occupancy — ${ctx.occupied} of ${ctx.totalRooms} rooms occupied, ${ctx.available} available. ` +
    `${ctx.checkedIn} guests are checked in and ${ctx.expected} more are expected. Revenue collected so far is ₹${ctx.revenue.toLocaleString("en-IN")}, ` +
    `with ₹${ctx.pendingRevenue.toLocaleString("en-IN")} still pending. You have ${ctx.vipGuests} VIP guest(s) on file.\n\n` +
    `You asked: "${String(last).slice(0, 200)}" — connect a real ANTHROPIC_API_KEY on the backend to get grounded, conversational answers here.`;
  return { reply };
}

export const api = {
  login, me, logout,
  getRooms, updateRoom,
  getBookings, createBooking, setBookingStatus, collectPayment,
  getGuests, createGuest, updateGuest,
  getBillingSummary,
  getStaff, createStaff, updateStaff,
  getTasks, createTask, updateTask, deleteTask,
  getLostFound, createLostFound, updateLostFound,
  getLaundry, createLaundry, updateLaundry,
  resolveRoom,
  getOrders, createOrder, updateOrderStatus,
  getComplaints, createComplaint, updateComplaint,
  getFeedback, createFeedback,
  getUsers, createUser, updateUser, getLogs,
  getDashboard, getFullReport,
  askConcierge,
};
