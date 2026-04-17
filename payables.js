/* =========================
   J&B Brokerage OS — Payables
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

const state = {
  user: null,
  userDoc: null,
  brokerDoc: null,
  brokerTeamDoc: null,
  brokerId: null,
  payables: [],
  filteredPayables: [],
  selectedPayable: null,
  selectedIds: new Set()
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
  exportBtn: $("exportBtn"),
  createPayableBtn: $("createPayableBtn"),
  refreshBtn: $("refreshBtn"),

  kpiOpenAP: $("kpiOpenAP"),
  kpiDueWeek: $("kpiDueWeek"),
  kpiQuickPay: $("kpiQuickPay"),
  kpiHolds: $("kpiHolds"),

  resultsBadge: $("resultsBadge"),
  selectedBadge: $("selectedBadge"),

  f_payable: $("f_payable"),
  f_load: $("f_load"),
  f_carrier: $("f_carrier"),
  f_owner: $("f_owner"),
  f_status: $("f_status"),
  f_terms: $("f_terms"),
  f_payRun: $("f_payRun"),
  f_method: $("f_method"),
  f_dueStart: $("f_dueStart"),
  f_dueEnd: $("f_dueEnd"),
  f_amountMin: $("f_amountMin"),
  f_amountMax: $("f_amountMax"),

  quickReadyToPay: $("quickReadyToPay"),
  quickQuickPay: $("quickQuickPay"),
  quickApproval: $("quickApproval"),
  quickHolds: $("quickHolds"),
  quickDueWeek: $("quickDueWeek"),
  saveViewBtn: $("saveViewBtn"),
  resetBtn: $("resetBtn"),

  bulkApprove: $("bulkApprove"),
  bulkHold: $("bulkHold"),
  bulkPay: $("bulkPay"),
  bulkExport: $("bulkExport"),
  createPayRunBtn: $("createPayRunBtn"),
  selectAllPayables: $("selectAllPayables"),

  payablesTableBody: $("payablesTableBody"),

  payableDrawer: $("payableDrawer"),
  apDrawerTitle: $("apDrawerTitle"),
  apDrawerSub: $("apDrawerSub"),
  apDrawerStatus: $("apDrawerStatus"),
  apDrawerRisk: $("apDrawerRisk"),
  apDrawerOverview: $("apDrawerOverview"),
  apDrawerDocs: $("apDrawerDocs"),
  apDrawerApprovals: $("apDrawerApprovals"),
  apDrawerPayments: $("apDrawerPayments"),
  apDrawerDisputes: $("apDrawerDisputes"),
  apDrawerAudit: $("apDrawerAudit"),
  drawerPayBtn: $("drawerPayBtn"),
  drawerApproveBtn: $("drawerApproveBtn"),
  drawerHoldBtn: $("drawerHoldBtn"),
  drawerDocsBtn: $("drawerDocsBtn"),
  drawerQuickPayBtn: $("drawerQuickPayBtn"),
  drawerDisputeBtn: $("drawerDisputeBtn"),
  drawerPaidBtn: $("drawerPaidBtn"),
  drawerVoidBtn: $("drawerVoidBtn"),

  createPayableModal: $("createPayableModal"),
  cp_load: $("cp_load"),
  cp_payable: $("cp_payable"),
  cp_status: $("cp_status"),
  cp_terms: $("cp_terms"),
  cp_carrier: $("cp_carrier"),
  cp_mc: $("cp_mc"),
  cp_contact: $("cp_contact"),
  cp_method: $("cp_method"),
  cp_dueDate: $("cp_dueDate"),
  cp_payRun: $("cp_payRun"),
  cp_owner: $("cp_owner"),
  cp_carrierCost: $("cp_carrierCost"),
  cp_accessorials: $("cp_accessorials"),
  cp_fees: $("cp_fees"),
  cp_totalDue: $("cp_totalDue"),
  cp_chargeNotes: $("cp_chargeNotes"),
  cp_notes: $("cp_notes"),
  cp_recalc: $("cp_recalc"),
  cp_applyTemplate: $("cp_applyTemplate"),
  cp_requestDocs: $("cp_requestDocs"),
  cp_saveDraft: $("cp_saveDraft"),
  cp_sendApproval: $("cp_sendApproval"),
  cp_saveReady: $("cp_saveReady"),

  createPayRunModal: $("createPayRunModal"),
  pr_name: $("pr_name"),
  pr_type: $("pr_type"),
  pr_date: $("pr_date"),
  pr_method: $("pr_method"),
  pr_docsPolicy: $("pr_docsPolicy"),
  pr_approval: $("pr_approval"),
  pr_owner: $("pr_owner"),
  payRunPreviewBody: $("payRunPreviewBody"),
  pr_selectedCount: $("pr_selectedCount"),
  pr_totalCount: $("pr_totalCount"),
  pr_totalDue: $("pr_totalDue"),
  pr_docsIssues: $("pr_docsIssues"),
  pr_holds: $("pr_holds"),
  pr_notes: $("pr_notes"),
  pr_create: $("pr_create"),
  pr_validate: $("pr_validate"),
  pr_export: $("pr_export"),

  toastWrap: $("toastWrap")
};

auth.onAuthStateChanged(async (user) => {
  try {
    if (!user) {
      window.location.href = "broker-login.html";
      return;
    }

    state.user = user;
    await bootPayablesPage();
  } catch (error) {
    console.error("Payables boot error:", error);
    showToast("Failed to load payables page.", "error");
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
async function bootPayablesPage() {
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
  await loadSavedPayableView();
  bindUI();
  startClock();
  await loadPayables();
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

  els.refreshBtn?.addEventListener("click", loadPayables);
  els.createPayableBtn?.addEventListener("click", () => els.createPayableModal.classList.remove("hidden"));
  els.exportBtn?.addEventListener("click", exportPayables);

  [els.globalSearch, els.f_payable, els.f_load, els.f_carrier, els.f_owner, els.f_status, els.f_terms, els.f_payRun, els.f_method, els.f_dueStart, els.f_dueEnd, els.f_amountMin, els.f_amountMax].forEach(el => {
    el?.addEventListener("input", applyFilters);
    el?.addEventListener("change", applyFilters);
  });

  els.quickReadyToPay?.addEventListener("click", () => { els.f_status.value = "READY_TO_PAY"; applyFilters(); });
  els.quickQuickPay?.addEventListener("click", () => { els.f_terms.value = "QuickPay (24–48h)"; applyFilters(); });
  els.quickApproval?.addEventListener("click", () => { els.f_status.value = "APPROVAL_REQUIRED"; applyFilters(); });
  els.quickHolds?.addEventListener("click", () => { els.f_status.value = "HOLD"; applyFilters(); });
  els.quickDueWeek?.addEventListener("click", () => { resetFilters(); filterDueWeekOnly(); });

  els.saveViewBtn?.addEventListener("click", saveViewLocally);
  els.resetBtn?.addEventListener("click", resetFilters);

  els.bulkApprove?.addEventListener("click", () => bulkUpdateStatus("APPROVED", "Bulk approved"));
  els.bulkHold?.addEventListener("click", () => bulkUpdateStatus("HOLD", "Bulk hold placed"));
  els.bulkPay?.addEventListener("click", () => bulkMarkPaid());
  els.bulkExport?.addEventListener("click", exportSelectedPayables);
  els.createPayRunBtn?.addEventListener("click", openPayRunModal);
  els.selectAllPayables?.addEventListener("change", handleSelectAll);

  els.cp_recalc?.addEventListener("click", recalcPayableTotal);
  els.cp_applyTemplate?.addEventListener("click", () => showToast("Template logic can be wired next.", "info"));
  els.cp_requestDocs?.addEventListener("click", () => showToast("Document request workflow can be wired next.", "info"));
  els.cp_saveDraft?.addEventListener("click", () => savePayable("DRAFT"));
  els.cp_sendApproval?.addEventListener("click", () => savePayable("APPROVAL_REQUIRED"));
  els.cp_saveReady?.addEventListener("click", () => savePayable("READY_TO_PAY"));

  els.drawerApproveBtn?.addEventListener("click", () => drawerUpdateStatus("APPROVED"));
  els.drawerHoldBtn?.addEventListener("click", () => drawerUpdateStatus("HOLD"));
  els.drawerDisputeBtn?.addEventListener("click", () => drawerDispute());
  els.drawerPaidBtn?.addEventListener("click", () => drawerMarkPaid());
  els.drawerPayBtn?.addEventListener("click", () => drawerMarkPaid());
  els.drawerVoidBtn?.addEventListener("click", () => drawerUpdateStatus("VOID"));
  els.drawerDocsBtn?.addEventListener("click", () => drawerRequestDocs());
  els.drawerQuickPayBtn?.addEventListener("click", () => drawerQuickPayReview());

  els.pr_create?.addEventListener("click", createPayRun);
  els.pr_validate?.addEventListener("click", () => showToast("Validation complete.", "success"));
  els.pr_export?.addEventListener("click", exportSelectedPayables);

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (target?.dataset?.close === "true") {
      closeModal(els.createPayableModal);
      closeModal(els.payableDrawer);
      closeModal(els.createPayRunModal);
    }

    const row = target?.closest?.("[data-payable-key]");
    if (row?.dataset?.payableKey) {
      openPayableByKey(row.dataset.payableKey);
    }

    const selectId = target?.dataset?.selectId;
    if (selectId) toggleSelected(selectId, target.checked);

    if (target?.dataset?.payableAction === "open") {
      openPayableByKey(target.dataset.payableKey);
    }
    if (target?.dataset?.payableAction === "pay") {
      quickPay(target.dataset.payableKey);
    }
    if (target?.dataset?.payableAction === "approve") {
      quickApprove(target.dataset.payableKey);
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

async function loadPayables() {
  try {
    const brokerPayables = await getBrokerPayables();
    const carrierMirrors = await getCarrierMirrorsForBroker();

    const map = new Map();
    [...brokerPayables, ...carrierMirrors].forEach(item => {
      if (!map.has(item.key)) map.set(item.key, item);
    });

    state.payables = Array.from(map.values());
    applyFilters();
  } catch (error) {
    console.error("Failed to load payables:", error);
    showToast("Failed to load payables.", "error");
  }
}

async function getBrokerPayables() {
  try {
    const snap = await db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/payables`).limit(300).get();

    const rows = await Promise.all(snap.docs.map(async doc => {
      const data = doc.data();
      const docs = await getSubcollectionDocs(`${CORE_ROOT}/brokers/${state.brokerId}/payables/${doc.id}/documents`);
      const approvals = await getSubcollectionDocs(`${CORE_ROOT}/brokers/${state.brokerId}/payables/${doc.id}/approvals`);
      const payments = await getSubcollectionDocs(`${CORE_ROOT}/brokers/${state.brokerId}/payables/${doc.id}/payments`);
      const disputes = await getSubcollectionDocs(`${CORE_ROOT}/brokers/${state.brokerId}/payables/${doc.id}/disputes`);
      const audit = await getSubcollectionDocs(`${CORE_ROOT}/brokers/${state.brokerId}/payables/${doc.id}/audit`);

      return normalizePayable(doc.id, data, {
        sourcePath: `${CORE_ROOT}/brokers/${state.brokerId}/payables`,
        docs,
        approvals,
        payments,
        disputes,
        audit
      });
    }));

    return rows;
  } catch (error) {
    return [];
  }
}

async function getCarrierMirrorsForBroker() {
  try {
    const loadSnap = await db.collection(`${CORE_ROOT}/loads`).where("brokerId", "==", state.brokerId).limit(250).get();
    const carrierIds = [...new Set(loadSnap.docs.map(doc => doc.data().carrierId).filter(Boolean))];

    const all = await Promise.all(carrierIds.map(async carrierId => {
      const snap = await db.collection(`${CORE_ROOT}/carriers/${carrierId}/payables`).limit(100).get();
      const rows = await Promise.all(snap.docs.map(async doc => {
        const data = doc.data();
        const docs = await getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/payables/${doc.id}/documents`);
        const approvals = await getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/payables/${doc.id}/approvals`);
        const payments = await getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/payables/${doc.id}/payments`);
        const disputes = await getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/payables/${doc.id}/disputes`);
        const audit = await getSubcollectionDocs(`${CORE_ROOT}/carriers/${carrierId}/payables/${doc.id}/audit`);

        return normalizePayable(doc.id, data, {
          sourcePath: `${CORE_ROOT}/carriers/${carrierId}/payables`,
          docs,
          approvals,
          payments,
          disputes,
          audit,
          carrierId
        });
      }));
      return rows;
    }));

    return all.flat();
  } catch (error) {
    return [];
  }
}

async function getSubcollectionDocs(path) {
  try {
    const snap = await db.collection(path).limit(100).get();
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
}

function normalizePayable(id, data, extra = {}) {
  const carrierCost = safeNumber(data.carrierCost ?? data.linehaul ?? 0);
  const accessorials = safeNumber(data.accessorials ?? 0);
  const fees = safeNumber(data.fees ?? 0);
  const totalDue = safeNumber(data.totalDue ?? carrierCost + accessorials + fees);
  const paid = safeNumber(data.paidAmount ?? 0);
  const balance = safeNumber(data.balanceAmount ?? (totalDue - paid));

  return {
    key: `${extra.sourcePath}__${id}`,
    id,
    sourcePath: extra.sourcePath,
    brokerId: data.brokerId || state.brokerId,
    carrierId: data.carrierId || extra.carrierId || "",
    loadId: data.loadId || "",
    payableNumber: data.payableNumber || data.payableId || id,
    status: data.status || "DRAFT",
    carrierName: data.carrierName || "",
    mcNumber: data.mcNumber || "",
    carrierContact: data.carrierContact || "",
    dueDate: data.dueDate || null,
    terms: data.terms || "Net 7",
    paymentMethod: data.paymentMethod || "ACH",
    payRun: data.payRunName || data.payRun || "",
    carrierCost,
    accessorials,
    fees,
    totalDue,
    paid,
    balance,
    docsStatus: data.docsStatus || "Packet Incomplete",
    approvalStatus: data.approvalStatus || deriveApprovalFromStatus(data.status),
    ownerName: data.ownerName || "",
    lastActivityAt: data.lastActivityAt || data.updatedAt || data.createdAt || null,
    notes: data.internalNotes || data.notes || "",
    docs: extra.docs || [],
    approvals: extra.approvals || [],
    payments: extra.payments || [],
    disputes: extra.disputes || [],
    audit: extra.audit || [],
    raw: data
  };
}

function deriveApprovalFromStatus(status) {
  const s = normalizeStatus(status);
  if (s === "APPROVED" || s === "READY_TO_PAY" || s === "PAID") return "Approved";
  if (s === "APPROVAL_REQUIRED") return "Needs Approval";
  if (s === "HOLD") return "On Hold";
  if (s === "DISPUTED") return "Disputed";
  return "Pending";
}

function applyFilters() {
  const q = lower(els.globalSearch?.value);
  const payableQ = lower(els.f_payable?.value);
  const loadQ = lower(els.f_load?.value);
  const carrierQ = lower(els.f_carrier?.value);
  const ownerQ = lower(els.f_owner?.value);
  const status = lower(els.f_status?.value);
  const terms = lower(els.f_terms?.value);
  const payRun = lower(els.f_payRun?.value);
  const method = lower(els.f_method?.value);
  const dueStart = els.f_dueStart?.value || "";
  const dueEnd = els.f_dueEnd?.value || "";
  const amountMin = parseMoney(els.f_amountMin?.value || "");
  const amountMax = parseMoney(els.f_amountMax?.value || "");

  state.filteredPayables = state.payables.filter(ap => {
    const haystack = [
      ap.payableNumber,
      ap.loadId,
      ap.carrierName,
      ap.mcNumber,
      ap.ownerName,
      ap.totalDue,
      ap.carrierContact
    ].join(" ").toLowerCase();

    if (q && !haystack.includes(q)) return false;
    if (payableQ && !`${ap.payableNumber}`.toLowerCase().includes(payableQ)) return false;
    if (loadQ && !`${ap.loadId}`.toLowerCase().includes(loadQ)) return false;
    if (carrierQ && !`${ap.carrierName} ${ap.mcNumber}`.toLowerCase().includes(carrierQ)) return false;
    if (ownerQ && !`${ap.ownerName}`.toLowerCase().includes(ownerQ)) return false;
    if (status && lower(ap.status) !== status) return false;
    if (terms && lower(ap.terms) !== terms) return false;
    if (payRun && lower(ap.payRun) !== payRun) return false;
    if (method && lower(ap.paymentMethod) !== method) return false;
    if (amountMin && ap.totalDue < amountMin) return false;
    if (amountMax && ap.totalDue > amountMax) return false;

    const dueDate = toDate(ap.dueDate);
    if (dueStart && dueDate && dueDate < new Date(`${dueStart}T00:00:00`)) return false;
    if (dueEnd && dueDate && dueDate > new Date(`${dueEnd}T23:59:59`)) return false;

    return true;
  });

  renderTable();
  renderKPIs();
  updateBadges();

  if (state.selectedPayable) {
    const fresh = state.filteredPayables.find(ap => ap.key === state.selectedPayable.key) || state.payables.find(ap => ap.key === state.selectedPayable.key);
    if (fresh) {
      state.selectedPayable = fresh;
      renderDrawer(fresh);
    }
  }
}

function renderTable() {
  if (!state.filteredPayables.length) {
    els.payablesTableBody.innerHTML = `<tr><td colspan="18" class="tmuted" style="padding:16px;">No payables found.</td></tr>`;
    return;
  }

  els.payablesTableBody.innerHTML = state.filteredPayables.map(ap => `
    <tr data-payable-key="${ap.key}" style="cursor:pointer;">
      <td><input type="checkbox" data-select-id="${ap.key}" ${state.selectedIds.has(ap.key) ? "checked" : ""}></td>
      <td>
        <strong>${escapeHtml(ap.payableNumber)}</strong>
        <div class="tmuted">Ref: ${escapeHtml(ap.loadId ? `RateCon ${ap.loadId}` : "—")}</div>
      </td>
      <td><span class="badge">${escapeHtml(ap.status)}</span></td>
      <td>${escapeHtml(ap.carrierName || "—")}</td>
      <td>${escapeHtml(ap.mcNumber || "—")}</td>
      <td><strong>${escapeHtml(ap.loadId || "—")}</strong></td>
      <td>${formatShortDate(ap.dueDate)}</td>
      <td>${escapeHtml(ap.terms)}</td>
      <td>${escapeHtml(ap.paymentMethod)}</td>
      <td>${formatCurrency(ap.carrierCost)}</td>
      <td>${formatCurrency(ap.accessorials)}</td>
      <td><strong>${formatCurrency(ap.totalDue)}</strong></td>
      <td><span class="badge">${escapeHtml(ap.docsStatus)}</span></td>
      <td><span class="badge">${escapeHtml(ap.approvalStatus)}</span></td>
      <td>${escapeHtml(ap.payRun || "—")}</td>
      <td>${escapeHtml(ap.ownerName || "House")}</td>
      <td>${formatDateTime(ap.lastActivityAt)}</td>
      <td>
        <button class="linkBtn" type="button" data-payable-action="open" data-payable-key="${ap.key}">Open</button>
        <button class="linkBtn" type="button" data-payable-action="${normalizeStatus(ap.status) === "READY_TO_PAY" ? "pay" : "approve"}" data-payable-key="${ap.key}">${normalizeStatus(ap.status) === "READY_TO_PAY" ? "Pay" : "Approve"}</button>
      </td>
    </tr>
  `).join("");
}

function renderKPIs() {
  const openAP = state.filteredPayables
    .filter(ap => !["PAID", "VOID"].includes(normalizeStatus(ap.status)))
    .reduce((sum, ap) => sum + safeNumber(ap.balance), 0);

  const dueWeek = state.filteredPayables
    .filter(ap => dueWithinWeek(ap))
    .reduce((sum, ap) => sum + safeNumber(ap.balance), 0);

  const quickPay = state.filteredPayables
    .filter(ap => lower(ap.terms).includes("quickpay") && !["PAID", "VOID"].includes(normalizeStatus(ap.status)))
    .length;

  const holds = state.filteredPayables
    .filter(ap => ["HOLD", "DISPUTED"].includes(normalizeStatus(ap.status)))
    .length;

  setText(els.kpiOpenAP, formatCurrency(openAP));
  setText(els.kpiDueWeek, formatCurrency(dueWeek));
  setText(els.kpiQuickPay, String(quickPay));
  setText(els.kpiHolds, String(holds));
}

function updateBadges() {
  setText(els.resultsBadge, `${state.filteredPayables.length} Results`);
  setText(els.selectedBadge, `Selected: ${state.selectedIds.size}`);
}

function openPayableByKey(key) {
  const payable = state.filteredPayables.find(ap => ap.key === key) || state.payables.find(ap => ap.key === key);
  if (!payable) return;
  state.selectedPayable = payable;
  renderDrawer(payable);
  els.payableDrawer.classList.remove("hidden");
}

function renderDrawer(ap) {
  setText(els.apDrawerTitle, `Payable ${ap.payableNumber}`);
  setText(els.apDrawerSub, `${ap.carrierName || "—"} • Load ${ap.loadId || "—"} • Total Due ${formatCurrency(ap.totalDue)} • Method ${ap.paymentMethod}`);
  setText(els.apDrawerStatus, ap.status);
  setText(els.apDrawerRisk, `Risk: ${payableRisk(ap)}`);

  els.apDrawerOverview.innerHTML = `
    <div class="profileItem"><div class="tmuted">Payable #</div><div><strong>${escapeHtml(ap.payableNumber)}</strong></div></div>
    <div class="profileItem"><div class="tmuted">Load #</div><div><strong>${escapeHtml(ap.loadId || "—")}</strong></div></div>
    <div class="profileItem"><div class="tmuted">Status</div><div><span class="badge">${escapeHtml(ap.status)}</span></div></div>

    <div class="profileItem"><div class="tmuted">Carrier</div><div>${escapeHtml(ap.carrierName || "—")}</div></div>
    <div class="profileItem"><div class="tmuted">MC</div><div>${escapeHtml(ap.mcNumber || "—")}</div></div>
    <div class="profileItem"><div class="tmuted">Owner</div><div>${escapeHtml(ap.ownerName || "House")}</div></div>

    <div class="profileItem"><div class="tmuted">Terms</div><div>${escapeHtml(ap.terms)}</div></div>
    <div class="profileItem"><div class="tmuted">Due Date</div><div><strong>${formatShortDate(ap.dueDate)}</strong></div></div>
    <div class="profileItem"><div class="tmuted">Pay Run</div><div>${escapeHtml(ap.payRun || "—")}</div></div>

    <div class="profileItem"><div class="tmuted">Carrier Cost</div><div>${formatCurrency(ap.carrierCost)}</div></div>
    <div class="profileItem"><div class="tmuted">Accessorials</div><div>${formatCurrency(ap.accessorials)}</div></div>
    <div class="profileItem"><div class="tmuted">Total Due</div><div><strong>${formatCurrency(ap.totalDue)}</strong></div></div>
  `;

  els.apDrawerDocs.innerHTML = ap.docs.length
    ? ap.docs.map(doc => `
        <tr>
          <td>${escapeHtml(doc.documentType || doc.type || "Document")}</td>
          <td><span class="badge">${escapeHtml(doc.status || "Attached")}</span></td>
          <td>${escapeHtml(doc.fileName || doc.name || "—")}</td>
          <td>${formatDateTime(doc.updatedAt || doc.createdAt)}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" class="tmuted">No docs attached.</td></tr>`;

  els.apDrawerApprovals.innerHTML = ap.approvals.length
    ? ap.approvals
        .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
        .map(item => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(item.action || item.status || "Approval")}</strong>
              <span class="tmuted" style="font-size:12px;">${formatDateTime(item.createdAt)}</span>
            </div>
            <div class="noteBody">${escapeHtml(item.message || "—")}</div>
          </div>
        `).join("")
    : `<div class="tmuted">No approval history.</div>`;

  els.apDrawerPayments.innerHTML = ap.payments.length
    ? ap.payments.map(payment => `
        <tr>
          <td>${formatShortDate(payment.paymentDate || payment.createdAt)}</td>
          <td>${escapeHtml(payment.method || "—")}</td>
          <td>${escapeHtml(payment.reference || "—")}</td>
          <td>${formatCurrency(payment.amount || 0)}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" class="tmuted">No payments yet.</td></tr>`;

  els.apDrawerDisputes.innerHTML = ap.disputes.length
    ? ap.disputes
        .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
        .map(item => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(item.type || item.action || "Dispute")}</strong>
              <span class="tmuted" style="font-size:12px;">${formatDateTime(item.createdAt)}</span>
            </div>
            <div class="noteBody">${escapeHtml(item.message || "—")}</div>
          </div>
        `).join("")
    : `<div class="tmuted">No disputes or holds.</div>`;

  els.apDrawerAudit.innerHTML = ap.audit.length
    ? ap.audit
        .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
        .map(item => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(item.action || "Audit Event")}</strong>
              <span class="tmuted" style="font-size:12px;">${formatDateTime(item.createdAt)}</span>
            </div>
            <div class="noteBody">${escapeHtml(item.message || "—")}</div>
          </div>
        `).join("")
    : `<div class="tmuted">No audit events.</div>`;
}

function recalcPayableTotal() {
  const carrierCost = parseMoney(els.cp_carrierCost.value);
  const accessorials = parseMoney(els.cp_accessorials.value);
  const fees = parseMoney(els.cp_fees.value);
  els.cp_totalDue.value = String(carrierCost + accessorials + fees);
  showToast("Totals recalculated.", "success");
}

async function savePayable(targetStatus) {
  try {
    const loadId = (els.cp_load.value || "").trim();
    const payableNumber = (els.cp_payable.value || "").trim() || generatePayableNumber();
    const status = targetStatus || (els.cp_status.value || "DRAFT").trim();
    const terms = (els.cp_terms.value || "Net 7").trim();
    const carrierName = (els.cp_carrier.value || "").trim();
    const mcNumber = (els.cp_mc.value || "").trim();
    const carrierContact = (els.cp_contact.value || "").trim();
    const paymentMethod = (els.cp_method.value || "ACH").trim();
    const dueDate = parseDateInput(els.cp_dueDate.value);
    const payRun = (els.cp_payRun.value || "").trim();
    const ownerName = (els.cp_owner.value || "").trim() || defaultOwnerName();

    const carrierCost = parseMoney(els.cp_carrierCost.value);
    const accessorials = parseMoney(els.cp_accessorials.value);
    const fees = parseMoney(els.cp_fees.value);
    const totalDue = parseMoney(els.cp_totalDue.value) || (carrierCost + accessorials + fees);
    const chargeNotes = (els.cp_chargeNotes.value || "").trim();
    const internalNotes = (els.cp_notes.value || "").trim();

    if (!carrierName) throw new Error("Carrier name is required.");

    let loadDoc = null;
    if (loadId) {
      const loadSnap = await db.doc(`${CORE_ROOT}/loads/${loadId}`).get();
      if (!loadSnap.exists) throw new Error("Load not found. Use exact Firestore load doc ID.");
      loadDoc = { id: loadSnap.id, ...loadSnap.data() };
      if (loadDoc.brokerId !== state.brokerId) throw new Error("That load does not belong to this broker.");
    }

    const carrierId = loadDoc?.carrierId || await resolveCarrierIdByNameOrMc(carrierName, mcNumber);
    const now = firebase.firestore.FieldValue.serverTimestamp();
    const payableRef = db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/payables`).doc(payableNumber);

    const payload = {
      payableId: payableNumber,
      payableNumber,
      brokerId: state.brokerId,
      carrierId: carrierId || "",
      loadId: loadDoc?.id || loadId || "",
      status,
      carrierName,
      mcNumber,
      carrierContact,
      dueDate: dueDate || null,
      terms,
      paymentMethod,
      payRunName: payRun,
      ownerName,
      carrierCost,
      accessorials,
      fees,
      totalDue,
      paidAmount: 0,
      balanceAmount: totalDue,
      docsStatus: "Packet Incomplete",
      approvalStatus: deriveApprovalFromStatus(status),
      chargeNotes,
      internalNotes,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now,
      updatedAt: now,
      lastActivityAt: now
    };

    const batch = db.batch();
    batch.set(payableRef, payload, { merge: true });

    const auditRef = payableRef.collection("audit").doc();
    batch.set(auditRef, {
      action: `PAYABLE_CREATED_${status}`,
      message: `Payable ${payableNumber} created with status ${status}`,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    if (status === "APPROVAL_REQUIRED" || status === "APPROVED" || status === "READY_TO_PAY") {
      const approvalRef = payableRef.collection("approvals").doc();
      batch.set(approvalRef, {
        action: status === "APPROVAL_REQUIRED" ? "SENT_FOR_APPROVAL" : "APPROVED",
        status: deriveApprovalFromStatus(status),
        message: status === "APPROVAL_REQUIRED" ? "Payable sent for approval." : "Payable approved for payment.",
        createdAt: now,
        createdBy: state.user.uid
      });
    }

    if (carrierId) {
      const carrierMirrorRef = db.collection(`${CORE_ROOT}/carriers/${carrierId}/payables`).doc(payableNumber);
      batch.set(carrierMirrorRef, {
        ...payload,
        brokerPayablePath: `${CORE_ROOT}/brokers/${state.brokerId}/payables/${payableNumber}`
      }, { merge: true });
    }

    await batch.commit();

    clearPayableForm();
    closeModal(els.createPayableModal);
    showToast(`Payable ${payableNumber} saved.`, "success");
    await loadPayables();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to save payable.", "error");
  }
}

async function resolveCarrierIdByNameOrMc(name, mc) {
  try {
    const snap = await db.collection(`${CORE_ROOT}/carriers`).limit(300).get();
    const match = snap.docs.find(doc => {
      const data = doc.data();
      return lower(data.companyName) === lower(name) ||
        lower(data.dbaName) === lower(name) ||
        String(data.mcNumber || "").trim() === String(mc || "").trim();
    });
    return match ? match.id : "";
  } catch (error) {
    return "";
  }
}

async function quickApprove(key) {
  const payable = state.payables.find(ap => ap.key === key);
  if (!payable) return;
  await updatePayableStatus(payable, "APPROVED", "Payable approved");
}

async function quickPay(key) {
  const payable = state.payables.find(ap => ap.key === key);
  if (!payable) return;
  await markPayablePaid(payable);
}

async function drawerUpdateStatus(status) {
  if (!state.selectedPayable) return;
  await updatePayableStatus(state.selectedPayable, status, `Payable marked ${status}`);
}

async function drawerMarkPaid() {
  if (!state.selectedPayable) return;
  await markPayablePaid(state.selectedPayable);
}

async function drawerDispute() {
  if (!state.selectedPayable) return;
  await addDispute(state.selectedPayable, "DISPUTED", "Payable marked disputed");
}

async function drawerRequestDocs() {
  if (!state.selectedPayable) return;
  await updateDocsStatus(state.selectedPayable, "Missing POD", "Requested missing docs");
}

async function drawerQuickPayReview() {
  if (!state.selectedPayable) return;
  await addApprovalRecord(state.selectedPayable, "QUICKPAY_REVIEW", "QuickPay review logged");
}

async function updatePayableStatus(payable, status, message) {
  try {
    const payableRef = db.doc(`${payable.sourcePath}/${payable.id}`);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(payableRef, {
      status,
      approvalStatus: deriveApprovalFromStatus(status),
      updatedAt: now,
      lastActivityAt: now
    }, { merge: true });

    const auditRef = db.collection(`${payable.sourcePath}/${payable.id}/audit`).doc();
    batch.set(auditRef, {
      action: `STATUS_${status}`,
      message,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    if (status === "APPROVED" || status === "APPROVAL_REQUIRED" || status === "HOLD") {
      const approvalRef = db.collection(`${payable.sourcePath}/${payable.id}/approvals`).doc();
      batch.set(approvalRef, {
        action: status === "HOLD" ? "HOLD_PLACED" : status === "APPROVAL_REQUIRED" ? "SENT_FOR_APPROVAL" : "APPROVED",
        status: deriveApprovalFromStatus(status),
        message,
        createdAt: now,
        createdBy: state.user.uid
      });
    }

    await batch.commit();

    showToast(`Payable ${payable.payableNumber} updated.`, "success");
    await loadPayables();
    openPayableByKey(payable.key);
  } catch (error) {
    console.error(error);
    showToast("Failed to update payable.", "error");
  }
}

async function addApprovalRecord(payable, action, message) {
  try {
    const ref = db.collection(`${payable.sourcePath}/${payable.id}/approvals`).doc();
    await ref.set({
      action,
      status: payable.approvalStatus,
      message,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdBy: state.user.uid
    }, { merge: true });

    showToast("Approval activity saved.", "success");
    await loadPayables();
    openPayableByKey(payable.key);
  } catch (error) {
    console.error(error);
    showToast("Failed to save approval activity.", "error");
  }
}

async function addDispute(payable, type, message) {
  try {
    const payableRef = db.doc(`${payable.sourcePath}/${payable.id}`);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(payableRef, {
      status: "DISPUTED",
      approvalStatus: "Disputed",
      updatedAt: now,
      lastActivityAt: now
    }, { merge: true });

    const disputeRef = db.collection(`${payable.sourcePath}/${payable.id}/disputes`).doc();
    batch.set(disputeRef, {
      type,
      action: type,
      message,
      createdAt: now,
      createdBy: state.user.uid
    });

    const auditRef = db.collection(`${payable.sourcePath}/${payable.id}/audit`).doc();
    batch.set(auditRef, {
      action: "DISPUTE_CREATED",
      message,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    showToast("Dispute logged.", "success");
    await loadPayables();
    openPayableByKey(payable.key);
  } catch (error) {
    console.error(error);
    showToast("Failed to log dispute.", "error");
  }
}

async function updateDocsStatus(payable, docsStatus, message) {
  try {
    const payableRef = db.doc(`${payable.sourcePath}/${payable.id}`);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(payableRef, {
      docsStatus,
      updatedAt: now,
      lastActivityAt: now
    }, { merge: true });

    const auditRef = db.collection(`${payable.sourcePath}/${payable.id}/audit`).doc();
    batch.set(auditRef, {
      action: "DOCS_STATUS_UPDATE",
      message,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    showToast("Docs status updated.", "success");
    await loadPayables();
    openPayableByKey(payable.key);
  } catch (error) {
    console.error(error);
    showToast("Failed to update docs status.", "error");
  }
}

async function markPayablePaid(payable) {
  try {
    const payableRef = db.doc(`${payable.sourcePath}/${payable.id}`);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(payableRef, {
      status: "PAID",
      paidAmount: payable.totalDue,
      balanceAmount: 0,
      approvalStatus: "Approved",
      updatedAt: now,
      lastActivityAt: now
    }, { merge: true });

    const paymentRef = db.collection(`${payable.sourcePath}/${payable.id}/payments`).doc();
    batch.set(paymentRef, {
      paymentId: paymentRef.id,
      paymentDate: now,
      method: payable.paymentMethod || "ACH",
      reference: "Marked Paid",
      amount: payable.balance || payable.totalDue,
      createdBy: state.user.uid,
      createdAt: now
    });

    const auditRef = db.collection(`${payable.sourcePath}/${payable.id}/audit`).doc();
    batch.set(auditRef, {
      action: "MARK_PAID",
      message: `Payable ${payable.payableNumber} marked paid`,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    showToast("Payable marked paid.", "success");
    await loadPayables();
    openPayableByKey(payable.key);
  } catch (error) {
    console.error(error);
    showToast("Failed to mark payable paid.", "error");
  }
}

async function bulkUpdateStatus(status, message) {
  if (!state.selectedIds.size) {
    showToast("Select at least one payable.", "info");
    return;
  }

  for (const key of state.selectedIds) {
    const payable = state.payables.find(ap => ap.key === key);
    if (!payable) continue;
    await updatePayableStatus(payable, status, message);
  }

  state.selectedIds.clear();
  updateBadges();
}

async function bulkMarkPaid() {
  if (!state.selectedIds.size) {
    showToast("Select at least one payable.", "info");
    return;
  }

  for (const key of state.selectedIds) {
    const payable = state.payables.find(ap => ap.key === key);
    if (!payable) continue;
    await markPayablePaid(payable);
  }

  state.selectedIds.clear();
  updateBadges();
}

function handleSelectAll(event) {
  const checked = event.target.checked;
  state.filteredPayables.forEach(ap => {
    if (checked) state.selectedIds.add(ap.key);
    else state.selectedIds.delete(ap.key);
  });
  renderTable();
  updateBadges();
}

function toggleSelected(key, checked) {
  if (checked) state.selectedIds.add(key);
  else state.selectedIds.delete(key);
  updateBadges();
}

function openPayRunModal() {
  renderPayRunPreview();
  els.createPayRunModal.classList.remove("hidden");
}

function renderPayRunPreview() {
  const selected = state.payables.filter(ap => state.selectedIds.has(ap.key));

  if (!selected.length) {
    els.payRunPreviewBody.innerHTML = `<tr><td colspan="7" class="tmuted">No payables selected yet</td></tr>`;
    setText(els.pr_selectedCount, "Selected: 0");
    setText(els.pr_totalCount, "0");
    setText(els.pr_totalDue, "$0");
    setText(els.pr_docsIssues, "0");
    setText(els.pr_holds, "0");
    return;
  }

  els.payRunPreviewBody.innerHTML = selected.map(ap => `
    <tr>
      <td>${escapeHtml(ap.payableNumber)}</td>
      <td>${escapeHtml(ap.carrierName || "—")}</td>
      <td>${escapeHtml(ap.loadId || "—")}</td>
      <td>${escapeHtml(ap.docsStatus)}</td>
      <td>${escapeHtml(ap.approvalStatus)}</td>
      <td>${escapeHtml(ap.paymentMethod)}</td>
      <td>${formatCurrency(ap.totalDue)}</td>
    </tr>
  `).join("");

  setText(els.pr_selectedCount, `Selected: ${selected.length}`);
  setText(els.pr_totalCount, String(selected.length));
  setText(els.pr_totalDue, formatCurrency(selected.reduce((sum, ap) => sum + safeNumber(ap.totalDue), 0)));
  setText(els.pr_docsIssues, String(selected.filter(ap => ap.docsStatus !== "Packet Complete").length));
  setText(els.pr_holds, String(selected.filter(ap => ["HOLD", "DISPUTED"].includes(normalizeStatus(ap.status))).length));
}

async function createPayRun() {
  try {
    const selected = state.payables.filter(ap => state.selectedIds.has(ap.key));
    if (!selected.length) throw new Error("Select at least one payable first.");

    const name = (els.pr_name.value || "").trim();
    if (!name) throw new Error("Pay run name is required.");

    const type = (els.pr_type.value || "Weekly").trim();
    const date = parseDateInput(els.pr_date.value);
    const method = (els.pr_method.value || "ACH").trim();
    const docsPolicy = (els.pr_docsPolicy.value || "Require Packet Complete").trim();
    const approval = (els.pr_approval.value || "Required").trim();
    const owner = (els.pr_owner.value || "").trim() || defaultOwnerName();
    const notes = (els.pr_notes.value || "").trim();

    const payRunId = `PAYRUN-${Date.now()}`;
    const payRunRef = db.collection(`${CORE_ROOT}/brokers/${state.brokerId}/pay_runs`).doc(payRunId);
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(payRunRef, {
      payRunId,
      brokerId: state.brokerId,
      name,
      type,
      scheduledDate: date || null,
      paymentMethod: method,
      docsPolicy,
      approvalPolicy: approval,
      ownerName: owner,
      notes,
      payableCount: selected.length,
      totalDue: selected.reduce((sum, ap) => sum + safeNumber(ap.totalDue), 0),
      createdBy: state.user.uid,
      createdAt: now,
      updatedAt: now
    });

    selected.forEach(ap => {
      const includedRef = payRunRef.collection("included_payables").doc(ap.id);
      batch.set(includedRef, {
        payableId: ap.id,
        payableNumber: ap.payableNumber,
        carrierName: ap.carrierName,
        loadId: ap.loadId,
        totalDue: ap.totalDue,
        paymentMethod: ap.paymentMethod,
        docsStatus: ap.docsStatus,
        approvalStatus: ap.approvalStatus,
        includedAt: now
      });

      const payableRef = db.doc(`${ap.sourcePath}/${ap.id}`);
      batch.set(payableRef, {
        payRunName: name,
        updatedAt: now,
        lastActivityAt: now
      }, { merge: true });

      const auditRef = db.collection(`${ap.sourcePath}/${ap.id}/audit`).doc();
      batch.set(auditRef, {
        action: "ADDED_TO_PAY_RUN",
        message: `Added to pay run ${name}`,
        createdBy: state.user.uid,
        createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
        createdAt: now
      });
    });

    await batch.commit();

    closeModal(els.createPayRunModal);
    showToast("Pay run created.", "success");
    await loadPayables();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to create pay run.", "error");
  }
}

function exportPayables() {
  exportRows(state.filteredPayables);
}

function exportSelectedPayables() {
  const rows = state.payables.filter(ap => state.selectedIds.has(ap.key));
  if (!rows.length) {
    showToast("Select at least one payable to export.", "info");
    return;
  }
  exportRows(rows);
}

function exportRows(rows) {
  const csvRows = [
    ["Payable #", "Status", "Carrier", "MC", "Load #", "Due Date", "Terms", "Method", "Carrier Cost", "Accessorials", "Total Due", "Docs", "Approval", "Pay Run", "Owner"]
  ];

  rows.forEach(ap => {
    csvRows.push([
      ap.payableNumber,
      ap.status,
      ap.carrierName,
      ap.mcNumber,
      ap.loadId,
      formatShortDate(ap.dueDate),
      ap.terms,
      ap.paymentMethod,
      String(ap.carrierCost),
      String(ap.accessorials),
      String(ap.totalDue),
      ap.docsStatus,
      ap.approvalStatus,
      ap.payRun,
      ap.ownerName
    ]);
  });

  const csv = csvRows.map(row => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "broker-payables.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function csvCell(value) {
  const safe = String(value ?? "");
  return `"${safe.replace(/"/g, '""')}"`;
}

function currentFilterPayload() {
  return {
    payable: els.f_payable.value,
    load: els.f_load.value,
    carrier: els.f_carrier.value,
    owner: els.f_owner.value,
    status: els.f_status.value,
    terms: els.f_terms.value,
    payRun: els.f_payRun.value,
    method: els.f_method.value,
    dueStart: els.f_dueStart.value,
    dueEnd: els.f_dueEnd.value,
    amountMin: els.f_amountMin.value,
    amountMax: els.f_amountMax.value
  };
}

async function saveViewLocally() {
  try {
    const filters = currentFilterPayload();
    localStorage.setItem("broker_payable_filters", JSON.stringify(filters));

    await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/payable_views/default_current`).set({
      name: "Current Payables View",
      filters,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: state.user.uid
    }, { merge: true });

    showToast("Payables view saved.", "success");
  } catch (error) {
    console.error(error);
    showToast("Failed to save view.", "error");
  }
}

async function loadSavedPayableView() {
  try {
    const local = localStorage.getItem("broker_payable_filters");
    if (local) {
      applySavedFilterPayload(JSON.parse(local));
      return;
    }

    const snap = await db.doc(`${CORE_ROOT}/brokers/${state.brokerId}/payable_views/default_current`).get();
    if (!snap.exists) return;
    applySavedFilterPayload(snap.data()?.filters || {});
  } catch (error) {
    console.warn("Could not load saved payables view:", error);
  }
}

function applySavedFilterPayload(filters = {}) {
  els.f_payable.value = filters.payable || "";
  els.f_load.value = filters.load || "";
  els.f_carrier.value = filters.carrier || "";
  els.f_owner.value = filters.owner || "";
  els.f_status.value = filters.status || "";
  els.f_terms.value = filters.terms || "";
  els.f_payRun.value = filters.payRun || "";
  els.f_method.value = filters.method || "";
  els.f_dueStart.value = filters.dueStart || "";
  els.f_dueEnd.value = filters.dueEnd || "";
  els.f_amountMin.value = filters.amountMin || "";
  els.f_amountMax.value = filters.amountMax || "";
}

function resetFilters() {
  [
    els.globalSearch, els.f_payable, els.f_load, els.f_carrier, els.f_owner,
    els.f_status, els.f_terms, els.f_payRun, els.f_method,
    els.f_dueStart, els.f_dueEnd, els.f_amountMin, els.f_amountMax
  ].forEach(el => {
    if (el) el.value = "";
  });
  applyFilters();
}

function filterDueWeekOnly() {
  const now = new Date();
  const weekOut = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  state.filteredPayables = state.payables.filter(ap => {
    const due = toDate(ap.dueDate);
    return due && due >= now && due <= weekOut && safeNumber(ap.balance) > 0;
  });

  renderTable();
  renderKPIs();
  updateBadges();
}

function clearPayableForm() {
  [
    els.cp_load, els.cp_payable, els.cp_carrier, els.cp_mc, els.cp_contact,
    els.cp_dueDate, els.cp_owner, els.cp_carrierCost, els.cp_accessorials,
    els.cp_fees, els.cp_totalDue, els.cp_chargeNotes, els.cp_notes
  ].forEach(el => {
    if (el) el.value = "";
  });

  if (els.cp_status) els.cp_status.value = "DRAFT";
  if (els.cp_terms) els.cp_terms.value = "Net 7";
  if (els.cp_method) els.cp_method.value = "ACH";
  if (els.cp_payRun) els.cp_payRun.value = "Weekly Run";
}

function closeModal(modal) {
  if (modal) modal.classList.add("hidden");
}

function defaultOwnerName() {
  return (
    state.brokerTeamDoc?.fullName ||
    state.userDoc?.displayName ||
    state.userDoc?.fullName ||
    state.userDoc?.email ||
    "House"
  );
}

function generatePayableNumber() {
  const now = new Date();
  return `AP-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
}

function payableRisk(ap) {
  if (["HOLD", "DISPUTED"].includes(normalizeStatus(ap.status))) return "High";
  if (ap.docsStatus !== "Packet Complete") return "Med";
  return "Low";
}

function dueWithinWeek(ap) {
  const due = toDate(ap.dueDate);
  if (!due) return false;
  const now = Date.now();
  const seven = now + 7 * 24 * 60 * 60 * 1000;
  return due.getTime() >= now && due.getTime() <= seven && safeNumber(ap.balance) > 0;
}

function parseDateInput(value) {
  if (!value) return null;
  const d = new Date(`${value}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return firebase.firestore.Timestamp.fromDate(d);
}

function parseMoney(value) {
  const clean = String(value || "").replace(/[^0-9.-]/g, "");
  const num = Number(clean);
  return Number.isFinite(num) ? num : 0;
}

function safeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function toDate(value) {
  if (!value) return null;
  if (value.toDate) return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(safeNumber(value));
}

function formatShortDate(value) {
  const d = toDate(value);
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric"
  }).format(d);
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

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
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




