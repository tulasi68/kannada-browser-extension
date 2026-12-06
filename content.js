// Safe page-text conversion + Grammarly-style Kannada editor suggestions.
(() => {
  if (window.__accagannadaNewsConverterV6) return;
  window.__accagannadaNewsConverterV6 = true;

  const SKIP = [
    "script", "style", "noscript", "textarea", "input", "select", "option",
    "code", "pre", "[contenteditable]", "[role='textbox']", ".accagannada-word"
  ].join(",");

  const MIRROR_PROPS = [
    "boxSizing", "width", "height", "overflowX", "overflowY",
    "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
    "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
    "fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize",
    "lineHeight", "fontFamily", "letterSpacing", "wordSpacing",
    "textAlign", "textIndent", "textTransform", "whiteSpace", "wordWrap", "overflowWrap"
  ];

  const trie = new AccagannadaTrie();
  let showTooltips = true;
  let editorAssistant = true;
  let activeEditor = null;
  let activeMatches = [];
  const ignoredWords = new Set();

  const overlay = document.createElement("div");
  overlay.className = "ak-editor-overlay";

  const badge = document.createElement("button");
  badge.type = "button";
  badge.className = "ak-editor-badge ak-hidden";
  badge.title = "ಅಚ್ಚ ಕನ್ನಡ · Click for native Kannada equivalents";

  const popover = document.createElement("div");
  popover.className = "ak-editor-popover ak-hidden";

  function ensureOverlayMounted() {
    if (!document.body) return;
    if (!overlay.isConnected) document.body.append(overlay, badge, popover);
  }

  function hideEditorUI() {
    overlay.innerHTML = "";
    badge.classList.add("ak-hidden");
    popover.classList.add("ak-hidden");
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, ch => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function isAllowedHost(whitelistEnabled, allowedDomains) {
    if (!whitelistEnabled) return true;
    const host = window.location.hostname.toLowerCase();
    return (allowedDomains || []).some(domain => host === domain || host.endsWith("." + domain));
  }

  function tooltipText(original, entry) {
    const lines = ["ಮೂಲ ಪದ: " + original];
    const alternatives = entry && (entry.alternatives || entry.alts);
    if (Array.isArray(alternatives) && alternatives.length) lines.push("ಪರ್ಯಾಯಗಳು: " + alternatives.join(", "));
    const notes = entry && (entry.notes || (entry.note ? [entry.note] : []));
    if (Array.isArray(notes) && notes.length) lines.push("ಬಳಕೆಯ ಸೂಚನೆ: " + notes.join(" | "));
    return lines.join("\n");
  }

  function asEntries(value) {
    if (!value || typeof value !== "object") return [];
    return Object.entries(value).map(([inputWord, entry]) => ({
      inputWord,
      ...(typeof entry === "string" ? { primary: entry } : entry)
    }));
  }

  function isEditableTarget(el) {
    if (!el || !(el instanceof HTMLElement)) return false;
    if (el.closest(".ak-editor-popover")) return false;
    if (el.tagName === "TEXTAREA") return !el.readOnly && !el.disabled;
    if (el.tagName === "INPUT") {
      const type = (el.type || "text").toLowerCase();
      return ["text", "search", "email", "url"].includes(type) && !el.readOnly && !el.disabled;
    }
    return Boolean(el.isContentEditable || el.getAttribute("role") === "textbox");
  }

  function getEditableText(el) {
    return typeof el.value === "string" ? el.value : (el.innerText || "");
  }

  function syncOverlayPosition(el) {
    ensureOverlayMounted();
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 20) {
      hideEditorUI();
      return false;
    }
    const cs = getComputedStyle(el);
    MIRROR_PROPS.forEach(prop => {
      overlay.style[prop] = cs[prop];
    });
    overlay.style.left = `${rect.left + window.scrollX}px`;
    overlay.style.top = `${rect.top + window.scrollY}px`;
    overlay.style.width = `${rect.width}px`;
    overlay.style.height = `${rect.height}px`;
    overlay.style.whiteSpace = el.tagName === "INPUT" ? "pre" : "pre-wrap";

    badge.style.left = `${rect.right + window.scrollX - 46}px`;
    badge.style.top = `${rect.bottom + window.scrollY - 28}px`;
    return true;
  }

  function renderEditorUnderlines(el, text, matches) {
    if (!syncOverlayPosition(el)) return;
    let html = "";
    let cursor = 0;
    matches.forEach((item, idx) => {
      html += escapeHtml(text.slice(cursor, item.start));
      html += `<span class="ak-editor-mark" data-idx="${idx}">${escapeHtml(item.token)}</span>`;
      cursor = item.end;
    });
    html += escapeHtml(text.slice(cursor));
    overlay.innerHTML = html;
    overlay.scrollTop = el.scrollTop || 0;
    overlay.scrollLeft = el.scrollLeft || 0;

    if (matches.length) {
      badge.textContent = `ಅ ${matches.length}`;
      badge.classList.remove("ak-hidden");
    } else {
      badge.classList.add("ak-hidden");
      popover.classList.add("ak-hidden");
    }
  }

  function replaceInEditable(el, match, replacement) {
    const current = getEditableText(el);
    if (current.slice(match.start, match.end) !== match.token) {
      scanEditable(el);
      return;
    }
    if (typeof el.setRangeText === "function") {
      el.focus();
      el.setRangeText(replacement, match.start, match.end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (el.isContentEditable || el.getAttribute("role") === "textbox") {
      el.focus();
      el.innerText = current.slice(0, match.start) + replacement + current.slice(match.end);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    popover.classList.add("ak-hidden");
    scanEditable(el);
  }

  function openSuggestionPopover(match, anchorRect) {
    ensureOverlayMounted();
    const chipsHtml = match.suggestions.slice(0, 6).map(word =>
      `<button type="button" class="ak-chip" data-word="${escapeHtml(word)}">${escapeHtml(word)}</button>`
    ).join("");
    const stemNote = match.inflected
      ? `<span class="ak-stem-tag">ಮೂಲ: ${escapeHtml(match.stem)}</span>`
      : "";

    popover.innerHTML = `
      <div class="ak-pop-top">
        <div>
          <span class="ak-pop-word">${escapeHtml(match.token)}</span>
          ${stemNote}
        </div>
        <button type="button" class="ak-ignore-btn">ಬಿಡಿ (Ignore)</button>
      </div>
      <div class="ak-pop-sub">ಅಚ್ಚ ಕನ್ನಡ ಪರ್ಯಾಯಗಳು</div>
      <div class="ak-chips">${chipsHtml}</div>
    `;

    popover.querySelectorAll(".ak-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        if (activeEditor) replaceInEditable(activeEditor, match, btn.dataset.word);
      });
    });

    popover.querySelector(".ak-ignore-btn")?.addEventListener("click", () => {
      ignoredWords.add(match.token);
      popover.classList.add("ak-hidden");
      if (activeEditor) scanEditable(activeEditor);
    });

    popover.classList.remove("ak-hidden");
    const left = Math.min(
      window.scrollX + window.innerWidth - 292,
      Math.max(8, anchorRect.left + window.scrollX)
    );
    const top = anchorRect.bottom + window.scrollY + 6;
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }

  function scanEditable(el) {
    if (!editorAssistant || !isEditableTarget(el)) return;
    activeEditor = el;
    activeMatches = trie.findEditorMatches(getEditableText(el), ignoredWords);
    renderEditorUnderlines(el, getEditableText(el), activeMatches);
  }

  function wireEditorListeners() {
    let timer;
    document.addEventListener("focusin", e => {
      if (isEditableTarget(e.target)) scanEditable(e.target);
    });
    document.addEventListener("input", e => {
      if (e.isComposing || !isEditableTarget(e.target)) return;
      clearTimeout(timer);
      timer = setTimeout(() => scanEditable(e.target), 160);
    });
    document.addEventListener("compositionend", e => {
      if (isEditableTarget(e.target)) scanEditable(e.target);
    });
    document.addEventListener("click", e => {
      if (popover.contains(e.target) || badge.contains(e.target)) return;
      if (activeEditor && activeMatches.length) {
        const marks = overlay.querySelectorAll(".ak-editor-mark");
        for (const mark of marks) {
          const r = mark.getBoundingClientRect();
          if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
            const match = activeMatches[Number(mark.dataset.idx)];
            if (match) {
              openSuggestionPopover(match, r);
              return;
            }
          }
        }
      }
      if (e.target !== activeEditor) popover.classList.add("ak-hidden");
    });
    badge.addEventListener("click", () => {
      if (!activeMatches.length) return;
      const firstMark = overlay.querySelector(".ak-editor-mark");
      const rect = firstMark ? firstMark.getBoundingClientRect() : badge.getBoundingClientRect();
      openSuggestionPopover(activeMatches[0], rect);
    });
    document.addEventListener("scroll", () => {
      if (activeEditor) {
        overlay.scrollTop = activeEditor.scrollTop || 0;
        overlay.scrollLeft = activeEditor.scrollLeft || 0;
      }
    }, true);
    window.addEventListener("resize", () => {
      if (activeEditor) scanEditable(activeEditor);
    });
  }

  function processTextNode(textNode) {
    const raw = textNode.nodeValue;
    if (!raw || !/[\u0C80-\u0CFF]/u.test(raw) || !textNode.parentNode) return;
    const segments = trie.tokenizeAndConvert(raw);
    if (!segments.some(segment => segment.converted)) return;

    const fragment = document.createDocumentFragment();
    for (const segment of segments) {
      if (segment.converted) {
        const span = document.createElement("span");
        span.className = showTooltips ? "accagannada-word accagannada-highlight" : "accagannada-word";
        span.textContent = segment.text;
        if (showTooltips) span.title = tooltipText(segment.original, segment.data);
        fragment.appendChild(span);
      } else fragment.appendChild(document.createTextNode(segment.text));
    }
    textNode.parentNode.replaceChild(fragment, textNode);
  }

  function walkDOM(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === Node.TEXT_NODE) {
      if (rootNode.parentElement && !rootNode.parentElement.closest(SKIP)) processTextNode(rootNode);
      return;
    }
    if (rootNode.nodeType === Node.ELEMENT_NODE && rootNode.matches(SKIP)) return;
    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || parent.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    for (const textNode of nodes) processTextNode(textNode);
  }

  function startObserver() {
    ensureOverlayMounted();
    walkDOM(document.body);
    if (editorAssistant) wireEditorListeners();
    const observer = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        for (const added of mutation.addedNodes) {
          if (added.nodeType === Node.ELEMENT_NODE || added.nodeType === Node.TEXT_NODE) walkDOM(added);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  chrome.storage.local.get({
    isEnabled: true,
    showTooltips: true,
    editorAssistant: true,
    whitelistOnly: false,
    allowedDomains: [
      "tv9kannada.com", "publictv.in", "prajavani.net", "vijaykarnataka.com",
      "kannadaprabha.com", "udayavani.com", "asianetnews.com", "oneindia.com",
      "news18.com", "zeenews.india.com"
    ],
    masterDictionary: {},
    customWords: {}
  }, settings => {
    if (!settings.isEnabled || !isAllowedHost(settings.whitelistOnly, settings.allowedDomains)) return;
    showTooltips = settings.showTooltips !== false;
    editorAssistant = settings.editorAssistant !== false;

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
      )).then(shards => ({ index, entries: shards.flat() })))
      .then(bundle => {
        const merged = new Map(bundle.entries.map(tuple => {
          const entry = Array.isArray(tuple) ? {
            inputWord: tuple[0], primary: tuple[1], alternatives: tuple[2] || [],
            notes: tuple[3] || [], ambiguous: Boolean(tuple[4]), autoConvert: !Boolean(tuple[4])
          } : tuple;
          return [entry.inputWord, entry];
        }));
        for (const entry of asEntries(settings.masterDictionary)) merged.set(entry.inputWord, entry);
        for (const entry of asEntries(settings.customWords)) merged.set(entry.inputWord, entry);
        trie.loadDictionary({ entries: [...merged.values()] });
        if (document.body) startObserver();
      })
      .catch(error => console.error("[Accagannada] Failed to load vocabulary:", error));
  });
})();
