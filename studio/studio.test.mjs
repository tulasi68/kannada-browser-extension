import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");

test("standalone studio is separate from the browser extension entry point", () => {
  const html = read("studio/index.html");
  assert.match(html, /id="editor"/u);
  assert.match(html, /ತಿರುಳು \(Tirulu\)/u);
  assert.match(html, /ನಿಮ್ಮ ನುಡಿಗೆ ಕನ್ನಡದ ತಿರುಳು/u);
  assert.match(html, /ಅಚ್ಚ ಕನ್ನಡ ಬರಹಮನೆ/u);
  assert.match(html, /Tirulu\) — ನಿಮ್ಮ ನುಡಿಗೆ ಕನ್ನಡದ ತಿರುಳು/u);
  assert.match(html, /Nudi \(pass-through\)/u);
  assert.match(html, /Baraha \(Unicode pass-through\)/u);
  assert.match(html, /baraha-phonetic/u);
  assert.match(html, /baraha-transliteration\.js/u);
  assert.match(html, /trie_converter\.js/u);
  assert.match(html, /app\.js/u);
  assert.match(html, /proofreader\.js/u);
  assert.match(html, /grammar-review\.js/u);
  assert.match(html, /id="grammarReviewList"/u);
});

test("studio uses the canonical repository vocabulary shards, not Gemini CSV imports", () => {
  const app = read("studio/app.js");
  assert.match(app, /fetch\("\.\.\/vocabulary\.json"\)/u);
  assert.match(app, /index\.shards\.map/u);
  assert.match(app, /new KannadaProofreader\(entries, spellingData, morphologyRules\)/u);
  assert.match(app, /fetch\("\.\/spelling-data\.json"\)/u);
  assert.match(app, /lookupExact\(surface\)/u);
  assert.doesNotMatch(app, /accha_kannada_expansion_batch1_300|vocabulary\.csv/u);
});

test("studio app and service worker parse as JavaScript", () => {
  assert.doesNotThrow(() => new vm.Script(read("studio/app.js")));
  assert.doesNotThrow(() => new vm.Script(read("studio/sw.js")));
});

test("service worker cache version is bumped so stale spelling assets are replaced", () => {
  const worker = read("studio/sw.js");
  assert.match(worker, /accha-kannada-studio-v11/u);
  assert.match(worker, /key !== CACHE_NAME.*caches\.delete\(key\)/u);
});

test("legacy export options stay disabled until verified profiles exist", () => {
  const html = read("studio/index.html");
  assert.match(html, /value="nudi" disabled/u);
  assert.match(html, /value="baraha" disabled/u);
  const app = read("studio/app.js");
  assert.match(app, /navigator\.serviceWorker\.register/u);
});

test("vocabulary alternatives are labelled optional and not as spelling errors", () => {
  const app = read("studio/app.js");
  const styles = read("studio/styles.css");
  assert.match(app, /ಪದದ ಐಚ್ಛಿಕ ಪರ್ಯಾಯಗಳು/u);
  assert.match(app, /ಕಾಗುಣಿತದ ತಪ್ಪೆಂದು ಸೂಚಿಸುವುದಿಲ್ಲ/u);
  assert.ok(styles.includes(".highlight-layer mark.vocabulary-mark"));
  assert.ok(styles.includes(".highlight-layer mark.spelling-mark") && styles.includes("wavy"));
});

test("studio does not auto-apply vocabulary suggestions", () => {
  const app = read("studio/app.js");
  assert.match(app, /button\.addEventListener\("click", \(\) => replaceIssue\(issue, option\)\)/u);
  assert.doesNotMatch(app, /replaceIssue\(issue, issue\.options\[0\]\)/u);
});

test("spelling and grammar are separate, suggestion-only review engines", () => {
  const html = read("studio/index.html");
  const app = read("studio/app.js");
  assert.match(html, /value="suggest" selected/u);
  assert.match(html, /ಕನ್ನಡ ವ್ಯಾಕರಣ ಪರಿಶೀಲನೆ/u);
  assert.match(app, /proofreader\.check\(text, \{ includeMorphology: true \}\)/u);
  assert.match(app, /grammarReviewer\.check\(text\)/u);
  assert.match(app, /data-grammar-accept/u);
  assert.doesNotMatch(app, /replaceIssue\(issue, issue\.options\[0\]\)/u);
});

