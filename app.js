// -------------------------
// Helpers
// -------------------------
const $ = (sel) => document.querySelector(sel);

function safeTrim(v){ return String(v || "").trim(); }

function formatDateRange(start, end){
  const s = safeTrim(start);
  const e = safeTrim(end);
  if (!s && !e) return "";
  if (s && !e) return `Start: ${s}`;
  if (!s && e) return `End: ${e}`;
  return `${s} → ${e}`;
}

async function copyToClipboard(text){
  try{
    await navigator.clipboard.writeText(text);
    return true;
  }catch(e){
    return false;
  }
}

function mailtoDraft({ to, subject, body }){
  const s = encodeURIComponent(subject);
  const b = encodeURIComponent(body);
  return `mailto:${encodeURIComponent(to)}?subject=${s}&body=${b}`;
}

const JNB_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAOeR4jByEGe3xr9kCQa2M0ysLHrtm8i9s",
  authDomain: "jnb-investments-group.firebaseapp.com",
  projectId: "jnb-investments-group",
  storageBucket: "jnb-investments-group.firebasestorage.app",
  messagingSenderId: "927199769371",
  appId: "1:927199769371:web:c53c4bda2cdeb5bb53d9be",
  measurementId: "G-23XYDPPXF3"
};

const JNB_TENANT_ID = "jnb_platform";
const JNB_PUBLIC_REQUESTS_PATH = `tenants/${JNB_TENANT_ID}/logistics/core/public_requests`;
const JNB_SUBMISSION_KEY = "jnb_submissions_v1";
const JNB_QUOTE_PREFILL_KEY = "jnb_quote_prefill_v1";

let jnbDb = null;

if (window.firebase?.apps) {
  if (!window.firebase.apps.length) {
    window.firebase.initializeApp(JNB_FIREBASE_CONFIG);
  }
  jnbDb = window.firebase.firestore?.() || null;
}

function markFormBound(form, key){
  if (!form) return false;
  if (form.dataset[key] === "true") return true;
  form.dataset[key] = "true";
  return false;
}

function rememberQuotePrefill(payload){
  try {
    localStorage.setItem(JNB_QUOTE_PREFILL_KEY, JSON.stringify({
      ...payload,
      savedAt: new Date().toISOString()
    }));
  } catch {}
}

