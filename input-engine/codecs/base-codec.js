"use strict";
class EncodingCodec {
  constructor(id, label) { this.id = id; this.label = label; }
  toUnicode(rawText) { return String(rawText ?? "").normalize("NFC"); }
  fromUnicode(unicodeText) { return String(unicodeText ?? "").normalize("NFC"); }
}
class UnicodeNfcCodec extends EncodingCodec {
  constructor() { super("unicode-nfc", "Unicode NFC"); }
}
module.exports = { EncodingCodec, UnicodeNfcCodec };
