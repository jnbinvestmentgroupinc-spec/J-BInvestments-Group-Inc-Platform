import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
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

const FIRESTORE_DB_ID = 'jnbinvestmentsgroupinc';

const TENANT_ID = "jnb_platform";
const CORE_ROOT = `tenants/${TENANT_ID}/logistics/core`;
const BUSINESS_ROLES = new Set(["BROKER", "DISPATCHER", "CARRIER_ADMIN", "DRIVER", "SHIPPER"]);
const BROKER_ROLES = new Set(["BROKER", "DISPATCHER"]);
const CARRIER_ROLES = new Set(["CARRIER_ADMIN", "DRIVER"]);

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app, FIRESTORE_DB_ID);

const form = document.getElementById("signupWizardForm");
const currentStepInput = document.getElementById("currentStep");
const progressFill = document.getElementById("progressFill");
const progressLabel = document.getElementById("progressLabel");
const progressPercent = document.getElementById("progressPercent");
const stepItems = [...document.querySelectorAll(".step-item")];
const pages = [...document.querySelectorAll(".step-page")];
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const createAccountBtn = document.getElementById("createAccountBtn");
const statusBox = document.getElementById("signupStatus");
const stateSelect = document.getElementById("state");
const roleSelect = document.getElementById("role");
const accountTypeSelect = document.getElementById("accountType");
const defaultDashboardSelect = document.getElementById("defaultDashboard");
const primaryModuleSelect = document.getElementById("primaryModule");
const companyNameInput = document.getElementById("companyName");
const subscriptionPlanSelect = document.getElementById("subscriptionPlan");
const dbaNameInput = document.getElementById("dbaName");
const usdotNumberInput = document.getElementById("usdotNumber");
const mcNumberInput = document.getElementById("mcNumber");
const companyWebsiteInput = document.getElementById("companyWebsite");
const queryParams = new URLSearchParams(window.location.search);

const PLAN_OPTIONS = {
  BROKER: [
    { value: "BROKER_STARTER", label: "Broker Starter" },
    { value: "BROKER_GROWTH", label: "Broker Growth" },
    { value: "BROKER_ENTERPRISE", label: "Broker Enterprise" }
  ],
  DISPATCHER: [
    { value: "DISPATCH_PRO", label: "Dispatch Pro" }
  ],
  CARRIER_ADMIN: [
    { value: "CARRIER_STARTER", label: "Carrier Starter" },
    { value: "CARRIER_GROWTH", label: "Carrier Growth" },
    { value: "CARRIER_ELITE", label: "Carrier Elite" }
  ],
  DRIVER: [
    { value: "CARRIER_STARTER", label: "Carrier Starter" },
    { value: "CARRIER_GROWTH", label: "Carrier Growth" },
    { value: "CARRIER_ELITE", label: "Carrier Elite" }
  ],
  SHIPPER: [
    { value: "SHIPPER_STARTER", label: "Shipper Starter" },
    { value: "SHIPPER_GROWTH", label: "Shipper Growth" },
    { value: "SHIPPER_ENTERPRISE", label: "Shipper Enterprise" }
  ]
};

const STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"
];

STATES.forEach((state) => {
  const option = document.createElement("option");
  option.value = state;
  option.textContent = state;
  stateSelect?.appendChild(option);
});

