# Commercial readiness — gap closure status

This document tracks the gaps identified for commercial / pilot rollout of **KannadaWords** + **Tirulu**.

## Closed or mitigated in-repo

| Gap | Action |
|-----|--------|
| No privacy policy for Store | `PRIVACY.md` added |
| No Store listing copy | `STORE_LISTING.md` draft |
| Manifest missing icons / homepage | `manifest.json` updated with icons + homepage_url |
| No packaging path | `npm run package` + `scripts/package-extension.mjs` |
| Unclear pilot vs full product claims | README + Store copy tightened; complex editors not claimed |
| Morphology / grammar safety | Already gated (`approvedRootParadigms: []`); tests enforce empty approval |
| Vocabulary versioning | Already tracked via source blob SHAs in `vocabulary.json` |
| Editor pilot logging | `docs/editor-compatibility.md` template |
| Cross-repo pointer | KannadaWords `docs/TIRULU-PILOT.md` |

## Still requires human / product action

1. **Chrome Web Store account + submission** — publisher must submit the zip, pay registration fee if needed, pass review.
2. **Real-editor pilots** — fill in `docs/editor-compatibility.md` for each target site/CMS.
3. **Screenshots & promo graphics** — capture from a real browser session using the checklist in `STORE_LISTING.md`.
4. **Support channel** — decide public email or GitHub Discussions for pilot users.
5. **Pricing / freemium** — product decision (not code). Suggested: free local matching; paid AI rewrite limits later on KannadaWords.
6. **Editorial capacity** — ongoing lexicon review remains the long-term cost centre.
7. **Google Docs / complex editors** — out of scope until dedicated adapters exist and are logged as Supported.

## Acceptance criteria before public Store launch

- [ ] `npm test` green on main after vocabulary rebuild
- [ ] Privacy policy URL reachable (this file or hosted copy)
- [ ] Icons present at 16/32/48/128 (`npm run generate:icons`)
- [ ] Package zip installs via “Load unpacked” and via Store draft
- [ ] test-editor.html: ಕ್ಷೀರ underlines; body paragraph does not
- [ ] Sensitive fields (password) never underlined
- [ ] At least one real third-party site pilot logged in `docs/editor-compatibility.md`
- [ ] Store description matches actual behaviour (no Docs claim)

## Recommended pilot offer

- Free Chrome extension for invited writers
- Feedback form: false positives, missing high-frequency words, editor breakage
- Vocabulary sync already automated via GitHub Actions