function applyQuotePrefill(){
  const form = document.querySelector("#quoteForm");
  const notesEl = document.querySelector("#notes");
  if (!form || !notesEl) return;

  try {
    const raw = localStorage.getItem(JNB_QUOTE_PREFILL_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const summary = String(parsed?.summary || "").trim();
    if (!summary) return;

    const existing = String(notesEl.value || "").trim();
    notesEl.value = existing ? `${existing}\n\n---\n${summary}` : summary;
    localStorage.removeItem(JNB_QUOTE_PREFILL_KEY);
  } catch {}
}

function getOutputStatusEl(form, key){
  if (!form) return null;
  let statusEl = form.querySelector(`[data-jnb-status="${key}"]`);
  if (statusEl) return statusEl;

  statusEl = document.createElement("p");
  statusEl.className = "tiny muted";
  statusEl.setAttribute("data-jnb-status", key);
  form.appendChild(statusEl);
  return statusEl;
}

function setOutputStatus(form, key, message){
  const statusEl = getOutputStatusEl(form, key);
  if (statusEl) statusEl.textContent = message || "";
}

async function persistPublicRequest(type, data, text, page){
  const makeId = () =>
    "sub_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);

  const payload = {
    id: makeId(),
    type,
    createdAt: new Date().toISOString(),
    page: page || location.pathname.split("/").pop(),
    data: data || {},
    text: text || ""
  };

  let arr = [];
  try {
    arr = JSON.parse(localStorage.getItem(JNB_SUBMISSION_KEY) || "[]");
    if (!Array.isArray(arr)) arr = [];
  } catch {
    arr = [];
  }

  arr.push(payload);
  try {
    localStorage.setItem(JNB_SUBMISSION_KEY, JSON.stringify(arr));
  } catch {}

  let remoteSaved = false;
  if (jnbDb) {
    try {
      await jnbDb.collection(JNB_PUBLIC_REQUESTS_PATH).doc(payload.id).set({
        requestId: payload.id,
        requestType: type,
        page: payload.page,
        source: "website",
        status: "NEW",
        text: payload.text,
        data: payload.data,
        createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: window.firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      remoteSaved = true;
    } catch (error) {
      console.warn("Public request save failed:", error);
    }
  }

  return {
    requestId: payload.id,
    savedToFirestore: remoteSaved
  };
}

// -------------------------
// Mobile Nav
// -------------------------
const navToggle = $("#navToggle");
const nav = $("#nav");

if (navToggle && nav){
  navToggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Close nav on link click (mobile)
  nav.addEventListener("click", (e) => {
    if (e.target.tagName === "A" && nav.classList.contains("open")){
      nav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });
}

// -------------------------
// Quick Request (Hero Form)
// -------------------------
const quickForm = $("#quickForm");
const quickMsg = $("#quickMsg");

if (quickForm && !markFormBound(quickForm, "jnbQuickBound")){
  quickForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const serviceType = $("#serviceType").value;
    const name = safeTrim($("#qName").value);
    const contact = safeTrim($("#qContact").value);
    const details = safeTrim($("#qDetails").value);

    if (!serviceType || !name || !contact || !details){
      if (quickMsg) quickMsg.textContent = "Please fill out all fields.";
      return;
    }

    // You can change this email later to a dedicated business inbox
    const to = "jnbinvestmentgroupinc@gmail.com";
    const subject = `Quick Request: ${serviceType} — ${name}`;
    const body =
`Hello J&B Investments Group Inc,

Service Type: ${serviceType}
Name: ${name}
Contact: ${contact}

Details:
${details}

Sent from: jbinvestmentsgroupinc.com (website form)
`;

    const saved = await persistPublicRequest(
      "quick_request",
      { serviceType, name, contact, details },
      `Subject: ${subject}\n\n${body}`,
      location.pathname.split("/").pop()
    );

    const link = mailtoDraft({ to, subject, body });
    window.location.href = link;

    if (quickMsg) {
      quickMsg.textContent = saved.savedToFirestore
        ? `Opening your email app with a draft... Request ${saved.requestId} was saved to the platform.`
        : `Opening your email app with a draft... Request ${saved.requestId} was saved locally on this device.`;
    }
  });
}

applyQuotePrefill();

// -------------------------
// Trucking Quote Form -> Draft Email + Copy
// -------------------------
const quoteForm = $("#quoteForm");
const quoteOutput = $("#quoteOutput");
const quoteText = $("#quoteText");
const copyQuoteBtn = $("#copyQuoteBtn");

let lastQuoteDraft = "";

if (quoteForm && !markFormBound(quoteForm, "jnbQuoteBound")){
  quoteForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const pu = safeTrim($("#pu").value);
    const del = safeTrim($("#del").value);
    const weight = safeTrim($("#weight").value);
    const pieces = safeTrim($("#pieces").value);
    const notes = safeTrim($("#notes").value);

    const to = "jnbinvestmentgroupinc@gmail.com";
    const subject = `Freight Quote Request: ${pu} → ${del}`;

    const body =
`Hello J&B Investments Group Inc,

I’d like a quote for the following shipment:

Pickup: ${pu}
Delivery: ${del}
Weight: ${weight} lbs
Pieces: ${pieces}

Notes:
${notes || "(none)"}

Please reply with pricing and earliest availability.

Thank you,
`;

    lastQuoteDraft = `To: ${to}\nSubject: ${subject}\n\n${body}`;

    if (quoteText) quoteText.textContent = lastQuoteDraft;
    if (quoteOutput) quoteOutput.hidden = false;

    const saved = await persistPublicRequest(
      "freight_quote",
      { pickup: pu, delivery: del, weight, pieces, notes },
      lastQuoteDraft,
      location.pathname.split("/").pop()
    );
    setOutputStatus(
      quoteForm,
      "quote",
      saved.savedToFirestore
        ? `Quote request ${saved.requestId} saved to the platform.`
        : `Quote request ${saved.requestId} saved locally on this device.`
    );
  });
}

