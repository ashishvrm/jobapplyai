/**
 * Popup — Shows login status and quick links to the web dashboard.
 */

const APP_URL = "http://localhost:3000"; // Updated in production

// DOM refs
const statusEl = document.getElementById("status");
const statusText = document.getElementById("status-text");
const userInfo = document.getElementById("user-info");
const userName = document.getElementById("user-name");
const userEmail = document.getElementById("user-email");
const loginPrompt = document.getElementById("login-prompt");
const loggedInSection = document.getElementById("logged-in-section");
const btnLogin = document.getElementById("btn-login");
const btnLogout = document.getElementById("btn-logout");
const linkDashboard = document.getElementById("link-dashboard");
const linkJobs = document.getElementById("link-jobs");
const linkApplications = document.getElementById("link-applications");
const linkProfile = document.getElementById("link-profile");

// --- Init ---

async function init() {
  const auth = await getAuth();

  if (auth?.access_token && auth?.user) {
    showLoggedIn(auth.user);
  } else {
    // Try fetching from web app (user may be logged in via cookies)
    await tryFetchAuth();
  }
}

async function tryFetchAuth() {
  try {
    const res = await fetch(`${APP_URL}/api/extension/auth`, {
      credentials: "include",
    });

    if (res.ok) {
      const data = await res.json();
      await setAuth(data);
      showLoggedIn(data.user);
    } else {
      showLoggedOut();
    }
  } catch {
    showLoggedOut();
  }
}

function showLoggedIn(user) {
  statusEl.className = "status connected";
  statusText.textContent = "Connected";
  userInfo.style.display = "block";
  userName.textContent = user.full_name || "User";
  userEmail.textContent = user.email || "";
  loginPrompt.style.display = "none";
  loggedInSection.style.display = "block";
}

function showLoggedOut() {
  statusEl.className = "status disconnected";
  statusText.textContent = "Not connected";
  userInfo.style.display = "none";
  loginPrompt.style.display = "block";
  loggedInSection.style.display = "none";
}

// --- Auth helpers ---

function getAuth() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "GET_AUTH" }, resolve);
  });
}

function setAuth(data) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "SET_AUTH", payload: data }, resolve);
  });
}

function clearAuth() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: "CLEAR_AUTH" }, resolve);
  });
}

// --- Event listeners ---

btnLogin.addEventListener("click", () => {
  chrome.tabs.create({ url: `${APP_URL}/login` });
  window.close();
});

btnLogout.addEventListener("click", async () => {
  await clearAuth();
  showLoggedOut();
});

linkDashboard.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `${APP_URL}/dashboard` });
  window.close();
});

linkJobs.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `${APP_URL}/dashboard/jobs` });
  window.close();
});

linkApplications.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `${APP_URL}/dashboard/applications` });
  window.close();
});

linkProfile.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: `${APP_URL}/dashboard/profile` });
  window.close();
});

// Start
init();
