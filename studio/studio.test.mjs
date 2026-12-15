import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");

test("standalone studio is separate from the browser extension entry point", () => {
  const html = read("studio/index.html");
  assert.match(html, /id="editor"/u);
  assert.match(html, /Nudi \(pass-through\)/u);
  assert.match(html, /Baraha \(pass-through\)/u);
  assert.match(html, /trie_converter\.js/u);
  assert.match(html, /app\.js/u);
  assert.match(html, /proofreader\.js/u);
});

test("studio uses the canonical repository vocabulary shards, not Gemini CSV imports", () => {
  const app = read("studio/app.js");
  assert.match(app, /fetch\("\.\.\/vocabulary\.json"\)/u);
  assert.match(app, /index\.shards\.map/u);
  assert.match(app, /new KannadaProofreader\(entries, spellingData\)/u);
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
  assert.match(worker, /accha-kannada-studio-v2/u);
  assert.match(worker, /key !== CACHE_NAME.*caches\.delete\(key\)/u);
});

test("legacy export options stay disabled until verified profiles exist", () => {
  const html = read("studio/index.html");
  assert.match(html, /value="nudi" disabled/u);
  assert.match(html, /value="baraha" disabled/u);
  const app = read("studio/app.js");
  assert.match(app, /navigator\.serviceWorker\.register/u);
});

test("studio does not auto-apply vocabulary suggestions", () => {
  const app = read("studio/app.js");
  assert.match(app, /button\.addEventListener\("click", \(\) => replaceIssue\(issue, option\)\)/u);
  assert.doesNotMatch(app, /replaceIssue\(issue, issue\.options\[0\]\)/u);
});

test("proofreading stays suggestion-only and grammar is not claimed as active", () => {
  const html = read("studio/index.html");
  const app = read("studio/app.js");
  assert.match(html, /value="suggest" selected/u);
  assert.match(html, /ವ್ಯಾಕರಣ ಪರಿಶೀಲನೆ ಮುಂದಿನ ಹಂತದಲ್ಲಿ/u);
  assert.match(app, /proofreader\.check\(text\)/u);
  assert.doesNotMatch(app, /replaceIssue\(issue, issue\.options\[0\]\)/u);
});

test("spelling registry is separate, reviewed-only, and starts without guessed corrections", () => {
  const data = JSON.parse(read("studio/spelling-data.json"));
  assert.equal(data.schemaVersion, 1);
  assert.match(data.policy, /editorially reviewed/u);
  assert.ok(data.knownWords.includes("ಮೋದಿ"));
  assert.ok(data.knownWords.includes("ನೀವು"));
  assert.deepEqual(data.corrections, []);
});
