/**
 * Side Panel — State machine UI for the apply flow.
 *
 * States: LOADING → FIELDS_DETECTED → READY_TO_FILL → FILLED → COMPLETE
 */

const API_BASE_URL = "http://localhost:3000"; // Updated in production

// DOM refs
const stateBadge = document.getElementById("state-badge");
const stateText = document.getElementById("state-text");
const loadingSection = document.getElementById("loading-section");
const fieldsSection = document.getElementById("fields-section");
const resultSection = document.getElementById("result-section");
const fieldList = document.getElementById("field-list");
const fieldCount = document.getElementById("field-count");
const resultMessage = document.getElementById("result-message");
const btnFill = document.getElementById("btn-fill");
const btnDetect = document.getElementById("btn-detect");
const btnReview = document.getElementById("btn-review");
const btnConfirm = document.getElementById("btn-confirm");

// State
let currentState = "LOADING";
let detectedFields = [];
let currentTabId = null;
let jobContext = null;
let authToken = null;

// --- State machine ---

function setState(state, extra) {
  currentState = state;

  // Hide all sections
  loadingSection.style.display = "none";
  fieldsSection.style.display = "none";
  resultSection.style.display = "none";

  // Update badge
  const badgeMap = {
    LOADING: { cls: "loading", text: "Detecting fields...", pulse: true },
    FIELDS_DETECTED: {
      cls: "detected",
      text: `${detectedFields.length} fields found`,
      pulse: false,
    },
    READY_TO_FILL: { cls: "ready", text: "Ready to fill", pulse: false },
    FILLING: { cls: "loading", text: "AI is mapping fields...", pulse: true },
    FILLED: { cls: "filled", text: "Form filled — review below", pulse: false },
    COMPLETE: { cls: "complete", text: "Application submitted!", pulse: false },
    ERROR: { cls: "error", text: extra?.message || "Error", pulse: false },
  };

  const badge = badgeMap[state] || badgeMap.LOADING;
  stateBadge.className = `state-badge ${badge.cls}`;
  stateText.textContent = badge.text;
  const dot = stateBadge.querySelector(".dot");
  dot.className = badge.pulse ? "dot pulse" : "dot";

  // Show relevant section
  switch (state) {
    case "LOADING":
      loadingSection.style.display = "block";
      break;
    case "FIELDS_DETECTED":
    case "READY_TO_FILL":
      fieldsSection.style.display = "block";
      break;
    case "FILLING":
      loadingSection.style.display = "block";
      break;
    case "FILLED":
      fieldsSection.style.display = "block";
      resultSection.style.display = "block";
      resultMessage.className = "message info";
      resultMessage.textContent =
        "Form has been filled. Please review the values above and click Confirm to submit.";
      break;
    case "COMPLETE":
      resultSection.style.display = "block";
      resultMessage.className = "message success";
      resultMessage.textContent =
        extra?.message || "Application submitted successfully!";
      btnConfirm.style.display = "none";
      btnReview.style.display = "none";
      break;
    case "ERROR":
      resultSection.style.display = "block";
      resultMessage.className = "message error";
      resultMessage.textContent = extra?.message || "Something went wrong.";
      break;
  }
}

// --- Render fields ---

function renderFields(fields) {
  fieldList.innerHTML = "";
  fieldCount.textContent = fields.length;

  fields.forEach((f) => {
    const li = document.createElement("li");
    const label = f.label || f.name || f.id || f.placeholder || `Field ${f.index}`;

    li.innerHTML = `
      <div>
        <span class="field-name">${escapeHtml(label)}</span>
        <span class="field-type">${f.type}${f.required ? " *" : ""}</span>
      </div>
      <span class="field-value">${escapeHtml(f.value || "—")}</span>
    `;
    fieldList.appendChild(li);
  });
}

// --- Init ---

async function init() {
  setState("LOADING");

  // Get auth token
  authToken = await sendMessage({ type: "GET_AUTH" });

  // Get current job context
  const storage = await chrome.storage.session.get("currentJob");
  jobContext = storage.currentJob || null;

  // Get active tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTabId = tab?.id;

  if (!currentTabId) {
    setState("ERROR", { message: "No active tab found" });
    return;
  }

  // Trigger field detection
  requestFieldDetection();
}

async function requestFieldDetection() {
  setState("LOADING");

  const result = await sendMessage({
    type: "DETECT_FIELDS",
    tabId: currentTabId,
  });

  if (result?.fields?.length > 0) {
    detectedFields = result.fields;
    renderFields(detectedFields);
    setState("FIELDS_DETECTED");
  } else {
    setState("ERROR", {
      message: "No form fields detected on this page. Try navigating to the application form.",
    });
  }
}

// --- AI field mapping via Gemini ---

