"use strict";
class InputDriver {
  constructor(id, label) {
    if (!id || !label) throw new TypeError("Driver id and label are required.");
    this.id = id;
    this.label = label;
  }
  reset() {}
  onKeyDown() { return { handled: false }; }
}
class PassThroughDriver extends InputDriver {
  constructor() { super("passthrough", "External IME / Unicode"); }
}
class KgpDriver extends InputDriver {
  constructor(engine) {
    super("kgp", "KGP (built-in)");
    if (!engine || typeof engine.handleKey !== "function") throw new TypeError("KgpDriver requires a KGP engine.");
    this.engine = engine;
    this.anchor = null;
    this.lastEnd = null;
  }
  reset() {
    this.engine.reset?.();
    this.anchor = null;
    this.lastEnd = null;
  }
  onKeyDown(event, docState) {
    if (!event || event.isComposing || event.keyCode === 229 ||
        event.ctrlKey || event.metaKey || event.altKey) return { handled: false };
    if (this.anchor !== null && docState.selectionStart !== this.lastEnd) this.reset();
    if (this.anchor === null) this.anchor = docState.selectionStart;
    const result = this.engine.handleKey(event.key);
    if (!result?.handled) return { handled: false };
    const composed = String(result.text ?? this.engine.getText?.() ?? "").normalize("NFC");
    const replaceEnd = this.lastEnd ?? docState.selectionEnd;
    const text = docState.text.slice(0, this.anchor) + composed + docState.text.slice(replaceEnd);
    this.lastEnd = this.anchor + composed.length;
    return {
      handled: true,
      text: text.normalize("NFC"),
      selectionStart: this.lastEnd,
      selectionEnd: this.lastEnd,
      state: result.state
    };
  }
}
module.exports = { InputDriver, PassThroughDriver, KgpDriver };
