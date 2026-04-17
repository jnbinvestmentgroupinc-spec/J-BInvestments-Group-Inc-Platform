import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
const TENANT_ID = "jnb_platform";
const CORE_ROOT = `tenants/${TENANT_ID}/logistics/core`;
const EQUIPMENT_TYPES = [
  "Dry Van",
  "Reefer",
  "Flatbed",
  "Step Deck",
  "Conestoga",
  "Power Only",
  "Box Truck",
  "Straight Truck",
  "Sprinter Van",
  "Cargo Van",
  "Hotshot",
  "Curtainside",
  "Lowboy",
  "RGN",
  "Double Drop",
  "Extendable Flatbed",
  "Multi-Axle",
  "Tanker",
  "Pneumatic Tanker",
  "Hopper Bottom",
  "End Dump",
  "Walking Floor",
  "Auto Hauler",
  "Container Chassis",
  "Intermodal Container",
  "Liftgate",
  "Hazmat",
  "Team Required",
  "Temperature Controlled",
  "Oversize / Permit",
  "Partial"
];

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);

const els = {
  shipperLoadForm: document.getElementById("shipperLoadForm"),
  dashboardStatus: document.getElementById("dashboardStatus"),
  shipperUserName: document.getElementById("shipperUserName"),
  shipperCompanyName: document.getElementById("shipperCompanyName"),
  shipperLoadsCount: document.getElementById("shipperLoadsCount"),
  shipperOpenCount: document.getElementById("shipperOpenCount"),
  shipperIdText: document.getElementById("shipperIdText"),
  shipperContactText: document.getElementById("shipperContactText"),
  shipperEmailText: document.getElementById("shipperEmailText"),
  shipperStatusText: document.getElementById("shipperStatusText"),
  shipperLoadsTableBody: document.getElementById("shipperLoadsTableBody"),
  slCommodity: document.getElementById("slCommodity"),
  slEquipment: document.getElementById("slEquipment"),
  slWeight: document.getElementById("slWeight"),
  slPickupDate: document.getElementById("slPickupDate"),
  slOriginCity: document.getElementById("slOriginCity"),
  slDestinationCity: document.getElementById("slDestinationCity"),
  slBudget: document.getElementById("slBudget"),
  slReference: document.getElementById("slReference"),
  slNotes: document.getElementById("slNotes")
};

const state = {
  profile: null,
  firebaseUser: null,
  shipperId: "",
  shipperDoc: null,
  postedLoads: []
};

function setText(el, value) {
  if (el) el.textContent = value ?? "";
}

function getDisplayName(profile) {
  return (
    profile?.displayName ||
    profile?.fullName ||
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") ||
    profile?.email ||
    "Shipper"
  );
}

function statusLabel(value) {
  return String(value || "OPEN").replaceAll("_", " ");
}

function normalizeStatus(value) {
  return String(value || "").trim().toUpperCase();
}

function statusClass(value) {
  const normalized = normalizeStatus(value);
  if (["OPEN", "NEW", "POSTED"].includes(normalized)) return "status-pill status-submitted";
  if (["MATCHING", "IN_PROGRESS", "ASSIGNED"].includes(normalized)) return "status-pill status-reviewing";
  if (["CLOSED", "COMPLETED", "DELIVERED"].includes(normalized)) return "status-pill status-approved";
  if (["CANCELLED", "REJECTED"].includes(normalized)) return "status-pill status-rejected";
  return "status-pill status-pending";
}

function formatDate(value) {
  if (!value) return "-";
  if (typeof value.toDate === "function") return value.toDate().toLocaleString();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000).toLocaleString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleString();
}

function setDashboardStatus(message, type = "info") {
  if (!els.dashboardStatus) return;
  els.dashboardStatus.className = `jnb-status ${type}`;
  els.dashboardStatus.textContent = message;
}

function getShipperId(profile, firebaseUser) {
  return profile?.shipperId || profile?.businessId || firebaseUser?.uid || "";
}

function populateEquipmentOptions() {
  if (!els.slEquipment) return;
  els.slEquipment.innerHTML = EQUIPMENT_TYPES.map((item) => `<option value="${item}">${item}</option>`).join("");
  els.slEquipment.value = "Dry Van";
}

