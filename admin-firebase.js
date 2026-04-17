import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  updateDoc,
  deleteDoc
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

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

const TENANT_ID = "jnb_platform";
const PUBLIC_REQUESTS_PATH = ["tenants", TENANT_ID, "logistics", "core", "public_requests"];
const PUBLIC_APPLICATIONS_PATH = ["tenants", TENANT_ID, "logistics", "core", "public_applications"];
const LEGACY_SUBMISSIONS_PATH = ["submissions"];
const ADMIN_UNLOCK_KEY = "jnb_admin_dashboard_unlocked";
const DEFAULT_PASSCODE = "JNBADMIN";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);

const adminGate = document.getElementById("adminGate");
const adminPanel = document.getElementById("adminPanel");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPass = document.getElementById("adminPass");
const adminGateMsg = document.getElementById("adminGateMsg");

const refreshBtn = document.getElementById("refreshBtn");
const exportBtn = document.getElementById("exportBtn");
const lockBtn = document.getElementById("lockBtn");
const applyFiltersBtn = document.getElementById("applyFiltersBtn");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");
const clearAllBtn = document.getElementById("clearAllBtn");

const searchInput = document.getElementById("searchInput");
const typeFilter = document.getElementById("typeFilter");
const dateFrom = document.getElementById("dateFrom");
const dateTo = document.getElementById("dateTo");
const countsLine = document.getElementById("countsLine");

const submissionsTable = document.getElementById("submissionsTable");
const tbody = submissionsTable?.querySelector("tbody");

const detailPanel = document.getElementById("detailPanel");
const detailText = document.getElementById("detailText");
const copyDetailBtn = document.getElementById("copyDetailBtn");
const deleteOneBtn = document.getElementById("deleteOneBtn");
const closeDetailBtn = document.getElementById("closeDetailBtn");

let allRows = [];
let filteredRows = [];
let selectedRow = null;
let lastDetail = "";

const detailTools = document.createElement("div");
detailTools.style.marginTop = "12px";
detailTools.innerHTML = `
  <div class="row">
    <label>
      Status
      <select id="editStatus">
        <option>New</option>
        <option>Received</option>
        <option>Contacted</option>
        <option>Reviewing</option>
        <option>Approved</option>
        <option>Rejected</option>
        <option>Closed</option>
      </select>
    </label>
    <label>
      Quick Tag
      <input id="editTag" type="text" placeholder="Example: hot lead, follow-up, qualified" />
    </label>
  </div>
  <label>
    Admin Notes
    <textarea id="editNotes" rows="4" placeholder="Internal notes only..."></textarea>
  </label>
  <div style="display:flex; gap:10px; flex-wrap:wrap;">
    <button class="btn primary" type="button" id="saveAdminBtn">Save Status/Notes</button>
  </div>
  <p class="tiny muted" id="saveMsg" style="margin-top:10px;"></p>
`;
detailPanel?.appendChild(detailTools);

const editStatus = () => document.getElementById("editStatus");
const editTag = () => document.getElementById("editTag");
const editNotes = () => document.getElementById("editNotes");
const saveAdminBtn = () => document.getElementById("saveAdminBtn");
const saveMsg = () => document.getElementById("saveMsg");

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function toDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === "function") return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = toDate(value);
  return date ? date.toLocaleString() : "";
}

function isUnlocked() {
  return window.localStorage.getItem(ADMIN_UNLOCK_KEY) === "true";
}

function setUnlocked(nextValue) {
  window.localStorage.setItem(ADMIN_UNLOCK_KEY, nextValue ? "true" : "false");
  if (adminGate) adminGate.hidden = nextValue;
  if (adminPanel) adminPanel.hidden = !nextValue;
}

function getCollectionConfigs() {
  return [
    {
      label: "public_request",
      pathSegments: PUBLIC_REQUESTS_PATH,
      typeFromData(data) {
        return data.requestType || data.type || data.sourceForm || "request";
      }
    },
    {
      label: "public_application",
      pathSegments: PUBLIC_APPLICATIONS_PATH,
      typeFromData(data) {
        return data.applicationType || data.role || data.type || "career";
      }
    },
    {
      label: "legacy_submission",
      pathSegments: LEGACY_SUBMISSIONS_PATH,
      typeFromData(data) {
        return data.type || "submission";
      }
    }
  ];
}

function summarize(row) {
  const data = row.data || {};
  const pieces = [
    data.companyName,
    data.firstName && data.lastName ? `${data.firstName} ${data.lastName}` : data.firstName || data.lastName,
    data.email,
    data.phone,
    data.origin || data.pickup,
    data.destination || data.delivery,
    data.role,
    data.requestType,
    data.serviceType,
    row.type
  ].filter(Boolean);
  return pieces.slice(0, 3).join(" | ") || row.type || row.sourceLabel;
}

