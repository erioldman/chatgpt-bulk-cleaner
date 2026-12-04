# Changelog

All notable changes to this ChatGPT bulk-delete extension will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Published on the Chrome Web Store ([listing](https://chromewebstore.google.com/detail/chatgpt-bulk-delete/dkjdbcnococaegkkemapbipcclboghak)); README now links the listing with a one-click store install option.
- Extension screenshot (`screenshot.png`) embedded at the top of the README.

## [0.1.0] - 2026-12-01

### Added

- Chrome MV3 extension that adds a checkbox to every conversation in the ChatGPT sidebar (`manifest.json`, `content.js`), appended inside the chat link with `appearance: auto !important` to defeat ChatGPT's CSS reset and `stopPropagation` click handling so selecting never opens the chat.
- Floating draggable panel (bottom-left above the profile area, position remembered via `localStorage`) with **Select all visible**, **Clear**, a selection counter, and **Delete selected**.
- Bulk deletion through ChatGPT's own backend (`DELETE /backend-api/conversation/id/{id}?delete_generated_artifacts=true&delete_uploaded_artifacts=true`) using the session token from `/api/auth/session`, with 500 ms request pacing, 401 token refresh, legacy-endpoint fallback, and 404 "already deleted" treated as success.
- MutationObserver-driven rescans (childList + `href` attribute changes) so React-re-rendered rows keep their checkboxes and rows reused for another chat get a fresh, unchecked one.
- 16/48/128 px PNG icons (procedurally generated sweeper motif) wired into the manifest for the extensions page and store listing.
- README with install (Load unpacked), usage, structure, and maintenance notes.
