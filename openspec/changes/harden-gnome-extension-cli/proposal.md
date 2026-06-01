## Why

The GNOME Shell extension is meant to be a thin front-end over the `ai-usagebar`
CLI, but it leaks across the CLI seam in two ways:

1. **It reverse-engineers presentation to recover data.** The widget JSON
   contract (`WaybarOutput` in `src/waybar.rs`) exposes only
   `{text, tooltip, class}` — all presentation. The extension recovers the
   active vendor by regex-scraping that rendered text/tooltip
   (`_detectVendor`), even though the CLI knows the vendor authoritatively at
   render time (`VendorId`, whose `.slug()` already equals the extension's
   `icons/<vendor>.svg` filenames). Worse: the default `format` dropped
   `{vendor_short}`, so the text branch never matches and the logo now hangs
   entirely on a tooltip plan-name regex — it silently breaks if the user
   customizes `format` or the tooltip wording changes.

2. **CLI invocation is duplicated.** How to run the binary — resolution,
   subprocess flags, pipes, cancellation, JSON parsing — is smeared across
   `_refresh`, `_cycle`, and `_openTui` (`_resolveBin` 3×, the
   spawn+communicate dance 2×). There is no single place that owns "talk to
   the binary."

## What Changes

- Add a machine-readable `vendor` field to the widget JSON output, set to the
  active vendor's stable slug (`anthropic`/`openai`/`zai`/`openrouter`).
  Additive and backward-compatible: Waybar reads only `text`/`tooltip`/`class`
  and ignores unknown keys.
- The extension resolves the panel logo from `data.vendor`, falling back to the
  existing text/tooltip heuristic only when the field is absent (older binary).
- Consolidate the extension's CLI access into a single `UsagebarCli` module
  (resolve + run + parse + cancellation), so the indicator no longer touches
  `Gio.Subprocess` directly.

## Capabilities

### New Capabilities
- `widget-output`: the machine-readable JSON contract the widget emits for bar
  front-ends (Waybar, the GNOME extension).
- `gnome-extension`: the GNOME Shell top-bar indicator that drives the CLI.

### Modified Capabilities
<!-- None — openspec/specs/ is empty; both capabilities are introduced here. -->

## Impact

- **Rust:** `src/waybar.rs` (add field + serde + `Default`), `src/widget/run.rs`
  (stamp vendor in `build_output`), the 7 `WaybarOutput` construction sites
  (`render.rs`, `openai/zai/openrouter` `vendor.rs`, `error()`, `loading()`,
  unit test). `tests/anthropic_e2e.rs` insta snapshots regenerate.
- **Extension:** `extension.js` (`_detectVendor` reads the field; new
  `usagebarCli.js`), `README.md` default-format row fix.
- **Contract:** the shared widget JSON gains a key — additive, Waybar
  unaffected. Triggers the release checklist in `CLAUDE.md` (version bump,
  CHANGELOG, both PKGBUILDs) because the output is user-visible.
