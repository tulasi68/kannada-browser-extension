"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { KannadaMorphologyEngine } = require("../morphology-engine.js");

test("KannadaMorphologyEngine accepts Set knownRoots from KannadaProofreader", () => {
  const roots = new Set(["ಮನೆ", "ಮರ"]);
  const engine = new KannadaMorphologyEngine({}, { knownRoots: roots });

  assert.equal(engine.knownRoots.size, 2);
  assert.equal(engine.knownRoots.has("ಮನೆ"), true);
  assert.equal(engine.knownRoots.has("ಮರ"), true);
});

test("KannadaMorphologyEngine continues to accept array knownRoots", () => {
  const engine = new KannadaMorphologyEngine({}, { knownRoots: ["ಮನೆ"] });

  assert.equal(engine.knownRoots.size, 1);
  assert.equal(engine.knownRoots.has("ಮನೆ"), true);
});

test("KannadaProofreader initialises with the Set-backed vocabulary used by content.js", () => {
  globalThis.KannadaMorphologyEngine = KannadaMorphologyEngine;
  const { KannadaProofreader } = require("../studio/proofreader.js");
  const entries = [["ಮನೆ", "ಮನೆ", [], [], false], ["ಮರ", "ಮರ", [], [], false]];

  assert.doesNotThrow(() => {
    const checker = new KannadaProofreader(entries, null, {});
    assert.deepEqual(checker.check("ಮನೆ ಮರ"), []);
  });
});
