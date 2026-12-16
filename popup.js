const status = document.getElementById("status");
const enableButton = document.getElementById("enable-site");
const disableButton = document.getElementById("disable-site");
async function activeHttpTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url) throw new Error("Open a normal website first.");
  const url = new URL(tab.url);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Tirulu can run only on http:// and https:// websites.");
  return { tab, originPattern: url.origin + "/*", host: url.host };
}
async function refresh() {
  try {
    const { originPattern } = await activeHttpTab();
    const granted = await chrome.permissions.contains({ origins: [originPattern] });
    enableButton.disabled = granted; disableButton.disabled = !granted;
    status.textContent = granted ? "ಈ ತಾಣದಲ್ಲಿ ತಿರುಳು ಸಕ್ರಿಯವಾಗಿದೆ" : "ಈ ತಾಣಕ್ಕೆ ತಿರುಳು ಇನ್ನೂ ಅನುಮತಿ ಪಡೆದಿಲ್ಲ";
  } catch (error) { enableButton.disabled = true; disableButton.disabled = true; status.textContent = error.message; }
}
enableButton.addEventListener("click", async () => {
  try {
    const { tab, originPattern, host } = await activeHttpTab();
    if (!await chrome.permissions.request({ origins: [originPattern] })) { status.textContent = "ಅನುಮತಿ ನೀಡಲಾಗಿಲ್ಲ."; return; }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["trie_converter.js", "morphology-engine.js", "studio/proofreader.js", "content.js"] });
    status.textContent = host + " ನಲ್ಲಿ ತಿರುಳು ಸಕ್ರಿಯವಾಗಿದೆ. ಈಗ ಪುಟವನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ.";
    await refresh();
  } catch (error) { status.textContent = "ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಲಿಲ್ಲ: " + error.message; }
});
disableButton.addEventListener("click", async () => {
  try {
    const { tab, originPattern, host } = await activeHttpTab();
    try { await chrome.tabs.sendMessage(tab.id, { type: "TIRULU_DISABLE" }); } catch {}
    await chrome.permissions.remove({ origins: [originPattern] });
    status.textContent = host + " ನಲ್ಲಿ ತಿರುಳು ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಈಗ ಪುಟವನ್ನು ಮರುಲೋಡ್ ಮಾಡಿ.";
    await refresh();
  } catch (error) { status.textContent = "ನಿಲ್ಲಿಸಲಾಗಲಿಲ್ಲ: " + error.message; }
});
refresh();
