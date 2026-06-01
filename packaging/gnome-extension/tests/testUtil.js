// Minimal test harness for the gjs unit tests — no external framework.
// Run a file with `gjs -m <file>`; it prints results and exits non-zero on
// any failure (so `make gnome-test` / CI can gate on it).

import GLib from 'gi://GLib';

let _failures = 0;
let _count = 0;

export function test(name, fn) {
    _count++;
    try {
        fn();
        print(`  ok   ${name}`);
    } catch (e) {
        _failures++;
        printerr(`  FAIL ${name}: ${e.message ?? e}`);
    }
}

export function assert(cond, msg) {
    if (!cond)
        throw new Error(msg || 'assertion failed');
}

export function assertEq(actual, expected, msg) {
    if (actual !== expected) {
        throw new Error(
            `${msg || 'assertEq'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
        );
    }
}

// Drive a Promise to completion from synchronous test code by running a
// GLib main loop until it settles. Returns the resolved value or throws the
// rejection. Works for both async (subprocess) and synchronously-settled
// promises because gjs drains the microtask queue when the loop runs.
export function drive(promise) {
    const loop = new GLib.MainLoop(null, false);
    let value;
    let error;
    let rejected = false;
    promise.then(
        (v) => {
            value = v;
            loop.quit();
        },
        (e) => {
            error = e;
            rejected = true;
            loop.quit();
        }
    );
    loop.run();
    if (rejected)
        throw error;
    return value;
}

export function summary(label) {
    if (_failures > 0) {
        printerr(`\n${label}: ${_failures} of ${_count} FAILED`);
        return 1;
    }
    print(`\n${label}: ${_count} passed`);
    return 0;
}
