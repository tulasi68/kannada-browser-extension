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
    "| 1 | \u0cae\u0cc2\u0cb2\u0caa\u0ca6 | \u0cb9\u0cca\u0cb8\u0caa\u0ca6 |  | \u0cac\u0cb3\u0c95\u0cc6\u0caf \u0cb8\u0cc2\u0c9a\u0ca8\u0cc6 |"
  ].join("\n");
  const rows = parseMarkdownRows(source);
  const result = buildVocabularyIndex(rows);
  assert.equal(result.length, 1);
  assert.equal(result[0].primary, "\u0cb9\u0cca\u0cb8\u0caa\u0ca6");
  assert.deepEqual(result[0].alternatives, []);
  assert.deepEqual(result[0].notes, ["\u0cac\u0cb3\u0c95\u0cc6\u0caf \u0cb8\u0cc2\u0c9a\u0ca8\u0cc6"]);
});

test("CSV importer handles quoted commas and escaped quotes", () => {
  const source = 'Input Word,Primary,Alternatives,Note\n"\u0cae\u0cc2\u0cb2\u0caa\u0ca6","\u0cb9\u0cca\u0cb8\u0caa\u0ca6","\u0caa\u0cb0\u0ccd\u0caf\u0cbe\u0caf, \u0c87\u0ca8\u0ccd\u0ca8\u0cca\u0c82\u0ca6\u0cc1","\u0c85\u0cb0\u0ccd\u0ca5 ""\u0cb5\u0cbf\u0cb5\u0cb0"""\n';
  const result = parseVocabularyFile(source, "sample.csv");
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].alternatives, ["\u0caa\u0cb0\u0ccd\u0caf\u0cbe\u0caf", "\u0c87\u0ca8\u0ccd\u0ca8\u0cca\u0c82\u0ca6\u0cc1"]);
  assert.equal(result[0].notes[0], '\u0c85\u0cb0\u0ccd\u0ca5 "\u0cb5\u0cbf\u0cb5\u0cb0"');
});

test("JSON importer accepts phrase and root maps", () => {
  const source = JSON.stringify({
    phrases: { "\u0cb9\u0cb3\u0cc6\u0caf \u0cae\u0cbe\u0ca4\u0cc1": { primary: "\u0cb9\u0cca\u0cb8 \u0cae\u0cbe\u0ca4\u0cc1", alts: ["\u0cae\u0ca4\u0ccd\u0ca4\u0cca\u0c82\u0ca6\u0cc1"] } },
    roots: { "\u0cae\u0cc2\u0cb2\u0caa\u0ca6": { primary: "\u0cb9\u0cca\u0cb8\u0caa\u0ca6", note: "\u0cb8\u0cc2\u0c9a\u0ca8\u0cc6" } }
  });
  const result = parseVocabularyFile(source, "dictionary.json");
  assert.equal(result.length, 2);
  assert.ok(result.some(entry => entry.inputWord === "\u0cb9\u0cb3\u0cc6\u0caf \u0cae\u0cbe\u0ca4\u0cc1"));
  assert.ok(result.some(entry => entry.inputWord === "\u0cae\u0cc2\u0cb2\u0caa\u0ca6"));
});

test("writer suggestions are returned only for an exact selected vocabulary form", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries: [
    { inputWord: "\u0c95\u0ccd\u0cb7\u0cc0\u0cb0", primary: "\u0cb9\u0cbe\u0cb2\u0cc1", alternatives: ["\u0cb9\u0cbe\u0cb2\u0cc1 \u0caa\u0ca6"], ambiguous: false },
    { inputWord: "\u0c97\u0cca\u0c82\u0ca6\u0cb2", primary: "\u0ca4\u0cbf\u0c95\u0ccd\u0c95\u0cbe\u0c9f", alternatives: ["\u0c97\u0ccb\u0c9c\u0cb2\u0cc1"], ambiguous: true }
  ] });
  assert.deepEqual(trie.getSuggestions("\u0c95\u0ccd\u0cb7\u0cc0\u0cb0").options, ["\u0cb9\u0cbe\u0cb2\u0cc1", "\u0cb9\u0cbe\u0cb2\u0cc1 \u0caa\u0ca6"]);
  assert.equal(trie.getSuggestions("\u0c95\u0ccd\u0cb7\u0cc0\u0cb0\u0ca6"), null);
  assert.equal(trie.getSuggestions("\u0c85\u0caa\u0cb0\u0cbf\u0c9a\u0cbf\u0ca4\u0caa\u0ca6"), null);
});

test("ambiguous entries expose their recorded choices without selecting one automatically", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries: [
    { inputWord: "\u0c97\u0cca\u0c82\u0ca6\u0cb2", primary: "\u0ca4\u0cbf\u0c95\u0ccd\u0c95\u0cbe\u0c9f", alternatives: ["\u0c97\u0ccb\u0c9c\u0cb2\u0cc1"], ambiguous: true }
  ] });
  const result = trie.getSuggestions("\u0c97\u0cca\u0c82\u0ca6\u0cb2");
  assert.equal(result.ambiguous, true);
  assert.deepEqual(result.options, ["\u0ca4\u0cbf\u0c95\u0ccd\u0c95\u0cbe\u0c9f", "\u0c97\u0ccb\u0c9c\u0cb2\u0cc1"]);
});

test("bundled vocabulary preserves exact primary and alternative choices", () => {
  const trie = new AccagannadaTrie();
  trie.loadDictionary({ entries });
  assert.deepEqual(trie.getSuggestions("\u0c95\u0ccd\u0cb7\u0cc0\u0cb0").options, ["\u0cb9\u0cbe\u0cb2\u0cc1"]);
  const ambiguous = entries.find(entry => entry.ambiguous && entry.primary);
  assert.ok(ambiguous, "master vocabulary should retain ambiguous source forms");
  const result = trie.getSuggestions(ambiguous.inputWord);
  assert.equal(result.ambiguous, true);
  assert.ok(result.options.includes(ambiguous.primary));
  assert.equal(trie.getSuggestions(ambiguous.inputWord + "\u0ca6"), null);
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
  assert.match(contentScript, /\u0c90\u0c9a\u0ccd\u0c9b\u0cbf\u0c95 \u0caa\u0cb0\u0ccd\u0caf\u0cbe\u0caf\u0c97\u0cb3\u0cc1/u);
  assert.match(contentScript, /\u0c95\u0cbe\u0c97\u0cc1\u0ca3\u0cbf\u0ca4\u0ca6 \u0ca4\u0caa\u0ccd\u0caa\u0cc6\u0c82\u0ca6\u0cc1 \u0c97\u0cc1\u0cb0\u0cc1\u0ca4\u0cbf\u0cb8\u0cbf\u0cb2\u0ccd\u0cb2/u);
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