function getRowText(row) {
  return [
    row.type,
    row.sourceLabel,
    row.page,
    row.summary,
    row.status,
    row.adminTag,
    row.adminNotes,
    JSON.stringify(row.data || {})
  ].join(" ").toLowerCase();
}

function showDetail(row) {
  if (!row) return;
  selectedRow = row;
  lastDetail = [
    `ID: ${row.id}`,
    `Source: ${row.sourceLabel}`,
    `Type: ${row.type}`,
    `Status: ${row.status || "New"}`,
    `Created: ${formatDate(row.createdAt)}`,
    `Page: ${row.page || ""}`,
    "",
    "DATA:",
    JSON.stringify(row.data || {}, null, 2),
    "",
    "NOTES:",
    row.adminNotes || "",
    row.text ? `\nTEXT:\n${row.text}` : ""
  ].join("\n").trim();

  if (detailText) detailText.textContent = lastDetail;
  if (detailPanel) detailPanel.hidden = false;
  if (editStatus()) editStatus().value = row.status || "New";
  if (editTag()) editTag().value = row.adminTag || "";
  if (editNotes()) editNotes().value = row.adminNotes || "";
  if (saveMsg()) saveMsg().textContent = "";
}

function hideDetail() {
  selectedRow = null;
  lastDetail = "";
  if (detailText) detailText.textContent = "";
  if (detailPanel) detailPanel.hidden = true;
}

function renderRows() {
  if (!tbody) return;
  tbody.innerHTML = filteredRows.map((row) => `
    <tr>
      <td>${escapeHtml(formatDate(row.createdAt))}</td>
      <td><span class="tag">${escapeHtml(row.type)}</span><div class="tiny muted">${escapeHtml(row.sourceLabel)}</div></td>
      <td>${escapeHtml(row.summary)}</td>
      <td><button class="btn small" type="button" data-view="${escapeHtml(row.sourceKey)}">View</button></td>
    </tr>
  `).join("");

  if (countsLine) countsLine.textContent = `Showing ${filteredRows.length} of ${allRows.length} submissions.`;
}

function applyFilters() {
  const search = String(searchInput?.value || "").trim().toLowerCase();
  const type = String(typeFilter?.value || "all").trim().toLowerCase();
  const fromValue = dateFrom?.value ? new Date(`${dateFrom.value}T00:00:00`) : null;
  const toValue = dateTo?.value ? new Date(`${dateTo.value}T23:59:59`) : null;

  filteredRows = allRows.filter((row) => {
    const createdAt = toDate(row.createdAt);
    if (type !== "all" && row.type.toLowerCase() !== type) return false;
    if (search && !getRowText(row).includes(search)) return false;
    if (fromValue && (!createdAt || createdAt < fromValue)) return false;
    if (toValue && (!createdAt || createdAt > toValue)) return false;
    return true;
  });

  renderRows();
}

async function loadRows() {
  const results = [];

  for (const config of getCollectionConfigs()) {
    const ref = collection(db, ...config.pathSegments);
    let snap;
    try {
      snap = await getDocs(query(ref, orderBy("createdAt", "desc")));
    } catch {
      snap = await getDocs(ref);
    }

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const createdAt = data.createdAt || data.updatedAt || data.createdAtISO || null;
      const type = String(config.typeFromData(data) || "submission").trim();
      results.push({
        id: docSnap.id,
        sourceKey: `${config.pathSegments.join("/")}/${docSnap.id}`,
        sourcePath: config.pathSegments,
        sourceLabel: config.label,
        type,
        status: data.status || "New",
        page: data.page || data.sourcePage || data.originPage || "",
        text: data.text || "",
        adminNotes: data.adminNotes || "",
        adminTag: data.adminTag || "",
        createdAt,
        data,
        summary: summarize({ type, sourceLabel: config.label, page: data.page || "", data })
      });
    });
  }

  allRows = results.sort((a, b) => {
    const aTime = toDate(a.createdAt)?.getTime() || 0;
    const bTime = toDate(b.createdAt)?.getTime() || 0;
    return bTime - aTime;
  });

  filteredRows = [...allRows];
  applyFilters();
}