test("grammar registry starts empty and never guesses corrections", () => {
  const data = JSON.parse(read("studio/grammar-data.json"));
  assert.equal(data.schemaVersion, 2);
  assert.match(data.policy, /exact full-sentence matches/u);
  assert.deepEqual(data.rules, []);
  assert.ok(data.suggestions.length >= 2);
  assert.equal(data.suggestions[0].reviewStatus, "candidate");
});

test("grammar reviewer only suggests approved exact full-sentence rules", () => {
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const reviewer = new Reviewer({ schemaVersion: 2, rules: [
    { id: "g1", reviewStatus: "approved", sentence: "ಅವನು ಮನೆಗೆ ಹೋಗುತ್ತಾನೆ.", suggestion: "ಅವನು ಮನೆಗೆ ಹೋಗುವನು.", explanation: "ಪರಿಶೀಲಿತ ಉದಾಹರಣೆ", source: "ಸಂಪಾದಕೀಯ ಪರಿಶೀಲನೆ" },
    { id: "g2", reviewStatus: "draft", sentence: "ಅವಳು ಶಾಲೆಗೆ ಹೋಗುತ್ತಾಳೆ.", suggestion: "ಅವಳು ಶಾಲೆಗೆ ಹೋಗುವಳು.", explanation: "ಕರಡು", source: "ಕರಡು" }
  ], suggestions: [] });
  assert.equal(reviewer.ruleCount, 1);
  const exact = reviewer.check("ಮೊದಲ ವಾಕ್ಯ. ಅವನು ಮನೆಗೆ ಹೋಗುತ್ತಾನೆ. ಕೊನೆಯ ವಾಕ್ಯ.");
  assert.equal(exact.length, 1);
  assert.equal(exact[0].surface, "ಅವನು ಮನೆಗೆ ಹೋಗುತ್ತಾನೆ.");
  assert.equal(exact[0].suggestion, "ಅವನು ಮನೆಗೆ ಹೋಗುವನು.");
  assert.equal(reviewer.check("ಅವನು ಮನೆಗೆ ಹೋಗುತ್ತಾನೆ ಇಂದು.").length, 0);
  assert.equal(reviewer.check("ಅವಳು ಶಾಲೆಗೆ ಹೋಗುತ್ತಾಳೆ.").length, 0);
});

test("conflicting grammar rules are rejected rather than guessed", () => {
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const sentence = "ಅವನು ಮನೆಗೆ ಹೋಗುತ್ತಾನೆ.";
  const reviewer = new Reviewer({ schemaVersion: 2, rules: [
    { id: "g1", reviewStatus: "approved", sentence, suggestion: "ಅವನು ಮನೆಗೆ ಹೋಗುವನು.", explanation: "ಒಂದು", source: "ಸಂಪಾದಕೀಯ ಪರಿಶೀಲನೆ" },
    { id: "g2", reviewStatus: "approved", sentence, suggestion: "ಅವನು ಮನೆಗೆ ಹೋಗಿದನು.", explanation: "ಎರಡು", source: "ಸಂಪಾದಕೀಯ ಪರಿಶೀಲನೆ" }
  ], suggestions: [] });
  assert.equal(reviewer.ruleCount, 0);
  assert.equal(reviewer.check(sentence).length, 0);
});

test("spelling registry is separate, reviewed-only, and starts without guessed corrections", () => {
  const data = JSON.parse(read("studio/spelling-data.json"));
  assert.equal(data.schemaVersion, 1);
  assert.match(data.policy, /editorially reviewed/u);
  assert.ok(data.knownWords.includes("ಮೋದಿ"));
  assert.ok(data.knownWords.includes("ನೀವು"));
  assert.ok(data.corrections.length >= 1);
  for (const item of data.corrections) {
    assert.ok(item.wrong);
    assert.ok(item.correct);
    assert.ok(item.contextPhrase);
    assert.ok(data.knownWords.includes(item.correct));
  }
});

test("grammar research catalogue is sourced, disabled, and separate from executable rules", () => {
  const catalogue = JSON.parse(read("studio/grammar-catalogue.json"));
  assert.equal(catalogue.schemaVersion, 1);
  assert.match(catalogue.policy, /No catalogue entry is executable/u);
  assert.ok(catalogue.references.length >= 3);
  assert.ok(catalogue.entries.length >= 8);
  for (const entry of catalogue.entries) {
    assert.equal(entry.status, "research_only", entry.id);
    assert.equal(entry.enabled, false, entry.id);
    assert.ok(entry.sourceIds.length > 0, entry.id);
    assert.ok(entry.guardrails.length > 0, entry.id);
    assert.ok(entry.implementationGate, entry.id);
  }
  const ids = new Set(catalogue.entries.map(entry => entry.id));
  assert.equal(ids.size, catalogue.entries.length);
  const categories = new Set(catalogue.entries.map(entry => entry.category));
  for (const category of ["sentence-structure", "verb-agreement", "case-markers", "postpositions", "verb-morphology"]) {
    assert.ok(categories.has(category), category);
  }
});

