import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const sourceRepository = "tulasi68/Kannadawords";
const sourceRef = process.env.KANNADAWORDS_REF || "main";
const sourceFiles = [
  { key: "master", path: "master-vocabulary.json" },
  { key: "newspaper", path: "newspaper-vocabulary.json" }
];

async function fetchResponse(url, label) {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status} (${url})`);
  return response;
}
function normalize(value) {
  return String(value == null ? "" : value).normalize("NFC").trim();
}

const sources = {};
for (const source of sourceFiles) {
  const metadataUrl = `https://api.github.com/repos/${sourceRepository}/contents/${source.path}?ref=${encodeURIComponent(sourceRef)}`;
  const metadata = await (await fetchResponse(metadataUrl, `${source.path} metadata request failed`)).json();
  if (!metadata.sha || !metadata.download_url) throw new Error(`GitHub did not return metadata for ${source.path}.`);
  const data = await (await fetchResponse(metadata.download_url, `${source.path} download failed`)).json();
  if (data.schemaVersion !== 1 || !Array.isArray(data.entries) || data.entries.length !== data.entryCount) {
    throw new Error(`${source.path} failed its schema or entry-count integrity check.`);
  }
  sources[source.key] = { path: source.path, sha: metadata.sha, data };
}

const grouped = new Map();
function addSourceRow(row, kind) {
  const forms = normalize(row.word).split(/\s*\/\s*/u).map(normalize).filter(Boolean);
  const choices = [...new Set((Array.isArray(row.alternatives) ? row.alternatives : []).map(normalize).filter(Boolean))];
  if (!choices.length) return;
  for (const inputWord of forms) {
    if (!grouped.has(inputWord)) grouped.set(inputWord, {
      inputWord, primaryChoices: [], options: [], notes: [], pending: false
    });
    const entry = grouped.get(inputWord);
    if (!entry.primaryChoices.includes(choices[0])) entry.primaryChoices.push(choices[0]);
    for (const choice of choices) if (!entry.options.includes(choice)) entry.options.push(choice);
    if (row.meaning) {
      const note = "English meaning: " + normalize(row.meaning);
      if (!entry.notes.includes(note)) entry.notes.push(note);
    }
    if (kind === "newspaper" || row.reviewStatus === "needs_review") {
      entry.pending = true;
      const note = "Newspaper-derived proposals; editorial and etymological review is pending.";
      if (!entry.notes.includes(note)) entry.notes.push(note);
    }
  }
}

for (const row of sources.master.data.entries) addSourceRow(row, "master");
for (const row of sources.newspaper.data.entries) addSourceRow(row, "newspaper");

const entries = [...grouped.values()].map(entry => {
  const primary = entry.primaryChoices[0] || entry.options[0] || "";
  const alternatives = entry.options.filter(value => value !== primary);
  const ambiguous = entry.pending || entry.primaryChoices.length > 1 || entry.options.length > 1;
  return { inputWord: entry.inputWord, primary, alternatives, notes: entry.notes, ambiguous, autoConvert: !ambiguous };
}).filter(entry => entry.primary);
if (!entries.length) throw new Error("No usable vocabulary entries were generated; existing files were not replaced.");

const SHARD_SIZE = 1000;
const shards = [];
for (let offset = 0; offset < entries.length; offset += SHARD_SIZE) {
  const file = `vocabulary-${String(shards.length + 1).padStart(2, "0")}.json`;
  const tuples = entries.slice(offset, offset + SHARD_SIZE).map(entry => [
    entry.inputWord, entry.primary, entry.alternatives, entry.notes, entry.ambiguous ? 1 : 0
  ]);
  fs.writeFileSync(path.join(here, file), JSON.stringify(tuples) + "\n");
  shards.push(file);
}
fs.writeFileSync(path.join(here, "root-candidates.json"), "[]\n");
const activeShards = new Set(shards);
for (const file of fs.readdirSync(here).filter(name => /^vocabulary-\d+\.json$/u.test(name))) {
  if (!activeShards.has(file)) fs.unlinkSync(path.join(here, file));
}

const index = {
  schemaVersion: 2,
  format: "compact-arrays-v1",
  dataset: "Kannadawords unified master and newspaper vocabulary",
  sourceRepository,
  sourcePaths: sourceFiles.map(source => source.path),
  sourceRef,
  sourceBlobShas: { master: sources.master.sha, newspaper: sources.newspaper.sha },
  policy: {
    exactForms: "Only explicit source forms in the canonical vocabulary are matched; slash-separated source forms are indexed individually.",
    ambiguousForms: "All recorded alternatives are shown. Multiple choices and newspaper entries awaiting review are marked for writer review; nothing is replaced automatically.",
    morphology: "No suffix stripping, conjugation, or inferred morphology is performed."
  },
  stats: {
    masterEntries: sources.master.data.entryCount,
    newspaperEntries: sources.newspaper.data.entryCount,
    sourceEntries: sources.master.data.entryCount + sources.newspaper.data.entryCount,
    uniqueForms: entries.length,
    autoConvertibleForms: entries.filter(entry => entry.autoConvert).length,
    ambiguousForms: entries.filter(entry => entry.ambiguous).length
  },
  shards,
  rootCandidatesFile: "root-candidates.json"
};
fs.writeFileSync(path.join(here, "vocabulary.json"), JSON.stringify(index, null, 2) + "\n");
console.log(JSON.stringify({ sourceRef, sourceBlobShas: index.sourceBlobShas, ...index.stats }, null, 2));
