/**
 * Content Script — Runs on all pages.
 * Detects form fields on career pages and fills them with resume data.
 */

// Listen for messages from service worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message.type) {
    case "DETECT_FIELDS":
      sendResponse(extractFormFields());
      break;

    case "FILL_FORM":
      fillForm(message.payload);
      sendResponse({ ok: true });
      break;

    default:
      sendResponse({ error: "Unknown message type" });
  }
  return false; // synchronous response
});

/**
 * Extracts all form fields (inputs, textareas, selects) from the page.
 * Returns a structured list for the side panel to display and map via Gemini.
 */
function extractFormFields() {
  const fields = [];
  const selectors = "input, textarea, select";
  const elements = document.querySelectorAll(selectors);

  elements.forEach((el, index) => {
    // Skip hidden and submit/button inputs
    if (el.type === "hidden" || el.type === "submit" || el.type === "button") {
      return;
    }

    // Skip invisible elements
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return;
    }

    const field = {
      index,
      tagName: el.tagName.toLowerCase(),
      type: el.type || "text",
      name: el.name || "",
      id: el.id || "",
      placeholder: el.placeholder || "",
      label: findLabel(el),
      ariaLabel: el.getAttribute("aria-label") || "",
      required: el.required || el.getAttribute("aria-required") === "true",
      value: el.value || "",
      options: [],
    };

    // Collect select options
    if (el.tagName === "SELECT") {
      field.options = Array.from(el.options).map((opt) => ({
        value: opt.value,
        text: opt.textContent.trim(),
      }));
    }

    // Collect radio/checkbox group info
    if (el.type === "radio" || el.type === "checkbox") {
      field.checked = el.checked;
      field.groupName = el.name;
    }

    fields.push(field);
  });

  // Also detect file upload inputs
  const fileInputs = document.querySelectorAll('input[type="file"]');
  fileInputs.forEach((el, index) => {
    fields.push({
      index: fields.length + index,
      tagName: "input",
      type: "file",
      name: el.name || "",
      id: el.id || "",
      label: findLabel(el),
      ariaLabel: el.getAttribute("aria-label") || "",
      required: el.required,
      accept: el.accept || "",
    });
  });

  // Send detected fields to service worker
  if (fields.length > 0) {
    chrome.runtime.sendMessage({
      type: "FIELDS_DETECTED",
      payload: { fields, url: window.location.href, title: document.title },
    });
  }

  return { fields, url: window.location.href, title: document.title };
}

/**
 * Finds the associated label for a form element.
 */
function findLabel(el) {
  // Check for <label for="id">
  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (label) return label.textContent.trim();
  }

  // Check for wrapping <label>
  const parentLabel = el.closest("label");
  if (parentLabel) {
    // Get text content excluding the input itself
    const clone = parentLabel.cloneNode(true);
    const inputs = clone.querySelectorAll("input, textarea, select");
    inputs.forEach((input) => input.remove());
    return clone.textContent.trim();
  }

  // Check for aria-labelledby
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const labelEl = document.getElementById(labelledBy);
    if (labelEl) return labelEl.textContent.trim();
  }

  // Check preceding sibling or parent text
  const prev = el.previousElementSibling;
  if (
    prev &&
    (prev.tagName === "LABEL" || prev.tagName === "SPAN" || prev.tagName === "P")
  ) {
    return prev.textContent.trim();
  }

  return "";
}

/**
 * Fills form fields with mapped values.
 * Dispatches proper events to trigger React/Vue/Angular change detection.
 *
 * @param {Array<{ selector: string, value: string, type?: string }>} fieldMappings
 */
function fillForm(fieldMappings) {
  const filled = [];

  for (const mapping of fieldMappings) {
    const el = resolveElement(mapping);
    if (!el) continue;

    if (el.tagName === "SELECT") {
      setSelectValue(el, mapping.value);
    } else if (el.type === "checkbox" || el.type === "radio") {
      setCheckboxRadio(el, mapping.value);
    } else if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      setInputValue(el, mapping.value);
    }

    filled.push({
      selector: mapping.selector,
      name: el.name || el.id,
      success: true,
    });
  }

  // Notify service worker
  chrome.runtime.sendMessage({
    type: "FORM_FILLED",
    payload: { filled, total: fieldMappings.length },
  });

  return filled;
}

/**
 * Resolves a DOM element from a mapping (by id, name, or CSS selector).
 */
function resolveElement(mapping) {
  if (mapping.id) return document.getElementById(mapping.id);
  if (mapping.name) return document.querySelector(`[name="${CSS.escape(mapping.name)}"]`);
  if (mapping.selector) return document.querySelector(mapping.selector);
  return null;
}

/**
 * Sets an input/textarea value and dispatches events for framework detection.
 */
function setInputValue(el, value) {
  // Use native setter to bypass React's synthetic event system
  const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value"
  )?.set;

  const setter =
    el.tagName === "TEXTAREA" ? nativeTextAreaValueSetter : nativeInputValueSetter;

  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }

  // Dispatch events in the correct order for React/Vue/Angular
  el.dispatchEvent(new Event("focus", { bubbles: true }));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur", { bubbles: true }));
}

/**
 * Sets a select element's value.
 */
function setSelectValue(el, value) {
  // Try matching by value first, then by text
  let found = false;
  for (const option of el.options) {
    if (option.value === value || option.textContent.trim().toLowerCase() === value.toLowerCase()) {
      el.value = option.value;
      found = true;
      break;
    }
  }

  if (!found) {
    // Fuzzy match — find closest option text
    const lowerValue = value.toLowerCase();
    for (const option of el.options) {
      if (option.textContent.trim().toLowerCase().includes(lowerValue)) {
        el.value = option.value;
        break;
      }
    }
  }

  el.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Sets a checkbox or radio button.
 */
function setCheckboxRadio(el, value) {
  const shouldCheck =
    value === true || value === "true" || value === "on" || value === el.value;
  if (el.checked !== shouldCheck) {
    el.checked = shouldCheck;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("click", { bubbles: true }));
  }
}

/**
 * Observes form submission and notifies service worker.
 */
function observeFormSubmissions() {
  document.addEventListener(
    "submit",
    (e) => {
      const form = e.target;
      if (form && form.tagName === "FORM") {
        chrome.runtime.sendMessage({
          type: "SUBMIT_COMPLETE",
          payload: {
            url: window.location.href,
            formAction: form.action || window.location.href,
            method: form.method || "GET",
          },
        });
      }
    },
    true
  );

  // Also intercept fetch/XHR submissions (common in SPAs)
  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    const url = typeof args[0] === "string" ? args[0] : args[0]?.url;
    const method = args[1]?.method || "GET";

    // Detect likely application submission endpoints
    if (
      method.toUpperCase() === "POST" &&
      url &&
      (url.includes("apply") ||
        url.includes("submit") ||
        url.includes("application"))
    ) {
      originalFetch.apply(this, args).then((response) => {
        chrome.runtime.sendMessage({
          type: "SUBMIT_COMPLETE",
          payload: {
            url,
            method,
            status: response.status,
            ok: response.ok,
          },
        });
      });
    }

    return originalFetch.apply(this, args);
  };
}

// Start observing when content script loads
observeFormSubmissions();
