import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  addDoc,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where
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

const FIRESTORE_DB_ID = 'jnbinvestmentsgroupinc';

const TENANT_ID = "jnb_platform";
const CORE_ROOT = `tenants/${TENANT_ID}/logistics/core`;

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);
const REVIEW_ROLES = new Set(["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN", "OWNER", "OWNER_ADMIN"]);
const runtime = {
  profile: null,
  firebaseUser: null,
  brokerId: "",
  opportunities: []
};

const els = {
  refreshDashboardBtn: document.getElementById("refreshDashboardBtn"),
  dashboardStatus: document.getElementById("dashboardStatus"),
  agentApplicationStatus: document.getElementById("agentApplicationStatus"),
  agentApplicationStatusSub: document.getElementById("agentApplicationStatusSub"),
  agentOpportunitiesCount: document.getElementById("agentOpportunitiesCount"),
  agentCommissionTotal: document.getElementById("agentCommissionTotal"),
  applicationReviewText: document.getElementById("applicationReviewText"),
  portalAccessText: document.getElementById("portalAccessText"),
  nextRecommendedStep: document.getElementById("nextRecommendedStep"),
  profileFullName: document.getElementById("profileFullName"),
  profileEmail: document.getElementById("profileEmail"),
  profilePhone: document.getElementById("profilePhone"),
  profileRole: document.getElementById("profileRole"),
  profileStatus: document.getElementById("profileStatus"),
  profilePrimaryModule: document.getElementById("profilePrimaryModule"),
  agentRecentTableBody: document.getElementById("agentRecentTableBody"),
  agentOpportunityForm: document.getElementById("agentOpportunityForm"),
  submitOpportunityBtn: document.getElementById("submitOpportunityBtn"),
  agentOpportunityTableBody: document.getElementById("agentOpportunityTableBody"),
  op_companyName: document.getElementById("op_companyName"),
  op_contactName: document.getElementById("op_contactName"),
  op_contactEmail: document.getElementById("op_contactEmail"),
  op_contactPhone: document.getElementById("op_contactPhone"),
  op_originCity: document.getElementById("op_originCity"),
  op_originState: document.getElementById("op_originState"),
  op_destinationCity: document.getElementById("op_destinationCity"),
  op_destinationState: document.getElementById("op_destinationState"),
  op_pickupDate: document.getElementById("op_pickupDate"),
  op_equipmentType: document.getElementById("op_equipmentType"),
  op_mode: document.getElementById("op_mode"),
  op_customerRate: document.getElementById("op_customerRate"),
  op_commodity: document.getElementById("op_commodity"),
  op_weight: document.getElementById("op_weight"),
  op_notes: document.getElementById("op_notes"),
  commissionPipelineText: document.getElementById("commissionPipelineText"),
  commissionApprovedText: document.getElementById("commissionApprovedText"),
  commissionPaidText: document.getElementById("commissionPaidText")
};

function setText(el, value) {
  if (el) el.textContent = value ?? "";
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "-";
  if (typeof value.toDate === "function") return value.toDate().toLocaleString();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000).toLocaleString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "-" : parsed.toLocaleString();
}

function normalizeStatus(status) {
  return String(status || "pending").trim().toLowerCase();
}

function statusClass(status) {
  const value = normalizeStatus(status);
  if (["submitted", "new", "in_progress", "pending"].includes(value)) return "status-pill status-submitted";
  if (["reviewing", "under_review", "pending_review"].includes(value)) return "status-pill status-reviewing";
  if (["approved", "active"].includes(value)) return "status-pill status-approved";
  if (["rejected", "denied"].includes(value)) return "status-pill status-rejected";
  return "status-pill status-pending";
}

function statusLabel(status) {
  return String(status || "Pending").replaceAll("_", " ");
}

function statusKey(status) {
  return String(status || "").trim().toUpperCase();
}

function setDashboardStatus(message, type = "info") {
  if (!els.dashboardStatus) return;
  els.dashboardStatus.className = `jnb-status ${type}`;
  els.dashboardStatus.textContent = message;
}

function roleKey(role) {
  return String(role || "").trim().toUpperCase();
}

function canReviewOpportunities(profile) {
  return REVIEW_ROLES.has(roleKey(profile?.role));
}

function resolveBrokerId(profile, latestApplication) {
  return profile?.brokerId
    || profile?.businessId
    || latestApplication?.brokerId
    || latestApplication?.targetBrokerId
    || "";
}

function parseAmount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function generateLoadId() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 900 + 100);
  return `AG-${yy}${mm}${dd}-${hh}${min}-${rand}`;
}

