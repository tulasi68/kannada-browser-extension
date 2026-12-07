const enabledInput = document.getElementById("enabled");
const status = document.getElementById("status");

chrome.storage.local.get({ isEnabled: true }, settings => {
  enabledInput.checked = settings.isEnabled !== false;
});

enabledInput.addEventListener("change", () => {
  chrome.storage.local.set({ isEnabled: enabledInput.checked }, () => {
    status.textContent = enabledInput.checked ? "ಬರಹದ ನೆರವು ಸಕ್ರಿಯವಾಗಿದೆ" : "ಬರಹದ ನೆರವು ನಿಲ್ಲಿಸಲಾಗಿದೆ";
  });
});
