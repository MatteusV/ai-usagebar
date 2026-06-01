// Preferences UI for the AI Usagebar extension (libadwaita).

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';

import {
    ExtensionPreferences,
    gettext as _,
} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class AiUsagebarPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: _('General'),
            icon_name: 'preferences-system-symbolic',
        });

        const group = new Adw.PreferencesGroup({
            title: _('ai-usagebar integration'),
            description: _('This extension drives the ai-usagebar CLI. Install it first (cargo, AUR, or make install).'),
        });
        page.add(group);

        // Binary path.
        const binRow = new Adw.EntryRow({
            title: _('Binary path or name'),
        });
        settings.bind('binary-path', binRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        group.add(binRow);

        // Format string.
        const fmtRow = new Adw.EntryRow({
            title: _('Bar text format'),
        });
        settings.bind('format', fmtRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        group.add(fmtRow);

        // Terminal command.
        const termRow = new Adw.EntryRow({
            title: _('Terminal command (empty = autodetect)'),
        });
        settings.bind('terminal-command', termRow, 'text', Gio.SettingsBindFlags.DEFAULT);
        group.add(termRow);

        const behaviorGroup = new Adw.PreferencesGroup({
            title: _('Behavior'),
        });
        page.add(behaviorGroup);

        // Poll interval.
        const intervalRow = new Adw.SpinRow({
            title: _('Refresh interval (seconds)'),
            subtitle: _('300 recommended — endpoints rate-limit below ~300s'),
            adjustment: new Gtk.Adjustment({
                lower: 15,
                upper: 3600,
                step_increment: 15,
                page_increment: 60,
            }),
        });
        settings.bind('poll-interval', intervalRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        behaviorGroup.add(intervalRow);

        // Show vendor logo.
        const iconRow = new Adw.SwitchRow({
            title: _('Show vendor logo in the panel'),
            subtitle: _('Per-vendor icon to the left of the text; follows the active vendor while cycling.'),
        });
        settings.bind('show-vendor-icon', iconRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behaviorGroup.add(iconRow);

        // Hide Nerd icons.
        const nerdRow = new Adw.SwitchRow({
            title: _('Hide Nerd Font icons in the popup'),
            subtitle: _('Replaces icon glyphs with spaces. Turn off if you have a Nerd Font installed.'),
        });
        settings.bind('hide-nerd-icons', nerdRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        behaviorGroup.add(nerdRow);

        window.add(page);
    }
}
