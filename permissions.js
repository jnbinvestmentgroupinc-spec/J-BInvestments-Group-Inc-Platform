export const PAGE_ACCESS = {
  "index.html": ["PUBLIC"],
  "Index.html": ["PUBLIC"],
  "signup.html": ["PUBLIC"],
  "agent-login.html": ["PUBLIC"],
  "broker-login.html": ["PUBLIC"],
  "carrier-login.html": ["PUBLIC"],
  "application.html": ["PUBLIC"],
  "careers.html": ["PUBLIC"],
  "services.html": ["PUBLIC"],
  "sales.html": ["PUBLIC"],
  "marketplace.html": ["PUBLIC"],
  "rates.html": ["PUBLIC"],
  "rentals.html": ["PUBLIC"],
  "forgot-password.html": ["PUBLIC"],

  "agent-application.html": ["APPLICANT", "FREIGHT_AGENT", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "agent-dashboard.html": ["FREIGHT_AGENT", "ADMIN", "PLATFORM_ADMIN"],
  "dispatcher-dashboard.html": ["DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "shipper-dashboard.html": ["SHIPPER", "ADMIN", "PLATFORM_ADMIN"],

  "broker-dashboard.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "loads.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "tracking.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "documents.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "shippers.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "carriers.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "invoices.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "payables.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "commissions.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "compliance.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "claims.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "reports.html": ["DISPATCHER", "BROKER", "ADMIN", "PLATFORM_ADMIN"],
  "owner-admin-dashboard.html": ["ADMIN", "PLATFORM_ADMIN"],

  "carrier-dashboard.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-loads.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-dispatch.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-tracking.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-documents.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-messages.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-invoices.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-settlements.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-analytics.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-compliance.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-claims.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-fleet.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-settings.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],

  "admin.html": ["ADMIN", "PLATFORM_ADMIN"],
  "agent-applications-admin.html": ["BROKER", "ADMIN", "PLATFORM_ADMIN"]
};

export const ROLE_HOME = {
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

const ADMIN_BYPASS_ROLES = ["ADMIN", "PLATFORM_ADMIN"];

const BROKER_TIER_ACCESS = {
  BROKER_STARTER: [
    "dispatcher-dashboard.html",
    "broker-dashboard.html",
    "loads.html",
    "tracking.html",
    "documents.html",
    "shippers.html",
    "carriers.html"
  ],
  BROKER_GROWTH: [
    "dispatcher-dashboard.html",
    "broker-dashboard.html",
    "loads.html",
    "tracking.html",
    "documents.html",
    "shippers.html",
    "carriers.html",
    "invoices.html",
    "payables.html",
    "claims.html",
    "compliance.html",
    "commissions.html"
  ],
  BROKER_ENTERPRISE: [
    "dispatcher-dashboard.html",
    "broker-dashboard.html",
    "loads.html",
    "tracking.html",
    "documents.html",
    "shippers.html",
    "carriers.html",
    "invoices.html",
    "payables.html",
    "claims.html",
    "compliance.html",
    "commissions.html",
    "reports.html"
  ],
  DISPATCH_PRO: [
    "dispatcher-dashboard.html",
    "broker-dashboard.html",
    "loads.html",
    "tracking.html",
    "documents.html"
  ]
};

const CARRIER_TIER_ACCESS = {
  CARRIER_STARTER: [
    "carrier-dashboard.html",
    "carrier-loads.html",
    "carrier-dispatch.html",
    "carrier-tracking.html",
    "carrier-documents.html"
  ],
  CARRIER_GROWTH: [
    "carrier-dashboard.html",
    "carrier-loads.html",
    "carrier-dispatch.html",
    "carrier-tracking.html",
    "carrier-documents.html",
    "carrier-messages.html",
    "carrier-invoices.html",
    "carrier-settlements.html",
    "carrier-compliance.html"
  ],
  CARRIER_ELITE: [
    "carrier-dashboard.html",
    "carrier-loads.html",
    "carrier-dispatch.html",
    "carrier-tracking.html",
    "carrier-documents.html",
    "carrier-messages.html",
    "carrier-invoices.html",
    "carrier-settlements.html",
    "carrier-compliance.html",
    "carrier-analytics.html",
    "carrier-claims.html",
    "carrier-fleet.html",
    "carrier-settings.html"
  ]
};

const SHIPPER_TIER_ACCESS = {
  SHIPPER_STARTER: [
    "shipper-dashboard.html"
  ],
  SHIPPER_GROWTH: [
    "shipper-dashboard.html"
  ],
  SHIPPER_ENTERPRISE: [
    "shipper-dashboard.html"
  ]
};

export function normalizePlanType(planType, role = "") {
  const normalizedRole = String(role || "").trim().toUpperCase();
  const normalizedPlan = String(planType || "").trim().toUpperCase();

  if (normalizedPlan) return normalizedPlan;
  if (["BROKER", "DISPATCHER"].includes(normalizedRole)) return "BROKER_ENTERPRISE";
  if (["CARRIER_ADMIN", "DRIVER"].includes(normalizedRole)) return "CARRIER_ELITE";
  if (normalizedRole === "SHIPPER") return "SHIPPER_ENTERPRISE";
  return "STANDARD";
}

export function getCurrentPage() {
  const page = window.location.pathname.split("/").pop();
  return page || "index.html";
}

export function getAllowedRoles(pageName) {
  return PAGE_ACCESS[pageName] || ["PUBLIC"];
}

export function isPublicPage(pageName) {
  return getAllowedRoles(pageName).includes("PUBLIC");
}

export function getHomeForRole(role) {
  return ROLE_HOME[role] || "agent-login.html";
}

export function roleLabel(role) {
  switch (role) {
    case "APPLICANT": return "Applicant";
    case "FREIGHT_AGENT": return "Freight Agent";
    case "BROKER": return "Broker";
    case "DISPATCHER": return "Dispatcher";
    case "CARRIER_ADMIN": return "Carrier Admin";
    case "DRIVER": return "Driver";
    case "SHIPPER": return "Shipper";
    case "ADMIN": return "Admin";
    case "PLATFORM_ADMIN": return "Platform Admin";
    default: return role || "User";
  }
}

function getTierAccessList(role, planType) {
  if (["BROKER", "DISPATCHER"].includes(role)) {
    return BROKER_TIER_ACCESS[normalizePlanType(planType, role)] || BROKER_TIER_ACCESS.BROKER_ENTERPRISE;
  }
  if (["CARRIER_ADMIN", "DRIVER"].includes(role)) {
    return CARRIER_TIER_ACCESS[normalizePlanType(planType, role)] || CARRIER_TIER_ACCESS.CARRIER_ELITE;
  }
  if (role === "SHIPPER") {
    return SHIPPER_TIER_ACCESS[normalizePlanType(planType, role)] || SHIPPER_TIER_ACCESS.SHIPPER_ENTERPRISE;
  }
  return null;
}

export function canAccessPage(roleOrProfile, pageName) {
  const allowed = getAllowedRoles(pageName);
  if (allowed.includes("PUBLIC")) return true;

  const profile = typeof roleOrProfile === "object" && roleOrProfile !== null ? roleOrProfile : null;
  const role = String(profile?.role || roleOrProfile || "").trim().toUpperCase();
  if (!role || !allowed.includes(role)) return false;
  if (ADMIN_BYPASS_ROLES.includes(role)) return true;

  const tierPages = getTierAccessList(role, profile?.planType);
  if (!tierPages) return true;
  return tierPages.includes(pageName);
}

export function hasRole(role, roles = []) {
  return roles.includes(role);
}
