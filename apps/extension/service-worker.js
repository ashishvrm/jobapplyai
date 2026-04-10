/**
 * Service Worker — Chrome Extension background script.
 * Handles messages between content script, side panel, and popup.
 *
 * Message types:
 * - APPLY_JOB: Triggered from web app or popup. Opens career page + side panel.
 * - FIELDS_DETECTED: Content script found form fields on the page.
 * - FORM_FILLED: Content script filled in form values.
 * - SUBMIT_COMPLETE: Content script detected form submission.
 * - GET_AUTH: Returns stored auth token.
 * - SET_AUTH: Stores auth token from web app.
 */

// Open side panel when extension icon is clicked
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {
    // sidePanel API may not be available in older Chrome
  });

// Listen for messages from content script, popup, and side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case "APPLY_JOB":
      handleApplyJob(message.payload).then(sendResponse);
      return true; // async response

    case "FIELDS_DETECTED":
      // Forward to side panel
      forwardToSidePanel({
        type: "FIELDS_DETECTED",
        payload: message.payload,
        tabId: sender.tab?.id,
      });
      sendResponse({ ok: true });
      break;

    case "FORM_FILLED":
      // Forward to side panel
      forwardToSidePanel({
        type: "FORM_FILLED",
        payload: message.payload,
        tabId: sender.tab?.id,
      });
      sendResponse({ ok: true });
      break;

    case "SUBMIT_COMPLETE":
      // Forward to side panel for logging
      forwardToSidePanel({
        type: "SUBMIT_COMPLETE",
        payload: message.payload,
        tabId: sender.tab?.id,
      });
      sendResponse({ ok: true });
      break;

    case "GET_AUTH":
      chrome.storage.local.get(["auth"], (result) => {
        sendResponse(result.auth ?? null);
      });
      return true; // async

    case "SET_AUTH":
      chrome.storage.local.set({ auth: message.payload }, () => {
        sendResponse({ ok: true });
      });
      return true; // async

    case "CLEAR_AUTH":
      chrome.storage.local.remove("auth", () => {
        sendResponse({ ok: true });
      });
      return true; // async

    case "DETECT_FIELDS":
      // Forward request to content script on active tab
      detectFieldsOnActiveTab(message.tabId).then(sendResponse);
      return true; // async

    case "FILL_FORM":
      // Forward fill request to content script
      fillFormOnTab(message.tabId, message.payload).then(sendResponse);
      return true; // async

    default:
      sendResponse({ error: "Unknown message type" });
  }
});

/**
 * Handles APPLY_JOB: opens the career page in a new tab and opens side panel.
 */
async function handleApplyJob(payload) {
  const { apply_url, job_id, tailored_resume_id } = payload;

  // Store current job context for side panel
  await chrome.storage.session.set({
    currentJob: { job_id, tailored_resume_id, apply_url },
  });

  // Open the career page
  const tab = await chrome.tabs.create({ url: apply_url, active: true });

  // Open side panel for this tab
  try {
    await chrome.sidePanel.open({ tabId: tab.id });
  } catch {
    // Fallback: panel may already be open
  }

  return { ok: true, tabId: tab.id };
}

/**
 * Forward a message to the side panel via connected ports or runtime messaging.
 */
function forwardToSidePanel(message) {
  chrome.runtime.sendMessage(message).catch(() => {
    // Side panel may not be listening yet
  });
}

/**
 * Tell content script on a specific tab to detect form fields.
 */
async function detectFieldsOnActiveTab(tabId) {
  try {
    const results = await chrome.tabs.sendMessage(tabId, {
      type: "DETECT_FIELDS",
    });
    return results;
  } catch {
    return { error: "Could not communicate with page" };
  }
}

/**
 * Tell content script on a specific tab to fill form fields.
 */
async function fillFormOnTab(tabId, fieldMappings) {
  try {
    const results = await chrome.tabs.sendMessage(tabId, {
      type: "FILL_FORM",
      payload: fieldMappings,
    });
    return results;
  } catch {
    return { error: "Could not communicate with page" };
  }
}
