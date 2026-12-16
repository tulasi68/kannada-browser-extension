# Chrome Web Store listing draft — Tirulu (ತಿರುಳು)

Use this text when submitting the extension. Keep claims conservative: supported plain editors only; no Google Docs claim until tested.

## Basic information

- **Name:** Tirulu (ತಿರುಳು) – Kannada Writing Assistant
- **Short description (≤132 chars):** Optional native-Kannada vocabulary alternatives and reviewed spelling checks in supported browser editors.
- **Category:** Productivity
- **Language:** English + Kannada

## Detailed description

Tirulu (ತಿರುಳು) helps you write in Kannada with optional native (Accha) vocabulary alternatives drawn from the curated KannadaWords lexicon.

How it works:
1. Open a normal website and click the Tirulu icon.
2. Choose “Enable on this site” and approve access for that site only.
3. In supported text fields, words that have recorded alternatives get a subtle blue dotted underline.
4. Click an underlined word, review the alternatives and notes, and choose one only if you want to replace that word.

What Tirulu is:
- A word-level vocabulary assistant (optional alternatives, not automatic rewriting)
- Local matching — editor text is not sent to a server for dictionary lookups
- Explicit per-site activation

What Tirulu is not:
- Not a full grammar checker (grammar rules start empty until editorially approved)
- Not an automatic paragraph rewriter
- Not claimed to work inside Google Docs, canvas editors, or every CMS until individually tested

Privacy: password, payment, and one-time-code fields are skipped. See PRIVACY.md in the source repository.

Vocabulary source of truth: https://github.com/tulasi68/Kannadawords  
Live vocabulary app: https://kannadawords.vercel.app/

## Single-purpose description

Helps writers optionally replace selected Kannada words with curated native-Kannada alternatives inside supported browser text fields.

## Permission justifications

- **activeTab / scripting:** Inject the writing assistant only after the user enables Tirulu on the current site.
- **Optional host permissions:** Limited to sites the user explicitly enables; required to underline and assist inside that site’s editors.

## Screenshots checklist (produce before submit)

1. Popup: enable/disable on a site, Kannada UI text visible.
2. Textarea with blue dotted underline on a known vocabulary word (e.g. ಕ್ಷೀರ).
3. Suggestion panel open with alternatives and the privacy note.
4. Spelling wavy underline example only if a reviewed pair is present.
5. Ordinary webpage paragraph **without** underlines (proof that only editors are scanned).

Recommended size: 1280×800 or 640×400 PNG.

## Store assets

- Icon 128×128 (see `icons/icon128.png`)
- Small promo tile 440×280 (optional for first submit)
- Marquee 1400×560 (optional)

## Packaging

```bash
npm run package
```

Upload the generated zip from `dist/tirulu-extension.zip`. Do not include `.git`, tests, or the large CSV.
