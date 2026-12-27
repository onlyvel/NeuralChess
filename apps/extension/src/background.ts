declare const chrome: any;

type RuntimeMessage = { type: "GET_STATUS" };

const api = chrome;

api.runtime.onInstalled.addListener(() => {
  api.storage.local.get(
    ["engineEnabled", "autopilotEnabled", "learningEnabled"],
    (stored: Record<string, unknown>) => {
      const defaults = {
        engineEnabled: false,
        autopilotEnabled: false,
        learningEnabled: false
      };
      const missing = Object.fromEntries(
        Object.entries(defaults).filter(([key]) => stored[key] === undefined)
      );
      if (Object.keys(missing).length > 0) {
        api.storage.local.set(missing);
      }
    }
  );
});

api.runtime.onMessage.addListener(
  (message: RuntimeMessage, _sender: unknown, sendResponse: (value: unknown) => void) => {
    if (message?.type === "GET_STATUS") {
      api.storage.local.get(
        ["engineEnabled", "autopilotEnabled", "learningEnabled"],
        (stored: Record<string, unknown>) => {
          sendResponse({
            ready: false,
            phase: "extension-shell",
            engineEnabled: stored.engineEnabled === true,
            autopilotEnabled: stored.autopilotEnabled === true,
            learningEnabled: stored.learningEnabled === true
          });
        }
      );
      return true;
    }
    return false;
  }
);
