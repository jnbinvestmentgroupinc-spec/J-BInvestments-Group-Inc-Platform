import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  collection,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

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
const DEFAULT_BROKER_ID = "jnb_brokerage";
const params = new URLSearchParams(window.location.search);
const BROKER_ID = params.get("brokerId") || localStorage.getItem("jnb_agent_broker_id") || DEFAULT_BROKER_ID;

localStorage.setItem("jnb_agent_broker_id", BROKER_ID);

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app, FIRESTORE_DB_ID);
const storage = getStorage(app);
const auth = getAuth(app);

const form = document.getElementById("agentApplicationForm");
const applicationIdInput = document.getElementById("applicationId");
const currentStepInput = document.getElementById("currentStep");
const statusBox = document.getElementById("statusBox");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const stepItems = [...document.querySelectorAll(".step-item")];
const pages = [...document.querySelectorAll(".step-page")];

const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const submitBtn = document.getElementById("submitBtn");

const stateSelect = document.getElementById("state");
const STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"];
STATES.forEach(s => {
  const o = document.createElement("option");
  o.value = s;
  o.textContent = s;
  stateSelect.appendChild(o);
});

function showStatus(message, type = "info") {
  statusBox.className = `status ${type}`;
  statusBox.textContent = message;
}
function clearStatus() {
  statusBox.className = "status";
  statusBox.textContent = "";
}
function v(id) {
  return document.getElementById(id)?.value?.trim() || "";
}
function c(id) {
  return !!document.getElementById(id)?.checked;
}
function n(id, fallback = 0) {
  const val = Number(v(id));
  return Number.isFinite(val) ? val : fallback;
}
function slugify(name) {
  return name.replace(/[^\w.\-]/g, "_");
}
function fullName() {
  return `${v("firstName")} ${v("lastName")}`.trim();
}
function setStep(step) {
  currentStepInput.value = String(step);
  pages.forEach(p => p.classList.toggle("active", Number(p.dataset.step) === step));
  stepItems.forEach(i => i.classList.toggle("active", Number(i.dataset.step) === step));
  const pct = Math.round(((step - 1) / 5) * 100);
  progressFill.style.width = `${pct}%`;
  progressText.textContent = `Step ${step} of 6 • ${pct}% complete`;
  prevBtn.style.display = step === 1 ? "none" : "inline-block";
  nextBtn.style.display = step === 6 ? "none" : "inline-block";
  submitBtn.style.display = step === 6 ? "inline-block" : "none";
  if (step === 6) renderReview();
}
function getCurrentStep() {
  return Number(currentStepInput.value || 1);
}
function getStoredApplicationId() {
  return localStorage.getItem("jnb_agent_application_id") || "";
}
function setStoredApplicationId(id) {
  localStorage.setItem("jnb_agent_application_id", id);
}
function appDocRef(applicationId) {
  return doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", BROKER_ID, "agent_applications", applicationId);
}
function uploadPath(applicationId, kind, file) {
  return `tenants/${TENANT_ID}/logistics/core/brokers/${BROKER_ID}/agent_applications/${applicationId}/documents/${kind}_${Date.now()}_${slugify(file.name)}`;
}

async function ensureApplication() {
  let applicationId = applicationIdInput.value || getStoredApplicationId();
  if (applicationId) {
    applicationIdInput.value = applicationId;
    return applicationId;
  }

  const newRef = doc(collection(db, "tenants", TENANT_ID, "logistics", "core", "brokers", BROKER_ID, "agent_applications"));
  applicationId = newRef.id;
  applicationIdInput.value = applicationId;
  setStoredApplicationId(applicationId);

  const initialPayload = {
    applicationId,
    brokerId: BROKER_ID,
    applicationNumber: `JNB-AGT-${Date.now()}`,
    status: "draft",
    reviewStatus: "pending",
    approvalStatus: "pending",
    currentStep: 1,
    completionPercent: 0,
    submitted: false,
    submittedAt: null,
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    reviewedAt: null,
    reviewedBy: "",
    approvedAt: null,
    approvedBy: "",
    rejectedAt: null,
    rejectedBy: "",
    source: params.get("source") || "agent_portal",
    sourceDetails: params.get("sourceDetails") || "",
    positionTitle: "Freight Agent",
    roleTarget: "FREIGHT_AGENT",
    department: "sales",
    workerType: "1099",
    priority: "normal",
    createdBy: "public_portal",
    updatedBy: "public_portal",
    brandingSnapshot: {
      companyName: "J&B Investments Group Inc",
      division: "Logistics",
      portalType: "Freight Agent Application",
      version: "v1"
    },
    personalInfo: {},
    addressInfo: {},
    professionalInfo: {},
    platformExperience: {},
    complianceInfo: {},
    paymentInfo: {},
    documentsInfo: {
      hasGovernmentId: false,
      hasW9: false,
      hasResume: false,
      hasSignedAgreement: false,
      hasReferencesFile: false,
      documentCount: 0
    },
    referencesInfo: {},
    finalReviewInfo: {},
    reviewFlags: {
      needsManualReview: true,
      missingRequiredDocuments: false,
      duplicateCandidateCheckComplete: false,
      complianceReviewComplete: false,
      interviewRequired: false,
      priorityReview: false
    },
    decision: {
      decisionNotes: "",
      rejectionReason: "",
      approvedRole: "FREIGHT_AGENT",
      approvedDepartment: "sales",
      approvedCommissionRate: 10,
      approvedCommissionType: "gross_margin_percent",
      approvedDefaultQueue: "agent_submissions"
    },
    convertedRecords: {
      authUid: auth.currentUser?.uid || "",
      teamUserId: "",
      usersDocCreated: false,
      teamDocCreated: false,
      convertedAt: null,
      convertedBy: ""
    },
    metrics: {
      timeSpentMinutes: 0,
      saveCount: 0,
      lastSavedStep: 1
    }
  };

  await setDoc(newRef, initialPayload);
  return applicationId;
}