function normalizeEquipmentValue(value) {
  const raw = String(value || "").trim();
  const map = {
    VAN: "Dry Van",
    REEFER: "Reefer",
    FLATBED: "Flatbed",
    STEP_DECK: "Step Deck",
    POWER_ONLY: "Power Only"
  };
  return map[raw] || raw || "Dry Van";
}

async function ensureShipperDoc(profile, firebaseUser) {
  const shipperId = getShipperId(profile, firebaseUser);
  if (!shipperId) throw new Error("No shipper id was found for this account.");

  const shipperRef = doc(db, `${CORE_ROOT}/shippers/${shipperId}`);
  const shipperSnap = await getDoc(shipperRef);

  const payload = {
    shipperId,
    userId: firebaseUser?.uid || profile?.uid || "",
    brokerId: "",
    companyName: profile?.profile?.companyName || profile?.displayName || profile?.email || "Shipper Account",
    dbaName: profile?.profile?.dbaName || "",
    contactName: getDisplayName(profile),
    email: profile?.email || "",
    phone: profile?.phone || "",
    website: profile?.profile?.companyWebsite || "",
    accountType: profile?.planType || "SHIPPER_ENTERPRISE",
    status: profile?.status || "ACTIVE",
    address: profile?.address || {},
    billingProfile: {
      paymentTerms: "NET_30",
      billingEmail: profile?.email || ""
    },
    riskProfile: {
      level: "LOW"
    },
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser?.uid || profile?.uid || ""
  };

  if (!shipperSnap.exists()) {
    payload.createdAt = serverTimestamp();
  }

  await setDoc(shipperRef, payload, { merge: true });

  const resolved = await getDoc(shipperRef);
  return { shipperId, shipperData: resolved.exists() ? resolved.data() : payload };
}

async function loadPostedLoads(shipperId) {
  const snap = await getDocs(
    query(
      collection(db, `${CORE_ROOT}/public_requests`),
      where("shipperId", "==", shipperId),
      limit(200)
    )
  );

  return snap.docs
    .map((entry) => ({ id: entry.id, ...entry.data() }))
    .sort((a, b) => {
      const aTime = a.createdAt?.seconds || a.updatedAt?.seconds || 0;
      const bTime = b.createdAt?.seconds || b.updatedAt?.seconds || 0;
      return bTime - aTime;
    });
}

function renderPostedLoads(rows) {
  if (!els.shipperLoadsTableBody) return;
  if (!rows.length) {
    els.shipperLoadsTableBody.innerHTML =
      `<tr><td colspan="6" class="jnb-empty">No shipper load posts yet. Submit one above to start.</td></tr>`;
    return;
  }

  els.shipperLoadsTableBody.innerHTML = rows.slice(0, 15).map((row) => `
    <tr>
      <td>${row.requestId || row.id}</td>
      <td>${row.originCity || "-"} -> ${row.destinationCity || "-"}</td>
      <td>${row.commodity || "-"}</td>
      <td>${row.pickupDate || "-"}</td>
      <td><span class="${statusClass(row.status)}">${statusLabel(row.status)}</span></td>
      <td>${formatDate(row.createdAt)}</td>
    </tr>
  `).join("");
}

function renderProfile() {
  const profile = state.profile;
  const shipper = state.shipperDoc || {};
  const openCount = state.postedLoads.filter((row) => ["OPEN", "NEW", "POSTED", "MATCHING"].includes(normalizeStatus(row.status))).length;

  setText(els.shipperUserName, getDisplayName(profile));
  setText(els.shipperCompanyName, shipper.companyName || shipper.dbaName || getDisplayName(profile));
  setText(els.shipperLoadsCount, String(state.postedLoads.length));
  setText(els.shipperOpenCount, String(openCount));
  setText(els.shipperIdText, state.shipperId || "-");
  setText(els.shipperContactText, shipper.contactName || getDisplayName(profile));
  setText(els.shipperEmailText, shipper.email || profile?.email || "-");
  setText(els.shipperStatusText, statusLabel(shipper.status || profile?.status || "ACTIVE"));
  renderPostedLoads(state.postedLoads);
}