test("grammar review protocol requires positive and negative examples and editorial approval", () => {
  const guide = read("studio/GRAMMAR_REVIEW_GUIDE.md");
  assert.match(guide, /qualified Kannada language editor or linguist/u);
  assert.match(guide, /Positive examples/u);
  assert.match(guide, /Negative examples/u);
  assert.match(guide, /two reviewers agree/u);
  assert.match(guide, /Never flag a sentence only because it does not follow canonical SOV order/u);
});


test("expanded grammar corpus covers high-risk constructions without asserting unreviewed examples", () => {
  const corpus = JSON.parse(read("studio/grammar-test-corpus.json"));
  assert.equal(corpus.schemaVersion, 2);
  assert.match(corpus.policy, /Nothing in this file is executable/u);
  assert.ok(corpus.coveragePlan.length >= 10);
  const ids = new Set(corpus.coveragePlan.map(item => item.id));
  assert.equal(ids.size, corpus.coveragePlan.length);
  for (const item of corpus.coveragePlan) {
    assert.equal(item.status, "awaiting_editor_examples", item.id);
    assert.ok(item.sourceIds.length > 0, item.id);
    assert.ok(item.positiveControlsNeeded.length > 0, item.id);
    assert.ok(item.negativeControlsNeeded.length > 0, item.id);
    assert.ok(item.guardrail, item.id);
  }
  const categories = new Set(corpus.coveragePlan.map(item => item.category));
  for (const category of ["sentence-structure", "case-markers", "postpositions", "verb-agreement", "verb-morphology", "register-variation"]) {
    assert.ok(categories.has(category), category);
  }
  const data = JSON.parse(read("studio/grammar-data.json"));
  assert.deepEqual(data.rules, []);
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  assert.equal(new Reviewer(data).ruleCount, 0);
});


test("grammar reviewer exposes exact sentence candidates separately from approved rules", () => {
  const data = JSON.parse(read("studio/grammar-data.json"));
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const reviewer = new Reviewer(data);
  assert.equal(reviewer.ruleCount, 0);
  assert.equal(reviewer.candidateCount, data.suggestions.length);
  const candidate = data.suggestions[0];
  const multiline = candidate.sentence.replace("ಟ್ರಂಪ್‌ ", "ಟ್ರಂಪ್‌ " + String.fromCharCode(10));
  const findings = reviewer.check(multiline);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].reviewStatus, "candidate");
  assert.equal(findings[0].surface, multiline);
  assert.equal(findings[0].suggestion, candidate.suggestion);
  assert.equal(reviewer.check(candidate.sentence.replace(".", " ಹೆಚ್ಚುವರಿ ಪದಗಳು.")).length, 0);
});


test("second editorial candidate matches a quoted question followed by ಎಂದು across pasted line breaks", () => {
  const data = JSON.parse(read("studio/grammar-data.json"));
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const reviewer = new Reviewer(data);
  const candidate = data.suggestions.find(item => item.id === "editorial-candidate-user-submission-002");
  assert.ok(candidate);
  assert.equal(reviewer.ruleCount, 0);
  assert.equal(reviewer.candidateCount, data.suggestions.length);
  const findings = reviewer.check(candidate.sentence);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].ruleId, candidate.id);
  assert.equal(findings[0].reviewStatus, "candidate");
  assert.equal(findings[0].surface, candidate.sentence);
  assert.equal(findings[0].suggestion, candidate.suggestion);
  assert.equal(candidate.sentence.slice(findings[0].start, findings[0].end), candidate.sentence);
  assert.equal(reviewer.check(candidate.sentence.replace("ಮತ್ತಮ್ಮ", "ಮತ್ತೊಮ್ಮೆ")).length, 0);
});

