// AI Usagebar — GNOME Shell top-bar indicator.
//
// This is a thin front-end. All the work (fetching, OAuth refresh, caching,
// pacing math, Pango rendering) is done by the `ai-usagebar` CLI; we just run
// `ai-usagebar --json`, drop its `text` into a panel label, and its `tooltip`
// into a monospace popup. Scroll cycles the active vendor via `--cycle-next`/
// `--cycle-prev`; the popup offers refresh / open-TUI / preferences.
//
// GNOME 45+ ESM extension (tested on GNOME Shell 49 / Ubuntu).

import GObject from 'gi://GObject';
import St from 'gi://St';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {
    Extension,
    gettext as _,
} from 'resource:///org/gnome/shell/extensions/extension.js';

import {UsagebarCli, CliError} from './usagebarCli.js';
import {detectVendor, stripNerdGlyphs} from './output.js';

const Indicator = GObject.registerClass(
class AiUsagebarIndicator extends PanelMenu.Button {
    _init(ext) {
        super._init(0.0, 'AI Usagebar', false);

        this._ext = ext;
        this._settings = ext.getSettings();
        this._cli = new UsagebarCli(this._settings);
        this._timerId = 0;

        // --- Panel: vendor logo + bar text ----------------------------------
        this._box = new St.BoxLayout({
            style_class: 'panel-status-menu-box',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this.add_child(this._box);

        this._icon = new St.Icon({
            style_class: 'system-status-icon',
            icon_size: 16,
            y_align: Clutter.ActorAlign.CENTER,
            visible: false,
        });
        this._box.add_child(this._icon);

        this._label = new St.Label({
            y_align: Clutter.ActorAlign.CENTER,
            text: '…',
        });
        this._label.clutter_text.use_markup = true;
        this._box.add_child(this._label);

        // --- Popup: the rich tooltip box, verbatim, in a monospace label ----
        this._tooltipItem = new PopupMenu.PopupBaseMenuItem({
            reactive: false,
            can_focus: false,
        });
        this._tooltipLabel = new St.Label({text: ''});
        this._tooltipLabel.clutter_text.use_markup = true;
        // Monospace so the CLI's space-padded box borders line up.
        this._tooltipLabel.style = 'font-family: monospace; padding: 4px;';
        this._tooltipItem.add_child(this._tooltipLabel);
        this.menu.addMenuItem(this._tooltipItem);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        const refreshItem = new PopupMenu.PopupMenuItem(_('Refresh now'));
        refreshItem.connect('activate', () => this._refresh());
        this.menu.addMenuItem(refreshItem);

        const tuiItem = new PopupMenu.PopupMenuItem(_('Open full TUI'));
        tuiItem.connect('activate', () => this._openTui());
        this.menu.addMenuItem(tuiItem);

        const prefsItem = new PopupMenu.PopupMenuItem(_('Preferences…'));
        prefsItem.connect('activate', () => this._ext.openPreferences());
        this.menu.addMenuItem(prefsItem);

        // --- Scroll to cycle vendor -----------------------------------------
        this.connect('scroll-event', (_actor, event) => this._onScroll(event));

        // --- React to setting changes ---------------------------------------
        this._settingsChangedId = this._settings.connect('changed', () => {
            this._restartTimer();
            this._refresh();
        });

        this._refresh();
        this._restartTimer();
    }

    // ---- data refresh ------------------------------------------------------

    _refresh() {
        const format = this._settings.get_string('format');
        this._cli
            .fetchAsync(format)
            .then((data) => {
                if (data)
                    this._update(data);
            })
            .catch((e) => this._onFetchError(e));
    }

    _onFetchError(e) {
        switch (e?.code) {
        case CliError.NOT_FOUND:
            this._showError(_('ai-usagebar binary not found — set its path in Preferences'));
            break;
        case CliError.BAD_JSON:
            this._showError(_('ai-usagebar produced invalid JSON'));
            break;
        case CliError.BAD_SHAPE:
            this._showError(_('unexpected JSON shape from ai-usagebar'));
            break;
        default:
            this._showError(`${e?.message ?? e}`);
        }
    }

    _update(data) {
        this._label.clutter_text.set_markup(this._sanitize(data.text));
        const tip = typeof data.tooltip === 'string' ? data.tooltip : '';
        this._tooltipLabel.clutter_text.set_markup(this._sanitize(tip));
        this._tooltipItem.visible = tip.length > 0;
        this._updateIcon(data);
    }

    // Show the active vendor's logo, keyed by the CLI's `vendor` field
    // (see detectVendor in output.js for the fallback path).
    _updateIcon(data) {
        if (!this._settings.get_boolean('show-vendor-icon')) {
            this._icon.visible = false;
            return;
        }
        const vendor = detectVendor(data);
        if (!vendor) {
            this._icon.visible = false;
            return;
        }
        const path = GLib.build_filenamev([this._ext.path, 'icons', `${vendor}.svg`]);
        if (!GLib.file_test(path, GLib.FileTest.EXISTS)) {
            this._icon.visible = false;
            return;
        }
        this._icon.gicon = Gio.icon_new_for_string(path);
        this._icon.visible = true;
    }

    // Replace Nerd Font glyphs with a space (same width → box stays aligned)
    // unless the user opted to keep them.
    _sanitize(markup) {
        return this._settings.get_boolean('hide-nerd-icons')
            ? stripNerdGlyphs(markup)
            : markup;
    }

    _showError(msg) {
        this._icon.visible = false;
        this._label.clutter_text.set_markup('⚠'); // ⚠
        this._tooltipLabel.clutter_text.set_markup(GLib.markup_escape_text(msg, -1));
        this._tooltipItem.visible = true;
    }

    // ---- interactions ------------------------------------------------------

    _onScroll(event) {
        const dir = event.get_scroll_direction();
        if (dir === Clutter.ScrollDirection.UP)
            this._cycle('--cycle-next');
        else if (dir === Clutter.ScrollDirection.DOWN)
            this._cycle('--cycle-prev');
        else
            return Clutter.EVENT_PROPAGATE;
        return Clutter.EVENT_STOP;
    }

    _cycle(flag) {
        // Bumps the persisted active vendor; re-read once it returns so the
        // bar (and its logo) follow the new vendor.
        this._cli.cycleAsync(flag).then(() => this._refresh());
    }

    _openTui() {
        this.menu.close();
        const tui = this._cli.resolveBin('ai-usagebar-tui');
        if (!tui) {
            Main.notify('AI Usagebar', _('ai-usagebar-tui not found'));
            return;
        }
        const argv = this._cli.terminalArgv(tui);
        if (!argv) {
            Main.notify(
                'AI Usagebar',
                _('No terminal found — set a terminal command in Preferences')
            );
            return;
        }
        try {
            Gio.Subprocess.new(argv, Gio.SubprocessFlags.NONE);
        } catch (e) {
            Main.notify('AI Usagebar', `${e}`);
        }
    }

    // ---- timer & teardown --------------------------------------------------

    _restartTimer() {
        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = 0;
        }
        const interval = Math.max(15, this._settings.get_int('poll-interval'));
        this._timerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT,
            interval,
            () => {
                this._refresh();
                return GLib.SOURCE_CONTINUE;
            }
        );
    }

    destroy() {
        if (this._timerId) {
            GLib.Source.remove(this._timerId);
            this._timerId = 0;
        }
        if (this._cli) {
            this._cli.destroy();
            this._cli = null;
        }
        if (this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = 0;
        }
        super.destroy();
    }
});

export default class AiUsagebarExtension extends Extension {
    enable() {
        this._indicator = new Indicator(this);
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        this._indicator?.destroy();
        this._indicator = null;
    }
}
