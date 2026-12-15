# Kannada grammar review protocol

## Purpose

This document governs the research catalogue in `grammar-catalogue.json` and any future executable correction rules in `grammar-data.json`.

The catalogue is a linguistic research aid. Its entries are **not executable corrections**. The Studio only acts on exact complete-sentence pairs placed in `grammar-data.json` with `reviewStatus: "approved"`.

## Evidence base and scope

The initial catalogue draws on:

1. Harold F. Schiffman, *A Reference Grammar of Spoken Kannada* (1979). The work describes educated Bangalore/Mysore spoken Kannada and documents noun morphology, case, postpositions, verb paradigms and syntax.
2. The University of Pennsylvania Kannada grammar materials, especially the noun phrase and syntax chapters. These provide examples and discussion of word order, dative subjects, case marking, agreement and postpositions.
3. Karnatak University Dharwad's MA Linguistics Kannada Linguistics syllabus, which confirms the relevant areas for formal study: morphology, case markers, tense/person markers, clitics and syntax.

These are descriptive foundations, not a complete grammar of every Kannada dialect, literary register, historical variety or government/media house style. Before a rule is activated, it must be checked against contemporary written Kannada and the intended editorial register.

## Rule activation checklist

A candidate correction may be moved into `grammar-data.json` only when all conditions below are met:

- [ ] A qualified Kannada language editor or linguist has reviewed the source sentence and proposed correction.
- [ ] The correction addresses a demonstrable grammatical error, not merely a stylistic preference, dialect choice, Sanskrit/Dravidian vocabulary preference or spelling issue.
- [ ] The construction, verb class, tense/mood, case role and relevant noun class have been identified.
- [ ] The rule has a concise Kannada explanation suitable for the writer.
- [ ] A traceable source is recorded: grammar reference and section/page, editorial standard, or a documented expert decision.
- [ ] Positive examples include the exact incorrect sentence and the approved correction.
- [ ] Negative examples demonstrate valid alternatives that must not be flagged, including relevant dialectal, literary, honorific, ellipsis, focus and discourse forms.
- [ ] Tests cover Unicode NFC, punctuation, whitespace, sentence boundaries and a longer sentence containing similar words.
- [ ] At least two reviewers agree on the correction and its scope for publication use.
- [ ] Conflicting corrections are resolved; otherwise the rule remains disabled.

## Categories and current implementation limits

| Category | What must be understood | Why a simple rule is unsafe |
|---|---|---|
| Sentence structure | Clause boundaries, SOV baseline, focus, ellipsis, predicate type | Kannada permits word-order variation, omitted subjects and nominal predicates. |
| Verb agreement | Subject, person, number, gender, tense and mood | Agreement markers vary by paradigm; some constructions do not use ordinary nominative agreement. |
| Case markers | Noun class, rationality, number, oblique stem and argument role | Accusative marking can be optional for some neuter objects; dative and genitive forms have allomorphy. |
| Postpositions | Individual postposition, its case government and complement type | Different postpositions select different case forms; some are free or occur with participles. |
| Verb morphology | Verb class, tense/mood, finite/non-finite status and irregular stems | There is no single suffix rule that safely generates all Kannada verb forms. |

## Safety rules

- Never flag a sentence only because it does not follow canonical SOV order.
- Never require an overt subject in every sentence.
- Never require accusative marking on every direct object.
- Never assume every subject is nominative.
- Never apply one agreement suffix table across all tenses, moods, dialects and honorific forms.
- Never require all postpositions to follow the same case marker.
- Never auto-apply a grammar suggestion.
- Keep spelling, Accha Kannada vocabulary replacement and grammar correction as independent engines.
- If a rule is uncertain, conflicting or outside its tested scope, do not show a suggestion.

## How to add an approved rule

Only after the checklist is complete, add an object to `grammar-data.json`:

```json
{
  "id": "unique-rule-id",
  "reviewStatus": "approved",
  "sentence": "ಪರಿಶೀಲಿಸಿದ ತಪ್ಪಾದ ಪೂರ್ಣ ವಾಕ್ಯ.",
  "suggestion": "ಪರಿಶೀಲಿಸಿ ಒಪ್ಪಿದ ಸರಿಯಾದ ಪೂರ್ಣ ವಾಕ್ಯ.",
  "explanation": "ಬರಹಗಾರರಿಗೆ ಅರ್ಥವಾಗುವ ಚಿಕ್ಕ ಕನ್ನಡ ವಿವರಣೆ.",
  "source": "ಗ್ರಂಥ/ವಿಭಾಗ/ಪುಟ ಅಥವಾ ದಾಖಲಿತ ಸಂಪಾದಕೀಯ ನಿರ್ಣಯ"
}
```

The runtime currently matches complete sentences exactly. It does not generalize a correction to other sentences. This limitation is intentional until a morphology-aware, context-sensitive engine has a reliable Kannada test corpus.


## Building the grammar test corpus

`grammar-test-corpus.json` is a research and editorial workspace, not a runtime rule file.

- `coveragePlan` identifies constructions that need paired positive and negative Kannada examples before any rule is considered.
- Every scenario remains `awaiting_editor_examples` until editors supply real sentences and verify their grammaticality in a named register.
- Research citations identify where to investigate; they do not certify an individual sentence or correction.
- Do not turn a scenario description, transliteration, or unreviewed example into an automated test assertion.
- Once examples are reviewed, record their source, register, meaning, reviewer decision and expected result. Preserve valid colloquial, regional, literary and honorific controls.
- The user's first submitted sentence remains an editorial candidate. Its intended comparison is ambiguous without the source paragraph, so neither its proposed correction nor its annotations are approved.

The automated tests validate corpus structure and confirm that unreviewed material cannot activate the grammar reviewer. They do not claim that pending examples are grammatically correct or incorrect.


## Editorial candidates shown in Studio

A user-specific candidate may be displayed before it qualifies as an approved grammar rule, but it must:
- match only the exact complete sentence (after NFC and whitespace normalization);
- be labelled as an editorial draft requiring context review;
- explain any assumed meaning or inserted wording;
- remain separate from approved rules and never count as an approved rule;
- require the writer to accept or ignore it; and
- never be promoted to a general grammar rule without the full approval gate above.

The initial candidate based on the user's sentence about Narendra Modi is provisional because “ದೇಶದ ಹಿತಾಸಕ್ತಿ” is inferred rather than present in the submitted text. Review it against the source paragraph before treating it as a verified correction.


## Quoted questions and reported speech

When a question mark occurs inside a quotation followed by “ಎಂದು”, the containing reporting sentence should be matched as one unit. A quoted question's person, tense and honorific form must not be changed without checking whether the speaker is directly addressing the person or referring to them in the third person.
