const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { parseVocabularyFile, parseMarkdownRows, buildVocabularyIndex } = require("../vocabulary-import.js");
const { AccagannadaTrie } = require("../trie_converter.js");

const root = path.join(__dirname, "..");
const index = JSON.parse(fs.readFileSync(path.join(root, "vocabulary.json"), "utf8"));
const tuples = index.shards.flatMap(file => JSON.parse(fs.readFileSync(path.join(root, file), "utf8")));
const entries = tuples.map(tuple => ({
  inputWord: tuple[0], primary: tuple[1], alternatives: tuple[2] || [],
  notes: tuple[3] || [], ambiguous: Boolean(tuple[4])
}));

test("generated bundle identifies both canonical KannadaWords vocabulary sources", () => {
  assert.equal(index.sourceRepository, "tulasi68/Kannadawords");
  assert.deepEqual(index.sourcePaths, ["master-vocabulary.json", "newspaper-vocabulary.json"]);
  assert.match(index.sourceBlobShas.master, /^[a-f0-9]{40}$/u);
  assert.match(index.sourceBlobShas.newspaper, /^[a-f0-9]{40}$/u);
  assert.ok(index.stats.masterEntries >= 8865);
  assert.ok(index.stats.newspaperEntries >= 651);
  assert.equal(index.stats.sourceEntries, index.stats.masterEntries + index.stats.newspaperEntries);
  assert.equal(entries.length, index.stats.uniqueForms);
  assert.equal(index.shards.length, Math.ceil(entries.length / 1000));
});

test("Markdown importer preserves blank alternative cells and notes", () => {
  const source = [
    "| # | Input Word | Primary Accha Kannada | Alternative Native Options | Nuance / Usage Note |",
    "| --- | --- | --- | --- | --- |",
    "| 1 | ಮೂಲಪದ | ಹೊಸಪದ |  | ಬಳಕೆಯ ಸೂಚನೆ |"
  ].join("\n");
  const rows = parseMarkdownRows(source);
  const result = buildVocabularyIndex(rows);
  assert.equal(result.length, 1);
  assert.equal(result[0].primary, "ಹೊಸಪದ");
  assert.deepEqual(result[0].alternatives, []);
  assert.deepEqual(result[0].notes, ["ಬಳಕೆಯ ಸೂಚನೆ"]);
});

test("CSV importer handles quoted commas and escaped quotes", () => {
  const source = 'Input Word,Primary,Alternatives,Note\n"ಮೂಲಪದ","ಹೊಸಪದ","ಪರ್ಯಾಯ, ಇನ್ನೊಂದು","ಅರ್ಥ ""ವಿವರ"""\n';
  const result = parseVocabularyFile(source, "sample.csv");
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].alternatives, ["ಪರ್ಯಾಯ", "ಇನ್ನೊಂದು"]);
  assert.equal(result[0].notes[0], 'ಅರ್ಥ "ವಿವರ"');
});

test("JSON importer accepts phrase and root maps", () => {
  const source = JSON.stringify({
    phrases: { "ಹಳೆಯ ಮಾತು": { primary: "ಹೊಸ ಮಾತು", alts: ["ಮತ್ತೊಂದು"] } },
    roots: { "ಮೂಲಪದ": { primary: "ಹೊಸಪದ", note: "ಸೂಚನೆ" } }
  });
  const result = parseVocabularyFile(source, "dictionary.json");
  assert.equal(result.length, 2);
  assert.ok(result.some(entry => entry.inputWord === "ಹಳೆಯ ಮಾತು"));
  assert.ok(result.some(entry => entry.inputWord === "ಮೂಲಪದ"));
});

test("writer suggestions are returned only for an exact selected vocabulary form", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries: [
    { inputWord: "ಕ್ಷೀರ", primary: "ಹಾಲು", alternatives: ["ಹಾಲು ಪದ"], ambiguous: false },
    { inputWord: "ಗೊಂದಲ", primary: "ತಿಕ್ಕಾಟ", alternatives: ["ಗೋಜಲು"], ambiguous: true }
  ] });
  assert.deepEqual(trie.getSuggestions("ಕ್ಷೀರ").options, ["ಹಾಲು", "ಹಾಲು ಪದ"]);
  assert.equal(trie.getSuggestions("ಕ್ಷೀರದ"), null);
  assert.equal(trie.getSuggestions("ಅಪರಿಚಿತಪದ"), null);
});

test("ambiguous entries expose their recorded choices without selecting one automatically", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries: [
    { inputWord: "ಗೊಂದಲ", primary: "ತಿಕ್ಕಾಟ", alternatives: ["ಗೋಜಲು"], ambiguous: true }
  ] });
  const result = trie.getSuggestions("ಗೊಂದಲ");
  assert.equal(result.ambiguous, true);
  assert.deepEqual(result.options, ["ತಿಕ್ಕಾಟ", "ಗೋಜಲು"]);
});

