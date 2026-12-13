"use strict";

const KANNADA_RE = /[\u0C80-\u0CFF]/u;
const LEGACY_BYTE_CANDIDATE_RE = /[\u0080-\u00FF]/u;

function classifyTextEncoding(value) {
  const text = String(value ?? "");
  const hasKannada = KANNADA_RE.test(text);
  if (hasKannada) {
    return LEGACY_BYTE_CANDIDATE_RE.test(text) ? "mixed-unicode-and-byte-range" : "unicode";
  }
  if (LEGACY_BYTE_CANDIDATE_RE.test(text)) return "legacy-byte-candidate";
  // Plain ASCII is inherently ambiguous: it may be English, transliteration,
  // or text displayed through a legacy Kannada font. Never auto-convert it.
  return "ambiguous-ascii";
}

function normalizeUnicode(value) {
  return String(value ?? "").normalize("NFC");
}

function assertCanonicalKannadaInput(value) {
  const text = normalizeUnicode(value);
  if (/[\u0080-\u00FF]/u.test(text) && !KANNADA_RE.test(text)) {
    throw new TypeError("Byte-range text requires an explicitly selected legacy profile.");
  }
  return text;
}

module.exports = {
  KANNADA_RE,
  classifyTextEncoding,
  normalizeUnicode,
  assertCanonicalKannadaInput
};
