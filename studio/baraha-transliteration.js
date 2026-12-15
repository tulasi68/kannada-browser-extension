(() => {
  "use strict";

  // Practical, opt-in phonetic transliteration. Longest matches win.
  // Uppercase T/D/N/L/Sh distinguish retroflex sounds in Baraha-style typing.
  const VOWELS = {
    aa:["ಆ","ಾ"], A:["ಆ","ಾ"], a:["ಅ",""],
    ii:["ಈ","ೀ"], ee:["ಈ","ೀ"], I:["ಈ","ೀ"], i:["ಇ","ಿ"],
    uu:["ಊ","ೂ"], oo:["ಊ","ೂ"], U:["ಊ","ೂ"], u:["ಉ","ು"],
    ai:["ಐ","ೈ"], e:["ಎ","ೆ"], E:["ಏ","ೇ"], ē:["ಏ","ೇ"],
    au:["ಔ","ೌ"], o:["ಒ","ೊ"], O:["ಓ","ೋ"]
  };
  const CONSONANTS = {
    ksh:"ಕ್ಷ", kSh:"ಕ್ಷ", jny:"ಜ್ಞ", dny:"ಜ್ಞ",
    kh:"ಖ", gh:"ಘ", chh:"ಛ", ch:"ಚ", jh:"ಝ",
    Th:"ಠ", Dh:"ಢ", th:"ಥ", dh:"ಧ", ph:"ಫ", bh:"ಭ",
    Sh:"ಷ", sh:"ಶ", ng:"ಙ", ny:"ಞ",
    k:"ಕ", g:"ಗ", c:"ಚ", j:"ಜ", T:"ಟ", D:"ಡ", N:"ಣ",
    t:"ತ", d:"ದ", n:"ನ", p:"ಪ", b:"ಬ", m:"ಮ", y:"ಯ",
    r:"ರ", R:"ಱ", l:"ಲ", L:"ಳ", v:"ವ", w:"ವ", s:"ಸ",
    h:"ಹ", f:"ಫ", q:"ಕ", x:"ಕ್ಷ"
  };
  const MARKS = { M:"ಂ", H:"ಃ", "~M":"ँ" };
  const ALIASES = new Map(Object.entries({
    kannada:"ಕನ್ನಡ", kannadada:"ಕನ್ನಡದ", kannadakke:"ಕನ್ನಡಕ್ಕೆ",
    bharata:"ಭಾರತ", bharatada:"ಭಾರತದ", bharatakke:"ಭಾರತಕ್ಕೆ",
    namma:"ನಮ್ಮ", nanna:"ನನ್ನ", nimma:"ನಿಮ್ಮ", nimma:"ನಿಮ್ಮ",
    hesaru:"ಹೆಸರು", naanu:"ನಾನು", naavu:"ನಾವು", neevu:"ನೀವು",
    nivu:"ನೀವು", avanu:"ಅವನು", avalu:"ಅವಳು", avaru:"ಅವರು",
    mane:"ಮನೆ", manege:"ಮನೆಗೆ", neeru:"ನೀರು", hannu:"ಹಣ್ಣು",
    haalu:"ಹಾಲು", amma:"ಅಮ್ಮ", appa:"ಅಪ್ಪ", akka:"ಅಕ್ಕ",
    anna:"ಅಣ್ಣ", makkaLu:"ಮಕ್ಕಳು", makklu:"ಮಕ್ಕಳು",
    bhavishya:"ಭವಿಷ್ಯ", naadu:"ನಾಡು", enu:"ಏನು",
    ide:"ಇದೆ", illa:"ಇಲ್ಲ", endu:"ಎಂದು", matte:"ಮತ್ತೆ",
    mattonme:"ಮತ್ತೊಮ್ಮೆ", kannadadalli:"ಕನ್ನಡದಲ್ಲಿ", jnyana:"ಜ್ಞಾನ", jnana:"ಜ್ಞಾನ"
  }));

  const VOWEL_KEYS = Object.keys(VOWELS).sort((a,b)=>b.length-a.length);
  const CONSONANT_KEYS = Object.keys(CONSONANTS).sort((a,b)=>b.length-a.length);
  const MARK_KEYS = Object.keys(MARKS).sort((a,b)=>b.length-a.length);

  function transliterateWord(input) {
    const source = String(input ?? "");
    if (!source) return "";
    const alias = ALIASES.get(source.toLowerCase());
    if (alias) return alias;

    let output = "", pendingConsonant = false, i = 0;
    while (i < source.length) {
      const rest = source.slice(i);
      let key = VOWEL_KEYS.find(item => rest.startsWith(item));
      if (key) {
        const vowel = VOWELS[key];
        output += pendingConsonant ? vowel[1] : vowel[0];
        pendingConsonant = false;
        i += key.length;
        continue;
      }
      key = CONSONANT_KEYS.find(item => rest.startsWith(item));
      if (key) {
        if (pendingConsonant) output += "್";
        output += CONSONANTS[key];
        pendingConsonant = true;
        i += key.length;
        continue;
      }
      key = MARK_KEYS.find(item => rest.startsWith(item));
      if (key) {
        output += MARKS[key];
        pendingConsonant = false;
        i += key.length;
        continue;
      }
      const char = source[i++];
      // Unknown characters are preserved rather than silently discarded.
      output += char;
      pendingConsonant = false;
    }
    return output.normalize("NFC");
  }

  function transliterateText(input) {
    return String(input ?? "").replace(/[A-Za-z~]+/gu, word => transliterateWord(word));
  }

  const api = Object.freeze({ transliterateWord, transliterateText });
  globalThis.BarahaKannadaTransliterator = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