function buildPayload(step, submitted = false) {
  const completionPercent = submitted ? 100 : Math.round((step / 6) * 100);
  return {
    status: submitted ? "submitted" : (step <= 1 ? "draft" : "in_progress"),
    reviewStatus: submitted ? "pending" : "pending",
    approvalStatus: "pending",
    currentStep: step,
    completionPercent,
    submitted,
    submittedAt: submitted ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
    source: v("source"),
    sourceDetails: v("sourceDetails"),
    positionTitle: v("positionTitle"),
    roleTarget: v("roleTarget"),
    department: "sales",
    workerType: v("workerType"),
    personalInfo: {
      firstName: v("firstName"),
      lastName: v("lastName"),
      fullName: fullName(),
      displayName: v("displayName"),
      email: v("email"),
      phone: v("phone"),
      secondaryPhone: v("secondaryPhone"),
      dob: v("dob"),
      ssnLast4: v("ssnLast4"),
      photoURL: ""
    },
    addressInfo: {
      address1: v("address1"),
      address2: v("address2"),
      city: v("city"),
      state: v("state"),
      zip: v("zip"),
      country: "USA"
    },
    professionalInfo: {
      yearsExperience: n("yearsExperience"),
      experienceLevel: v("experienceLevel"),
      territory: v("territory"),
      currentOccupation: v("currentOccupation"),
      currentlyInLogistics: c("hasBrokerExperience") || c("hasDispatchExperience") || c("usedShiply") || c("usedDAT") || c("usedTruckstop"),
      hasBrokerExperience: c("hasBrokerExperience"),
      hasDispatchExperience: c("hasDispatchExperience"),
      hasSalesExperience: c("hasSalesExperience"),
      hasCustomerServiceExperience: c("hasCustomerServiceExperience"),
      summary: v("experienceSummary"),
      whyJoinJNB: v("whyJoinJNB"),
      goals90Days: v("goals90Days")
    },
    platformExperience: {
      usedShiply: c("usedShiply"),
      usedDAT: c("usedDAT"),
      usedTruckstop: c("usedTruckstop"),
      usedSylectus: false,
      usedLoadlink: false,
      usedTMS: c("usedTMS"),
      otherPlatforms: [],
      equipmentKnowledge: v("equipmentKnowledge") ? v("equipmentKnowledge").split(",").map(s => s.trim()).filter(Boolean) : [],
      laneKnowledge: v("laneKnowledge") ? v("laneKnowledge").split(",").map(s => s.trim()).filter(Boolean) : [],
      commodityKnowledge: [],
      customerAcquisitionMethods: v("customerAcquisitionMethods") ? [v("customerAcquisitionMethods")] : []
    },
    complianceInfo: {
      workerType: v("workerType"),
      taxFormType: "W9",
      taxFormSubmitted: c("taxFormSubmitted"),
      canLegallyWork: c("canLegallyWork"),
      hasReliablePhone: c("hasReliablePhone"),
      hasReliableInternet: c("hasReliableInternet"),
      availableHours: v("availableHours"),
      preferredSchedule: v("preferredSchedule"),
      agreeIndependentContractor: c("agreeIndependentContractor"),
      agreeCommissionPolicy: c("agreeCommissionPolicy"),
      agreeBrokerControl: c("agreeBrokerControl"),
      agreeTruthfulInfo: c("agreeTruthfulInfo"),
      agreeCommunications: c("agreeCommunications"),
      agreeConfidentiality: c("agreeConfidentiality"),
      agreeNonSolicit: c("agreeNonSolicit")
    },
    paymentInfo: {
      preferredPaymentMethod: v("preferredPaymentMethod"),
      paymentEmail: v("paymentEmail"),
      paymentPhone: v("paymentPhone"),
      cashAppTag: "",
      paypalEmail: "",
      zelleEmail: "",
      zellePhone: ""
    },
    referencesInfo: {
      reference1Name: v("reference1Name"),
      reference1Relationship: v("reference1Relationship"),
      reference1Phone: v("reference1Phone"),
      reference1Email: v("reference1Email"),
      reference2Name: v("reference2Name"),
      reference2Relationship: v("reference2Relationship"),
      reference2Phone: v("reference2Phone"),
      reference2Email: v("reference2Email")
    },
    finalReviewInfo: {
      signatureName: v("signatureName"),
      signatureDate: new Date().toISOString().slice(0, 10),
      confirmationChecked: c("confirmationChecked"),
      finalStatement: v("finalStatement")
    },
    linkedRecords: {
      authUid: auth.currentUser?.uid || "",
      brokerId: BROKER_ID,
      businessId: BROKER_ID
    },
    metrics: {
      timeSpentMinutes: 0,
      saveCount: 0,
      lastSavedStep: step
    }
  };
}