if (copyQuoteBtn){
  copyQuoteBtn.addEventListener("click", async () => {
    if (!lastQuoteDraft) return;
    const ok = await copyToClipboard(lastQuoteDraft);
    copyQuoteBtn.textContent = ok ? "Copied!" : "Copy failed";
    setTimeout(() => (copyQuoteBtn.textContent = "Copy"), 1200);
  });
}

// -------------------------
// Rental Request -> Draft Email + Copy
// -------------------------
const rentalForm = $("#rentalForm");
const rentalOutput = $("#rentalOutput");
const rentalText = $("#rentalText");
const copyRentalBtn = $("#copyRentalBtn");

let lastRentalDraft = "";

if (rentalForm && !markFormBound(rentalForm, "jnbRentalBound")){
  rentalForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const type = $("#rentalType").value;
    const start = $("#startDate").value;
    const end = $("#endDate").value;
    const loc = safeTrim($("#rentalLocation").value);
    const contact = safeTrim($("#rentalContact").value);
    const details = safeTrim($("#rentalDetails").value);

    if (!type || !start || !end || !loc || !contact){
      alert("Please fill out all required rental fields.");
      return;
    }

    const dateRange = formatDateRange(start, end);

    const to = "jnbinvestmentgroupinc@gmail.com";
    const subject = `Rental Request: ${type} — ${dateRange}`;
    const body =
`Hello J&B Investments Group Inc,

I’d like to request a rental:

Type: ${type}
Dates: ${dateRange}
Location: ${loc}
Contact: ${contact}

Details:
${details || "(none)"}

Please confirm availability and pricing.

Thank you,
`;

    lastRentalDraft = `To: ${to}\nSubject: ${subject}\n\n${body}`;

    if (rentalText) rentalText.textContent = lastRentalDraft;
    if (rentalOutput) rentalOutput.hidden = false;

    const saved = await persistPublicRequest(
      "rental_request",
      { rentalType: type, startDate: start, endDate: end, location: loc, contact, details },
      lastRentalDraft,
      location.pathname.split("/").pop()
    );
    setOutputStatus(
      rentalForm,
      "rental",
      saved.savedToFirestore
        ? `Rental request ${saved.requestId} saved to the platform.`
        : `Rental request ${saved.requestId} saved locally on this device.`
    );
  });
}

if (copyRentalBtn){
  copyRentalBtn.addEventListener("click", async () => {
    if (!lastRentalDraft) return;
    const ok = await copyToClipboard(lastRentalDraft);
    copyRentalBtn.textContent = ok ? "Copied!" : "Copy failed";
    setTimeout(() => (copyRentalBtn.textContent = "Copy"), 1200);
  });
}

// -------------------------
// Contact Form -> mailto
// -------------------------
const contactForm = $("#contactForm");

if (contactForm && !markFormBound(contactForm, "jnbContactBound")){
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = safeTrim($("#cName").value);
    const email = safeTrim($("#cEmail").value);
    const topic = $("#cTopic").value;
    const message = safeTrim($("#cMessage").value);

    if (!name || !email || !topic || !message){
      alert("Please fill out all contact fields.");
      return;
    }

    const to = "jnbinvestmentgroupinc@gmail.com";
    const subject = `${topic} — from ${name}`;
    const body =
`Hello J&B Investments Group Inc,

Name: ${name}
Email: ${email}
Topic: ${topic}

Message:
${message}

Thank you,
${name}
`;

    const saved = await persistPublicRequest(
      "contact_request",
      { name, email, topic, message },
      `Subject: ${subject}\n\n${body}`,
      location.pathname.split("/").pop()
    );

    setOutputStatus(
      contactForm,
      "contact",
      saved.savedToFirestore
        ? `Contact request ${saved.requestId} saved to the platform.`
        : `Contact request ${saved.requestId} saved locally on this device.`
    );

    window.location.href = mailtoDraft({ to, subject, body });
  });
}


// Services page: Service Finder (optional)
const serviceFinder = document.querySelector("#serviceFinder");
const finderMsg = document.querySelector("#finderMsg");

if (serviceFinder) {
  serviceFinder.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = document.querySelector("#finderType")?.value;
    if (!v) { if (finderMsg) finderMsg.textContent = "Please select a service."; return; }

    if (finderMsg) finderMsg.textContent = "Taking you there…";

    const map = {
      trucking: "#trucking-services",
      courier: "#trucking-services",
      freight: "#trucking-services",
      rentals: "#rental-services",
    };

    location.hash = map[v] || "#trucking-services";
  });
}



