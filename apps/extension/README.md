# Browser Extension

Phase 1 provides the cross-browser extension shell.

## Structure

- `src/background.ts`: background message handler and default local preferences.
- `ui/popup.html`: extension popup.
- `ui/options.html`: settings page.
- `ui/src/popup.ts`: popup state and settings actions.
- `ui/src/options.ts`: settings-page state.
- `ui/src/styles.css`: shared styling.
- `vite.config.mjs`: shared build inputs.
- `scripts/build.mjs`: emits browser-specific Manifest V3 packages.

## Build targets

- Chrome: MV3 service worker background.
- Firefox: MV3 background scripts and Gecko extension ID.

The current shell does not inject scripts into chess websites. Website integrations will be implemented separately with explicit site support and fair-play restrictions.
