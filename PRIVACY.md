# Tirulu (ತಿರುಳು) — Privacy Policy

**Last updated:** 16 December 2026  
**Product:** Tirulu (ತಿರುಳು) – Kannada Writing Assistant (browser extension) and related Studio preview  
**Publisher contact:** repository owner of https://github.com/tulasi68/kannada-browser-extension

## Summary

Tirulu is designed so that **ordinary writing stays on your device**. Word matching uses a vocabulary packaged inside the extension. Page or editor text is **not** uploaded for dictionary lookups.

## What the extension does

- After you explicitly enable Tirulu on a website, it can scan **editable fields only** (text inputs, textareas, and supported contenteditable editors) on that site.
- It underlines exact vocabulary forms that have recorded native-Kannada alternatives, and may show separately reviewed spelling suggestions.
- Suggestions are applied **only when you choose** an alternative. Nothing is auto-replaced.
- Password, payment-card, one-time-code, and fields marked private/sensitive are excluded from scanning.

## Data the extension processes

| Data | Where it is processed | Sent to a server? |
|------|------------------------|-------------------|
| Text you type in enabled editors | Locally in the browser tab | **No** (for matching and underlining) |
| Packaged vocabulary / spelling rules | Extension service worker and content script | No (bundled with the extension) |
| Site enable/disable choice | Browser extension storage / registered content scripts | No |

The service worker reads only packaged vocabulary and morphology files and returns them to the extension’s own content script. **Page text is never sent to the service worker.**

## Permissions

- `activeTab` and `scripting` — inject the assistant into a page after you enable it.
- Optional host permissions (`http://*/*`, `https://*/*`) — requested **per site** when you choose “Enable on this site”. Tirulu is not injected on every website by default.
- No access is requested to browser-internal pages, local files, or unrelated origins.

Disabling a site removes that site’s host permission. Reload open pages on that site to fully unload injected code.

## What Tirulu does not do

- Does not sell personal data.
- Does not build advertising profiles from your writing.
- Does not transmit full documents in the background.
- Does not require an account for core local matching.

## Related products

- **KannadaWords** (https://kannadawords.vercel.app/) is a separate web application. If you use its full-passage rewrite feature, that flow may send the selected passage to a Cloudflare Worker endpoint operated for KannadaWords. That behaviour is explained in the KannadaWords product and is not the same as Tirulu’s local underline matching.
- The Studio preview in this repository processes text locally in the browser when served as a static page.

## Children

Tirulu is a general writing tool. It is not directed at children under 13. Do not use it to collect children’s personal information.

## Changes

Material changes to this policy will be reflected in this file and in the Chrome Web Store listing when the extension is published. Continued use after an update constitutes acceptance of the revised policy for new sessions.

## Contact

For privacy questions, open an issue on https://github.com/tulasi68/kannada-browser-extension or contact the repository owner through GitHub.
