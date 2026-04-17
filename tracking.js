/* =========================
   J&B Brokerage OS — Tracking
   ========================= */

const firebaseConfig = {
  apiKey: "AIzaSyAOeR4jByEGe3xr9kCQa2M0ysLHrtm8i9s",
  authDomain: "jnb-investments-group.firebaseapp.com",
  projectId: "jnb-investments-group",
  storageBucket: "jnb-investments-group.firebasestorage.app",
  messagingSenderId: "927199769371",
  appId: "1:927199769371:web:c53c4bda2cdeb5bb53d9be",
  measurementId: "G-23XYDPPXF3"
};

const FIRESTORE_DB_ID = "jnbinvestmentsgroupinc";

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
const LOADS_COLLECTION = `${CORE_ROOT}/loads`;
const DISPATCH_COLLECTION = `${CORE_ROOT}/dispatch`;

const CHECKIN_DUE_MINUTES = 240;
const CHECKIN_LATE_MINUTES = 360;

const state = {
  user: null,
  userDoc: null,
  brokerDoc: null,
  brokerTeamDoc: null,
  brokerId: null,
  rows: [],
  filteredRows: [],
  selectedRow: null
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
  newTrackingBtn: $("newTrackingBtn"),

  q: $("q"),
  status: $("status"),
  mode: $("mode"),
  risk: $("risk"),
  due: $("due"),
  resetBtn: $("resetBtn"),

  countBadge: $("countBadge"),
  rowsBadge: $("rowsBadge"),
  kpiActive: $("kpiActive"),
  kpiDue: $("kpiDue"),
  kpiLate: $("kpiLate"),
  kpiHigh: $("kpiHigh"),

  tbody: $("tbody"),

  profileEmpty: $("profileEmpty"),
  profile: $("profile"),
  pAvatar: $("pAvatar"),
  pName: $("pName"),
  pMeta: $("pMeta"),
  pCarrier: $("pCarrier"),
  pShipper: $("pShipper"),
  pStatus: $("pStatus"),
  pMode: $("pMode"),
  pEta: $("pEta"),
  pNext: $("pNext"),
  pRisk: $("pRisk"),
  pLatest: $("pLatest"),
  pTimeline: $("pTimeline"),
  checkinBtn: $("checkinBtn"),
  openDrawerBtn: $("openDrawerBtn"),

  newTrackingModal: $("newTrackingModal"),
  nt_loadId: $("nt_loadId"),
  nt_mode: $("nt_mode"),
  nt_status: $("nt_status"),
  nt_carrier: $("nt_carrier"),
  nt_shipper: $("nt_shipper"),
  nt_origin: $("nt_origin"),
  nt_dest: $("nt_dest"),
  nt_eta: $("nt_eta"),
  nt_risk: $("nt_risk"),
  nt_cadence: $("nt_cadence"),
  nt_pro: $("nt_pro"),
  saveTrackingBtn: $("saveTrackingBtn"),

  checkinModal: $("checkinModal"),
  ci_city: $("ci_city"),
  ci_state: $("ci_state"),
  ci_eta: $("ci_eta"),
  ci_event: $("ci_event"),
  ci_status: $("ci_status"),
  ci_note: $("ci_note"),
  saveCheckinBtn: $("saveCheckinBtn"),

  drawer: $("drawer"),
  drawerTitle: $("drawerTitle"),
  drawerContent: $("drawerContent"),

  toastWrap: $("toastWrap")
};

