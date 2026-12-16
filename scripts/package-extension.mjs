#!/usr/bin/env node
/**
 * Build a Chrome Web Store–ready zip of Tirulu.
 * Excludes tests, git, large CSVs, and dev-only files.
 */
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { cwd } from "node:process";
import { spawnSync } from "node:child_process";

const root = cwd();
const distDir = join(root, "dist");
const zipPath = join(distDir, "tirulu-extension.zip");

const REQUIRED = [
  "manifest.json",
  "background.js",
  "content.js",
  "popup.html",
  "popup.js",
  "trie_converter.js",
  "morphology-engine.js",
  "morphology-rules.json",
  "vocabulary.json",
  "studio/proofreader.js",
  "studio/spelling-data.json"
];

const INCLUDE_PREFIXES = [
  "manifest.json",
  "background.js",
  "content.js",
  "popup.html",
  "popup.js",
  "styles.css",
  "trie_converter.js",
  "morphology-engine.js",
  "morphology-rules.json",
  "vocabulary.json",
  "vocabulary-",
  "root-candidates.json",
  "icons/",
  "studio/proofreader.js",
  "studio/spelling-data.json",
  "PRIVACY.md"
];

const EXCLUDE_NAMES = new Set([
  ".git", "node_modules", "dist", "tests", ".github",
  "Kannada_Fully_Merged.csv", "package-lock.json"
]);

function shouldInclude(rel) {
  if (!rel || rel.startsWith(".")) return false;
  const top = rel.split(/[\\/]/)[0];
  if (EXCLUDE_NAMES.has(top)) return false;
  if (rel.includes("test") && !rel.startsWith("studio/")) return false;
  return INCLUDE_PREFIXES.some(p => rel === p || rel.startsWith(p));
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (EXCLUDE_NAMES.has(name)) continue;
    const full = join(dir, name);
    const rel = relative(root, full).replace(/\\/g, "/");
    const st = statSync(full);
    if (st.isDirectory()) walk(full, files);
    else if (shouldInclude(rel)) files.push(rel);
  }
  return files;
}

for (const req of REQUIRED) {
  if (!existsSync(join(root, req))) {
    console.error("Missing required file:", req);
    process.exit(1);
  }
}

if (!existsSync(join(root, "icons", "icon128.png"))) {
  console.error("Missing icons/icon128.png — run: npm run generate:icons");
  process.exit(1);
}

mkdirSync(distDir, { recursive: true });
const files = walk(root);
console.log("Packaging", files.length, "files →", zipPath);

const args = ["-q", "-r", zipPath, ...files];
const result = spawnSync("zip", args, { cwd: root, stdio: "inherit" });
if (result.status !== 0) {
  console.error("zip failed; is the zip utility installed?");
  process.exit(result.status || 1);
}
console.log("OK", zipPath);
