# ChatGPT Bulk Delete

A Chrome extension (Manifest V3) that adds checkboxes to the ChatGPT sidebar so you can delete multiple chats at once. Available on the [Chrome Web Store](https://chromewebstore.google.com/detail/chatgpt-bulk-delete/dkjdbcnococaegkkemapbipcclboghak).

![Checked chats in the ChatGPT sidebar with the floating selection panel open](screenshot.png)

## How it works

- A checkbox appears next to every conversation in the sidebar. The checkbox is appended inside the chat link (absolutely positioned, with `appearance: auto !important` to defeat ChatGPT's CSS reset that hides native checkboxes) and clicking it never opens the chat.
- A floating panel (bottom-left, above the profile area) shows **Select all visible**, **Clear**, a selection counter, and a **Delete selected** button. Drag it anywhere — the position is remembered.
- Deletion calls ChatGPT's own backend endpoint (`DELETE /backend-api/conversation/id/{id}`) with your session token — the same request the UI's Delete menu sends, just in bulk, with a 500 ms gap between requests to stay under rate limits.

## Install

**From the [Chrome Web Store](https://chromewebstore.google.com/detail/chatgpt-bulk-delete/dkjdbcnococaegkkemapbipcclboghak)** (recommended): click **Add to Chrome** and you're done.

**From source (Chrome / Edge / Brave):**

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select this folder
4. Open [chatgpt.com](https://chatgpt.com) (make sure you're logged in)

## Structure

```
chatgpt-bulk-cleaner/
├── manifest.json   # Extension manifest (MV3): name, version, icons, content-script matches
├── content.js      # Checkbox injection, floating panel, and bulk-delete API calls
├── icon*.png       # 16/48/128 px icons (extensions page + store listing)
├── screenshot.png  # Extension in action, embedded above
├── CHANGELOG.md    # Keep a Changelog history
└── README.md       # This file
```

## Usage

1. Check the chats you want to remove (or use **Select all visible**)
2. Click **Delete selected**
3. Chats are deleted one by one and removed from the sidebar as they go

## Notes

- Works only while logged in to ChatGPT in the same browser profile.
- No permissions beyond the content script are required; all requests are same-origin.
- ChatGPT ships UI changes frequently. If checkboxes stop appearing, the sidebar link pattern (`nav a[href*="/c/"]`) in `content.js` likely needs updating.