// -------------------------
// Trucking Page: Rate Estimator
// -------------------------
(function truckingRateEstimator(){
  const form = document.querySelector("#rateForm");
  if (!form) return; // only runs on trucking.html

  const milesEl = document.querySelector("#miles");
  const rpmEl = document.querySelector("#rpm");
  const addonsEl = document.querySelector("#addons");
  const minChargeEl = document.querySelector("#minCharge");

  const outWrap = document.querySelector("#rateOutput");
  const outText = document.querySelector("#rateText");
  const copyBtn = document.querySelector("#copyRateBtn");

  let lastRateDraft = "";

  const num = (v) => {
    const n = Number(String(v ?? "").trim());
    return Number.isFinite(n) ? n : 0;
  };

  const money = (n) => `$${n.toFixed(2)}`;

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const miles = num(milesEl?.value);
    const rpm = num(rpmEl?.value);
    const addons = num(addonsEl?.value);
    const minCharge = num(minChargeEl?.value);

    const base = miles * rpm;
    let total = base + addons;
    if (minCharge > 0) total = Math.max(total, minCharge);

    lastRateDraft =
`Loaded Miles: ${miles}
Rate Per Mile: ${money(rpm)}
Base (Miles × RPM): ${money(base)}
Add-Ons: ${money(addons)}
Minimum Charge: ${money(minCharge)}
----------------------------
Estimated Total: ${money(total)}`;

    if (outText) outText.textContent = lastRateDraft;
    if (outWrap) outWrap.hidden = false;
  });

  copyBtn?.addEventListener("click", async () => {
    if (!lastRateDraft) return;
    try{
      await navigator.clipboard.writeText(lastRateDraft);
      copyBtn.textContent = "Copied!";
    }catch{
      copyBtn.textContent = "Copy failed";
    }finally{
      setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
    }
  });
})();



