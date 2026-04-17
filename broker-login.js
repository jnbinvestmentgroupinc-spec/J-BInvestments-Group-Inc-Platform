import {
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  auth,
  loadResolvedUserProfile,
  markUserLogin,
  isOfflineFirestoreError,
  normalizeDashboardPath
} from "./auth-session.js";
import { canAccessPage } from "./permissions.js";

const form = document.getElementById("brokerLoginForm");
const emailInput = document.getElementById("brokerEmail");
const passwordInput = document.getElementById("brokerPassword");
const loginBtn = document.getElementById("brokerLoginBtn");
const messageBox = document.getElementById("brokerLoginMessage");
const forgotPasswordLink = document.getElementById("forgotPasswordLink");
const createBrokerAccountBtn = document.getElementById("createBrokerAccountBtn");
const FIRESTORE_OFFLINE_HINT = "Firestore could not be reached. Try reloading, using http://localhost:5500 instead of 127.0.0.1, and disabling privacy/ad-blocking extensions for this site.";

let loginInProgress = false;

function showMessage(message, isError = true) {
  if (!messageBox) return;
  messageBox.textContent = message;
  messageBox.style.color = isError ? "#ff9ea8" : "#8ff0b8";
}

function clearMessage() {
  if (!messageBox) return;
  messageBox.textContent = "";
}

function setLoadingState(isLoading) {
  if (!loginBtn) return;
  loginBtn.disabled = isLoading;
  loginBtn.textContent = isLoading ? "Logging in..." : "Login";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getFriendlyLoginError(error) {
  const errorMap = {
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-not-found": "No account was found with that email.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-credential": "Invalid email or password.",
    "auth/too-many-requests": "Too many attempts. Please try again later.",
    "auth/network-request-failed": "Network error. Check your connection and reload the page."
  };

  if (isOfflineFirestoreError(error)) return FIRESTORE_OFFLINE_HINT;
  return errorMap[error?.code] || error?.message || "Something went wrong while logging in.";
}

function roleAllowedForBrokerPortal(userData) {
  const allowedRoles = ["BROKER", "DISPATCHER", "ADMIN", "PLATFORM_ADMIN"];
  return allowedRoles.includes(String(userData.role || "").toUpperCase());
}

function getFmcsVerificationStatus(userData) {
  return String(
    userData?.fmcsaVerificationStatus
    || userData?.fmcsaVerification?.status
    || ""
  ).toUpperCase();
}

async function loadUserProfile(uid, firebaseUser = auth.currentUser) {
  try {
    return await loadResolvedUserProfile(uid, firebaseUser);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      throw new Error(FIRESTORE_OFFLINE_HINT);
    }
    throw error;
  }
}

async function handleBrokerLogin(email, password) {
  clearMessage();

  if (!email || !password) {
    showMessage("Please enter your email and password.");
    return;
  }

  if (!isValidEmail(email)) {
    showMessage("Please enter a valid email address.");
    return;
  }

  setLoadingState(true);
  loginInProgress = true;

  try {
    await setPersistence(auth, browserLocalPersistence);

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    const userData = await loadUserProfile(user.uid, user);

    if (String(userData.status || "").toUpperCase() !== "ACTIVE") {
      showMessage("Your account is not active. Please contact support.");
      setLoadingState(false);
      return;
    }

    if (!roleAllowedForBrokerPortal(userData)) {
      showMessage("This account does not have access to the Broker Portal.");
      setLoadingState(false);
      return;
    }

    if (!canAccessPage(userData, "broker-dashboard.html")) {
      showMessage("Your subscription tier does not include broker dashboard access.");
      setLoadingState(false);
      return;
    }

    if (!userData.brokerId && ["BROKER", "DISPATCHER"].includes(String(userData.role || "").toUpperCase())) {
      showMessage("No broker record is linked to this account yet.");
      setLoadingState(false);
      return;
    }

    const fmcsaStatus = getFmcsVerificationStatus(userData);
    if (["BROKER", "DISPATCHER"].includes(String(userData.role || "").toUpperCase()) && ["PENDING", "FAILED", "MANUAL_REVIEW"].includes(fmcsaStatus)) {
      showMessage("Your FMCSA verification is still pending owner review. Platform access will open after verification is approved.");
      setLoadingState(false);
      return;
    }

    await markUserLogin(user.uid, {
      lastViewedModule: "logistics",
      lastViewedPage: "broker-login"
    });

    showMessage("Login successful. Redirecting...", false);

    const destination = normalizeDashboardPath(userData.defaultDashboard, userData.role);

    setTimeout(() => {
      window.location.href = destination;
    }, 800);
  } catch (error) {
    console.error("Broker login error:", error);
    showMessage(getFriendlyLoginError(error));
    setLoadingState(false);
  } finally {
    loginInProgress = false;
  }
}

form?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = emailInput?.value.trim().toLowerCase() || "";
  const password = passwordInput?.value || "";

  await handleBrokerLogin(email, password);
});

forgotPasswordLink?.addEventListener("click", (e) => {
  e.preventDefault();
  const email = emailInput?.value.trim().toLowerCase() || "";
  const target = email
    ? `forgot-password.html?type=broker&email=${encodeURIComponent(email)}`
    : "forgot-password.html?type=broker";
  window.location.href = target;
});

createBrokerAccountBtn?.addEventListener("click", () => {
  window.location.href = "signup.html?role=BROKER";
});

onAuthStateChanged(auth, async (user) => {
  const currentPath = window.location.pathname.toLowerCase();

  if (!user || !currentPath.includes("broker") || loginInProgress) return;

  try {
    const userData = await loadUserProfile(user.uid, user);
    if (!roleAllowedForBrokerPortal(userData)) return;
    if (["BROKER", "DISPATCHER"].includes(String(userData.role || "").toUpperCase()) && ["PENDING", "FAILED", "MANUAL_REVIEW"].includes(getFmcsVerificationStatus(userData))) return;
    if (!canAccessPage(userData, "broker-dashboard.html")) return;

    const destination = normalizeDashboardPath(userData.defaultDashboard, userData.role);
    window.location.href = destination;
  } catch (error) {
    console.error("Broker auth redirect error:", error);
    showMessage(getFriendlyLoginError(error));
    setLoadingState(false);
  }
});
