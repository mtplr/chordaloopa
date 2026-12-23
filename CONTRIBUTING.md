# Contributing

Bug reports and pull requests are welcome, in English or Italian.

- No build step and no npm dependencies: plain ES modules served as static files.
- `theory/`, `engine/`, `generator/`, `midi/` and `storage/` stay pure (no Tone.js, no DOM).
- Toasts are for the essentials only (errors, save, delete, add, rename, import, export, copy, new version), not for what is already visible on screen.
- A new file served by the app goes into `APP_SHELL` in `sw.js`; bump `CACHE_VERSION` on each release.
- Run `npm test` before opening a pull request. For audio changes, also try Play and an export in the browser.
- Only add samples or libraries whose license allows redistribution, and list them in `vendor/LICENSES.md`.
