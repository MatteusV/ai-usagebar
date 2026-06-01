PREFIX ?= /usr/local

.PHONY: build install uninstall test smoke clippy fmt clean gnome-install gnome-uninstall gnome-test

GNOME_UUID := ai-usagebar@akitaonrails.github.io
GNOME_EXT_DIR := $(HOME)/.local/share/gnome-shell/extensions/$(GNOME_UUID)

build:
	cargo build --release

install: build
	install -Dm755 target/release/ai-usagebar     $(DESTDIR)$(PREFIX)/bin/ai-usagebar
	install -Dm755 target/release/ai-usagebar-tui $(DESTDIR)$(PREFIX)/bin/ai-usagebar-tui
	install -Dm644 config.example.toml            $(DESTDIR)$(PREFIX)/share/ai-usagebar/config.example.toml
	install -Dm644 README.md                      $(DESTDIR)$(PREFIX)/share/doc/ai-usagebar/README.md
	install -Dm644 LICENSE                        $(DESTDIR)$(PREFIX)/share/licenses/ai-usagebar/LICENSE

uninstall:
	rm -f $(DESTDIR)$(PREFIX)/bin/ai-usagebar
	rm -f $(DESTDIR)$(PREFIX)/bin/ai-usagebar-tui
	rm -rf $(DESTDIR)$(PREFIX)/share/ai-usagebar
	rm -rf $(DESTDIR)$(PREFIX)/share/doc/ai-usagebar
	rm -rf $(DESTDIR)$(PREFIX)/share/licenses/ai-usagebar

test:
	cargo test

smoke:
	@echo "Running live API smoke tests (requires creds in shell env)..."
	cargo test --test live -- --ignored --nocapture

clippy:
	cargo clippy --all-targets -- -D warnings

fmt:
	cargo fmt

clean:
	cargo clean

# --- GNOME Shell extension (per-user) ---------------------------------------
gnome-install:
	@bash packaging/gnome-extension/install.sh

gnome-uninstall:
	-gnome-extensions disable $(GNOME_UUID) 2>/dev/null || true
	rm -rf $(GNOME_EXT_DIR)
	@echo "Removed $(GNOME_UUID)."

# Unit-test the extension's pure logic + CLI module under plain gjs (no shell).
gnome-test:
	@echo "==> gjs unit tests (output.js + usagebarCli.js)"
	gjs -m packaging/gnome-extension/tests/output.test.js
	gjs -m packaging/gnome-extension/tests/usagebarCli.test.js