function v(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

function c(id) {
  const el = document.getElementById(id);
  return !!(el && el.checked);
}

function roleValue() {
  return (v("role") || "APPLICANT").toUpperCase();
}

function isBrokerRole(role = roleValue()) {
  return BROKER_ROLES.has(role);
}

function isCarrierRole(role = roleValue()) {
  return CARRIER_ROLES.has(role);
}

function requiresCompany(role = roleValue()) {
  return BUSINESS_ROLES.has(role);
}

function requiresDotAndMc(role = roleValue()) {
  return BROKER_ROLES.has(role) || role === "CARRIER_ADMIN";
}

function getPlanOptionsForRole(role = roleValue()) {
  return PLAN_OPTIONS[role] || [{ value: "STANDARD", label: "Standard Access" }];
}

function getDefaultPlanForRole(role = roleValue()) {
  return getPlanOptionsForRole(role)[0]?.value || "STANDARD";
}

function selectedPlanValue() {
  return (subscriptionPlanSelect?.value || getDefaultPlanForRole()).toUpperCase();
}

function requiresSubscriptionPlan(role = roleValue()) {
  return ["BROKER", "DISPATCHER", "CARRIER_ADMIN", "DRIVER", "SHIPPER"].includes(role);
}

function getStep() {
  return Number(currentStepInput?.value || 1);
}

function setStep(step) {
  if (currentStepInput) currentStepInput.value = String(step);

  pages.forEach((page) => {
    page.classList.toggle("active", Number(page.dataset.step) === step);
  });

  stepItems.forEach((item) => {
    const itemStep = Number(item.dataset.step);
    item.classList.toggle("active", itemStep === step);
    item.classList.toggle("done", itemStep < step);
  });

  const percent = Math.round((step / 6) * 100);
  if (progressFill) progressFill.style.width = `${percent}%`;
  if (progressLabel) progressLabel.textContent = `Step ${step} of 6`;
  if (progressPercent) progressPercent.textContent = `${percent}%`;

  if (prevBtn) prevBtn.style.display = step === 1 ? "none" : "inline-block";
  if (nextBtn) nextBtn.style.display = step === 6 ? "none" : "inline-block";
  if (createAccountBtn) createAccountBtn.style.display = step === 6 ? "inline-block" : "none";

  if (step === 6) {
    renderReview();
  }
}

function showStatus(message, type = "error") {
  if (!statusBox) return;
  statusBox.className = `status show ${type}`;
  statusBox.textContent = message;
}

function clearStatus() {
  if (!statusBox) return;
  statusBox.className = "status";
  statusBox.textContent = "";
}

function getDefaultsForRole(role = roleValue()) {
  switch (role) {
    case "APPLICANT":
      return {
        accountType: "application_user",
        primaryModule: "logistics",
        defaultDashboard: "application_portal",
        profileStatus: "PENDING_REVIEW"
      };
    case "FREIGHT_AGENT":
      return {
        accountType: "platform_user",
        primaryModule: "logistics",
        defaultDashboard: "agent_dashboard",
        profileStatus: "ACTIVE"
      };
    case "BROKER":
      return {
        accountType: "platform_user",
        primaryModule: "logistics",
        defaultDashboard: "broker_dashboard",
        profileStatus: "ACTIVE"
      };
    case "DISPATCHER":
      return {
        accountType: "platform_user",
        primaryModule: "logistics",
        defaultDashboard: "dispatcher_dashboard",
        profileStatus: "ACTIVE"
      };
    case "CARRIER_ADMIN":
      return {
        accountType: "carrier_user",
        primaryModule: "logistics",
        defaultDashboard: "carrier_dashboard",
        profileStatus: "ACTIVE"
      };
    case "DRIVER":
      return {
        accountType: "carrier_user",
        primaryModule: "logistics",
        defaultDashboard: "carrier_dashboard",
        profileStatus: "ACTIVE"
      };
    case "SHIPPER":
      return {
        accountType: "shipper_user",
        primaryModule: "logistics",
        defaultDashboard: "shipper_dashboard",
        profileStatus: "ACTIVE"
      };
    default:
      return {
        accountType: "platform_user",
        primaryModule: "logistics",
        defaultDashboard: "dashboard",
        profileStatus: "ACTIVE"
      };
  }
}

function syncRoleDefaults() {
  const defaults = getDefaultsForRole();

  if (accountTypeSelect) accountTypeSelect.value = defaults.accountType;
  if (primaryModuleSelect) primaryModuleSelect.value = defaults.primaryModule;
  if (defaultDashboardSelect) defaultDashboardSelect.value = defaults.defaultDashboard;
  if (subscriptionPlanSelect) {
    const options = getPlanOptionsForRole();
    const requestedPlan = (queryParams.get("plan") || "").toUpperCase();
    const currentPlan = subscriptionPlanSelect.value;

    subscriptionPlanSelect.innerHTML = options
      .map((option) => `<option value="${option.value}">${option.label}</option>`)
      .join("");

    const planToUse = options.some((option) => option.value === requestedPlan)
      ? requestedPlan
      : options.some((option) => option.value === currentPlan)
        ? currentPlan
        : getDefaultPlanForRole();

    subscriptionPlanSelect.value = planToUse;
    subscriptionPlanSelect.required = requiresSubscriptionPlan();
  }
  if (companyNameInput) {
    const companyRequired = requiresCompany();
    const authorityRequired = requiresDotAndMc();
    companyNameInput.required = companyRequired;
    companyNameInput.placeholder = companyRequired
      ? "Required for broker, dispatcher, carrier, driver, and shipper roles"
      : "Optional";
    if (dbaNameInput) {
      dbaNameInput.placeholder = companyRequired ? "DBA / trade name if applicable" : "Optional";
    }
    if (usdotNumberInput) {
      usdotNumberInput.required = authorityRequired;
      usdotNumberInput.placeholder = authorityRequired
        ? "Required for broker, dispatcher, and carrier admin access"
        : "Required if you operate under a regulated authority";
    }
    if (mcNumberInput) {
      mcNumberInput.required = authorityRequired;
      mcNumberInput.placeholder = authorityRequired
        ? "Required for broker, dispatcher, and carrier admin access"
        : "Required if you operate under an MC authority";
    }
    if (companyWebsiteInput) {
      companyWebsiteInput.placeholder = companyRequired
        ? "Company website or profile URL"
        : "Optional";
    }
  }
}

function applyRolePresetFromQuery() {
  const requestedRole = (queryParams.get("role") || "").toUpperCase();
  if (!requestedRole || !roleSelect) return;

  const roleOptionExists = [...roleSelect.options].some((option) => option.value.toUpperCase() === requestedRole);
  if (!roleOptionExists) return;

  roleSelect.value = requestedRole;
  syncRoleDefaults();
}

function renderReview() {
  const fullName = `${v("firstName")} ${v("lastName")}`.trim();
  const companyLine = requiresCompany() ? v("companyName") || "(required before submit)" : v("companyName") || "—";
  const authorityLine = requiresDotAndMc()
    ? `${v("usdotNumber") || "(required)"} / ${v("mcNumber") || "(required)"}`
    : `${v("usdotNumber") || "—"} / ${v("mcNumber") || "—"}`;

  document.getElementById("reviewAccount").textContent =
`Email: ${v("email") || "-"}
Role: ${v("role") || "-"}
Account Type: ${v("accountType") || "-"}
Primary Module: ${v("primaryModule") || "-"}
Default Dashboard: ${v("defaultDashboard") || "-"}`;

  document.getElementById("reviewPersonal").textContent =
`Name: ${fullName || "-"}
Display Name: ${v("displayName") || "-"}
Phone: ${v("phone") || "-"}
Secondary Phone: ${v("secondaryPhone") || "-"}
DOB: ${v("dob") || "-"}`;

  document.getElementById("reviewAddress").textContent =
`${v("address1") || "-"}
${v("address2") || ""}
${[v("city"), v("state"), v("zip")].filter(Boolean).join(", ") || "-"}`;

  document.getElementById("reviewProfessional").textContent =
`Company: ${companyLine}
DBA: ${v("dbaName") || "-"}
USDOT / MC: ${authorityLine}
Subscription: ${selectedPlanValue() || "-"}
Title: ${v("title") || "-"}
Experience Level: ${v("experienceLevel") || "-"}
Territory: ${v("territory") || "-"}
Website: ${v("companyWebsite") || "-"}

Summary:
${v("professionalSummary") || "-"}`;
}

function canNavigateToStep(targetStep) {
  const currentStep = getStep();
  if (targetStep <= currentStep) return true;

  for (let step = currentStep; step < targetStep; step += 1) {
    if (!validateStep(step)) return false;
  }

  return true;
}

function goToStep(targetStep) {
  const boundedStep = Math.max(1, Math.min(6, Number(targetStep) || 1));
  clearStatus();
  setStep(boundedStep);
}

function validateStep(step) {
  clearStatus();

  if (step === 1) {
    if (!v("email") || !v("role") || !v("password") || !v("confirmPassword")) {
      showStatus("Please complete all required account setup fields.");
      return false;
    }

    if (v("password").length < 6) {
      showStatus("Password must be at least 6 characters.");
      return false;
    }

    if (v("password") !== v("confirmPassword")) {
      showStatus("Passwords do not match.");
      return false;
    }
  }

  if (step === 2) {
    if (!v("firstName") || !v("lastName")) {
      showStatus("Please complete your personal information.");
      return false;
    }
  }

  if (step === 4) {
    if (requiresSubscriptionPlan() && !selectedPlanValue()) {
      showStatus("Please choose the subscription tier for this account.");
      return false;
    }

    if (requiresCompany() && !v("companyName")) {
      showStatus("Company name is required for broker, dispatcher, carrier, driver, and shipper roles.");
      return false;
    }

    if (requiresDotAndMc() && (!v("usdotNumber") || !v("mcNumber"))) {
      showStatus("USDOT and MC numbers are required for broker, dispatcher, and carrier admin access.");
      return false;
    }
  }

  if (step === 5) {
    if (!c("agreeTerms") || !c("agreePrivacy") || !c("agreeAccuracy") || !c("agreeCommunications")) {
      showStatus("Please accept all required acknowledgments before continuing.");
      return false;
    }
  }

  if (step === 6) {
    if (requiresSubscriptionPlan() && !selectedPlanValue()) {
      showStatus("A subscription tier is required before creating this account.");
      return false;
    }
    if (requiresCompany() && !v("companyName")) {
      showStatus("Company name is required before creating this account.");
      return false;
    }
    if (requiresDotAndMc() && (!v("usdotNumber") || !v("mcNumber"))) {
      showStatus("USDOT and MC numbers are required before creating this account.");
      return false;
    }
  }

  return true;
}

function getRedirectForRole(role) {
  switch (role) {
    case "APPLICANT":
      return "agent-application.html";
    case "FREIGHT_AGENT":
      return "agent-dashboard.html";
    case "BROKER":
      return "broker-dashboard.html";
    case "DISPATCHER":
      return "dispatcher-dashboard.html";
    case "CARRIER_ADMIN":
    case "DRIVER":
      return "carrier-dashboard.html";
    case "SHIPPER":
      return "shipper-dashboard.html";
    default:
      return "Index.html";
  }
}

function buildPermissions(role) {
  return {
    canViewOwnProfile: true,
    canSubmitApplications: role === "APPLICANT" || role === "FREIGHT_AGENT",
    canAccessBrokerAdmin: role === "BROKER" || role === "DISPATCHER",
    canAccessDispatch: role === "BROKER" || role === "DISPATCHER" || role === "CARRIER_ADMIN",
    canAccessCommissions: role === "BROKER",
    canAccessCarrierPortal: isCarrierRole(role),
    canAccessReports: role === "BROKER" || role === "DISPATCHER",
    canPostShipperLoads: role === "SHIPPER"
  };
}

function buildFmcsVerification(role, companyName, usdotNumber, mcNumber) {
  const requiresVerification = requiresDotAndMc(role);
  return {
    requested: requiresVerification,
    status: requiresVerification ? "pending" : "not_required",
    checkedAt: null,
    checkedBy: "system",
    source: "FMCSA",
    matchLevel: "none",
    companyNameInput: companyName || "",
    usdotNumberInput: usdotNumber || "",
    mcNumberInput: mcNumber || "",
    result: {
      legalName: "",
      usdotNumber: "",
      mcNumber: "",
      entityType: "",
      operatingStatus: "",
      authorityStatus: "",
      outOfService: false,
      allowedToOperate: false
    },
    reasons: requiresVerification ? ["Awaiting FMCSA verification check."] : [],
    manualOverride: false,
    manualOverrideBy: "",
    manualOverrideAt: null
  };
}

async function createAccountApplication({
  uid,
  email,
  fullName,
  firstName,
  lastName,
  displayName,
  phone,
  secondaryPhone,
  role,
  accountType,
  planType,
  primaryModule,
  defaultDashboard,
  companyName,
  dbaName,
  companyWebsite,
  usdotNumber,
  mcNumber,
  brokerId,
  carrierId,
  shipperId,
  title,
  territory,
  address,
  fmcsaVerification
}) {
  const applicationRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "account_applications", uid);
  const activityRef = doc(collection(db, "tenants", TENANT_ID, "logistics", "core", "account_applications", uid, "activity"));
  const requiresApproval = requiresCompany(role) || requiresDotAndMc(role) || role === "FREIGHT_AGENT";

  await setDoc(applicationRef, {
    applicationId: uid,
    uid,
    email,
    fullName,
    firstName,
    lastName,
    displayName,
    phone,
    secondaryPhone: secondaryPhone || "",
    role,
    accountType,
    planType: planType || "STANDARD",
    primaryModule,
    requestedDashboard: defaultDashboard,
    status: requiresApproval ? "PENDING" : "APPROVED",
    reviewStatus: requiresApproval ? "PENDING" : "APPROVED",
    approvalStatus: requiresApproval ? "PENDING" : "APPROVED",
    approvalRequired: requiresApproval,
    queue: "OWNER_ADMIN",
    submitted: true,
    submittedAt: serverTimestamp(),
    submittedBy: uid,
    reviewedAt: null,
    reviewedBy: "",
    approvedAt: null,
    approvedBy: "",
    rejectedAt: null,
    rejectedBy: "",
    decision: "",
    decisionReason: "",
    source: queryParams.get("source") || "signup",
    sourceDetails: queryParams.get("sourceDetails") || "platform_signup",
    positionTitle: title || role,
    workerType: accountType,
    priority: "normal",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: uid,
    updatedBy: uid,
    company: {
      legalName: companyName || "",
      dbaName: dbaName || "",
      website: companyWebsite || ""
    },
    authority: {
      usdotNumber: usdotNumber || "",
      mcNumber: mcNumber || "",
      scacCode: ""
    },
    contact: {
      email,
      phone,
      secondaryPhone: secondaryPhone || ""
    },
    address,
    professional: {
      title: title || "",
      experienceLevel: v("experienceLevel") || "",
      territory: territory || "",
      summary: v("professionalSummary") || ""
    },
    linkedRecords: {
      brokerId: brokerId || "",
      carrierId: carrierId || "",
      shipperId: shipperId || "",
      businessId: brokerId || carrierId || shipperId || "",
      usersDocCreated: true,
      authRegistryCreated: true,
      businessDocCreated: !!(brokerId || carrierId || shipperId),
      teamDocCreated: !!brokerId
    },
    fmcsaVerification,
    reviewFlags: {
      needsManualReview: requiresApproval,
      missingRequiredDocuments: false,
      duplicateCheckComplete: false,
      complianceReviewComplete: false,
      priorityReview: false
    },
    notes: "",
    tags: []
  }, { merge: true });

  await setDoc(activityRef, {
    activityId: activityRef.id,
    type: "SUBMITTED",
    message: "Account application submitted from the signup flow.",
    actorId: uid,
    actorName: fullName || displayName || email,
    actorRole: role,
    createdAt: serverTimestamp()
  }, { merge: true });
}

