// careers.js
(() => {
  const form = document.querySelector("#applicationForm");
  if (!form) return;

  // Prefill role from URL ?role=...
  const roleEl = document.querySelector("#appRole");
  const params = new URLSearchParams(location.search);
  const roleParam = params.get("role");
  if (roleParam && roleEl) {
    // if the option exists, set it; otherwise set "Other"
    const options = [...roleEl.options].map(o => o.value);
    roleEl.value = options.includes(roleParam) ? roleParam : "Other";
  }

  const outWrap = document.querySelector("#appOutput");
  const outText = document.querySelector("#appText");
  const copyBtn = document.querySelector("#copyAppBtn");

  let last = "";

  async function copyToClipboard(text){
    try { await navigator.clipboard.writeText(text); return true; }
    catch { return false; }
  }

  function v(id){ return document.querySelector(id)?.value || ""; }
  function c(id){ return !!document.querySelector(id)?.checked; }

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const data = {
      role: v("#appRole"),
      employmentType: v("#appType"),

      firstName: v("#firstName"),
      lastName: v("#lastName"),
      phone: v("#phone"),
      email: v("#email"),

      address: v("#address"),
      city: v("#city"),
      state: v("#state"),
      zip: v("#zip"),
      dob: v("#dob"),

      workEligible: v("#workEligible"),
      backgroundOk: v("#backgroundOk"),

      hasLicense: v("#hasLicense"),
      licenseState: v("#licenseState"),
      drivingYears: v("#drivingYears"),
      towingYears: v("#towingYears"),

      experience: v("#experience"),
      startDate: v("#startDate"),
      schedule: v("#schedule"),
      restrictions: v("#restrictions"),

      emergencyName: v("#emergencyName"),
      emergencyPhone: v("#emergencyPhone"),
      refName: v("#refName"),
      refPhone: v("#refPhone"),

      agreed: c("#agree")
    };

    last =
`J&B Investments Group Inc — Employment Application

Role: ${data.role}
Employment Type: ${data.employmentType}

Name: ${data.firstName} ${data.lastName}
Phone: ${data.phone}
Email: ${data.email}

Address: ${data.address}, ${data.city}, ${data.state} ${data.zip}
DOB: ${data.dob || "(not provided)"}

Work Eligible: ${data.workEligible}
Background Check: ${data.backgroundOk}

Driver’s License: ${data.hasLicense}
License State: ${data.licenseState || "(n/a)"}
Driving Years: ${data.drivingYears || "(n/a)"}
Towing Years: ${data.towingYears || "(n/a)"}

Start Date: ${data.startDate}
Preferred Schedule: ${data.schedule || "(not provided)"}
Restrictions: ${data.restrictions || "(none)"}

Experience:
${data.experience || "(not provided)"}

Emergency Contact: ${data.emergencyName || "(n/a)"} — ${data.emergencyPhone || "(n/a)"}
Reference: ${data.refName || "(n/a)"} — ${data.refPhone || "(n/a)"}
`.trim();

    // show output
    outText.textContent = last;
    outWrap.hidden = false;

    // ✅ Log to Admin dashboard (local + Firestore if you added that hook)
    if (typeof window.JNB_LOG_SUBMISSION === "function") {
      window.JNB_LOG_SUBMISSION("career", data, last, "application.html");
    }

    // optional: reset
    form.reset();
  });

  copyBtn?.addEventListener("click", async () => {
    if (!last) return;
    const ok = await copyToClipboard(last);
    copyBtn.textContent = ok ? "Copied!" : "Copy failed";
    setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
  });
})();

