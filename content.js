// Opt-in, exact-word writing assistance. Ordinary page text is never rewritten.
(() => {
  "use strict";
  if (window.__kannadaWordsWritingAssistantV7) return;
  window.__kannadaWordsWritingAssistantV7 = true;

  const trie = new AccagannadaTrie();
  let enabled = true;
  let ready = false;
  let activeSelection = null;
  let currentSuggestions = null;

  const host = document.createElement("div");
  host.id = "kannada-words-assistant-host";
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = `
    :host { all: initial; }
    .kw-toolbar, .kw-panel {
      position: fixed; z-index: 2147483647; box-sizing: border-box;
      font: 13px/1.45 system-ui, "Noto Sans Kannada", sans-serif;
      color: #202124; background: #fff; border: 1px solid #dadce0;
      border-radius: 10px; box-shadow: 0 4px 18px rgba(0,0,0,.18);
    }
    .kw-toolbar { padding: 4px; }
    .kw-panel { width: min(320px, calc(100vw - 20px)); padding: 12px; }
    .kw-toolbar button, .kw-panel button {
      font: inherit; cursor: pointer; border-radius: 7px;
    }
    .kw-action {
      border: 0; background: #174ea6; color: white; padding: 7px 11px;
      font-weight: 600; white-space: nowrap;
    }
    .kw-heading { font-weight: 700; margin: 0 0 4px; font-size: 14px; }
    .kw-original { color: #5f6368; margin: 0 0 9px; overflow-wrap: anywhere; }
    .kw-note { color: #5f6368; font-size: 11px; margin: 8px 0 0; }
    .kw-options { display: grid; gap: 6px; }
    .kw-option {
      text-align: left; padding: 8px 10px; background: #f1f5fb;
      color: #174ea6; border: 1px solid #d2e3fc; font-weight: 600;
    }
    .kw-option:hover { background: #e8f0fe; }
    .kw-empty { color: #5f6368; font-size: 12px; }
    .kw-close {
      float: right; border: 0; background: transparent; color: #5f6368;
      padding: 2px 5px; font-size: 18px;
    }
    [hidden] { display: none !important; }
  `;
  const toolbar = document.createElement("div");
  toolbar.className = "kw-toolbar";
  toolbar.hidden = true;
  const actionButton = document.createElement("button");
  actionButton.className = "kw-action";
  actionButton.type = "button";
  actionButton.textContent = "ಪದ ಪರ್ಯಾಯಗಳು";
  toolbar.append(actionButton);

  const panel = document.createElement("section");
  panel.className = "kw-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Native Kannada alternatives");
  shadow.append(style, toolbar, panel);

  function mount() {
    if (!host.isConnected && document.documentElement) document.documentElement.appendChild(host);
  }

  function hideUI() {
    toolbar.hidden = true;
    panel.hidden = true;
    activeSelection = null;
    currentSuggestions = null;
  }

  function isTextControl(element) {
    if (!(element instanceof HTMLElement) || element.isContentEditable) return false;
    if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
    if (element instanceof HTMLInputElement) {
      return ["text", "search", "email", "url"].includes((element.type || "text").toLowerCase())
        && !element.disabled && !element.readOnly;
    }
    return false;
  }

  function isEditable(element) {
    if (!element || !(element instanceof HTMLElement)) return false;
    if (element.closest("#kannada-words-assistant-host")) return false;
    return isTextControl(element) || element.isContentEditable;
  }

  function selectionFromControl(element) {
    if (!isTextControl(element) || element.selectionStart == null || element.selectionEnd == null) return null;
    const start = element.selectionStart;
    const end = element.selectionEnd;
    if (end <= start) return null;
    return {
      kind: "control", element, start, end,
      text: element.value.slice(start, end),
      rect: element.getBoundingClientRect()
    };
  }

  function selectionFromContentEditable(element) {
    if (!element.isContentEditable) return null;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return null;
    const text = range.toString();
    if (!text) return null;
    const rect = range.getBoundingClientRect();
    return { kind: "range", element, range: range.cloneRange(), text, rect };
  }

  function getSelectionInfo() {
    const element = document.activeElement;
    if (isEditable(element)) {
      return selectionFromControl(element) || selectionFromContentEditable(element);
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    const parent = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    const editor = parent && parent.closest && parent.closest('[contenteditable="true"],[contenteditable=""],[role="textbox"]');
    if (!editor || !editor.isContentEditable) return null;
    return selectionFromContentEditable(editor);
  }

  function positionAt(rect) {
    const left = Math.max(8, Math.min(window.innerWidth - 190, rect.left));
    const top = Math.max(8, Math.min(window.innerHeight - 48, rect.bottom + 6));
    toolbar.style.left = left + "px";
    toolbar.style.top = top + "px";
    panel.style.left = Math.max(8, Math.min(window.innerWidth - 330, left)) + "px";
    panel.style.top = Math.max(8, Math.min(window.innerHeight - 260, top + 42)) + "px";
  }

  function inspectSelection() {
    if (!enabled || !ready) return;
    const selected = getSelectionInfo();
    if (!selected) {
      if (!panel.matches(":hover")) toolbar.hidden = true;
      return;
    }
    const match = trie.getSuggestions(selected.text);
    if (!match || !match.options.length) {
      toolbar.hidden = true;
      if (!panel.matches(":hover")) panel.hidden = true;
      activeSelection = null;
      currentSuggestions = null;
      return;
    }
    activeSelection = selected;
    currentSuggestions = match;
    mount();
    positionAt(selected.rect);
    toolbar.hidden = false;
    panel.hidden = true;
  }

  function selectionStillMatches(saved) {
    if (!saved || !saved.element.isConnected) return false;
    if (saved.kind === "control") {
      return saved.element.value.slice(saved.start, saved.end) === saved.text
        && saved.element.selectionStart === saved.start
        && saved.element.selectionEnd === saved.end;
    }
    return saved.range.toString() === saved.text
      && saved.element.contains(saved.range.startContainer)
      && saved.element.contains(saved.range.endContainer);
  }

  function dispatchInput(element, inputType, data) {
    let event;
    try {
      event = new InputEvent("input", { bubbles: true, inputType, data });
    } catch {
      event = new Event("input", { bubbles: true });
    }
    element.dispatchEvent(event);
  }

  function applyReplacement(replacement) {
    const saved = activeSelection;
    if (!enabled || !saved || !selectionStillMatches(saved)) {
      hideUI();
      return;
    }
    if (saved.kind === "control") {
      saved.element.focus();
      saved.element.setRangeText(replacement, saved.start, saved.end, "end");
      dispatchInput(saved.element, "insertReplacementText", replacement);
    } else {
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
    hideUI();
  }

  function openPanel() {
    if (!activeSelection || !currentSuggestions || !selectionStillMatches(activeSelection)) {
      hideUI();
      return;
    }
    panel.replaceChildren();
    const close = document.createElement("button");
    close.type = "button";
    close.className = "kw-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", hideUI);
    const heading = document.createElement("p");
    heading.className = "kw-heading";
    heading.textContent = currentSuggestions.ambiguous
      ? "ಪರಿಶೀಲಿಸಬೇಕಾದ ಪರ್ಯಾಯಗಳು"
      : "ನಿಘಂಟಿನಲ್ಲಿರುವ ಪರ್ಯಾಯಗಳು";
    const original = document.createElement("p");
    original.className = "kw-original";
    original.textContent = "ಆಯ್ದ ಪದ: " + activeSelection.text;
    const options = document.createElement("div");
    options.className = "kw-options";
    if (!currentSuggestions.options.length) {
      const empty = document.createElement("p");
      empty.className = "kw-empty";
      empty.textContent = "ಈ ಪದಕ್ಕೆ ಬೇರೆ ದಾಖಲಾದ ಪರ್ಯಾಯವಿಲ್ಲ.";
      options.appendChild(empty);
    }
    for (const word of currentSuggestions.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "kw-option";
      button.textContent = word;
      button.addEventListener("mousedown", event => event.preventDefault());
      button.addEventListener("click", () => applyReplacement(word));
      options.appendChild(button);
    }
    panel.append(close, heading, original, options);
    if (currentSuggestions.notes.length) {
      const note = document.createElement("p");
      note.className = "kw-note";
      note.textContent = currentSuggestions.notes.join(" · ");
      panel.appendChild(note);
    }
    panel.hidden = false;
    toolbar.hidden = true;
  }

  actionButton.addEventListener("mousedown", event => event.preventDefault());
  actionButton.addEventListener("click", openPanel);

  document.addEventListener("mouseup", () => setTimeout(inspectSelection, 0), true);
  document.addEventListener("keyup", event => {
    if (["Shift", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      setTimeout(inspectSelection, 0);
    }
  }, true);
  document.addEventListener("selectionchange", () => setTimeout(inspectSelection, 0), true);
  document.addEventListener("scroll", () => {
    if (activeSelection && !toolbar.hidden) positionAt(activeSelection.rect);
  }, true);
  document.addEventListener("pointerdown", event => {
    if (!host.contains(event.target) && !host.shadowRoot?.contains(event.target)) {
      if (panel.hidden) toolbar.hidden = true;
    }
  }, true);

  chrome.storage.local.get({ isEnabled: true }, settings => {
    enabled = settings.isEnabled !== false;
    if (!enabled) return;
    fetch(chrome.runtime.getURL("vocabulary.json"))
      .then(response => {
        if (!response.ok) throw new Error("Vocabulary index could not be loaded");
        return response.json();
      })
      .then(index => Promise.all((index.shards || []).map(file =>
        fetch(chrome.runtime.getURL(file)).then(response => {
          if (!response.ok) throw new Error("Vocabulary shard could not be loaded: " + file);
          return response.json();
        })
      )))
      .then(shards => {
        trie.loadDictionary({ entries: shards.flat() });
        ready = true;
      })
      .catch(error => console.error("[KannadaWords] Vocabulary load failed:", error));
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.isEnabled) return;
    enabled = changes.isEnabled.newValue !== false;
    if (!enabled) hideUI();
  });
})();