async function fillWithAI() {
  if (!authToken?.access_token) {
    setState("ERROR", {
      message: "Not authenticated. Please log in via the popup.",
    });
    return;
  }

  setState("FILLING");

  try {
    // Fetch user's tailored resume data for this job
    let resumeData = null;

    if (jobContext?.tailored_resume_id) {
      const res = await fetch(
        `${API_BASE_URL}/api/jobs/tailor?tailored_resume_id=${jobContext.tailored_resume_id}`,
        {
          headers: { Authorization: `Bearer ${authToken.access_token}` },
        }
      );
      if (res.ok) {
        const data = await res.json();
        resumeData = data.content_json;
      }
    }

    if (!resumeData) {
      setState("ERROR", {
        message: "Could not load resume data. Please tailor your resume first.",
      });
      return;
    }

    // Build field mapping prompt for Gemini
    const fieldDescriptions = detectedFields.map((f) => ({
      name: f.name || f.id,
      label: f.label || f.placeholder || f.ariaLabel,
      type: f.type,
      required: f.required,
      options: f.options || [],
    }));

    // Call our API to get Gemini field mappings
    const mapRes = await fetch(`${API_BASE_URL}/api/extension/map-fields`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken.access_token}`,
      },
      body: JSON.stringify({
        fields: fieldDescriptions,
        resume: resumeData,
        page_url: detectedFields[0]?.url || "",
      }),
    });

    if (!mapRes.ok) {
      // Fallback: do basic mapping locally
      const mappings = buildLocalMappings(detectedFields, resumeData);
      await sendMessage({
        type: "FILL_FORM",
        tabId: currentTabId,
        payload: mappings,
      });
    } else {
      const { mappings } = await mapRes.json();
      await sendMessage({
        type: "FILL_FORM",
        tabId: currentTabId,
        payload: mappings,
      });
    }

    // Re-detect fields to show updated values
    const updated = await sendMessage({
      type: "DETECT_FIELDS",
      tabId: currentTabId,
    });

    if (updated?.fields) {
      detectedFields = updated.fields;
      renderFields(detectedFields);
    }

    setState("FILLED");
  } catch (err) {
    setState("ERROR", { message: `Fill failed: ${err.message}` });
  }
}

/**
 * Basic local field mapping fallback (when Gemini API is unavailable).
 * Maps common field names to resume data.
 */
function buildLocalMappings(fields, resume) {
  const mappings = [];

  const fieldMap = {
    first_name: resume.full_name?.split(" ")[0] || "",
    firstname: resume.full_name?.split(" ")[0] || "",
    first: resume.full_name?.split(" ")[0] || "",
    last_name: resume.full_name?.split(" ").slice(1).join(" ") || "",
    lastname: resume.full_name?.split(" ").slice(1).join(" ") || "",
    last: resume.full_name?.split(" ").slice(1).join(" ") || "",
    name: resume.full_name || "",
    full_name: resume.full_name || "",
    fullname: resume.full_name || "",
    email: resume.email || "",
    phone: resume.phone || "",
    telephone: resume.phone || "",
    mobile: resume.phone || "",
    location: resume.location || "",
    city: resume.location || "",
    address: resume.location || "",
    linkedin: resume.links?.linkedin || "",
    github: resume.links?.github || "",
    website: resume.links?.website || resume.links?.portfolio || "",
    portfolio: resume.links?.portfolio || "",
    summary: resume.summary || "",
    cover_letter: resume.summary || "",
  };

  for (const field of fields) {
    const key = (field.name || field.id || "").toLowerCase().replace(/[-\s]/g, "_");
    const label = (field.label || "").toLowerCase().replace(/[-\s]/g, "_");

    // Check field name and label against known mappings
    for (const [mapKey, mapValue] of Object.entries(fieldMap)) {
      if (
        mapValue &&
        (key.includes(mapKey) || label.includes(mapKey))
      ) {
        mappings.push({
          id: field.id || null,
          name: field.name || null,
          selector: field.id
            ? `#${field.id}`
            : field.name
              ? `[name="${field.name}"]`
              : null,
          value: mapValue,
        });
        break;
      }
    }
  }

  return mappings;
}

// --- Confirm submission ---

async function confirmSubmit() {
  if (!jobContext?.job_id) {
    setState("ERROR", { message: "No job context. Please start from the web app." });
    return;
  }

  btnConfirm.disabled = true;
  btnConfirm.textContent = "Submitting...";

  try {
    // Log the application
    const res = await fetch(`${API_BASE_URL}/api/apply/log`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken.access_token}`,
      },
      body: JSON.stringify({
        job_id: jobContext.job_id,
        tailored_resume_id: jobContext.tailored_resume_id || null,
        method: "extension",
        status: "submitted",
      }),
    });

    if (res.ok) {
      setState("COMPLETE", { message: "Application logged successfully!" });
    } else {
      const data = await res.json();
      setState("ERROR", {
        message: data.error || "Failed to log application",
      });
    }
  } catch (err) {
    setState("ERROR", { message: `Network error: ${err.message}` });
  }

  btnConfirm.disabled = false;
  btnConfirm.textContent = "Confirm & Submit";
}

// --- Message helpers ---

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, resolve);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// --- Listen for messages from service worker ---

chrome.runtime.onMessage.addListener((message) => {
  switch (message.type) {
    case "FIELDS_DETECTED":
      detectedFields = message.payload.fields;
      renderFields(detectedFields);
      setState("FIELDS_DETECTED");
      break;

    case "FORM_FILLED":
      setState("FILLED");
      break;

    case "SUBMIT_COMPLETE":
      setState("COMPLETE", {
        message: `Form submitted on ${message.payload?.url || "page"}`,
      });
      // Auto-log the submission
      if (authToken?.access_token && jobContext?.job_id) {
        fetch(`${API_BASE_URL}/api/apply/log`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken.access_token}`,
          },
          body: JSON.stringify({
            job_id: jobContext.job_id,
            tailored_resume_id: jobContext.tailored_resume_id || null,
            method: "extension",
            status: "submitted",
            ats_response: message.payload,
          }),
        }).catch(() => {});
      }
      break;
  }
});

// --- Event listeners ---

btnFill.addEventListener("click", fillWithAI);
btnDetect.addEventListener("click", requestFieldDetection);
btnConfirm.addEventListener("click", confirmSubmit);
btnReview.addEventListener("click", () => {
  fieldsSection.style.display = "block";
  renderFields(detectedFields);
});

// Start
init();
