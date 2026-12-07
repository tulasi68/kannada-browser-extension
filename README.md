# KannadaWords Browser Writing Assistant

A companion Chrome desktop extension for the [KannadaWords application](https://kannadawords.vercel.app/).

**Repository:** https://github.com/tulasi68/kannada-browser-extension  
**Vocabulary source of truth:** https://github.com/tulasi68/Kannadawords

## Purpose

This is a **word-level Kannada writing assistant**. Select a Kannada word in a supported editor to see the native-Kannada alternatives recorded for that exact form in the curated KannadaWords vocabulary.

It is not a grammar checker, spellchecker, automatic converter, AI paraphraser or full-sentence rewriting tool.

## How it differs from KannadaWords

| Project | Responsibility |
|---|---|
| [Kannadawords](https://github.com/tulasi68/Kannadawords) | Main vocabulary application, curated word records, meanings, alternatives, evidence and editorial review; includes its existing full-passage rewrite feature |
| This repository | Chrome integration: recognise an explicitly selected exact word, display recorded alternatives, and apply only the alternative the writer chooses |

The main KannadaWords repository remains the source of truth. This extension bundles a local, versioned copy of its vocabulary for fast, private matching.

## Writer workflow

1. Open a supported editor in desktop Chrome and write or paste Kannada text.
2. Select one complete word that appears in the curated vocabulary.
3. Choose **ಪದ ಪರ್ಯಾಯಗಳು**.
4. Review the recorded alternatives and any usage notes.
5. Click one alternative to replace only the selected text, or dismiss the panel.

Nothing is changed automatically. Ordinary webpage text is not scanned, underlined or rewritten. Unknown words and forms that are not exact vocabulary entries are left alone. The extension does not strip suffixes or manufacture inflected alternatives.

When a vocabulary entry is marked ambiguous, its recorded choices are presented as choices. The extension does not decide which one is correct.

## Current implementation

The feature/word-level-writing-assistant development branch contains the first implementation of the agreed word-level workflow:

- Chrome Manifest V3.
- Local loading of the bundled KannadaWords vocabulary and shards.
- Exact-form lookup only; no suffix heuristics.
- Selection support for ordinary text inputs, textareas and compatible contenteditable editors.
- A small in-page action and alternatives panel, isolated in a Shadow DOM.
- Explicit replacement only after the writer clicks an alternative.
- Input events are dispatched so editor frameworks can observe a replacement.
- A simple extension toggle; no page-wide conversion mode.

The initial implementation has not yet been certified against particular newsroom or government editors. Editor frameworks differ, and some may require dedicated adapters. Complex editors such as Google Docs, canvas-based editors, embedded frames and custom newsroom CMS interfaces are not assumed to work until individually tested.

## Matching and vocabulary rules

- Match only the exact selected form in the bundled vocabulary.
- Display only the primary and alternative values supplied by the source dataset.
- Preserve ambiguity flags and usage notes.
- Do not infer a root from a suffixed form.
- Do not invent a replacement when no exact source entry exists.
- Keep matching local in the browser; ordinary editor text is not sent to a server.

Changes to vocabulary content, meanings, candidate alternatives or linguistic evidence belong in [tulasi68/Kannadawords](https://github.com/tulasi68/Kannadawords). Browser integration, editor adapters, selection handling and replacement behaviour belong here.

## Development and testing

Requirements: Node.js 20 or newer.

```sh
npm run build:vocabulary
npm test
```

The vocabulary build fetches MergedMasterCopy_10000.csv from the canonical Kannadawords repository (default ref: main) and regenerates the local index and shards. It records the source blob SHA in vocabulary.json.

To build from a specific branch or tag:

```sh
KANNADAWORDS_REF=main npm run build:vocabulary
```

The extension does not contact the Kannadawords website at runtime for ordinary word matching.

## Install locally and run the test page

1. Use desktop Google Chrome.
2. Open chrome://extensions.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Choose this repository's root folder.
6. In the extension details, enable **Allow access to file URLs** for the local test fixture.
7. Open test-editor.html from the downloaded repository in Chrome.

The test page contains a text input, textarea, contenteditable field and ordinary webpage paragraph. Select the complete word **ಕ್ಷೀರ** in each editor. The **ಪದ ಪರ್ಯಾಯಗಳು** action should appear and offer **ಹಾಲು**. The ordinary paragraph must remain unchanged and must not show the action. This fixture checks basic browser behaviour; it is not a substitute for testing real target editors.

## Project roadmap

1. Validate exact selection and replacement in a plain HTML textarea and a contenteditable editor.
2. Pilot one or two real editor environments used by the intended writers.
3. Test Kannada IME composition, paste, mixed Kannada/English text, punctuation, cursor/selection behaviour, formatting, undo/redo and framework-controlled inputs.
4. Add editor-specific adapters only where the pilot demonstrates they are needed.
5. Treat Microsoft Word as a separate future add-in using the same vocabulary contract.

## Main files

- manifest.json — Chrome Manifest V3 configuration.
- content.js — editor selection, suggestion UI and explicit replacement.
- trie_converter.js — exact vocabulary lookup.
- vocabulary.json and vocabulary-*.json — local vocabulary index and shards.
- build-vocabulary.mjs — reproducible vocabulary build from KannadaWords.
- tests/extension.test.cjs — vocabulary and matching regression tests.
- popup.html / popup.js — extension enable/disable control.
- morphology-rules.json — currently empty approval gate for any future reviewed morphology.

## Compatibility and privacy

This is a Chrome desktop pilot, not a universal editor plugin. The extension does not upload page contents or call an AI rewriting service. It works from the locally bundled vocabulary and only replaces text after an explicit writer action.
