import test from "node:test";
import assert from "node:assert/strict";
import { KannadaProofreader, oneEditApart } from "./proofreader.js";

const dictionary = [
  ["ಮನೆ", "ಮನೆ", [], [], 0],
  ["ಹೋಗುತ್ತಿದ್ದೇನೆ", "ಹೋಗುತ್ತಿದ್ದೇನೆ", [], [], 0],
  ["ವೃಕ್ಷ", "ಮರ", [], [], 1]
];

test("one-edit comparison handles insertions, deletions and substitutions", () => {
  assert.equal(oneEditApart("ಮನೆ", "ಮನ"), true);
  assert.equal(oneEditApart("ಮನೆ", "ಮನೆಗೆ"), false);
  assert.equal(oneEditApart("ಮನೆ", "ಮನೆ"), false);
});

test("known forms and alternatives are not flagged", () => {
  const checker = new KannadaProofreader(dictionary);
  assert.deepEqual(checker.check("ಮನೆ ಮರ"), []);
});

test("a single unambiguous near-match is offered as a review suggestion", () => {
  const checker = new KannadaProofreader(dictionary);
  const found = checker.check("ಹೋಗುತಿದ್ದೇನೆ");
  assert.equal(found.length, 1);
  assert.equal(found[0].suggestion, "ಹೋಗುತ್ತಿದ್ದೇನೆ");
  assert.equal(found[0].confidence, "review");
});

test("ambiguous source entries are not used as spelling corrections", () => {
  const checker = new KannadaProofreader(dictionary);
  assert.deepEqual(checker.check("ವೃಕ್ಷ"), []);
});

test("proofreader never mutates the supplied text", () => {
  const checker = new KannadaProofreader(dictionary);
  const input = "ಹೋಗುತಿದ್ದೇನೆ";
  checker.check(input);
  assert.equal(input, "ಹೋಗುತಿದ್ದೇನೆ");
});
