const firebaseConfig = {
  apiKey: "AIzaSyAOeR4jByEGe3xr9kCQa2M0ysLHrtm8i9s",
  authDomain: "jnb-investments-group.firebaseapp.com",
  projectId: "jnb-investments-group",
  storageBucket: "jnb-investments-group.firebasestorage.app",
  messagingSenderId: "927199769371",
  appId: "1:927199769371:web:c53c4bda2cdeb5bb53d9be",
  measurementId: "G-23XYDPPXF3"
};

const FIRESTORE_DB_ID = 'jnbinvestmentsgroupinc';

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
function getNamedFirestore() {
  try {
    return firebase.firestore(firebase.app(), FIRESTORE_DB_ID);
  } catch (firstError) {
    try {
      return firebase.firestore(FIRESTORE_DB_ID);
    } catch (secondError) {
      console.warn('Named Firestore init fell back to default database:', secondError);
      return firebase.firestore();
    }
  }
}
const db = getNamedFirestore();

const TENANT_ID = "jnb_platform";
const CORE_ROOT = `tenants/${TENANT_ID}/logistics/core`;

const state = {
  user: null,
  userDoc: null,
  brokerDoc: null,
  brokerTeamDoc: null,
  brokerId: null,
  loads: [],
  dispatches: [],
  invoices: [],
  carriers: [],
  shippers: [],
  claims: [],
  publicRequests: []
};

const $ = (id) => document.getElementById(id);
const els = {
  app: $("app"),
  sidebar: $("sidebar"),
  mobileMenuBtn: $("mobileMenuBtn"),
  collapseBtn: $("collapseBtn"),
  logoutBtn: $("logoutBtn"),
  userName: $("userName"),
  userRole: $("userRole"),
  userAvatar: $("userAvatar"),
  tenantPill: $("tenantPill"),
  localTime: $("localTime"),
  globalSearch: $("globalSearch"),
  quickCreateBtn: $("quickCreateBtn"),
  openCmd: $("openCmd"),
  cmdModal: $("cmdModal"),
  cmdInput: $("cmdInput"),
  cmdList: $("cmdList"),
  activeLoadsValue: $("activeLoadsValue"),
  activeLoadsSub: $("activeLoadsSub"),
  checkInsDueValue: $("checkInsDueValue"),
  checkInsDueSub: $("checkInsDueSub"),
  openInvoicesValue: $("openInvoicesValue"),
  openInvoicesSub: $("openInvoicesSub"),
  exceptionsValue: $("exceptionsValue"),
  exceptionsSub: $("exceptionsSub"),
  opsSnapshotText: $("opsSnapshotText"),
  carrierCountValue: $("carrierCountValue"),
  shipperCountValue: $("shipperCountValue"),
  brokerCompanyValue: $("brokerCompanyValue"),
  brokerStatusValue: $("brokerStatusValue"),
  recentActivityList: $("recentActivityList"),
  toastWrap: $("toastWrap")
};

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "broker-login.html";
    return;
  }

  try {
    state.user = user;
    await bootDashboard();
  } catch (error) {
    console.error("Broker dashboard boot error:", error);
    showToast("Unable to load broker dashboard.", "error");
  }
});

async function loadResolvedProfileCompat() {
  const userRef = db.collection("users").doc(state.user.uid);
  const registryRef = db.collection("tenants").doc(TENANT_ID).collection("auth_registry").doc(state.user.uid);
  const [userSnap, registrySnap] = await Promise.all([userRef.get(), registryRef.get()]);

  if (!userSnap.exists && !registrySnap.exists) {
    throw new Error("User profile not found.");
  }

  const userData = userSnap.exists ? userSnap.data() : {};
  const registryData = registrySnap.exists ? registrySnap.data() : {};
  const fullName = userData.fullName || registryData.fullName || userData.displayName || state.user.displayName || "";
  const nameParts = String(fullName).trim().split(/\s+/).filter(Boolean);
  const role = String(userData.role || registryData.role || userData.accountRole || registryData.accountRole || userData.userRole || "").trim().toUpperCase();
  const brokerId = userData.brokerId || registryData.brokerId || userData.businessId || registryData.businessId || userData.preparerFirmId || userData.preparedFirmID || "";
  const resolved = {
    ...registryData,
    ...userData,
    uid: state.user.uid,
    email: String(userData.email || registryData.email || state.user.email || "").toLowerCase(),
    fullName,
    firstName: userData.firstName || nameParts[0] || "",
    lastName: userData.lastName || nameParts.slice(1).join(" "),
    displayName: userData.displayName || fullName || state.user.displayName || "",
    role,
    brokerId,
    businessId: userData.businessId || registryData.businessId || brokerId,
    defaultDashboard: userData.defaultDashboard || registryData.defaultDashboard || "broker-dashboard.html",
    status: String(userData.status || registryData.status || "ACTIVE").trim().toUpperCase()
  };

  await Promise.all([
    userRef.set({ ...resolved, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }),
    registryRef.set({
      uid: resolved.uid,
      email: resolved.email,
      fullName: resolved.fullName,
      role: resolved.role,
      brokerId: resolved.brokerId || "",
      businessId: resolved.businessId || "",
      status: resolved.status,
      defaultDashboard: resolved.defaultDashboard,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true })
  ]);

  return resolved;
}
async function bootDashboard() {
  state.userDoc = await loadResolvedProfileCompat();
  state.brokerId = state.userDoc.brokerId || state.userDoc.businessId || null;
  if (!state.brokerId) throw new Error("No broker is linked to this account.");

  const brokerSnap = await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}`).get();
  if (!brokerSnap.exists) throw new Error("Broker record not found.");

  state.brokerDoc = brokerSnap.data();
  await loadBrokerTeamDoc();
  paintHeader();
  bindUI();
  startClock();
  await refreshDashboard();
}

async function loadBrokerTeamDoc() {
  try {
    const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/team`).where("userId", "==", state.user.uid).limit(1).get();
    if (!snap.empty) state.brokerTeamDoc = snap.docs[0].data();
  } catch (error) {
    console.warn("Broker team lookup failed:", error);
  }
}

