// Conservative Kannada grammar review.
// Approved rules and clearly labelled editorial candidates are exact full-sentence matches only.
(function (root) {
  "use strict";
  const normalize = value => String(value == null ? "" : value).normalize("NFC").trim().replace(/\s+/gu, " ");
  const hasKannada = value => /[\u0C80-\u0CFF]/u.test(value);
  const isClosingQuote = char => ["’", "”", String.fromCharCode(34), String.fromCharCode(39), "»", ")", "]", "}"].includes(char);

  function sentenceRanges(input) {
    const ranges = [];
    let start = 0;
    let index = 0;
    while (index < input.length) {
      if (!".!?।॥".includes(input[index])) { index++; continue; }
      let end = index + 1;
      while (end < input.length && ".!?।॥".includes(input[end])) end++;
      while (end < input.length && isClosingQuote(input[end])) end++;
      let next = end;
      while (next < input.length && /\s/u.test(input[next])) next++;
      // A question/exclamation mark inside a quotation followed by a quotative
      // marker (e.g. ‘...?’ ಎಂದು) belongs to the same containing sentence.
      if (/^ಎಂದು/u.test(input.slice(next))) { index = end; continue; }
      ranges.push([start, end]);
      start = end;
      index = end;
    }
    if (start < input.length) ranges.push([start, input.length]);
    return ranges;
  }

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
      for (const [rangeStart, rangeEnd] of sentenceRanges(input)) {
        const raw = input.slice(rangeStart, rangeEnd);
        const leading = raw.length - raw.trimStart().length;
        const trailing = raw.length - raw.trimEnd().length;
        const start = rangeStart + leading;
        const end = rangeEnd - trailing;
        if (end <= start) continue;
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
