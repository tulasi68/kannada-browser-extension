// Deterministic, zero-LLM Kannada morphology, orthography, and clause-agreement analyzer.
(function (root) {
  "use strict";

  const KANNADA_TOKEN_RE = /[\u0C80-\u0CFF\u200C\u200D]+/gu;
  const KANNADA_PURE_RE = /^[\u0C80-\u0CFF]+$/u;
  const ZW_RE = /[\u200C\u200D]/u;

  function normalizeKn(value) {
    return String(value == null ? "" : value).normalize("NFC").trim();
  }

  class KannadaMorphologyEngine {
    constructor(rules = {}, options = {}) {
      const config = rules && typeof rules === "object" ? rules : {};
      this.schemaVersion = config.schemaVersion || 1;
      this.paradigms = Array.isArray(config.approvedRootParadigms) ? config.approvedRootParadigms : [];
      this.sandhiChecks = Array.isArray(config.sandhiChecks) ? config.sandhiChecks : [];
      this.agreementRules = Array.isArray(config.agreementRules) ? config.agreementRules : [];
      this.knownRoots = new Set(
        Array.from(options.knownRoots || []).map(normalizeKn).filter(word => KANNADA_PURE_RE.test(word))
      );
      this.enableMorphology = options.enableMorphology !== false;
      this.enableAgreement = options.enableAgreement !== false;

      const suffixes = [];
      for (const paradigm of this.paradigms) {
        for (const sfx of paradigm.suffixes || []) {
          const form = normalizeKn(sfx && sfx.form);
          if (!form) continue;
          suffixes.push({
            paradigmId: paradigm.id || "paradigm",
            pos: paradigm.pos || "unknown",
            tag: sfx.tag || "INF",
            form,
            sandhi: sfx.sandhi || "governed"
          });
        }
      }
      suffixes.sort((a, b) => b.form.length - a.form.length);
      this.suffixes = suffixes;
    }

    addKnownRoots(words) {
      for (const word of words || []) {
        const norm = normalizeKn(word);
        if (norm && KANNADA_PURE_RE.test(norm)) this.knownRoots.add(norm);
      }
    }

    analyzeToken(token, start, end, validSet) {
      const findings = [];
      const raw = String(token || "");
      const clean = normalizeKn(raw.replace(/[\u200C\u200D]/g, ""));
      if (!clean || clean.length < 2) return findings;

      const zwRule = this.sandhiChecks.find(r => r.id === "zwj-zwnj-consistency");
      if (zwRule && ZW_RE.test(raw)) {
        findings.push({
          type: "morphology",
          kind: "sandhi",
          ruleId: zwRule.id,
          surface: raw,
          suggestion: clean,
          suggestions: clean !== raw ? [clean] : [],
          start,
          end,
          confidence: zwRule.confidence || "deterministic",
          message: zwRule.description || "ZWJ/ZWNJ ಅಕ್ಷರವನ್ನು ಪರಿಶೀಲಿಸಿ"
        });
      }

      if (!this.enableMorphology) return findings;
      if (validSet && validSet.has(clean)) return findings;

      for (const sfx of this.suffixes) {
        if (!clean.endsWith(sfx.form)) continue;
        const stem = clean.slice(0, -sfx.form.length);
        if (stem.length < 2) continue;

        const stemVerified = this.knownRoots.size === 0 ? false : this.knownRoots.has(stem);
        const candidates = [];
        if (this.knownRoots.has(stem)) candidates.push(stem);
        if (sfx.sandhi === "u-drop" && !stem.endsWith("ು")) {
          const uStem = stem + "ು";
          if (this.knownRoots.has(uStem)) candidates.push(uStem);
        }

        findings.push({
          type: "morphology",
          kind: "inflection",
          ruleId: sfx.paradigmId + ":" + sfx.tag,
          surface: raw,
          stem,
          suffix: sfx.form,
          suggestion: candidates[0] || null,
          suggestions: candidates,
          start,
          end,
          confidence: stemVerified ? "paradigm-inferred" : "rule-review",
          message: `ವಿಭಕ್ತಿ/ಪ್ರತ್ಯಯ (${sfx.tag}: -${sfx.form}), ಮೂಲ: ${stem}`
        });
        break;
      }

      return findings;
    }

    analyzeText(text, options = {}) {
      const source = String(text || "");
      const validSet = options.validSet || null;
      const findings = [];

      const tokens = [];
      KANNADA_TOKEN_RE.lastIndex = 0;
      let match;
      while ((match = KANNADA_TOKEN_RE.exec(source)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        const tok = { raw: match[0], clean: normalizeKn(match[0].replace(/[\u200C\u200D]/g, "")), start, end };
        tokens.push(tok);
        findings.push(...this.analyzeToken(tok.raw, start, end, validSet));
      }

      if (!this.enableAgreement || tokens.length < 2) return findings;

      const dupRule = this.agreementRules.find(r => r.id === "duplicate-adjacent-token");
      if (dupRule) {
        for (let i = 1; i < tokens.length; i++) {
          const prev = tokens[i - 1];
          const curr = tokens[i];
          if (!curr.clean || curr.clean.length < 2) continue;
          if (prev.clean !== curr.clean) continue;
          const between = source.slice(prev.end, curr.start);
          if (/[।|.?!\n]/.test(between)) continue;
          findings.push({
            type: "grammar",
            kind: "agreement",
            ruleId: dupRule.id,
            surface: curr.raw,
            suggestion: null,
            suggestions: [],
            start: curr.start,
            end: curr.end,
            confidence: dupRule.confidence || "rule-review",
            message: dupRule.message || "ಪುನರಾವರ್ತಿತ ಪದ"
          });
        }
      }

      const verbRule = this.agreementRules.find(r => r.id === "pronoun-finite-verb-person-number");
      if (verbRule && Array.isArray(verbRule.pairs)) {
        for (let i = 0; i < tokens.length; i++) {
          const subj = tokens[i].clean;
          const pair = verbRule.pairs.find(p => Array.isArray(p.subjects) && p.subjects.includes(subj));
          if (!pair) continue;

          const windowEnd = Math.min(tokens.length, i + 6);
          for (let j = i + 1; j < windowEnd; j++) {
            const between = source.slice(tokens[j - 1].end, tokens[j].start);
            if (/[।|.?!\n]/.test(between)) break;
            const verb = tokens[j];
            const mismatched = (pair.disallowedEndings || []).some(ending => verb.clean.endsWith(ending));
            if (!mismatched) continue;

            findings.push({
              type: "grammar",
              kind: "agreement",
              ruleId: verbRule.id,
              surface: verb.raw,
              suggestion: pair.suggestedEnding || null,
              suggestions: pair.suggestedEnding ? [pair.suggestedEnding] : [],
              start: verb.start,
              end: verb.end,
              confidence: verbRule.confidence || "rule-review",
              message: pair.message || "ಕರ್ತೃ-ಕ್ರಿಯಾಪದ ಹೊಂದಾಣಿಕೆಯನ್ನು ಪರಿಶೀಲಿಸಿ"
            });
            break;
          }
        }
      }

      return findings;
    }
  }

  root.KannadaMorphologyEngine = KannadaMorphologyEngine;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { KannadaMorphologyEngine };
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
