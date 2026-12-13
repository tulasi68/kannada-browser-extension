# Kannada input framework: Nudi-compatible, Nudi-independent

This package is an isolated input boundary for the KannadaWords browser editor. It does not replace Nudi, detect or control an installed OS IME, install fonts, or hook global keyboard events.

## Architecture

```text
OS / Nudi IME ───────┐
Browser Unicode ─────┼─> EditorHost ──> NFC Unicode ──> Accha matcher
Built-in KGP ────────┘       │
                             └─ explicit legacy import/export
                                via a versioned Nudi profile
```

The matcher and vocabulary must receive only normalized Unicode. The Nudi converter is an import/export adapter, never a dependency of the matcher.

## Input ownership

- `passthrough`: the host/editor/OS owns typing. No key is intercepted.
- `internal-kgp`: the built-in KGP engine owns mapped keys. The adapter calls an editor bridge callback so the editor integration can preserve selection, cursor and undo.
- `auto`: safe, non-intercepting default. It accepts normal browser/OS Unicode input. It does not guess whether Nudi is installed.
- `migrate-ascii`: reserved for explicit legacy conversion workflows; live keystrokes are not intercepted.

A browser cannot reliably determine that Nudi is installed or active from ASCII key events alone. Legacy-font Nudi may produce ordinary ASCII characters, which are indistinguishable from English text until the user chooses a known font/profile or explicitly marks the source as legacy. Therefore **ASCII is never auto-converted**. Users who do not have Nudi can select Built-in KGP mode; users who do have Nudi leave the host in pass-through/auto mode.

During IME composition, KGP interception is suspended. On external input/composition commits, the KGP state is reset before normalized text is passed to the matcher.

## Encoding and profile safety

`classifyTextEncoding()` is advisory only. It can identify Kannada Unicode and some byte-range candidates, but cannot prove that ASCII is legacy Nudi text. A legacy conversion requires both:
1. an explicit `legacy-nudi-ascii` import choice; and
2. a selected, versioned profile with a verified glyph table.

Profiles use `nudi-profile.schema.json`. Glyph input sequences must be unique. Reverse export fails when a Unicode glyph has multiple legacy encodings. Profile-specific sequence rules implement split-matra merges, arka/repha relocation and other visual-to-logical transformations only when supported by verified fixtures.

No guessed Nudi 01e/04e/Akshara mapping is bundled. The earlier illustrative mapping had collisions (for example, the same ASCII key assigned to different Kannada glyphs), so it is intentionally not promoted into a runtime profile.

## Integration

```js
const { EditorHost, MODES } = require("./editor-host.js");
const host = new EditorHost({
  kgp,
  matcher,
  mode: MODES.AUTO,
  onKgpKey: ({ event, result, element }) => {
    // Implement a per-editor, selection-aware edit transaction here.
    // Do not write to the DOM from KgpEngine itself.
  },
  onChange: ({ text, matches, source }) => renderSuggestions(text, matches, source)
});
host.attach(textarea);

// Explicitly enable the built-in engine when the user chooses it.
host.setMode(MODES.INTERNAL_KGP);

// Explicit legacy migration: never infer this from an ASCII paste.
const unicode = host.ingest(legacyText, {
  encoding: "legacy-nudi-ascii",
  profile: verifiedNudiProfile
});
```

## Current boundaries

- The KGP state machine supplied during design is a starter and still needs validation against the exact KGP keymap, conjuncts, arka-vattu rules and editor selection behaviour.
- Nudi profiles are deliberately data-only and are not yet populated. Obtain authoritative Nudi 01e/04e/Akshara tables and real source documents before creating them.
- Sequence rules are profile-specific. Each rule must have regression fixtures and round-trip tests before a profile is marked verified.
- The existing extension's exact-word vocabulary matching and underline UX are unchanged by this isolated package.
