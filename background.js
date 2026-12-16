// Serves bundled vocabulary only to the extension's own content script.
// Page text is never accepted, stored, or transmitted by this worker.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "TIRULU_LOAD_LOCAL_DICTIONARY") return;
  (async () => {
    const readJson = async path => {
      const response = await fetch(chrome.runtime.getURL(path));
      if (!response.ok) throw new Error("Could not load local file: " + path);
      return response.json();
    };
    const index = await readJson("vocabulary.json");
    const shards = await Promise.all((index.shards || []).map(readJson));
    let rules = null;
    try { rules = await readJson("morphology-rules.json"); } catch {}
    sendResponse({ ok: true, entries: shards.flat(), rules });
  })().catch(error => sendResponse({ ok: false, error: String(error && error.message || error) }));
  return true;
});
