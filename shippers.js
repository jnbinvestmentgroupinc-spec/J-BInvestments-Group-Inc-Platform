/* =========================
   J&B Brokerage OS — Shippers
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
  shippers: [],
  filteredShippers: [],
  selectedShipper: null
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
  newShipperBtn: $("newShipperBtn"),
  resetBtn: $("resetBtn"),

  q: $("q"),
  tier: $("tier"),
  terms: $("terms"),
  risk: $("risk"),
  sort: $("sort"),

  countBadge: $("countBadge"),
  rowsBadge: $("rowsBadge"),
  kpiActive: $("kpiActive"),
  kpiAR: $("kpiAR"),
  kpiProfit: $("kpiProfit"),
  kpiRisk: $("kpiRisk"),

  tbody: $("tbody"),

  profileEmpty: $("profileEmpty"),
  profile: $("profile"),
  pAvatar: $("pAvatar"),
  pName: $("pName"),
  pMeta: $("pMeta"),
  pTier: $("pTier"),
  pTerms: $("pTerms"),
  pBilling: $("pBilling"),
  pAR: $("pAR"),
  pLanes: $("pLanes"),
  pRisk: $("pRisk"),
  pContacts: $("pContacts"),
  pNotes: $("pNotes"),

  editBtn: $("editBtn"),
  openDrawerBtn: $("openDrawerBtn"),
  addContactBtn: $("addContactBtn"),
  addNoteBtn: $("addNoteBtn"),

  newShipperModal: $("newShipperModal"),
  ns_name: $("ns_name"),
  ns_tier: $("ns_tier"),
  ns_terms: $("ns_terms"),
  ns_risk: $("ns_risk"),
  ns_billing: $("ns_billing"),
  ns_ref: $("ns_ref"),
  ns_contactName: $("ns_contactName"),
  ns_contactEmail: $("ns_contactEmail"),
  ns_contactPhone: $("ns_contactPhone"),
  ns_phone: $("ns_phone"),
  ns_website: $("ns_website"),
  ns_industry: $("ns_industry"),
  ns_lanes: $("ns_lanes"),
  saveShipperBtn: $("saveShipperBtn"),

  contactModal: $("contactModal"),
  c_name: $("c_name"),
  c_role: $("c_role"),
  c_email: $("c_email"),
  c_phone: $("c_phone"),
  saveContactBtn: $("saveContactBtn"),

  noteModal: $("noteModal"),
  noteText: $("noteText"),
  saveNoteBtn: $("saveNoteBtn"),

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
    await bootShippersPage();
  } catch (error) {
    console.error("Shippers boot error:", error);
    showToast("Failed to load shippers page.", "error");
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
async function bootShippersPage() {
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
  await loadShippers();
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

  els.newShipperBtn?.addEventListener("click", () => els.newShipperModal.classList.remove("hidden"));
  els.saveShipperBtn?.addEventListener("click", saveShipper);

  [els.globalSearch, els.q, els.tier, els.terms, els.risk, els.sort].forEach(el => {
    el?.addEventListener("input", applyFilters);
    el?.addEventListener("change", applyFilters);
  });

  els.resetBtn?.addEventListener("click", resetFilters);

  els.openDrawerBtn?.addEventListener("click", openDrawer);
  els.editBtn?.addEventListener("click", () => showToast("Edit workflow can be wired next.", "info"));
  els.addContactBtn?.addEventListener("click", () => {
    if (!state.selectedShipper) return;
    els.contactModal.classList.remove("hidden");
  });
  els.addNoteBtn?.addEventListener("click", () => {
    if (!state.selectedShipper) return;
    els.noteModal.classList.remove("hidden");
  });

  els.saveContactBtn?.addEventListener("click", saveContact);
  els.saveNoteBtn?.addEventListener("click", saveNote);

  document.addEventListener("click", (event) => {
    const target = event.target;

    if (target?.dataset?.close === "true") {
      closeModal(els.newShipperModal);
      closeModal(els.contactModal);
      closeModal(els.noteModal);
      closeModal(els.drawer);
    }

    const row = target?.closest?.("[data-shipper-id]");
    if (row?.dataset?.shipperId) {
      selectShipper(row.dataset.shipperId);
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

async function loadShippers() {
  try {
    const snap = await db
      .collection(`${CORE_ROOT}/shippers`)
      .where("brokerId", "==", state.brokerId)
      .limit(250)
      .get();

    const shipperDocs = snap.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    const enriched = await Promise.all(shipperDocs.map(enrichShipper));
    state.shippers = enriched;
    applyFilters();
  } catch (error) {
    console.error("Failed to load shippers:", error);
    showToast("Failed to load shippers.", "error");
  }
}

async function enrichShipper(shipper) {
  const contacts = await getSubcollectionDocs(`${CORE_ROOT}/shippers/${shipper.id}/contacts`);
  const notes = await getSubcollectionDocs(`${CORE_ROOT}/shippers/${shipper.id}/notes`);
  const lanes = await getSubcollectionDocs(`${CORE_ROOT}/shippers/${shipper.id}/service_lanes`);
  const invoices = await getSubcollectionDocs(`${CORE_ROOT}/shippers/${shipper.id}/invoices`);
  const loads = await getSubcollectionDocs(`${CORE_ROOT}/shippers/${shipper.id}/loads`);

  const openAR = invoices
    .filter(item => ["OPEN", "ISSUED", "OVERDUE", "PARTIAL", "SENT"].includes(normalizeStatus(item.status)))
    .reduce((sum, item) => sum + safeNumber(item.amount), 0);

  const now = Date.now();
  const thirtyDaysAgo = now - (30 * 24 * 60 * 60 * 1000);

  const loads30 = loads.filter(item => {
    const d = toDate(item.createdAt || item.updatedAt);
    return d ? d.getTime() >= thirtyDaysAgo : false;
  });

  const volume30 = loads30.length;
  const profit30 = loads30.reduce((sum, item) => sum + safeNumber(item.grossMargin || item.margin || item.profit), 0);

  return {
    ...shipper,
    contacts,
    notes,
    lanes,
    invoices,
    loads,
    openAR,
    volume30,
    profit30
  };
}

async function getSubcollectionDocs(path) {
  try {
    const snap = await db.collection(path).limit(100).get();
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
}

function applyFilters() {
  const q = lower(els.q?.value || els.globalSearch?.value);
  const tier = lower(els.tier?.value);
  const terms = lower(els.terms?.value);
  const risk = lower(els.risk?.value);
  const sort = els.sort?.value || "volume_desc";

  let rows = state.shippers.filter(shipper => {
    const contactsText = (shipper.contacts || [])
      .map(contact => `${contact.name || ""} ${contact.email || ""} ${contact.phone || ""}`)
      .join(" ");

    const lanesText = (shipper.lanes || [])
      .map(lane => `${lane.originState || ""} ${lane.destinationState || ""} ${lane.notes || ""}`)
      .join(" ");

    const haystack = [
      shipper.companyName,
      shipper.dbaName,
      shipper.contactName,
      shipper.email,
      shipper.phone,
      shipper.website,
      shipper.accountType,
      shipper.industry,
      shipper.billingProfile?.billingEmail,
      shipper.financialSummary?.customerRef,
      contactsText,
      lanesText
    ].join(" ").toLowerCase();

    if (q && !haystack.includes(q)) return false;
    if (tier && lower(shipper.accountType || shipper.tier) !== tier) return false;
    if (terms && lower(shipper.billingProfile?.paymentTerms || shipper.billingProfile?.terms) !== terms) return false;
    if (risk && lower(shipper.riskProfile?.level || shipper.riskLevel || "low") !== risk) return false;

    return true;
  });

  rows = sortShippers(rows, sort);
  state.filteredShippers = rows;

  renderTable();
  renderKPIs();
  updateBadges();

  if (state.selectedShipper) {
    const fresh = state.filteredShippers.find(item => item.id === state.selectedShipper.id) || state.shippers.find(item => item.id === state.selectedShipper.id);
    if (fresh) {
      state.selectedShipper = fresh;
      renderProfile(fresh);
    } else {
      clearProfile();
    }
  }
}

function sortShippers(rows, sort) {
  const list = [...rows];

  if (sort === "profit_desc") {
    list.sort((a, b) => safeNumber(b.profit30) - safeNumber(a.profit30));
  } else if (sort === "name_asc") {
    list.sort((a, b) => String(a.companyName || "").localeCompare(String(b.companyName || "")));
  } else if (sort === "ar_desc") {
    list.sort((a, b) => safeNumber(b.openAR) - safeNumber(a.openAR));
  } else if (sort === "recent_desc") {
    list.sort((a, b) => {
      const aDate = toDate(a.updatedAt)?.getTime() || 0;
      const bDate = toDate(b.updatedAt)?.getTime() || 0;
      return bDate - aDate;
    });
  } else {
    list.sort((a, b) => safeNumber(b.volume30) - safeNumber(a.volume30));
  }

  return list;
}

function renderTable() {
  if (!state.filteredShippers.length) {
    els.tbody.innerHTML = `<tr><td colspan="8" class="tmuted" style="padding:16px;">No shippers found.</td></tr>`;
    return;
  }

  els.tbody.innerHTML = state.filteredShippers.map(shipper => `
    <tr data-shipper-id="${shipper.id}" style="cursor:pointer;">
      <td>
        <strong>${escapeHtml(shipper.companyName || shipper.dbaName || "Unnamed Shipper")}</strong>
        <div class="tmuted">${escapeHtml(shipper.contactName || shipper.email || "—")}</div>
      </td>
      <td><span class="badge">${escapeHtml(shipper.accountType || shipper.tier || "PROSPECT")}</span></td>
      <td>${escapeHtml(shipper.billingProfile?.paymentTerms || shipper.billingProfile?.terms || "NET_30")}</td>
      <td>${formatCurrency(shipper.openAR)}</td>
      <td>${safeNumber(shipper.volume30).toLocaleString()}</td>
      <td>${formatCurrency(shipper.profit30)}</td>
      <td><span class="badge">${escapeHtml(shipper.riskProfile?.level || shipper.riskLevel || "LOW")}</span></td>
      <td>${formatDateTime(shipper.updatedAt)}</td>
    </tr>
  `).join("");
}

function renderKPIs() {
  const active = state.filteredShippers.filter(item => normalizeStatus(item.accountType || item.tier) !== "PROSPECT").length;
  const openAR = state.filteredShippers.reduce((sum, item) => sum + safeNumber(item.openAR), 0);
  const profit = state.filteredShippers.reduce((sum, item) => sum + safeNumber(item.profit30), 0);
  const highRisk = state.filteredShippers.filter(item => normalizeStatus(item.riskProfile?.level || item.riskLevel || "LOW") === "HIGH").length;

  setText(els.kpiActive, String(active));
  setText(els.kpiAR, formatCurrency(openAR));
  setText(els.kpiProfit, formatCurrency(profit));
  setText(els.kpiRisk, String(highRisk));
}

function updateBadges() {
  setText(els.countBadge, `${state.filteredShippers.length} Shippers`);
  setText(els.rowsBadge, `${state.filteredShippers.length} Results`);
}

function selectShipper(shipperId) {
  const shipper = state.filteredShippers.find(item => item.id === shipperId) || state.shippers.find(item => item.id === shipperId);
  if (!shipper) return;

  state.selectedShipper = shipper;
  renderProfile(shipper);
}

function renderProfile(shipper) {
  els.profileEmpty.classList.add("hidden");
  els.profile.classList.remove("hidden");
  els.editBtn.disabled = false;
  els.openDrawerBtn.disabled = false;

  const lanes = (shipper.lanes || [])
    .slice(0, 3)
    .map(item => `${item.originState || "—"} ? ${item.destinationState || "—"}`)
    .join(", ");

  setText(els.pAvatar, getInitials(shipper.companyName || "S"));
  setText(els.pName, shipper.companyName || shipper.dbaName || "Unnamed Shipper");
  setText(els.pMeta, `${shipper.industry || "Industry not set"} • ${shipper.website || "No website"}`);
  setText(els.pTier, shipper.accountType || shipper.tier || "PROSPECT");
  setText(els.pTerms, shipper.billingProfile?.paymentTerms || shipper.billingProfile?.terms || "NET_30");
  setText(els.pBilling, shipper.billingProfile?.billingEmail || shipper.email || "—");
  setText(els.pAR, formatCurrency(shipper.openAR));
  setText(els.pLanes, lanes || "No lanes");
  setText(els.pRisk, shipper.riskProfile?.level || shipper.riskLevel || "LOW");

  els.pContacts.innerHTML = shipper.contacts.length
    ? shipper.contacts.map(contact => `
        <div class="noteItem">
          <div class="noteTop">
            <strong>${escapeHtml(contact.name || "Unnamed Contact")}</strong>
            <span class="badge">${escapeHtml(contact.role || contact.title || "Contact")}</span>
          </div>
          <div class="noteBody">
            ${escapeHtml(contact.email || "No email")}<br/>
            ${escapeHtml(contact.phone || "No phone")}
          </div>
        </div>
      `).join("")
    : `<div class="tmuted">No contacts yet.</div>`;

  els.pNotes.innerHTML = shipper.notes.length
    ? shipper.notes
        .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
        .slice(0, 5)
        .map(note => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(note.createdByRole || "Note")}</strong>
              <span class="tmuted" style="font-size:12px;">${formatDateTime(note.createdAt)}</span>
            </div>
            <div class="noteBody">${escapeHtml(note.message || note.note || "")}</div>
          </div>
        `).join("")
    : `<div class="tmuted">No notes yet.</div>`;
}

function clearProfile() {
  state.selectedShipper = null;
  els.profileEmpty.classList.remove("hidden");
  els.profile.classList.add("hidden");
  els.editBtn.disabled = true;
  els.openDrawerBtn.disabled = true;
}

async function saveShipper() {
  try {
    const companyName = (els.ns_name.value || "").trim();
    if (!companyName) throw new Error("Shipper name is required.");

    const shipperRef = db.collection(`${CORE_ROOT}/shippers`).doc();
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const tier = (els.ns_tier.value || "PROSPECT").trim();
    const paymentTerms = (els.ns_terms.value || "NET_30").trim();
    const riskLevel = (els.ns_risk.value || "LOW").trim();
    const billingEmail = (els.ns_billing.value || "").trim();
    const customerRef = (els.ns_ref.value || "").trim();
    const lanes = parseCommaList(els.ns_lanes.value);

    const payload = {
      shipperId: shipperRef.id,
      companyName,
      dbaName: "",
      status: "ACTIVE",
      accountType: tier,
      industry: (els.ns_industry.value || "").trim(),
      contactName: (els.ns_contactName.value || "").trim(),
      email: (els.ns_contactEmail.value || "").trim(),
      phone: (els.ns_phone.value || "").trim(),
      secondaryPhone: "",
      website: (els.ns_website.value || "").trim(),
      brokerId: state.brokerId,
      createdAt: now,
      updatedAt: now,
      createdBy: state.user.uid,
      address: {},
      billingProfile: {
        paymentTerms,
        billingEmail
      },
      shippingPreferences: {},
      performanceSummary: {
        volume30: 0,
        profit30: 0
      },
      financialSummary: {
        openAR: 0,
        customerRef
      },
      riskProfile: {
        level: riskLevel
      },
      flags: {}
    };

    const batch = db.batch();
    batch.set(shipperRef, payload, { merge: true });

    if (lanes.length) {
      lanes.forEach((laneText) => {
        const parts = laneText.split("->").map(v => v.trim());
        const laneRef = shipperRef.collection("service_lanes").doc();
        batch.set(laneRef, {
          laneId: laneRef.id,
          originState: parts[0] || "",
          destinationState: parts[1] || "",
          preferredEquipment: [],
          averageRate: 0,
          active: true,
          priority: tier === "A" ? "HIGH" : "MED",
          notes: laneText,
          createdAt: now
        });
      });
    }

    if (els.ns_contactName.value || els.ns_contactEmail.value || els.ns_contactPhone.value) {
      const contactRef = shipperRef.collection("contacts").doc();
      batch.set(contactRef, {
        contactId: contactRef.id,
        name: (els.ns_contactName.value || "").trim(),
        title: "Primary Contact",
        department: "Operations",
        role: "Primary",
        email: (els.ns_contactEmail.value || "").trim(),
        phone: (els.ns_contactPhone.value || "").trim(),
        status: "ACTIVE",
        isPrimary: true,
        decisionMaker: false,
        communicationPreference: "email",
        lastContactedAt: null,
        createdAt: now
      });
    }

    const noteRef = shipperRef.collection("notes").doc();
    batch.set(noteRef, {
      noteId: noteRef.id,
      message: "Shipper record created",
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    clearNewShipperForm();
    closeModal(els.newShipperModal);
    showToast("Shipper saved.", "success");
    await loadShippers();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to save shipper.", "error");
  }
}

async function saveContact() {
  try {
    if (!state.selectedShipper) throw new Error("Select a shipper first.");

    const name = (els.c_name.value || "").trim();
    if (!name) throw new Error("Contact name is required.");

    const shipperId = state.selectedShipper.id;
    const contactRef = db.collection(`${CORE_ROOT}/shippers/${shipperId}/contacts`).doc();
    const noteRef = db.collection(`${CORE_ROOT}/shippers/${shipperId}/notes`).doc();
    const now = firebase.firestore.FieldValue.serverTimestamp();

    const batch = db.batch();
    batch.set(contactRef, {
      contactId: contactRef.id,
      name,
      title: (els.c_role.value || "").trim(),
      department: "",
      role: (els.c_role.value || "").trim() || "Contact",
      email: (els.c_email.value || "").trim(),
      phone: (els.c_phone.value || "").trim(),
      status: "ACTIVE",
      isPrimary: false,
      decisionMaker: false,
      communicationPreference: "email",
      lastContactedAt: null,
      createdAt: now
    });

    batch.set(noteRef, {
      noteId: noteRef.id,
      message: `Contact added: ${name}`,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: now
    });

    await batch.commit();

    clearContactForm();
    closeModal(els.contactModal);
    showToast("Contact saved.", "success");
    await loadShippers();
    selectShipper(shipperId);
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to save contact.", "error");
  }
}

async function saveNote() {
  try {
    if (!state.selectedShipper) throw new Error("Select a shipper first.");

    const message = (els.noteText.value || "").trim();
    if (!message) throw new Error("Note text is required.");

    const shipperId = state.selectedShipper.id;
    const noteRef = db.collection(`${CORE_ROOT}/shippers/${shipperId}/notes`).doc();

    await noteRef.set({
      noteId: noteRef.id,
      message,
      createdBy: state.user.uid,
      createdByRole: state.brokerTeamDoc?.role || state.userDoc?.role || "BROKER",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    els.noteText.value = "";
    closeModal(els.noteModal);
    showToast("Note saved.", "success");
    await loadShippers();
    selectShipper(shipperId);
  } catch (error) {
    console.error(error);
    showToast(error.message || "Failed to save note.", "error");
  }
}

function openDrawer() {
  if (!state.selectedShipper) return;

  const shipper = state.selectedShipper;
  setText(els.drawerTitle, shipper.companyName || shipper.dbaName || "Shipper");

  const contacts = shipper.contacts || [];
  const lanes = shipper.lanes || [];
  const notes = shipper.notes || [];

  els.drawerContent.innerHTML = `
    <div class="card" style="padding:12px; border-radius:18px;">
      <div class="cardTitle">Overview</div>
      <div class="profileGrid" style="grid-template-columns: repeat(2,1fr); margin-top:12px;">
        <div class="profileItem"><div class="tmuted">Shipper ID</div><div>${escapeHtml(shipper.id)}</div></div>
        <div class="profileItem"><div class="tmuted">Tier</div><div>${escapeHtml(shipper.accountType || "PROSPECT")}</div></div>
        <div class="profileItem"><div class="tmuted">Terms</div><div>${escapeHtml(shipper.billingProfile?.paymentTerms || "NET_30")}</div></div>
        <div class="profileItem"><div class="tmuted">Risk</div><div>${escapeHtml(shipper.riskProfile?.level || "LOW")}</div></div>
        <div class="profileItem"><div class="tmuted">Billing Email</div><div>${escapeHtml(shipper.billingProfile?.billingEmail || shipper.email || "—")}</div></div>
        <div class="profileItem"><div class="tmuted">Open A/R</div><div>${formatCurrency(shipper.openAR)}</div></div>
        <div class="profileItem"><div class="tmuted">30d Volume</div><div>${safeNumber(shipper.volume30).toLocaleString()}</div></div>
        <div class="profileItem"><div class="tmuted">30d Profit</div><div>${formatCurrency(shipper.profit30)}</div></div>
      </div>
    </div>

    <div class="card" style="padding:12px; border-radius:18px; margin-top:12px;">
      <div class="cardTitle">Contacts</div>
      <div class="noteList" style="margin-top:12px;">
        ${contacts.length ? contacts.map(contact => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(contact.name || "Unnamed Contact")}</strong>
              <span class="badge">${escapeHtml(contact.role || contact.title || "Contact")}</span>
            </div>
            <div class="noteBody">${escapeHtml(contact.email || "No email")}<br/>${escapeHtml(contact.phone || "No phone")}</div>
          </div>
        `).join("") : `<div class="tmuted">No contacts.</div>`}
      </div>
    </div>

    <div class="card" style="padding:12px; border-radius:18px; margin-top:12px;">
      <div class="cardTitle">Service Lanes</div>
      <div class="noteList" style="margin-top:12px;">
        ${lanes.length ? lanes.map(lane => `
          <div class="noteItem">
            <div class="noteTop">
              <strong>${escapeHtml(lane.originState || "—")} ? ${escapeHtml(lane.destinationState || "—")}</strong>
              <span class="badge">${lane.active === false ? "INACTIVE" : "ACTIVE"}</span>
            </div>
            <div class="noteBody">${escapeHtml(lane.notes || "No notes")}</div>
          </div>
        `).join("") : `<div class="tmuted">No lanes.</div>`}
      </div>
    </div>

    <div class="card" style="padding:12px; border-radius:18px; margin-top:12px;">
      <div class="cardTitle">Notes</div>
      <div class="noteList" style="margin-top:12px;">
        ${notes.length ? notes
          .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
          .map(note => `
            <div class="noteItem">
              <div class="noteTop">
                <strong>${escapeHtml(note.createdByRole || "Note")}</strong>
                <span class="tmuted" style="font-size:12px;">${formatDateTime(note.createdAt)}</span>
              </div>
              <div class="noteBody">${escapeHtml(note.message || "")}</div>
            </div>
          `).join("") : `<div class="tmuted">No notes.</div>`}
      </div>
    </div>
  `;

  els.drawer.classList.remove("hidden");
}

function resetFilters() {
  [els.globalSearch, els.q, els.tier, els.terms, els.risk].forEach(el => {
    if (el) el.value = "";
  });
  if (els.sort) els.sort.value = "volume_desc";
  applyFilters();
}

function clearNewShipperForm() {
  [
    els.ns_name,
    els.ns_billing,
    els.ns_ref,
    els.ns_contactName,
    els.ns_contactEmail,
    els.ns_contactPhone,
    els.ns_phone,
    els.ns_website,
    els.ns_industry,
    els.ns_lanes
  ].forEach(el => {
    if (el) el.value = "";
  });

  if (els.ns_tier) els.ns_tier.value = "PROSPECT";
  if (els.ns_terms) els.ns_terms.value = "NET_30";
  if (els.ns_risk) els.ns_risk.value = "LOW";
}

function clearContactForm() {
  [els.c_name, els.c_role, els.c_email, els.c_phone].forEach(el => {
    if (el) el.value = "";
  });
}

function closeModal(modal) {
  if (modal) modal.classList.add("hidden");
}

function parseCommaList(value) {
  return String(value || "")
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);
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
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(d);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(safeNumber(value));
}

function safeNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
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




