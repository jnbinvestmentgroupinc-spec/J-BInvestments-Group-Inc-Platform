import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-analytics.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  collection,
  query
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { loadResolvedUserProfile } from "./auth-session.js";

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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
try {
  getAnalytics(app);
} catch {
  // Analytics can fail in some local contexts; the page should still load.
}
const auth = getAuth(app);
const db = getFirestore(app, FIRESTORE_DB_ID);

let currentUserData = null;
let currentCarrierData = null;
let allDispatches = [];
let allInvoices = [];
let allSettlements = [];
let filteredDispatches = [];
let laneSortMetric = "avgRpm";
const ANALYTICS_VIEW_KEY = "jnb_carrier_analytics_view_v1";
const ANALYTICS_SCHEDULE_KEY = "jnb_carrier_analytics_schedule_v1";

// DOM
const sidebar = document.getElementById("sidebar");
const collapseBtn = document.getElementById("collapseBtn");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const logoutBtn = document.getElementById("logoutBtn");
const exportBtn = document.getElementById("exportBtn");
const newReportBtn = document.getElementById("newReportBtn");
const refreshBtn = document.getElementById("refreshBtn");
const globalSearch = document.getElementById("globalSearch");

const userAvatar = document.getElementById("userAvatar");
const userName = document.getElementById("userName");
const userRole = document.getElementById("userRole");
const carrierName = document.getElementById("carrierName");
const localTime = document.getElementById("localTime");

const rangeBadge = document.getElementById("rangeBadge");
const dateRangeFilter = document.getElementById("dateRangeFilter");
const equipmentFilter = document.getElementById("equipmentFilter");
const driverFilter = document.getElementById("driverFilter");
const terminalFilter = document.getElementById("terminalFilter");
const applyBtn = document.getElementById("applyBtn");
const clearBtn = document.getElementById("clearBtn");
const saveViewBtn = document.getElementById("saveViewBtn");
const scheduleBtn = document.getElementById("scheduleBtn");
const shareBtn = document.getElementById("shareBtn");

const revenueValue = document.getElementById("revenueValue");
const rpmValue = document.getElementById("rpmValue");
const marginValue = document.getElementById("marginValue");
const onTimeValue = document.getElementById("onTimeValue");
const deadheadValue = document.getElementById("deadheadValue");
const utilizationValue = document.getElementById("utilizationValue");
const fuelCostValue = document.getElementById("fuelCostValue");
const maintenanceCostValue = document.getElementById("maintenanceCostValue");

const bestDayText = document.getElementById("bestDayText");
const worstDayText = document.getElementById("worstDayText");
const claimsExposureText = document.getElementById("claimsExposureText");
const recommendedActionsText = document.getElementById("recommendedActionsText");

const lanePerformanceBody = document.getElementById("lanePerformanceBody");
const driverScorecardsList = document.getElementById("driverScorecardsList");

const toggleRpmBtn = document.getElementById("toggleRpmBtn");
const compareBtn = document.getElementById("compareBtn");
const bestDayOpenBtn = document.getElementById("bestDayOpenBtn");
const bestDayReplayBtn = document.getElementById("bestDayReplayBtn");
const worstDayOpenBtn = document.getElementById("worstDayOpenBtn");
const worstDayDiagnoseBtn = document.getElementById("worstDayDiagnoseBtn");
const editCategoriesBtn = document.getElementById("editCategoriesBtn");
const openClaimsBtn = document.getElementById("openClaimsBtn");
const claimsExportBtn = document.getElementById("claimsExportBtn");
const laneMapBtn = document.getElementById("laneMapBtn");
const exportLanesBtn = document.getElementById("exportLanesBtn");
const scoreRulesBtn = document.getElementById("scoreRulesBtn");
const reduceDeadheadBtn = document.getElementById("reduceDeadheadBtn");
const improvePodBtn = document.getElementById("improvePodBtn");
const lowerFuelBtn = document.getElementById("lowerFuelBtn");

const reportModal = document.getElementById("reportModal");
const createReportBtn = document.getElementById("createReportBtn");

// Helpers
function setText(el, value, fallback = "�") {
  if (!el) return;
  el.textContent = value !== undefined && value !== null && value !== "" ? value : fallback;
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "CP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function roleAllowedForCarrierPortal(userData) {
  const allowedRoles = ["CARRIER_ADMIN", "DRIVER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"];
  return allowedRoles.includes((userData.role || "").toUpperCase());
}

function getRedirectForRole(userData) {
  const role = (userData?.role || "").toUpperCase();
  if (["ADMIN", "PLATFORM_ADMIN"].includes(role)) return "owner-admin-dashboard.html";
  if (role === "BROKER") return "broker-dashboard.html";
if (role === "DISPATCHER") return "dispatcher-dashboard.html";
  return "carrier-dashboard.html";
}

