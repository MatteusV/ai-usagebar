## 1. Vendor identity in the widget JSON (Rust)

- [x] 1.1 Add `vendor: Option<VendorId>` to `WaybarOutput` (`src/waybar.rs`) with `#[serde(skip_serializing_if = "Option::is_none")]`; derive `Default` and mark a default `Class` variant.
- [x] 1.2 Update the 7 construction sites to `..Default::default()`: `render.rs:51`, `openai/vendor.rs:153`, `zai/vendor.rs:109`, `openrouter/vendor.rs:103`, `waybar.rs` `error()`, `waybar.rs` `loading()`, `waybar.rs:91` test.
- [x] 1.3 Stamp `out.vendor = Some(vendor.to_id())` in `build_output` (`src/widget/run.rs:94`), covering the success and `loading()` paths.
- [x] 1.4 Regenerate `tests/anthropic_e2e.rs` snapshots (`cargo insta accept`) and update the `src/waybar.rs` unit-test literal.
- [x] 1.5 Gate green: `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo machete`.

## 2. Extension reads vendor from JSON

- [x] 2.1 `_detectVendor(data)`: return `data.vendor` when it is a non-empty string; keep the text/tooltip regex as the fallback.
- [x] 2.2 Confirm the logo follows scroll-cycle (the refreshed `--json` after `--cycle-next/prev` carries the new `vendor`).
- [x] 2.3 Fix the `README.md` default-format row to match the gschema (`{session_pct}% · {session_reset}`).

## 3. Consolidate CLI access into UsagebarCli (extension)

- [x] 3.1 Add `usagebarCli.js`: `resolveBin`, `fetchAsync(format)`, `cycleAsync(dir)`, `tuiArgv()`; own the cancellable, subprocess flags, parsing, and error classification.
- [x] 3.2 Rewire `_refresh`, `_cycle`, `_openTui` to call `UsagebarCli`; remove direct `Gio.Subprocess` use and the duplicated `_resolveBin` calls from the indicator.
- [ ] 3.3 Smoke-test in a nested shell: `dbus-run-session -- gnome-shell --nested --wayland`, then enable and watch `journalctl --user -f -o cat /usr/bin/gnome-shell`.

## 4. Release (per CLAUDE.md)

- [x] 4.1 Bump `Cargo.toml` version, add a CHANGELOG entry (Added: `vendor` in widget JSON), bump both PKGBUILDs (`pkgver`, `pkgrel=1`, sha256 → `SKIP`).
- [x] 4.2 Bump the extension `metadata.json` `version-name`.
- [ ] 4.3 Tag, push, await CI, pin real sha256s, regenerate `.SRCINFO`s, push both AUR repos.

## 5. Automated test coverage

- [x] 5.1 Extract `_detectVendor` / `_sanitize` pure logic into `output.js` (no `resource://` deps) so it's unit-testable under plain gjs.
- [x] 5.2 Add `tests/output.test.js` (detectVendor precedence + PUA stripping) and `tests/usagebarCli.test.js` (resolveBin, terminalArgv, fetch error codes, cancel, cycle) using a fake settings object + stub binaries.
- [x] 5.3 Add Rust contract test `tests/gnome_icons.rs`: every `VendorId::slug()` ships a matching `icons/<slug>.svg`.
- [x] 5.4 Add the `make gnome-test` target; gate green (220 Rust tests, 19 gjs tests, clippy clean).
