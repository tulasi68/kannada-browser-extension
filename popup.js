const status = document.getElementById("status");
const enableButton = document.getElementById("enable-site");
const disableButton = document.getElementById("disable-site");
const files = ["trie_converter.js", "morphology-engine.js", "studio/proofreader.js", "content.js"];
async function activeHttpTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url) throw new Error("Open a normal website first.");
  const url = new URL(tab.url);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Tirulu can run only on http:// and https:// websites.");
  return { tab, originPattern: url.protocol + "//" + url.hostname + "/*", host: url.host };
}
function scriptId(host) { return "tirulu_" + host.replace(/[^a-zA-Z0-9_-]/g, "_"); }
async function registerForSite(host, originPattern) {
  const id = scriptId(host);
  const definition = { id, matches: [originPattern], js: files, runAt: "document_idle", allFrames: false, persistAcrossSessions: true };
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (existing.length) await chrome.scripting.updateContentScripts([definition]);
  else await chrome.scripting.registerContentScripts([definition]);
}
async function refresh() {
  try {
    const { originPattern } = await activeHttpTab();
    const granted = await chrome.permissions.contains({ origins: [originPattern] });
    enableButton.disabled = false;
    disableButton.disabled = !granted;
    status.textContent = granted ? "ಈ ತಾಣಕ್ಕೆ ಅನುಮತಿ ಇದೆ. ತಿರುಳು ಸಕ್ರಿಯವಾಗಿದೆ." : "ಈ ತಾಣಕ್ಕೆ ತಿರುಳು ಇನ್ನೂ ಅನುಮತಿ ಪಡೆದಿಲ್ಲ";
  } catch (error) { enableButton.disabled = true; disableButton.disabled = true; status.textContent = error.message; }
}
enableButton.addEventListener("click", async () => {
  try {
    const { tab, originPattern, host } = await activeHttpTab();
    if (!await chrome.permissions.request({ origins: [originPattern] })) { status.textContent = "ಅನುಮತಿ ನೀಡಲಾಗಿಲ್ಲ."; return; }
    await registerForSite(host, originPattern);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
    status.textContent = host + " ನಲ್ಲಿ ತಿರುಳು ಸಕ್ರಿಯವಾಗಿದೆ. ಈ ತಾಣದ ಮುಂದಿನ ಪುಟಗಳಲ್ಲೂ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ.";
    await refresh();
  } catch (error) { status.textContent = "ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಲಿಲ್ಲ: " + error.message; }
});
disableButton.addEventListener("click", async () => {
  try {
    const { tab, originPattern, host } = await activeHttpTab();
    try { await chrome.tabs.sendMessage(tab.id, { type: "TIRULU_DISABLE" }); } catch {}
    await chrome.scripting.unregisterContentScripts({ ids: [scriptId(host)] }).catch(() => {});
    await chrome.permissions.remove({ origins: [originPattern] });
    status.textContent = host + " ನಲ್ಲಿ ತಿರುಳು ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಈಗ ತೆರೆದಿರುವ ಈ ತಾಣದ ಪುಟಗಳನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ.";
    await refresh();
  } catch (error) { status.textContent = "ನಿಲ್ಲಿಸಲಾಗಲಿಲ್ಲ: " + error.message; }
});
refresh();