// =====================================================
// FLEET PAGE (FULL): Cards + Table + Fit Estimator + Send-to-Quote
// =====================================================
(function fleetPage(){
  const cardsWrap  = document.querySelector("#fleetCards");
  const tableEl    = document.querySelector("#fleetTable");
  const fitForm    = document.querySelector("#fitForm");
  const fitVehicle = document.querySelector("#fitVehicle");

  // Only run on fleet.html (or pages that include these IDs)
  if (!cardsWrap && !tableEl && !fitForm && !fitVehicle) return;

  // ✅ EDIT THESE SPECS + IMAGE PATHS to match your actual vehicles
  // Units: inches for dimensions, lbs for payload
  const FLEET = [
    {
      id: "t250-medium-roof",
      name: "Ford Transit T-250 (Medium Roof)",
      type: "Cargo Van",
      image: "images/transit-t250.jpg", // <-- add this image file
      cargo: { L: 132, W: 70, H: 56 },  // interior cargo bay
      door:  { W: 54,  H: 52 },         // rear door opening
      payloadMax: 3000,
      notes: "Best for small freight, boxed goods, and some pallet loads (fit dependent)."
    },
    {
      id: "sprinter-cargo",
      name: "Sprinter Cargo Van (Example)",
      type: "Cargo Van",
      image: "images/sprinter.jpg",     // <-- add this image file
      cargo: { L: 144, W: 70, H: 67 },
      door:  { W: 60,  H: 66 },
      payloadMax: 3500,
      notes: "Great for taller freight and longer items (update specs to match your actual van)."
    },
    {
      id: "box-truck-16",
      name: "16 ft Box Truck (Example)",
      type: "Box Truck",
      image: "images/box-truck-16.jpg", // <-- add this image file
      cargo: { L: 192, W: 90, H: 84 },
      door:  { W: 84,  H: 84 },
      payloadMax: 6000,
      notes: "Ideal for multiple pallets, larger equipment, and bigger moves."
    }
  ];

  // -------------------------
  // Helpers
  // -------------------------
  const fmtDims = (d) => `${d.L}×${d.W}×${d.H} in`;
  const fmtDoor = (d) => `${d.W}×${d.H} in`;
  const clampNum = (v) => {
    const n = Number(String(v ?? "").trim());
    return Number.isFinite(n) ? n : 0;
  };

  async function copyToClipboard(text){
    try{
      await navigator.clipboard.writeText(text);
      return true;
    }catch(e){
      return false;
    }
  }

  // -------------------------
  // Render Fleet Cards
  // -------------------------
  if (cardsWrap){
    cardsWrap.innerHTML = FLEET.map(v => `
      <article class="card fleet-card">
        <div class="fleet-image">
          <img src="${v.image}" alt="${v.name}" loading="lazy" />
        </div>

        <div class="fleet-top">
          <div>
            <h3 style="margin:0 0 6px;">${v.name}</h3>
            <div class="muted" style="font-size:13px;">${v.type}</div>
          </div>
          <span class="tag">${v.type}</span>
        </div>

        <div class="fleet-specs">
          <div class="mini">
            <div class="mini-title">Cargo</div>
            <div class="mini-body muted">${fmtDims(v.cargo)}</div>
          </div>
          <div class="mini">
            <div class="mini-title">Door</div>
            <div class="mini-body muted">${fmtDoor(v.door)}</div>
          </div>
          <div class="mini">
            <div class="mini-title">Payload</div>
            <div class="mini-body muted">${v.payloadMax.toLocaleString()} lbs</div>
          </div>
        </div>

        <p class="muted" style="margin:10px 0 0;">${v.notes}</p>

        <div class="fleet-actions">
          <a class="btn ghost" href="#fit" data-pick-vehicle="${v.id}">Check fit</a>
          <a class="btn primary" href="trucking.html#quote">Get quote</a>
        </div>
      </article>
    `).join("");

    // Click "Check fit" -> auto-select that vehicle
    cardsWrap.addEventListener("click", (e) => {
      const a = e.target.closest("[data-pick-vehicle]");
      if (!a) return;
      const id = a.getAttribute("data-pick-vehicle");
      if (fitVehicle) fitVehicle.value = id;
    });
  }

  // -------------------------
  // Render Fleet Table
  // -------------------------
  if (tableEl){
    const tbody = tableEl.querySelector("tbody");
    if (tbody){
      tbody.innerHTML = FLEET.map(v => `
        <tr>
          <td>
            <strong>${v.name}</strong>
            <div class="muted" style="font-size:12px;">${v.type}</div>
          </td>
          <td>${fmtDims(v.cargo)}</td>
          <td>${fmtDoor(v.door)}</td>
          <td>${v.payloadMax.toLocaleString()}</td>
          <td>${v.notes}</td>
        </tr>
      `).join("");
    }
  }

  // -------------------------
  // Populate Vehicle Dropdown
  // -------------------------
  if (fitVehicle){
    fitVehicle.innerHTML =
      `<option value="" selected disabled>Select a vehicle</option>` +
      FLEET.map(v => `<option value="${v.id}">${v.name}</option>`).join("");
  }

  // -------------------------
  // Fit Logic (tries multiple orientations)
  // -------------------------
  function permutations3(a,b,c){
    return [
      [a,b,c],[a,c,b],
      [b,a,c],[b,c,a],
      [c,a,b],[c,b,a],
    ];
  }

  function doorPasses(doorW, doorH, L, W, H){
    // Any two dimensions can be the "face" that goes through the door
    const pairs = [
      [W, H], [H, W],
      [L, H], [H, L],
      [L, W], [W, L],
    ];
    return pairs.some(([dw, dh]) => (dw <= doorW && dh <= doorH));
  }

  function checkFit(vehicle, item){
    const cargo = vehicle.cargo;
    const door  = vehicle.door;

    const payloadOK = item.wt <= vehicle.payloadMax;

    // Try all permutations and find a passing orientation
    const perms = permutations3(item.L, item.W, item.H);

    let best = null;        // best attempt (first decent match)
    let bestPass = null;    // first full pass

    for (const [L, W, H] of perms){
      const cargoOK = (L <= cargo.L) && (W <= cargo.W) && (H <= cargo.H);
      const doorOK  = doorPasses(door.W, door.H, L, W, H);

      const attempt = { L, W, H, cargoOK, doorOK };

      if (!best) best = attempt;

      // Prefer cargoOK as "better"
      if (cargoOK && !best.cargoOK) best = attempt;

      if (cargoOK && doorOK){
        bestPass = attempt;
        break;
      }
    }

    return { payloadOK, best, bestPass };
  }

  // -------------------------
  // Fit Estimator UI
  // -------------------------
  if (fitForm){
    const outWrap = document.querySelector("#fitOutput");
    const outText = document.querySelector("#fitText");
    const copyBtn = document.querySelector("#copyFitBtn");

    // This button should exist in fleet.html output area.
    // If you haven't added it yet, code won't error.
    const sendToQuoteBtn = document.querySelector("#sendToQuoteBtn");

    let lastResultText = "";

    fitForm.addEventListener("submit", (e) => {
      e.preventDefault();

      const vid = fitVehicle?.value;
      const v = FLEET.find(x => x.id === vid);

      if (!v){
        alert("Please select a vehicle.");
        return;
      }

      const item = {
        L: clampNum(document.querySelector("#itemL")?.value),
        W: clampNum(document.querySelector("#itemW")?.value),
        H: clampNum(document.querySelector("#itemH")?.value),
        wt: clampNum(document.querySelector("#itemWt")?.value),
        notes: String(document.querySelector("#itemNotes")?.value || "").trim()
      };

      const { payloadOK, best, bestPass } = checkFit(v, item);

      const cargoLine = `Cargo Bay: ${fmtDims(v.cargo)} | Door: ${fmtDoor(v.door)} | Payload Max: ${v.payloadMax.toLocaleString()} lbs`;
      const itemLine  = `Item: ${item.L}×${item.W}×${item.H} in | Weight: ${item.wt.toLocaleString()} lbs`;

      const payloadLine = payloadOK
        ? `Payload: OK`
        : `Payload: NOT OK (over by ${(item.wt - v.payloadMax).toLocaleString()} lbs)`;

      let resultLine = "";
      let orientLine = "";

      if (bestPass && payloadOK){
        resultLine = "Result: ✅ Likely FITS (cargo + door + payload all OK)";
        orientLine = `Orientation used: ${bestPass.L}×${bestPass.W}×${bestPass.H} in`;
      } else if (bestPass && !payloadOK){
        resultLine = "Result: ⚠️ Dimensions fit OK, but payload is too heavy";
        orientLine = `Orientation used: ${bestPass.L}×${bestPass.W}×${bestPass.H} in`;
      } else if (best && best.cargoOK && !best.doorOK){
        resultLine = "Result: ❌ Might fit inside, but may NOT fit through the door opening";
        orientLine = `Closest cargo orientation: ${best.L}×${best.W}×${best.H} in`;
      } else {
        resultLine = "Result: ❌ Does NOT fit (based on entered measurements)";
        orientLine = "Tip: Double-check dimensions and try a different vehicle.";
      }

      lastResultText =
`J&B Investments Group Inc — Fit Estimator

Vehicle: ${v.name}
${cargoLine}

${itemLine}
${payloadLine}
${resultLine}
${orientLine}
${item.notes ? `Notes: ${item.notes}` : ""}`.trim();

      if (outText) outText.textContent = lastResultText;
      if (outWrap) outWrap.hidden = false;
    });

    copyBtn?.addEventListener("click", async () => {
      if (!lastResultText) return;
      const ok = await copyToClipboard(lastResultText);
      copyBtn.textContent = ok ? "Copied!" : "Copy failed";
      setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
    });

    // Send result to Trucking Quote page
    sendToQuoteBtn?.addEventListener("click", () => {
      if (!lastResultText) return;
      localStorage.setItem("fleetFitResult", lastResultText);
      window.location.href = "trucking.html#quote";
    });
  }
})();


