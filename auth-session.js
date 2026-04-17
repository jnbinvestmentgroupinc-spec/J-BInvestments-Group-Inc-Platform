import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyAOeR4jByEGe3xr9kCQa2M0ysLHrtm8i9s",
  authDomain: "jnb-investments-group.firebaseapp.com",
  projectId: "jnb-investments-group",
  storageBucket: "jnb-investments-group.firebasestorage.app",
  messagingSenderId: "927199769371",
  appId: "1:927199769371:web:c53c4bda2cdeb5bb53d9be",
  measurementId: "G-23XYDPPXF3"
};

export const FIRESTORE_DB_ID = "jnbinvestmentsgroupinc";
export const TENANT_ID = "jnb_platform";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, FIRESTORE_DB_ID);

function upper(value) {
  return String(value || "").trim().toUpperCase();
}

function pickFirst(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function inferNameParts(fullName = "") {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: "", lastName: "" };
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ")
  };
}

function inferAccountType(role) {
  if (["CARRIER_ADMIN", "DRIVER"].includes(role)) return "carrier_user";
  if (role === "SHIPPER") return "shipper_user";
  if (role === "APPLICANT") return "application_user";
  return "platform_user";
}

export function normalizePlanType(planType, role = "") {
  const normalizedRole = upper(role);
  const normalizedPlan = upper(planType);

  if (normalizedPlan) return normalizedPlan;
  if (["BROKER", "DISPATCHER"].includes(normalizedRole)) return "BROKER_ENTERPRISE";
  if (["CARRIER_ADMIN", "DRIVER"].includes(normalizedRole)) return "CARRIER_ELITE";
  if (normalizedRole === "SHIPPER") return "SHIPPER_ENTERPRISE";
  return "STANDARD";
}

function buildPermissions(role) {
  return {
    canViewOwnProfile: true,
    canSubmitApplications: role === "APPLICANT" || role === "FREIGHT_AGENT",
    canAccessBrokerAdmin: role === "BROKER" || role === "DISPATCHER",
    canAccessDispatch: role === "BROKER" || role === "DISPATCHER" || role === "CARRIER_ADMIN",
    canAccessCommissions: role === "BROKER" || role === "FREIGHT_AGENT",
    canAccessCarrierPortal: ["CARRIER_ADMIN", "DRIVER"].includes(role),
    canAccessReports: role === "BROKER" || role === "DISPATCHER",
    canPostShipperLoads: role === "SHIPPER"
  };
}

