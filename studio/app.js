(() => {
  "use strict";
  const editor = document.getElementById("editor");
  const layer = document.getElementById("highlightLayer");
  const list = document.getElementById("suggestionList");
  const count = document.getElementById("issueCount");
  const wordCount = document.getElementById("wordCount");
  const status = document.getElementById("editorStatus");
  const mode = document.getElementById("inputMode");
  const panel = document.getElementById("choicePanel");
  const choiceWord = document.getElementById("choiceWord");
  const choiceNote = document.getElementById("choiceNote");
  const choiceOptions = document.getElementById("choiceOptions");
  const proofreadingList = document.getElementById("proofreadingList");
  const proofreadingMode = document.getElementById("proofreadingMode");
  const grammarReviewList = document.getElementById("grammarReviewList");
  const closeChoice = document.getElementById("closeChoice");
  let trie = null;
  let proofreader = null;
  let proofIssues = [];
  let grammarReviewer = null;
  let grammarIssues = [];
  const ignoredSpellings = new Set();
  const ignoredGrammar = new Set();
  let issues = [];
  let composing = false;
  let maxPhraseWords = 1;

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[ch]);
  const normalize = value => String(value ?? "").normalize("NFC");

  async function loadVocabulary() {
    const indexResponse = await fetch("../vocabulary.json");
    if (!indexResponse.ok) throw new Error("KannadaWords vocabulary index could not be loaded.");
    const index = await indexResponse.json();
    const shardData = await Promise.all(index.shards.map(async file => {
      const response = await fetch("../" + file);
      if (!response.ok) throw new Error("Vocabulary shard unavailable: " + file);
      return response.json();
    }));
    const entries = shardData.flat().map(row => ({
      inputWord: row[0], primary: row[1], alternatives: row[2] || [],
      notes: row[3] || [], ambiguous: Boolean(row[4])
    }));
    trie = new AccagannadaTrie();
    trie.loadDictionary({ entries });

    let spellingData = {};
    try {
      const spellingResponse = await fetch("./spelling-data.json");
      if (spellingResponse.ok) spellingData = await spellingResponse.json();
      else status.textContent = "ಕಾಗುಣಿತದ ಪರಿಶೀಲಿತ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ — ಪದಗಳ ಆಯ್ಕೆಗಳು ಮುಂದುವರಿಯುತ್ತವೆ";
    } catch {
      status.textContent = "ಕಾಗುಣಿತದ ಪರಿಶೀಲಿತ ದಾಖಲೆ ಲಭ್ಯವಿಲ್ಲ — ಪದಗಳ ಆಯ್ಕೆಗಳು ಮುಂದುವರಿಯುತ್ತವೆ";
    }

    let morphologyRules = {};
    try {
      const rulesResponse = await fetch("../morphology-rules.json");
      if (rulesResponse.ok) morphologyRules = await rulesResponse.json();
    } catch {
      // Optional rules pack.
    }

    proofreader = typeof KannadaProofreader === "function"
      ? new KannadaProofreader(entries, spellingData, morphologyRules)
      : null;

    let grammarData = {};
    try {
      const grammarResponse = await fetch("./grammar-data.json");
      if (grammarResponse.ok) grammarData = await grammarResponse.json();
    } catch {
      // Missing grammar data disables approved sentence rules without affecting heuristics.
    }
    grammarReviewer = new KannadaGrammarReviewer(grammarData, { enableHeuristics: true });
    for (const key of trie.entries.keys()) maxPhraseWords = Math.max(maxPhraseWords, key.split(/\s+/u).length);
    status.textContent = entries.length.toLocaleString() + " ಪದರೂಪಗಳು ಸಿದ್ಧ";
    refresh();
  }

  function scan(text) {
    if (!trie || !text) return [];
    const tokens = [];
    const re = /[\u0C80-\u0CFF]+/gu;
    let match;
    while ((match = re.exec(text)) !== null) {
      const start = match.index, end = start + match[0].length;
      const before = text.slice(0, start), after = text.slice(end);
      if (/[\p{L}\p{M}\p{N}]$/u.test(before) || /^[\p{L}\p{M}\p{N}]/u.test(after)) continue;
      tokens.push({ value: match[0], start, end });
    }
    const maxWords = maxPhraseWords;
    const found = [];
    for (let i = 0; i < tokens.length;) {
      let hit = null, hitEnd = i;
      const upper = Math.min(tokens.length, i + maxWords);
      for (let j = upper; j > i; j--) {
        let separatedOnlyByWhitespace = true;
        for (let k = i + 1; k < j; k++) {
          if (!/^\s+$/u.test(text.slice(tokens[k - 1].end, tokens[k].start))) {
            separatedOnlyByWhitespace = false;
            break;
          }
        }
        if (!separatedOnlyByWhitespace) continue;
        const surface = tokens.slice(i, j).map(t => t.value).join(" ");
        const entry = trie.lookupExact(surface);
        if (entry) {
          const suggestions = trie.getSuggestions(surface);
          if (suggestions && suggestions.options.length) {
            hit = { start: tokens[i].start, end: tokens[j - 1].end, surface, ...suggestions };
            hitEnd = j;
            break;
          }
        }
      }
      if (hit) { found.push(hit); i = hitEnd; }
      else i++;
    }
    return found;
  }

  function renderHighlights() {
    let cursor = 0, html = "";
    const allIssues = [
      ...issues.map(item => ({ ...item, kind: "vocabulary" })),
      ...proofIssues.map(item => ({ ...item, kind: "spelling" })),
      ...grammarIssues.map(item => ({ ...item, kind: "grammar" }))
    ].sort((a, b) => a.start - b.start);
    for (const issue of allIssues) {
      if (issue.start < cursor) continue;
      html += escapeHtml(editor.value.slice(cursor, issue.start));
      html += '<mark class="' + issue.kind + '-mark">' + escapeHtml(editor.value.slice(issue.start, issue.end)) + '</mark>';
      cursor = issue.end;
    }
    html += escapeHtml(editor.value.slice(cursor));
    layer.innerHTML = html + (editor.value.endsWith("\n") ? " " : "");
    layer.scrollTop = editor.scrollTop;
    layer.scrollLeft = editor.scrollLeft;
  }

  function renderList() {
    count.textContent = String(issues.length);
    if (!issues.length) {
      list.innerHTML = '<p class="empty-state">ನಿಮ್ಮ ಬರಹದಲ್ಲಿ ಪದಗಳ ಆಯ್ಕೆಗಳು ಕಂಡುಬಂದಾಗ ಇಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತದೆ.</p>';
      return;
    }
    list.innerHTML = issues.map((issue, index) =>
      '<div class="issue-row"><div><button class="issue-word" type="button" data-issue="' + index + '">' +
      escapeHtml(issue.surface) + '</button><span class="issue-meta">' +
      (issue.ambiguous ? "ಪದದ ಪರ್ಯಾಯಗಳು · ಸಂದರ್ಭಕ್ಕೆ ತಕ್ಕಂತೆ ಆರಿಸಿ" : "ಪದದ ಐಚ್ಛಿಕ ಪರ್ಯಾಯಗಳು") +
      '</span></div><button class="issue-action" type="button" data-choose="' + index + '">ಆಯ್ಕೆಗಳನ್ನು ನೋಡಿ</button></div>'
    ).join("");
  }

  function renderProofreading() {
    if (!proofreadingList) return;
    proofreadingList.replaceChildren();
    if (proofreadingMode.value === "off") {
      proofreadingList.textContent = "ಕಾಗುಣಿತ ಪರಿಶೀಲನೆ ನಿಲ್ಲಿಸಲಾಗಿದೆ.";
      return;
    }
    if (!proofIssues.length) {
      proofreadingList.textContent = "ಪರಿಶೀಲಿಸಿ ಒಪ್ಪಿದ ಕಾಗುಣಿತ ತಿದ್ದುಪಡಿ ಈ ಪದಗಳಲ್ಲಿ ಯಾವುದಕ್ಕೂ ದಾಖಲಾಗಿಲ್ಲ. ಅಪರಿಚಿತ ಪದಗಳನ್ನು ತಪ್ಪೆಂದು ಗುರುತಿಸುವುದಿಲ್ಲ.";
      return;
    }
    for (let index = 0; index < proofIssues.length; index++) {
      const issue = proofIssues[index];
      const row = document.createElement("div"); row.className = "proof-row";
      const description = document.createElement("div");
      const word = document.createElement("strong"); word.textContent = issue.surface;
      const suggestionText = issue.suggestion ? " → " + issue.suggestion : " (ಮೂಲ/ಪ್ರತ್ಯಯ ಪರಿಶೀಲನೆ)";
      const suggestion = document.createElement("span"); suggestion.className = "proof-suggestion"; suggestion.textContent = suggestionText;
      const note = document.createElement("small");
      const statusLabel = issue.confidence === "editorially-reviewed"
        ? "ಪರಿಶೀಲಿತ ನಿಯಮ · "
        : "ರೂಪವಿಜ್ಞಾನ/ಕರಡು — ಪರಿಶೀಲಿಸಿ · ";
      note.textContent = statusLabel + (issue.explanation || issue.message || "") + (issue.source ? " · " + issue.source : "");
      description.append(word, suggestion, note);
      const actions = document.createElement("div"); actions.className = "proof-actions";
      if (issue.suggestion && issue.confidence === "editorially-reviewed") {
        const accept = document.createElement("button"); accept.type = "button"; accept.textContent = "ತಿದ್ದು"; accept.dataset.proofAccept = String(index);
        actions.append(accept);
      }
      const ignore = document.createElement("button"); ignore.type = "button"; ignore.textContent = "ಬಿಡಿ"; ignore.dataset.proofIgnore = String(index);
      actions.append(ignore); row.append(description, actions); proofreadingList.append(row);
    }
  }

  function renderGrammarReview() {
    if (!grammarReviewList) return;
    grammarReviewList.replaceChildren();
    if (!grammarReviewer || (grammarReviewer.ruleCount === 0 && grammarReviewer.candidateCount === 0 && !grammarReviewer.enableHeuristics)) {
      grammarReviewList.textContent = "ಇನ್ನೂ ಪರಿಶೀಲಿಸಿ ಒಪ್ಪಿದ ವ್ಯಾಕರಣ ನಿಯಮಗಳು ಅಥವಾ ವಾಕ್ಯ-ನಿರ್ದಿಷ್ಟ ಸಂಪಾದಕೀಯ ಸಲಹೆಗಳಿಲ್ಲ. ಊಹೆಯ ಆಧಾರದ ಮೇಲೆ ತಿದ್ದುಪಡಿ ಸೂಚಿಸುವುದಿಲ್ಲ.";
      return;
    }
    if (!grammarIssues.length) {
      grammarReviewList.textContent = "ಈ ಬರಹದಲ್ಲಿ ದಾಖಲಾಗಿರುವ ಪೂರ್ಣ-ವಾಕ್ಯ ನಿಯಮ ಅಥವಾ ಸಂಪಾದಕೀಯ ಸಲಹೆಗೆ ಹೊಂದುವ ವಾಕ್ಯಗಳಿಲ್ಲ.";
      return;
    }
    for (let index = 0; index < grammarIssues.length; index++) {
      const issue = grammarIssues[index];
      const row = document.createElement("div"); row.className = "proof-row grammar-row";
      const description = document.createElement("div");
      const sentence = document.createElement("strong"); sentence.textContent = issue.surface;
      const suggestion = document.createElement("span"); suggestion.className = "grammar-suggestion";
      suggestion.textContent = issue.suggestion ? " → " + issue.suggestion : " (ಪರಿಶೀಲನೆ)";
      const note = document.createElement("small");
      const prefix = issue.reviewStatus === "heuristic"
        ? "ಸಂಭಾವ್ಯ OCR/ವಿನ್ಯಾಸ ಸೂಚನೆ · "
        : (issue.reviewStatus === "candidate" ? "ಸಂಪಾದಕೀಯ ಕರಡು — ಸಂದರ್ಭ ಪರಿಶೀಲಿಸಿ · " : "ಪರಿಶೀಲಿತ ನಿಯಮ · ");
      note.textContent = prefix + issue.explanation + " · " + issue.source;
      description.append(sentence, suggestion, note);
      const actions = document.createElement("div"); actions.className = "proof-actions";
      if (issue.suggestion && issue.reviewStatus !== "heuristic") {
        const accept = document.createElement("button"); accept.type = "button"; accept.textContent = "ತಿದ್ದು"; accept.dataset.grammarAccept = String(index);
        actions.append(accept);
      }
      const ignore = document.createElement("button"); ignore.type = "button"; ignore.textContent = "ಬಿಡಿ"; ignore.dataset.grammarIgnore = String(index);
      actions.append(ignore); row.append(description, actions); grammarReviewList.append(row);
    }
  }

  function refresh() {
    const text = normalize(editor.value);
    issues = scan(text);
    const rawProof = proofreadingMode.value === "off" || !proofreader ? [] : proofreader.check(text, { includeMorphology: true });
    proofIssues = rawProof
      .filter(item => item.type === "spelling" || item.type === "morphology")
      .filter(item => !ignoredSpellings.has(item.start + ":" + item.surface));
    grammarIssues = grammarReviewer
      ? grammarReviewer.check(text).filter(item => !ignoredGrammar.has(item.start + ":" + item.surface))
      : [];
    renderHighlights();
    renderList();
    renderProofreading();
    renderGrammarReview();
    const words = text.trim() ? text.trim().split(/\s+/u).length : 0;
    wordCount.textContent = words + " ಪದಗಳು";
  }

  function openChoices(issue) {
    if (!issue) return;
    choiceWord.textContent = issue.surface;
    choiceNote.textContent = "ಈ ಗುರುತು ಕಾಗುಣಿತದ ತಪ್ಪೆಂದು ಸೂಚಿಸುವುದಿಲ್ಲ. ಈ ಪದವೂ ಬಳಕೆಯಲ್ಲಿರಬಹುದು; ಪರ್ಯಾಯ ಬೇಕಿದ್ದರೆ ಮಾತ್ರ ಸಂದರ್ಭಕ್ಕೆ ತಕ್ಕುದನ್ನು ಆರಿಸಿ." +
      ((issue.notes || []).length ? " " + issue.notes.join(" · ") : "");
    choiceOptions.innerHTML = "";
    for (const option of issue.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-option";
      button.textContent = option;
      button.addEventListener("click", () => replaceIssue(issue, option));
      choiceOptions.appendChild(button);
    }
    panel.hidden = false;
  }

  function replaceIssue(issue, replacement) {
    const current = editor.value.slice(issue.start, issue.end);
    if (current !== issue.surface) { refresh(); panel.hidden = true; return; }
    editor.setRangeText(replacement, issue.start, issue.end, "end");
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    editor.focus();
    panel.hidden = true;
    status.textContent = "ನೀವು ಆಯ್ದ ಪದವನ್ನು ಬದಲಿಸಲಾಗಿದೆ";
  }

  function normalizeEditor() {
    const before = editor.value;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const next = normalize(before);
    if (before !== next) {
      editor.value = next;
      editor.setSelectionRange(normalize(before.slice(0, start)).length, normalize(before.slice(0, end)).length);
    }
  }

  let romanBuffer = null;
  function handlePhoneticInput(event) {
    if (mode.value !== "baraha-phonetic" || composing || event.isComposing) return;
    if (editor.selectionStart !== editor.selectionEnd) {
      romanBuffer = null;
      return;
    }
    if (event.inputType === "deleteContentBackward" && romanBuffer) {
      event.preventDefault();
      romanBuffer.raw = romanBuffer.raw.slice(0, -1);
      const converted = BarahaKannadaTransliterator.transliterateWord(romanBuffer.raw);
      editor.setRangeText(converted, romanBuffer.start, romanBuffer.end, "end");
      romanBuffer.end = romanBuffer.start + converted.length;
      if (!romanBuffer.raw) romanBuffer = null;
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (event.inputType !== "insertText" || typeof event.data !== "string") {
      romanBuffer = null;
      return;
    }
    const value = event.data;
    if (/^[A-Za-z]+$/u.test(value)) {
      event.preventDefault();
      const caret = editor.selectionStart;
      if (!romanBuffer || caret !== romanBuffer.end) {
        const before = editor.value.slice(0, caret);
        const match = before.match(/[A-Za-z]+$/u);
        if (match) {
          const raw = match[0];
          romanBuffer = { raw, start: caret - raw.length, end: caret };
        } else romanBuffer = { raw: "", start: caret, end: caret };
      }
      romanBuffer.raw += value;
      const converted = BarahaKannadaTransliterator.transliterateWord(romanBuffer.raw);
      editor.setRangeText(converted, romanBuffer.start, romanBuffer.end, "end");
      romanBuffer.end = romanBuffer.start + converted.length;
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (value === " " && romanBuffer) {
      event.preventDefault();
      editor.setRangeText(" ", romanBuffer.start + (editor.value.slice(romanBuffer.start, romanBuffer.end).length), romanBuffer.end, "end");
      romanBuffer = null;
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    romanBuffer = null;
  }

  editor.addEventListener("beforeinput", handlePhoneticInput);
  editor.addEventListener("click", () => { romanBuffer = null; });
  editor.addEventListener("keyup", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) romanBuffer = null;
  });

  editor.addEventListener("compositionstart", () => { composing = true; status.textContent = "ಕನ್ನಡ ಒಳಬರಹ ನಡೆಯುತ್ತಿದೆ…"; });
  editor.addEventListener("compositionend", () => { composing = false; normalizeEditor(); refresh(); status.textContent = "Unicode ಬರಹ ಸಿದ್ಧ"; });
  editor.addEventListener("input", () => {
    if (composing) return;
    normalizeEditor();
    refresh();
  });
  editor.addEventListener("scroll", () => {
    layer.scrollTop = editor.scrollTop;
    layer.scrollLeft = editor.scrollLeft;
  });
  editor.addEventListener("click", () => {
    const caret = editor.selectionStart;
    const issue = issues.find(item => caret >= item.start && caret <= item.end);
    if (issue) openChoices(issue);
  });
  list.addEventListener("click", event => {
    const target = event.target.closest("[data-issue],[data-choose]");
    if (!target) return;
    const index = Number(target.dataset.issue ?? target.dataset.choose);
    const issue = issues[index];
    if (!issue) return;
    editor.focus();
    editor.setSelectionRange(issue.start, issue.end);
    openChoices(issue);
  });
  closeChoice.addEventListener("click", () => { panel.hidden = true; });
  proofreadingMode.addEventListener("change", () => { ignoredSpellings.clear(); refresh(); });
  proofreadingList.addEventListener("click", event => {
    const accept = event.target.closest("[data-proof-accept]");
    const ignore = event.target.closest("[data-proof-ignore]");
    const target = accept || ignore;
    if (!target) return;
    const issue = proofIssues[Number(target.dataset.proofAccept ?? target.dataset.proofIgnore)];
    if (!issue) return;
    if (ignore) {
      ignoredSpellings.add(issue.start + ":" + issue.surface);
      refresh();
      return;
    }
    if (editor.value.slice(issue.start, issue.end) !== issue.surface) { refresh(); return; }
    editor.setRangeText(issue.suggestion, issue.start, issue.end, "end");
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    editor.focus();
    status.textContent = "ಕಾಗುಣಿತದ ಸಲಹೆಯನ್ನು ನೀವು ಒಪ್ಪಿಕೊಂಡಿದ್ದೀರಿ";
  });
  grammarReviewList.addEventListener("click", event => {
    const accept = event.target.closest("[data-grammar-accept]");
    const ignore = event.target.closest("[data-grammar-ignore]");
    const target = accept || ignore;
    if (!target) return;
    const issue = grammarIssues[Number(target.dataset.grammarAccept ?? target.dataset.grammarIgnore)];
    if (!issue) return;
    if (ignore) {
      ignoredGrammar.add(issue.start + ":" + issue.surface);
      refresh();
      return;
    }
    if (editor.value.slice(issue.start, issue.end) !== issue.surface) { refresh(); return; }
    editor.setRangeText(issue.suggestion, issue.start, issue.end, "end");
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    editor.focus();
    status.textContent = "ವ್ಯಾಕರಣದ ಸಲಹೆಯನ್ನು ನೀವು ಒಪ್ಪಿಕೊಂಡಿದ್ದೀರಿ";
  });
  mode.addEventListener("change", () => {
    romanBuffer = null;
    const labels = {
      system:"System / OS Kannada IME",
      nudi:"Nudi Unicode pass-through",
      baraha:"Baraha Unicode pass-through",
      "baraha-phonetic":"Baraha-style English-to-Kannada typing"
    };
    status.textContent = labels[mode.value] + " ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ";
  });
  document.getElementById("copyButton").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(normalize(editor.value));
      status.textContent = "Unicode ಪಠ್ಯ ನಕಲಿಸಲಾಗಿದೆ";
    } catch {
      editor.focus(); editor.select();
      status.textContent = "ಪಠ್ಯವನ್ನು ಆಯ್ಕೆ ಮಾಡಲಾಗಿದೆ — Ctrl+C ಒತ್ತಿ";
    }
  });
  document.getElementById("downloadButton").addEventListener("click", () => {
    const blob = new Blob(["\uFEFF", normalize(editor.value)], { type:"text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "accha-kannada.txt";
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    URL.revokeObjectURL(url);
    status.textContent = "Unicode UTF-8 ಕಡತ ಸಿದ್ಧವಾಗಿದೆ";
  });

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  loadVocabulary().catch(error => {
    status.textContent = "ಪದಕೋಶ ಲೋಡ್ ಆಗಲಿಲ್ಲ";
    list.innerHTML = '<p class="empty-state">' + escapeHtml(error.message) + '</p>';
  });
})();
