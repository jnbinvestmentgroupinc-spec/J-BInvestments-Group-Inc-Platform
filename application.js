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

const FIRESTORE_DB_ID = 'jnbinvestmentsgroupinc';

const TENANT_ID = "jnb_platform";
const PUBLIC_APPLICATIONS_PATH = `tenants/${TENANT_ID}/logistics/core/public_applications`;
const PUBLIC_REQUESTS_PATH = `tenants/${TENANT_ID}/logistics/core/public_requests`;

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);
const storage = getStorage(app);

const form = document.getElementById("applicationForm");
const applicantTypeEl = document.getElementById("applicantType");
const ownerOpPanel = document.getElementById("ownerOpPanel");
const submitBtn = document.getElementById("submitBtn");
const submitMsg = document.getElementById("submitMsg");
const outWrap = document.getElementById("appOutput");
const outText = document.getElementById("appText");
const copyBtn = document.getElementById("copyAppBtn");
const queryParams = new URLSearchParams(window.location.search);

const $ = (id) => document.getElementById(id);
const v = (id) => ($(id)?.value || "").trim();
const checked = (id) => !!$(id)?.checked;
const file1 = (id) => $(id)?.files?.[0] || null;

function safeFileName(name) {
  return String(name || "file").replace(/[^a-z0-9_.-]+/gi, "_").slice(0, 90);
}

function isOwnerOperatorType(applicantType) {
  const normalized = String(applicantType || "").trim().toLowerCase();
  return normalized === "owner-operator" || normalized === "semi truck owner-operator";
}

function toggleOwnerOp() {
  if (!ownerOpPanel) return;
  ownerOpPanel.hidden = !isOwnerOperatorType(v("applicantType"));
}

function setSelectValue(id, value) {
  const element = $(id);
  if (!element || !value) return;

  const normalized = String(value).trim().toLowerCase();
  const option = [...element.options].find((item) => item.value.trim().toLowerCase() === normalized);
  if (!option) return;

  element.value = option.value;
}

function prefillFromQuery() {
  setSelectValue("applicantType", queryParams.get("applicantType"));
  setSelectValue("appRole", queryParams.get("role"));
  setSelectValue("appType", queryParams.get("employmentType"));
  toggleOwnerOp();
}

function setMsg(message) {
  if (submitMsg) submitMsg.textContent = message || "";
}

function buildData() {
  const applicantType = v("applicantType");

  return {
    applicantType,
    role: v("appRole"),
    employmentType: v("appType"),
    age21: v("age21"),
    firstName: v("firstName"),
    lastName: v("lastName"),
    phone: v("phone"),
    email: v("email"),
    address: v("address"),
    city: v("city"),
    state: v("state"),
    zip: v("zip"),
    dob: v("dob"),
    workEligible: v("workEligible"),
    backgroundOk: v("backgroundOk"),
    hasLicense: v("hasLicense"),
    licenseState: v("licenseState"),
    licenseNumber: v("licenseNumber"),
    licenseClass: v("licenseClass"),
    licenseIssueDate: v("licenseIssueDate"),
    licenseExpDate: v("licenseExpDate"),
    endorsements: v("endorsements"),
    drivingYears: v("drivingYears"),
    towingYears: v("towingYears"),
    experience: v("experience"),
    startDate: v("startDate"),
    schedule: v("schedule"),
    restrictions: v("restrictions"),
    emergencyName: v("emergencyName"),
    emergencyPhone: v("emergencyPhone"),
    refName: v("refName"),
    refPhone: v("refPhone"),
    agreed: checked("agree"),
    ownerOp: isOwnerOperatorType(applicantType) ? {
      vehicleType: v("vehicleType"),
      liftgate: v("liftgate"),
      vehicleYear: v("vehicleYear"),
      vehicleMakeModel: v("vehicleMakeModel"),
      payload: v("payload"),
      dockHigh: v("dockHigh"),
      dotNumber: v("dotNumber"),
      mcNumber: v("mcNumber"),
      coverageArea: v("coverageArea")
    } : null
  };
}