export function normalizeDashboardPath(defaultDashboard, role) {
  if (defaultDashboard && defaultDashboard.includes(".html")) {
    return defaultDashboard.replace(/^\//, "");
  }

  switch (defaultDashboard) {
    case "application_portal":
      return "agent-application.html";
    case "agent_dashboard":
      return "agent-dashboard.html";
    case "dispatcher_dashboard":
      return "dispatcher-dashboard.html";
    case "broker_dashboard":
      return upper(role) === "DISPATCHER" ? "dispatcher-dashboard.html" : "broker-dashboard.html";
    case "carrier_dashboard":
    case "driver_dashboard":
      return "carrier-dashboard.html";
    case "shipper_dashboard":
      return "shipper-dashboard.html";
    case "admin_dashboard":
      return "owner-admin-dashboard.html";
    default:
      break;
  }

  const roleMap = {
    APPLICANT: "agent-application.html",
    FREIGHT_AGENT: "agent-dashboard.html",
    BROKER: "broker-dashboard.html",
    DISPATCHER: "dispatcher-dashboard.html",
    CARRIER_ADMIN: "carrier-dashboard.html",
    DRIVER: "carrier-dashboard.html",
    SHIPPER: "shipper-dashboard.html",
    ADMIN: "owner-admin-dashboard.html",
    PLATFORM_ADMIN: "owner-admin-dashboard.html"
  };

  return roleMap[upper(role)] || "Index.html";
}

function buildNormalizedProfile(uid, firebaseUser, userData = {}, registryData = {}) {
  const role = upper(
    pickFirst(
      userData.role,
      registryData.role,
      userData.accountRole,
      registryData.accountRole,
      userData.userRole
    )
  );
  const inferredName = inferNameParts(
    pickFirst(
      userData.fullName,
      registryData.fullName,
      userData.displayName,
      firebaseUser?.displayName
    )
  );

  let brokerId = pickFirst(
    userData.brokerId,
    registryData.brokerId,
    userData.preparerFirmId,
    userData.preparedFirmID
  );
  let carrierId = pickFirst(userData.carrierId, registryData.carrierId);
  let shipperId = pickFirst(userData.shipperId, registryData.shipperId);
  const businessId = pickFirst(userData.businessId, registryData.businessId);

  if (!brokerId && ["BROKER", "DISPATCHER", "FREIGHT_AGENT"].includes(role)) {
    brokerId = businessId;
  }
  if (!carrierId && ["CARRIER_ADMIN", "DRIVER"].includes(role)) {
    carrierId = businessId;
  }
  if (!shipperId && role === "SHIPPER") {
    shipperId = businessId || uid;
  }

  const normalized = {
    uid,
    email: pickFirst(userData.email, registryData.email, firebaseUser?.email).toLowerCase(),
    fullName: pickFirst(
      userData.fullName,
      registryData.fullName,
      userData.displayName,
      firebaseUser?.displayName
    ),
    firstName: pickFirst(userData.firstName, inferredName.firstName),
    lastName: pickFirst(userData.lastName, inferredName.lastName),
    displayName: pickFirst(
      userData.displayName,
      userData.fullName,
      registryData.fullName,
      firebaseUser?.displayName
    ),
    phone: pickFirst(userData.phone, registryData.phone),
    photoURL: pickFirst(userData.photoURL, firebaseUser?.photoURL),
    role,
    accountType: pickFirst(userData.accountType, registryData.accountType, inferAccountType(role)),
    primaryModule: pickFirst(userData.primaryModule, registryData.primaryModule, "logistics"),
    status: upper(
      pickFirst(
        userData.status,
        registryData.status,
        userData.profileStatus,
        registryData.profileStatus,
        role === "APPLICANT" ? "PENDING_REVIEW" : "ACTIVE"
      )
    ),
    planType: normalizePlanType(pickFirst(userData.planType, registryData.planType, ""), role),
    brokerId,
    carrierId,
    shipperId,
    businessId: pickFirst(userData.businessId, registryData.businessId, brokerId, carrierId, shipperId, role === "SHIPPER" ? uid : ""),
    defaultDashboard: normalizeDashboardPath(
      pickFirst(userData.defaultDashboard, registryData.defaultDashboard),
      role
    ),
    permissions: userData.permissions || registryData.permissions || {},
    profile: userData.profile || {},
    address: userData.address || {},
    contactPreferences: userData.contactPreferences || {},
    uiPreferences: userData.uiPreferences || {},
    activitySummary: userData.activitySummary || {}
  };

  if (!normalized.fullName) {
    normalized.fullName = [normalized.firstName, normalized.lastName].filter(Boolean).join(" ").trim();
  }
  if (!normalized.displayName) {
    normalized.displayName = normalized.fullName || normalized.email || "User";
  }

  return normalized;
}

export function isOfflineFirestoreError(error) {
  const message = String(error?.message || "").toLowerCase();
  const code = String(error?.code || "").toLowerCase();
  return (
    code.includes("unavailable") ||
    code.includes("failed-precondition") ||
    message.includes("client is offline") ||
    message.includes("offline")
  );
}

async function ensureLinkedBusinessRecords(normalized) {
  const now = serverTimestamp();
  const address = normalized.address || {};
  const profile = normalized.profile || {};
  const role = upper(normalized.role);
  const permissions = normalized.permissions || buildPermissions(role);

  if (normalized.brokerId && ["BROKER", "DISPATCHER", "FREIGHT_AGENT", "ADMIN", "PLATFORM_ADMIN"].includes(role)) {
    const brokerRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", normalized.brokerId);
    const brokerTeamRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", normalized.brokerId, "team", normalized.uid);

    await Promise.all([
      setDoc(brokerRef, {
        brokerId: normalized.brokerId,
        companyName: pickFirst(profile.companyName, normalized.companyName, normalized.displayName),
        dbaName: pickFirst(profile.dbaName, normalized.dbaName),
        dotNumber: pickFirst(profile.usdotNumber, normalized.usdotNumber),
        mcNumber: pickFirst(profile.mcNumber, normalized.mcNumber),
        contactName: normalized.displayName || normalized.fullName,
        email: normalized.email,
        phone: normalized.phone || "",
        planType: normalized.planType,
        website: pickFirst(profile.companyWebsite, normalized.companyWebsite),
        status: normalized.status || "ACTIVE",
        address,
        territory: pickFirst(profile.territory, normalized.territory),
        updatedAt: now,
        createdBy: normalized.uid
      }, { merge: true }),
      setDoc(brokerTeamRef, {
        teamMemberId: normalized.uid,
        userId: normalized.uid,
        brokerId: normalized.brokerId,
        fullName: normalized.displayName || normalized.fullName,
        email: normalized.email,
        phone: normalized.phone || "",
        title: pickFirst(profile.title, normalized.title, role === "FREIGHT_AGENT" ? "Freight Agent" : ""),
        role,
        status: normalized.status || "ACTIVE",
        permissions,
        updatedAt: now
      }, { merge: true })
    ]);
  }

  if (normalized.carrierId && ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"].includes(role)) {
    const carrierRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "carriers", normalized.carrierId);
    const driverRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "carriers", normalized.carrierId, "drivers", normalized.uid);
    const approvalRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "carriers", normalized.carrierId, "approvals", "account_setup");

    await Promise.all([
      setDoc(carrierRef, {
        carrierId: normalized.carrierId,
        companyName: pickFirst(profile.companyName, normalized.companyName, normalized.displayName),
        dbaName: pickFirst(profile.dbaName, normalized.dbaName),
        dotNumber: pickFirst(profile.usdotNumber, normalized.usdotNumber),
        mcNumber: pickFirst(profile.mcNumber, normalized.mcNumber),
        contactName: normalized.displayName || normalized.fullName,
        email: normalized.email,
        phone: normalized.phone || "",
        planType: normalized.planType,
        secondaryPhone: pickFirst(profile.secondaryPhone, normalized.secondaryPhone),
        website: pickFirst(profile.companyWebsite, normalized.companyWebsite),
        status: role === "DRIVER" ? "ACTIVE" : pickFirst(normalized.status, "ONBOARDING"),
        address,
        territory: pickFirst(profile.territory, normalized.territory),
        approvalStatus: pickFirst(normalized.approvalStatus, "Approval Needed"),
        complianceSummary: {
          state: pickFirst(normalized.complianceState, "MISSING_DOCS")
        },
        updatedAt: now,
        createdBy: normalized.uid,
        createdByRole: role
      }, { merge: true }),
      setDoc(driverRef, {
        driverId: normalized.uid,
        userId: normalized.uid,
        carrierId: normalized.carrierId,
        fullName: normalized.displayName || normalized.fullName,
        email: normalized.email,
        phone: normalized.phone || "",
        secondaryPhone: pickFirst(profile.secondaryPhone, normalized.secondaryPhone),
        role,
        status: normalized.status || "ACTIVE",
        updatedAt: now
      }, { merge: true }),
      setDoc(approvalRef, {
        approvalId: "account_setup",
        carrierId: normalized.carrierId,
        status: pickFirst(normalized.approvalStatus, "Approval Needed"),
        approvalType: "ACCOUNT_SETUP",
        requestedBy: normalized.uid,
        requestedByRole: role,
        updatedAt: now
      }, { merge: true })
    ]);
  }

  if (role === "SHIPPER") {
    const shipperId = normalized.shipperId || normalized.businessId || normalized.uid;
    const shipperRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "shippers", shipperId);

    await setDoc(shipperRef, {
      shipperId,
      userId: normalized.uid,
      brokerId: "",
      companyName: pickFirst(profile.companyName, normalized.companyName, normalized.displayName),
      dbaName: pickFirst(profile.dbaName, normalized.dbaName),
      contactName: normalized.displayName || normalized.fullName,
      email: normalized.email,
      phone: normalized.phone || "",
      website: pickFirst(profile.companyWebsite, normalized.companyWebsite),
      accountType: normalized.planType || "SHIPPER_ENTERPRISE",
      status: normalized.status || "ACTIVE",
      address,
      shippingPreferences: normalized.shippingPreferences || {},
      billingProfile: normalized.billingProfile || {
        paymentTerms: "NET_30",
        billingEmail: normalized.email || ""
      },
      financialSummary: normalized.financialSummary || {
        openAR: 0
      },
      riskProfile: normalized.riskProfile || {
        level: "LOW"
      },
      updatedAt: now,
      createdBy: normalized.uid
    }, { merge: true });
  }
}