function normalizeDashboardValue(value, role) {
  const selected = (value || "").trim();
  if (selected && selected.endsWith(".html")) return selected;
  if (selected === "application_portal") return "agent-application.html";
  if (selected === "agent_dashboard") return "agent-dashboard.html";
  if (selected === "dispatcher_dashboard") return "dispatcher-dashboard.html";
  if (selected === "broker_dashboard") return "broker-dashboard.html";
  if (selected === "carrier_dashboard") return "carrier-dashboard.html";
  if (selected === "shipper_dashboard") return "shipper-dashboard.html";
  if (selected === "dashboard") return getRedirectForRole(role);
  return getRedirectForRole(role);
}

async function createShipperProfile({
  uid,
  planType,
  companyName,
  dbaName,
  companyWebsite,
  email,
  phone,
  displayName,
  address
}) {
  const shipperRef = doc(db, `${CORE_ROOT}/shippers/${uid}`);
  const now = serverTimestamp();

  await setDoc(shipperRef, {
    shipperId: uid,
    userId: uid,
    brokerId: "",
    companyName,
    dbaName,
    contactName: displayName,
    email,
    phone,
    website: companyWebsite,
    accountType: planType || "SHIPPER_STARTER",
    status: "ACTIVE",
    address,
    shippingPreferences: {},
    billingProfile: {
      paymentTerms: "NET_30",
      billingEmail: email
    },
    financialSummary: {
      openAR: 0
    },
    riskProfile: {
      level: "LOW"
    },
    createdAt: now,
    updatedAt: now,
    createdBy: uid
  }, { merge: true });

  return uid;
}

