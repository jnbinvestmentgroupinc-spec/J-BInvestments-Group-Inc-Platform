import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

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
const ACCOUNT_APPLICATIONS_PATH = `${CORE_ROOT}/account_applications`;
const PUBLIC_REQUESTS_PATH = `${CORE_ROOT}/public_requests`;

const OFFER_COPY = {
  CARRIER_STARTUP_SETUP: {
    title: "Carrier Company Startup Setup",
    description: "Apply for our carrier startup package and we will scope your authority, compliance, and operations setup path.",
    checklist: [
      "Carrier launch roadmap",
      "Authority and setup guidance",
      "Compliance checklist and document prep",
      "Portal onboarding and operations workflow"
    ]
  },
  BROKER_STARTUP_SETUP: {
    title: "Broker Company Startup Setup",
    description: "Apply for our broker startup package and we will scope your brokerage launch, process stack, and operations setup.",
    checklist: [
      "Broker launch blueprint and startup sequencing",
      "Operations and dispatch process setup",
      "Sales and document workflow structure",
      "Owner/admin onboarding into Brokerage OS"
    ]
  }
};

const STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"
];

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);
const storage = getStorage(app);

const queryParams = new URLSearchParams(window.location.search);
const form = document.getElementById("startupSetupForm");
const packageTypeSelect = document.getElementById("packageType");
const offerTitle = document.getElementById("offerTitle");
const offerDescription = document.getElementById("offerDescription");
const offerChecklist = document.getElementById("offerChecklist");
const stateSelect = document.getElementById("state");
const submitBtn = document.getElementById("submitBtn");
const formStatus = document.getElementById("formStatus");

const getValue = (id) => (document.getElementById(id)?.value || "").trim();
const getChecked = (id) => !!document.getElementById(id)?.checked;
const getFile = (id) => document.getElementById(id)?.files?.[0] || null;

function setStatus(message, type = "") {
  if (!formStatus) return;
  formStatus.className = `startup-status${type ? ` ${type}` : ""}`;
  formStatus.textContent = message;
}

function safeFileName(name) {
  return String(name || "file").replace(/[^a-z0-9_.-]+/gi, "_").slice(0, 90);
}

function fillStates() {
  if (!stateSelect) return;
  STATES.forEach((state) => {
    const option = document.createElement("option");
    option.value = state;
    option.textContent = state;
    stateSelect.appendChild(option);
  });
}

function applyOfferFromQuery() {
  const requestedOffer = (queryParams.get("offer") || "").toUpperCase();
  const offerType = OFFER_COPY[requestedOffer] ? requestedOffer : "CARRIER_STARTUP_SETUP";
  packageTypeSelect.value = offerType;
  renderOfferCopy(offerType);
}

function renderOfferCopy(offerType) {
  const copy = OFFER_COPY[offerType] || OFFER_COPY.CARRIER_STARTUP_SETUP;
  if (offerTitle) offerTitle.textContent = copy.title;
  if (offerDescription) offerDescription.textContent = copy.description;
  if (offerChecklist) {
    offerChecklist.innerHTML = copy.checklist.map((item) => `<li>${item}</li>`).join("");
  }
}

function validateData(data) {
  if (!data.packageType) return "Please select a package type.";
  if (!data.companyName || !data.contactName || !data.email || !data.phone) {
    return "Please complete company and contact details.";
  }
  if (!data.preferredStartDate || !data.city || !data.state || !data.zip) {
    return "Please complete preferred start date and business location.";
  }
  if (!data.businessStage) return "Please select your current business stage.";
  if (!data.agreeConsent) return "Please confirm consent before submitting.";
  return "";
}

async function uploadOptional(file, basePath, key) {
  if (!file) return "";
  const path = `${basePath}/${key}_${Date.now()}_${safeFileName(file.name)}`;
  const fileRef = ref(storage, path);
  await uploadBytes(fileRef, file, { contentType: file.type || "application/octet-stream" });
  return getDownloadURL(fileRef);
}

function buildData() {
  return {
    packageType: getValue("packageType"),
    preferredStartDate: getValue("preferredStartDate"),
    companyName: getValue("companyName"),
    dbaName: getValue("dbaName"),
    contactName: getValue("contactName"),
    contactTitle: getValue("contactTitle"),
    email: getValue("email"),
    phone: getValue("phone"),
    city: getValue("city"),
    state: getValue("state"),
    zip: getValue("zip"),
    website: getValue("website"),
    businessStage: getValue("businessStage"),
    usdotNumber: getValue("usdotNumber"),
    mcNumber: getValue("mcNumber"),
    servicesNeeded: {
      authoritySetup: getChecked("needAuthoritySetup"),
      complianceDocs: getChecked("needComplianceDocs"),
      insuranceGuidance: getChecked("needInsuranceGuidance"),
      portalSetup: getChecked("needPortalSetup"),
      dispatchWorkflow: getChecked("needDispatchWorkflow"),
      salesProcess: getChecked("needSalesProcess")
    },
    notes: getValue("notes"),
    agreeConsent: getChecked("agreeConsent")
  };
}

async function submitApplication() {
  const data = buildData();
  const validationError = validateData(data);
  if (validationError) {
    setStatus(validationError, "error");
    return;
  }

  const defaultText = submitBtn?.textContent || "Submit Application";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";
  }
  setStatus("Uploading and saving application...");

  try {
    const applicationRef = doc(collection(db, ACCOUNT_APPLICATIONS_PATH));
    const applicationId = applicationRef.id;
    const storageBase = `${ACCOUNT_APPLICATIONS_PATH}/${applicationId}`;

    const uploads = {
      businessDocUrl: await uploadOptional(getFile("businessDoc"), storageBase, "business_doc"),
      authorityDocUrl: await uploadOptional(getFile("authorityDoc"), storageBase, "authority_doc")
    };

    await setDoc(applicationRef, {
      applicationId,
      applicationType: "startup_setup_package",
      packageType: data.packageType,
      status: "SUBMITTED",
      reviewStatus: "PENDING_REVIEW",
      source: "website",
      page: "startup-setup-application.html",
      companyName: data.companyName,
      contactName: data.contactName,
      email: data.email,
      phone: data.phone,
      data,
      uploads,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await setDoc(doc(collection(db, `${ACCOUNT_APPLICATIONS_PATH}/${applicationId}/activity`)), {
      type: "SUBMITTED",
      message: "Startup setup package application submitted.",
      actor: data.contactName || data.email,
      createdAt: serverTimestamp()
    });

    await setDoc(doc(collection(db, PUBLIC_REQUESTS_PATH)), {
      requestType: "startup_setup_package",
      packageType: data.packageType,
      source: "website",
      page: "startup-setup-application.html",
      status: "NEW",
      relatedApplicationId: applicationId,
      companyName: data.companyName,
      contactName: data.contactName,
      email: data.email,
      phone: data.phone,
      city: data.city,
      state: data.state,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    setStatus(`Application submitted successfully. Reference: ${applicationId}`, "success");
    form.reset();
    applyOfferFromQuery();
  } catch (error) {
    console.error("Startup setup application submit error:", error);
    setStatus("Application save failed. Check Firestore and Storage rules.", "error");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = defaultText;
    }
  }
}

fillStates();
applyOfferFromQuery();
packageTypeSelect?.addEventListener("change", (event) => {
  renderOfferCopy(String(event.target.value || "").toUpperCase());
});

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitApplication();
});
