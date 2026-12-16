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
  const conflict = checker.check("ಮನಿ");
  assert.equal(conflict.length, 1);
  assert.equal(conflict[0].kind, "conflict");
  assert.equal(conflict[0].suggestion, null);
  assert.deepEqual(conflict[0].suggestions, ["ಮನೆ", "ಮರ"]);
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


test("sentence-derived typo entries are offered only in their reviewed context", () => {
  const data = {
    knownWords: ["ದಕ್ಷಿಣದ", "ಹೇಳಿದ್ದೆನಲ್ಲ", "ಗೊತ್ತಾ", "ಯಾಕೆ", "ಹೋಗಬೇಕು"],
    corrections: [
      { wrong: "ದಕ್ಷಣದ", correct: "ದಕ್ಷಿಣದ", contextPhrase: "ನಾನು ದಕ್ಷಣದ ಕಡೆ" },
      { wrong: "ಹಳಿದ್ದೆನಲ್ಲ", correct: "ಹೇಳಿದ್ದೆನಲ್ಲ", contextPhrase: "ಎಂದ ಹಳಿದ್ದೆನಲ್ಲ, ಗತ್ತಾ?" },
      { wrong: "ಗತ್ತಾ", correct: "ಗೊತ್ತಾ", contextPhrase: "ಹಳಿದ್ದೆನಲ್ಲ, ಗತ್ತಾ?" },
      { wrong: "ಯಕೆ", correct: "ಯಾಕೆ", contextPhrase: "ಗತ್ತಾ? ಯಕೆ" },
      { wrong: "ಹಗಬೇಕ", correct: "ಹೋಗಬೇಕು", contextPhrase: "ಹಿಂದಕ್ಕೆ ಹಗಬೇಕ?" }
    ]
  };
  const checker = new KannadaProofreader([], data);
  const intended = "ನಾನು ದಕ್ಷಣದ ಕಡೆ ಹೋಗತ್ತಿದ್ದೆ ಎಂದ ಹಳಿದ್ದೆನಲ್ಲ, ಗತ್ತಾ? ಯಕೆ ಹಿಂದಕ್ಕೆ ಹಗಬೇಕ?";
  assert.deepEqual(
    checker.check(intended).filter(item => item.type === "spelling").map(item => item.suggestion),
    ["ದಕ್ಷಿಣದ", "ಹೇಳಿದ್ದೆನಲ್ಲ", "ಗೊತ್ತಾ", "ಯಾಕೆ", "ಹೋಗಬೇಕು"]
  );
  assert.deepEqual(checker.check("ದಕ್ಷಣದ ಪ್ರದೇಶಕ್ಕೆ ಹೋಗಬೇಕು"), []);
  assert.deepEqual(checker.check("ಅವಳು ಗತ್ತಾ ಎಂದು ಕೇಳಿದಳು"), []);
  assert.deepEqual(checker.check("ನಾನು ಯಕೆ ಬಂದೆ?"), []);

  // The approved phrase may occur in one sentence, but it must not authorize
  // the same typo when it appears again in a different sentence.
  const repeated = checker.check(
    "ನಾನು ದಕ್ಷಣದ ಕಡೆ ಹೋಗತ್ತಿದ್ದೆ. ದಕ್ಷಣದ ಪ್ರದೇಶಕ್ಕೆ ಹೋಗಬೇಡ."
  ).filter(item => item.type === "spelling");
  assert.equal(repeated.length, 1);
  assert.equal(repeated[0].surface, "ದಕ್ಷಣದ");
  assert.equal(repeated[0].start, "ನಾನು ".length);
  assert.equal(
    checker.check("ನಾನು ದಕ್ಷಣದ ಕಡೆ ಹೋಗತ್ತಿದ್ದೆ. ನಾನು ದಕ್ಷಣದ ಕಡೆ ತಿರುಗಿದೆ.")
      .filter(item => item.type === "spelling").length,
    2
  );
});

test("valid colloquial and literary forms are not changed by unrelated corrections", () => {
  const checker = new KannadaProofreader([], {
    knownWords: ["ಹೋಗತ್ತಿದ್ದೆ", "ಹೇಳಿದ್ದೆನಲ್ಲ", "ಗತ್ತಾ", "ಯಾಕೆ", "ಹೋಗಬೇಕು"],
    corrections: [
      { wrong: "ಹಗಬೇಕ", correct: "ಹೋಗಬೇಕು", contextPhrase: "ಹಿಂದಕ್ಕೆ ಹಗಬೇಕ?" }
    ]
  });
  assert.deepEqual(checker.check("ನಾನು ಹೋಗತ್ತಿದ್ದೆ ಎಂದು ಹೇಳಿದ್ದೆನಲ್ಲ, ಗತ್ತಾ?"), []);
  assert.deepEqual(checker.check("ಅವನು ಹಿಂದಕ್ಕೆ ಹೋಗಬೇಕು."), []);
});
