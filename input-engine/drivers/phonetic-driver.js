"use strict";
const { InputDriver } = require("../core/input-driver.js");

/**
 * Profile-driven transliteration driver. The mapping profile is deliberately
 * separate from the engine; only verified profile entries should be shipped.
 * A key sequence is committed only when it is a complete mapping and cannot
 * be extended to a longer mapping. Unmapped input is returned to the host.
 */
class ProfiledSequenceDriver extends InputDriver {
  constructor({ id, label, mappings, maxPending = 8 }) {
    super(id, label);
    if (!mappings || typeof mappings !== "object" || Array.isArray(mappings)) throw new TypeError("A mapping object is required.");
    this.mappings = new Map(Object.entries(mappings));
    this.maxPending = maxPending;
    this.pending = "";
    this.maxKeyLength = Math.max(1, ...[...this.mappings.keys()].map(key => key.length));
  }
  reset() { this.pending = ""; }
  onKeyDown(event, docState) {
    if (!event || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) {
      return { handled: false };
    }
    const candidate = this.pending + event.key;
    const exact = this.mappings.get(candidate);
    const hasLonger = [...this.mappings.keys()].some(key => key.startsWith(candidate) && key.length > candidate.length);
    if (exact && !hasLonger) {
      this.pending = "";
      const start = docState.selectionStart;
      const end = docState.selectionEnd;
      const text = docState.text.slice(0, start) + exact + docState.text.slice(end);
      const caret = start + exact.length;
      return { handled: true, text: text.normalize("NFC"), selectionStart: caret, selectionEnd: caret };
    }
    if (hasLonger && candidate.length <= this.maxPending && candidate.length <= this.maxKeyLength) {
      this.pending = candidate;
      return { handled: true, pending: true, text: docState.text, selectionStart: docState.selectionStart, selectionEnd: docState.selectionEnd };
    }
    if (exact) {
      this.pending = "";
      const start = docState.selectionStart, end = docState.selectionEnd;
      const text = docState.text.slice(0, start) + exact + docState.text.slice(end);
      const caret = start + exact.length;
      return { handled: true, text: text.normalize("NFC"), selectionStart: caret, selectionEnd: caret };
    }
    // Unknown sequence: clear the pending buffer and let the host handle the
    // current key normally; host should expose a literal-flush policy.
    this.pending = "";
    return { handled: false, flushPending: candidate.slice(0, -1) };
  }
}
class BarahaPhoneticDriver extends ProfiledSequenceDriver {
  constructor(profile) {
    super({ id: "baraha-phonetic", label: "Baraha-style phonetic", mappings: profile.mappings, maxPending: profile.maxPending });
  }
}
class InscriptDriver extends ProfiledSequenceDriver {
  constructor(profile) {
    super({ id: "inscript", label: "InScript", mappings: profile.mappings, maxPending: profile.maxPending });
  }
}
module.exports = { ProfiledSequenceDriver, BarahaPhoneticDriver, InscriptDriver };