// =====================================================
// TRUCKING PAGE (AUTO-PREFILL): paste fleet fit result into Quote Notes
// =====================================================
(function preloadFleetFitOnTrucking(){
  const notesEl = document.querySelector("#notes"); // trucking quote notes textarea
  if (!notesEl) return;

  const data = localStorage.getItem("fleetFitResult");
  if (!data) return;

  // Append nicely if there is already text
  const existing = String(notesEl.value || "").trim();
  notesEl.value = existing ? `${existing}\n\n---\n${data}` : data;

  // Clear after use
  localStorage.removeItem("fleetFitResult");
})();







// =====================================================
// RATES PAGE: Estimator + Copy
// =====================================================
(function ratesPageEstimator(){
  const form = document.querySelector("#ratesCalcForm");
  if (markFormBound(form, "jnbRatesBound")) return;
  if (!form) return; // only runs on rates.html

  const milesEl = document.querySelector("#rcMiles");
  const rpmEl   = document.querySelector("#rcRpm");
  const addEl   = document.querySelector("#rcAddons");
  const minEl   = document.querySelector("#rcMin");
  const notesEl = document.querySelector("#rcNotes");

  const outWrap = document.querySelector("#ratesCalcOutput");
  const outText = document.querySelector("#ratesCalcText");
  const copyBtn = document.querySelector("#copyRatesCalcBtn");
  const sendToQuoteBtn = document.querySelector("#sendRatesToQuoteBtn");

  let last = "";

  const num = (v) => {
    const n = Number(String(v ?? "").trim());
    return Number.isFinite(n) ? n : 0;
  };
  const money = (n) => `$${n.toFixed(2)}`;

  async function copyToClipboard(text){
    try { await navigator.clipboard.writeText(text); return true; }
    catch { return false; }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const miles = num(milesEl?.value);
    const rpm   = num(rpmEl?.value);
    const add   = num(addEl?.value);
    const min   = num(minEl?.value);
    const notes = String(notesEl?.value || "").trim();

    const base = miles * rpm;
    let total = base + add;
    if (min > 0) total = Math.max(total, min);

    last =
`J&B Investments Group Inc — Rate Estimate

Loaded Miles: ${miles}
Rate Per Mile: ${money(rpm)}
Base (Miles × RPM): ${money(base)}
Add-Ons: ${money(add)}
Minimum Charge: ${money(min)}
----------------------------
Estimated Total: ${money(total)}
${notes ? `Notes: ${notes}` : ""}`.trim();

    if (outText) outText.textContent = last;
    if (outWrap) outWrap.hidden = false;

    rememberQuotePrefill({
      summary: last,
      sourcePage: "rates.html"
    });

    const saved = await persistPublicRequest(
      "rate_estimate",
      { miles, rpm, addons: add, minimumCharge: min, notes, estimatedTotal: total },
      last,
      "rates.html"
    );
    setOutputStatus(
      form,
      "rates",
      saved.savedToFirestore
        ? `Rate estimate ${saved.requestId} saved to the platform.`
        : `Rate estimate ${saved.requestId} saved locally on this device.`
    );
  });

  copyBtn?.addEventListener("click", async () => {
    if (!last) return;
    const ok = await copyToClipboard(last);
    copyBtn.textContent = ok ? "Copied!" : "Copy failed";
    setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
  });

  sendToQuoteBtn?.addEventListener("click", () => {
    if (!last) return;
    rememberQuotePrefill({
      summary: last,
      sourcePage: "rates.html"
    });
    window.location.href = "services.html#trucking-services";
  });
})();