async function createBrokerProfile({
  uid,
  role,
  planType,
  companyName,
  dbaName,
  usdotNumber,
  mcNumber,
  companyWebsite,
  email,
  phone,
  displayName,
  title,
  address,
  territory
}) {
  const brokerRef = doc(collection(db, `${CORE_ROOT}/brokers`));
  const now = serverTimestamp();
  const fmcsaVerification = buildFmcsVerification(role, companyName, usdotNumber, mcNumber);

  await setDoc(brokerRef, {
    brokerId: brokerRef.id,
    companyName,
    dbaName,
    dotNumber: usdotNumber,
    mcNumber,
      contactName: displayName,
      email,
      phone,
      planType: planType || "BROKER_STARTER",
      website: companyWebsite,
    status: "ACTIVE",
    address,
    territory: territory || "",
    fmcsaVerification,
    createdAt: now,
    updatedAt: now,
    createdBy: uid
  }, { merge: true });

  await setDoc(doc(db, `${CORE_ROOT}/brokers/${brokerRef.id}/team/${uid}`), {
    teamMemberId: uid,
    userId: uid,
    brokerId: brokerRef.id,
    fullName: displayName,
    email,
    phone,
    title: title || "",
    role,
    status: "ACTIVE",
    permissions: buildPermissions(role),
    createdAt: now,
    updatedAt: now
  }, { merge: true });

  return brokerRef.id;
}

