## Context

The GNOME extension consumes `ai-usagebar --json`, whose output is
`WaybarOutput { text, tooltip, class }` (`src/waybar.rs:22`). The active vendor
is resolved in `build_output` via `cli.resolved_vendor()` (`--vendor` ›
persisted scroll-cycle state › config primary › anthropic) and is known *before*
dispatch — but it is never serialized. The extension therefore re-derives it by
regex over the rendered output.

Key enabling fact: `VendorId::slug()` (`src/vendor.rs:30`) already returns
`anthropic`/`openai`/`zai`/`openrouter` — identical to both the extension's icon
filenames and the lowercase serde representation of `VendorId` (there is a
round-trip test at `src/vendor.rs:88`). The structured identity already exists
and is stable; it simply is not exposed at the JSON seam.

## Goals / Non-Goals

**Goals:**
- Expose the active vendor as structured data in the widget JSON.
- Resolve the panel logo from that data, with graceful fallback for older
  binaries.
- Concentrate all CLI invocation behind one extension module (locality).
- Leave Waybar's behavior byte-compatible at the parse level.

**Non-Goals:**
- The model/view split of the indicator (a separate, later candidate).
- Changing pretty/TUI output, theming, pacing, or adding vendors.
- Restyling the placeholder SVG logos.

## Decisions

1. **Field shape: `vendor: Option<VendorId>` with
   `#[serde(skip_serializing_if = "Option::is_none")]`.** Serializes as the
   lowercase slug; omitted when unknown. Derive `Default` on `WaybarOutput`
   (and mark a default `Class` variant) so the 7 construction sites add
   `..Default::default()` instead of editing every field.

2. **Stamp once in `build_output`.** After the per-vendor dispatch, set
   `out.vendor = Some(vendor.to_id())`. Both the success and the transient
   `loading()` paths return `Ok`, so both get stamped. The hard-error
   `fallback()` path (`run.rs:286`) stays vendor-less — the extension shows `⚠`
   and hides the icon there anyway, so threading the vendor into `fallback` is
   deliberately out of scope.

3. **Backward compatibility via fallback, not a version gate.** The extension
   prefers `data.vendor` and falls back to the current regex when it is absent.
   This lets the extension and the binary upgrade independently.

4. **`UsagebarCli` interface:** `resolveBin(name)`,
   `fetchAsync(format) → Promise<{text,tooltip,class,vendor}>`,
   `cycleAsync(dir)`, `tuiArgv()`. It owns the `Gio.Cancellable`, subprocess
   flags, `communicate_utf8_async`, JSON parsing, and error classification
   (binary-not-found vs spawn-failed vs invalid-JSON). The indicator becomes a
   pure caller. Shipped as a separate ESM file imported by `extension.js`.

5. **Testability via a pure module + a gjs harness.** `detectVendor` and the
   Nerd-glyph stripping move into `output.js` (no `resource://` imports) so they
   run under plain `gjs`. `UsagebarCli` reads only two string settings, so tests
   inject a fake `settings` object and stub binaries — no GSettings schema or
   running shell needed. The St-widget wiring in `extension.js` stays shell-only
   and is covered by the live smoke (task 3.3). Gated by `make gnome-test`.

## Risks / Trade-offs

- **Insta snapshot churn.** `tests/anthropic_e2e.rs` JSON snapshots gain a
  `vendor` key; regenerate with `cargo insta accept`. Expected, not a defect.
- **Shared-contract change.** Adding a key to the widget JSON is additive, but
  it is still the contract Waybar shares — it must follow the release checklist
  and ship as a version bump. Mitigation: the key is purely additive and
  documented as ignorable.
- **Error states lack `vendor`.** Accepted: the icon is hidden on `⚠` anyway.
- **Regex fallback lingers.** The text/tooltip heuristic stays as dead-weight
  until a future release can assume a binary floor. Cheap to keep; removable
  later.