/* =====================================================
   GLOBAL SUBMISSION LOGGER (Admin Dashboard)
===================================================== */
window.JNB_LOG_SUBMISSION = function (type, data, text, page) {
  return persistPublicRequest(type, data, text, page);
};

/* =====================================================
   TRUCKING QUOTE FORM
===================================================== */
(() => {
  const form = document.querySelector("#quoteForm");
  if (form?.dataset?.jnbQuoteBound === "true") return;
  if (!form) return;

  const outWrap = document.querySelector("#quoteOutput");
  const outText = document.querySelector("#quoteText");

  let lastQuote = "";

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const pu = document.querySelector("#pu")?.value || "";
    const del = document.querySelector("#del")?.value || "";
    const weight = document.querySelector("#weight")?.value || "";
    const pieces = document.querySelector("#pieces")?.value || "";
    const notes = document.querySelector("#notes")?.value || "";

    lastQuote =
`J&B Investments Group Inc – Freight Quote

Pickup: ${pu}
Delivery: ${del}
Weight: ${weight} lbs
Pieces: ${pieces}

Notes:
${notes}`.trim();

    outText.textContent = lastQuote;
    outWrap.hidden = false;

    window.JNB_LOG_SUBMISSION(
      "quote",
      { pickup: pu, delivery: del, weight, pieces, notes },
      lastQuote,
      "trucking.html"
    );
  });
})();

