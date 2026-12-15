// Reviewed Kannada spelling suggestions + deterministic morphology/grammar integration.
(function (root) {
  "use strict";
  const normalize = value => String(value == null ? "" : value).normalize("NFC").trim();
  const kannada = /^[\u0C80-\u0CFF]+$/u;

  const MorphologyEngineClass =
    (typeof module !== "undefined" && module.exports && (() => {
      try { return require("./morphology-engine.js").KannadaMorphologyEngine; } catch { return null; }
    })()) || root.KannadaMorphologyEngine || null;

  class KannadaProofreader {
    constructor(entries, spellingData, morphologyRules, options = {}) {
      this.valid = new Set();
      this.corrections = new Map();
      this.conflicts = new Map();

      for (const row of entries || []) {
        const input = normalize(Array.isArray(row) ? row[0] : row.inputWord);
        if (!input || !kannada.test(input)) continue;
        this.valid.add(input);
        const primary = Array.isArray(row) ? row[1] : row.primary;
        const alternatives = Array.isArray(row) ? row[2] : row.alternatives;
        for (const form of [primary, ...(alternatives || [])]) {
          const value = normalize(form);
          if (value && kannada.test(value)) this.valid.add(value);
        }
      }

      const data = spellingData || {};
      for (const word of data.knownWords || []) {
        const value = normalize(word);
        if (value && kannada.test(value)) this.valid.add(value);
      }

      // Conflicting exact typo -> correction pairs are retained as conflicts for review
      // rather than silently guessed or applied automatically.
      for (const item of data.corrections || []) {
        const wrong = normalize(item && item.wrong);
        const correct = normalize(item && item.correct);
        if (!wrong || !correct || !kannada.test(wrong) || !kannada.test(correct) || wrong === correct) continue;
        if (!this.valid.has(correct)) continue;

        if (this.corrections.has(wrong) && this.corrections.get(wrong).correct !== correct) {
          const prev = this.corrections.get(wrong);
          this.corrections.delete(wrong);
          this.conflicts.set(wrong, [prev.correct, correct]);
          continue;
        }
        if (this.conflicts.has(wrong)) {
          const list = this.conflicts.get(wrong);
          if (!list.includes(correct)) list.push(correct);
          continue;
        }
        this.corrections.set(wrong, {
          correct,
          note: normalize(item.note || "ಪರಿಶೀಲಿತ ಕಾಗುಣಿತ ತಿದ್ದುಪಡಿ"),
          contextPhrase: item.contextPhrase ? normalize(item.contextPhrase) : null
        });
      }

      this.morphologyEngine = MorphologyEngineClass
        ? new MorphologyEngineClass(morphologyRules || {}, {
            knownRoots: this.valid,
            enableMorphology: options.enableMorphology !== false,
            enableAgreement: options.enableAgreement !== false
          })
        : null;
    }

    check(text, options = {}) {
      const source = String(text || "");
      const findings = [];
      const re = /[\u0C80-\u0CFF]+/gu;
      let match;

      while ((match = re.exec(source)) !== null) {
        const word = normalize(match[0]);
        if (word.length < 2) continue;

        if (this.conflicts.has(word)) {
          findings.push({
            type: "spelling",
            kind: "conflict",
            surface: word,
            suggestion: null,
            suggestions: [...this.conflicts.get(word)],
            start: match.index,
            end: match.index + match[0].length,
            confidence: "conflict-review",
            message: "ಪರಸ್ಪರ ವಿರೋಧಿ ಕಾಗುಣಿತ ನಮೂದುಗಳು — ಕೈಯಿಂದ ಪರಿಶೀಲಿಸಿ"
          });
          continue;
        }

        if (this.valid.has(word)) continue;
        const reviewed = this.corrections.get(word);
        if (!reviewed) continue;
        // Anchor a context-scoped correction to this exact token occurrence.
        // Merely finding the phrase elsewhere in the document must not authorize
        // correcting the same token in another sentence.
        if (reviewed.contextPhrase) {
          const phrase = reviewed.contextPhrase;
          const tokenOffsetInPhrase = phrase.indexOf(word);
          if (tokenOffsetInPhrase < 0) continue;
          const normalizedSource = source.normalize("NFC");
          const normalizedTokenStart = source.slice(0, match.index).normalize("NFC").length;
          const phraseStart = normalizedTokenStart - tokenOffsetInPhrase;
          if (phraseStart < 0 ||
              normalizedSource.slice(phraseStart, phraseStart + phrase.length) !== phrase) continue;
        }
        findings.push({
          type: "spelling",
          kind: "reviewed",
          surface: word,
          suggestion: reviewed.correct,
          suggestions: [reviewed.correct],
          start: match.index,
          end: match.index + match[0].length,
          confidence: "editorially-reviewed",
          message: reviewed.note
        });
      }

      if (this.morphologyEngine && options.includeMorphology !== false) {
        findings.push(...this.morphologyEngine.analyzeText(source, { validSet: this.valid }));
      }

      findings.sort((a, b) => (a.start - b.start) || (a.end - b.end));
      return findings;
    }
  }

  root.KannadaProofreader = KannadaProofreader;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaProofreader };
})(typeof globalThis !== "undefined" ? globalThis : this);
