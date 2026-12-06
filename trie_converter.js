// ಅಚ್ಚ ಕನ್ನಡ News Converter & Editor Assistant engine.
(function (root) {
  "use strict";

  const KANNADA_CHAR = /[\u0C80-\u0CFF]/u;
  const KANNADA_WORD = /[\u0C80-\u0CFF]{2,}/gu;
  const BLOCKED_SUGGESTIONS = new Set([
    "No viable native alternative",
    "No settled native equivalent",
    "Outside Sanskrit-origin scope",
    "Outside Dravidian-origin target list"
  ]);

  const EDITOR_SUFFIXES = [
    "ಗಳೊಂದಿಗೆ", "ಗಳನ್ನು", "ಗಳಿಗೆ", "ಗಳಿಂದ", "ಗಳಲ್ಲಿ", "ಗಳು",
    "ದೊಡನೆ", "ಕುರಿತು", "ಕಾಗಿ", "ಕ್ಕೆ", "ಅನ್ನು", "ಇಂದ", "ಲ್ಲಿ", "ದ"
  ].sort((a, b) => b.length - a.length);

  function normalizeKn(str) {
    return String(str || "")
      .normalize("NFC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
  }

  function cleanSuggestion(raw) {
    const s = normalizeKn(raw).replace(/\s*\([^()]*\)\s*$/u, "").trim();
    if (!s || BLOCKED_SUGGESTIONS.has(s) || /^ಗುಣವಾಚಕ|^ನಾಮಪದ/u.test(s)) return "";
    return s;
  }

  function getStemCandidates(token) {
    const clean = normalizeKn(token);
    if (!clean) return [];
    const candidates = [{ stem: clean, suffix: "", inflected: false }];
    const seen = new Set([clean + "||"]);

    for (const suffix of EDITOR_SUFFIXES) {
      if (clean.endsWith(suffix) && clean.length - suffix.length >= 2) {
        const stem = clean.slice(0, -suffix.length);
        if (!seen.has(stem + "||" + suffix)) {
          seen.add(stem + "||" + suffix);
          candidates.push({ stem, suffix, inflected: true });
        }
        if (/^[ಅ-ೡ]/u.test(suffix)) {
          const uStem = stem + "ು";
          if (!seen.has(uStem + "||" + suffix)) {
            seen.add(uStem + "||" + suffix);
            candidates.push({ stem: uStem, suffix, inflected: true });
          }
        }
      }
    }
    return candidates;
  }

  function inflectCandidate(word, suffix) {
    const base = normalizeKn(word);
    const sfx = normalizeKn(suffix);
    if (!base || !sfx || /\s/u.test(base) || base.endsWith(sfx)) return base;
    if (/^[ಅ-ೡ]/u.test(sfx) && base.endsWith("ು")) return base.slice(0, -1) + sfx;
    return base + sfx;
  }

  class AccagannadaTrie {
    constructor() {
      this.root = {};
      this.size = 0;
      this.ambiguousCount = 0;
    }

    insert(word, value) {
      const key = normalizeKn(word);
      if (!key || !value) return;
      const entry = typeof value === "string"
        ? { inputWord: key, primary: value.trim(), alternatives: [], notes: [], autoConvert: true }
        : { inputWord: key, ...value };
      if (!entry.primary) return;

      let node = this.root;
      for (const char of key) {
        if (!node[char]) node[char] = {};
        node = node[char];
      }
      node._entry = entry;
    }

    loadDictionary(dataset) {
      this.root = {};
      this.size = 0;
      this.ambiguousCount = 0;
      let entries = [];

      if (dataset && Array.isArray(dataset.entries)) {
        entries = dataset.entries.map(value => Array.isArray(value) ? ({
          inputWord: value[0],
          primary: value[1],
          alternatives: value[2] || [],
          notes: value[3] || [],
          ambiguous: Boolean(value[4]),
          autoConvert: !Boolean(value[4])
        }) : value);
      } else if (dataset && (dataset.roots || dataset.phrases)) {
        for (const [word, value] of Object.entries(dataset.phrases || {})) {
          entries.push({ inputWord: word, ...(typeof value === "string" ? { primary: value } : value) });
        }
        for (const [word, value] of Object.entries(dataset.roots || {})) {
          entries.push({ inputWord: word, ...(typeof value === "string" ? { primary: value } : value) });
        }
      } else if (dataset && typeof dataset === "object") {
        entries = Object.entries(dataset).map(([word, value]) => ({
          inputWord: word,
          ...(typeof value === "string" ? { primary: value } : value)
        }));
      }

      for (const entry of entries) {
        if (!entry || !entry.inputWord || !entry.primary) continue;
        this.insert(entry.inputWord, entry);
        this.size++;
        if (entry.ambiguous) this.ambiguousCount++;
      }
      return { size: this.size, ambiguousCount: this.ambiguousCount };
    }

    lookupExact(word) {
      let node = this.root;
      for (const char of normalizeKn(word)) {
        if (!node[char]) return null;
        node = node[char];
      }
      return node._entry || null;
    }

    collectSuggestions(entry, suffix, originalToken) {
      const rawList = [
        entry.primary,
        ...(Array.isArray(entry.alternatives) ? entry.alternatives : []),
        ...(Array.isArray(entry.alts) ? entry.alts : [])
      ];
      const out = [];
      const seen = new Set();
      for (const item of rawList) {
        const cleaned = cleanSuggestion(item);
        if (!cleaned) continue;
        const inflected = suffix ? inflectCandidate(cleaned, suffix) : cleaned;
        if (inflected && inflected !== originalToken && !seen.has(inflected)) {
          seen.add(inflected);
          out.push(inflected);
        }
      }
      return out;
    }

    findEditorMatches(text, ignoredSet = new Set()) {
      const source = String(text == null ? "" : text);
      if (!source || !/[\u0C80-\u0CFF]/u.test(source)) return [];

      const matches = [];
      KANNADA_WORD.lastIndex = 0;
      let m;

      while ((m = KANNADA_WORD.exec(source)) !== null) {
        const token = normalizeKn(m[0]);
        if (!token || ignoredSet.has(token)) continue;

        for (const cand of getStemCandidates(token)) {
          const entry = this.lookupExact(cand.stem);
          if (!entry) continue;
          const suggestions = this.collectSuggestions(entry, cand.suffix, token);
          if (suggestions.length) {
            matches.push({
              token,
              stem: cand.stem,
              suffix: cand.suffix,
              inflected: cand.inflected,
              suggestions,
              notes: entry.notes || (entry.note ? [entry.note] : []),
              start: m.index,
              end: m.index + m[0].length
            });
            break;
          }
        }
      }
      return matches;
    }

    findPhraseMatch(text, start) {
      let node = this.root;
      let match = null;
      let end = start;
      for (let i = start; i < text.length; i++) {
        const char = text[i];
        if (!node[char]) break;
        node = node[char];
        const next = text[i + 1] || "";
        if (node._entry && (i + 1 === text.length || !KANNADA_CHAR.test(next))) {
          match = node._entry;
          end = i + 1;
        }
      }
      return match ? { data: match, end } : null;
    }

    resolveWord(token) {
      const entry = this.lookupExact(token);
      if (!entry || entry.autoConvert === false || entry.ambiguous) return null;
      return { data: entry, text: entry.primary, original: token };
    }

    tokenizeAndConvert(input) {
      const text = String(input == null ? "" : input);
      const segments = [];
      let i = 0;

      while (i < text.length) {
        const isKannada = KANNADA_CHAR.test(text[i]);
        const isWordStart = i === 0 || !KANNADA_CHAR.test(text[i - 1]);

        if (isKannada && isWordStart) {
          const phrase = this.findPhraseMatch(text, i);
          if (phrase && phrase.data.autoConvert !== false && !phrase.data.ambiguous) {
            const original = text.slice(i, phrase.end);
            segments.push({ converted: true, text: phrase.data.primary, original, data: phrase.data });
            i = phrase.end;
            continue;
          }

          let end = i;
          while (end < text.length && KANNADA_CHAR.test(text[end])) end++;
          const word = text.slice(i, end);
          const resolved = this.resolveWord(word);
          if (resolved) {
            segments.push({ converted: true, text: resolved.text, original: word, data: resolved.data });
          } else {
            const exact = this.lookupExact(word);
            segments.push({ converted: false, text: word, ambiguous: Boolean(exact && exact.ambiguous), data: exact || null });
          }
          i = end;
        } else {
          let end = i + 1;
          while (end < text.length && !KANNADA_CHAR.test(text[end])) end++;
          segments.push({ converted: false, text: text.slice(i, end) });
          i = end;
        }
      }
      return segments;
    }

    convertText(input) {
      return this.tokenizeAndConvert(input).map(segment => segment.text).join("");
    }
  }

  root.AccagannadaTrie = AccagannadaTrie;
  if (typeof module !== "undefined" && module.exports) module.exports = { AccagannadaTrie };
})(typeof globalThis !== "undefined" ? globalThis : this);