test("bundled vocabulary preserves exact primary and alternative choices", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries });
  assert.deepEqual(trie.getSuggestions("ಕ್ಷೀರ").options, ["ಹಾಲು"]);
  const ambiguous = entries.find(entry => entry.ambiguous && entry.primary);
  assert.ok(ambiguous, "master vocabulary should retain ambiguous source forms");
  const result = trie.getSuggestions(ambiguous.inputWord);
  assert.equal(result.ambiguous, true);
  assert.ok(result.options.includes(ambiguous.primary));
  assert.equal(trie.getSuggestions(ambiguous.inputWord + "ದ"), null);
});

test("morphology remains disabled until linguistic paradigms are reviewed", () => {
  const rules = JSON.parse(fs.readFileSync(path.join(root, "morphology-rules.json"), "utf8"));
  const candidates = JSON.parse(fs.readFileSync(path.join(root, index.rootCandidatesFile), "utf8"));
  assert.deepEqual(rules.approvedRootParadigms, []);
  assert.deepEqual(candidates, []);
});

test("manifest loads the local vocabulary and inline editor assistant", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.match(manifest.name, /Tirulu/u);
  assert.match(manifest.version, /^7\.5\.\d+$/);
  assert.deepEqual(manifest.permissions.sort(), ["activeTab", "scripting"]);
  assert.deepEqual(manifest.optional_host_permissions, ["http://*/*", "https://*/*"]);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.web_accessible_resources, undefined);
  assert.equal(manifest.background.service_worker, "background.js");
  assert.ok(manifest.icons && manifest.icons["128"], "manifest must declare a 128px icon for Store packaging");
  assert.ok(manifest.homepage_url, "manifest should include homepage_url");
  for (const script of ["trie_converter.js", "morphology-engine.js", "studio/proofreader.js", "content.js", "background.js"]) {
    assert.ok(fs.existsSync(path.join(root, script)), "extension script is missing: " + script);
  }
  const background = fs.readFileSync(path.join(root, "background.js"), "utf8");
  assert.match(background, /TIRULU_LOAD_LOCAL_DICTIONARY/u);
  assert.match(background, /chrome\.runtime\.getURL/u);
  assert.doesNotMatch(background, /pageText|innerText/u);
});

test("privacy and commercial readiness docs are present", () => {
  for (const doc of ["PRIVACY.md", "STORE_LISTING.md", "COMMERCIAL_READINESS.md"]) {
    assert.ok(fs.existsSync(path.join(root, doc)), "missing " + doc);
  }
  const privacy = fs.readFileSync(path.join(root, "PRIVACY.md"), "utf8");
  assert.match(privacy, /not sent to a server/i);
  assert.match(privacy, /per site/i);
});

test("browser scripts parse and implement editor-only automatic underlining", () => {
  for (const file of ["content.js", "popup.js", "background.js"]) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotThrow(() => new vm.Script(source, { filename: file }));
  }
  const contentScript = fs.readFileSync(path.join(root, "content.js"), "utf8");
  assert.match(contentScript, /trie\.getSuggestions\(word\)/u);
  assert.match(contentScript, /className = "kw-mark"/u);
  assert.match(contentScript, /border-bottom: 1\.5px dotted #26718a/u);
  assert.ok(contentScript.includes(".kw-mark[data-kind='spelling'] { border-bottom: 2px wavy #d93025; }"));
  assert.match(contentScript, /ಐಚ್ಛಿಕ ಪರ್ಯಾಯಗಳು/u);
  assert.match(contentScript, /ಕಾಗುಣಿತದ ತಪ್ಪೆಂದು ಗುರುತಿಸಿಲ್ಲ/u);
  assert.match(contentScript, /setRangeText\(replacement/u);
  assert.match(contentScript, /range\.deleteContents\(\)/u);
  assert.match(contentScript, /new MutationObserver/u);
  assert.match(contentScript, /function isSensitiveField/u);
  assert.match(contentScript, /one-time-code/u);
  assert.match(contentScript, /data-sensitive/u);
  assert.match(contentScript, /TIRULU_DISABLE/u);
  assert.match(contentScript, /TIRULU_LOAD_LOCAL_DICTIONARY/u);
  const popupScript = fs.readFileSync(path.join(root, "popup.js"), "utf8");
  assert.match(popupScript, /registerContentScripts/u);
  assert.match(popupScript, /unregisterContentScripts/u);
  assert.match(popupScript, /originPattern/u);
  assert.match(contentScript, /textarea,input\[type='text'\]/u);
  assert.doesNotMatch(contentScript, /document\.body\.innerText|tokenizeAndConvert/u);
});
