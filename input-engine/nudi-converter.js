"use strict";

const { normalizeUnicode } = require("./encoding.js");

function validateProfile(profile) {
  if (!profile || typeof profile !== "object") throw new TypeError("A Nudi profile is required.");
  if (!profile.id || !profile.version) throw new TypeError("Nudi profile id and version are required.");
  if (!Array.isArray(profile.glyphs) || profile.glyphs.length === 0) {
    throw new TypeError("Nudi profile must contain a glyph table.");
  }
  const seen = new Set();
  for (const glyph of profile.glyphs) {
    if (!glyph || typeof glyph.legacy !== "string" || !glyph.legacy ||
        typeof glyph.unicode !== "string" || !glyph.unicode) {
      throw new TypeError("Each glyph needs non-empty legacy and Unicode strings.");
    }
    if (seen.has(glyph.legacy)) {
      throw new TypeError("Duplicate legacy sequence in profile: " + JSON.stringify(glyph.legacy));
    }
    seen.add(glyph.legacy);
  }
  for (const rule of profile.sequenceRules || []) {
    if (!Array.isArray(rule.from) || !rule.from.length ||
        !Array.isArray(rule.to) || !rule.to.length) {
      throw new TypeError("Sequence rules require non-empty from/to token arrays.");
    }
  }
  return profile;
}

function applySequenceRules(tokens, rules = []) {
  let output = tokens.slice();
  for (const rule of rules) {
    const next = [];
    for (let i = 0; i < output.length;) {
      const found = rule.from.every((value, offset) => output[i + offset] === value);
      if (found) {
        next.push(...rule.to);
        i += rule.from.length;
      } else {
        next.push(output[i]);
        i += 1;
      }
    }
    output = next;
  }
  return output;
}

function tokenizeLegacy(input, profile) {
  const source = String(input ?? "");
  const glyphs = [...profile.glyphs].sort((a, b) => b.legacy.length - a.legacy.length);
  const tokens = [];
  for (let i = 0; i < source.length;) {
    const match = glyphs.find(glyph => source.startsWith(glyph.legacy, i));
    if (match) {
      tokens.push(match.unicode);
      i += match.legacy.length;
    } else {
      tokens.push(source[i]);
      i += 1;
    }
  }
  return tokens;
}

function nudiAsciiToUnicode(input, profile) {
  validateProfile(profile);
  const tokens = tokenizeLegacy(input, profile);
  return normalizeUnicode(applySequenceRules(tokens, profile.sequenceRules || []).join(""));
}

function unicodeToNudiAscii(input, profile) {
  validateProfile(profile);
  const rules = [...(profile.sequenceRules || [])].reverse().map(rule => ({
    from: rule.to,
    to: rule.from
  }));
  const unicodeTokens = applySequenceRules([...normalizeUnicode(input)], rules);
  const unicodeText = unicodeTokens.join("");
  const glyphs = [...profile.glyphs].sort((a, b) => b.unicode.length - a.unicode.length);
  const reverseByUnicode = new Map();
  const ambiguous = new Set();
  for (const glyph of profile.glyphs) {
    if (reverseByUnicode.has(glyph.unicode) && reverseByUnicode.get(glyph.unicode) !== glyph.legacy) {
      ambiguous.add(glyph.unicode);
    } else {
      reverseByUnicode.set(glyph.unicode, glyph.legacy);
    }
  }

  let result = "";
  for (let i = 0; i < unicodeText.length;) {
    const match = glyphs.find(glyph => unicodeText.startsWith(glyph.unicode, i));
    if (!match) {
      result += unicodeText[i];
      i += 1;
      continue;
    }
    if (ambiguous.has(match.unicode)) {
      throw new TypeError("Profile has ambiguous reverse mapping for " + match.unicode);
    }
    result += reverseByUnicode.get(match.unicode);
    i += match.unicode.length;
  }
  return result;
}

module.exports = {
  validateProfile,
  applySequenceRules,
  nudiAsciiToUnicode,
  unicodeToNudiAscii
};