function updateLocalClock() {
  if (!localTime) return;
  localTime.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}

function formatPercent(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return "�";
  return `${Number(value).toFixed(1)}%`;
}

function showToast(message, isError = false) {
  const wrap = document.getElementById("toastWrap");
  if (!wrap) return;

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.style.background = isError ? "rgba(220,53,69,.18)" : "rgba(34,197,94,.18)";
  toast.style.border = isError ? "1px solid rgba(220,53,69,.35)" : "1px solid rgba(34,197,94,.35)";
  toast.style.color = "#fff";
  toast.style.padding = "12px 14px";
  toast.style.borderRadius = "12px";
  toast.style.marginTop = "10px";
  toast.textContent = message;
  wrap.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}

function openModal(modal) {
  if (modal) modal.classList.remove("hidden");
}

function closeModal(modal) {
  if (modal) modal.classList.add("hidden");
}

async function updateActivity(uid) {
  await setDoc(
    doc(db, "users", uid),
    {
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      activitySummary: {
        lastViewedModule: "logistics",
        lastViewedPage: "carrier-analytics"
      }
    },
    { merge: true }
  );
}

function populateHeader(userData, carrierData) {
  const fullName = userData.fullName || userData.displayName || userData.email || "Carrier User";
  setText(userName, fullName);
  setText(userRole, userData.role || "Analytics");
  setText(userAvatar, getInitials(fullName));
  setText(carrierName, carrierData.companyName || "Your Company");
}

function normalizeDispatch(raw, id) {
  return {
    id,
    loadId: raw.loadId || id,
    driverId: raw.driverId || "",
    driverName: raw.driverName || "",
    unitId: raw.unitId || "",
    equipmentType: raw.serviceType || raw.equipmentType || raw.dispatchMode || "",
    pickupState: raw.pickupPlan?.state || "",
    pickupCity: raw.pickupPlan?.city || "",
    deliveryState: raw.deliveryPlan?.state || "",
    deliveryCity: raw.deliveryPlan?.city || "",
    miles: Number(raw.miles || raw.financials?.miles || 0),
    revenue: Number(raw.revenue || raw.rate || raw.financials?.customerRate || 0),
    fuelCost: Number(raw.fuelCost || raw.costs?.fuel || 0),
    maintenanceCost: Number(raw.maintenanceCost || raw.costs?.maintenance || 0),
    deadheadMiles: Number(raw.deadheadMiles || raw.costs?.deadheadMiles || 0),
    status: raw.status || "",
    completedAt: raw.completedAt || raw.deliveryPlan?.date || null,
    onTimePickup: raw.onTimePickup ?? true,
    onTimeDelivery: raw.onTimeDelivery ?? true,
    docsSpeedScore: Number(raw.docsSpeedScore || 0),
    incidentsCount: Number(raw.incidentsCount || 0)
  };
}

function normalizeInvoice(raw, id) {
  return {
    id,
    amount: Number(raw.totalAmount || raw.amount || 0),
    status: raw.status || "",
    quickPayEligible: !!raw.quickPayEligible
  };
}

function normalizeSettlement(raw, id) {
  return {
    id,
    grossAmount: Number(raw.grossAmount || 0),
    feesAmount: Number(raw.feesAmount || 0),
    deductionsAmount: Number(raw.deductionsAmount || 0),
    netAmount: Number(raw.netAmount || 0),
    status: raw.status || ""
  };
}

function downloadCsv(filename, headers, rows) {
  const csvLines = [headers.join(",")];
  rows.forEach((row) => {
    csvLines.push(row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","));
  });

  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function copyText(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMessage);
  } catch (error) {
    console.error(error);
    showToast("Clipboard copy failed.", true);
  }
}

function getFilterSnapshot() {
  return {
    query: globalSearch?.value || "",
    rangeDays: dateRangeFilter?.value || "30",
    equipment: equipmentFilter?.value || "",
    driver: driverFilter?.value || "",
    terminal: terminalFilter?.value || ""
  };
}

function applyFilterSnapshot(snapshot = {}) {
  if (globalSearch) globalSearch.value = snapshot.query || "";
  if (dateRangeFilter) dateRangeFilter.value = snapshot.rangeDays || "30";
  if (equipmentFilter) equipmentFilter.value = snapshot.equipment || "";
  if (driverFilter) driverFilter.value = snapshot.driver || "";
  if (terminalFilter) terminalFilter.value = snapshot.terminal || "";
  applyFilters();
}