async function createCarrierProfile({
  uid,
  role,
  planType,
  companyName,
  dbaName,
  usdotNumber,
  mcNumber,
  companyWebsite,
  email,
  phone,
  displayName,
  address,
  territory
}) {
  const carrierRef = doc(collection(db, `${CORE_ROOT}/carriers`));
  const now = serverTimestamp();
  const fmcsaVerification = buildFmcsVerification(role, companyName, usdotNumber, mcNumber);

  await setDoc(carrierRef, {
    carrierId: carrierRef.id,
    companyName,
    dbaName,
    mcNumber,
    dotNumber: usdotNumber,
    scacCode: "",
      contactName: displayName,
      email,
      phone,
      planType: planType || "CARRIER_STARTER",
      website: companyWebsite,
    secondaryPhone: v("secondaryPhone"),
    status: "ONBOARDING",
    address,
    territory: territory || "",
    complianceSummary: {
      state: "MISSING_DOCS"
    },
    fmcsaVerification,
    createdAt: now,
    updatedAt: now,
    createdBy: uid,
    createdByRole: role
  }, { merge: true });

  await setDoc(doc(db, `${CORE_ROOT}/carriers/${carrierRef.id}/drivers/${uid}`), {
    driverId: uid,
    userId: uid,
    carrierId: carrierRef.id,
    fullName: displayName,
    email,
    phone,
    role,
    status: "ACTIVE",
    secondaryPhone: v("secondaryPhone"),
    createdAt: now,
    updatedAt: now
  }, { merge: true });

  await setDoc(doc(db, `${CORE_ROOT}/carriers/${carrierRef.id}/approvals/account_setup`), {
    approvalId: "account_setup",
    carrierId: carrierRef.id,
    status: "Approval Needed",
    approvalType: "ACCOUNT_SETUP",
    requestedBy: uid,
    requestedByRole: role,
    requestedAt: now,
    updatedAt: now
  }, { merge: true });

  return carrierRef.id;
}

