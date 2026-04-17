import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth, loadResolvedUserProfile, markUserActive } from "./auth-session.js";

const PAGE_ACCESS = {
  "index.html": ["PUBLIC"],
  "Index.html": ["PUBLIC"],
  "signup.html": ["PUBLIC"],
  "application.html": ["PUBLIC"],
  "careers.html": ["PUBLIC"],
  "services.html": ["PUBLIC"],
  "marketplace.html": ["PUBLIC"],
  "rates.html": ["PUBLIC"],
  "rentals.html": ["PUBLIC"],
  "agent-login.html": ["PUBLIC"],
  "broker-login.html": ["PUBLIC"],
  "carrier-login.html": ["PUBLIC"],
  "forgot-password.html": ["PUBLIC"],

  "agent-application.html": ["APPLICANT", "FREIGHT_AGENT", "ADMIN", "PLATFORM_ADMIN", "BROKER"],
  "agent-dashboard.html": ["FREIGHT_AGENT", "ADMIN", "PLATFORM_ADMIN"],
  "dispatcher-dashboard.html": ["DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "shipper-dashboard.html": ["SHIPPER", "ADMIN", "PLATFORM_ADMIN"],

  "broker-dashboard.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "loads.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "documents.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "carriers.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "shippers.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "reports.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "tracking.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "invoices.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "payables.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "commissions.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "claims.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],
  "compliance.html": ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"],

  "carrier-dashboard.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-loads.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-dispatch.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-tracking.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-documents.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-fleet.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-invoices.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-settlements.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-messages.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-claims.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-compliance.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],
  "carrier-analytics.html": ["CARRIER_ADMIN", "DRIVER", "ADMIN", "PLATFORM_ADMIN"],

  "owner-admin-dashboard.html": ["ADMIN", "PLATFORM_ADMIN"],
  "admin.html": ["ADMIN", "PLATFORM_ADMIN"],
  "agent-applications-admin.html": ["ADMIN", "PLATFORM_ADMIN", "BROKER"]
};

const ROLE_REDIRECTS = {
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

const PUBLIC_FALLBACK = "agent-login.html";

window.JNB_AUTH = {
  firebaseUser: null,
  profile: null,
  role: null,
  ready: false
};

function getCurrentPage() {
  const path = window.location.pathname.split("/").pop();
  return path || "index.html";
}

function getAllowedRolesForPage(pageName) {
  return PAGE_ACCESS[pageName] || ["PUBLIC"];
}

function isPublicPage(pageName) {
  return getAllowedRolesForPage(pageName).includes("PUBLIC");
}

function getRedirectForRole(role) {
  return ROLE_REDIRECTS[role] || PUBLIC_FALLBACK;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value || "";
}

function showElement(id, display = "block") {
  const el = document.getElementById(id);
  if (el) el.style.display = display;
}

function hideElement(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = "none";
}

function roleLabel(role) {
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

function updateRoleVisibility(role) {
  document.querySelectorAll("[data-role-show]").forEach((el) => {
    const allowed = (el.dataset.roleShow || "").split(",").map((s) => s.trim()).filter(Boolean);
    el.style.display = allowed.includes(role) ? "" : "none";
  });

  document.querySelectorAll("[data-role-hide]").forEach((el) => {
    const hiddenRoles = (el.dataset.roleHide || "").split(",").map((s) => s.trim()).filter(Boolean);
    el.style.display = hiddenRoles.includes(role) ? "none" : "";
  });
}

function updateAuthUI(profile) {
  if (!profile) return;

  const displayName =
    profile.displayName ||
    profile.fullName ||
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    profile.email ||
    "User";

  const role = profile.role || "USER";

  setText("navUserName", displayName);
  setText("navUserEmail", profile.email || "");
  setText("navUserRole", roleLabel(role));
  setText("sidebarUserName", displayName);
  setText("sidebarUserRole", roleLabel(role));
  setText("accountUserName", displayName);
  setText("accountUserEmail", profile.email || "");

  document.querySelectorAll(".jnb-role-badge").forEach((badge) => {
    badge.textContent = roleLabel(role);
  });

  updateRoleVisibility(role);

  showElement("authReadyContent");
  hideElement("authLoadingScreen");
}

function redirectIfUnauthorized(role, pageName) {
  const allowedRoles = getAllowedRolesForPage(pageName);
  if (allowedRoles.includes("PUBLIC")) return;

  if (!role || !allowedRoles.includes(role)) {
    window.location.href = getRedirectForRole(role);
  }
}

async function loadUserProfile(uid, firebaseUser) {
  const profile = await loadResolvedUserProfile(uid, firebaseUser);

  try {
    await markUserActive(uid, {
      lastViewedModule: profile.primaryModule || "logistics",
      lastViewedPage: getCurrentPage()
    });
  } catch (error) {
    console.warn("Could not update activity timestamps:", error);
  }

  return profile;
}

function redirectToLogin() {
  const currentPage = getCurrentPage();

  if (!isPublicPage(currentPage)) {
    window.location.href = PUBLIC_FALLBACK;
  }
}

function bindLogoutButtons() {
  document.querySelectorAll("[data-logout], #logoutBtn, #signOutBtn, #signoutBtn").forEach((btn) => {
    if (btn.dataset.boundLogout === "true") return;
    btn.dataset.boundLogout = "true";

    btn.addEventListener("click", async () => {
      try {
        await signOut(auth);
        window.location.href = "agent-login.html";
      } catch (error) {
        console.error("Logout failed:", error);
        alert("Logout failed. Please try again.");
      }
    });
  });
}

onAuthStateChanged(auth, async (user) => {
  const currentPage = getCurrentPage();

  try {
    if (!user) {
      window.JNB_AUTH.firebaseUser = null;
      window.JNB_AUTH.profile = null;
      window.JNB_AUTH.role = null;
      window.JNB_AUTH.ready = true;

      redirectToLogin();

      if (isPublicPage(currentPage)) {
        hideElement("authLoadingScreen");
        showElement("publicPageContent");
      }

      return;
    }

    const profile = await loadUserProfile(user.uid, user);
    const role = profile.role || "USER";

    window.JNB_AUTH.firebaseUser = user;
    window.JNB_AUTH.profile = profile;
    window.JNB_AUTH.role = role;
    window.JNB_AUTH.ready = true;

    redirectIfUnauthorized(role, currentPage);
    updateAuthUI(profile);
    bindLogoutButtons();

    document.dispatchEvent(
      new CustomEvent("jnb-auth-ready", {
        detail: {
          firebaseUser: user,
          profile,
          role
        }
      })
    );
  } catch (error) {
    console.error("Global auth error:", error);

    if (!isPublicPage(currentPage)) {
      window.location.href = "agent-login.html";
    } else {
      hideElement("authLoadingScreen");
      showElement("publicPageContent");
    }
  }
});