function paintHeader() {
  const displayName =
    state.brokerTeamDoc?.fullName ||
    state.userDoc?.displayName ||
    state.userDoc?.fullName ||
    [state.userDoc?.firstName, state.userDoc?.lastName].filter(Boolean).join(" ") ||
    state.userDoc?.email ||
    "Broker User";

  const role = state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER";
  const brokerName = state.brokerDoc?.companyName || state.brokerDoc?.dbaName || "Brokerage OS";

  setText(els.userName, displayName);
  setText(els.userRole, String(role).replaceAll("_", " "));
  setText(els.userAvatar, initials(displayName));
  setText(els.tenantPill, `Tenant: ${brokerName}`);
}

function bindUI() {
  els.logoutBtn?.addEventListener("click", handleLogout);
  els.mobileMenuBtn?.addEventListener("click", () => els.sidebar.classList.toggle("open"));
  els.collapseBtn?.addEventListener("click", () => els.app.classList.toggle("collapsed"));
  els.quickCreateBtn?.addEventListener("click", () => openModal(els.cmdModal));
  els.openCmd?.addEventListener("click", () => openModal(els.cmdModal));
  els.cmdInput?.addEventListener("input", renderCommands);

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target?.dataset?.close === "true") closeModal(els.cmdModal);
    if (target?.dataset?.cmdHref) window.location.href = target.dataset.cmdHref;
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openModal(els.cmdModal);
      els.cmdInput?.focus();
    }
    if (event.key === "Escape") closeModal(els.cmdModal);
  });
}

async function refreshDashboard() {
  await Promise.all([
    loadLoads(),
    loadDispatches(),
    loadInvoices(),
    loadClaims(),
    loadShippers(),
    loadCarriers(),
    loadPublicRequests()
  ]);

  renderDashboard();
}

