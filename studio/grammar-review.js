// Conservative, sentence-level Kannada grammar review.
// Only exact full-sentence rules with explicit editorial approval are actionable.
(function (root) {
  "use strict";
  const normalize = value => String(value == null ? "" : value).normalize("NFC").trim();
  const hasKannada = value => /[\u0C80-\u0CFF]/u.test(value);

  class KannadaGrammarReviewer {
    constructor(data) {
      this.rules = new Map();
      this.conflicts = new Set();
      const source = data || {};
      if (source.schemaVersion !== 1 || !Array.isArray(source.rules)) return;
      for (const item of source.rules) {
        if (!item || item.reviewStatus !== "approved") continue;
        const sentence = normalize(item.sentence);
        const suggestion = normalize(item.suggestion);
        const id = normalize(item.id);
        const explanation = normalize(item.explanation);
        const sourceNote = normalize(item.source);
        if (!id || !sentence || !suggestion || sentence === suggestion ||
            !hasKannada(sentence) || !hasKannada(suggestion) || !explanation || !sourceNote) continue;
        if (this.rules.has(sentence) && this.rules.get(sentence).suggestion !== suggestion) {
          this.rules.delete(sentence);
          this.conflicts.add(sentence);
          continue;
        }
        if (!this.conflicts.has(sentence)) {
          this.rules.set(sentence, { id, suggestion, explanation, source: sourceNote });
        }
      }
    }

    get ruleCount() {
      return this.rules.size;
    }

    check(text) {
      const input = String(text == null ? "" : text).normalize("NFC");
      const findings = [];
      // Rules match a complete sentence, never a fragment inside a longer sentence.
      const sentencePattern = /[^.!?।॥\n]+(?:[.!?।॥]+)?/gu;
      let match;
      while ((match = sentencePattern.exec(input)) !== null) {
        const raw = match[0];
        const leading = raw.length - raw.trimStart().length;
        const surface = normalize(raw);
        const rule = this.rules.get(surface);
        if (!rule) continue;
        const start = match.index + leading;
        findings.push({
          type: "grammar",
          ruleId: rule.id,
          surface,
          suggestion: rule.suggestion,
          explanation: rule.explanation,
          source: rule.source,
          start,
          end: start + surface.length
        });
      }
      return findings;
    }
  }

  root.KannadaGrammarReviewer = KannadaGrammarReviewer;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaGrammarReviewer };
})(typeof globalThis !== "undefined" ? globalThis : this);