/* =====================================================
   RENTAL REQUEST FORM
===================================================== */
(() => {
  const form = document.querySelector("#rentalForm");
  if (form?.dataset?.jnbRentalBound === "true") return;
  if (!form) return;

  const outWrap = document.querySelector("#rentalOutput");
  const outText = document.querySelector("#rentalText");

  let lastRental = "";

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const rentalType = document.querySelector("#rentalType")?.value || "";
    const startDate = document.querySelector("#startDate")?.value || "";
    const endDate = document.querySelector("#endDate")?.value || "";
    const location = document.querySelector("#rentalLocation")?.value || "";
    const contact = document.querySelector("#rentalContact")?.value || "";
    const details = document.querySelector("#rentalDetails")?.value || "";

    lastRental =
`J&B Investments Group Inc – Rental Request

Type: ${rentalType}
Dates: ${startDate} to ${endDate}
Location: ${location}
Contact: ${contact}

Details:
${details}`.trim();

    outText.textContent = lastRental;
    outWrap.hidden = false;

    window.JNB_LOG_SUBMISSION(
      "rental",
      { rentalType, startDate, endDate, location, contact, details },
      lastRental,
      "rentals.html"
    );
  });
})();

/* =====================================================
   FLEET – WILL IT FIT?
===================================================== */
(() => {
  const form = document.querySelector("#fitForm");
  if (!form) return;

  const outWrap = document.querySelector("#fitOutput");
  const outText = document.querySelector("#fitText");

  let lastFit = "";

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const vehicle = document.querySelector("#fitVehicle")?.value || "";
    const L = document.querySelector("#itemL")?.value || "";
    const W = document.querySelector("#itemW")?.value || "";
    const H = document.querySelector("#itemH")?.value || "";
    const wt = document.querySelector("#itemWt")?.value || "";
    const notes = document.querySelector("#itemNotes")?.value || "";

    lastFit =
`J&B Investments Group Inc – Fit Estimator

Vehicle: ${vehicle}
Item: ${L} x ${W} x ${H} in
Weight: ${wt} lbs

Notes:
${notes}`.trim();

    outText.textContent = lastFit;
    outWrap.hidden = false;

    window.JNB_LOG_SUBMISSION(
      "fit",
      { vehicle, dimensions: `${L}x${W}x${H}`, weight: wt, notes },
      lastFit,
      "fleet.html"
    );
  });
})();

/* =====================================================
   RATES ESTIMATOR
===================================================== */
(() => {
  const form = document.querySelector("#ratesCalcForm");
  if (form?.dataset?.jnbRatesBound === "true") return;
  if (!form) return;

  const outWrap = document.querySelector("#ratesCalcOutput");
  const outText = document.querySelector("#ratesCalcText");

  let lastRate = "";

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const miles = Number(document.querySelector("#rcMiles")?.value || 0);
    const rpm = Number(document.querySelector("#rcRpm")?.value || 0);
    const addons = Number(document.querySelector("#rcAddons")?.value || 0);
    const min = Number(document.querySelector("#rcMin")?.value || 0);
    const notes = document.querySelector("#rcNotes")?.value || "";

    const base = miles * rpm;
    const total = Math.max(base + addons, min);

    lastRate =
`J&B Investments Group Inc – Rate Estimate

Miles: ${miles}
RPM: $${rpm.toFixed(2)}
Base: $${base.toFixed(2)}
Add-ons: $${addons.toFixed(2)}
Minimum: $${min.toFixed(2)}
-----------------------
Estimated Total: $${total.toFixed(2)}

Notes:
${notes}`.trim();

    outText.textContent = lastRate;
    outWrap.hidden = false;

    window.JNB_LOG_SUBMISSION(
      "rates",
      { miles, rpm, addons, min, total: `$${total.toFixed(2)}`, notes },
      lastRate,
      "rates.html"
    );
  });
})();

