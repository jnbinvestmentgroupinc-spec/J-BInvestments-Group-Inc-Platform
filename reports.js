/* =========================
   J&B Brokerage OS - Reports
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
  invoices: [],
  payables: [],
  commissions: [],
  claims: [],
  tracking: [],
  publicRequests: [],
  shippers: [],
  carriers: [],
  compliance: [],
  savedViews: [],
  schedules: [],
  results: [],
  currentRows: [],
  currentConfig: null,
  editingScheduleId: null,
  editingViewId: null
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

  kpiRevenue: $("kpiRevenue"),
  kpiMargin: $("kpiMargin"),
  kpiMarginMeta: $("kpiMarginMeta"),
  kpiOTD: $("kpiOTD"),
  kpiExceptions: $("kpiExceptions"),

  exportBtn: $("exportBtn"),
  refreshBtn: $("refreshBtn"),
  newReportBtn: $("newReportBtn"),

  r_dataset: $("r_dataset"),
  r_range: $("r_range"),
  r_start: $("r_start"),
  r_end: $("r_end"),
  r_filter1: $("r_filter1"),
  r_filter2: $("r_filter2"),
  r_filter3: $("r_filter3"),
  r_group: $("r_group"),
  r_metric: $("r_metric"),
  r_sort: $("r_sort"),
  r_format: $("r_format"),

  resultsBadge: $("resultsBadge"),
  runReportBtn: $("runReportBtn"),
  saveViewBtn: $("saveViewBtn"),
  scheduleBtn: $("scheduleBtn"),
  resetBtn: $("resetBtn"),
  pinBtn: $("pinBtn"),
  shareBtn: $("shareBtn"),
  execPackBtn: $("execPackBtn"),

  savedViewsList: $("savedViewsList"),
  newSavedBtn: $("newSavedBtn"),
  scheduleTableBody: $("scheduleTableBody"),
  newScheduleBtn: $("newScheduleBtn"),
  resultsTableBody: $("resultsTableBody"),

  reportBuilderModal: $("reportBuilderModal"),
  scheduleModal: $("scheduleModal"),
  rbRunBtn: $("rbRunBtn"),
  rbSaveBtn: $("rbSaveBtn"),
  rbSaveAsBtn: $("rbSaveAsBtn"),
  rbPinBtn: $("rbPinBtn"),

  sch_name: $("sch_name"),
  sch_frequency: $("sch_frequency"),
  sch_time: $("sch_time"),
  sch_day: $("sch_day"),
  sch_timezone: $("sch_timezone"),
  sch_format: $("sch_format"),
  sch_delivery: $("sch_delivery"),
  sch_recipients: $("sch_recipients"),
  sch_visibility: $("sch_visibility"),
  sch_editorRole: $("sch_editorRole"),
  sch_status: $("sch_status"),
  sch_notes: $("sch_notes"),
  schHistoryBody: $("schHistoryBody"),
  schSaveBtn: $("schSaveBtn"),
  schRunNowBtn: $("schRunNowBtn"),
  schPauseBtn: $("schPauseBtn"),

  drillBtn: $("drillBtn"),
  compareBtn: $("compareBtn"),
  exportResultsBtn: $("exportResultsBtn"),
  toastWrap: $("toastWrap")
};

auth.onAuthStateChanged(async (user) => {
  try {
    if (!user) {
      window.location.href = "broker-login.html";
      return;
    }

    state.user = user;
    await bootReportsPage();
  } catch (error) {
    console.error("Reports boot error:", error);
    showToast("Failed to load reports page.", "error");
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
async function bootReportsPage() {
  state.userDoc = await loadResolvedProfileCompat();
  state.brokerId = state.userDoc.brokerId || state.userDoc.businessId || null;

  if (!state.brokerId) {
    showToast("No brokerId found on this user.", "error");
    return;
  }

  const brokerSnap = await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}`).get();
  if (!brokerSnap.exists) {
    showToast("Broker record not found.", "error");
    return;
  }

  state.brokerDoc = brokerSnap.data();
  await loadBrokerTeamDoc();
  paintHeader();
  bindUI();
  startClock();
  setBuilderDefaults();
  await refreshAllData();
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

  els.refreshBtn?.addEventListener("click", refreshAllData);
  els.exportBtn?.addEventListener("click", exportCurrentResults);
  els.newReportBtn?.addEventListener("click", () => openModal(els.reportBuilderModal));

  [
    els.globalSearch,
    els.r_dataset,
    els.r_range,
    els.r_start,
    els.r_end,
    els.r_filter1,
    els.r_filter2,
    els.r_filter3,
    els.r_group,
    els.r_metric,
    els.r_sort
  ].forEach((el) => {
    el?.addEventListener("input", debounce(runCurrentReport, 120));
    el?.addEventListener("change", runCurrentReport);
  });

  els.runReportBtn?.addEventListener("click", runCurrentReport);
  els.saveViewBtn?.addEventListener("click", () => saveCurrentView(false));
  els.newSavedBtn?.addEventListener("click", () => saveCurrentView(false));
  els.scheduleBtn?.addEventListener("click", openScheduleForCurrentReport);
  els.newScheduleBtn?.addEventListener("click", openScheduleForCurrentReport);
  els.resetBtn?.addEventListener("click", resetBuilder);
  els.pinBtn?.addEventListener("click", () => saveCurrentView(true, { pinnedToDashboard: true }));
  els.shareBtn?.addEventListener("click", () => saveCurrentView(true, { shared: true }));
  els.execPackBtn?.addEventListener("click", () => saveCurrentView(true, { includeInExecutivePack: true }));

  els.rbRunBtn?.addEventListener("click", () => {
    closeModal(els.reportBuilderModal);
    runCurrentReport();
  });
  els.rbSaveBtn?.addEventListener("click", () => saveCurrentView(false));
  els.rbSaveAsBtn?.addEventListener("click", () => saveCurrentView(false, {}, true));
  els.rbPinBtn?.addEventListener("click", () => saveCurrentView(true, { pinnedToDashboard: true }));

  els.schSaveBtn?.addEventListener("click", saveSchedule);
  els.schRunNowBtn?.addEventListener("click", runSelectedScheduleNow);
  els.schPauseBtn?.addEventListener("click", pauseSelectedSchedule);

  els.drillBtn?.addEventListener("click", () => showToast("Results are already grouped live below.", "info"));
  els.compareBtn?.addEventListener("click", () => showToast("Use multiple saved views for period-over-period comparisons next.", "info"));
  els.exportResultsBtn?.addEventListener("click", exportCurrentResults);

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (target?.dataset?.close === "true") {
      const modal = target.closest(".modal");
      if (modal) closeModal(modal);
      return;
    }

    const viewAction = target?.closest?.("[data-view-action]");
    if (viewAction) {
      handleSavedViewAction(
        viewAction.getAttribute("data-view-action"),
        viewAction.getAttribute("data-view-id")
      );
      return;
    }

    const scheduleAction = target?.closest?.("[data-schedule-action]");
    if (scheduleAction) {
      handleScheduleAction(
        scheduleAction.getAttribute("data-schedule-action"),
        scheduleAction.getAttribute("data-schedule-id")
      );
      return;
    }

    const resultAction = target?.closest?.("[data-result-open]");
    if (resultAction) {
      openSourceRecord(resultAction.getAttribute("data-result-open"));
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeModal(els.reportBuilderModal);
      closeModal(els.scheduleModal);
    }
  });
}

async function refreshAllData() {
  setResultsBadge("Loading...");

  await Promise.all([
    loadLoads(),
    loadInvoices(),
    loadPayables(),
    loadCommissions(),
    loadClaims(),
    loadPublicRequests(),
    loadShippers(),
    loadTracking(),
    loadCarriersAndCompliance(),
    loadSavedViews(),
    loadSchedules()
  ]);

  renderKPIs();
  runCurrentReport();
}

async function loadLoads() {
  const snap = await db.collection(`${CORE_ROOT}/loads`).where("brokerId", "==", state.brokerId).limit(500).get();
  state.loads = snap.docs.map((doc) => normalizeLoad(doc.id, doc.data()));
}

async function loadInvoices() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/invoices`).limit(400).get();
  state.invoices = snap.docs.map((doc) => normalizeInvoice(doc.id, doc.data()));
}

async function loadPayables() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/payables`).limit(400).get();
  state.payables = snap.docs.map((doc) => normalizePayable(doc.id, doc.data()));
}

async function loadCommissions() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/commissions`).limit(400).get();
  state.commissions = snap.docs.map((doc) => normalizeCommission(doc.id, doc.data()));
}

async function loadClaims() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/claims`).limit(400).get();
  state.claims = snap.docs.map((doc) => normalizeClaim(doc.id, doc.data()));
}

async function loadPublicRequests() {
  const snap = await db.collection(`${CORE_ROOT}/public_requests`).limit(400).get();
  state.publicRequests = snap.docs.map((doc) => normalizePublicRequest(doc.id, doc.data()));
}

async function loadShippers() {
  const snap = await db.collection(`${CORE_ROOT}/shippers`).where("brokerId", "==", state.brokerId).limit(300).get();
  state.shippers = snap.docs.map((doc) => normalizeShipper(doc.id, doc.data()));
}

async function loadTracking() {
  const dispatchSnap = await db.collection(`${CORE_ROOT}/dispatch`).where("brokerId", "==", state.brokerId).limit(400).get();
  state.tracking = dispatchSnap.docs.map((doc) => normalizeTracking(doc.id, doc.data()));
}

async function loadCarriersAndCompliance() {
  const brokerCarrierSnap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/carriers`).limit(300).get();
  const carrierIds = brokerCarrierSnap.docs.map((doc) => doc.id).filter(Boolean);

  const carriers = [];
  const complianceRows = [];

  for (const carrierId of carrierIds) {
    const carrierSnap = await db.doc(`${CORE_ROOT}/carriers/${carrierId}`).get();
    if (!carrierSnap.exists) continue;

    const carrier = normalizeCarrier(carrierSnap.id, carrierSnap.data());
    carriers.push(carrier);

    const [insurancePolicies, complianceItems, approvals] = await Promise.all([
      getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/insurance_policies`, 50),
      getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/compliance_items`, 50),
      getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/approvals`, 20)
    ]);

    complianceRows.push(normalizeCompliance(carrier, insurancePolicies, complianceItems, approvals));
  }

  state.carriers = carriers;
  state.compliance = complianceRows;
}

async function loadSavedViews() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_views`).orderBy("updatedAt", "desc").limit(100).get();
  state.savedViews = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  renderSavedViews();
}

async function loadSchedules() {
  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules`).orderBy("updatedAt", "desc").limit(100).get();
  state.schedules = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  renderSchedules();
}

async function getSubcollectionDocs(path, limitCount = 50) {
  const snap = await db.collection(path).limit(limitCount).get();
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

function renderKPIs() {
  const today = new Date();
  const monthLoads = state.loads.filter((item) => sameMonth(item.date, today));
  const monthInvoices = state.invoices.filter((item) => sameMonth(item.date, today));

  const revenue = monthInvoices.reduce((sum, item) => sum + item.revenue, 0);
  const margin = monthLoads.reduce((sum, item) => sum + item.margin, 0);
  const marginPct = revenue > 0 ? (margin / revenue) * 100 : 0;

  const delivered = state.loads.filter((item) => item.onTimeEligible > 0);
  const onTimePct = delivered.length
    ? (delivered.reduce((sum, item) => sum + item.onTimeSuccess, 0) / delivered.reduce((sum, item) => sum + item.onTimeEligible, 0)) * 100
    : 0;

  const exceptions =
    state.claims.filter((item) => !["SETTLED", "DENIED", "CLOSED"].includes(normalizeStatus(item.status))).length +
    state.compliance.filter((item) => item.exceptions > 0).length;

  setText(els.kpiRevenue, formatCurrency(revenue));
  setText(els.kpiMargin, formatCurrency(margin));
  setText(els.kpiMarginMeta, `Avg %: ${formatPercent(marginPct)}`);
  setText(els.kpiOTD, formatPercent(onTimePct));
  setText(els.kpiExceptions, String(exceptions));
}

function runCurrentReport() {
  const config = readBuilderConfig();
  state.currentConfig = config;

  const baseRows = getDatasetRows(config.dataset);
  const rangedRows = applyDateRange(baseRows, config);
  const filteredRows = applyBuilderFilters(rangedRows, config);
  const groupedRows = groupRows(filteredRows, config);
  const sortedRows = sortRows(groupedRows, config.sort);

  state.currentRows = filteredRows;
  state.results = sortedRows;

  renderResults(sortedRows);
  setResultsBadge(`${sortedRows.length} Results`);
}

function readBuilderConfig() {
  return {
    dataset: parseOptionValue(els.r_dataset?.value, "Dataset"),
    dateRange: parseOptionValue(els.r_range?.value, "Date Range"),
    startDate: els.r_start?.value || "",
    endDate: els.r_end?.value || "",
    filters: [els.r_filter1?.value || "", els.r_filter2?.value || "", els.r_filter3?.value || ""].filter(Boolean),
    groupBy: parseOptionValue(els.r_group?.value, "Group By"),
    metric: parseOptionValue(els.r_metric?.value, "Metric"),
    sort: parseOptionValue(els.r_sort?.value, "Sort"),
    format: parseOptionValue(els.r_format?.value, "Export"),
    search: (els.globalSearch?.value || "").trim()
  };
}

function getDatasetRows(dataset) {
  const key = String(dataset || "Loads").toLowerCase();

  if (key === "loads") return state.loads;
  if (key === "invoices (a/r)") return state.invoices;
  if (key === "payables (a/p)") return state.payables;
  if (key === "commissions") return state.commissions;
  if (key === "tracking") return state.tracking;
  if (key === "claims") return state.claims;
  if (key === "compliance") return state.compliance;
  if (key === "public requests") return state.publicRequests;
  if (key === "shippers") return state.shippers;
  if (key === "carriers") return state.carriers;

  return state.loads;
}

function applyDateRange(rows, config) {
  const now = new Date();
  let start = null;
  let end = null;
  const range = String(config.dateRange || "").toLowerCase();

  if (range === "last 7 days") {
    start = daysAgo(6);
    end = endOfDay(now);
  } else if (range === "last 30 days") {
    start = daysAgo(29);
    end = endOfDay(now);
  } else if (range === "mtd") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = endOfDay(now);
  } else if (range === "qtd") {
    const quarter = Math.floor(now.getMonth() / 3) * 3;
    start = new Date(now.getFullYear(), quarter, 1);
    end = endOfDay(now);
  } else if (range === "ytd") {
    start = new Date(now.getFullYear(), 0, 1);
    end = endOfDay(now);
  } else if (range === "custom") {
    start = config.startDate ? new Date(`${config.startDate}T00:00:00`) : null;
    end = config.endDate ? new Date(`${config.endDate}T23:59:59`) : null;
  }

  if (!start && !end) return rows;

  return rows.filter((row) => {
    const rowDate = toDate(row.date);
    if (!rowDate) return true;
    if (start && rowDate < start) return false;
    if (end && rowDate > end) return false;
    return true;
  });
}

function applyBuilderFilters(rows, config) {
  const search = lower(config.search);
  return rows.filter((row) => {
    if (search && !lower(row.searchText).includes(search)) return false;

    for (const filter of config.filters) {
      if (!matchesFilter(row, filter)) return false;
    }

    return true;
  });
}

function matchesFilter(row, filterText) {
  const text = String(filterText || "").trim();
  if (!text) return true;

  const parsed = text.match(/^([^=<>]+)\s*(=|>|<)\s*(.+)$/);
  if (!parsed) {
    return lower(row.searchText).includes(lower(text));
  }

  const field = normalizeFieldName(parsed[1]);
  const operator = parsed[2];
  const expectedRaw = parsed[3].trim();
  const actual = getFieldValue(row, field);

  if (operator === "=") {
    return lower(actual).includes(lower(expectedRaw));
  }

  const actualNum = safeNumber(actual);
  const expectedNum = safeNumber(expectedRaw);
  if (operator === ">") return actualNum > expectedNum;
  if (operator === "<") return actualNum < expectedNum;
  return true;
}

function groupRows(rows, config) {
  const groupKey = normalizeFieldName(config.groupBy);
  const useGrouping = groupKey && groupKey !== "none";
  const map = new Map();

  rows.forEach((row) => {
    const key = useGrouping
      ? String(getFieldValue(row, groupKey) || "Unassigned")
      : String(row.groupLabel || row.name || row.id || "Record");

    if (!map.has(key)) {
      map.set(key, {
        key,
        label: key,
        groupType: useGrouping ? config.groupBy : row.dataset,
        count: 0,
        revenue: 0,
        cost: 0,
        margin: 0,
        exceptions: 0,
        onTimeEligible: 0,
        onTimeSuccess: 0,
        daysToPayTotal: 0,
        daysToPayCount: 0,
        sourceIds: [],
        sourceDataset: row.dataset
      });
    }

    const bucket = map.get(key);
    bucket.count += 1;
    bucket.revenue += safeNumber(row.revenue);
    bucket.cost += safeNumber(row.cost);
    bucket.margin += safeNumber(row.margin);
    bucket.exceptions += safeNumber(row.exceptions);
    bucket.onTimeEligible += safeNumber(row.onTimeEligible);
    bucket.onTimeSuccess += safeNumber(row.onTimeSuccess);
    if (row.daysToPay != null) {
      bucket.daysToPayTotal += safeNumber(row.daysToPay);
      bucket.daysToPayCount += 1;
    }
    bucket.sourceIds.push(`${row.dataset}:${row.id}`);
  });

  return [...map.values()].map((row) => {
    const marginPct = row.revenue > 0 ? (row.margin / row.revenue) * 100 : 0;
    const onTimePct = row.onTimeEligible > 0 ? (row.onTimeSuccess / row.onTimeEligible) * 100 : 0;
    const avgDaysToPay = row.daysToPayCount > 0 ? row.daysToPayTotal / row.daysToPayCount : 0;

    return {
      ...row,
      marginPct,
      onTimePct,
      avgDaysToPay,
      metricValue: metricValueForRow(row, config.metric, marginPct, onTimePct, avgDaysToPay)
    };
  });
}

function metricValueForRow(row, metric, marginPct, onTimePct, avgDaysToPay) {
  const key = normalizeFieldName(metric);
  if (key === "revenue") return row.revenue;
  if (key === "margin") return row.margin;
  if (key === "margin %") return marginPct;
  if (key === "count") return row.count;
  if (key === "on-time %") return onTimePct;
  if (key === "avg days to pay") return avgDaysToPay;
  if (key === "claims rate") return row.count > 0 ? (row.exceptions / row.count) * 100 : 0;
  return row.margin;
}

function sortRows(rows, sortLabel) {
  const key = String(sortLabel || "Metric Desc").toLowerCase();
  const copy = [...rows];

  if (key === "metric asc") {
    copy.sort((a, b) => a.metricValue - b.metricValue);
  } else if (key === "name asc") {
    copy.sort((a, b) => String(a.label).localeCompare(String(b.label)));
  } else if (key === "name desc") {
    copy.sort((a, b) => String(b.label).localeCompare(String(a.label)));
  } else {
    copy.sort((a, b) => b.metricValue - a.metricValue);
  }

  return copy;
}

function renderResults(rows) {
  if (!els.resultsTableBody) return;

  if (!rows.length) {
    els.resultsTableBody.innerHTML = `
      <tr>
        <td colspan="9" class="tmuted" style="padding:16px;">No records matched the current dataset, date range, and filters.</td>
      </tr>
    `;
    return;
  }

  els.resultsTableBody.innerHTML = rows.slice(0, 100).map((row) => `
    <tr>
      <td><strong>${escapeHtml(row.label)}</strong><div class="tmuted">${escapeHtml(row.groupType || row.sourceDataset || "Group")}</div></td>
      <td>${row.count}</td>
      <td><strong>${formatCurrency(row.revenue)}</strong></td>
      <td>${formatCurrency(row.cost)}</td>
      <td><strong>${formatCurrency(row.margin)}</strong></td>
      <td>${formatPercent(row.marginPct)}</td>
      <td>${formatPercent(row.onTimePct)}</td>
      <td>${row.exceptions}</td>
      <td><button class="linkBtn" type="button" data-result-open="${escapeHtml(row.sourceIds[0] || "")}">Open</button></td>
    </tr>
  `).join("");
}

function renderSavedViews() {
  if (!els.savedViewsList) return;

  if (!state.savedViews.length) {
    els.savedViewsList.innerHTML = `<div class="noteItem"><div class="noteBody">No saved views yet. Run a report and save one here.</div></div>`;
    return;
  }

  els.savedViewsList.innerHTML = state.savedViews.map((view) => `
    <div class="noteItem">
      <div class="noteTop">
        <strong>${escapeHtml(view.name || "Saved View")}</strong>
        <span class="badge">${escapeHtml(view.dataset || "Report")}</span>
      </div>
      <div class="noteBody">
        Group: ${escapeHtml(view.groupBy || "None")} • Metric: ${escapeHtml(view.metric || "Margin")} • Range: ${escapeHtml(view.dateRange || "Last 30 Days")}
      </div>
      <div style="display:flex; gap:10px; margin-top:10px; flex-wrap:wrap;">
        <button class="linkBtn" type="button" data-view-action="open" data-view-id="${escapeHtml(view.id)}">Open</button>
        <button class="linkBtn" type="button" data-view-action="duplicate" data-view-id="${escapeHtml(view.id)}">Duplicate</button>
        <button class="linkBtn" type="button" data-view-action="delete" data-view-id="${escapeHtml(view.id)}">Delete</button>
      </div>
    </div>
  `).join("");
}

function renderSchedules() {
  if (!els.scheduleTableBody) return;

  if (!state.schedules.length) {
    els.scheduleTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="tmuted" style="padding:16px;">No scheduled reports yet.</td>
      </tr>
    `;
    return;
  }

  els.scheduleTableBody.innerHTML = state.schedules.map((schedule) => `
    <tr>
      <td><strong>${escapeHtml(schedule.name || "Scheduled Report")}</strong></td>
      <td>${escapeHtml(schedule.frequency || "Weekly")}</td>
      <td>${escapeHtml(schedule.format || "PDF")}</td>
      <td>${escapeHtml((schedule.recipients || []).join(", ") || "—")}</td>
      <td><span class="badge">${escapeHtml(schedule.status || "Active")}</span></td>
      <td>
        <button class="linkBtn" type="button" data-schedule-action="edit" data-schedule-id="${escapeHtml(schedule.id)}">Edit</button>
        <button class="linkBtn" type="button" data-schedule-action="toggle" data-schedule-id="${escapeHtml(schedule.id)}">${normalizeStatus(schedule.status) === "PAUSED" ? "Resume" : "Pause"}</button>
      </td>
    </tr>
  `).join("");
}

async function saveCurrentView(quiet, overrides = {}, forcePrompt) {
  if (!state.currentConfig) runCurrentReport();

  const existing = state.editingViewId
    ? state.savedViews.find((item) => item.id === state.editingViewId)
    : null;

  const defaultName = existing?.name || `${state.currentConfig.dataset} - ${state.currentConfig.metric}`;
  const name = forcePrompt || !existing
    ? window.prompt("Name this saved view:", defaultName)
    : defaultName;

  if (!name) return;

  const now = firebase.firestore.FieldValue.serverTimestamp();
  const ref = state.editingViewId
    ? db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_views/${state.editingViewId}`)
    : db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_views`).doc();

  await ref.set({
    name,
    brokerId: state.brokerId,
    dataset: state.currentConfig.dataset,
    dateRange: state.currentConfig.dateRange,
    startDate: state.currentConfig.startDate || null,
    endDate: state.currentConfig.endDate || null,
    filters: state.currentConfig.filters,
    groupBy: state.currentConfig.groupBy,
    metric: state.currentConfig.metric,
    sort: state.currentConfig.sort,
    format: state.currentConfig.format,
    search: state.currentConfig.search,
    lastResultCount: state.results.length,
    pinnedToDashboard: overrides.pinnedToDashboard === true || existing?.pinnedToDashboard === true,
    shared: overrides.shared === true || existing?.shared === true,
    includeInExecutivePack: overrides.includeInExecutivePack === true || existing?.includeInExecutivePack === true,
    createdBy: existing?.createdBy || state.user.uid,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  }, { merge: true });

  state.editingViewId = ref.id;
  await loadSavedViews();

  if (!quiet) {
    showToast("Saved view updated.", "success");
  } else {
    showToast("Saved view flags updated.", "success");
  }
}

async function handleSavedViewAction(action, viewId) {
  const view = state.savedViews.find((item) => item.id === viewId);
  if (!view) return;

  if (action === "open") {
    applyViewToBuilder(view);
    state.editingViewId = view.id;
    runCurrentReport();
    showToast("Saved view loaded.", "success");
    return;
  }

  if (action === "duplicate") {
    state.editingViewId = null;
    applyViewToBuilder(view);
    await saveCurrentView(false, {}, true);
    return;
  }

  if (action === "delete") {
    const confirmed = window.confirm(`Delete saved view "${view.name}"?`);
    if (!confirmed) return;

    await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_views/${view.id}`).delete();
    if (state.editingViewId === view.id) state.editingViewId = null;
    await loadSavedViews();
    showToast("Saved view deleted.", "success");
  }
}

function applyViewToBuilder(view) {
  setSelectByDisplayText(els.r_dataset, `Dataset: ${view.dataset || "Loads"}`);
  setSelectByDisplayText(els.r_range, `Date Range: ${view.dateRange || "Last 30 Days"}`);
  setSelectByDisplayText(els.r_group, `Group By: ${view.groupBy || "None"}`);
  setSelectByDisplayText(els.r_metric, `Metric: ${view.metric || "Margin"}`);
  setSelectByDisplayText(els.r_sort, `Sort: ${view.sort || "Metric Desc"}`);
  setSelectByDisplayText(els.r_format, `Export: ${view.format || "CSV"}`);

  if (els.r_start) els.r_start.value = view.startDate || "";
  if (els.r_end) els.r_end.value = view.endDate || "";
  if (els.r_filter1) els.r_filter1.value = view.filters?.[0] || "";
  if (els.r_filter2) els.r_filter2.value = view.filters?.[1] || "";
  if (els.r_filter3) els.r_filter3.value = view.filters?.[2] || "";
  if (els.globalSearch) els.globalSearch.value = view.search || "";
}

function openScheduleForCurrentReport() {
  if (!state.currentConfig) runCurrentReport();
  state.editingScheduleId = null;
  clearScheduleForm();

  const defaultName = `${state.currentConfig.dataset} ${state.currentConfig.metric} Report`;
  if (els.sch_name) els.sch_name.value = defaultName;
  if (els.sch_format) setSelectByDisplayText(els.sch_format, `Format: ${state.currentConfig.format || "CSV"}`);
  openModal(els.scheduleModal);
}

async function saveSchedule() {
  if (!state.currentConfig) runCurrentReport();

  const name = (els.sch_name?.value || "").trim();
  if (!name) {
    showToast("Schedule name is required.", "error");
    return;
  }

  const now = firebase.firestore.FieldValue.serverTimestamp();
  const recipients = splitCommaValues(els.sch_recipients?.value || "");
  const existing = state.schedules.find((item) => item.id === state.editingScheduleId);
  const ref = state.editingScheduleId
    ? db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${state.editingScheduleId}`)
    : db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules`).doc();

  await ref.set({
    name,
    brokerId: state.brokerId,
    status: parseOptionValue(els.sch_status?.value, "Status") || "Active",
    frequency: parseOptionValue(els.sch_frequency?.value, "Frequency") || "Weekly",
    runTime: els.sch_time?.value || "09:00",
    dayOfWeek: parseOptionValue(els.sch_day?.value, "Day") || "Monday",
    timezone: parseOptionValue(els.sch_timezone?.value, "Timezone") || "America/New_York",
    format: parseOptionValue(els.sch_format?.value, "Format") || "PDF",
    delivery: parseOptionValue(els.sch_delivery?.value, "Delivery") || "Email",
    recipients,
    visibility: parseOptionValue(els.sch_visibility?.value, "Visibility") || "Internal",
    editorRole: parseOptionValue(els.sch_editorRole?.value, "Editor Role") || "Admin",
    notes: (els.sch_notes?.value || "").trim(),
    builderConfig: state.currentConfig,
    createdBy: existing?.createdBy || state.user.uid,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  }, { merge: true });

  state.editingScheduleId = ref.id;
  await loadSchedules();
  closeModal(els.scheduleModal);
  showToast("Schedule saved.", "success");
}

async function handleScheduleAction(action, scheduleId) {
  const schedule = state.schedules.find((item) => item.id === scheduleId);
  if (!schedule) return;

  if (action === "edit") {
    state.editingScheduleId = schedule.id;
    fillScheduleForm(schedule);
    await renderScheduleHistory(schedule.id);
    openModal(els.scheduleModal);
    return;
  }

  if (action === "toggle") {
    const nextStatus = normalizeStatus(schedule.status) === "PAUSED" ? "Active" : "Paused";
    await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${schedule.id}`).set({
      status: nextStatus,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    await loadSchedules();
    showToast(`Schedule ${nextStatus.toLowerCase()}.`, "success");
  }
}

async function renderScheduleHistory(scheduleId) {
  if (!els.schHistoryBody) return;

  const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${scheduleId}/runs`).orderBy("createdAt", "desc").limit(10).get();
  const runs = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  if (!runs.length) {
    els.schHistoryBody.innerHTML = `
      <tr>
        <td colspan="6" class="tmuted" style="padding:16px;">No runs yet for this schedule.</td>
      </tr>
    `;
    return;
  }

  els.schHistoryBody.innerHTML = runs.map((run, index) => `
    <tr>
      <td>#${runs.length - index}</td>
      <td>${formatDateTime(run.createdAt)}</td>
      <td><span class="badge">${escapeHtml(run.result || "Success")}</span></td>
      <td>${run.rowCount || 0}</td>
      <td>${escapeHtml(run.exportName || "report.csv")}</td>
      <td><button class="linkBtn" type="button">Open</button></td>
    </tr>
  `).join("");
}

async function runSelectedScheduleNow() {
  if (!state.editingScheduleId) {
    showToast("Open or save a schedule first.", "error");
    return;
  }

  const schedule = state.schedules.find((item) => item.id === state.editingScheduleId);
  const config = schedule?.builderConfig || state.currentConfig;

  if (!config) {
    showToast("No report configuration found for this schedule.", "error");
    return;
  }

  const rows = sortRows(
    groupRows(
      applyBuilderFilters(
        applyDateRange(getDatasetRows(config.dataset), config),
        config
      ),
      config
    ),
    config.sort
  );

  const exportName = `${slugify(schedule?.name || "report")}_${Date.now()}.csv`;
  const runRef = db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${state.editingScheduleId}/runs`).doc();
  await runRef.set({
    rowCount: rows.length,
    result: "Success",
    exportName,
    format: schedule?.format || config.format || "CSV",
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    createdBy: state.user.uid
  }, { merge: true });

  await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${state.editingScheduleId}`).set({
    lastRunAt: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  await renderScheduleHistory(state.editingScheduleId);
  await loadSchedules();
  showToast("Schedule run logged.", "success");
}

async function pauseSelectedSchedule() {
  if (!state.editingScheduleId) {
    showToast("Open a schedule first.", "error");
    return;
  }

  await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/report_schedules/${state.editingScheduleId}`).set({
    status: "Paused",
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });

  await loadSchedules();
  fillScheduleForm(state.schedules.find((item) => item.id === state.editingScheduleId) || {});
  showToast("Schedule paused.", "success");
}

function fillScheduleForm(schedule) {
  if (els.sch_name) els.sch_name.value = schedule.name || "";
  if (els.sch_time) els.sch_time.value = schedule.runTime || "09:00";
  if (els.sch_recipients) els.sch_recipients.value = (schedule.recipients || []).join(", ");
  if (els.sch_notes) els.sch_notes.value = schedule.notes || "";

  setSelectByDisplayText(els.sch_frequency, `Frequency: ${schedule.frequency || "Weekly"}`);
  setSelectByDisplayText(els.sch_day, `Day: ${schedule.dayOfWeek || "Monday"}`);
  setSelectByDisplayText(els.sch_timezone, `Timezone: ${schedule.timezone || "America/Chicago"}`);
  setSelectByDisplayText(els.sch_format, `Format: ${schedule.format || "PDF"}`);
  setSelectByDisplayText(els.sch_delivery, `Delivery: ${schedule.delivery || "Email"}`);
  setSelectByDisplayText(els.sch_visibility, `Visibility: ${schedule.visibility || "Internal"}`);
  setSelectByDisplayText(els.sch_editorRole, `Editor Role: ${schedule.editorRole || "Admin"}`);
  setSelectByDisplayText(els.sch_status, `Status: ${schedule.status || "Active"}`);
}

function clearScheduleForm() {
  state.editingScheduleId = null;
  if (els.sch_name) els.sch_name.value = "";
  if (els.sch_time) els.sch_time.value = "09:00";
  if (els.sch_recipients) els.sch_recipients.value = "";
  if (els.sch_notes) els.sch_notes.value = "";
  if (els.schHistoryBody) {
    els.schHistoryBody.innerHTML = `
      <tr>
        <td colspan="6" class="tmuted" style="padding:16px;">Run history will appear after the first execution.</td>
      </tr>
    `;
  }
}

function resetBuilder() {
  setBuilderDefaults();
  state.editingViewId = null;
  runCurrentReport();
  showToast("Builder reset.", "success");
}

function setBuilderDefaults() {
  setSelectByDisplayText(els.r_dataset, "Dataset: Loads");
  setSelectByDisplayText(els.r_range, "Date Range: Last 30 Days");
  setSelectByDisplayText(els.r_group, "Group By: Lane");
  setSelectByDisplayText(els.r_metric, "Metric: Margin");
  setSelectByDisplayText(els.r_sort, "Sort: Metric Desc");
  setSelectByDisplayText(els.r_format, "Export: CSV");

  if (els.r_start) els.r_start.value = "";
  if (els.r_end) els.r_end.value = "";
  if (els.r_filter1) els.r_filter1.value = "";
  if (els.r_filter2) els.r_filter2.value = "";
  if (els.r_filter3) els.r_filter3.value = "";
}

function exportCurrentResults() {
  if (!state.results.length) {
    showToast("Run a report first.", "error");
    return;
  }

  const rows = [
    ["Group", "Count", "Revenue", "Cost", "Margin", "Margin %", "On-Time %", "Exceptions"]
  ];

  state.results.forEach((row) => {
    rows.push([
      row.label,
      String(row.count),
      String(roundMoney(row.revenue)),
      String(roundMoney(row.cost)),
      String(roundMoney(row.margin)),
      String(roundMoney(row.marginPct)),
      String(roundMoney(row.onTimePct)),
      String(row.exceptions)
    ]);
  });

  downloadCsv(`${slugify(state.currentConfig?.dataset || "report")}_report.csv`, rows);
  showToast("Results exported.", "success");
}

function openSourceRecord(value) {
  if (!value) return;
  const [dataset, id] = String(value).split(":");
  if (!dataset || !id) return;
  showToast(`Source record: ${dataset} / ${id}`, "info");
}

function normalizeLoad(id, data) {
  const revenue = safeNumber(data.financials?.customerRate ?? data.rate ?? 0);
  const cost = safeNumber(data.financials?.carrierPay ?? data.carrierPay ?? 0);
  const explicitMargin = safeNumber(data.grossMargin);
  const margin = explicitMargin || (revenue - cost);
  const deliveryDate = toDate(data.delivery?.date || data.deliveryDate);
  const deliveredAt = toDate(data.deliveredAt || data.actualDeliveryDate || data.updatedAt);
  const onTime = data.onTimeDelivery === true || data.onTime === true || (deliveryDate && deliveredAt ? deliveredAt <= deliveryDate : false);
  const lane = [data.pickup?.city, data.pickup?.state].filter(Boolean).join(", ") + " -> " + [data.delivery?.city, data.delivery?.state].filter(Boolean).join(", ");

  return {
    dataset: "loads",
    id,
    date: data.pickup?.date || data.pickupDate || data.createdAt || data.updatedAt || null,
    name: data.loadId || id,
    groupLabel: data.loadId || id,
    status: data.status || "NEW",
    shipperName: data.shipperName || "",
    carrierName: data.carrierName || "",
    ownerName: data.agentName || data.ownerName || "",
    lane: lane.replace(/^ -> /, "").trim(),
    equipment: data.equipmentType || "",
    revenue,
    cost,
    margin,
    exceptions: normalizeStatus(data.riskLevel) === "HIGH" || /missing/i.test(data.docsStatus || "") ? 1 : 0,
    onTimeEligible: normalizeStatus(data.status) === "DELIVERED" ? 1 : 0,
    onTimeSuccess: normalizeStatus(data.status) === "DELIVERED" && onTime ? 1 : 0,
    daysToPay: null,
    searchText: [
      data.loadId,
      data.referenceNumber,
      data.shipperName,
      data.carrierName,
      data.agentName,
      data.ownerName,
      data.pickup?.city,
      data.pickup?.state,
      data.delivery?.city,
      data.delivery?.state,
      data.status,
      data.equipmentType
    ].join(" ")
  };
}

function normalizeInvoice(id, data) {
  const revenue = safeNumber(data.totalAmount ?? data.amount ?? data.invoiceTotal ?? 0);
  const issueDate = toDate(data.issueDate || data.createdAt);
  const paidDate = toDate(data.paidDate);

  return {
    dataset: "invoices",
    id,
    date: data.issueDate || data.createdAt || data.updatedAt || null,
    name: data.invoiceNumber || id,
    groupLabel: data.invoiceNumber || id,
    status: data.status || "DRAFT",
    shipperName: data.customerName || data.shipperName || "",
    carrierName: "",
    ownerName: data.ownerName || "",
    lane: "",
    equipment: "",
    revenue,
    cost: 0,
    margin: revenue,
    exceptions: normalizeStatus(data.status) === "OVERDUE" || safeNumber(data.balanceAmount) > 0 ? 1 : 0,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: issueDate && paidDate ? daysBetween(issueDate, paidDate) : null,
    loadId: data.loadId || "",
    searchText: [
      data.invoiceNumber,
      data.loadId,
      data.customerName,
      data.shipperName,
      data.ownerName,
      data.status
    ].join(" ")
  };
}

function normalizePayable(id, data) {
  const carrierCost = safeNumber(data.totalDue ?? data.carrierCost ?? 0);
  return {
    dataset: "payables",
    id,
    date: data.dueDate || data.createdAt || data.updatedAt || null,
    name: data.payableNumber || id,
    groupLabel: data.payableNumber || id,
    status: data.status || "DRAFT",
    shipperName: "",
    carrierName: data.carrierName || "",
    ownerName: data.ownerName || "",
    lane: "",
    equipment: "",
    revenue: 0,
    cost: carrierCost,
    margin: -carrierCost,
    exceptions: normalizeStatus(data.status) === "HOLD" || normalizeStatus(data.status) === "DISPUTED" ? 1 : 0,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    loadId: data.loadId || "",
    searchText: [
      data.payableNumber,
      data.loadId,
      data.carrierName,
      data.ownerName,
      data.status
    ].join(" ")
  };
}

function normalizeCommission(id, data) {
  const amount = safeNumber(data.commissionAmount ?? data.amount ?? data.totalCommission ?? 0);
  return {
    dataset: "commissions",
    id,
    date: data.createdAt || data.updatedAt || null,
    name: data.commissionId || id,
    groupLabel: data.commissionId || id,
    status: data.status || "OPEN",
    shipperName: data.shipperName || "",
    carrierName: data.carrierName || "",
    ownerName: data.agentName || data.ownerName || "",
    lane: data.lane || "",
    equipment: "",
    revenue: amount,
    cost: 0,
    margin: amount,
    exceptions: normalizeStatus(data.status) === "HOLD" ? 1 : 0,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    searchText: [
      data.commissionId,
      data.agentName,
      data.ownerName,
      data.shipperName,
      data.status
    ].join(" ")
  };
}

function normalizeClaim(id, data) {
  const reserveAmount = safeNumber(data.reserveAmount ?? data.reserve ?? 0);
  const recoveryAmount = safeNumber(data.recoveryAmount ?? data.recovery ?? 0);
  return {
    dataset: "claims",
    id,
    date: data.filedDate || data.createdAt || data.updatedAt || null,
    name: data.claimNumber || id,
    groupLabel: data.claimNumber || id,
    status: data.status || "OPEN",
    shipperName: data.shipperName || "",
    carrierName: data.carrierName || "",
    ownerName: data.ownerName || "",
    lane: "",
    equipment: "",
    revenue: recoveryAmount,
    cost: reserveAmount,
    margin: recoveryAmount - reserveAmount,
    exceptions: 1,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    loadId: data.loadId || "",
    searchText: [
      data.claimNumber,
      data.loadId,
      data.shipperName,
      data.carrierName,
      data.ownerName,
      data.status
    ].join(" ")
  };
}

function normalizeTracking(id, data) {
  const status = data.status || data.trackingStatus || "IN_TRANSIT";
  const onTime = data.onTime === true || normalizeStatus(status) === "ON_TIME";
  return {
    dataset: "tracking",
    id,
    date: data.updatedAt || data.createdAt || null,
    name: data.loadId || id,
    groupLabel: data.loadId || id,
    status,
    shipperName: data.shipperName || "",
    carrierName: data.carrierName || "",
    ownerName: data.dispatcherName || "",
    lane: [data.pickupPlan?.city, data.deliveryPlan?.city].filter(Boolean).join(" -> "),
    equipment: data.serviceType || "",
    revenue: 0,
    cost: 0,
    margin: 0,
    exceptions: data.exceptionCount || (normalizeStatus(status) === "EXCEPTION" ? 1 : 0),
    onTimeEligible: normalizeStatus(status) === "DELIVERED" || data.onTime != null ? 1 : 0,
    onTimeSuccess: onTime ? 1 : 0,
    daysToPay: null,
    searchText: [
      data.loadId,
      data.carrierName,
      data.dispatcherName,
      data.status
    ].join(" ")
  };
}

function normalizeShipper(id, data) {
  return {
    dataset: "shippers",
    id,
    date: data.createdAt || data.updatedAt || null,
    name: data.companyName || id,
    groupLabel: data.companyName || id,
    status: data.status || "ACTIVE",
    shipperName: data.companyName || "",
    carrierName: "",
    ownerName: data.ownerName || "",
    lane: "",
    equipment: data.accountType || "",
    revenue: 0,
    cost: 0,
    margin: 0,
    exceptions: normalizeStatus(data.status) === "INACTIVE" ? 1 : 0,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    searchText: [
      data.companyName,
      data.contactName,
      data.status,
      data.accountType
    ].join(" ")
  };
}

function normalizeCarrier(id, data) {
  return {
    dataset: "carriers",
    id,
    date: data.createdAt || data.updatedAt || null,
    name: data.companyName || id,
    groupLabel: data.companyName || id,
    status: data.status || "ONBOARDING",
    shipperName: "",
    carrierName: data.companyName || "",
    ownerName: data.ownerName || "",
    lane: "",
    equipment: data.equipmentSummary || "",
    revenue: 0,
    cost: 0,
    margin: 0,
    exceptions: normalizeStatus(data.status) !== "ACTIVE" ? 1 : 0,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    mcNumber: data.mcNumber || "",
    searchText: [
      data.companyName,
      data.mcNumber,
      data.dotNumber,
      data.status
    ].join(" ")
  };
}

function normalizeCompliance(carrier, insurancePolicies, complianceItems, approvals) {
  const coiPolicy = insurancePolicies.find((item) => /cargo|general|auto/i.test(item.policyType || ""));
  const approval = approvals[0] || {};
  const missingDocs = complianceItems.filter((item) => normalizeStatus(item.status) !== "PASS" && normalizeStatus(item.status) !== "ATTACHED").length;
  const expiration = toDate(coiPolicy?.expirationDate || coiPolicy?.expiresAt);
  const daysToExpire = expiration ? daysBetween(new Date(), expiration) : null;
  const highRisk = daysToExpire != null && daysToExpire < 0;
  const exceptions = missingDocs + (highRisk ? 1 : 0);

  return {
    dataset: "compliance",
    id: carrier.id,
    date: carrier.date,
    name: carrier.carrierName || carrier.name,
    groupLabel: carrier.carrierName || carrier.name,
    status: approval.status || carrier.status,
    shipperName: "",
    carrierName: carrier.carrierName || carrier.name,
    ownerName: carrier.ownerName || "",
    lane: "",
    equipment: carrier.equipment || "",
    revenue: 0,
    cost: 0,
    margin: 0,
    exceptions,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    daysToPay: null,
    searchText: [
      carrier.name,
      carrier.mcNumber,
      approval.status,
      missingDocs,
      daysToExpire
    ].join(" ")
  };
}

function normalizePublicRequest(id, data) {
  const details = data.data || {};
  const requestType = data.requestType || data.type || "public_request";
  const estimatedTotal =
    safeNumber(details.estimatedTotal) ||
    safeNumber(String(details.total || "").replace(/[$,]/g, "")) ||
    0;

  return {
    dataset: "public_requests",
    id,
    date: data.createdAt || data.updatedAt || null,
    name: data.requestId || id,
    groupLabel: requestType,
    shipperName: details.name || details.contact || details.location || requestType,
    carrierName: details.contact || "",
    lane: [details.pickup, details.delivery].filter(Boolean).join(" -> ") || details.location || requestType,
    ownerName: data.page || "website",
    status: data.status || "NEW",
    revenue: estimatedTotal,
    cost: 0,
    margin: estimatedTotal,
    onTimeEligible: 0,
    onTimeSuccess: 0,
    exceptions: normalizeStatus(data.status) === "NEW" ? 1 : 0,
    metricValue: estimatedTotal,
    metadata: {
      requestType,
      sourcePage: data.page || "",
      contact: details.contact || details.email || "",
      notes: details.notes || details.details || ""
    }
  };
}

function getFieldValue(row, field) {
  if (field === "shipper") return row.shipperName;
  if (field === "carrier") return row.carrierName;
  if (field === "lane") return row.lane;
  if (field === "agent" || field === "owner") return row.ownerName;
  if (field === "equipment") return row.equipment;
  if (field === "status") return row.status;
  if (field === "revenue") return row.revenue;
  if (field === "margin") return row.margin;
  if (field === "margin %") return row.revenue > 0 ? (row.margin / row.revenue) * 100 : 0;
  if (field === "count") return 1;
  if (field === "on-time %") return row.onTimeEligible > 0 ? (row.onTimeSuccess / row.onTimeEligible) * 100 : 0;
  if (field === "avg days to pay") return row.daysToPay ?? 0;
  if (field === "claims rate") return row.exceptions;
  return row[field] ?? "";
}

function parseOptionValue(value, prefix) {
  const text = String(value || "").trim();
  if (!text) return "";
  const expected = `${prefix}:`;
  if (text.startsWith(expected)) {
    return text.slice(expected.length).trim();
  }
  return text.trim();
}

function setSelectByDisplayText(select, text) {
  if (!select) return;
  const option = [...select.options].find((item) => item.text.trim() === text.trim());
  if (option) {
    select.value = option.value;
  }
}

function showToast(message, tone) {
  if (!els.toastWrap) {
    window.alert(message);
    return;
  }

  const node = document.createElement("div");
  node.className = "toast";
  node.innerHTML = `<div class="toastInner">${escapeHtml(message)}</div>`;
  if (tone === "error") node.style.borderColor = "rgba(239,68,68,.35)";
  if (tone === "success") node.style.borderColor = "rgba(34,197,94,.35)";
  if (tone === "info") node.style.borderColor = "rgba(59,130,246,.35)";

  els.toastWrap.appendChild(node);
  setTimeout(() => node.classList.add("show"), 10);
  setTimeout(() => {
    node.classList.remove("show");
    setTimeout(() => node.remove(), 250);
  }, 2400);
}

function openModal(modal) {
  modal?.classList.remove("hidden");
}

function closeModal(modal) {
  modal?.classList.add("hidden");
}

async function handleLogout() {
  await auth.signOut();
  window.location.href = "broker-login.html";
}

function startClock() {
  renderClock();
  setInterval(renderClock, 1000);
}

function renderClock() {
  setText(els.localTime, new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
}

function setText(el, value) {
  if (el) el.textContent = value ?? "";
}

function setResultsBadge(value) {
  setText(els.resultsBadge, value);
}

function getInitials(name) {
  return String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "JB";
}

function normalizeFieldName(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function lower(value) {
  return String(value || "").toLowerCase();
}

function safeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function roundMoney(value) {
  return Math.round(safeNumber(value) * 100) / 100;
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (value.toDate) return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sameMonth(value, compare) {
  const date = toDate(value);
  if (!date) return false;
  return date.getFullYear() === compare.getFullYear() && date.getMonth() === compare.getMonth();
}

function endOfDay(date) {
  const value = new Date(date);
  value.setHours(23, 59, 59, 999);
  return value;
}

function daysAgo(amount) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - amount);
  return date;
}

function daysBetween(a, b) {
  const left = toDate(a);
  const right = toDate(b);
  if (!left || !right) return 0;
  return Math.round((right.getTime() - left.getTime()) / 86400000);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(safeNumber(value));
}

function formatPercent(value) {
  return `${safeNumber(value).toFixed(1)}%`;
}

function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return "—";
  return date.toLocaleString();
}

function splitCommaValues(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function slugify(value) {
  return String(value || "report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

function debounce(fn, wait) {
  let timeout = null;
  return (...args) => {
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => fn(...args), wait);
  };
}




