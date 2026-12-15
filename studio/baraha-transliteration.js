(() => {
  "use strict";

  const VOWELS = {
    a: ["ಅ", ""], aa: ["ಆ", "ಾ"], A: ["ಆ", "ಾ"], i: ["ಇ", "ಿ"], ii: ["ಈ", "ೀ"], I: ["ಈ", "ೀ"],
    u: ["ಉ", "ು"], uu: ["ಊ", "ೂ"], U: ["ಊ", "ೂ"], e: ["ಎ", "ೆ"], E: ["ಏ", "ೇ"],
    ai: ["ಐ", "ೈ"], o: ["ಒ", "ೊ"], O: ["ಓ", "ೋ"], au: ["ಔ", "ೌ"]
  };
  const CONSONANTS = {
    kh:"ಖ", gh:"ಘ", ch:"ಚ", chh:"ಛ", jh:"ಝ", Th:"ಠ", Dh:"ಢ", th:"ಥ", dh:"ಧ",
    ph:"ಫ", bh:"ಭ", sh:"ಶ", Sh:"ಷ", ng:"ಙ", ny:"ಞ",
    k:"ಕ", g:"ಗ", c:"ಚ", j:"ಜ", T:"ಟ", D:"ಡ", N:"ಣ", t:"ತ", d:"ದ",
    n:"ನ", p:"ಪ", b:"ಬ", m:"ಮ", y:"ಯ", r:"ರ", R:"ಱ", l:"ಲ", L:"ಳ",
    v:"ವ", w:"ವ", s:"ಸ", h:"ಹ", f:"ಫ", q:"ಕ", x:"ಕ್ಷ"
  };
  const ALIASES = new Map([
    ["kannada", "ಕನ್ನಡ"], ["kannadada", "ಕನ್ನಡದ"], ["kannadakke", "ಕನ್ನಡಕ್ಕೆ"],
    ["bharata", "ಭಾರತ"], ["bharatada", "ಭಾರತದ"], ["bharatakke", "ಭಾರತಕ್ಕೆ"],
    ["namma", "ನಮ್ಮ"], ["nanna", "ನನ್ನ"], ["hesaru", "ಹೆಸರು"],
    ["naadu", "ನಾಡು"], ["bhavishya", "ಭವಿಷ್ಯ"], ["enu", "ಏನು"],
    ["neevu", "ನೀವು"], ["nivu", "ನೀವು"], ["ಮನೆ", "ಮನೆ"]
  ]);

  function tokenize(input) {
    const parts = [];
    for (let i = 0; i < input.length;) {
      const rest = input.slice(i);
      let match = null, value = null;
      for (const key of Object.keys(VOWELS).sort((a, b) => b.length - a.length)) {
        if (rest.startsWith(key)) { match = key; value = { type: "vowel", key }; break; }
      }
      if (!match) {
        for (const key of Object.keys(CONSONANTS).sort((a, b) => b.length - a.length)) {
          if (rest.startsWith(key)) { match = key; value = { type: "consonant", value: CONSONANTS[key] }; break; }
        }
      }
      if (!match) { parts.push({ type: "literal", value: input[i] }); i++; }
      else { parts.push(value); i += match.length; }
    }
    return parts;
  }

  function transliterateWord(input) {
    const source = String(input || "");
    if (!source) return "";
    const alias = ALIASES.get(source.toLowerCase());
    if (alias) return alias;
    const parts = tokenize(source);
    let output = "", pendingConsonant = false;
    for (const part of parts) {
      if (part.type === "consonant") {
        if (pendingConsonant) output += "್";
        output += part.value;
        pendingConsonant = true;
      } else if (part.type === "vowel") {
        const vowel = VOWELS[part.key];
        output += pendingConsonant ? vowel[1] : vowel[0];
        pendingConsonant = false;
      } else {
        if (pendingConsonant) pendingConsonant = false;
        output += part.value;
      }
    }
    return output.normalize("NFC");
  }

  globalThis.BarahaKannadaTransliterator = Object.freeze({ transliterateWord });
  if (typeof module !== "undefined" && module.exports) module.exports = { transliterateWord };
})();