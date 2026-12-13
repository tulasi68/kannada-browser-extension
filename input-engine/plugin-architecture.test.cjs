const test = require("node:test");
const assert = require("node:assert/strict");
const { DriverRegistry, CodecRegistry, PassThroughDriver, InputDriver, BarahaPhoneticDriver, AutoDetectSniffer } = require("./core/index.js");

test("driver and codec registries are independent and reject duplicate IDs", () => {
  const drivers = new DriverRegistry(), codecs = new CodecRegistry();
  drivers.register(new PassThroughDriver());
  codecs.register({ id: "passthrough", label: "not a driver" });
  assert.equal(drivers.get("passthrough").id, "passthrough");
  assert.equal(codecs.get("passthrough").id, "passthrough");
  assert.throws(() => drivers.register(new PassThroughDriver()), /Duplicate/u);
});

test("pass-through driver never consumes keyboard events", () => {
  assert.deepEqual(new PassThroughDriver().onKeyDown({ key: "k" }, { text: "", selectionStart: 0, selectionEnd: 0 }), { handled: false });
});

test("profiled phonetic driver waits for a longer sequence and replaces selection", () => {
  const driver = new BarahaPhoneticDriver({ mappings: { k: "ಕ", ka: "ಕ", kha: "ಖ" } });
  const doc = { text: "abc", selectionStart: 1, selectionEnd: 2 };
  assert.equal(driver.onKeyDown({ key: "k" }, doc).pending, true);
  assert.equal(driver.onKeyDown({ key: "h" }, doc).pending, true);
  const result = driver.onKeyDown({ key: "a" }, doc);
  assert.equal(result.text, "aಖc");
  driver.reset();
  const direct = new BarahaPhoneticDriver({ mappings: { ka: "ಕ" } });
  direct.onKeyDown({ key: "k" }, doc);
  const committed = direct.onKeyDown({ key: "a" }, doc);
  assert.equal(committed.text, "aಕc");
  assert.equal(committed.selectionStart, 2);
});

test("sniffer never guesses Nudi versus Baraha for legacy byte-range input", () => {
  const result = new AutoDetectSniffer().inspect("abc£");
  assert.equal(result.status, "choice-required");
  assert.deepEqual(result.candidates, ["nudi-ascii", "baraha-brh"]);
});

test("sniffer requires explicit interpretation for plain ASCII", () => {
  assert.equal(new AutoDetectSniffer().inspect("hello").status, "choice-required");
});
