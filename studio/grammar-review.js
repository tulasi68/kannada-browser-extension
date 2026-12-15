// Conservative Kannada grammar review + deterministic heuristic checks.
// Approved rules and editorial candidates match exact sentences;
// heuristic checks flag repeatable structural/OCR anomalies for user review.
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
      if (/^ಎಂದು/u.test(input.slice(next))) { index = end; continue; }
      ranges.push([start, end]);
      start = end;
      index = end;
    }
    if (start < input.length) ranges.push([start, input.length]);
    return ranges;
  }

  class KannadaGrammarReviewer {
    constructor(data, options = {}) {
      this.rules = new Map();
      this.candidates = new Map();
      this.conflicts = new Set();
      this.enableHeuristics = options.enableHeuristics !== false;
      const source = data || {};
      if (source.schemaVersion === 2 && Array.isArray(source.rules) && Array.isArray(source.suggestions)) {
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
    }
    get ruleCount() { return this.rules.size; }
    get candidateCount() { return this.candidates.size; }
    check(text) {
      const input = String(text == null ? "" : text).normalize("NFC");
      const findings = [];
      const seenRanges = new Set();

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
        if (item) {
          seenRanges.add(start + ":" + end);
          findings.push({
            type: "grammar",
            ruleId: item.id,
            reviewStatus: item.reviewStatus,
            surface,
            suggestion: item.suggestion,
            explanation: item.explanation,
            source: item.source,
            start,
            end
          });
        }
      }

      if (this.enableHeuristics && input) {
        // 1. Adjacent duplicate Kannada words in the same sentence.
        const tokenRe = /[\u0C80-\u0CFF]+/gu;
        const tokens = [];
        let m;
        while ((m = tokenRe.exec(input)) !== null) {
          tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length });
        }
        for (let i = 1; i < tokens.length; i++) {
          const prev = tokens[i - 1];
          const curr = tokens[i];
          if (curr.word.length < 2 || prev.word !== curr.word) continue;
          const between = input.slice(prev.end, curr.start);
          if (/[.!?।॥\n]/.test(between)) continue;
          const key = curr.start + ":" + curr.end;
          if (seenRanges.has(key)) continue;
          seenRanges.add(key);
          findings.push({
            type: "grammar",
            ruleId: "duplicate-adjacent-word",
            reviewStatus: "heuristic",
            surface: curr.word,
            suggestion: "",
            explanation: "ಸತತವಾಗಿ ಒಂದೇ ಪದ ಪುನರಾವರ್ತನೆಯಾಗಿದೆ; ಅನಗತ್ಯವೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.",
            source: "deterministic-heuristic",
            start: curr.start,
            end: curr.end
          });
        }

        // 2. OCR / vowel-sign anomaly (e.g. ೀ after consonant cluster without prior vowel sign).
        const strayLongE = /[\u0C80-\u0CFF]{2,}ೀ[\u0C80-\u0CFF]*/gu;
        while ((m = strayLongE.exec(input)) !== null) {
          const word = m[0];
          const start = m.index;
          const end = start + word.length;
          const key = start + ":" + end;
          if (seenRanges.has(key)) continue;
          seenRanges.add(key);
          findings.push({
            type: "grammar",
            ruleId: "ocr-stray-ee-matra",
            reviewStatus: "heuristic",
            surface: word,
            suggestion: word.replace(/ೀ/gu, ""),
            explanation: "OCR ಅಥವಾ ಗುಣಿತಾಕ್ಷರ ದೋಷದ ಸಾಧ್ಯತೆ (ಅಧಿಕ 'ೀ' ಚಿಹ್ನೆ); ಮೂಲ ಪಠ್ಯದೊಂದಿಗೆ ಹೋಲಿಸಿ.",
            source: "ocr-heuristic",
            start,
            end
          });
        }
      }

      findings.sort((a, b) => (a.start - b.start) || (a.end - b.end));
      return findings;
    }
  }
  root.KannadaGrammarReviewer = KannadaGrammarReviewer;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaGrammarReviewer };
})(typeof globalThis !== "undefined" ? globalThis : this);
