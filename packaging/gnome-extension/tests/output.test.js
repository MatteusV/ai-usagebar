// Unit tests for the pure output helpers (detectVendor / stripNerdGlyphs).

import System from 'system';

import {detectVendor, stripNerdGlyphs} from '../ai-usagebar@akitaonrails.github.io/output.js';
import {test, assert, assertEq, summary} from './testUtil.js';

test('detectVendor prefers the structured vendor field over text', () => {
    // Structured field must win even if the text would match another vendor.
    assertEq(detectVendor({vendor: 'openai', text: 'cld 5%', tooltip: 'Claude'}), 'openai');
});

test('detectVendor falls back to the bar-text token', () => {
    assertEq(detectVendor({text: 'cld 5%', tooltip: ''}), 'anthropic');
    assertEq(detectVendor({text: 'gpt 5%', tooltip: ''}), 'openai');
    assertEq(detectVendor({text: 'zai 5%', tooltip: ''}), 'zai');
    assertEq(detectVendor({text: 'opr 5%', tooltip: ''}), 'openrouter');
});

test('detectVendor falls back to the tooltip plan name', () => {
    assertEq(detectVendor({text: '5%', tooltip: 'Claude Max 5x'}), 'anthropic');
    assertEq(detectVendor({text: '5%', tooltip: 'ChatGPT Plus'}), 'openai');
    assertEq(detectVendor({text: '5%', tooltip: 'GLM-4.6'}), 'zai');
    assertEq(detectVendor({text: '5%', tooltip: 'OpenRouter credits'}), 'openrouter');
});

test('detectVendor returns null when nothing matches', () => {
    assertEq(detectVendor({text: '42%', tooltip: 'no vendor here'}), null);
});

test('detectVendor tolerates missing or null data', () => {
    assertEq(detectVendor({}), null);
    assertEq(detectVendor(null), null);
    assertEq(detectVendor({vendor: ''}), null); // empty slug is not a match
});

test('stripNerdGlyphs replaces PUA glyphs with a space', () => {
    assertEq(stripNerdGlyphs('a\u{E000}b'), 'a b');    // BMP Private Use Area
    assertEq(stripNerdGlyphs('x\u{F0001}y'), 'x y');   // Supplementary PUA-A
});

test('stripNerdGlyphs leaves ordinary text untouched', () => {
    assertEq(stripNerdGlyphs('hello 42% \u{00B7} 1h 30m'), 'hello 42% \u{00B7} 1h 30m');
});

System.exit(summary('output.test'));
