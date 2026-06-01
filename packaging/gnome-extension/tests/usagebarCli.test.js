// Unit tests for the UsagebarCli module: binary resolution, terminal argv,
// and the async fetch/cycle error classification. Uses a fake `settings`
// object (UsagebarCli only reads two string keys) and throwaway stub scripts
// standing in for the real `ai-usagebar` binary.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import System from 'system';

import {UsagebarCli, CliError} from '../ai-usagebar@akitaonrails.github.io/usagebarCli.js';
import {test, assert, assertEq, drive, summary} from './testUtil.js';

const TMP = GLib.dir_make_tmp('aiusagebar-test-XXXXXX');

function stub(name, body) {
    const path = GLib.build_filenamev([TMP, name]);
    GLib.file_set_contents(path, new TextEncoder().encode(`#!/bin/sh\n${body}\n`));
    Gio.File.new_for_path(path).set_attribute_uint32(
        'unix::mode', 0o755, Gio.FileQueryInfoFlags.NONE, null);
    return path;
}

function fakeSettings(map) {
    return {get_string: (k) => (k in map ? map[k] : '')};
}

const goodStub = stub('good', `echo '{"text":"x","tooltip":"t","class":"low","vendor":"openai"}'`);
const badJsonStub = stub('badjson', `echo 'not json at all'`);
const badShapeStub = stub('badshape', `echo '{"class":"low"}'`);

// ---- resolveBin -----------------------------------------------------------

test('resolveBin: configured absolute executable path is returned', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': goodStub}));
    assertEq(cli.resolveBin('ai-usagebar'), goodStub);
});

test('resolveBin: configured nonexistent path returns null', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': '/no/such/path/ai-usagebar'}));
    assertEq(cli.resolveBin('ai-usagebar'), null);
});

test('resolveBin: bare configured name resolves via PATH', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': 'sh'}));
    assert(cli.resolveBin('ai-usagebar'), 'sh should resolve on PATH');
});

test('resolveBin: unknown bare name returns null', () => {
    const cli = new UsagebarCli(fakeSettings({}));
    assertEq(cli.resolveBin('zzz-nonexistent-binary-xyz-123'), null);
});

// ---- terminalArgv ---------------------------------------------------------

test('terminalArgv: custom command is parsed and the tui path appended', () => {
    const cli = new UsagebarCli(fakeSettings({'terminal-command': 'gnome-terminal --'}));
    const argv = cli.terminalArgv('/path/to/tui');
    assertEq(JSON.stringify(argv), JSON.stringify(['gnome-terminal', '--', '/path/to/tui']));
});

// ---- fetchAsync -----------------------------------------------------------

test('fetchAsync: valid JSON resolves to the parsed object', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': goodStub}));
    const data = drive(cli.fetchAsync('{session_pct}%'));
    assertEq(data.text, 'x');
    assertEq(data.vendor, 'openai');
});

test('fetchAsync: invalid JSON rejects with BAD_JSON', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': badJsonStub}));
    let code = null;
    try { drive(cli.fetchAsync('x')); } catch (e) { code = e.code; }
    assertEq(code, CliError.BAD_JSON);
});

test('fetchAsync: missing text field rejects with BAD_SHAPE', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': badShapeStub}));
    let code = null;
    try { drive(cli.fetchAsync('x')); } catch (e) { code = e.code; }
    assertEq(code, CliError.BAD_SHAPE);
});

test('fetchAsync: missing binary rejects with NOT_FOUND', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': '/no/such/path/ai-usagebar'}));
    let code = null;
    try { drive(cli.fetchAsync('x')); } catch (e) { code = e.code; }
    assertEq(code, CliError.NOT_FOUND);
});

test('fetchAsync: a pre-cancelled run resolves to null (ignored)', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': goodStub}));
    cli._cancellable.cancel();
    assertEq(drive(cli.fetchAsync('x')), null);
});

// ---- cycleAsync -----------------------------------------------------------

test('cycleAsync: resolves with a valid binary', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': goodStub}));
    drive(cli.cycleAsync('--cycle-next'));
    assert(true, 'cycleAsync resolved');
});

test('cycleAsync: resolves quietly when the binary is missing', () => {
    const cli = new UsagebarCli(fakeSettings({'binary-path': '/no/such/path/ai-usagebar'}));
    drive(cli.cycleAsync('--cycle-next'));
    assert(true, 'cycleAsync resolved');
});

// cleanup the temp stubs
GLib.spawn_command_line_async(`rm -rf ${TMP}`);

System.exit(summary('usagebarCli.test'));