if (nextBtn) {
  nextBtn.addEventListener("click", () => {
    const step = getStep();
    if (!validateStep(step)) return;
    if (step < 6) goToStep(step + 1);
  });
}

if (prevBtn) {
  prevBtn.addEventListener("click", () => {
    const step = getStep();
    if (step > 1) goToStep(step - 1);
  });
}

roleSelect?.addEventListener("change", () => {
  clearStatus();
  syncRoleDefaults();
  renderReview();
});

form?.addEventListener("input", () => {
  clearStatus();
  if (getStep() === 6) renderReview();
});

form?.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  const target = event.target;
  const tagName = target?.tagName?.toUpperCase?.() || "";
  if (tagName === "TEXTAREA") return;

  if (getStep() < 6) {
    event.preventDefault();
    const step = getStep();
    if (!validateStep(step)) return;
    goToStep(step + 1);
  }
});

stepItems.forEach((item) => {
  item.tabIndex = 0;
  item.style.cursor = "pointer";

  const activateStep = () => {
    const targetStep = Number(item.dataset.step);
    if (!targetStep) return;
    if (!canNavigateToStep(targetStep)) return;
    goToStep(targetStep);
  };

  item.addEventListener("click", activateStep);
  item.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activateStep();
  });
});

form?.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!validateStep(6)) return;

  const role = roleValue();
  const defaults = getDefaultsForRole(role);
  const firstName = v("firstName");
  const lastName = v("lastName");
  const fullName = `${firstName} ${lastName}`.trim();
  const displayName = v("displayName") || fullName;
  const email = v("email").toLowerCase();
  const phone = v("phone");
  const password = v("password");
  const companyName = v("companyName");
  const dbaName = v("dbaName");
  const usdotNumber = v("usdotNumber");
  const mcNumber = v("mcNumber");
  const companyWebsite = v("companyWebsite");
  const title = v("title");
  const territory = v("territory");
  const fmcsaVerification = buildFmcsVerification(role, companyName, usdotNumber, mcNumber);

  const address = {
    address1: v("address1"),
    address2: v("address2"),
    city: v("city"),
    state: v("state"),
    zip: v("zip"),
    country: "USA"
  };

  const accountType = v("accountType") || defaults.accountType;
  const primaryModule = v("primaryModule") || defaults.primaryModule;
  const profileStatus = defaults.profileStatus;
  const defaultDashboard = normalizeDashboardValue(v("defaultDashboard") || defaults.defaultDashboard, role);
  const planType = selectedPlanValue();

  try {
    if (createAccountBtn) {
      createAccountBtn.disabled = true;
      createAccountBtn.textContent = "Creating Account...";
    }

    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await updateProfile(user, { displayName });

    let brokerId = "";
    let carrierId = "";
    let shipperId = "";

    if (isBrokerRole(role)) {
      brokerId = await createBrokerProfile({
        uid: user.uid,
        role,
        planType,
        companyName,
        dbaName,
        usdotNumber,
        mcNumber,
        companyWebsite,
        email,
        phone,
        displayName,
        title,
        address,
        territory
      });
    }

    if (isCarrierRole(role)) {
      carrierId = await createCarrierProfile({
        uid: user.uid,
        role,
        planType,
        companyName,
        dbaName,
        usdotNumber,
        mcNumber,
        companyWebsite,
        email,
        phone,
        displayName,
        address,
        territory
      });
    }

    if (role === "SHIPPER") {
      shipperId = await createShipperProfile({
        uid: user.uid,
        planType,
        companyName,
        dbaName,
        companyWebsite,
        email,
        phone,
        displayName,
        address
      });
    }

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      fullName,
      firstName,
      lastName,
      displayName,
      email,
      phone,
      photoURL: "",
      role,
      accountType,
      primaryModule,
      status: profileStatus,
      planType,
      fmcsaVerificationStatus: fmcsaVerification.status,
      brokerId,
      carrierId,
      shipperId,
      staffingAgencyId: "",
      preparerFirmId: "",
      businessId: brokerId || carrierId || shipperId || "",
      documentAccountId: "",
      defaultDashboard,
      lastLoginAt: null,
      lastActiveAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: user.uid,
      permissions: buildPermissions(role),
      profile: {
        dob: v("dob"),
        secondaryPhone: v("secondaryPhone"),
        title,
        companyName,
        dbaName,
        usdotNumber,
        mcNumber,
        companyWebsite,
        experienceLevel: v("experienceLevel"),
        territory,
        professionalSummary: v("professionalSummary"),
        onboardingComplete: false
      },
      address,
      contactPreferences: {
        email: c("prefEmail"),
        sms: c("prefSms"),
        phone: c("prefPhone")
      },
      uiPreferences: {
        theme: c("darkTheme") ? "dark" : "light"
      },
      activitySummary: {
        loginCount: 0
      },
      fmcsaVerification
    });

    await setDoc(doc(db, "tenants", TENANT_ID, "auth_registry", user.uid), {
      uid: user.uid,
      email,
      fullName,
      role,
      brokerId,
      carrierId,
      shipperId,
      businessId: brokerId || carrierId || shipperId || "",
      companyName,
      dbaName,
      usdotNumber,
      mcNumber,
      status: profileStatus,
      planType,
      fmcsaVerificationStatus: fmcsaVerification.status,
      fmcsaVerification,
      defaultDashboard,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }, { merge: true });

    if (requiresDotAndMc(role)) {
      await setDoc(doc(db, "tenants", TENANT_ID, "logistics", "core", "fmcsa_verifications", user.uid), {
        verificationId: user.uid,
        userId: user.uid,
        role,
        companyNameInput: companyName,
        usdotNumberInput: usdotNumber,
        mcNumberInput: mcNumber,
        brokerId,
        carrierId,
        businessId: brokerId || carrierId || "",
        status: fmcsaVerification.status,
        checkedAt: null,
        checkedBy: "system",
        source: "FMCSA",
        matchLevel: "none",
        result: fmcsaVerification.result,
        reasons: fmcsaVerification.reasons,
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    await createAccountApplication({
      uid: user.uid,
      email,
      fullName,
      firstName,
      lastName,
      displayName,
      phone,
      secondaryPhone: v("secondaryPhone"),
      role,
      accountType,
      planType,
      primaryModule,
      defaultDashboard,
      companyName,
      dbaName,
      companyWebsite,
      usdotNumber,
      mcNumber,
      brokerId,
      carrierId,
      shipperId,
      title,
      territory,
      address,
      fmcsaVerification
    });

    showStatus("Account created successfully. Redirecting...", "success");

    setTimeout(() => {
      window.location.href = getRedirectForRole(role);
    }, 1200);
  } catch (error) {
    console.error("Signup error:", error);
    showStatus(error.message || "Unable to create account.");
  } finally {
    if (createAccountBtn) {
      createAccountBtn.disabled = false;
      createAccountBtn.textContent = "Create Account";
    }
  }
});

applyRolePresetFromQuery();
syncRoleDefaults();
setStep(1);