async function loadLoads() {
  const snap = await db.collection(`${CORE_ROOT}/loads`).where("brokerId", "==", state.brokerId).limit(300).get();
  state.loads = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadDispatches() {
  const snap = await db.collection(`${CORE_ROOT}/dispatch`).where("brokerId", "==", state.brokerId).limit(300).get();
  state.dispatches = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadInvoices() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/invoices`).limit(300).get();
  state.invoices = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadClaims() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/claims`).limit(200).get();
  state.claims = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadShippers() {
  const snap = await db.collection(`${CORE_ROOT}/shippers`).where("brokerId", "==", state.brokerId).limit(200).get();
  state.shippers = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadCarriers() {
  const linkedSnap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/carriers`).limit(200).get();
  state.carriers = linkedSnap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

async function loadPublicRequests() {
  const snap = await db.collection(`${CORE_ROOT}/public_requests`).limit(100).get();
  state.publicRequests = snap.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
}

function renderDashboard() {
  const activeLoads = state.loads.filter((row) => !["DELIVERED", "COMPLETED", "CANCELLED"].includes(normalizeStatus(row.status)));
  const checkInsDue = state.dispatches.filter((row) => ["CHECK_CALL_DUE", "LATE", "DELAYED", "ISSUE"].includes(normalizeStatus(row.status)));
  const openInvoices = state.invoices.filter((row) => !["PAID", "CLOSED"].includes(normalizeStatus(row.status)));
  const openInvoiceAmount = openInvoices.reduce((sum, row) => sum + Number(row.balanceAmount || row.totalAmount || row.amountDue || 0), 0);
  const exceptions = state.claims.filter((row) => !["CLOSED", "DENIED", "SETTLED"].includes(normalizeStatus(row.status))).length +
    state.dispatches.filter((row) => ["LATE", "DELAYED", "ISSUE"].includes(normalizeStatus(row.status))).length;

  setText(els.activeLoadsValue, String(activeLoads.length));
  setText(els.activeLoadsSub, `${state.loads.length} total loads in this broker workspace`);
  setText(els.checkInsDueValue, String(checkInsDue.length));
  setText(els.checkInsDueSub, `${state.dispatches.length} dispatch records currently loaded`);
  setText(els.openInvoicesValue, money(openInvoiceAmount));
  setText(els.openInvoicesSub, `${openInvoices.length} open invoice(s)`);
  setText(els.exceptionsValue, String(exceptions));
  setText(els.exceptionsSub, `${state.claims.length} claim record(s) and dispatch issues`);

  setText(
    els.opsSnapshotText,
    `${activeLoads.length} active load(s), ${state.carriers.length} linked carrier(s), ${state.shippers.length} shipper account(s), and ${state.publicRequests.length} website request(s) are visible from this broker dashboard.`
  );
  setText(els.carrierCountValue, String(state.carriers.length));
  setText(els.shipperCountValue, String(state.shippers.length));
  setText(els.brokerCompanyValue, state.brokerDoc?.companyName || state.brokerDoc?.dbaName || state.brokerId);
  setText(els.brokerStatusValue, `Status: ${state.brokerDoc?.status || "ACTIVE"}`);

  renderRecentActivity();
  renderCommands();
}

function renderRecentActivity() {
  if (!els.recentActivityList) return;
  const recent = [
    ...state.loads.slice(0, 4).map((row) => ({
      title: `Load ${row.loadId || row.id}`,
      body: `Status: ${row.status || "Unknown"} | Lane: ${row.originCity || ""} -> ${row.destinationCity || ""}`.trim()
    })),
    ...state.publicRequests.slice(0, 3).map((row) => ({
      title: `Website Request ${row.requestType || row.type || row.id}`,
      body: `Status: ${row.status || "NEW"} | Page: ${row.page || "website"}`
    })),
    ...state.invoices.slice(0, 3).map((row) => ({
      title: `Invoice ${row.invoiceNumber || row.id}`,
      body: `Status: ${row.status || "OPEN"} | Balance: ${money(row.balanceAmount || row.totalAmount || row.amountDue || 0)}`
    }))
  ].slice(0, 8);

  els.recentActivityList.innerHTML = recent.length
    ? recent.map((item) => `
      <div class="card" style="padding:12px; border-radius:14px;">
        <div style="font-weight:700;">${escapeHtml(item.title)}</div>
        <div class="tmuted" style="font-size:12px; margin-top:6px;">${escapeHtml(item.body)}</div>
      </div>
    `).join("")
    : `<div class="tmuted" style="font-size:13px;">No recent activity found.</div>`;
}

function renderCommands() {
  if (!els.cmdList) return;
  const q = String(els.cmdInput?.value || "").trim().toLowerCase();
  const commands = [
    { label: "Open Loads", href: "loads.html" },
    { label: "Open Tracking", href: "tracking.html" },
    { label: "Open Documents", href: "documents.html" },
    { label: "Open Shippers", href: "shippers.html" },
    { label: "Open Carriers", href: "carriers.html" },
    { label: "Open Invoices", href: "invoices.html" },
    { label: "Open Payables", href: "payables.html" },
    { label: "Open Reports", href: "reports.html" }
  ].filter((item) => !q || item.label.toLowerCase().includes(q));

  els.cmdList.innerHTML = commands.map((item) => `
    <button class="navItem" data-cmd-href="${item.href}" style="width:100%; text-align:left; border:none; background:transparent;">
      <span>${item.label}</span>
    </button>
  `).join("");
}

async function handleLogout() {
  try {
    await auth.signOut();
    window.location.href = "broker-login.html";
  } catch {
    showToast("Logout failed.", "error");
  }
}

function startClock() {
  updateClock();
  setInterval(updateClock, 1000);
}

function updateClock() {
  setText(els.localTime, new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date()));
}

function openModal(modal) {
  modal?.classList.remove("hidden");
}

function closeModal(modal) {
  modal?.classList.add("hidden");
}

function normalizeStatus(status) {
  return String(status || "").trim().toUpperCase();
}

function initials(name) {
  return String(name || "BU")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "BU";
}

function setText(el, value) {
  if (el) el.textContent = value ?? "";
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value || 0));
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  }[char]));
}

function showToast(message, type = "info") {
  if (!els.toastWrap) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  els.toastWrap.appendChild(toast);
  setTimeout(() => toast.remove(), 2400);
}