async function saveSelectedRow() {
  if (!selectedRow) return;

  const nextStatus = String(editStatus()?.value || "New").trim();
  const nextTag = String(editTag()?.value || "").trim();
  const nextNotes = String(editNotes()?.value || "").trim();

  try {
    await updateDoc(doc(db, ...selectedRow.sourcePath, selectedRow.id), {
      status: nextStatus,
      adminTag: nextTag,
      adminNotes: nextNotes,
      updatedAt: new Date().toISOString()
    });

    selectedRow.status = nextStatus;
    selectedRow.adminTag = nextTag;
    selectedRow.adminNotes = nextNotes;
    selectedRow.data = {
      ...selectedRow.data,
      status: nextStatus,
      adminTag: nextTag,
      adminNotes: nextNotes
    };
    selectedRow.summary = summarize(selectedRow);
    if (saveMsg()) saveMsg().textContent = "Saved.";
    applyFilters();
    showDetail(selectedRow);
  } catch (error) {
    console.error(error);
    if (saveMsg()) saveMsg().textContent = "Save failed. Check Firestore rules.";
  }
}

async function deleteSelectedRow() {
  if (!selectedRow) return;
  if (!window.confirm(`Delete ${selectedRow.type} record ${selectedRow.id}?`)) return;

  try {
    await deleteDoc(doc(db, ...selectedRow.sourcePath, selectedRow.id));
    allRows = allRows.filter((row) => row.sourceKey !== selectedRow.sourceKey);
    filteredRows = filteredRows.filter((row) => row.sourceKey !== selectedRow.sourceKey);
    hideDetail();
    renderRows();
  } catch (error) {
    console.error(error);
    if (saveMsg()) saveMsg().textContent = "Delete failed. Check Firestore rules.";
  }
}

function exportCsv() {
  const headers = ["id", "source", "type", "status", "createdAt", "summary", "page", "adminTag", "adminNotes", "data_json"];
  const lines = [headers.join(",")];

  filteredRows.forEach((row) => {
    lines.push([
      csvCell(row.id),
      csvCell(row.sourceLabel),
      csvCell(row.type),
      csvCell(row.status || "New"),
      csvCell(formatDate(row.createdAt)),
      csvCell(row.summary),
      csvCell(row.page || ""),
      csvCell(row.adminTag || ""),
      csvCell(row.adminNotes || ""),
      csvCell(JSON.stringify(row.data || {}))
    ].join(","));
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `jnb_admin_submissions_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function clearFilters() {
  if (searchInput) searchInput.value = "";
  if (typeFilter) typeFilter.value = "all";
  if (dateFrom) dateFrom.value = "";
  if (dateTo) dateTo.value = "";
  applyFilters();
}

function bindEvents() {
  adminLoginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const expectedPasscode = window.localStorage.getItem("jnb_admin_passcode") || DEFAULT_PASSCODE;
    if (String(adminPass?.value || "").trim() !== expectedPasscode) {
      if (adminGateMsg) adminGateMsg.textContent = "Incorrect passcode.";
      return;
    }
    setUnlocked(true);
    if (adminGateMsg) adminGateMsg.textContent = "";
    await loadRows();
  });

  refreshBtn?.addEventListener("click", loadRows);
  exportBtn?.addEventListener("click", exportCsv);
  lockBtn?.addEventListener("click", () => {
    setUnlocked(false);
    hideDetail();
  });
  applyFiltersBtn?.addEventListener("click", applyFilters);
  clearFiltersBtn?.addEventListener("click", clearFilters);
  clearAllBtn?.addEventListener("click", () => {
    filteredRows = [];
    renderRows();
  });

  searchInput?.addEventListener("input", applyFilters);
  typeFilter?.addEventListener("change", applyFilters);
  dateFrom?.addEventListener("change", applyFilters);
  dateTo?.addEventListener("change", applyFilters);

  submissionsTable?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    const row = allRows.find((item) => item.sourceKey === button.dataset.view);
    if (row) showDetail(row);
  });

  copyDetailBtn?.addEventListener("click", async () => {
    if (!lastDetail) return;
    try {
      await navigator.clipboard.writeText(lastDetail);
      copyDetailBtn.textContent = "Copied!";
      setTimeout(() => {
        copyDetailBtn.textContent = "Copy";
      }, 1200);
    } catch (error) {
      console.error(error);
    }
  });

  closeDetailBtn?.addEventListener("click", hideDetail);
  deleteOneBtn?.addEventListener("click", deleteSelectedRow);
  saveAdminBtn()?.addEventListener("click", saveSelectedRow);
}

bindEvents();
setUnlocked(isUnlocked());
if (isUnlocked()) {
  loadRows().catch((error) => {
    console.error("Admin dashboard load failed:", error);
    if (countsLine) countsLine.textContent = "Unable to load Firestore submissions. Check collection paths or rules.";
  });
}