function getDailyRows() {
  return groupByDay(filteredDispatches);
}

function getBestWorstRows() {
  const daily = getDailyRows();
  if (!daily.length) return { best: null, worst: null };
  return {
    best: [...daily].sort((a, b) => b.margin - a.margin)[0],
    worst: [...daily].sort((a, b) => a.margin - b.margin)[0]
  };
}

function createComparisonSummary() {
  const rangeDays = Number(dateRangeFilter?.value || 30);
  const currentCutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
  const previousCutoff = currentCutoff - rangeDays * 24 * 60 * 60 * 1000;

  const currentPeriod = allDispatches.filter((item) => {
    const ts = item.completedAt?.toDate ? item.completedAt.toDate().getTime() : new Date(item.completedAt || Date.now()).getTime();
    return ts >= currentCutoff;
  });
  const previousPeriod = allDispatches.filter((item) => {
    const ts = item.completedAt?.toDate ? item.completedAt.toDate().getTime() : new Date(item.completedAt || Date.now()).getTime();
    return ts >= previousCutoff && ts < currentCutoff;
  });

  const sumRevenue = (rows) => rows.reduce((sum, row) => sum + row.revenue, 0);
  const sumMiles = (rows) => rows.reduce((sum, row) => sum + row.miles, 0);
  const currentRevenue = sumRevenue(currentPeriod);
  const previousRevenue = sumRevenue(previousPeriod);
  const currentRpm = sumMiles(currentPeriod) ? currentRevenue / sumMiles(currentPeriod) : 0;
  const previousRpm = sumMiles(previousPeriod) ? previousRevenue / sumMiles(previousPeriod) : 0;

  return [
    `Current window: ${currentPeriod.length} loads, revenue ${formatMoney(currentRevenue)}, RPM $${currentRpm.toFixed(2)}`,
    `Previous window: ${previousPeriod.length} loads, revenue ${formatMoney(previousRevenue)}, RPM $${previousRpm.toFixed(2)}`,
    `Revenue delta: ${formatMoney(currentRevenue - previousRevenue)}`,
    `RPM delta: $${(currentRpm - previousRpm).toFixed(2)}`
  ].join("\n");
}

function createAnalyticsSnapshot() {
  const { best, worst } = getBestWorstRows();
  return {
    savedAt: new Date().toISOString(),
    filters: getFilterSnapshot(),
    revenue: revenueValue?.textContent || "",
    rpm: rpmValue?.textContent || "",
    margin: marginValue?.textContent || "",
    onTime: onTimeValue?.textContent || "",
    deadhead: deadheadValue?.textContent || "",
    utilization: utilizationValue?.textContent || "",
    bestDay: best,
    worstDay: worst,
    lanes: buildLaneMap(),
    drivers: buildDriverMap()
  };
}

