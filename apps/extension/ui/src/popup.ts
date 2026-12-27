import "./styles.css";

declare const chrome: any;

const engineStatus = document.querySelector<HTMLElement>("#engine-status");
const engineToggle = document.querySelector<HTMLInputElement>("#engine-toggle");
const autopilotToggle = document.querySelector<HTMLInputElement>("#autopilot-toggle");
const learningToggle = document.querySelector<HTMLInputElement>("#learning-toggle");
const openOptions = document.querySelector<HTMLButtonElement>("#open-options");
const openBoard = document.querySelector<HTMLButtonElement>("#open-board");

chrome.runtime.sendMessage({ type: "GET_STATUS" }, (status: {
  ready: boolean;
  engineEnabled: boolean;
  autopilotEnabled: boolean;
  learningEnabled: boolean;
} | undefined) => {
  if (chrome.runtime.lastError || !status) return;
  if (engineToggle) engineToggle.checked = status.engineEnabled;
  if (autopilotToggle) autopilotToggle.checked = status.autopilotEnabled;
  if (learningToggle) learningToggle.checked = status.learningEnabled;
  if (engineStatus) {
    engineStatus.textContent = status.ready ? "Engine ready" : "Engine not initialized";
  }
});

learningToggle?.addEventListener("change", () => {
  chrome.storage.local.set({ learningEnabled: learningToggle.checked });
});

openBoard?.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("board.html") });
});

openOptions?.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
