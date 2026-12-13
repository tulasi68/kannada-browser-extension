// Conservative Kannada spelling suggestions. This module never edits text.
(function (root) {
  "use strict";
  const normalize = value => String(value || "").normalize("NFC");
  const kannada = /^[\\u0C80-\\u0CFF]+$/u;

  function oneEditApart(a, b) {
    if (a === b || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length === b.length) { i++; j++; }
      else if (a.length > b.length) i++;
      else j++;
    }
    if (i < a.length || j < b.length) edits++;
    return edits === 1;
  }

  class KannadaProofreader {
    constructor(entries) {
      this.valid = new Set();
      this.candidates = new Set();
      for (const row of entries || []) {
        const input = normalize(Array.isArray(row) ? row[0] : row.inputWord).trim();
        if (!input || !kannada.test(input)) continue;
        this.valid.add(input);
        const primary = Array.isArray(row) ? row[1] : row.primary;
        const alternatives = Array.isArray(row) ? row[2] : row.alternatives;
        for (const form of [primary, ...(alternatives || [])]) {
          const value = normalize(form).trim();
          if (value && kannada.test(value)) this.valid.add(value);
        }
        const ambiguous = Boolean(Array.isArray(row) ? row[4] : row.ambiguous);
        if (!ambiguous) this.candidates.add(input);
      }
    }

    check(text) {
      const findings = [];
      const re = /[\\u0C80-\\u0CFF]+/gu;
      let match;
      while ((match = re.exec(String(text || ""))) !== null) {
        const word = normalize(match[0]);
        if (this.valid.has(word) || word.length < 3) continue;
        const matches = [];
        for (const candidate of this.candidates) {
          if (Math.abs(candidate.length - word.length) <= 1 && oneEditApart(word, candidate)) {
            matches.push(candidate);
            if (matches.length > 1) break;
          }
        }
        // Only surface a candidate when exactly one unambiguous canonical source form matches.
        if (matches.length === 1) findings.push({
          type: "spelling", surface: word, suggestion: matches[0],
          start: match.index, end: match.index + match[0].length,
          confidence: "review", message: "ಇದು ಸಂಭವನೀಯ ಅಕ್ಷರದೋಷವೇ ಎಂದು ಪರಿಶೀಲಿಸಿ"
        });
      }
      return findings;
    }
  }

  root.KannadaProofreader = KannadaProofreader;
  if (typeof module !== "undefined" && module.exports) module.exports = { KannadaProofreader, oneEditApart };
})(typeof globalThis !== "undefined" ? globalThis : this);