function generateActivityId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `act_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function opportunityStatusPill(opportunity) {
  const base = opportunity.reviewStatus || opportunity.status || "PENDING_REVIEW";
  return `<span class="${statusClass(base)}">${statusLabel(base)}</span>`;
}

async function findAgentApplications(profile, firebaseUser) {
  const matches = new Map();
  const queries = [];

  if (firebaseUser?.uid) {
    queries.push(getDocs(query(collectionGroup(db, "agent_applications"), where("convertedRecords.authUid", "==", firebaseUser.uid), limit(20))));
  }
  if (profile?.email) {
    queries.push(getDocs(query(collectionGroup(db, "agent_applications"), where("personalInfo.email", "==", profile.email), limit(20))));
  }

  const snapshots = await Promise.all(queries);
  snapshots.forEach((snap) => {
    snap.docs.forEach((entry) => {
      matches.set(entry.id, {
        id: entry.id,
        path: entry.ref.path,
        ...entry.data()
      });
    });
  });

  return [...matches.values()].sort((a, b) => {
    const aTime = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
    const bTime = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
    return bTime - aTime;
  });
}

async function findAgentOpportunities(profile, firebaseUser, brokerId) {
  if (!brokerId) return [];
  const snap = await getDocs(query(collection(db, `${CORE_ROOT}/brokers/${brokerId}/agent_opportunities`), limit(300)));
  const all = snap.docs.map((entry) => ({ id: entry.id, path: entry.ref.path, ...entry.data() }));
  const reviewer = canReviewOpportunities(profile);
  const uid = firebaseUser?.uid || "";
  const email = String(profile?.email || "").toLowerCase();

  const filtered = reviewer
    ? all
    : all.filter((row) => {
      const rowEmail = String(row.agentEmail || "").toLowerCase();
      return row.agentUid === uid || (email && rowEmail === email);
    });

  return filtered.sort((a, b) => {
    const aTime = a.updatedAt?.seconds || a.createdAt?.seconds || 0;
    const bTime = b.updatedAt?.seconds || b.createdAt?.seconds || 0;
    return bTime - aTime;
  });
}

async function loadBrokerName(brokerId) {
  if (!brokerId) return "-";
  try {
    const snap = await getDoc(doc(db, `${CORE_ROOT}/brokers/${brokerId}`));
    if (!snap.exists()) return brokerId;
    const data = snap.data();
    return data.companyName || data.dbaName || brokerId;
  } catch {
    return brokerId;
  }
}

async function findAgentCommissions(profile) {
  const brokerId = profile?.brokerId || profile?.businessId;
  if (!brokerId) return [];

  const snap = await getDocs(query(collection(db, `${CORE_ROOT}/brokers/${brokerId}/commissions`), limit(200)));
  const displayName = String(profile.displayName || profile.fullName || "").toLowerCase();
  const email = String(profile.email || "").toLowerCase();

  return snap.docs
    .map((entry) => ({ id: entry.id, ...entry.data() }))
    .filter((row) => {
      const haystack = JSON.stringify(row).toLowerCase();
      return (!displayName && !email) || haystack.includes(displayName) || haystack.includes(email);
    });
}

function renderRecentRecords(applications, commissions) {
  if (!els.agentRecentTableBody) return;
  const rows = [
    ...applications.map((app) => ({
      type: "Application",
      id: app.applicationNumber || app.applicationId || app.id,
      status: statusLabel(app.status || app.reviewStatus || "pending"),
      updated: formatDate(app.updatedAt || app.createdAt),
      notes: app.positionTitle || app.roleTarget || "Freight Agent"
    })),
    ...commissions.slice(0, 8).map((item) => ({
      type: "Commission",
      id: item.commissionId || item.id,
      status: statusLabel(item.status || "pending"),
      updated: formatDate(item.updatedAt || item.createdAt),
      notes: money(item.commissionAmount || item.amount || 0)
    }))
  ].slice(0, 10);

  els.agentRecentTableBody.innerHTML = rows.length
    ? rows.map((row) => `
      <tr>
        <td>${row.type}</td>
        <td>${row.id}</td>
        <td><span class="${statusClass(row.status)}">${row.status}</span></td>
        <td>${row.updated}</td>
        <td>${row.notes}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="5" class="jnb-empty">No application or commission records are linked to this account yet.</td></tr>`;
}

function renderOpportunitiesTable(opportunities, profile) {
  if (!els.agentOpportunityTableBody) return;
  const reviewer = canReviewOpportunities(profile);
  els.agentOpportunityTableBody.innerHTML = opportunities.length
    ? opportunities.map((item) => {
      const lane = `${item.origin?.city || "-"}, ${item.origin?.state || "-"} -> ${item.destination?.city || "-"}, ${item.destination?.state || "-"}`;
      const actions = reviewer
        ? `
          <div class="inline-actions">
            <button class="jnb-btn jnb-btn-secondary tiny" type="button" data-op-action="approve" data-op-id="${item.id}">Approve</button>
            <button class="jnb-btn jnb-btn-secondary tiny danger" type="button" data-op-action="deny" data-op-id="${item.id}">Deny</button>
            <button class="jnb-btn jnb-btn-primary tiny" type="button" data-op-action="post" data-op-id="${item.id}">Post To Load Board</button>
          </div>
        `
        : "-";
      return `
        <tr>
          <td>${item.opportunityId || item.id}</td>
          <td>${item.customer?.companyName || item.companyName || "-"}</td>
          <td>${lane}</td>
          <td>${opportunityStatusPill(item)}</td>
          <td>${formatDate(item.updatedAt || item.createdAt)}</td>
          <td>${actions}</td>
        </tr>
      `;
    }).join("")
    : `<tr><td colspan="6" class="jnb-empty">No opportunity submissions found yet.</td></tr>`;
}

async function createOpportunityFromForm(profile, firebaseUser) {
  if (!runtime.brokerId) {
    throw new Error("Your account is not linked to a broker yet.");
  }

  const now = new Date();
  const payload = {
    opportunityId: `OP-${now.getFullYear()}-${String(now.getTime()).slice(-7)}`,
    brokerId: runtime.brokerId,
    source: "AGENT_DASHBOARD",
    status: "SUBMITTED",
    reviewStatus: "PENDING_REVIEW",
    postedToLoadBoard: false,
    agentUid: firebaseUser?.uid || "",
    agentEmail: profile?.email || "",
    agentName: profile?.displayName || profile?.fullName || profile?.email || "Freight Agent",
    customer: {
      companyName: (els.op_companyName?.value || "").trim(),
      contactName: (els.op_contactName?.value || "").trim(),
      contactEmail: (els.op_contactEmail?.value || "").trim(),
      contactPhone: (els.op_contactPhone?.value || "").trim()
    },
    origin: {
      city: (els.op_originCity?.value || "").trim(),
      state: (els.op_originState?.value || "").trim().toUpperCase()
    },
    destination: {
      city: (els.op_destinationCity?.value || "").trim(),
      state: (els.op_destinationState?.value || "").trim().toUpperCase()
    },
    pickupDate: (els.op_pickupDate?.value || "").trim(),
    mode: (els.op_mode?.value || "FTL").trim(),
    equipmentType: (els.op_equipmentType?.value || "").trim(),
    commodity: (els.op_commodity?.value || "").trim(),
    weight: parseAmount(els.op_weight?.value),
    customerRate: parseAmount(els.op_customerRate?.value),
    notes: (els.op_notes?.value || "").trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  const oppRef = await addDoc(collection(db, `${CORE_ROOT}/brokers/${runtime.brokerId}/agent_opportunities`), payload);
  await setDoc(doc(db, `${CORE_ROOT}/brokers/${runtime.brokerId}/agent_opportunities/${oppRef.id}/activity/${generateActivityId()}`), {
    type: "SUBMITTED",
    message: "Opportunity submitted by freight agent.",
    actorUid: firebaseUser?.uid || "",
    actorRole: roleKey(profile?.role),
    createdAt: serverTimestamp()
  });
}

function resetOpportunityForm() {
  els.agentOpportunityForm?.reset();
}

async function applyOpportunityReviewAction(action, opportunityId) {
  if (!runtime.brokerId) throw new Error("Broker context is missing.");
  const match = runtime.opportunities.find((item) => item.id === opportunityId);
  if (!match) throw new Error("Opportunity record not found.");

  const opportunityRef = doc(db, `${CORE_ROOT}/brokers/${runtime.brokerId}/agent_opportunities/${opportunityId}`);
  const baseUpdate = {
    updatedAt: serverTimestamp(),
    reviewedByUid: runtime.firebaseUser?.uid || "",
    reviewedByRole: roleKey(runtime.profile?.role),
    reviewedAt: serverTimestamp()
  };

  if (action === "approve") {
    await setDoc(opportunityRef, {
      ...baseUpdate,
      status: "APPROVED",
      reviewStatus: "APPROVED"
    }, { merge: true });
    return;
  }

  if (action === "deny") {
    await setDoc(opportunityRef, {
      ...baseUpdate,
      status: "DENIED",
      reviewStatus: "DENIED"
    }, { merge: true });
    return;
  }

  if (action === "post") {
    const approved = statusKey(match.reviewStatus || match.status) === "APPROVED";
    if (!approved) {
      throw new Error("Approve the opportunity first, then post it to the load board.");
    }

    const loadId = generateLoadId();
    const customerRate = parseAmount(match.customerRate);
    const loadDoc = {
      loadId,
      referenceNumber: match.opportunityId || opportunityId,
      brokerId: runtime.brokerId,
      shipperId: "",
      carrierId: "",
      driverId: "",
      unitId: "",
      status: "POSTED",
      priority: "MED",
      mode: match.mode || "FTL",
      equipmentType: match.equipmentType || "",
      commodity: match.commodity || "",
      weight: parseAmount(match.weight),
      pallets: 0,
      rate: customerRate,
      carrierPay: 0,
      grossMargin: customerRate,
      docsStatus: "Rate Con Missing",
      shipperName: match.customer?.companyName || "",
      shipperContact: match.customer?.contactName || "",
      shipperRefEmail: match.customer?.contactEmail || "",
      pickup: {
        city: match.origin?.city || "",
        state: match.origin?.state || "",
        date: match.pickupDate || ""
      },
      delivery: {
        city: match.destination?.city || "",
        state: match.destination?.state || ""
      },
      sourceType: "AGENT_OPPORTUNITY",
      sourceOpportunityId: opportunityId,
      agentUid: match.agentUid || "",
      agentName: match.agentName || "",
      ownerName: match.agentName || "",
      createdBy: runtime.firebaseUser?.uid || "",
      createdByRole: roleKey(runtime.profile?.role),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      financials: {
        customerRate,
        carrierPay: 0,
        brokerFee: customerRate
      }
    };

    await setDoc(doc(db, `${CORE_ROOT}/loads/${loadId}`), loadDoc, { merge: true });
    await setDoc(opportunityRef, {
      ...baseUpdate,
      status: "POSTED_TO_LOAD_BOARD",
      reviewStatus: "APPROVED",
      postedToLoadBoard: true,
      postedAt: serverTimestamp(),
      postedLoadId: loadId
    }, { merge: true });
  }
}

async function refreshOpportunities(profile, firebaseUser, latestApplication = null) {
  runtime.brokerId = resolveBrokerId(profile, latestApplication);
  runtime.opportunities = await findAgentOpportunities(profile, firebaseUser, runtime.brokerId);
  renderOpportunitiesTable(runtime.opportunities, profile);
  setText(els.agentOpportunitiesCount, String(runtime.opportunities.length));
}

async function renderDashboard(profile, firebaseUser) {
  setDashboardStatus("Loading agent workspace...");

  const applications = await findAgentApplications(profile, firebaseUser);
  const latestApplication = applications[0] || null;
  const commissions = await findAgentCommissions(profile);
  const brokerName = await loadBrokerName(profile.brokerId || profile.businessId || latestApplication?.brokerId);
  await refreshOpportunities(profile, firebaseUser, latestApplication);

  setText(els.agentApplicationStatus, statusLabel(latestApplication?.status || latestApplication?.reviewStatus || "No Application"));
  setText(
    els.agentApplicationStatusSub,
    latestApplication
      ? `Last updated ${formatDate(latestApplication.updatedAt || latestApplication.createdAt)}`
      : "No submitted or draft freight agent application was found for this account."
  );

  const totalCommission = commissions.reduce((sum, row) => sum + Number(row.commissionAmount || row.amount || 0), 0);
  const approvedCommission = commissions
    .filter((row) => ["approved", "ready", "paid"].includes(normalizeStatus(row.status)))
    .reduce((sum, row) => sum + Number(row.commissionAmount || row.amount || 0), 0);
  const paidCommission = commissions
    .filter((row) => normalizeStatus(row.status) === "paid")
    .reduce((sum, row) => sum + Number(row.commissionAmount || row.amount || 0), 0);

  setText(els.agentCommissionTotal, money(totalCommission));
  setText(els.applicationReviewText, latestApplication ? `Current review status: ${statusLabel(latestApplication.reviewStatus || latestApplication.status)}.` : "No application has been started or matched to this account yet.");
  setText(els.portalAccessText, `Broker: ${brokerName} | Account role: ${statusLabel(profile.role)}.`);
  setText(els.nextRecommendedStep, latestApplication ? "Keep your profile current and monitor status updates here." : "Open the application portal and submit your freight agent onboarding packet.");
  setText(els.profileFullName, profile.displayName || profile.fullName || [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "-");
  setText(els.profileEmail, profile.email || "-");
  setText(els.profilePhone, profile.phone || profile.profile?.phone || "-");
  setText(els.profileRole, statusLabel(profile.role));
  setText(els.profileStatus, statusLabel(profile.status || latestApplication?.status || "pending"));
  setText(els.profilePrimaryModule, profile.primaryModule || brokerName);

  setText(
    els.commissionPipelineText,
    commissions.length
      ? `${commissions.length} commission record(s) are currently linked to your agent profile.`
      : "No commission records available yet."
  );
  setText(els.commissionApprovedText, `${money(approvedCommission)} approved`);
  setText(els.commissionPaidText, `${money(paidCommission)} paid`);

  renderRecentRecords(
    [
      ...applications,
      ...runtime.opportunities.map((item) => ({
        applicationNumber: item.opportunityId,
        applicationId: item.id,
        status: item.status || item.reviewStatus,
        updatedAt: item.updatedAt,
        createdAt: item.createdAt,
        positionTitle: item.customer?.companyName || "Opportunity"
      }))
    ],
    commissions
  );
  setDashboardStatus(
    applications.length || runtime.opportunities.length
      ? "Agent workspace loaded."
      : "Workspace loaded. Submit your onboarding and load opportunities to start populating this dashboard.",
    "success"
  );
}

async function boot(detail) {
  const { profile, firebaseUser, isLoggedIn } = detail || {};
  if (!isLoggedIn || !profile) return;
  runtime.profile = profile;
  runtime.firebaseUser = firebaseUser;
  await renderDashboard(profile, firebaseUser);
}

document.addEventListener("jnb-auth-ready", async (event) => {
  try {
    await boot(event.detail);
  } catch (error) {
    console.error("Agent dashboard load error:", error);
    setDashboardStatus("Unable to load the agent dashboard right now.", "error");
  }
});

if (window.JNB_AUTH?.ready) {
  boot({
    profile: window.JNB_AUTH.profile,
    firebaseUser: window.JNB_AUTH.firebaseUser,
    isLoggedIn: window.JNB_AUTH.isLoggedIn
  }).catch((error) => {
    console.error("Agent dashboard immediate boot error:", error);
    setDashboardStatus("Unable to load the agent dashboard right now.", "error");
  });
}

els.refreshDashboardBtn?.addEventListener("click", async () => {
  if (!window.JNB_AUTH?.profile) return;
  try {
    await renderDashboard(window.JNB_AUTH.profile, window.JNB_AUTH.firebaseUser);
  } catch (error) {
    console.error("Agent dashboard refresh error:", error);
    setDashboardStatus("Refresh failed.", "error");
  }
});

els.agentOpportunityForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!runtime.profile || !runtime.firebaseUser) {
    setDashboardStatus("Session is not ready yet. Please reload and try again.", "error");
    return;
  }

  try {
    if (els.submitOpportunityBtn) els.submitOpportunityBtn.disabled = true;
    setDashboardStatus("Submitting opportunity for brokerage review...");
    await createOpportunityFromForm(runtime.profile, runtime.firebaseUser);
    resetOpportunityForm();
    await renderDashboard(runtime.profile, runtime.firebaseUser);
    setDashboardStatus("Opportunity submitted. Brokerage review is now pending.", "success");
  } catch (error) {
    console.error("Opportunity submission failed:", error);
    setDashboardStatus(error?.message || "Failed to submit opportunity.", "error");
  } finally {
    if (els.submitOpportunityBtn) els.submitOpportunityBtn.disabled = false;
  }
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-op-action]");
  if (!button) return;
  if (!runtime.profile || !runtime.firebaseUser) return;
  if (!canReviewOpportunities(runtime.profile)) return;

  const action = button.dataset.opAction || "";
  const opportunityId = button.dataset.opId || "";
  if (!action || !opportunityId) return;

  try {
    button.disabled = true;
    await applyOpportunityReviewAction(action, opportunityId);
    await renderDashboard(runtime.profile, runtime.firebaseUser);
    setDashboardStatus("Opportunity action completed.", "success");
  } catch (error) {
    console.error("Opportunity action failed:", error);
    setDashboardStatus(error?.message || "Unable to process this opportunity action.", "error");
  } finally {
    button.disabled = false;
  }
});