async function ensureAccountApplicationRecord(normalized) {
  const role = upper(normalized.role);
  const shouldCreate =
    ["APPLICANT", "FREIGHT_AGENT", "BROKER", "DISPATCHER", "CARRIER_ADMIN", "DRIVER", "SHIPPER"].includes(role);

  if (!shouldCreate) return;

  const profile = normalized.profile || {};
  const applicationRef = doc(db, "tenants", TENANT_ID, "logistics", "core", "account_applications", normalized.uid);

  await setDoc(applicationRef, {
    applicationId: normalized.uid,
    uid: normalized.uid,
    email: normalized.email,
    fullName: normalized.fullName,
    firstName: normalized.firstName || "",
    lastName: normalized.lastName || "",
    displayName: normalized.displayName || normalized.fullName,
    phone: normalized.phone || "",
    secondaryPhone: pickFirst(profile.secondaryPhone, normalized.secondaryPhone),
    role,
    accountType: normalized.accountType || inferAccountType(role),
    planType: normalized.planType,
    primaryModule: normalized.primaryModule || "logistics",
    requestedDashboard: normalized.defaultDashboard || normalizeDashboardPath("", role),
    status: upper(normalized.status || "PENDING"),
    reviewStatus: upper(normalized.reviewStatus || "PENDING"),
    approvalStatus: upper(normalized.approvalStatus || "PENDING"),
    approvalRequired: role !== "APPLICANT" ? true : pickFirst(normalized.approvalRequired, true),
    queue: "OWNER_ADMIN",
    submitted: true,
    submittedAt: serverTimestamp(),
    submittedBy: normalized.uid,
    updatedAt: serverTimestamp(),
    updatedBy: normalized.uid,
    company: {
      legalName: pickFirst(profile.companyName, normalized.companyName),
      dbaName: pickFirst(profile.dbaName, normalized.dbaName),
      website: pickFirst(profile.companyWebsite, normalized.companyWebsite)
    },
    authority: {
      usdotNumber: pickFirst(profile.usdotNumber, normalized.usdotNumber),
      mcNumber: pickFirst(profile.mcNumber, normalized.mcNumber),
      scacCode: pickFirst(profile.scacCode, normalized.scacCode)
    },
    contact: {
      email: normalized.email,
      phone: normalized.phone || "",
      secondaryPhone: pickFirst(profile.secondaryPhone, normalized.secondaryPhone)
    },
    address: normalized.address || {},
    professional: {
      title: pickFirst(profile.title, normalized.title),
      experienceLevel: pickFirst(profile.experienceLevel, normalized.experienceLevel),
      territory: pickFirst(profile.territory, normalized.territory),
      summary: pickFirst(profile.professionalSummary, normalized.professionalSummary)
    },
    linkedRecords: {
      brokerId: normalized.brokerId || "",
      carrierId: normalized.carrierId || "",
      shipperId: normalized.shipperId || "",
      businessId: normalized.businessId || normalized.shipperId || "",
      usersDocCreated: true,
      authRegistryCreated: true,
      businessDocCreated: !!(normalized.brokerId || normalized.carrierId || normalized.shipperId),
      teamDocCreated: !!normalized.brokerId
    }
  }, { merge: true });
}

