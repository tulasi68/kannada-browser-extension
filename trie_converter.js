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
      this.conflictCount = 0;
    }

    loadDictionary(dataset) {
      this.entries.clear();
      this.ambiguousCount = 0;
      this.conflictCount = 0;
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

        const primary = normalizeKn(entry.primary);
        const alts = Array.isArray(entry.alternatives)
          ? entry.alternatives.map(normalizeKn).filter(Boolean)
          : [];
        const notes = Array.isArray(entry.notes) ? entry.notes.slice() : [];

        const existing = this.entries.get(inputWord);
        if (!existing) {
          this.entries.set(inputWord, {
            ...entry,
            inputWord,
            primary,
            alternatives: alts,
            conflictingPrimaries: [],
            notes,
            ambiguous: Boolean(entry.ambiguous),
            hasConflict: false
          });
        } else {
          const mergedAlts = new Set([...existing.alternatives, ...alts]);
          const conflictingPrimaries = new Set(existing.conflictingPrimaries || []);
          let hasConflict = Boolean(existing.hasConflict);
          if (primary && existing.primary && primary !== existing.primary) {
            conflictingPrimaries.add(existing.primary);
            conflictingPrimaries.add(primary);
            mergedAlts.add(primary);
            hasConflict = true;
          }
          const mergedNotes = [...new Set([...(existing.notes || []), ...notes])];
          this.entries.set(inputWord, {
            ...existing,
            primary: existing.primary || primary,
            alternatives: [...mergedAlts],
            conflictingPrimaries: [...conflictingPrimaries],
            notes: mergedNotes,
            ambiguous: Boolean(existing.ambiguous || entry.ambiguous || hasConflict),
            hasConflict
          });
        }
      }

      this.size = this.entries.size;
      for (const item of this.entries.values()) {
        if (item.ambiguous) this.ambiguousCount++;
        if (item.hasConflict) this.conflictCount++;
      }
      return {
        size: this.size,
        ambiguousCount: this.ambiguousCount,
        conflictCount: this.conflictCount
      };
    }

    lookupExact(word) {
      return this.entries.get(normalizeKn(word)) || null;
    }

    getSuggestions(selectedText) {
      const normalizedInput = normalizeKn(selectedText);
      const entry = this.lookupExact(normalizedInput);
      if (!entry) return null;

      const options = [];
      const seen = new Set();
      for (const candidate of [entry.primary, ...entry.alternatives]) {
        const value = normalizeKn(candidate);
        if (!value || value === normalizedInput || seen.has(value)) continue;
        seen.add(value);
        options.push(value);
      }

      const notes = [...(entry.notes || [])];
      if (entry.hasConflict) {
        notes.push("ಬಹು ನಿಘಂಟು ನಮೂದುಗಳ ಸಂಘರ್ಷ");
      }

      return {
        inputWord: entry.inputWord,
        options,
        notes,
        ambiguous: Boolean(entry.ambiguous || entry.hasConflict),
        hasConflict: Boolean(entry.hasConflict),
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