test("candidate grammar suggestions require exact matches and remain distinct from approved rules", () => {
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const reviewer = new Reviewer({ schemaVersion: 2, rules: [], suggestions: [
    { id: "draft-1", reviewStatus: "candidate", sentence: "ಅವರು ಮನೆಗೆ ಹೋದರು.", suggestion: "ಅವರು ಮನೆಗೆ ತೆರಳಿದರು.", explanation: "ಕರಡು", source: "ಬಳಕೆದಾರರ ಸಲಹೆ" }
  ] });
  assert.equal(reviewer.ruleCount, 0);
  assert.equal(reviewer.candidateCount, 1);
  assert.equal(reviewer.check("ಅವರು ಮನೆಗೆ ಹೋದರು.").length, 1);
  assert.equal(reviewer.check("ಅವರು ಮನೆಗೆ ಹೋಗಿ ಮನೆಗೆ ಹೋದರು.").length, 0);
});

test("first user-submitted grammar example is preserved as a non-executable editorial candidate", () => {
  const corpus = JSON.parse(read("studio/grammar-test-corpus.json"));
  assert.equal(corpus.schemaVersion, 2);
  assert.match(corpus.policy, /Nothing in this file is executable/u);
  assert.ok(corpus.cases.length >= 2);
  const example = corpus.cases[0];
  assert.equal(example.id, "user-submission-001");
  assert.equal(example.status, "editorial_review_required");
  assert.equal(example.correctionStatus, "candidate_not_approved");
  assert.ok(example.annotations.length >= 6);
  assert.ok(example.negativeTestsRequired.length >= 5);
  const data = JSON.parse(read("studio/grammar-data.json"));
  assert.deepEqual(data.rules, []);
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/grammar-review.js"), sandbox);
  const Reviewer = sandbox.module.exports.KannadaGrammarReviewer;
  const reviewer = new Reviewer(data);
  assert.equal(reviewer.check(example.normalizedOriginal).length, 0);
});

test("Baraha-style transliteration is isolated and covers the first common typing examples", () => {
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/baraha-transliteration.js"), sandbox);
  const convert = sandbox.module.exports.transliterateWord;
  assert.equal(convert("namma"), "ನಮ್ಮ");
  assert.equal(convert("kannada"), "ಕನ್ನಡ");
  assert.equal(convert("nanna"), "ನನ್ನ");
  assert.equal(convert("hesaru"), "ಹೆಸರು");
  assert.equal(convert("bharatada"), "ಭಾರತದ");
  assert.equal(convert("bhavishya"), "ಭವಿಷ್ಯ");
  assert.equal(convert("naadu"), "ನಾಡು");
});

test("phonetic input remains opt-in and does not replace the existing input modes or review engines", () => {
  const html = read("studio/index.html");
  const app = read("studio/app.js");
  const worker = read("studio/sw.js");
  assert.match(html, /value="system"/u);
  assert.match(html, /value="nudi"/u);
  assert.match(html, /value="baraha"/u);
  assert.match(html, /value="baraha-phonetic"/u);
  assert.match(html, /<script src="\.\/baraha-transliteration\.js"><\/script>\s*<script src="\.\/app\.js"><\/script>/u);
  assert.match(app, /new AccagannadaTrie\(\)/u);
  assert.match(app, /editor\.selectionStart !== editor\.selectionEnd/u);
  assert.match(app, /proofreader\.check\(text, \{ includeMorphology: true \}\)/u);
  assert.match(app, /grammarReviewer\.check\(text\)/u);
  assert.match(worker, /baraha-transliteration\.js/u);
});


test("phonetic transliterator supports common vowel lengths, retroflex keys, conjuncts and punctuation", () => {
  const sandbox = { module: { exports: {} }, globalThis: {} };
  vm.runInNewContext(read("studio/baraha-transliteration.js"), sandbox);
  const convert = sandbox.module.exports.transliterateWord;
  assert.equal(convert("amma"), "ಅಮ್ಮ");
  assert.equal(convert("nimma"), "ನಿಮ್ಮ");
  assert.equal(convert("manege"), "ಮನೆಗೆ");
  assert.equal(convert("neeru"), "ನೀರು");
  assert.equal(convert("haalu"), "ಹಾಲು");
  assert.equal(convert("Tamma"), "ಟಮ್ಮ");
  assert.equal(convert("Shakti"), "ಷಕ್ತಿ");
  assert.equal(convert("kshama"), "ಕ್ಷಮ");
  assert.equal(convert("jnyana"), "ಜ್ಞಾನ");
  assert.equal(convert("namma"), "ನಮ್ಮ");
  assert.equal(convert("nanna"), "ನನ್ನ");
  assert.equal(convert("bharatada"), "ಭಾರತದ");
  assert.equal(convert("amma!"), "ಅಮ್ಮ!");
  assert.equal(sandbox.module.exports.transliterateText("namma mane!"), "ನಮ್ಮ ಮನೆ!");
});