async function ensureFmcsVerificationRecord(normalized) {
  const role = upper(normalized.role);
  if (!["BROKER", "DISPATCHER", "CARRIER_ADMIN"].includes(role)) return;

  const profile = normalized.profile || {};
  const fmcsaVerification = normalized.fmcsaVerification || {
    requested: true,
    status: pickFirst(normalized.fmcsaVerificationStatus, "pending"),
    checkedAt: null,
    checkedBy: "system",
    source: "FMCSA",
    matchLevel: "none",
    companyNameInput: pickFirst(profile.companyName, normalized.companyName),
    usdotNumberInput: pickFirst(profile.usdotNumber, normalized.usdotNumber),
    mcNumberInput: pickFirst(profile.mcNumber, normalized.mcNumber),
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
    reasons: ["Awaiting FMCSA verification check."],
    manualOverride: false,
    manualOverrideBy: "",
    manualOverrideAt: null
  };

  await setDoc(doc(db, "tenants", TENANT_ID, "logistics", "core", "fmcsa_verifications", normalized.uid), {
    verificationId: normalized.uid,
    userId: normalized.uid,
    role,
    companyNameInput: fmcsaVerification.companyNameInput || "",
    usdotNumberInput: fmcsaVerification.usdotNumberInput || "",
    mcNumberInput: fmcsaVerification.mcNumberInput || "",
    brokerId: normalized.brokerId || "",
    carrierId: normalized.carrierId || "",
    businessId: normalized.businessId || "",
    status: fmcsaVerification.status || "pending",
    checkedAt: fmcsaVerification.checkedAt || null,
    checkedBy: fmcsaVerification.checkedBy || "system",
    source: "FMCSA",
    matchLevel: fmcsaVerification.matchLevel || "none",
    result: fmcsaVerification.result || {},
    reasons: Array.isArray(fmcsaVerification.reasons) ? fmcsaVerification.reasons : [],
    updatedAt: serverTimestamp()
  }, { merge: true });
}

