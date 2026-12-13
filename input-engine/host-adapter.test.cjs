const test = require("node:test");
const assert = require("node:assert/strict");
const { classifyTextEncoding } = require("./encoding.js");
const { validateProfile, nudiAsciiToUnicode, unicodeToNudiAscii } = require("./nudi-converter.js");
const { EditorHost, MODES, SOURCES } = require("./editor-host.js");

const fixtureProfile = {
  id: "test-fixture",
  version: "1.0.0",
  name: "Test-only mapping",
  encoding: "legacy-font-byte-map",
  source: { provenance: "synthetic unit-test fixture", verified: true },
  glyphs: [
    { legacy: "K", unicode: "ಕ", kind: "consonant" },
    { legacy: "aa", unicode: "ಾ", kind: "matra" },
    { legacy: "i", unicode: "ಿ", kind: "matra" },
    { legacy: "e", unicode: "ೆ", kind: "matra" },
    { legacy: "A", unicode: "ಾ", kind: "matra" }
  ],
  sequenceRules: [
    { id: "test-o-matra", from: ["ೆ", "ಾ"], to: ["ೊ"] }
  ]
};

test("ASCII remains ambiguous and is never silently classified as Nudi", () => {
  assert.equal(classifyTextEncoding("hello"), "ambiguous-ascii");
  assert.equal(classifyTextEncoding("Kaa"), "ambiguous-ascii");
  assert.equal(classifyTextEncoding("ಕನ್ನಡ"), "unicode");
  assert.equal(classifyTextEncoding("abc\u00a3"), "legacy-byte-candidate");
});

test("profile rejects duplicate legacy sequences instead of silently overwriting", () => {
  assert.throws(() => validateProfile({
    ...fixtureProfile,
    glyphs: [...fixtureProfile.glyphs, { legacy: "K", unicode: "ಖ", kind: "consonant" }]
  }), /Duplicate legacy sequence/u);
});

test("legacy conversion applies declared split-matra rules and round-trips", () => {
  assert.equal(nudiAsciiToUnicode("Kaa", fixtureProfile), "ಕಾ");
  assert.equal(nudiAsciiToUnicode("Ki", fixtureProfile), "ಕಿ");
  assert.equal(nudiAsciiToUnicode("KeA", fixtureProfile), "ಕೋ");
  assert.equal(unicodeToNudiAscii("ಕೋ", fixtureProfile), "KeA");
  assert.throws(() => nudiAsciiToUnicode("Kaa"), /profile is required/u);
});

test("reverse conversion refuses ambiguous reverse glyphs", () => {
  const profile = {
    ...fixtureProfile,
    glyphs: [...fixtureProfile.glyphs, { legacy: "Q", unicode: "ಕ", kind: "consonant" }]
  };
  assert.throws(() => unicodeToNudiAscii("ಕ", profile), /ambiguous reverse mapping/u);
});

test("AUTO never intercepts keys; only explicit INTERNAL_KGP owns mapped keys", () => {
  const calls = [];
  const kgp = {
    reset() {},
    handleKey(key) { calls.push(key); return { handled: true, text: "ಕ", state: "CONSONANT_ACTIVE" }; }
  };
  const host = new EditorHost({ kgp, mode: MODES.AUTO, onKgpKey: value => calls.push(value.result.text) });
  let prevented = false;
  assert.equal(host.handleKeyDown({ key: "k", preventDefault() { prevented = true; } }), false);
  assert.equal(prevented, false);
  assert.deepEqual(calls, []);

  host.setMode(MODES.INTERNAL_KGP);
  assert.equal(host.handleKeyDown({ key: "k", preventDefault() { prevented = true; } }), true);
  assert.equal(prevented, true);
  assert.deepEqual(calls, ["k", "ಕ"]);
});

test("external IME composition suspends internal KGP ownership", () => {
  const calls = [];
  const host = new EditorHost({
    kgp: { reset() {}, handleKey(key) { calls.push(key); return { handled: true }; } },
    mode: MODES.INTERNAL_KGP
  });
  host.externalComposing = true;
  assert.equal(host.handleKeyDown({ key: "k", preventDefault() {} }), false);
  assert.deepEqual(calls, []);
});

test("plain ASCII paste requires an explicit interpretation; Unicode import normalizes NFC", () => {
  const host = new EditorHost();
  assert.throws(() => host.ingest("Kaa"), /ambiguous/u);
  assert.equal(host.ingest("ಕನ್ನಡ", { encoding: "unicode" }), "ಕನ್ನಡ");
  assert.throws(() => host.ingest("Kaa", { encoding: "legacy-nudi-ascii" }), /verified Nudi profile/u);
  assert.equal(host.ingest("Kaa", { encoding: "legacy-nudi-ascii", profile: fixtureProfile }), "ಕಾ");
});

test("external input resets the internal KGP state and reports normalized Unicode", () => {
  let resetCount = 0;
  let latest;
  const host = new EditorHost({
    kgp: { reset() { resetCount++; } },
    onChange: value => { latest = value; }
  });
  const fake = {
    value: "ಕನ್ನಡ",
    addEventListener() {},
    removeEventListener() {}
  };
  host.attach(fake);
  assert.ok(resetCount > 0);
  assert.equal(latest.text, "ಕನ್ನಡ");
  assert.equal(latest.encoding, "unicode-nfc");
  assert.equal(latest.source, SOURCES.UNICODE_INPUT);
  host.detach();
});
