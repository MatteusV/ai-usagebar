#!/usr/bin/env bash
# Install the AI Usagebar GNOME Shell extension for the current user.
#
# Compiles the GSettings schema, symlinks the extension into
# ~/.local/share/gnome-shell/extensions/<uuid>, and prints next steps.
# Idempotent: re-run after editing the extension to recompile the schema.
set -euo pipefail

UUID="ai-usagebar@akitaonrails.github.io"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/$UUID" && pwd)"
DEST_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"

echo "==> Compiling GSettings schema"
glib-compile-schemas "$SRC_DIR/schemas"

echo "==> Linking extension into $DEST_DIR"
mkdir -p "$(dirname "$DEST_DIR")"
# Replace any existing install (symlink or directory) with a fresh symlink.
rm -rf "$DEST_DIR"
ln -s "$SRC_DIR" "$DEST_DIR"

echo
echo "Installed $UUID (symlinked to the repo, so edits are live)."
echo
echo "Next steps:"
echo "  1. Log out and back in   (Wayland can't reload the shell in place)."
echo "  2. Enable it:            gnome-extensions enable $UUID"
echo "  3. Open preferences:     gnome-extensions prefs $UUID"
echo
echo "Test without logging out (nested shell):"
echo "  dbus-run-session -- gnome-shell --nested --wayland"
echo "  then in that session:    gnome-extensions enable $UUID"
echo
echo "Requires the ai-usagebar CLI on PATH (cargo install / AUR / make install)."
echo "If it lives in ~/.local/bin and the panel shows ⚠, set the full path in prefs."
