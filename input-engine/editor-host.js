"use strict";

const { classifyTextEncoding, normalizeUnicode } = require("./encoding.js");
const { nudiAsciiToUnicode, unicodeToNudiAscii } = require("./nudi-converter.js");

const MODES = Object.freeze({
  AUTO: "auto",
  INTERNAL_KGP: "internal-kgp",
  PASS_THROUGH: "passthrough",
  MIGRATE_ASCII: "migrate-ascii"
});

const SOURCES = Object.freeze({
  BUILT_IN_KGP: "built-in-kgp",
  EXTERNAL_IME: "external-ime",
  UNICODE_INPUT: "unicode-input",
  LEGACY_IMPORT: "legacy-ascii-import",
  PLAIN_IMPORT: "plain-text-import",
  REPLACEMENT: "accha-replacement"
});

function assertVerifiedProfile(profile) {
  if (!profile || !profile.source || profile.source.verified !== true) {
    throw new TypeError("A verified Nudi profile is required for legacy import/export.");
  }
}

class EditorHost {
  constructor({
    kgp,
    converter = { nudiAsciiToUnicode, unicodeToNudiAscii },
    matcher = null,
    mode = MODES.AUTO,
    profile = null,
    driverRegistry = null,
    activeDriverId = null,
    codecRegistry = null,
    onChange = () => {},
    onKgpKey = () => {},
    onSourceChange = () => {}
  } = {}) {
    if (!Object.values(MODES).includes(mode)) throw new TypeError("Unknown input mode: " + mode);
    this.kgp = kgp || null;
    this.converter = converter;
    this.matcher = matcher;
    this.mode = mode;
    this.profile = profile;
    this.driverRegistry = driverRegistry;
    this.activeDriverId = activeDriverId;
    this.codecRegistry = codecRegistry;
    this.onChange = onChange;
    this.onKgpKey = onKgpKey;
    this.onSourceChange = onSourceChange;
    this.externalComposing = false;
    this.lastSource = SOURCES.UNICODE_INPUT;
    this.element = null;
    this._handlers = null;
  }

  setMode(mode) {
    if (!Object.values(MODES).includes(mode)) throw new TypeError("Unknown input mode: " + mode);
    this.mode = mode;
    this.kgp?.reset?.();
    // AUTO is deliberately non-intercepting. A browser cannot reliably tell
    // whether a legacy-font Nudi workflow is active from ASCII key events alone.
    this._setSource(mode === MODES.INTERNAL_KGP ? SOURCES.BUILT_IN_KGP : SOURCES.UNICODE_INPUT);
  }

  setProfile(profile) {
    this.profile = profile;
  }

  setDriver(driverId) {
    const next = this.driverRegistry?.get(driverId);
    if (!next) throw new TypeError("Unknown input driver: " + driverId);
    this.driverRegistry.get(this.activeDriverId)?.reset?.();
    this.kgp?.reset?.();
    this.activeDriverId = driverId;
    this._setSource(driverId === "passthrough" ? SOURCES.EXTERNAL_IME : "built-in-" + driverId);
  }

  ingestWithCodec(rawText, codecId) {
    const codec = this.codecRegistry?.get(codecId);
    if (!codec || typeof codec.toUnicode !== "function") throw new TypeError("Unknown encoding codec: " + codecId);
    const text = normalizeUnicode(codec.toUnicode(rawText));
    this.kgp?.reset?.();
    this.driverRegistry?.get(this.activeDriverId)?.reset?.();
    this._setSource(codecId === "unicode-nfc" ? SOURCES.PLAIN_IMPORT : SOURCES.LEGACY_IMPORT);
    this._emit(text, this.lastSource);
    return text;
  }

  exportWithCodec(text, codecId) {
    const codec = this.codecRegistry?.get(codecId);
    if (!codec || typeof codec.fromUnicode !== "function") throw new TypeError("Unknown encoding codec: " + codecId);
    return codec.fromUnicode(normalizeUnicode(text));
  }

  attach(element) {
    this.detach();
    if (!element || typeof element.addEventListener !== "function") {
      throw new TypeError("EditorHost.attach requires a DOM input or editable element.");
    }
    this.element = element;
    const onCompositionStart = () => {
      this.externalComposing = true;
      this.kgp?.reset?.();
      this._setSource(SOURCES.EXTERNAL_IME);
    };
    const onCompositionEnd = () => {
      this.externalComposing = false;
      this._syncExternalValue(SOURCES.EXTERNAL_IME);
    };
    const onInput = event => {
      if (event?.isComposing || this.externalComposing) return;
      this._syncExternalValue(SOURCES.UNICODE_INPUT);
    };
    const onKeyDown = event => this.handleKeyDown(event);
    element.addEventListener("compositionstart", onCompositionStart);
    element.addEventListener("compositionend", onCompositionEnd);
    element.addEventListener("input", onInput);
    element.addEventListener("keydown", onKeyDown);
    this._handlers = { onCompositionStart, onCompositionEnd, onInput, onKeyDown };
    this._syncExternalValue(SOURCES.UNICODE_INPUT);
    return this;
  }

