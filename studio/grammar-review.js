// Conservative Kannada grammar review.
// Approved rules and clearly labelled editorial candidates are exact full-sentence matches only.
(function (root) {
  "use strict";
  const normalize = value => String(value == null ? "" : value).normalize("NFC").trim().replace(/\\s+/gu, " ");
  const hasKannada = value => /[\\u0C80-\\u0CFF]/u.test(value);

  class KannadaGrammarReviewer {
    constructor(data) {
      this.rules = new Map();
      this.candidates = new Map();
      this.conflicts = new Set();
      const source = data || {};
      if (source.schemaVersion !== 2 || !Array.isArray(source.rules) || !Array.isArray(source.suggestions)) return;
      const add = (collection, item, expectedStatus) => {
        if (!item || item.reviewStatus !== expectedStatus) return;
        const sentence = normalize(item.sentence);
        const suggestion = normalize(item.suggestion);
        const id = normalize(item.id);
        const explanation = normalize(item.explanation);
        const sourceNote = normalize(item.source);
        if (!id || !sentence || !suggestion || sentence === suggestion ||
            !hasKannada(sentence) || !hasKannada(suggestion) || !explanation || !sourceNote) return;
        if (collection.has(sentence) && collection.get(sentence).suggestion !== suggestion) {
          collection.delete(sentence);
          this.conflicts.add(sentence);
          return;
        }
        if (!this.conflicts.has(sentence)) {
          collection.set(sentence, { id, suggestion, explanation, source: sourceNote, reviewStatus: expectedStatus });
        }
      };
      for (const item of source.rules) add(this.rules, item, "approved");
      for (const item of source.suggestions) add(this.candidates, item, "candidate");
      for (const sentence of this.conflicts) {
        this.rules.delete(sentence);
        this.candidates.delete(sentence);
      }
      for (const sentence of this.rules.keys()) this.candidates.delete(sentence);
    }
    get ruleCount() { return this.rules.size; }
    get candidateCount() { return this.candidates.size; }
    check(text) {
      const input = String(text == null ? "" : text).normalize("NFC");
      const findings = [];
      const sentencePattern = /[^.!?।॥]+(?:[.!?।॥]+)?/gu;
      let match;
      while ((match = sentencePattern.exec(input)) !== null) {
        const raw = match[0];
        const leading = raw.length - raw.trimStart().length;
        const trailing = raw.length - raw.trimEnd().length;
        const start = match.index + leading;
        const end = match.index + raw.length - trailing;
        const surface = input.slice(start, end);
        const key = normalize(surface);
        const item = this.rules.get(key) || this.candidates.get(key);
        if (!item) continue;
        findings.push({ type:"grammar", ruleId:item.id, reviewStatus:item.reviewStatus,
          surface, suggestion:item.suggestion, explanation:item.explanation, source:item.source, start, end });
      }
      return findings;
    }
  }
  root.KannadaGrammarReviewer = KannadaGrammarReviewer;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaGrammarReviewer };
})(typeof globalThis !== "undefined" ? globalThis : this);
