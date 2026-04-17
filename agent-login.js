import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth, loadResolvedUserProfile, markUserLogin } from "./auth-session.js";

const form = document.getElementById("agentLoginForm");
const btn = document.getElementById("agentLoginBtn");
const statusBox = document.getElementById("agentLoginStatus");
const signupBtn = document.getElementById("agentSignupBtn");

let loginInProgress = false;

function showStatus(message, type = "error") {
  if (!statusBox) return;
  statusBox.className = `status show ${type}`;
  statusBox.textContent = message;
}

function getRedirectForRole(role) {
  switch (role) {
    case "APPLICANT": return "agent-application.html";
    case "FREIGHT_AGENT": return "agent-dashboard.html";
    case "BROKER": return "broker-dashboard.html";
    case "DISPATCHER": return "dispatcher-dashboard.html";
    case "CARRIER_ADMIN":
    case "DRIVER": return "carrier-dashboard.html";
    case "SHIPPER": return "shipper-dashboard.html";
    case "ADMIN":
    case "PLATFORM_ADMIN": return "owner-admin-dashboard.html";
    default: return "agent-login.html";
  }
}

function roleAllowed(role) {
  return ["APPLICANT", "FREIGHT_AGENT", "BROKER", "DISPATCHER", "SHIPPER", "ADMIN", "PLATFORM_ADMIN"].includes(String(role || "").toUpperCase());
}

function statusAllowed(profile) {
  const role = String(profile?.role || "").toUpperCase();
  const status = String(profile?.status || "").toUpperCase();
  if (role === "APPLICANT") {
    return ["ACTIVE", "PENDING_REVIEW", "PENDING", "SUBMITTED"].includes(status);
  }
  return status === "ACTIVE";
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email")?.value.trim() || "";
  const password = document.getElementById("password")?.value || "";

  if (!email || !password) {
    showStatus("Please enter your email and password.");
    return;
  }

  try {
    loginInProgress = true;
    btn.disabled = true;
    btn.textContent = "Signing In...";
    await setPersistence(auth, browserLocalPersistence);

    const cred = await signInWithEmailAndPassword(auth, email, password);
    const uid = cred.user.uid;
    const profile = await loadResolvedUserProfile(uid, cred.user);

    if (!statusAllowed(profile)) {
      throw new Error("Your account is not active yet.");
    }

    if (!roleAllowed(profile.role)) {
      throw new Error("This account does not have access to the agent portal.");
    }

    await markUserLogin(uid, {
      lastViewedModule: "logistics",
      lastViewedPage: "agent-login"
    });

    showStatus("Login successful. Redirecting...", "success");

    setTimeout(() => {
      window.location.href = getRedirectForRole(profile.role);
    }, 900);
  } catch (err) {
    console.error(err);
    showStatus(err.message || "Unable to sign in.");
  } finally {
    loginInProgress = false;
    btn.disabled = false;
    btn.textContent = "Agent Login";
  }
});

signupBtn?.addEventListener("click", () => {
  window.location.href = "signup.html?role=FREIGHT_AGENT&source=agent_portal";
});

onAuthStateChanged(auth, async (user) => {
  if (!user || loginInProgress) return;
  try {
    const profile = await loadResolvedUserProfile(user.uid, user);
    if (!roleAllowed(profile.role)) return;
    window.location.href = getRedirectForRole(profile.role);
  } catch (error) {
    console.error("Agent auth redirect error:", error);
  }
});
