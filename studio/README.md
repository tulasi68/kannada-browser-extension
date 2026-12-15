# ತಿರುಳು (Tirulu) — ಅಚ್ಚ ಕನ್ನಡ ಬರಹಮನೆ

**Tagline:** ನಿಮ್ಮ ನುಡಿಗೆ ಕನ್ನಡದ ತಿರುಳು

ತಿರುಳು (Tirulu) is the product name for this Kannada writing workspace. **ಅಚ್ಚ ಕನ್ನಡ ಬರಹಮನೆ** describes the Studio experience. The name and tagline are intended to remain consistent across the browser extension, Studio and future editions.

A standalone, offline-capable-in-use Kannada writing workspace built by adapting the editor interface and using the repository's existing KannadaWords browser vocabulary bundle.

## Run locally

Serve the repository root over HTTP (do not open the HTML with `file://`, because the browser fetches the local vocabulary files):

```sh
python -m http.server 8000
```

Open [http://localhost:8000/studio/](http://localhost:8000/studio/).

## Input compatibility

The editor accepts Unicode text from the operating system Kannada keyboard/IME, Nudi, or Baraha. Those external tools remain the sole owners of their keystrokes; this page does not hook or rewrite their keyboard input. Select the input source for your own reference. The selector does not attempt to detect whether Nudi or Baraha is installed.

The built-in Baraha-style phonetic English-to-Kannada mode is available as an opt-in input method. Nudi and Baraha Unicode pass-through remain available. Legacy Nudi and Baraha font-encoding import/export remain disabled until authoritative, verified profiles and round-trip fixtures exist. ASCII or legacy-font text is never guessed to be Unicode.


## Baraha-style English-to-Kannada typing (initial milestone)

- Select **Baraha-style English → Kannada typing** in the input-method selector to type Kannada phonetically with English letters.
- Supports practical phonetic sequences for Kannada vowels, consonants, aspirates, selected retroflex capitals, conjuncts, and common word forms (for example, `namma` → `ನಮ್ಮ`, `kannada` → `ಕನ್ನಡ`, `nanna hesaru` → `ನನ್ನ ಹೆಸರು`, `neeru` → `ನೀರು`, and `bharatada` → `ಭಾರತದ`).
- Typing a space commits the current phonetic word. Backspace edits the active Roman input buffer. Pasting Unicode Kannada remains supported.
- This is a **phonetic transliterator inspired by common Baraha-style spellings**, not a claim of complete compatibility with the commercial Baraha keyboard layout or every Baraha spelling convention. Uppercase `T`, `D`, `N`, `L`, and `Sh` distinguish selected retroflex sounds. Unknown characters are preserved. The mappings will be expanded only with tested examples.
- The transliterator lives in its own `baraha-transliteration.js` module. The vocabulary trie, spelling reviewer, grammar reviewer and their data are not modified by this feature.
- The existing System/OS IME, Nudi pass-through and Baraha Unicode pass-through modes remain available. The new mode is opt-in.

## Vocabulary and suggestions

- Loads the existing `vocabulary.json` index and its exact shard files from the repository root.
- The canonical source remains `tulasi68/Kannadawords`; this studio does not import Gemini's separate CSV files or expansion batch.
- Uses exact source forms and their recorded alternatives only. It does not strip suffixes, infer roots, or manufacture suggestions.
- Entries marked ambiguous are labelled for writer review; all recorded options are shown.
- Suggestions are never applied automatically. The writer explicitly chooses a replacement.
- Matching happens locally in the browser; editor text is not sent to a server.

## Current scope

This is a standalone editor milestone, not a full Nudi/Baraha replacement. It provides a writing surface, vocabulary suggestions, pass-through compatibility, and Unicode UTF-8 copy/download. Internal keyboard layouts, rich-text editing, and legacy document conversion require separate validated work.

## Spelling and grammar assistance (first milestone)

- The local proofreader treats indexed input words, primary forms, alternatives and separately listed common words as known forms.
- Similarity to an Accha Kannada vocabulary entry never creates a spelling suggestion. Unknown words are left alone.
- A spelling suggestion is shown only for an exact typo form with one explicitly reviewed correction in `spelling-data.json`; conflicting corrections and corrections whose target is not trusted are rejected.
- The spelling registry contains a small initial set of reviewed entries. The five corrections derived from one user sentence are now context-scoped: they are offered only when their reviewed surrounding phrase is present, not as unconditional global replacements. New general-purpose corrections require independent evidence and positive/negative tests.
- The writer can accept or ignore each reviewed suggestion. The editor never auto-corrects. Accha Kannada alternatives remain a separate feature.
- Morphological suffix recognition is not enabled. Grammar review is a separate engine in `grammar-review.js`, with its own `grammar-data.json` registry. It matches only complete sentences exactly; each rule must carry an approved review status, an explanation, and a source. Conflicting rules are rejected. No fuzzy, suffix-based, or generative grammar inference is used.
- The grammar registry intentionally starts empty. The interface says so and produces no grammar suggestions until a Kannada editorial reviewer approves exact sentence-level rules with positive and negative test examples.
- `grammar-catalogue.json` records sourced research topics, exceptions and implementation gates for sentence structure, verb agreement, case markers, postpositions and verb morphology. Every catalogue item is research-only and disabled; it cannot generate a correction.
- `GRAMMAR_REVIEW_GUIDE.md` defines the evidence, native-editor review and test requirements before any rule can be activated.
- Grammar suggestions are shown separately and require explicit writer approval; ignoring a suggestion leaves the text unchanged. Spelling rules and Accha Kannada vocabulary entries cannot create grammar findings.
- Text processing stays local to the browser.


### Sentence-specific grammar suggestions

- Grammar review can show two separate kinds of findings: approved exact-sentence rules and explicitly labelled editorial candidates.
- Editorial candidates are limited to the exact submitted sentence after Unicode NFC and whitespace normalization. They are not general grammar rules and do not count as approved rules.
- Candidates are visibly labelled “ಸಂಪಾದಕೀಯ ಕರಡು — ಸಂದರ್ಭ ಪರಿಶೀಲಿಸಿ”. The writer may accept or ignore them; no correction is applied automatically.
- The first candidate is a proposed editorial rewrite of a user-submitted sentence. It adds the intended phrase “ದೇಶದ ಹಿತಾಸಕ್ತಿ” and therefore remains provisional until the original news context is checked.
- Newlines inside a sentence are treated as whitespace for matching, while the editor's original text span is preserved for safe replacement.


### Quoted questions in grammar review

The exact-sentence matcher treats a quoted question followed by the Kannada quotative marker “ಎಂದು” as part of the containing sentence. This allows a sentence-specific editorial candidate to match the whole reporting sentence without splitting at the question mark inside the quotation. Candidates remain provisional and exact-match only.


### Spelling review — phase 1 safeguards

- Sentence-derived typo pairs carry a `contextPhrase` and are authorized only when that exact phrase is anchored to the specific token occurrence being reviewed.
- A matching phrase elsewhere in the document cannot authorize the same typo in another sentence. Context phrases are a safety boundary, not a claim that the correction is universally valid. Writers still approve every change.
- Do not add broad vowel/consonant substitution rules or fuzzy edit-distance guesses. Add a general correction only after checking its intended meaning, accepted variants, and negative examples against real Kannada usage.
- Tests cover both the submitted sentence and unrelated sentences containing the same token, to reduce false positives.
