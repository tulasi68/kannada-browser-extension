"use strict";
const { classifyTextEncoding, normalizeUnicode } = require("../encoding.js");
class AutoDetectSniffer {
  inspect(input) {
    const text = String(input ?? "");
    const classification = classifyTextEncoding(text);
    if (classification === "unicode") return { status: "identified", codecId: "unicode-nfc", text: normalizeUnicode(text) };
    // Byte-range evidence can indicate a legacy font, but cannot distinguish
    // Nudi from Baraha safely. Never guess a vendor codec.
    if (classification === "legacy-byte-candidate" || classification === "mixed-unicode-and-byte-range") {
      return { status: "choice-required", candidates: ["nudi-ascii", "baraha-brh"], reason: "Legacy byte-range characters do not uniquely identify a font encoding." };
    }
    return { status: "choice-required", candidates: ["unicode-nfc", "nudi-ascii", "baraha-brh"], reason: "Plain ASCII is ambiguous; select the source encoding." };
  }
}
module.exports = { AutoDetectSniffer };