  detach() {
    if (this.element && this._handlers) {
      this.element.removeEventListener("compositionstart", this._handlers.onCompositionStart);
      this.element.removeEventListener("compositionend", this._handlers.onCompositionEnd);
      this.element.removeEventListener("input", this._handlers.onInput);
      this.element.removeEventListener("keydown", this._handlers.onKeyDown);
    }
    this.element = null;
    this._handlers = null;
    this.externalComposing = false;
  }

  handleKeyDown(event) {
    if (!event || this.externalComposing || event.isComposing || event.keyCode === 229) return false;

    // When a registry driver is selected, it is the sole owner of key synthesis.
    // A pass-through driver returns handled:false and leaves the OS/IME untouched.
    const selectedDriver = this.driverRegistry?.get(this.activeDriverId);
    if (selectedDriver) {
      const currentText = this.element && typeof this.element.value === "string" ? this.element.value : "";
      const start = this.element?.selectionStart ?? currentText.length;
      const end = this.element?.selectionEnd ?? start;
      const result = selectedDriver.onKeyDown(event, { text: currentText, selectionStart: start, selectionEnd: end });
      if (!result?.handled) return false;
      event.preventDefault?.();
      if (typeof result.text === "string" && this.element && result.text !== currentText) {
        this.element.value = normalizeUnicode(result.text);
        const caretStart = result.selectionStart ?? this.element.value.length;
        const caretEnd = result.selectionEnd ?? caretStart;
        this.element.setSelectionRange?.(caretStart, caretEnd);
        this._emit(this.element.value, "built-in-" + selectedDriver.id);
      }
      this._setSource("built-in-" + selectedDriver.id);
      return true;
    }
    if (this.mode !== MODES.INTERNAL_KGP || !this.kgp) return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    if (event.key === "Tab" || event.key === "Escape" || event.key === "ArrowLeft" ||
        event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown" ||
        event.key === "Home" || event.key === "End" || event.key === "Delete") return false;

    const result = this.kgp.handleKey(event.key);
    if (!result || !result.handled) return false;
    event.preventDefault?.();
    this._setSource(SOURCES.BUILT_IN_KGP);
    // The editor-specific bridge owns selection, cursor and undo integration.
    // KgpEngine never writes into the DOM or races an external IME.
    this.onKgpKey({ event, result, element: this.element, source: SOURCES.BUILT_IN_KGP });
    return true;
  }

  _syncExternalValue(source) {
    if (!this.element) return;
    const value = typeof this.element.value === "string"
      ? this.element.value
      : (this.element.textContent || "");
    const normalized = normalizeUnicode(value);
    this.kgp?.reset?.();
    this._setSource(source);
    this._emit(normalized, source);
  }

  ingest(rawText, { encoding = "auto", profile = this.profile } = {}) {
    const raw = String(rawText ?? "");
    const detected = classifyTextEncoding(raw);
    let text;
    let source;

    if (encoding === "unicode" || encoding === "utf-8") {
      text = normalizeUnicode(raw);
      source = SOURCES.PLAIN_IMPORT;
    } else if (encoding === "legacy-nudi-ascii") {
      assertVerifiedProfile(profile);
      text = this.converter.nudiAsciiToUnicode(raw, profile);
      source = SOURCES.LEGACY_IMPORT;
    } else if (encoding === "plain-text") {
      if (detected === "legacy-byte-candidate") {
        throw new TypeError("Input resembles legacy byte text; choose a verified profile explicitly.");
      }
      text = normalizeUnicode(raw);
      source = SOURCES.PLAIN_IMPORT;
    } else if (encoding === "auto") {
      if (detected === "legacy-byte-candidate" || detected === "ambiguous-ascii" ||
          detected === "mixed-unicode-and-byte-range") {
        throw new TypeError("Encoding is ambiguous. Choose Unicode text or an explicit legacy Nudi profile.");
      }
      text = normalizeUnicode(raw);
      source = SOURCES.PLAIN_IMPORT;
    } else {
      throw new TypeError("Unsupported import encoding: " + encoding);
    }

    this.kgp?.reset?.();
    this._setSource(source);
    this._emit(text, source);
    return text;
  }

  applyMatchReplacement(text, match, replacement, preserveSuffix = true) {
    if (!this.matcher || typeof this.matcher.applyReplacement !== "function") {
      throw new TypeError("A compatible matcher is required for replacements.");
    }
    const next = this.matcher.applyReplacement(text, match, replacement, preserveSuffix).normalize("NFC");
    this.kgp?.reset?.();
    this._setSource(SOURCES.REPLACEMENT);
    this._emit(next, SOURCES.REPLACEMENT);
    return next;
  }

  exportUnicode(text) {
    return normalizeUnicode(text);
  }

  exportLegacyNudiAscii(text, profile = this.profile) {
    assertVerifiedProfile(profile);
    return this.converter.unicodeToNudiAscii(text, profile);
  }

  _setSource(source) {
    if (this.lastSource === source) return;
    this.lastSource = source;
    this.onSourceChange({ source, mode: this.mode });
  }

  _emit(text, source) {
    const normalized = normalizeUnicode(text);
    const matches = this.matcher?.scanText?.(normalized) || [];
    this.onChange({ text: normalized, matches, source, encoding: "unicode-nfc" });
  }
}

module.exports = { EditorHost, MODES, SOURCES };
