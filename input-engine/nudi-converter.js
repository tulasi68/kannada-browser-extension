"use strict";

const { normalizeUnicode } = require("./encoding.js");

function validateProfile(profile) {
  if (!profile || typeof profile !== "object") throw new TypeError("A Nudi profile is required.");
  if (!profile.id || !profile.version) throw new TypeError("Nudi profile id and version are required.");
  if (!Array.isArray(profile.glyphs) || profile.glyphs.length === 0) {
    throw new TypeError("Nudi profile must contain a verified glyph table.");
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

function nudiAsciiToUnicode(input, profile) {
  validateProfile(profile);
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
  const reordered = applySequenceRules(tokens, profile.sequenceRules || []);
  return normalizeUnicode(reordered.join(""));
}

function unicodeToNudiAscii(input, profile) {
  validateProfile(profile);
  const reverse = new Map();
  const ambiguous = new Set();
  for (const glyph of profile.glyphs) {
    if (reverse.has(glyph.unicode) && reverse.get(glyph.unicode) !== glyph.legacy) {
      ambiguous.add(glyph.unicode);
    } else {
      reverse.set(glyph.unicode, glyph.legacy);
    }
  }
  const text = normalizeUnicode(input);
  let result = "";
  for (const character of text) {
    if (ambiguous.has(character)) {
      throw new TypeError("Profile has ambiguous reverse mapping for " + character);
    }
    result += reverse.get(character) ?? character;
  }
  return result;
}

module.exports = {
  validateProfile,
  applySequenceRules,
  nudiAsciiToUnicode,
  unicodeToNudiAscii
};