function clearLoadForm() {
  [
    els.slCommodity,
    els.slWeight,
    els.slPickupDate,
    els.slOriginCity,
    els.slDestinationCity,
    els.slBudget,
    els.slReference,
    els.slNotes
  ].forEach((el) => {
    if (el) el.value = "";
  });

  if (els.slEquipment) els.slEquipment.value = "Dry Van";
}

async function createShipperLoadRequest() {
  const commodity = String(els.slCommodity?.value || "").trim();
  const equipmentType = normalizeEquipmentValue(els.slEquipment?.value || "Dry Van");
  const pickupDate = String(els.slPickupDate?.value || "").trim();
  const originCity = String(els.slOriginCity?.value || "").trim();
  const destinationCity = String(els.slDestinationCity?.value || "").trim();
  const weightLbs = Number(els.slWeight?.value || 0);
  const budgetAmount = Number(els.slBudget?.value || 0);
  const shipperRef = String(els.slReference?.value || "").trim();
  const notes = String(els.slNotes?.value || "").trim();

  if (!commodity || !pickupDate || !originCity || !destinationCity || !weightLbs) {
    throw new Error("Commodity, route, pickup date, and weight are required.");
  }

  const requestRef = doc(collection(db, `${CORE_ROOT}/public_requests`));
  const shipperLoadRef = doc(db, `${CORE_ROOT}/shippers/${state.shipperId}/loads/${requestRef.id}`);
  const now = serverTimestamp();
  const companyName = state.shipperDoc?.companyName || state.shipperDoc?.dbaName || getDisplayName(state.profile);

  const payload = {
    requestId: requestRef.id,
    sourceForm: "shipper_dashboard",
    requestType: "shipper_load_post",
    status: "OPEN",
    shipperId: state.shipperId,
    shipperName: companyName,
    companyName,
    userId: state.firebaseUser?.uid || state.profile?.uid || "",
    email: state.profile?.email || "",
    phone: state.shipperDoc?.phone || state.profile?.phone || "",
    contactName: state.shipperDoc?.contactName || getDisplayName(state.profile),
    commodity,
    equipmentType,
    weightLbs,
    pickupDate,
    originCity,
    destinationCity,
    budgetAmount,
    shipperRef,
    notes,
    brokerId: "",
    createdAt: now,
    updatedAt: now,
    createdBy: state.firebaseUser?.uid || state.profile?.uid || "",
    updatedBy: state.firebaseUser?.uid || state.profile?.uid || ""
  };

  await Promise.all([
    setDoc(requestRef, payload, { merge: true }),
    setDoc(shipperLoadRef, payload, { merge: true })
  ]);
}

async function refreshDashboard() {
  setDashboardStatus("Loading shipper workspace...");
  const ensured = await ensureShipperDoc(state.profile, state.firebaseUser);
  state.shipperId = ensured.shipperId;
  state.shipperDoc = ensured.shipperData;
  state.postedLoads = await loadPostedLoads(state.shipperId);
  renderProfile();
  setDashboardStatus("Shipper workspace loaded.", "success");
}

async function boot(detail) {
  const { profile, firebaseUser, isLoggedIn } = detail || {};
  if (!isLoggedIn || !profile) return;
  populateEquipmentOptions();
  state.profile = profile;
  state.firebaseUser = firebaseUser;
  await refreshDashboard();
}

document.addEventListener("jnb-auth-ready", async (event) => {
  try {
    await boot(event.detail);
  } catch (error) {
    console.error("Shipper dashboard load error:", error);
    setDashboardStatus(error.message || "Unable to load the shipper dashboard.", "error");
  }
});

if (window.JNB_AUTH?.ready) {
  boot({
    profile: window.JNB_AUTH.profile,
    firebaseUser: window.JNB_AUTH.firebaseUser,
    isLoggedIn: window.JNB_AUTH.isLoggedIn
  }).catch((error) => {
    console.error("Shipper dashboard immediate boot error:", error);
    setDashboardStatus(error.message || "Unable to load the shipper dashboard.", "error");
  });
}

els.shipperLoadForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    setDashboardStatus("Posting shipper load...");
    await createShipperLoadRequest();
    clearLoadForm();
    await refreshDashboard();
    setDashboardStatus("Load posted successfully.", "success");
  } catch (error) {
    console.error("Shipper load post error:", error);
    setDashboardStatus(error.message || "Unable to post load request.", "error");
  }
});
