// Automatic Kannada writing assistance for editable fields (native alternatives + reviewed proofreader).
(() => {
  "use strict";
  if (window.__kannadaWordsWritingAssistantV9) return;
  window.__kannadaWordsWritingAssistantV9 = true;

  const trie = new AccagannadaTrie();
  let proofreader = null;
  let enabled = true;
  let ready = false;
  let activeTarget = null;
  let currentFinding = null;
  let scanTimer = null;
  let repositionFrame = 0;
  let fullScanPending = false;
  const pendingEditors = new Set();
  const editorGroups = new Map();

  const host = document.createElement("div");
  host.id = "kannada-words-assistant-host";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = [
    ":host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; }",
    ".kw-layer { position: fixed; inset: 0; pointer-events: none; }",
    ".kw-mirror { position: fixed; visibility: hidden; pointer-events: none; margin: 0; color: transparent; background: transparent; overflow: hidden; white-space: pre-wrap; }",
    ".kw-mark { position: fixed; display: block; box-sizing: border-box; margin: 0; padding: 0; min-width: 2px; border: 0; border-bottom: 1.5px dotted #26718a; border-radius: 0; background: transparent; color: transparent; cursor: pointer; pointer-events: auto; appearance: none; -webkit-appearance: none; }",
    ".kw-mark[data-kind='spelling'] { border-bottom: 2px wavy #d93025; }",
    ".kw-mark[data-kind='morphology'] { border-bottom: 1.5px dashed #0b57d0; }",
    ".kw-mark[data-kind='grammar'] { border-bottom: 2px double #b06000; }",
    ".kw-mark:hover { background: rgba(255, 215, 0, .16); }",
    ".kw-panel { position: fixed; width: min(340px, calc(100vw - 20px)); max-height: min(380px, calc(100vh - 20px)); overflow: auto; box-sizing: border-box; padding: 12px; font: 13px/1.45 system-ui, 'Noto Sans Kannada', sans-serif; color: #202124; background: #fff; border: 1px solid #dadce0; border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.18); pointer-events: auto; }",
    ".kw-panel[hidden] { display: none !important; }",
    ".kw-panel button { font: inherit; cursor: pointer; border-radius: 7px; }",
    ".kw-heading { font-weight: 700; margin: 0 0 4px; font-size: 14px; }",
    ".kw-original { color: #5f6368; margin: 0 0 9px; overflow-wrap: anywhere; }",
    ".kw-note { color: #5f6368; font-size: 11px; margin: 8px 0 0; }",
    ".kw-options { display: grid; gap: 6px; }",
    ".kw-option { text-align: left; padding: 8px 10px; background: #f1f5fb; color: #174ea6; border: 1px solid #d2e3fc; font-weight: 600; }",
    ".kw-option:hover { background: #e8f0fe; }",
    ".kw-close { float: right; border: 0; background: transparent; color: #5f6368; padding: 2px 5px; font-size: 18px; }"
  ].join("\n");
  const layer = document.createElement("div");
  layer.className = "kw-layer";
  const panel = document.createElement("section");
  panel.className = "kw-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Kannada writing suggestions");
  shadow.append(style, layer, panel);

  function mount() {
    if (!host.isConnected && document.documentElement) document.documentElement.appendChild(host);
  }

  function clearMarks() {
    layer.replaceChildren();
    editorGroups.clear();
    pendingEditors.clear();
    fullScanPending = false;
  }

  function createEditorGroup(element, rect) {
    const previous = editorGroups.get(element);
    if (previous) previous.remove();
    const group = document.createElement("div");
    group.dataset.editorOverlay = "true";
    group.dataset.originLeft = String(rect.left);
    group.dataset.originTop = String(rect.top);
    editorGroups.set(element, group);
    layer.appendChild(group);
    return group;
  }

  function repositionGroups() {
    for (const [element, group] of editorGroups) {
      if (!element.isConnected) continue;
      const rect = element.getBoundingClientRect();
      const dx = rect.left - Number(group.dataset.originLeft || 0);
      const dy = rect.top - Number(group.dataset.originTop || 0);
      group.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  function scheduleReposition() {
    if (repositionFrame) return;
    repositionFrame = requestAnimationFrame(() => {
      repositionFrame = 0;
      repositionGroups();
    });
  }

  function hidePanel() {
    panel.hidden = true;
    activeTarget = null;
    currentFinding = null;
  }

  function isSensitiveField(element) {
    if (!(element instanceof HTMLElement)) return true;
    const autocomplete = (element.getAttribute("autocomplete") || "").trim();
    if (/^(?:current-password|new-password|one-time-code|cc-|transaction-)/iu.test(autocomplete)) return true;
    const identity = [element.getAttribute("name"), element.id, element.getAttribute("aria-label"), element.getAttribute("placeholder")].filter(Boolean).join(" ");
    if (/(?:password|passwd|passcode|otp|one.?time|verification.?code|security.?code|cvv|cvc|card.?number|cc.?number|credit.?card|debit.?card|account.?number|bank.?account|aadhaar|aadhar|pan.?number|social.?security|ssn)/iu.test(identity)) return true;
    if (element.hasAttribute("data-private") || element.hasAttribute("data-sensitive")) return true;
    if (element.closest("[data-private], [data-sensitive], [autocomplete^='cc-'], [autocomplete='one-time-code']")) return true;
    return false;
  }

  function isTextControl(element) {
    if (!(element instanceof HTMLElement) || element.isContentEditable || isSensitiveField(element)) return false;
    if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
    if (element instanceof HTMLInputElement) {
      return ["text", "search", "email", "url"].includes((element.type || "text").toLowerCase())
        && !element.disabled && !element.readOnly;
    }
    return false;
  }

  function isEditable(element) {
    return Boolean(element && element instanceof HTMLElement
      && !element.closest("#kannada-words-assistant-host")
      && !isSensitiveField(element)
      && (isTextControl(element) || element.isContentEditable));
  }

  function hasLegacyByteRange(text) {
    return /[\u0080-\u00FF]/u.test(String(text || "")) && !/[\u0C80-\u0CFF]/u.test(String(text || ""));
  }

  function tokenMatches(text) {
    const found = [];
    const expression = /[\p{L}\p{M}\p{N}\u200c\u200d]+/gu;
    let match;
    while ((match = expression.exec(text)) !== null) {
      const word = match[0];
      const start = match.index;
      const end = start + word.length;
      const suggestions = trie.getSuggestions(word);
      if (suggestions && suggestions.options.length) {
        found.push({
          word,
          start,
          end,
          kind: "native",
          ambiguous: suggestions.ambiguous,
          options: suggestions.options,
          notes: suggestions.notes,
          canApply: true
        });
      }
    }

    if (proofreader) {
      const pfFindings = proofreader.check(text, { includeMorphology: true });
      for (const item of pfFindings) {
        const opts = Array.isArray(item.suggestions) && item.suggestions.length
          ? item.suggestions
          : (item.suggestion ? [item.suggestion] : []);
        const canApply = item.type === "spelling" && item.kind === "reviewed" && opts.length > 0;
        found.push({
          word: item.surface,
          start: item.start,
          end: item.end,
          kind: item.type || "grammar",
          ambiguous: item.confidence !== "editorially-reviewed",
          options: opts,
          notes: [item.confidence, item.message].filter(Boolean),
          canApply
        });
      }
    }

    return found;
  }

  function addMarker(rect, target, finding, container = layer) {
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "kw-mark";
    marker.dataset.kind = finding.kind || "native";
    marker.style.left = rect.left + "px";
    marker.style.top = Math.max(0, rect.top) + "px";
    marker.style.width = Math.max(2, rect.width) + "px";
    marker.style.height = Math.max(5, rect.height) + "px";
    marker.setAttribute("aria-label", "ಪರ್ಯಾಯ/ತಿದ್ದುಪಡಿ: " + finding.word);
    marker.title = "ಪರ್ಯಾಯ/ತಿದ್ದುಪಡಿ: " + finding.word;
    marker.addEventListener("mousedown", event => event.preventDefault());
    marker.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      activeTarget = target;
      currentFinding = finding;
      openPanel(rect, finding.word);
    });
    container.appendChild(marker);
  }

  function addControlMarkers(element, group) {
    const value = element.value || "";
    if (!value || hasLegacyByteRange(value)) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const computed = getComputedStyle(element);
    const mirror = document.createElement("div");
    mirror.className = "kw-mirror";
    const properties = [
      "boxSizing", "font", "fontFamily", "fontSize", "fontWeight", "fontStyle",
      "letterSpacing", "lineHeight", "textAlign", "textIndent", "textTransform",
      "wordSpacing", "direction", "tabSize", "paddingTop", "paddingRight",
      "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth",
      "borderBottomWidth", "borderLeftWidth", "borderTopStyle", "borderRightStyle",
      "borderBottomStyle", "borderLeftStyle", "borderRadius"
    ];
    for (const property of properties) mirror.style[property] = computed[property];
    mirror.style.left = rect.left + "px";
    mirror.style.top = rect.top + "px";
    mirror.style.width = rect.width + "px";
    mirror.style.height = rect.height + "px";
    mirror.style.whiteSpace = element instanceof HTMLTextAreaElement ? "pre-wrap" : "pre";
    mirror.style.overflowWrap = element instanceof HTMLTextAreaElement ? "break-word" : "normal";
    mirror.style.wordBreak = computed.wordBreak;
    mirror.style.overflow = "hidden";
    mirror.style.color = "transparent";
    mirror.style.opacity = "0";
    mirror.style.pointerEvents = "none";

    const matches = tokenMatches(value);
    if (!matches.length) return;
    const spans = [];
    let cursor = 0;
    for (const item of matches) {
      if (item.start < cursor) continue;
      if (item.start > cursor) mirror.appendChild(document.createTextNode(value.slice(cursor, item.start)));
      const span = document.createElement("span");
      span.textContent = value.slice(item.start, item.end);
      mirror.appendChild(span);
      spans.push({ span, item });
      cursor = item.end;
    }
    if (cursor < value.length) mirror.appendChild(document.createTextNode(value.slice(cursor)));

    group.appendChild(mirror);
    mirror.scrollTop = element.scrollTop;
    mirror.scrollLeft = element.scrollLeft;

    for (const { span, item } of spans) {
      const range = document.createRange();
      range.selectNodeContents(span);
      for (const lineRect of range.getClientRects()) {
        addMarker(lineRect, {
          kind: "control", element, start: item.start, end: item.end, text: item.word
        }, item, group);
      }
    }
  }

  function addContentEditableMarkers(element, group) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest("#kannada-words-assistant-host")) return NodeFilter.FILTER_REJECT;
        if (parent.closest("script,style,noscript,textarea,input,[contenteditable='false']")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (const node of nodes) {
      const text = node.nodeValue;
      if (hasLegacyByteRange(text)) continue;
      for (const item of tokenMatches(text)) {
        const range = document.createRange();
        range.setStart(node, item.start);
        range.setEnd(node, item.end);
        const target = {
          kind: "range", element, range: range.cloneRange(), text: item.word
        };
        for (const rect of range.getClientRects()) {
          addMarker(rect, target, item, group);
        }
      }
    }
  }

  function scanEditor(element) {
    if (!isEditable(element)) {
      const old = editorGroups.get(element);
      if (old) old.remove();
      editorGroups.delete(element);
      return;
    }
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || rect.bottom < 0 || rect.right < 0
      || rect.top > window.innerHeight || rect.left > window.innerWidth
      || getComputedStyle(element).visibility === "hidden") {
      const old = editorGroups.get(element);
      if (old) old.remove();
      editorGroups.delete(element);
      return;
    }
    if (element.isContentEditable) observeEditor(element);
    const group = createEditorGroup(element, rect);
    if (isTextControl(element)) addControlMarkers(element, group);
    else if (element.isContentEditable) addContentEditableMarkers(element, group);
  }

  function scanAll() {
    if (!enabled || !ready || !document.documentElement || !panel.hidden) return;
    mount();
    const editors = document.querySelectorAll(
      "textarea,input[type='text'],input[type='search'],input[type='email'],input[type='url'],[contenteditable='true'],[contenteditable=''],[role='textbox']"
    );
    const live = new Set();
    for (const element of editors) {
      if (!isEditable(element)) continue;
      live.add(element);
      scanEditor(element);
    }
    for (const [element, group] of editorGroups) {
      if (!element.isConnected || !live.has(element)) {
        group.remove();
        editorGroups.delete(element);
      }
    }
  }

  function scheduleScan(target, full = false) {
    if (!enabled || !ready || !panel.hidden) return;
    if (target instanceof Element) {
      const editor = target.closest("textarea,input[type='text'],input[type='search'],input[type='email'],input[type='url'],[contenteditable='true'],[contenteditable=''],[role='textbox']");
      if (editor && isEditable(editor)) pendingEditors.add(editor);
      else if (full) fullScanPending = true;
    } else if (full || !target) {
      fullScanPending = true;
    }
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(() => {
      if (!enabled || !ready || !panel.hidden) return;
      if (fullScanPending) {
        fullScanPending = false;
        pendingEditors.clear();
        scanAll();
      } else {
        const changed = Array.from(pendingEditors);
        pendingEditors.clear();
        for (const editor of changed) scanEditor(editor);
      }
    }, 160);
  }

  function positionPanel(rect) {
    const width = Math.min(340, window.innerWidth - 20);
    const left = Math.max(10, Math.min(window.innerWidth - width - 10, rect.left));
    const estimatedHeight = Math.min(320, window.innerHeight - 20);
    let top = rect.bottom + 8;
    if (top + estimatedHeight > window.innerHeight - 10) top = Math.max(10, rect.top - estimatedHeight - 8);
    panel.style.left = left + "px";
    panel.style.top = top + "px";
  }

  function openPanel(rect, word) {
    panel.replaceChildren();
    const close = document.createElement("button");
    close.type = "button";
    close.className = "kw-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", hidePanel);

    const heading = document.createElement("p");
    heading.className = "kw-heading";
    const kindLabel = currentFinding.kind === "spelling"
      ? "ಕಾಗುಣಿತ ತಿದ್ದುಪಡಿ"
      : currentFinding.kind === "morphology"
        ? "ರೂಪವಿಜ್ಞಾನ (ಪರಿಶೀಲನೆ)"
        : currentFinding.kind === "grammar"
          ? "ವ್ಯಾಕರಣ ಸೂಚನೆ"
          : (currentFinding.ambiguous ? "ಸಂದರ್ಭಕ್ಕೆ ತಕ್ಕ ಐಚ್ಛಿಕ ಪರ್ಯಾಯಗಳು" : "ನಿಘಂಟಿನಲ್ಲಿರುವ ಐಚ್ಛಿಕ ಪರ್ಯಾಯಗಳು");
    heading.textContent = kindLabel;

    const original = document.createElement("p");
    original.className = "kw-original";
    original.textContent = "ಪದ: " + word;
    const options = document.createElement("div");
    options.className = "kw-options";

    for (const candidate of currentFinding.options || []) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "kw-option";
      button.textContent = candidate;
      button.addEventListener("mousedown", event => event.preventDefault());
      if (currentFinding.canApply) {
        button.addEventListener("click", () => applyReplacement(candidate));
      } else {
        button.addEventListener("click", () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(candidate).catch(() => {});
          }
          hidePanel();
        });
      }
      options.appendChild(button);
    }

    panel.append(close, heading, original, options);
    if (currentFinding.kind === "native" || (currentFinding.notes && currentFinding.notes.length)) {
      const note = document.createElement("p");
      note.className = "kw-note";
      const optionalText = currentFinding.kind === "native"
        ? "ಈ ಪದವನ್ನು ಕಾಗುಣಿತದ ತಪ್ಪೆಂದು ಗುರುತಿಸಿಲ್ಲ. ಪರ್ಯಾಯ ಬೇಕಿದ್ದರೆ ಮಾತ್ರ ಸಂದರ್ಭಕ್ಕೆ ತಕ್ಕುದನ್ನು ಆರಿಸಿ."
        : "";
      note.textContent = [optionalText, ...(currentFinding.notes || [])].filter(Boolean).join(" · ");
      panel.appendChild(note);
    }
    positionPanel(rect);
    panel.hidden = false;
  }

  function dispatchInput(element, inputType, data) {
    let event;
    try { event = new InputEvent("input", { bubbles: true, inputType, data }); }
    catch { event = new Event("input", { bubbles: true }); }
    element.dispatchEvent(event);
  }

  function applyReplacement(replacement) {
    const saved = activeTarget;
    if (!enabled || !saved || !saved.element.isConnected) { hidePanel(); return; }

    if (saved.kind === "control") {
      if (saved.element.value.slice(saved.start, saved.end) !== saved.text) { hidePanel(); return; }
      saved.element.focus();
      saved.element.setRangeText(replacement, saved.start, saved.end, "end");
      dispatchInput(saved.element, "insertReplacementText", replacement);
    } else {
      if (saved.range.toString() !== saved.text
        || !saved.element.contains(saved.range.startContainer)
        || !saved.element.contains(saved.range.endContainer)) { hidePanel(); return; }
      const range = saved.range;
      range.deleteContents();
      const textNode = document.createTextNode(replacement);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      saved.element.focus();
      dispatchInput(saved.element, "insertReplacementText", replacement);
    }
    hidePanel();
    scheduleScan();
  }

  document.addEventListener("input", event => scheduleScan(event.target), true);
  document.addEventListener("change", event => scheduleScan(event.target), true);
  document.addEventListener("focusin", event => {
    if (!isEditable(event.target)) return;
    ensureVocabularyLoaded();
    scheduleScan(event.target);
  }, true);
  document.addEventListener("scroll", event => {
    if (isEditable(event.target)) scheduleScan(event.target);
    else scheduleReposition();
  }, true);
  window.addEventListener("resize", () => scheduleScan(null, true), true);
  document.addEventListener("pointerdown", event => {
    if (event.target !== host && !panel.hidden) {
      hidePanel();
      scheduleScan(null, true);
    }
  }, true);

  const observedEditors = new WeakSet();
  function observeEditor(element) {
    if (!observedEditors.has(element)) {
      observer.observe(element, { childList: true, subtree: true, characterData: true });
      observedEditors.add(element);
    }
  }

  const observer = new MutationObserver(records => {
    let needsDiscovery = false;
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement;
      if (!target || target.closest("#kannada-words-assistant-host")) continue;
      const editor = target.closest("textarea,input[type='text'],input[type='search'],input[type='email'],input[type='url'],[contenteditable='true'],[contenteditable=''],[role='textbox']");
      if (editor && isEditable(editor)) {
        pendingEditors.add(editor);
        continue;
      }
      if (record.type === "childList") {
        for (const node of record.addedNodes) {
          if (node.nodeType !== Node.ELEMENT_NODE) continue;
          if (isEditable(node) || node.querySelector("textarea,input[type='text'],input[type='search'],input[type='email'],input[type='url'],[contenteditable='true'],[contenteditable=''],[role='textbox']")) {
            needsDiscovery = true;
            break;
          }
        }
      }
    }
    for (const [element, group] of editorGroups) {
      if (!element.isConnected) {
        group.remove();
        editorGroups.delete(element);
      }
    }
    if (needsDiscovery) scheduleScan(null, true);
    else if (pendingEditors.size) scheduleScan(Array.from(pendingEditors)[0]);
  });
  if (document.documentElement) observer.observe(document.documentElement, { childList: true, subtree: true });

  let vocabularyPromise = null;
  function ensureVocabularyLoaded() {
    if (!enabled || ready || vocabularyPromise) return;
    vocabularyPromise = chrome.runtime.sendMessage({ type: "TIRULU_LOAD_LOCAL_DICTIONARY" }).then(result => {
      if (!result || !result.ok) throw new Error(result && result.error || "Local vocabulary could not be loaded");
      const entries = result.entries || [];
      trie.loadDictionary({ entries });
      if (typeof KannadaProofreader === "function") proofreader = new KannadaProofreader(entries, null, result.rules || {});
      ready = true;
      scheduleScan(null, true);
    }).catch(error => { vocabularyPromise = null; console.error("[Tirulu] Vocabulary load failed:", error); });
  }

  // Read the small preference immediately; download and build the large
  // vocabulary only after the user focuses an editable field.
  chrome.storage.local.get({ isEnabled: true }, settings => {
    enabled = settings.isEnabled !== false;
  });

  chrome.runtime.onMessage.addListener(message => {
    if (message && message.type === "TIRULU_DISABLE") { enabled = false; clearMarks(); hidePanel(); }
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.isEnabled) return;
    enabled = changes.isEnabled.newValue !== false;
    if (!enabled) {
      clearMarks();
      hidePanel();
    } else {
      scheduleScan(null, true);
    }
  });
})();