auth.onAuthStateChanged(async (user) => {
  try {
    if (!user) {
      window.location.href = "broker-login.html";
      return;
    }

    state.user = user;
    await bootTrackingPage();
  } catch (error) {
    console.error("Tracking boot error:", error);
    showToast("Failed to load tracking page.", "error");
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
async function bootTrackingPage() {
  const userSnap = await db.collection("users").doc(state.user.uid).get();
  if (!userSnap.exists) {
    showToast("User profile not found.", "error");
    return;
  }

  state.userDoc = userSnap.data();
  state.brokerId = state.userDoc.brokerId || state.userDoc.businessId || null;

  if (!state.brokerId) {
    showToast("No brokerId found on user.", "error");
    return;
  }

  const brokerSnap = await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}`).get();
  if (!brokerSnap.exists) {
    showToast("Broker profile not found.", "error");
    return;
  }
  state.brokerDoc = brokerSnap.data();

  await loadBrokerTeamDoc();
  paintHeader();
  bindUI();
  startClock();
  await loadTrackingRows();
}

async function loadBrokerTeamDoc() {
  try {
    const teamSnap = await db
      .collection(`${CORE_ROOT}/brokers/${state.brokerId}/team`)
      .where("userId", "==", state.user.uid)
      .limit(1)
      .get();

    if (!teamSnap.empty) {
      state.brokerTeamDoc = teamSnap.docs[0].data();
    }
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

  const role =
    state.brokerTeamDoc?.role ||
    state.userDoc?.role ||
    "BROKER_USER";

  const brokerName =
    state.brokerDoc?.companyName ||
    state.brokerDoc?.dbaName ||
    "Brokerage OS";

  setText(els.userName, displayName);
  setText(els.userRole, String(role).replaceAll("_", " "));
  setText(els.userAvatar, getInitials(displayName));
  setText(els.tenantPill, `Tenant: ${brokerName}`);
}

function bindUI() {
  els.logoutBtn?.addEventListener("click", handleLogout);
  els.mobileMenuBtn?.addEventListener("click", () => els.sidebar.classList.toggle("open"));
  els.collapseBtn?.addEventListener("click", () => els.app.classList.toggle("collapsed"));

  els.newTrackingBtn?.addEventListener("click", () => els.newTrackingModal.classList.remove("hidden"));
  els.saveTrackingBtn?.addEventListener("click", createTrackingForLoad);

  els.checkinBtn?.addEventListener("click", () => {
    if (!state.selectedRow) return;
    els.checkinModal.classList.remove("hidden");
  });

  els.openDrawerBtn?.addEventListener("click", openDrawer);

  [els.globalSearch, els.q, els.status, els.mode, els.risk, els.due].forEach(el => {
    el?.addEventListener("input", applyFilters);
    el?.addEventListener("change", applyFilters);
  });

  els.resetBtn?.addEventListener("click", resetFilters);
  els.saveCheckinBtn?.addEventListener("click", saveCheckin);

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (target?.dataset?.close === "true") {
      closeModal(els.newTrackingModal);
      closeModal(els.checkinModal);
      closeModal(els.drawer);
    }

    const selectId = target?.closest?.("[data-select-dispatch-id]")?.dataset?.selectDispatchId;
    if (selectId) {
      selectRowByDispatchId(selectId);
    }
  });
}

async function handleLogout() {
  try {
    await auth.signOut();
      window.location.href = "broker-login.html";
  } catch (error) {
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

async function loadTrackingRows() {
  try {
    const dispatchSnap = await db
      .collection(DISPATCH_COLLECTION)
      .where("brokerId", "==", state.brokerId)
      .orderBy("updatedAt", "desc")
      .limit(200)
      .get();

    const dispatchDocs = dispatchSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    const loadIds = [...new Set(dispatchDocs.map(item => item.loadId).filter(Boolean))];
    const loadMap = {};

    await Promise.all(loadIds.map(async (loadId) => {
      try {
        const snap = await db.collection(LOADS_COLLECTION).doc(loadId).get();
        if (snap.exists) {
          loadMap[loadId] = { id: snap.id, ...snap.data() };
        }
      } catch (error) {
        console.warn("Load lookup failed:", loadId, error);
      }
    }));

    const rows = await Promise.all(dispatchDocs.map(async (dispatchDoc) => {
      const trackingSummary = await getLatestTrackingSummary(dispatchDoc.id);
      const latestCheckin = await getLatestCheckin(dispatchDoc.id);
      const timeline = await getDispatchTimeline(dispatchDoc.id, 6);
      const exceptions = await getOpenExceptions(dispatchDoc.id);

      const load = loadMap[dispatchDoc.loadId] || null;
      const etaDate = trackingSummary?.etaAt || latestCheckin?.etaAt || dispatchDoc.deliveryPlan?.date || load?.delivery?.date || null;
      const riskLevel = getDerivedRisk(dispatchDoc, load, trackingSummary, latestCheckin, exceptions);
      const dueState = getDueState(latestCheckin?.createdAt || trackingSummary?.lastUpdated);

      return {
        dispatchId: dispatchDoc.id,
        loadId: dispatchDoc.loadId || "",
        dispatch: dispatchDoc,
        load,
        trackingSummary,
        latestCheckin,
        timeline,
        exceptions,
        riskLevel,
        dueState,
        etaDate
      };
    }));

    state.rows = rows;
    applyFilters();
  } catch (error) {
    console.error("Failed to load tracking rows:", error);
    showToast("Failed to load tracking data. A Firestore index may be needed.", "error");
  }
}

async function getLatestTrackingSummary(dispatchId) {
  try {
    const snap = await db
      .collection(`${DISPATCH_COLLECTION}/${dispatchId}/tracking_summary`)
      .orderBy("lastUpdated", "desc")
      .limit(1)
      .get();

    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  } catch (error) {
    return null;
  }
}

async function getLatestCheckin(dispatchId) {
  try {
    const snap = await db
      .collection(`${DISPATCH_COLLECTION}/${dispatchId}/check_calls`)
      .orderBy("createdAt", "desc")
      .limit(1)
      .get();

    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() };
  } catch (error) {
    return null;
  }
}

async function getDispatchTimeline(dispatchId, limit = 10) {
  try {
    const snap = await db
      .collection(`${DISPATCH_COLLECTION}/${dispatchId}/timeline`)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
}

async function getOpenExceptions(dispatchId) {
  try {
    const snap = await db
      .collection(`${DISPATCH_COLLECTION}/${dispatchId}/exceptions`)
      .limit(20)
      .get();

    return snap.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(item => ["OPEN", "ACTIVE", "PENDING", "ESCALATED"].includes(normalizeStatus(item.status)));
  } catch (error) {
    return [];
  }
}

function applyFilters() {
  const q = lower(els.q?.value || els.globalSearch?.value);
  const status = lower(els.status?.value);
  const mode = lower(els.mode?.value);
  const risk = lower(els.risk?.value);
  const due = lower(els.due?.value);

  state.filteredRows = state.rows.filter(row => {
    const load = row.load || {};
    const dispatch = row.dispatch || {};

    const haystack = [
      row.loadId,
      load.referenceNumber,
      load.shipperName,
      load.carrierName,
      dispatch.carrierId,
      load.pickup?.city,
      load.pickup?.state,
      load.delivery?.city,
      load.delivery?.state,
      row.latestCheckin?.statusNote,
      row.latestCheckin?.locationNote,
      row.trackingSummary?.status
    ].join(" ").toLowerCase();

    if (q && !haystack.includes(q)) return false;

    const rowStatus = normalizeStatus(row.latestCheckin?.status || row.trackingSummary?.status || dispatch.status || load.status);
    if (status && lower(rowStatus) !== status) return false;

    const rowMode = normalizeStatus(load.equipmentType || dispatch.serviceType || load.mode);
    if (mode && lower(rowMode) !== mode) return false;

    if (risk && lower(row.riskLevel) !== risk) return false;
    if (due && lower(row.dueState) !== due) return false;

    return true;
  });

  renderTable();
  renderKPIs();
  updateBadges();

  if (state.selectedRow) {
    const fresh = state.filteredRows.find(row => row.dispatchId === state.selectedRow.dispatchId);
    if (fresh) {
      state.selectedRow = fresh;
      renderProfile(fresh);
    } else {
      clearProfile();
    }
  }
}

function renderTable() {
  if (!state.filteredRows.length) {
    els.tbody.innerHTML = `<tr><td colspan="8" class="tmuted" style="padding:16px;">No tracking rows found.</td></tr>`;
    return;
  }

  els.tbody.innerHTML = state.filteredRows.map(row => {
    const load = row.load || {};
    const dispatch = row.dispatch || {};
    const status = normalizeStatus(row.latestCheckin?.status || row.trackingSummary?.status || dispatch.status || load.status || "IN_TRANSIT");
    const route = `${escapeHtml(load.pickup?.city || dispatch.pickupPlan?.city || "—")}, ${escapeHtml(load.pickup?.state || dispatch.pickupPlan?.state || "")} ? ${escapeHtml(load.delivery?.city || dispatch.deliveryPlan?.city || "—")}, ${escapeHtml(load.delivery?.state || dispatch.deliveryPlan?.state || "")}`;
    const mode = escapeHtml(load.equipmentType || dispatch.serviceType || "—");
    const eta = formatDateTime(row.etaDate);
    const checkin = badgeForDue(row.dueState);
    const risk = `<span class="badge">${escapeHtml(row.riskLevel)}</span>`;
    const updated = formatDateTime(row.latestCheckin?.createdAt || row.trackingSummary?.lastUpdated || dispatch.updatedAt);
    const ref = escapeHtml(load.loadId || row.loadId || dispatch.loadId || row.dispatchId);

    return `
      <tr data-select-dispatch-id="${row.dispatchId}" style="cursor:pointer;">
        <td>
          <strong>${ref}</strong>
          <div class="tmuted">${escapeHtml(load.referenceNumber || row.trackingSummary?.summaryId || row.dispatchId)}</div>
        </td>
        <td><span class="badge">${escapeHtml(status)}</span></td>
        <td>${mode}</td>
        <td>${route}</td>
        <td>${eta}</td>
        <td>${checkin}</td>
        <td>${risk}</td>
        <td>${updated}</td>
      </tr>
    `;
  }).join("");
}

function renderKPIs() {
  const active = state.filteredRows.filter(row => !["DELIVERED", "COMPLETED", "CLOSED"].includes(normalizeStatus(row.latestCheckin?.status || row.dispatch?.status || row.load?.status))).length;
  const due = state.filteredRows.filter(row => row.dueState === "DUE").length;
  const late = state.filteredRows.filter(row => row.dueState === "LATE").length;
  const high = state.filteredRows.filter(row => row.riskLevel === "HIGH").length;

  setText(els.kpiActive, String(active));
  setText(els.kpiDue, String(due));
  setText(els.kpiLate, String(late));
  setText(els.kpiHigh, String(high));
}

function updateBadges() {
  setText(els.countBadge, `${state.filteredRows.length} Loads`);
  setText(els.rowsBadge, `${state.filteredRows.length} Results`);
}

function selectRowByDispatchId(dispatchId) {
  const row = state.filteredRows.find(item => item.dispatchId === dispatchId) || state.rows.find(item => item.dispatchId === dispatchId);
  if (!row) return;
  state.selectedRow = row;
  renderProfile(row);
}

function renderProfile(row) {
  els.profileEmpty.classList.add("hidden");
  els.profile.classList.remove("hidden");
  els.checkinBtn.disabled = false;
  els.openDrawerBtn.disabled = false;

  const load = row.load || {};
  const dispatch = row.dispatch || {};

  setText(els.pAvatar, getInitials(load.loadId || row.loadId || "L"));
  setText(els.pName, load.loadId || row.loadId || row.dispatchId);
  setText(
    els.pMeta,
    `${load.pickup?.city || dispatch.pickupPlan?.city || "—"}, ${load.pickup?.state || dispatch.pickupPlan?.state || ""} ? ${load.delivery?.city || dispatch.deliveryPlan?.city || "—"}, ${load.delivery?.state || dispatch.deliveryPlan?.state || ""}`
  );
  setText(els.pCarrier, load.carrierName || dispatch.carrierId || "—");
  setText(els.pShipper, load.shipperName || dispatch.shipperId || "—");
  setText(els.pStatus, normalizeStatus(row.latestCheckin?.status || row.trackingSummary?.status || dispatch.status || load.status || "IN_TRANSIT"));
  setText(els.pMode, load.equipmentType || dispatch.serviceType || "—");
  setText(els.pEta, formatDateTime(row.etaDate));
  setText(els.pNext, describeNextCheckin(row.latestCheckin?.createdAt || row.trackingSummary?.lastUpdated));
  setText(els.pRisk, row.riskLevel);

  els.pLatest.innerHTML = row.latestCheckin
    ? `
      <div class="noteItem">
        <div class="noteTop">
          <strong>${escapeHtml(row.latestCheckin.type || row.latestCheckin.source || "Check-in")}</strong>
          <span class="tmuted" style="font-size:12px;">${formatDateTime(row.latestCheckin.createdAt)}</span>
        </div>
        <div class="noteBody">
          ${escapeHtml(row.latestCheckin.locationNote || `${row.latestCheckin.city || ""} ${row.latestCheckin.state || ""}` || "No location note")}<br/>
          ${escapeHtml(row.latestCheckin.statusNote || row.latestCheckin.etaNote || "No notes provided")}
        </div>
      </div>
    `
    : `<div class="tmuted">No check-ins yet.</div>`;

  els.pTimeline.innerHTML = row.timeline.length
    ? row.timeline.map(item => `
        <div class="noteItem">
          <div class="noteTop">
            <strong>${escapeHtml(item.type || "Timeline Event")}</strong>
            <span class="tmuted" style="font-size:12px;">${formatDateTime(item.createdAt)}</span>
          </div>
          <div class="noteBody">${escapeHtml(item.message || item.description || "—")}</div>
        </div>
      `).join("")
    : `<div class="tmuted">No timeline events yet.</div>`;
}

function clearProfile() {
  state.selectedRow = null;
  els.profileEmpty.classList.remove("hidden");
  els.profile.classList.add("hidden");
  els.checkinBtn.disabled = true;
  els.openDrawerBtn.disabled = true;
}

function openDrawer() {
  if (!state.selectedRow) return;

  const row = state.selectedRow;
  const load = row.load || {};
  const dispatch = row.dispatch || {};

  setText(els.drawerTitle, load.loadId || row.loadId || row.dispatchId);

  els.drawerContent.innerHTML = `
    <div class="card" style="padding:12px; border-radius:18px;">
      <div class="cardTitle">Overview</div>
      <div class="profileGrid" style="grid-template-columns: repeat(2,1fr); margin-top:12px;">
        <div class="profileItem"><div class="tmuted">Dispatch ID</div><div>${escapeHtml(row.dispatchId)}</div></div>
        <div class="profileItem"><div class="tmuted">Load ID</div><div>${escapeHtml(load.loadId || row.loadId || "—")}</div></div>
        <div class="profileItem"><div class="tmuted">Carrier</div><div>${escapeHtml(load.carrierName || dispatch.carrierId || "—")}</div></div>
        <div class="profileItem"><div class="tmuted">Shipper</div><div>${escapeHtml(load.shipperName || dispatch.shipperId || "—")}</div></div>
        <div class="profileItem"><div class="tmuted">Status</div><div>${escapeHtml(normalizeStatus(row.latestCheckin?.status || row.trackingSummary?.status || dispatch.status || load.status))}</div></div>
        <div class="profileItem"><div class="tmuted">Risk</div><div>${escapeHtml(row.riskLevel)}</div></div>
        <div class="profileItem"><div class="tmuted">ETA</div><div>${formatDateTime(row.etaDate)}</div></div>
        <div class="profileItem"><div class="tmuted">Next Check-in</div><div>${escapeHtml(describeNextCheckin(row.latestCheckin?.createdAt || row.trackingSummary?.lastUpdated))}</div></div>
      </div>
    </div>

    <div class="card" style="padding:12px; border-radius:18px; margin-top:12px;">
      <div class="cardTitle">Tracking Summary</div>
      <div class="profileGrid" style="grid-template-columns: repeat(2,1fr); margin-top:12px;">
        <div class="profileItem"><div class="tmuted">Last Lat</div><div>${escapeHtml(String(row.trackingSummary?.lastLat ?? "—"))}</div></div>
        <div class="profileItem"><div class="tmuted">Last Lng</div><div>${escapeHtml(String(row.trackingSummary?.lastLng ?? "—"))}</div></div>
        <div class="profileItem"><div class="tmuted">Delay Minutes</div><div>${escapeHtml(String(row.trackingSummary?.delayMinutes ?? 0))}</div></div>
        <div class="profileItem"><div class="tmuted">On Time</div><div>${row.trackingSummary?.onTime === false ? "No" : "Yes"}</div></div>
      </div>
    </div>

    <div class="card" style="padding:12px; border-radius:18px; margin-top:12px;">
      <div class="cardTitle">Open Exceptions</div>
      <div class="noteList" style="margin-top:12px;">
        ${row.exceptions.length ? row.exceptions.map(item => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(item.type || "Exception")}</strong>
              <span class="badge">${escapeHtml(item.status || "OPEN")}</span>
            </div>
            <div class="noteBody">${escapeHtml(item.message || item.rootCause || "—")}</div>
          </div>
        `).join("") : `<div class="tmuted">No open exceptions.</div>`}
      </div>
    </div>
  `;

  els.drawer.classList.remove("hidden");
}

async function createTrackingForLoad() {
  try {
    const loadId = (els.nt_loadId.value || "").trim();
    if (!loadId) throw new Error("Load ID is required.");

    const loadSnap = await db.collection(LOADS_COLLECTION).doc(loadId).get();
    if (!loadSnap.exists) throw new Error("Load not found. Use the exact load document ID.");

    const load = { id: loadSnap.id, ...loadSnap.data() };
    if (load.brokerId !== state.brokerId) throw new Error("This load does not belong to your broker.");

    let dispatchId = load.dispatchId || "";
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();

    if (!dispatchId) {
      dispatchId = `DSP-${Date.now()}`;
      const dispatchRef = db.collection(DISPATCH_COLLECTION).doc(dispatchId);

      batch.set(dispatchRef, {
        dispatchId,
        loadId: load.id,
        brokerId: state.brokerId,
        carrierId: load.carrierId || "",
        driverId: load.driverId || "",
        unitId: load.unitId || "",
        shipperId: load.shipperId || "",
        dispatcherId: state.user.uid,
        status: els.nt_status.value || "IN_TRANSIT",
        serviceType: els.nt_mode.value || load.serviceType || "DRY_VAN",
        priority: load.priority || "MED",
        dispatchMode: "BROKER",
        pickupPlan: {
          city: load.pickup?.city || extractCityState(els.nt_origin.value).city,
          state: load.pickup?.state || extractCityState(els.nt_origin.value).state,
          date: load.pickup?.date || null
        },
        deliveryPlan: {
          city: load.delivery?.city || extractCityState(els.nt_dest.value).city,
          state: load.delivery?.state || extractCityState(els.nt_dest.value).state,
          date: load.delivery?.date || null
        },
        communication: {},
        serviceMetrics: {},
        createdAt: now,
        updatedAt: now,
        createdBy: state.user.uid,
        updatedBy: state.user.uid
      });

      batch.set(db.collection(LOADS_COLLECTION).doc(load.id), {
        dispatchId,
        status: els.nt_status.value || "IN_TRANSIT",
        updatedAt: now,
        updatedBy: state.user.uid
      }, { merge: true });

      batch.set(db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/dispatch_services`).doc(dispatchId), {
        masterDispatchId: dispatchId,
        dispatchId,
        loadId: load.id,
        brokerId: state.brokerId,
        status: els.nt_status.value || "IN_TRANSIT",
        priority: load.priority || "MED",
        createdAt: now,
        updatedAt: now
      }, { merge: true });

      batch.set(db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/dispatch_queue`).doc(`QUEUE-${Date.now()}`), {
        queueId: `QUEUE-${Date.now()}`,
        loadId: load.id,
        dispatchId,
        status: els.nt_status.value || "IN_TRANSIT",
        priority: load.priority || "MED",
        assignedTo: state.user.uid,
        assignedRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
        brokerId: state.brokerId,
        carrierId: load.carrierId || "",
        driverId: load.driverId || "",
        unitId: load.unitId || "",
        createdAt: now,
        updatedAt: now
      });
    }

    const etaTimestamp = parseDateTimeLocal(els.nt_eta.value);
    const trackingSummaryRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/tracking_summary`).doc("current");
    const checkinRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/check_calls`).doc();
    const timelineRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/timeline`).doc();
    const loadTimelineRef = db.collection(`${LOADS_COLLECTION}/${load.id}/timeline`).doc();

    batch.set(trackingSummaryRef, {
      summaryId: "current",
      lastLocation: null,
      lastLat: null,
      lastLng: null,
      lastUpdated: now,
      speed: 0,
      heading: 0,
      status: els.nt_status.value || "IN_TRANSIT",
      etaToPickupMinutes: 0,
      etaToDeliveryMinutes: 0,
      delayMinutes: 0,
      onTime: true,
      source: "manual_create",
      etaAt: etaTimestamp || null,
      cadenceHours: Number(els.nt_cadence.value || 4),
      riskLevel: els.nt_risk.value || "MED",
      proNumber: (els.nt_pro.value || "").trim()
    }, { merge: true });

    batch.set(checkinRef, {
      checkCallId: checkinRef.id,
      source: "broker_manual_create",
      type: "TRACKING_STARTED",
      status: els.nt_status.value || "IN_TRANSIT",
      statusNote: "Tracking created by broker",
      locationNote: `${extractCityState(els.nt_origin.value).city || load.pickup?.city || ""}, ${extractCityState(els.nt_origin.value).state || load.pickup?.state || ""}`.trim(),
      etaNote: els.nt_eta.value || "",
      delayMinutes: 0,
      driverId: load.driverId || "",
      carrierId: load.carrierId || "",
      unitId: load.unitId || "",
      loadId: load.id,
      locationGeo: null,
      attachments: [],
      city: extractCityState(els.nt_origin.value).city || load.pickup?.city || "",
      state: extractCityState(els.nt_origin.value).state || load.pickup?.state || "",
      etaAt: etaTimestamp || null,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    batch.set(timelineRef, {
      eventId: timelineRef.id,
      type: "TRACKING_CREATED",
      subType: "MANUAL",
      message: `Tracking started for load ${load.loadId || load.id}`,
      severity: "INFO",
      dispatchId,
      loadId: load.id,
      carrierId: load.carrierId || "",
      driverId: load.driverId || "",
      unitId: load.unitId || "",
      actorId: state.user.uid,
      actorRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    batch.set(loadTimelineRef, {
      type: "TRACKING_CREATED",
      subType: "MANUAL",
      message: `Tracking started on dispatch ${dispatchId}`,
      severity: "INFO",
      loadId: load.id,
      actorId: state.user.uid,
      actorRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    clearNewTrackingForm();
    closeModal(els.newTrackingModal);
    showToast("Tracking created successfully.", "success");
    await loadTrackingRows();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to create tracking.", "error");
  }
}

async function saveCheckin() {
  try {
    if (!state.selectedRow) throw new Error("Select a tracking row first.");

    const row = state.selectedRow;
    const dispatchId = row.dispatchId;
    const loadId = row.load?.id || row.loadId;
    const eventType = (els.ci_event.value || "CHECKIN").trim();
    const status = (els.ci_status.value || "IN_TRANSIT").trim();
    const city = (els.ci_city.value || "").trim();
    const stateCode = (els.ci_state.value || "").trim();
    const note = (els.ci_note.value || "").trim();
    const etaTimestamp = parseDateTimeLocal(els.ci_eta.value);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    const checkinRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/check_calls`).doc();
    const timelineRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/timeline`).doc();
    const trackingSummaryRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/tracking_summary`).doc("current");
    const dispatchRef = db.collection(DISPATCH_COLLECTION).doc(dispatchId);
    const loadRef = db.collection(LOADS_COLLECTION).doc(loadId);

    const statusNote = note || eventType.replaceAll("_", " ");

    batch.set(checkinRef, {
      checkCallId: checkinRef.id,
      source: "broker_checkin",
      type: eventType,
      status,
      statusNote,
      locationNote: [city, stateCode].filter(Boolean).join(", "),
      etaNote: etaTimestamp ? "ETA updated" : "",
      delayMinutes: eventType === "DELAY" ? 60 : 0,
      driverId: row.dispatch?.driverId || "",
      carrierId: row.dispatch?.carrierId || "",
      unitId: row.dispatch?.unitId || "",
      loadId,
      locationGeo: null,
      attachments: [],
      city,
      state: stateCode,
      etaAt: etaTimestamp || null,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    batch.set(timelineRef, {
      eventId: timelineRef.id,
      type: eventType,
      subType: status,
      message: note || `${eventType.replaceAll("_", " ")} update posted`,
      severity: eventType === "DELAY" || eventType === "BREAKDOWN" ? "WARN" : "INFO",
      dispatchId,
      loadId,
      carrierId: row.dispatch?.carrierId || "",
      driverId: row.dispatch?.driverId || "",
      unitId: row.dispatch?.unitId || "",
      actorId: state.user.uid,
      actorRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    batch.set(trackingSummaryRef, {
      summaryId: "current",
      lastUpdated: now,
      status,
      source: "broker_checkin",
      delayMinutes: eventType === "DELAY" ? 60 : 0,
      onTime: !(eventType === "DELAY" || eventType === "BREAKDOWN"),
      etaAt: etaTimestamp || row.trackingSummary?.etaAt || null,
      riskLevel: eventType === "BREAKDOWN" ? "HIGH" : row.riskLevel,
      lastCity: city,
      lastState: stateCode
    }, { merge: true });

    batch.set(dispatchRef, {
      status,
      updatedAt: now,
      updatedBy: state.user.uid
    }, { merge: true });

    batch.set(loadRef, {
      status,
      updatedAt: now,
      updatedBy: state.user.uid
    }, { merge: true });

    if (eventType === "DELAY" || eventType === "BREAKDOWN" || status === "EXCEPTION") {
      const exceptionRef = db.collection(`${DISPATCH_COLLECTION}/${dispatchId}/exceptions`).doc();
      batch.set(exceptionRef, {
        exceptionId: exceptionRef.id,
        type: eventType,
        severity: eventType === "BREAKDOWN" ? "HIGH" : "MED",
        status: "OPEN",
        message: note || `${eventType.replaceAll("_", " ")} reported`,
        rootCause: note || "",
        dispatchId,
        loadId,
        carrierId: row.dispatch?.carrierId || "",
        driverId: row.dispatch?.driverId || "",
        unitId: row.dispatch?.unitId || "",
        impactMinutes: eventType === "DELAY" ? 60 : 180,
        estimatedCost: 0,
        customerNotified: false,
        carrierNotified: false,
        driverNotified: false,
        escalated: eventType === "BREAKDOWN",
        escalatedTo: "",
        resolutionSummary: "",
        createdBy: state.user.uid,
        createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
        createdAt: now,
        resolvedAt: null,
        resolvedBy: ""
      });
    }

    await batch.commit();

    clearCheckinForm();
    closeModal(els.checkinModal);
    showToast("Check-in saved.", "success");
    await loadTrackingRows();
    selectRowByDispatchId(dispatchId);
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to save check-in.", "error");
  }
}

function resetFilters() {
  [els.globalSearch, els.q, els.status, els.mode, els.risk, els.due].forEach(el => {
    if (el) el.value = "";
  });
  applyFilters();
}

function closeModal(modal) {
  if (modal) modal.classList.add("hidden");
}

function clearNewTrackingForm() {
  [els.nt_loadId, els.nt_carrier, els.nt_shipper, els.nt_origin, els.nt_dest, els.nt_eta, els.nt_pro].forEach(el => {
    if (el) el.value = "";
  });
  if (els.nt_mode) els.nt_mode.value = "DRY_VAN";
  if (els.nt_status) els.nt_status.value = "AT_PICKUP";
  if (els.nt_risk) els.nt_risk.value = "MED";
  if (els.nt_cadence) els.nt_cadence.value = "4";
}

function clearCheckinForm() {
  [els.ci_city, els.ci_state, els.ci_eta, els.ci_note].forEach(el => {
    if (el) el.value = "";
  });
  if (els.ci_event) els.ci_event.value = "CHECKIN";
  if (els.ci_status) els.ci_status.value = "IN_TRANSIT";
}

function getDerivedRisk(dispatch, load, trackingSummary, latestCheckin, exceptions) {
  if ((exceptions || []).length > 0) return "HIGH";

  const explicit =
    trackingSummary?.riskLevel ||
    load?.riskLevel ||
    load?.risk ||
    "MED";

  const dueState = getDueState(latestCheckin?.createdAt || trackingSummary?.lastUpdated);
  if (dueState === "LATE" && explicit !== "HIGH") return "HIGH";
  if (dueState === "DUE" && explicit === "LOW") return "MED";

  return normalizeStatus(explicit);
}

function getDueState(lastActivityTs) {
  if (!lastActivityTs) return "LATE";

  const date = toDate(lastActivityTs);
  if (!date) return "LATE";

  const diffMinutes = (Date.now() - date.getTime()) / 60000;
  if (diffMinutes >= CHECKIN_LATE_MINUTES) return "LATE";
  if (diffMinutes >= CHECKIN_DUE_MINUTES) return "DUE";
  return "OK";
}

function badgeForDue(stateValue) {
  return `<span class="badge">${escapeHtml(stateValue)}</span>`;
}

function describeNextCheckin(lastActivityTs) {
  if (!lastActivityTs) return "Immediately";

  const date = toDate(lastActivityTs);
  if (!date) return "Immediately";

  const next = new Date(date.getTime() + CHECKIN_DUE_MINUTES * 60000);
  return formatDateTime(next);
}

function parseDateTimeLocal(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return firebase.firestore.Timestamp.fromDate(date);
}

function extractCityState(value) {
  const parts = String(value || "").split(",").map(v => v.trim()).filter(Boolean);
  return {
    city: parts[0] || "",
    state: parts[1] || ""
  };
}

function toDate(value) {
  if (!value) return null;
  if (value.toDate) return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(d);
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function getInitials(name = "") {
  const parts = String(name).trim().split(/\s+/).slice(0, 2);
  return parts.map(part => part[0]?.toUpperCase() || "").join("") || "JB";
}

function setText(el, value) {
  if (el) el.textContent = value ?? "";
}

function showToast(message, type = "info") {
  if (!els.toastWrap) return;

  const node = document.createElement("div");
  node.className = `toast ${type}`;
  node.textContent = message;
  els.toastWrap.appendChild(node);

  setTimeout(() => node.classList.add("show"), 10);
  setTimeout(() => {
    node.classList.remove("show");
    setTimeout(() => node.remove(), 300);
  }, 3200);
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}




