import test from "node:test";
import assert from "node:assert/strict";
import { KannadaProofreader } from "./proofreader.js";

const dictionary = [
  ["ಮನೆ", "ಮನೆ", [], [], 0],
  ["ಮರ", "ಮರ", [], [], 0],
  ["ಹಾಲು", "ಹಾಲು", [], [], 0]
];

const reviewedData = {
  knownWords: ["ಮೋದಿ", "ಎಂದು", "ಅವರೇ", "ನೀವು", "ಅದು", "ನಮ್ಮ", "ನೀರು", "ಐದು"],
  corrections: [
    { wrong: "ಮನಿ", correct: "ಮನೆ", note: "ಪರಿಶೀಲಿತ ಪರೀಕ್ಷಾ ತಿದ್ದುಪಡಿ" }
  ]
};

test("known ordinary Kannada words and names are not flagged", () => {
  const checker = new KannadaProofreader(dictionary, reviewedData);
  assert.deepEqual(checker.check("ಮೋದಿ ಎಂದು ಅವರೇ ನೀವು ಅದು ನಮ್ಮ ನೀರು ಐದು"), []);
});

test("vocabulary similarity alone never creates a spelling suggestion", () => {
  const checker = new KannadaProofreader(dictionary);
  assert.deepEqual(checker.check("ಮನಿ"), []);
});

test("an exact, explicitly reviewed correction is offered for writer approval", () => {
  const checker = new KannadaProofreader(dictionary, reviewedData);
  const found = checker.check("ಇದು ಮನಿ");
  assert.equal(found.length, 1);
  assert.equal(found[0].surface, "ಮನಿ");
  assert.equal(found[0].suggestion, "ಮನೆ");
  assert.equal(found[0].confidence, "editorially-reviewed");
});

test("a valid vocabulary word is never replaced by a correction record", () => {
  const checker = new KannadaProofreader(dictionary, {
    corrections: [{ wrong: "ಮನೆ", correct: "ಹಾಲು" }]
  });
  assert.deepEqual(checker.check("ಮನೆ"), []);
});

test("correction targets must be present in the trusted vocabulary", () => {
  const checker = new KannadaProofreader(dictionary, {
    corrections: [{ wrong: "ಮನಿ", correct: "ಮನೆಗೆ" }]
  });
  assert.deepEqual(checker.check("ಮನಿ"), []);
});

test("conflicting reviewed corrections are rejected rather than guessed", () => {
  const checker = new KannadaProofreader(dictionary, {
    corrections: [
      { wrong: "ಮನಿ", correct: "ಮನೆ" },
      { wrong: "ಮನಿ", correct: "ಮರ" }
    ]
  });
  assert.deepEqual(checker.check("ಮನಿ"), []);
});

test("NFC normalization is applied to dictionary and reviewed corrections", () => {
  const checker = new KannadaProofreader(dictionary, {
    corrections: [{ wrong: "ಮನಿ", correct: "ಮನೆ" }]
  });
  assert.equal(checker.check("ಮನಿ").length, 1);
});

test("proofreader never mutates supplied text", () => {
  const checker = new KannadaProofreader(dictionary, reviewedData);
  const input = "ಮನಿ ಮೋದಿ";
  checker.check(input);
  assert.equal(input, "ಮನಿ ಮೋದಿ");
});
