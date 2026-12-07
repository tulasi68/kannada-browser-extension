// Exact, source-backed Kannada vocabulary lookup for the writing assistant.
(function (root) {
  "use strict";

  function normalizeKn(value) {
    return String(value == null ? "" : value).normalize("NFC").trim();
  }

  class AccagannadaTrie {
    constructor() {
      this.entries = new Map();
      this.size = 0;
      this.ambiguousCount = 0;
    }

    loadDictionary(dataset) {
      this.entries.clear();
      this.ambiguousCount = 0;
      const source = dataset && Array.isArray(dataset.entries) ? dataset.entries : [];
      for (const value of source) {
        const entry = Array.isArray(value) ? {
          inputWord: value[0],
          primary: value[1],
          alternatives: value[2] || [],
          notes: value[3] || [],
          ambiguous: Boolean(value[4])
        } : value;
        if (!entry || !entry.inputWord) continue;
        const inputWord = normalizeKn(entry.inputWord);
        if (!inputWord) continue;
        const normalized = {
          ...entry,
          inputWord,
          primary: normalizeKn(entry.primary),
          alternatives: Array.isArray(entry.alternatives) ? entry.alternatives.map(normalizeKn).filter(Boolean) : [],
          notes: Array.isArray(entry.notes) ? entry.notes : [],
          ambiguous: Boolean(entry.ambiguous)
        };
        this.entries.set(inputWord, normalized);
        if (normalized.ambiguous) this.ambiguousCount++;
      }
      this.size = this.entries.size;
      return { size: this.size, ambiguousCount: this.ambiguousCount };
    }

    lookupExact(word) {
      return this.entries.get(normalizeKn(word)) || null;
    }

    getSuggestions(selectedText) {
      const entry = this.lookupExact(selectedText);
      if (!entry) return null;
      const options = [];
      const seen = new Set();
      for (const candidate of [entry.primary, ...entry.alternatives]) {
        const value = normalizeKn(candidate);
        if (!value || value === normalizeKn(selectedText) || seen.has(value)) continue;
        seen.add(value);
        options.push(value);
      }
      return {
        inputWord: entry.inputWord,
        options,
        notes: entry.notes,
        ambiguous: entry.ambiguous,
        hasSourceEntry: true
      };
    }
  }

  root.AccagannadaTrie = AccagannadaTrie;
  root.KannadaWordsLookup = { normalizeKn };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { AccagannadaTrie, normalizeKn };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
