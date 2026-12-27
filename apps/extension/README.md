# Firefox Extension

The extension currently builds for Firefox only.

## Structure

- `src/background.ts`: background message handler and default local preferences.
- `ui/popup.html`: extension popup.
- `ui/options.html`: settings page.
- `ui/src/popup.ts`: popup state and settings actions.
- `ui/src/options.ts`: settings-page state.
- `ui/src/styles.css`: shared styling.
- `vite.config.mjs`: build inputs.
- `scripts/build.mjs`: emits the Firefox Manifest V3 package.

## Build and release

Run `npm run build` to generate `dist/firefox`. Successful CI runs on `main` publish the packaged extension ZIP to the rolling [GitHub Release](https://github.com/onlyvel/NeuralChess/releases).

The current shell does not inject scripts into chess websites. Website integrations will be implemented separately with explicit site support and fair-play restrictions.
