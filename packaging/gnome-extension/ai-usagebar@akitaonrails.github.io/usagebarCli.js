// CLI access for the AI Usagebar extension.
//
// Owns everything about talking to the `ai-usagebar` binary: locating it,
// spawning it, cancellation, JSON parsing, and error classification. The
// indicator is a pure caller and never touches Gio.Subprocess directly.

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const SUBPROCESS_FLAGS =
    Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE;

// Codes attached to rejected fetches so the caller can choose a message
// without parsing strings.
export const CliError = {
    NOT_FOUND: 'NOT_FOUND',
    SPAWN: 'SPAWN',
    BAD_JSON: 'BAD_JSON',
    BAD_SHAPE: 'BAD_SHAPE',
};

export class UsagebarCli {
    constructor(settings) {
        this._settings = settings;
        this._cancellable = new Gio.Cancellable();
    }

    destroy() {
        if (this._cancellable) {
            this._cancellable.cancel();
            this._cancellable = null;
        }
        this._settings = null;
    }

    // Resolve a binary: the configured path first (for the main binary), then
    // PATH, then a few common user/system locations. Returns an absolute path
    // or null.
    resolveBin(name) {
        if (name === 'ai-usagebar') {
            const configured = this._settings.get_string('binary-path');
            if (configured) {
                if (configured.includes('/')) {
                    return GLib.file_test(configured, GLib.FileTest.IS_EXECUTABLE)
                        ? configured
                        : null;
                }
                name = configured; // bare name → resolve below
            }
        }
        const found = GLib.find_program_in_path(name);
        if (found)
            return found;
        const home = GLib.get_home_dir();
        for (const cand of [
            GLib.build_filenamev([home, '.local', 'bin', name]),
            `/usr/local/bin/${name}`,
            `/usr/bin/${name}`,
        ]) {
            if (GLib.file_test(cand, GLib.FileTest.IS_EXECUTABLE))
                return cand;
        }
        return null;
    }

    // Run `ai-usagebar --json --format <format>` and resolve the parsed object
    // ({text, tooltip, class, vendor?}). Resolves null when the call was
    // cancelled (e.g. during teardown). Rejects with an Error whose `.code` is
    // one of CliError for hard failures.
    fetchAsync(format) {
        return new Promise((resolve, reject) => {
            const bin = this.resolveBin('ai-usagebar');
            if (!bin) {
                reject(_err(CliError.NOT_FOUND, 'ai-usagebar binary not found'));
                return;
            }
            let proc;
            try {
                proc = Gio.Subprocess.new(
                    [bin, '--json', '--format', format],
                    SUBPROCESS_FLAGS
                );
            } catch (e) {
                reject(_err(CliError.SPAWN, `${e}`));
                return;
            }
            proc.communicate_utf8_async(null, this._cancellable, (p, res) => {
                let stdout;
                try {
                    [, stdout] = p.communicate_utf8_finish(res);
                } catch (e) {
                    if (e?.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED)) {
                        resolve(null);
                        return;
                    }
                    reject(_err(CliError.SPAWN, `${e}`));
                    return;
                }
                let data;
                try {
                    data = JSON.parse(stdout);
                } catch (_e) {
                    reject(_err(CliError.BAD_JSON, 'ai-usagebar produced invalid JSON'));
                    return;
                }
                if (!data || typeof data.text !== 'string') {
                    reject(_err(CliError.BAD_SHAPE, 'unexpected JSON shape from ai-usagebar'));
                    return;
                }
                resolve(data);
            });
        });
    }

    // Run `ai-usagebar --cycle-next|--cycle-prev`. Resolves when the process
    // exits; the persisted active vendor is bumped as a side effect. Best
    // effort — missing binary, spawn failure, and cancellation all resolve
    // quietly so the caller can simply refresh afterwards.
    cycleAsync(flag) {
        return new Promise((resolve) => {
            const bin = this.resolveBin('ai-usagebar');
            if (!bin) {
                resolve();
                return;
            }
            let proc;
            try {
                proc = Gio.Subprocess.new([bin, flag], SUBPROCESS_FLAGS);
            } catch (_e) {
                resolve();
                return;
            }
            proc.communicate_utf8_async(null, this._cancellable, (p, res) => {
                try {
                    p.communicate_utf8_finish(res);
                } catch (_e) {
                    // best effort — ignore
                }
                resolve();
            });
        });
    }

    // Build the argv to launch the TUI in a terminal. `tui` is the resolved
    // ai-usagebar-tui path. Honors the `terminal-command` setting, else
    // autodetects a known terminal. Returns argv, or null if none was found.
    terminalArgv(tui) {
        const custom = this._settings.get_string('terminal-command').trim();
        if (custom) {
            try {
                const [ok, parsed] = GLib.shell_parse_argv(custom);
                if (ok && parsed.length)
                    return [...parsed, tui];
            } catch (_e) {
                // fall through to autodetect
            }
        }
        const candidates = [
            ['ptyxis', ['ptyxis', '--', tui]],
            ['kgx', ['kgx', '-e', tui]],
            ['gnome-terminal', ['gnome-terminal', '--', tui]],
            ['konsole', ['konsole', '-e', tui]],
            ['alacritty', ['alacritty', '-e', tui]],
            ['foot', ['foot', tui]],
            ['xterm', ['xterm', '-e', tui]],
        ];
        for (const [prog, argv] of candidates) {
            if (GLib.find_program_in_path(prog))
                return argv;
        }
        return null;
    }
}

function _err(code, msg) {
    const e = new Error(msg);
    e.code = code;
    return e;
}