function exportAnalyticsReport() {
  const snapshot = createAnalyticsSnapshot();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `carrier_analytics_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function saveCurrentView() {
  window.localStorage.setItem(ANALYTICS_VIEW_KEY, JSON.stringify({
    carrierId: currentUserData?.carrierId || "",
    savedAt: new Date().toISOString(),
    filters: getFilterSnapshot(),
    laneSortMetric
  }));
  showToast("Analytics view saved.");
}

function saveCurrentSchedule() {
  window.localStorage.setItem(ANALYTICS_SCHEDULE_KEY, JSON.stringify({
    carrierId: currentUserData?.carrierId || "",
    savedAt: new Date().toISOString(),
    filters: getFilterSnapshot(),
    exportType: "analytics_snapshot"
  }));
  showToast("Analytics schedule draft saved.");
}

function exportLaneAnalytics() {
  const rows = buildLaneMap();
  downloadCsv(
    `carrier_lane_analytics_${new Date().toISOString().slice(0, 10)}.csv`,
    ["lane", "loads", "avg_miles", "avg_rpm", "margin_pct", "on_time_pct", "deadhead_pct", "risk"],
    rows.map((row) => [
      row.lane,
      row.loads,
      row.avgMiles.toFixed(0),
      row.avgRpm.toFixed(2),
      row.marginPct.toFixed(1),
      row.onTimePct.toFixed(1),
      row.deadheadPct.toFixed(1),
      row.risk
    ])
  );
  showToast("Lane analytics exported.");
}

async function fetchDispatches() {
  const dispatchRef = collection(db, "tenants", "jnb_platform", "logistics", "core", "dispatch");
  const snap = await getDocs(query(dispatchRef));
  const items = [];

  snap.forEach(docSnap => {
    const data = docSnap.data();
    if (data.carrierId === currentUserData.carrierId) {
      items.push(normalizeDispatch(data, docSnap.id));
    }
  });

  allDispatches = items;
}

async function fetchInvoices() {
  const ref = collection(
    db,
    "tenants",
    "jnb_platform",
    "logistics",
    "core",
    "carriers",
    currentUserData.carrierId,
    "invoices"
  );
  const snap = await getDocs(query(ref));
  const items = [];
  snap.forEach(docSnap => items.push(normalizeInvoice(docSnap.data(), docSnap.id)));
  allInvoices = items;
}

async function fetchSettlements() {
  const ref = collection(
    db,
    "tenants",
    "jnb_platform",
    "logistics",
    "core",
    "carriers",
    currentUserData.carrierId,
    "settlements"
  );
  const snap = await getDocs(query(ref));
  const items = [];
  snap.forEach(docSnap => items.push(normalizeSettlement(docSnap.data(), docSnap.id)));
  allSettlements = items;
}

function populateFilterOptions() {
  const drivers = [...new Set(allDispatches.map(d => d.driverName || d.driverId).filter(Boolean))];
  driverFilter.innerHTML = [`<option value="">Driver: Any</option>`, ...drivers.map(d => `<option value="${d}">${d}</option>`)].join("");

  const terminals = [...new Set(allDispatches.map(d => `${d.pickupCity}, ${d.pickupState}`).filter(v => v !== ", "))];
  terminalFilter.innerHTML = [`<option value="">Terminal: Any</option>`, ...terminals.map(t => `<option value="${t}">${t}</option>`)].join("");
}

function applyFilters() {
  const q = (globalSearch?.value || "").trim().toLowerCase();
  const equipment = (equipmentFilter?.value || "").trim().toLowerCase();
  const driver = (driverFilter?.value || "").trim().toLowerCase();
  const terminal = (terminalFilter?.value || "").trim().toLowerCase();
  const rangeDays = Number(dateRangeFilter?.value || 30);

  const cutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
  setText(rangeBadge, `Last ${rangeDays === 365 ? "YTD" : rangeDays + " Days"}`);

  filteredDispatches = allDispatches.filter(item => {
    const completedTime = item.completedAt?.toDate ? item.completedAt.toDate().getTime() : new Date(item.completedAt || Date.now()).getTime();
    const text = [
      item.loadId,
      item.driverName,
      item.driverId,
      item.unitId,
      item.pickupCity,
      item.pickupState,
      item.deliveryCity,
      item.deliveryState,
      item.equipmentType
    ].join(" ").toLowerCase();

    if (q && !text.includes(q)) return false;
    if (equipment && !(item.equipmentType || "").toLowerCase().includes(equipment)) return false;
    if (driver && !`${item.driverName} ${item.driverId}`.toLowerCase().includes(driver)) return false;
    if (terminal && !`${item.pickupCity}, ${item.pickupState}`.toLowerCase().includes(terminal)) return false;
    if (rangeDays !== 365 && completedTime < cutoff) return false;

    return true;
  });

  updateKpis();
  updateBestWorstDay();
  renderLanePerformance();
  renderDriverScorecards();
  updateClaimsExposure();
  updateRecommendations();
}

function updateKpis() {
  const revenue = filteredDispatches.reduce((sum, d) => sum + d.revenue, 0);
  const loadedMiles = filteredDispatches.reduce((sum, d) => sum + d.miles, 0);
  const fuelCost = filteredDispatches.reduce((sum, d) => sum + d.fuelCost, 0);
  const maintenanceCost = filteredDispatches.reduce((sum, d) => sum + d.maintenanceCost, 0);
  const deadheadMiles = filteredDispatches.reduce((sum, d) => sum + d.deadheadMiles, 0);

  const rpm = loadedMiles ? revenue / loadedMiles : 0;
  const marginDollar = revenue - fuelCost - maintenanceCost;
  const marginPct = revenue ? (marginDollar / revenue) * 100 : 0;

  const totalOnTimeChecks = filteredDispatches.length * 2;
  const onTimeHits = filteredDispatches.reduce((sum, d) => sum + (d.onTimePickup ? 1 : 0) + (d.onTimeDelivery ? 1 : 0), 0);
  const onTimePct = totalOnTimeChecks ? (onTimeHits / totalOnTimeChecks) * 100 : 0;

  const totalMiles = loadedMiles + deadheadMiles;
  const deadheadPct = totalMiles ? (deadheadMiles / totalMiles) * 100 : 0;

  const activeDays = new Set(
    filteredDispatches.map(d => {
      const dt = d.completedAt?.toDate ? d.completedAt.toDate() : new Date(d.completedAt || Date.now());
      return dt.toLocaleDateString();
    })
  ).size;
  const utilization = activeDays ? filteredDispatches.length / activeDays : 0;

  setText(revenueValue, formatMoney(revenue));
  setText(rpmValue, loadedMiles ? `$${rpm.toFixed(2)}` : "�");
  setText(marginValue, revenue ? `${marginPct.toFixed(1)}%` : "�");
  setText(onTimeValue, formatPercent(onTimePct));
  setText(deadheadValue, formatPercent(deadheadPct));
  setText(utilizationValue, activeDays ? utilization.toFixed(2) : "�");
  setText(fuelCostValue, formatMoney(fuelCost));
  setText(maintenanceCostValue, formatMoney(maintenanceCost));
}

function groupByDay(dispatches) {
  const map = new Map();

  dispatches.forEach(d => {
    const dt = d.completedAt?.toDate ? d.completedAt.toDate() : new Date(d.completedAt || Date.now());
    const key = dt.toLocaleDateString();
    if (!map.has(key)) {
      map.set(key, {
        date: key,
        revenue: 0,
        miles: 0,
        fuel: 0,
        maintenance: 0,
        deadhead: 0
      });
    }
    const row = map.get(key);
    row.revenue += d.revenue;
    row.miles += d.miles;
    row.fuel += d.fuelCost;
    row.maintenance += d.maintenanceCost;
    row.deadhead += d.deadheadMiles;
  });

  return [...map.values()].map(r => ({
    ...r,
    margin: r.revenue - r.fuel - r.maintenance,
    rpm: r.miles ? r.revenue / r.miles : 0
  }));
}

function updateBestWorstDay() {
  const daily = groupByDay(filteredDispatches);

  if (!daily.length) {
    setText(bestDayText, "No day-level data available.");
    setText(worstDayText, "No day-level data available.");
    return;
  }

  const best = [...daily].sort((a, b) => b.margin - a.margin)[0];
  const worst = [...daily].sort((a, b) => a.margin - b.margin)[0];

  setText(bestDayText, `${best.date} � Margin ${formatMoney(best.margin)} � RPM $${best.rpm.toFixed(2)}`);
  setText(worstDayText, `${worst.date} � Margin ${formatMoney(worst.margin)} � RPM $${worst.rpm.toFixed(2)}`);
}

function buildLaneMap() {
  const map = new Map();

  filteredDispatches.forEach(d => {
    const lane = `${d.pickupCity}, ${d.pickupState} ? ${d.deliveryCity}, ${d.deliveryState}`;
    if (!map.has(lane)) {
      map.set(lane, {
        lane,
        loads: 0,
        miles: 0,
        revenue: 0,
        fuel: 0,
        maintenance: 0,
        deadhead: 0,
        onTimeHits: 0,
        onTimeChecks: 0
      });
    }

    const row = map.get(lane);
    row.loads += 1;
    row.miles += d.miles;
    row.revenue += d.revenue;
    row.fuel += d.fuelCost;
    row.maintenance += d.maintenanceCost;
    row.deadhead += d.deadheadMiles;
    row.onTimeHits += (d.onTimePickup ? 1 : 0) + (d.onTimeDelivery ? 1 : 0);
    row.onTimeChecks += 2;
  });

  return [...map.values()].map(row => {
    const rpm = row.miles ? row.revenue / row.miles : 0;
    const margin = row.revenue ? ((row.revenue - row.fuel - row.maintenance) / row.revenue) * 100 : 0;
    const onTime = row.onTimeChecks ? (row.onTimeHits / row.onTimeChecks) * 100 : 0;
    const deadheadPct = (row.miles + row.deadhead) ? (row.deadhead / (row.miles + row.deadhead)) * 100 : 0;
    const risk = margin < 12 || deadheadPct > 20 ? "High" : margin < 20 || deadheadPct > 12 ? "Medium" : "Low";

    return {
      ...row,
      avgMiles: row.loads ? row.miles / row.loads : 0,
      avgRpm: rpm,
      marginPct: margin,
      onTimePct: onTime,
      deadheadPct,
      risk
    };
  }).sort((a, b) => (b[laneSortMetric] ?? 0) - (a[laneSortMetric] ?? 0));
}

function renderLanePerformance() {
  const rows = buildLaneMap();

  if (!rows.length) {
    lanePerformanceBody.innerHTML = `<tr><td colspan="9" class="tmuted" style="padding:16px;">No lane analytics available.</td></tr>`;
    return;
  }

  lanePerformanceBody.innerHTML = rows.map((row, index) => `
    <tr class="laneRow" data-lane="${index}">
      <td><strong>${row.lane}</strong></td>
      <td>${row.loads}</td>
      <td>${row.avgMiles.toFixed(0)}</td>
      <td><strong>$${row.avgRpm.toFixed(2)}</strong></td>
      <td><span class="badge">${row.marginPct.toFixed(1)}%</span></td>
      <td><span class="badge">${row.onTimePct.toFixed(1)}%</span></td>
      <td>${row.deadheadPct.toFixed(1)}%</td>
      <td><span class="badge">${row.risk}</span></td>
      <td>
        <button class="linkBtn laneOpenBtn" type="button" data-lane="${row.lane}">Open</button>
        <button class="linkBtn laneOptimizeBtn" type="button" data-lane="${row.lane}">Optimize</button>
      </td>
    </tr>
  `).join("");

  document.querySelectorAll(".laneOpenBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (globalSearch) globalSearch.value = btn.dataset.lane || "";
      applyFilters();
      showToast(`Filtered analytics to ${btn.dataset.lane}.`);
    });
  });

  document.querySelectorAll(".laneOptimizeBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      const lane = buildLaneMap().find((row) => row.lane === btn.dataset.lane);
      if (!lane) return;
      copyText(
        `Lane: ${lane.lane}\nLoads: ${lane.loads}\nDeadhead: ${lane.deadheadPct.toFixed(1)}%\nMargin: ${lane.marginPct.toFixed(1)}%\nSuggested action: tighten reload planning and review pricing for this lane.`,
        `Optimization note copied for ${lane.lane}.`
      );
    });
  });
}

function buildDriverMap() {
  const map = new Map();

  filteredDispatches.forEach(d => {
    const key = d.driverName || d.driverId || "Unassigned";
    if (!map.has(key)) {
      map.set(key, {
        driver: key,
        loads: 0,
        onTimeHits: 0,
        onTimeChecks: 0,
        docsSpeedScore: 0,
        incidentsCount: 0,
        fuelCost: 0,
        revenue: 0
      });
    }

    const row = map.get(key);
    row.loads += 1;
    row.onTimeHits += (d.onTimePickup ? 1 : 0) + (d.onTimeDelivery ? 1 : 0);
    row.onTimeChecks += 2;
    row.docsSpeedScore += d.docsSpeedScore;
    row.incidentsCount += d.incidentsCount;
    row.fuelCost += d.fuelCost;
    row.revenue += d.revenue;
  });

  return [...map.values()].map(row => {
    const onTimePct = row.onTimeChecks ? (row.onTimeHits / row.onTimeChecks) * 100 : 0;
    const avgDocsScore = row.loads ? row.docsSpeedScore / row.loads : 0;
    const score = Math.max(0, Math.min(100, (onTimePct * 0.6) + (avgDocsScore * 0.3) - (row.incidentsCount * 5)));

    return {
      ...row,
      onTimePct,
      avgDocsScore,
      score
    };
  }).sort((a, b) => b.score - a.score);
}

function renderDriverScorecards() {
  const rows = buildDriverMap();

  if (!rows.length) {
    driverScorecardsList.innerHTML = `<div class="tmuted">No driver scorecards available.</div>`;
    return;
  }

  driverScorecardsList.innerHTML = rows.slice(0, 6).map(row => `
    <div class="noteItem driverRow">
      <div class="noteTop">
        <strong>${row.driver}</strong>
        <span class="badge">Score: ${row.score.toFixed(0)}</span>
      </div>
      <div class="noteBody">On-time: ${row.onTimePct.toFixed(1)}% � Docs: ${row.avgDocsScore.toFixed(1)} � Incidents: ${row.incidentsCount}</div>
      <div style="display:flex; gap:10px; margin-top:10px; flex-wrap:wrap;">
        <button class="linkBtn driverOpenBtn" type="button" data-driver="${row.driver}">Open</button>
        <button class="linkBtn driverCoachBtn" type="button" data-driver="${row.driver}">Coach</button>
      </div>
    </div>
  `).join("");

  document.querySelectorAll(".driverOpenBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (driverFilter) driverFilter.value = btn.dataset.driver || "";
      applyFilters();
      showToast(`Filtered analytics to ${btn.dataset.driver}.`);
    });
  });

  document.querySelectorAll(".driverCoachBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      const row = buildDriverMap().find((driver) => driver.driver === btn.dataset.driver);
      if (!row) return;
      copyText(
        `Driver: ${row.driver}\nScore: ${row.score.toFixed(0)}\nOn-time: ${row.onTimePct.toFixed(1)}%\nIncidents: ${row.incidentsCount}\nCoaching focus: docs speed and exception prevention.`,
        `Coaching note copied for ${row.driver}.`
      );
    });
  });
}

function updateClaimsExposure() {
  const claimsCount = filteredDispatches.reduce((sum, d) => sum + d.incidentsCount, 0);
  const estimatedExposure = claimsCount * 500;
  setText(claimsExposureText, `${claimsCount} incident(s) � Estimated exposure ${formatMoney(estimatedExposure)}.`);
}

function updateRecommendations() {
  const laneRows = buildLaneMap();
  const worstLane = laneRows.sort((a, b) => a.marginPct - b.marginPct)[0];
  const avgDeadhead = laneRows.length
    ? laneRows.reduce((sum, l) => sum + l.deadheadPct, 0) / laneRows.length
    : 0;

  if (!laneRows.length) {
    setText(recommendedActionsText, "Not enough data yet for recommendations.");
    return;
  }

  let msg = `Average deadhead is ${avgDeadhead.toFixed(1)}%. `;
  if (worstLane) {
    msg += `Watch ${worstLane.lane} � margin ${worstLane.marginPct.toFixed(1)}%.`;
  }
  setText(recommendedActionsText, msg);
}

async function loadPageData() {
  const user = auth.currentUser;
  if (!user) return;
  currentUserData = await loadResolvedUserProfile(user.uid, user);

  if ((currentUserData.status || "").toUpperCase() !== "ACTIVE") {
    showToast("Your account is not active.", true);
    window.location.href = "carrier-login.html";
    return;
  }

  if (!roleAllowedForCarrierPortal(currentUserData)) {
    showToast("You do not have access to the Carrier Portal.", true);
    window.location.href = "broker-login.html";
    return;
  }

  if (!currentUserData.carrierId) {
    showToast("No carrier is linked to this user.", true);
    return;
  }

  const carrierRef = doc(db, "tenants", "jnb_platform", "logistics", "core", "carriers", currentUserData.carrierId);
  const carrierSnap = await getDoc(carrierRef);

  if (!carrierSnap.exists()) {
    showToast("Carrier profile not found.", true);
    return;
  }

  currentCarrierData = carrierSnap.data();
  populateHeader(currentUserData, currentCarrierData);

  await updateActivity(user.uid);
  await fetchDispatches();
  await fetchInvoices();
  await fetchSettlements();
  populateFilterOptions();
  const savedView = window.localStorage.getItem(ANALYTICS_VIEW_KEY);
  if (savedView) {
    try {
      const parsed = JSON.parse(savedView);
      laneSortMetric = parsed.laneSortMetric || laneSortMetric;
      applyFilterSnapshot(parsed.filters || {});
      return;
    } catch {
      // Ignore corrupt local view data and continue with defaults.
    }
  }
  applyFilters();
}

async function handleLogout() {
  try {
    await signOut(auth);
    window.location.href = "carrier-login.html";
  } catch (error) {
    console.error("Logout error:", error);
    showToast("Unable to log out right now.", true);
  }
}

// UI
if (collapseBtn && sidebar) {
  collapseBtn.addEventListener("click", () => sidebar.classList.toggle("collapsed"));
}

if (mobileMenuBtn && sidebar) {
  mobileMenuBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", handleLogout);
}

if (newReportBtn) newReportBtn.addEventListener("click", () => openModal(reportModal));
if (refreshBtn) {
  refreshBtn.addEventListener("click", async () => {
    try {
      await loadPageData();
      showToast("Analytics refreshed.");
    } catch (error) {
      console.error(error);
      showToast("Refresh failed.", true);
    }
  });
}

if (globalSearch) globalSearch.addEventListener("input", applyFilters);
if (applyBtn) applyBtn.addEventListener("click", applyFilters);
if (dateRangeFilter) dateRangeFilter.addEventListener("change", applyFilters);
if (equipmentFilter) equipmentFilter.addEventListener("change", applyFilters);
if (driverFilter) driverFilter.addEventListener("change", applyFilters);
if (terminalFilter) terminalFilter.addEventListener("change", applyFilters);

if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    globalSearch.value = "";
    dateRangeFilter.value = "30";
    equipmentFilter.selectedIndex = 0;
    driverFilter.selectedIndex = 0;
    terminalFilter.selectedIndex = 0;
    applyFilters();
  });
}

if (createReportBtn) {
  createReportBtn.addEventListener("click", () => {
    exportAnalyticsReport();
    showToast("Analytics report created.");
    closeModal(reportModal);
  });
}

if (exportBtn) exportBtn.addEventListener("click", exportLaneAnalytics);
if (saveViewBtn) saveViewBtn.addEventListener("click", saveCurrentView);
if (scheduleBtn) scheduleBtn.addEventListener("click", saveCurrentSchedule);
if (shareBtn) {
  shareBtn.addEventListener("click", () => {
    const summary = [
      `Revenue: ${revenueValue?.textContent || ""}`,
      `RPM: ${rpmValue?.textContent || ""}`,
      `Margin: ${marginValue?.textContent || ""}`,
      `On-Time: ${onTimeValue?.textContent || ""}`,
      `Filters: ${JSON.stringify(getFilterSnapshot())}`
    ].join("\n");
    copyText(summary, "Analytics summary copied.");
  });
}
if (toggleRpmBtn) {
  toggleRpmBtn.addEventListener("click", () => {
    laneSortMetric = laneSortMetric === "avgRpm" ? "marginPct" : "avgRpm";
    renderLanePerformance();
    showToast(`Lane ranking set to ${laneSortMetric === "avgRpm" ? "RPM" : "Margin %"}.`);
  });
}
if (compareBtn) compareBtn.addEventListener("click", () => copyText(createComparisonSummary(), "Comparison summary copied."));
if (bestDayOpenBtn) {
  bestDayOpenBtn.addEventListener("click", () => {
    const best = getBestWorstRows().best;
    if (!best) {
      showToast("No best-day data available yet.", true);
      return;
    }
    window.location.href = "carrier-dispatch.html";
  });
}
if (bestDayReplayBtn) {
  bestDayReplayBtn.addEventListener("click", () => {
    const best = getBestWorstRows().best;
    if (!best) {
      showToast("No best-day data available yet.", true);
      return;
    }
    copyText(`Best day: ${best.date}\nRevenue: ${formatMoney(best.revenue)}\nMargin: ${formatMoney(best.margin)}\nRPM: $${best.rpm.toFixed(2)}`, "Best-day summary copied.");
  });
}
if (worstDayOpenBtn) worstDayOpenBtn.addEventListener("click", () => window.location.href = "carrier-dispatch.html");
if (worstDayDiagnoseBtn) {
  worstDayDiagnoseBtn.addEventListener("click", () => {
    const worst = getBestWorstRows().worst;
    if (!worst) {
      showToast("No worst-day data available yet.", true);
      return;
    }
    copyText(`Worst day: ${worst.date}\nRevenue: ${formatMoney(worst.revenue)}\nMargin: ${formatMoney(worst.margin)}\nRPM: $${worst.rpm.toFixed(2)}\nSuggested fix: review deadhead, fuel, and service failures from this day.`, "Worst-day diagnostic copied.");
  });
}
if (editCategoriesBtn) editCategoriesBtn.addEventListener("click", () => copyText("Fuel\nMaintenance\nClaims\nInsurance\nTolls", "Cost categories copied."));
if (openClaimsBtn) openClaimsBtn.addEventListener("click", () => window.location.href = "carrier-claims.html");
if (claimsExportBtn) {
  claimsExportBtn.addEventListener("click", () => {
    downloadCsv(
      `carrier_claims_exposure_${new Date().toISOString().slice(0, 10)}.csv`,
      ["load_id", "incidents"],
      filteredDispatches.filter((row) => row.incidentsCount > 0).map((row) => [row.loadId, row.incidentsCount])
    );
    showToast("Claims exposure exported.");
  });
}
if (laneMapBtn) laneMapBtn.addEventListener("click", exportLaneAnalytics);
if (exportLanesBtn) exportLanesBtn.addEventListener("click", exportLaneAnalytics);
if (scoreRulesBtn) scoreRulesBtn.addEventListener("click", () => copyText("Driver score = 60% on-time + 30% docs speed - 5 points per incident.", "Score rule summary copied."));
if (reduceDeadheadBtn) reduceDeadheadBtn.addEventListener("click", () => copyText(recommendedActionsText?.textContent || "", "Deadhead recommendation copied."));
if (improvePodBtn) improvePodBtn.addEventListener("click", () => window.location.href = "carrier-documents.html");
if (lowerFuelBtn) lowerFuelBtn.addEventListener("click", () => copyText(`Fuel cost snapshot: ${fuelCostValue?.textContent || ""}`, "Fuel snapshot copied."));

document.querySelectorAll("[data-close='true']").forEach(el => {
  el.addEventListener("click", (e) => {
    const modal = e.target.closest(".modal");
    if (modal) closeModal(modal);
  });
});

updateLocalClock();
setInterval(updateLocalClock, 30000);

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "carrier-login.html";
    return;
  }

  try {
    await loadPageData();
  } catch (error) {
    console.error("Carrier analytics page error:", error);
    showToast("Unable to load analytics page.", true);
    if (currentUserData) {
      window.location.href = getRedirectForRole(currentUserData);
    }
  }
});