export async function loadResolvedUserProfile(uid, firebaseUser = null) {
  const userRef = doc(db, "users", uid);
  const registryRef = doc(db, "tenants", TENANT_ID, "auth_registry", uid);
  const [userSnap, registrySnap] = await Promise.all([getDoc(userRef), getDoc(registryRef)]);

  if (!userSnap.exists() && !registrySnap.exists()) {
    throw new Error("No user profile was found in Firestore.");
  }

  const normalized = buildNormalizedProfile(
    uid,
    firebaseUser,
    userSnap.exists() ? userSnap.data() : {},
    registrySnap.exists() ? registrySnap.data() : {}
  );

  const userPayload = {
    ...normalized,
    updatedAt: serverTimestamp()
  };
  const registryPayload = {
    uid: normalized.uid,
    email: normalized.email,
    fullName: normalized.fullName,
    role: normalized.role,
    planType: normalized.planType,
    brokerId: normalized.brokerId || "",
    carrierId: normalized.carrierId || "",
    shipperId: normalized.shipperId || "",
    businessId: normalized.businessId || normalized.shipperId || "",
    status: normalized.status,
    defaultDashboard: normalized.defaultDashboard,
    updatedAt: serverTimestamp()
  };

  if (!userSnap.exists()) userPayload.createdAt = serverTimestamp();
  if (!registrySnap.exists()) registryPayload.createdAt = serverTimestamp();

  await Promise.all([
    setDoc(userRef, userPayload, { merge: true }),
    setDoc(registryRef, registryPayload, { merge: true })
  ]);

  await ensureLinkedBusinessRecords(normalized);
  await ensureAccountApplicationRecord(normalized);
  await ensureFmcsVerificationRecord(normalized);

  return normalized;
}

export async function markUserLogin(uid, activitySummary = {}) {
  await setDoc(
    doc(db, "users", uid),
    {
      lastLoginAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      activitySummary
    },
    { merge: true }
  );
}

export async function markUserActive(uid, activitySummary = {}) {
  await setDoc(
    doc(db, "users", uid),
    {
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      activitySummary
    },
    { merge: true }
  );
}
