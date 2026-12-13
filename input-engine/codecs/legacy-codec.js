"use strict";
const { EncodingCodec } = require("./base-codec.js");
const { validateProfile, nudiAsciiToUnicode, unicodeToNudiAscii } = require("../nudi-converter.js");
class ProfiledLegacyCodec extends EncodingCodec {
  constructor({ id, label, profile, decode = nudiAsciiToUnicode, encode = unicodeToNudiAscii }) {
    super(id, label);
    validateProfile(profile);
    if (profile.source?.verified !== true) throw new TypeError("Legacy codec profile must be verified before use.");
    this.profile = profile;
    this.decode = decode;
    this.encode = encode;
  }
  toUnicode(rawText) { return this.decode(rawText, this.profile).normalize("NFC"); }
  fromUnicode(unicodeText) { return this.encode(String(unicodeText ?? "").normalize("NFC"), this.profile); }
}
class NudiAsciiCodec extends ProfiledLegacyCodec {
  constructor(profile) { super({ id: profile.id, label: profile.name, profile }); }
}
class BarahaAnsiCodec extends ProfiledLegacyCodec {
  constructor(profile, converter) {
    super({ id: profile.id, label: profile.name, profile, decode: converter?.toUnicode, encode: converter?.fromUnicode });
    if (!converter?.toUnicode || !converter?.fromUnicode) throw new TypeError("Baraha ANSI codec requires its own verified converter.");
  }
}
module.exports = { ProfiledLegacyCodec, NudiAsciiCodec, BarahaAnsiCodec };