function buildSummary(data) {
  return `
J&B Investments Group Inc - Career Application

Applicant Type: ${data.applicantType}
Role: ${data.role}
Employment Type: ${data.employmentType}
21+: ${data.age21}

Name: ${data.firstName} ${data.lastName}
Phone: ${data.phone}
Email: ${data.email}
Address: ${data.address}, ${data.city}, ${data.state} ${data.zip}

Work Eligible: ${data.workEligible}
Background Check: ${data.backgroundOk}
Has License: ${data.hasLicense}
License State: ${data.licenseState || "(n/a)"}
License Number: ${data.licenseNumber || "(n/a)"}
License Class: ${data.licenseClass || "(n/a)"}

Driving Years: ${data.drivingYears || "(n/a)"}
Towing Years: ${data.towingYears || "(n/a)"}
Start Date: ${data.startDate || "(not provided)"}
Preferred Schedule: ${data.schedule || "(not provided)"}

Experience:
${data.experience || "(not provided)"}

Owner-Operator Details:
${data.ownerOp ? JSON.stringify(data.ownerOp, null, 2) : "(not applicable)"}
`.trim();
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

async function uploadOptional(file, basePath, kind) {
  if (!file) return "";
  const storagePath = `${basePath}/${kind}_${Date.now()}_${safeFileName(file.name)}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: file.type || "application/octet-stream" });
  return getDownloadURL(storageRef);
}

function validate(data) {
  if (!data.applicantType || !data.role || !data.employmentType) return "Please complete the role section.";
  if (!data.firstName || !data.lastName || !data.phone || !data.email) return "Please complete your contact information.";
  if (!data.address || !data.city || !data.state || !data.zip) return "Please complete your address.";
  if (!data.workEligible || !data.backgroundOk) return "Please complete the eligibility section.";
  if (!data.agreed) return "You must confirm the application statement before submitting.";
  return "";
}

async function submitApplication() {
  const data = buildData();
  const validation = validate(data);
  if (validation) {
    setMsg(validation);
    return;
  }

  const summary = buildSummary(data);
  if (outText) outText.textContent = summary;
  if (outWrap) outWrap.hidden = false;

  const oldText = submitBtn?.textContent || "Submit Application";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Uploading & Submitting...";
  }

  try {
    const applicationRef = doc(collection(db, PUBLIC_APPLICATIONS_PATH));
    const applicationId = applicationRef.id;
    const storageBase = `${PUBLIC_APPLICATIONS_PATH}/${applicationId}`;

    const uploads = {
      dlFrontUrl: await uploadOptional(file1("dlFront"), storageBase, "dl_front"),
      dlBackUrl: await uploadOptional(file1("dlBack"), storageBase, "dl_back"),
      resumeUrl: await uploadOptional(file1("resumeFile"), storageBase, "resume"),
      w9Url: await uploadOptional(file1("w9File"), storageBase, "w9"),
      applicantInsuranceUrl: await uploadOptional(file1("applicantInsuranceFile"), storageBase, "applicant_insurance"),
      additionalDocUrl: await uploadOptional(file1("additionalDocFile"), storageBase, "additional_doc"),
      insuranceUrl: await uploadOptional(file1("insuranceFile"), storageBase, "ownerop_insurance"),
      registrationUrl: await uploadOptional(file1("registrationFile"), storageBase, "registration"),
      vehiclePhotoFrontUrl: await uploadOptional(file1("vehiclePhotoFront"), storageBase, "vehicle_front"),
      vehiclePhotoSideUrl: await uploadOptional(file1("vehiclePhotoSide"), storageBase, "vehicle_side"),
      cargoPhotoUrl: await uploadOptional(file1("cargoPhoto"), storageBase, "cargo"),
      trailerPhotoUrl: await uploadOptional(file1("trailerPhoto"), storageBase, "trailer")
    };

    await setDoc(applicationRef, {
      applicationId,
      type: "career_application",
      source: "website",
      page: "application.html",
      status: "NEW",
      reviewStatus: "pending",
      data,
      uploads,
      text: summary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await setDoc(doc(collection(db, PUBLIC_REQUESTS_PATH)), {
      requestType: "career_application",
      source: "website",
      page: "application.html",
      status: "NEW",
      relatedApplicationId: applicationId,
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        phone: data.phone,
        applicantType: data.applicantType,
        role: data.role,
        state: data.state
      },
      text: summary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    setMsg(`Application submitted successfully. Reference: ${applicationId}`);
    form.reset();
    toggleOwnerOp();
  } catch (error) {
    console.error(error);
    setMsg("Application save failed. Check Firebase Firestore and Storage rules.");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = oldText;
    }
  }
}

if (form) {
  applicantTypeEl?.addEventListener("change", toggleOwnerOp);
  prefillFromQuery();
  toggleOwnerOp();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    await submitApplication();
  });
}

copyBtn?.addEventListener("click", async () => {
  const ok = await copyToClipboard(outText?.textContent || "");
  copyBtn.textContent = ok ? "Copied!" : "Copy failed";
  setTimeout(() => {
    copyBtn.textContent = "Copy";
  }, 1200);
});

