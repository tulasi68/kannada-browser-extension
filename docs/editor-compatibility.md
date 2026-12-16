# Editor compatibility log — Tirulu

Use this file to record real-editor pilot results before claiming support in the Chrome Web Store listing or marketing copy.

**Rule:** an editor is **Supported** only after a logged pilot with the checklist below. Until then, treat it as **Untested** or **Broken**.

## Baseline fixture (always pass before a pilot)

Local fixture: `test-editor.html` served over `http://localhost`.

| Check | Expected |
|-------|----------|
| Text input / textarea / contenteditable | Known vocabulary form (e.g. ಕ್ಷೀರ) gets blue dotted underline |
| Ordinary page paragraph | No underline |
| Click underline | Panel shows recorded alternatives |
| Choose alternative | Only that word is replaced |
| Password / sensitive field | Never scanned |
| Disable site | Underlines stop after reload |

## Pilot checklist (copy per target)

```text
Site / product:
URL:
Date:
Browser + version:
Tirulu version:
Tester:

Editor type: [ ] input  [ ] textarea  [ ] contenteditable  [ ] framework (name: ____)
IME: [ ] OS Kannada  [ ] Nudi  [ ] Baraha  [ ] other: ____

Results:
[ ] Underlines appear on exact vocabulary forms
[ ] No underlines on ordinary non-editable text
[ ] Panel opens on click
[ ] Replacement is explicit and single-word only
[ ] Cursor / selection usable after replace
[ ] Undo works (Ctrl/Cmd+Z)
[ ] IME composition not broken
[ ] Paste of Kannada text behaves correctly
[ ] Mixed Kannada + English lines OK
[ ] Scroll / resize does not leave orphan marks
[ ] Sensitive fields ignored

Verdict: [ ] Supported  [ ] Partial  [ ] Broken  [ ] Untested
Notes / screenshots:
Follow-ups:
```

## Known targets

| Environment | Status | Last tested | Notes |
|-------------|--------|-------------|-------|
| `test-editor.html` (plain input/textarea/contenteditable) | Supported (fixture) | — | Required regression surface |
| Generic public websites with native text fields | Pilot | — | Enable per site |
| Google Docs | Untested / not claimed | — | Canvas / custom model; needs adapter |
| Notion | Untested | — | |
| WordPress / CMS admin editors | Untested | — | Often complex contenteditable |
| Newsroom CMS (name: ____) | Untested | — | Primary institutional pilot candidate |

## Status definitions

- **Supported** — checklist passed; safe to mention in pilot notes for that environment only.
- **Partial** — works with documented limits (e.g. no multi-line contenteditable).
- **Broken** — corrupts editor, loses undo, or fails silently; do not enable for users.
- **Untested** — must not be advertised as working.

## After a successful pilot

1. Update the table above.
2. Link screenshots or a short note in the pull request.
3. Only then consider expanding Store listing language for that class of editor.