async function writeActivity(applicationId, type, message, step) {
  const id = `activity_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  await setDoc(
    doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", BROKER_ID, "agent_applications", applicationId, "activity", id),
    {
      activityId: id,
      type,
      message,
      actorId: auth.currentUser?.uid || "public_applicant",
      actorName: fullName() || "Applicant",
      actorRole: "APPLICANT",
      step,
      createdAt: serverTimestamp()
    }
  );
}

async function writeStatusHistory(applicationId, fromStatus, toStatus, notes = "") {
  const historyId = `history_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  await setDoc(
    doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", BROKER_ID, "agent_applications", applicationId, "status_history", historyId),
    {
      historyId,
      fromStatus,
      toStatus,
      changedBy: v("email") || auth.currentUser?.email || "public_applicant",
      changedByRole: "APPLICANT",
      notes,
      createdAt: serverTimestamp()
    }
  );
}

async function uploadOptionalFile(applicationId, file, kind, label) {
  if (!file) return null;
  const storagePath = uploadPath(applicationId, kind, file);
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file);
  const downloadURL = await getDownloadURL(storageRef);

  const docId = `${kind}_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  await setDoc(
    doc(db, "tenants", TENANT_ID, "logistics", "core", "brokers", BROKER_ID, "agent_applications", applicationId, "documents", docId),
    {
      documentId: docId,
      documentType: kind,
      category: "application",
      fileName: file.name,
      storagePath,
      mimeType: file.type || "",
      downloadURL,
      uploadedAt: serverTimestamp(),
      uploadedBy: v("email") || "public_applicant",
      verified: false,
      verifiedBy: "",
      verifiedAt: null
    }
  );

  return { kind, label };
}

async function saveDraft(step = getCurrentStep()) {
  clearStatus();
  const applicationId = await ensureApplication();
  const existingSnap = await getDoc(appDocRef(applicationId));
  const previousStatus = existingSnap.exists() ? String(existingSnap.data().status || "draft") : "draft";
  const payload = buildPayload(step, false);

  await updateDoc(appDocRef(applicationId), payload);
  if (payload.status !== previousStatus) {
    await writeStatusHistory(applicationId, previousStatus, payload.status, `Step ${step} saved`);
  }
  await writeActivity(applicationId, "step_saved", `Step ${step} saved`, step);

  showStatus("Draft saved successfully.", "success");
  return applicationId;
}

function renderReview() {
  document.getElementById("reviewPersonal").textContent =
`Name: ${fullName() || "—"}
Email: ${v("email") || "—"}
Phone: ${v("phone") || "—"}
Address: ${[v("address1"), v("city"), v("state"), v("zip")].filter(Boolean).join(", ") || "—"}`;

  document.getElementById("reviewProfessional").textContent =
`Experience Level: ${v("experienceLevel") || "—"}
Years Experience: ${v("yearsExperience") || "—"}
Territory: ${v("territory") || "—"}
Current Occupation: ${v("currentOccupation") || "—"}
Summary: ${v("experienceSummary") || "—"}`;

  document.getElementById("reviewCompliance").textContent =
`Worker Type: ${v("workerType") || "—"}
Availability: ${v("availableHours") || "—"}
Preferred Schedule: ${v("preferredSchedule") || "—"}
Independent Contractor: ${c("agreeIndependentContractor") ? "Yes" : "No"}
Commission Policy: ${c("agreeCommissionPolicy") ? "Yes" : "No"}
Broker Control: ${c("agreeBrokerControl") ? "Yes" : "No"}`;

  const fileInputs = [
    document.getElementById("idUpload").files[0] ? "Government ID" : "",
    document.getElementById("w9Upload").files[0] ? "W-9" : "",
    document.getElementById("resumeUpload").files[0] ? "Resume" : "",
    document.getElementById("agreementUpload").files[0] ? "Signed Agreement" : ""
  ].filter(Boolean);

  document.getElementById("reviewDocuments").textContent =
`Files Ready: ${fileInputs.length ? fileInputs.join(", ") : "None uploaded yet"}
Reference 1: ${v("reference1Name") || "—"}
Reference 2: ${v("reference2Name") || "—"}
Final Statement: ${v("finalStatement") || "—"}`;
}

function validateStep(step) {
  if (step === 1) {
    if (!v("interestLevel") || !v("source") || !v("whyJoinJNB")) {
      showStatus("Please complete the overview section before moving forward.", "error");
      return false;
    }
  }
  if (step === 2) {
    if (!v("firstName") || !v("lastName") || !v("email") || !v("phone") || !v("address1") || !v("city") || !v("state") || !v("zip")) {
      showStatus("Please complete all required personal and address fields.", "error");
      return false;
    }
  }
  if (step === 3) {
    if (!v("experienceLevel") || !v("experienceSummary") || !v("customerAcquisitionMethods")) {
      showStatus("Please complete the core professional background fields.", "error");
      return false;
    }
  }
  if (step === 4) {
    const checks = ["agreeIndependentContractor","agreeCommissionPolicy","agreeBrokerControl","agreeTruthfulInfo","agreeCommunications","agreeConfidentiality","agreeNonSolicit"];
    if (!checks.every(id => c(id))) {
      showStatus("All compliance acknowledgments must be accepted before continuing.", "error");
      return false;
    }
  }
  if (step === 6) {
    if (!v("signatureName") || !c("confirmationChecked")) {
      showStatus("Please complete your digital signature and final confirmation.", "error");
      return false;
    }
  }
  clearStatus();
  return true;
}

prevBtn.addEventListener("click", () => {
  const step = getCurrentStep();
  if (step > 1) setStep(step - 1);
});

nextBtn.addEventListener("click", async () => {
  const step = getCurrentStep();
  if (!validateStep(step)) return;
  await saveDraft(step);
  if (step < 6) setStep(step + 1);
});

saveDraftBtn.addEventListener("click", async () => {
  await saveDraft(getCurrentStep());
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validateStep(6)) return;

  try {
    showStatus("Submitting application and uploading files...", "info");
    submitBtn.disabled = true;

    const applicationId = await ensureApplication();

    const uploads = [
      { file: document.getElementById("idUpload").files[0], kind: "government_id", label: "Government ID" },
      { file: document.getElementById("w9Upload").files[0], kind: "w9", label: "W-9" },
      { file: document.getElementById("resumeUpload").files[0], kind: "resume", label: "Resume" },
      { file: document.getElementById("agreementUpload").files[0], kind: "signed_agreement", label: "Signed Agreement" }
    ];

    const uploaded = [];
    for (const item of uploads) {
      const result = await uploadOptionalFile(applicationId, item.file, item.kind, item.label);
      if (result) uploaded.push(result);
    }

    const existingSnap = await getDoc(appDocRef(applicationId));
    const previousStatus = existingSnap.exists() ? String(existingSnap.data().status || "in_progress") : "in_progress";
    const payload = buildPayload(6, true);
    payload.documentsInfo = {
      hasGovernmentId: uploaded.some(x => x.kind === "government_id"),
      hasW9: uploaded.some(x => x.kind === "w9"),
      hasResume: uploaded.some(x => x.kind === "resume"),
      hasSignedAgreement: uploaded.some(x => x.kind === "signed_agreement"),
      hasReferencesFile: false,
      documentCount: uploaded.length
    };
    payload.reviewFlags = {
      needsManualReview: true,
      missingRequiredDocuments: uploaded.length === 0,
      duplicateCandidateCheckComplete: false,
      complianceReviewComplete: false,
      interviewRequired: false,
      priorityReview: v("interestLevel") === "ready_now"
    };

    await updateDoc(appDocRef(applicationId), payload);
    await writeStatusHistory(applicationId, previousStatus, "submitted", "Application submitted for review");

    await writeActivity(applicationId, "application_submitted", "Application submitted for review", 6);

    showStatus("Application submitted successfully. Your information has been sent to the J&B review team.", "success");
    localStorage.removeItem("jnb_agent_application_id");
    applicationIdInput.value = "";
  } catch (err) {
    console.error(err);
    showStatus(err.message || "Something went wrong while submitting the application.", "error");
  } finally {
    submitBtn.disabled = false;
  }
});

(async function init() {
  setStep(1);

  const existingId = getStoredApplicationId();
  if (!existingId) return;

  try {
    const snap = await getDoc(appDocRef(existingId));
    if (!snap.exists()) return;
    const data = snap.data();
    applicationIdInput.value = existingId;

    document.getElementById("positionTitle").value = data.positionTitle || "Freight Agent";
    document.getElementById("roleTarget").value = data.roleTarget || "FREIGHT_AGENT";
    document.getElementById("workerType").value = data.workerType || "1099";
    document.getElementById("source").value = data.source || "";
    document.getElementById("sourceDetails").value = data.sourceDetails || "";

    const p = data.personalInfo || {};
    const a = data.addressInfo || {};
    const prof = data.professionalInfo || {};
    const pe = data.platformExperience || {};
    const comp = data.complianceInfo || {};
    const pay = data.paymentInfo || {};
    const refs = data.referencesInfo || {};
    const fin = data.finalReviewInfo || {};

    const map = {
      firstName: p.firstName,
      lastName: p.lastName,
      displayName: p.displayName,
      email: p.email,
      phone: p.phone,
      secondaryPhone: p.secondaryPhone,
      dob: p.dob,
      ssnLast4: p.ssnLast4,
      address1: a.address1,
      address2: a.address2,
      city: a.city,
      state: a.state,
      zip: a.zip,
      experienceLevel: prof.experienceLevel,
      yearsExperience: prof.yearsExperience,
      territory: prof.territory,
      currentOccupation: prof.currentOccupation,
      experienceSummary: prof.summary,
      whyJoinJNB: prof.whyJoinJNB,
      goals90Days: prof.goals90Days,
      laneKnowledge: (pe.laneKnowledge || []).join(", "),
      equipmentKnowledge: (pe.equipmentKnowledge || []).join(", "),
      customerAcquisitionMethods: (pe.customerAcquisitionMethods || []).join(", "),
      availableHours: comp.availableHours,
      preferredSchedule: comp.preferredSchedule,
      preferredPaymentMethod: pay.preferredPaymentMethod,
      paymentEmail: pay.paymentEmail,
      paymentPhone: pay.paymentPhone,
      reference1Name: refs.reference1Name,
      reference1Relationship: refs.reference1Relationship,
      reference1Phone: refs.reference1Phone,
      reference1Email: refs.reference1Email,
      reference2Name: refs.reference2Name,
      reference2Relationship: refs.reference2Relationship,
      reference2Phone: refs.reference2Phone,
      reference2Email: refs.reference2Email,
      signatureName: fin.signatureName,
      finalStatement: fin.finalStatement
    };

    Object.entries(map).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el && value !== undefined && value !== null) el.value = value;
    });

    const checks = {
      hasBrokerExperience: prof.hasBrokerExperience,
      hasDispatchExperience: prof.hasDispatchExperience,
      hasSalesExperience: prof.hasSalesExperience,
      hasCustomerServiceExperience: prof.hasCustomerServiceExperience,
      usedShiply: pe.usedShiply,
      usedDAT: pe.usedDAT,
      usedTruckstop: pe.usedTruckstop,
      usedTMS: pe.usedTMS,
      canLegallyWork: comp.canLegallyWork,
      hasReliablePhone: comp.hasReliablePhone,
      hasReliableInternet: comp.hasReliableInternet,
      taxFormSubmitted: comp.taxFormSubmitted,
      agreeIndependentContractor: comp.agreeIndependentContractor,
      agreeCommissionPolicy: comp.agreeCommissionPolicy,
      agreeBrokerControl: comp.agreeBrokerControl,
      agreeTruthfulInfo: comp.agreeTruthfulInfo,
      agreeCommunications: comp.agreeCommunications,
      agreeConfidentiality: comp.agreeConfidentiality,
      agreeNonSolicit: comp.agreeNonSolicit,
      confirmationChecked: fin.confirmationChecked
    };

    Object.entries(checks).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!value;
    });

    document.getElementById("interestLevel").value = data.interestLevel || "";
    setStep(data.currentStep || 1);
    showStatus("Draft application loaded.", "info");
  } catch (err) {
    console.error(err);
  }
})();


