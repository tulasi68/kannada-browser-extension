# ತಿರುಳು (Tirulu) — Kannada Writing Workspace

**Product name:** ತಿರುಳು (Tirulu)  
**Tagline:** ನಿಮ್ಮ ನುಡಿಗೆ ಕನ್ನಡದ ತಿರುಳು  
**Descriptor:** ಅಚ್ಚ ಕನ್ನಡ ಬರಹಮನೆ

ತಿರುಳು is a Kannada writing workspace: a growing set of tools to help people write, review and express themselves in Kannada. Its identity is positive and language-centred: bringing the depth and expressive resources of Kannada into everyday writing.

The name **ತಿರುಳು** conveys essence, substance and the essential heart of something. The tagline **ನಿಮ್ಮ ನುಡಿಗೆ ಕನ್ನಡದ ತಿರುಳು** expresses the product's purpose: helping bring Kannada's own richness into the writer's words.

The name is intended to work consistently across the browser extension, the standalone Studio, newsroom desktop workflows and possible institutional editions.

Tirulu builds on the curated vocabulary maintained by the [KannadaWords application](https://kannadawords.vercel.app/).

**Repository:** https://github.com/tulasi68/kannada-browser-extension  
**Vocabulary source of truth:** https://github.com/tulasi68/Kannadawords

## Purpose

This is a **word-level Kannada writing assistant**. While you write or paste Kannada text into a supported editor, the extension identifies exact words in the curated KannadaWords vocabulary that have alternatives and marks them with a subtle blue dotted underline. This is an optional vocabulary prompt, not a spelling-error warning: the original Kannada word may already be correct.

Click an underlined word to view its recorded native-Kannada alternatives and usage notes. Choose an alternative to replace only that word.

It is not a grammar checker, spellchecker, automatic converter, AI paraphraser or full-sentence rewriting tool.

## How it differs from KannadaWords

| Project | Responsibility |
|---|---|
| [Kannadawords](https://kannadawords.vercel.app/) | Main vocabulary application, curated word records, meanings, alternatives, evidence and editorial review; includes its existing full-passage rewrite feature |
| This repository | Browser integration: underline exact vocabulary forms inside supported editors, show recorded alternatives on click, and apply only the alternative the writer chooses |

The main KannadaWords repository remains the source of truth. This extension bundles a local, versioned copy of its vocabulary for fast, private matching. The KannadaWords application is not modified by this extension work.

## Standalone Accha Kannada Studio (early preview)

The separate `studio/` directory contains a standalone Unicode Kannada writing workspace adapted from the Gemini-supplied editor. It reuses the exact vocabulary bundle already maintained by this repository and the canonical KannadaWords project; it does not import a second CSV dictionary.

To try it locally, serve the repository root over HTTP and open `/studio/`:

```sh
python -m http.server 8000
```

Then visit `http://localhost:8000/studio/`. The Studio accepts Unicode input from the system Kannada IME, Nudi or Baraha without intercepting their keystrokes. Built-in KGP synthesis and legacy Nudi/Baraha conversion remain disabled until their mappings are verified. This preview is separate from the browser extension and does not change its installation or behaviour.

## Writer workflow

1. Open a supported editor in the browser and write or paste Kannada text.
2. Words with exact entries and recorded alternatives are underlined automatically.
3. Click an underlined word.
4. Review the alternatives and any usage notes.
5. Click an alternative to replace only that word.

There is no need to select the word first or use a separate toolbar button. Nothing is changed automatically. Ordinary webpage text outside editable fields is not scanned, underlined or rewritten.

Unknown words and forms that are not exact vocabulary entries are left alone. The extension does not strip suffixes or manufacture inflected alternatives. When a vocabulary entry is marked ambiguous, its recorded choices are presented as choices; the extension does not decide which one is correct.

## Current implementation (7.5.1)

- Chrome Manifest V3 with optional per-site host permissions; Tirulu is not injected on every website.
- Explicit site activation from the extension popup; only the active website origin is granted access.
- Vocabulary is loaded by the extension service worker from packaged files and is not exposed as web-accessible resources.
- Separate spelling review driven only by exact, editorially reviewed correction pairs; spelling findings use a red wavy underline, while optional vocabulary alternatives use a blue dotted underline. Vocabulary similarity alone never marks a word as misspelled.
- Exact-form lookup only; no suffix heuristics.
- Automatic underlining in supported text inputs, textareas and contenteditable editors.
- Click an underline to open an alternatives panel.
- Explicit replacement only after the writer chooses an alternative.
- Ambiguity flags and usage notes are preserved.
- Matching is local in the browser; editor text is not sent to a server.
- Per-site enable/disable control.
- Sensitive password, payment-card, one-time-code and explicitly marked private fields are excluded from scanning.

The automatic underline experience is an initial editor pilot. Editor frameworks differ, and some may require dedicated adapters. Complex editors such as Google Docs, canvas-based editors, embedded frames and custom newsroom CMS interfaces are not assumed to work until individually tested. Text-control overlays depend on matching the editor's typography and layout; test them in the actual target editor before wider rollout.

## Matching and vocabulary rules

- Match only exact forms present in the bundled vocabulary.
- Display only primary and alternative values supplied by the source dataset.
- Preserve ambiguity flags and usage notes.
- Do not infer a root from a suffixed form.
- Do not invent a replacement when no exact source entry exists.
- Do not scan ordinary page paragraphs or rewrite text automatically.

Changes to vocabulary content, meanings, candidate alternatives or linguistic evidence belong in [tulasi68/Kannadawords](https://github.com/tulasi68/Kannadawords). Browser integration, editor adapters, highlighting, selection handling and replacement behaviour belong here.

## Development and testing

Requirements: Node.js 20 or newer.

```sh
npm run build:vocabulary
npm test
```

The vocabulary build fetches both master-vocabulary.json and newspaper-vocabulary.json from the canonical Kannadawords repository (default ref: main), merges their structured alternative arrays without lossy CSV parsing, and regenerates the local index and shards. It records both source blob SHAs in vocabulary.json. Newspaper entries still awaiting editorial review are visibly marked for writer review; the extension never replaces text automatically.

To build from a specific branch or tag:

```sh
KANNADAWORDS_REF=main npm run build:vocabulary
```

The extension does not contact the Kannadawords website at runtime for ordinary word matching. A GitHub Actions workflow checks the canonical vocabulary daily and commits refreshed local shards when the source changes. You can also run the sync manually from the Actions tab.

## Install locally and run the test page

1. Download the repository from GitHub using **Code → Download ZIP**, then extract the ZIP to a permanent folder on your laptop. Do not delete or move that folder after installation.
2. In Chrome, open `chrome://extensions`. In Microsoft Edge, open `edge://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** (Chrome/Edge) and select the extracted repository's top-level folder — the folder containing `manifest.json`.
5. Pin **Tirulu** from the browser's Extensions menu.
6. In the extracted repository folder, start a local test server with `python -m http.server 8000`.
7. Open `http://localhost:8000/test-editor.html`.
8. Click the Tirulu extension icon and choose **Enable on this site**. Approve the browser's site-access prompt. Tirulu will also work on future pages on that permitted site. To stop it, choose **Disable on this site**.

Tirulu supports `http://` and `https://` sites only; opening the fixture directly as a `file://` page will not work. The permission is scoped to the hostname (browser host-permission patterns do not distinguish ports).

The test page contains a text input, textarea, contenteditable field and ordinary webpage paragraph. The word **ಕ್ಷೀರ** should be underlined in the editable fields and offer **ಹಾಲು** when clicked. The ordinary paragraph must remain unchanged and must not be underlined. This fixture checks basic browser behaviour; it is not a substitute for testing real target editors.

## Project roadmap

1. Validate automatic highlighting and replacement in plain text inputs, textareas and contenteditable editors.
2. Pilot one or two real editor environments used by the intended writers.
3. Test Kannada IME composition, paste, mixed Kannada/English text, punctuation, cursor behaviour, formatting, undo/redo and framework-controlled inputs.
4. Add editor-specific adapters only where the pilot demonstrates they are needed.
5. Treat Microsoft Word and LibreOffice as separate future integrations using the same vocabulary contract.

## Main files

- manifest.json — Chrome Manifest V3 configuration (loads the shared proofreader from `studio/proofreader.js`).
- content.js — editor detection, inline underlining, alternatives panel and explicit replacement.
- trie_converter.js — exact vocabulary lookup.
- vocabulary.json and vocabulary-*.json — local vocabulary index and shards, synced from both canonical KannadaWords vocabulary datasets.
- studio/spelling-data.json — separately reviewed spelling corrections and protected common words; starts with no unverified correction pairs.
- .github/workflows/sync-vocabulary.yml — daily and manually triggered vocabulary sync.
- build-vocabulary.mjs — reproducible vocabulary build from KannadaWords.
- tests/extension.test.cjs — vocabulary and integration regression tests.
- popup.html / popup.js — explicit per-site permission and enable/disable controls.
- background.js — reads packaged vocabulary files and supplies them to the content script without exposing them to websites.
- morphology-rules.json — currently empty approval gate for any future reviewed morphology.

## Compatibility and privacy

This is an editor pilot, not a universal plugin for every writing application. Tirulu requests access only to the current website after the writer chooses **Enable on this site**. It uses optional `http://*/*` and `https://*/*` host patterns; it does not request access to browser-internal pages, local files or every website by default. It runs in the top frame only. Disabling a site removes that site's host permission; reload the page to fully unload the injected code.

Page text is processed locally and is not sent to a server. The extension service worker reads only the packaged vocabulary and morphology files and returns them to the extension content script; page text is never sent to the service worker. Vocabulary files are not declared as web-accessible resources. Password, payment-card, one-time-code and fields marked `data-private` or `data-sensitive` are excluded. The extension only replaces a word after the writer explicitly chooses an alternative.

---

## Commercial pilot packaging (v7.5.1+)

Gap-closure files for a controlled commercial pilot:

| File | Purpose |
|------|---------|
| [PRIVACY.md](PRIVACY.md) | Privacy policy suitable for Chrome Web Store |
| [STORE_LISTING.md](STORE_LISTING.md) | Draft Store listing, permission justifications, screenshot checklist |
| [COMMERCIAL_READINESS.md](COMMERCIAL_READINESS.md) | What is closed in-repo vs what still needs human action |

```sh
# Generate Store icons (requires Pillow)
npm run generate:icons

# Create upload zip (excludes tests, CSV, .git)
npm run package
# → dist/tirulu-extension.zip
```

Do not claim Google Docs or complex CMS support until those editors are piloted and documented.
