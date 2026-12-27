import "./styles.css";

declare const chrome: any;

const learningToggle = document.querySelector<HTMLInputElement>("#learning-toggle");
const saveStatus = document.querySelector<HTMLElement>("#save-status");

chrome.storage.local.get(["learningEnabled"], (stored: Record<string, unknown>) => {
  if (learningToggle) learningToggle.checked = stored.learningEnabled === true;
});

learningToggle?.addEventListener("change", () => {
  chrome.storage.local.set({ learningEnabled: learningToggle.checked }, () => {
    if (saveStatus) saveStatus.textContent = "Preference saved locally.";
  });
});
