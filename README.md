# KannadaWords Browser Writing Assistant

A companion Chrome extension for the [KannadaWords application](https://kannadawords.vercel.app/).

**Repository:** https://github.com/tulasi68/kannada-browser-extension  
**Vocabulary source of truth:** https://github.com/tulasi68/Kannadawords

## Purpose

This project helps people write Kannada in supported browser editors by identifying words covered by the KannadaWords curated vocabulary and offering the native-Kannada alternatives recorded for those words.

It is a **word-level writing assistant**, not the KannadaWords website, not a grammar checker, not a general spellchecker, and not an automatic sentence or paragraph rewriter.

## How it is different from KannadaWords

The two repositories serve different purposes:

| Project | Responsibility |
|---|---|
| [Kannadawords](https://github.com/tulasi68/Kannadawords) | Main vocabulary application, curated word records, meanings, alternatives, evidence and editorial review; includes its existing full-passage “ಅಚ್ಚ ಕನ್ನಡದಲ್ಲಿ ಮರುಹೇಳಿ” feature |
| This repository | Browser integration for supported editors: detect relevant words, show vocabulary-backed alternatives, and apply a replacement only when the writer chooses it |

The extension must reuse the vocabulary and approved suggestion data from Kannadawords. It must not create a competing dictionary or independently invent replacements.

## Intended writer workflow

1. The writer types or pastes Kannada in a supported editor.
2. The extension identifies words that match the curated vocabulary.
3. It marks those words unobtrusively.
4. Selecting a marked word opens its available Kannada alternatives.
5. The writer chooses an alternative, or dismisses the suggestion.
6. Only the chosen word is replaced.

The extension must preserve the surrounding sentence, punctuation, formatting, cursor position and selection as reliably as the host editor allows. It must never rewrite a page or document automatically.

If an entry has multiple alternatives or uncertain editorial status, present the choices and relevant qualification; do not select an alternative arbitrarily. Do not invent replacements or infer new ones from suffix heuristics without an approved vocabulary rule.

## Initial scope

The first release is intentionally narrow:

- **Platform:** Chrome desktop, Manifest V3.
- **Initial editor types:** ordinary HTML text inputs, textareas and compatible contenteditable fields.
- **Pilot:** validate one or two real editor environments before expanding.
- **Next integration:** Microsoft Word is a separate planned add-in, not something this browser extension can edit directly.

Google Docs, canvas-based editors, complex newsroom CMS editors, native desktop applications and mobile apps are not automatically supported. Each needs its own compatibility assessment and tests. Do not claim support until tested.

## Vocabulary and matching rules

- The Kannadawords repository is the canonical source for vocabulary and editorial decisions.
- Build or consume a versioned vocabulary dataset from that source; record its source revision/build identifier.
- Preserve all approved alternatives and ambiguity information.
- Use exact curated forms initially. Inflectional matching must be conservative and backed by reviewed Kannada-specific rules.
- Do not use suffix guessing to manufacture suggestions.
- Do not treat every Kannada word as Sanskrit-derived merely because it resembles a source form.
- Keep unknown, ambiguous or unreviewed cases unchanged and let the writer decide.
- The extension's matching and suggestion output should be regression-tested against the live Kannadawords application and a curated Kannada test set.

## Privacy and safety

- Prefer local vocabulary matching; typing must not send text to a server.
- Do not upload whole pages or documents.
- Do not call an AI rewriting endpoint for ordinary word matches.
- Any future context-aware network request must be explicitly initiated or clearly opt-in, explain what text is sent, and transmit only the minimum necessary context.
- Never replace text without an explicit writer action.

## Current implementation status

This repository contains an existing Manifest V3 extension with bundled vocabulary, page-text conversion features and an experimental editor assistant. These existing capabilities are **not yet equivalent to the intended product described above**.

In particular:

- The current extension has page-wide text conversion behaviour. The intended writing assistant should be focused on editable writing areas; ordinary webpage content should not be silently transformed.
- The experimental editor assistant needs reliability work for editor compatibility, safe replacement, cursor/selection handling and formatting preservation.
- Existing matching and suffix-candidate behaviour must be checked against the canonical Kannadawords vocabulary and editorial status. Unapproved or guessed suggestions must not be offered as authoritative alternatives.
- Google Docs and other complex editors have not been certified.

Do not describe the extension as production-ready for all editors. The first milestone is a reliable, locally processed word-level assistant in one or two tested Chrome editor environments.

## Development priorities

1. Audit the current extension and identify page-wide conversion code versus editor-assistant code.
2. Make the editor assistant the clear primary experience; ensure page text outside editable fields is not modified by the writing-assistant workflow.
3. Align its vocabulary and alternatives with the canonical Kannadawords data.
4. Remove or disable speculative suffix-based suggestions unless backed by reviewed rules.
5. Make suggestions explicit and replacements limited to the selected word.
6. Test typing, paste, Kannada IME composition, punctuation, mixed Kannada/English text, cursor position, selection, undo/redo and formatting.
7. Pilot with one or two representative Chrome editors. Expand only after those tests pass.
8. Plan Microsoft Word as a separate integration using the same vocabulary contract.

## Build and test

Requirements: Node.js 20 or newer.

```sh
npm run build:vocabulary
npm test
```

The build fetches the canonical vocabulary source from the selected Kannadawords ref (default: `main`) and regenerates the local index and shards. Legacy `newwords.txt` is not merged into the active extension vocabulary. To build from another branch or tag:

```sh
KANNADAWORDS_REF=feature/editor-extension-v6 npm run build:vocabulary
```

This is a build-time fetch only. The extension makes no runtime request to Kannadawords for ordinary local matching.

## Install locally

1. Open `chrome://extensions` in desktop Chrome.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose this repository's root directory.

Installation does not imply compatibility with every website or editor. Test each target editor before relying on it.

## Main files

- `manifest.json` — browser extension manifest.
- `content.js` — content-script integration and editor handling.
- `trie_converter.js` — vocabulary matching and conversion logic.
- `vocabulary-import.js` — dictionary importer and normalization.
- `popup.html` / `popup.js` — extension controls and tester.
- `build-vocabulary.mjs` — reproducible vocabulary build.
- `vocabulary.json` and `vocabulary-*.json` — local vocabulary index and shards.
- `root-candidates.json` — inactive candidates for future review.
- `morphology-rules.json` — explicit morphology approval gate.

## Project boundary

Changes to vocabulary content, meanings, candidate alternatives or linguistic evidence belong in [tulasi68/Kannadawords](https://github.com/tulasi68/Kannadawords). Changes to Chrome integration, editor adapters, underlines, popovers and safe text replacement belong here.
