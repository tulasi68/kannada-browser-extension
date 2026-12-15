// Reviewed Kannada spelling suggestions. Vocabulary similarity alone is never a spelling verdict.
(function (root) {
  "use strict";
  const normalize = value => String(value == null ? "" : value).normalize("NFC").trim();
  const kannada = /^[\u0C80-\u0CFF]+$/u;

  class KannadaProofreader {
    constructor(entries, spellingData) {
      this.valid = new Set();
      this.corrections = new Map();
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

      // Only editorially reviewed, exact typo -> correction pairs are actionable.
      // Conflicting records are rejected instead of guessing which correction is right.
      const conflicts = new Set();
      for (const item of data.corrections || []) {
        const wrong = normalize(item && item.wrong);
        const correct = normalize(item && item.correct);
        if (!wrong || !correct || !kannada.test(wrong) || !kannada.test(correct) || wrong === correct) continue;
        if (!this.valid.has(correct)) continue;
        if (this.corrections.has(wrong) && this.corrections.get(wrong).correct !== correct) {
          conflicts.add(wrong);
          this.corrections.delete(wrong);
          continue;
        }
        if (!conflicts.has(wrong)) this.corrections.set(wrong, {
          correct,
          note: normalize(item.note || "ಪರಿಶೀಲಿತ ಕಾಗುಣಿತ ತಿದ್ದುಪಡಿ")
        });
      }
    }

    check(text) {
      const findings = [];
      const re = /[\u0C80-\u0CFF]+/gu;
      let match;
      while ((match = re.exec(String(text || ""))) !== null) {
        const word = normalize(match[0]);
        if (this.valid.has(word) || word.length < 2) continue;
        const reviewed = this.corrections.get(word);
        if (!reviewed) continue;
        findings.push({
          type: "spelling",
          surface: word,
          suggestion: reviewed.correct,
          start: match.index,
          end: match.index + match[0].length,
          confidence: "editorially-reviewed",
          message: reviewed.note
        });
      }
      return findings;
    }
  }

  root.KannadaProofreader = KannadaProofreader;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaProofreader };
})(typeof globalThis !== "undefined" ? globalThis : this);
