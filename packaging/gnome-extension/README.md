# ai-usagebar — GNOME Shell extension

A top-bar indicator for GNOME Shell that mirrors the Waybar widget. It does
**not** reimplement any of the usage logic — it runs the `ai-usagebar` CLI and
displays its output, so all four vendors, the pacing math, OAuth refresh, and
caching behave exactly as they do under Waybar.

Waybar itself cannot run on GNOME (it needs the `wlr-layer-shell` Wayland
protocol, which Mutter does not implement), so this extension is the GNOME
equivalent of the Waybar module.

## What it does

- **Panel text** — runs `ai-usagebar --json --format <your format>` and drops
  the rendered `text` (with its severity color) into a top-bar label.
- **Popup** — shows the CLI's `tooltip` verbatim in a monospace label, so you
  get the same bordered box with progress bars and pacing.
- **Scroll to cycle** — scroll up/down over the indicator runs
  `--cycle-next` / `--cycle-prev`, cycling the active vendor (single-indicator
  mode, matching the Waybar "scroll-to-cycle" recommendation).
- **Menu actions** — Refresh now · Open full TUI (spawns a terminal running
  `ai-usagebar-tui`) · Preferences.

## Requirements

- GNOME Shell 46–49 (tested on 49 / Ubuntu Wayland).
- The `ai-usagebar` and `ai-usagebar-tui` binaries installed. Build with
  `cargo build --release && sudo make install`, or install from the AUR, or
  drop the release binaries on your `PATH`.

## Install

```bash
cd packaging/gnome-extension
./install.sh
# log out and back in (Wayland), then:
gnome-extensions enable ai-usagebar@akitaonrails.github.io
```

Or via the Makefile target from the repo root:

```bash
make gnome-install
```

`install.sh` symlinks the extension into
`~/.local/share/gnome-shell/extensions/`, so editing the files in the repo and
recompiling the schema is enough to iterate (followed by a re-login on Wayland,
or a nested-shell test).

## Settings (`gnome-extensions prefs ai-usagebar@akitaonrails.github.io`)

| Setting | Default | Notes |
|---|---|---|
| Binary path or name | `ai-usagebar` | Resolved from PATH, `~/.local/bin`, `/usr/local/bin`, `/usr/bin`; or an absolute path. |
| Bar text format | `{session_pct}% · {session_reset}` | Same `{placeholders}` as the Waybar widget. The vendor logo indicates the active vendor; add `{vendor_short}` back if you also want the 3-letter code. |
| Terminal command | _(empty)_ | Empty = autodetect (ptyxis/kgx/gnome-terminal/konsole/alacritty/foot/xterm). Set e.g. `gnome-terminal --` to force one. |
| Refresh interval (s) | `300` | The CLI caches for 60s; 300s matches Waybar guidance for the rate-limited endpoints. |
| Hide Nerd Font icons | `on` | The CLI tooltip uses Nerd Font glyphs; without a Nerd Font they render as tofu. On = replace them with spaces (alignment preserved). Turn off if you have a Nerd Font. |

## Testing without logging out

On Wayland you can't restart the running shell. To test changes in a throwaway
nested session:

```bash
dbus-run-session -- gnome-shell --nested --wayland
# in the nested window:
gnome-extensions enable ai-usagebar@akitaonrails.github.io
```

Watch logs with:

```bash
journalctl --user -f -o cat /usr/bin/gnome-shell
```

## Uninstall

```bash
gnome-extensions disable ai-usagebar@akitaonrails.github.io
rm ~/.local/share/gnome-shell/extensions/ai-usagebar@akitaonrails.github.io
# or: make gnome-uninstall
```
