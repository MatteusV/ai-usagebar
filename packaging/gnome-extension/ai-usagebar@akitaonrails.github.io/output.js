// Pure helpers for interpreting the CLI's rendered `--json` output. These
// import nothing from the GNOME Shell, so they load and unit-test under plain
// gjs (see packaging/gnome-extension/tests/output.test.js).

// Private Use Area ranges where Nerd Font / Material Design icons live.
export const PUA_RE =
    /[\u{E000}-\u{F8FF}\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]/gu;

// Resolve the active vendor slug from a parsed `--json` object. Prefers the
// structured `vendor` field; falls back to scraping the rendered text/tooltip
// for older binaries that don't emit it. Returns a slug or null.
export function detectVendor(data) {
    if (data && typeof data.vendor === 'string' && data.vendor)
        return data.vendor;
    const text = data && typeof data.text === 'string' ? data.text : '';
    const tip = data && typeof data.tooltip === 'string' ? data.tooltip : '';
    if (/\bcld\b/.test(text) || /Claude/i.test(tip))
        return 'anthropic';
    if (/\bgpt\b/.test(text) || /ChatGPT|Codex|OpenAI/i.test(tip))
        return 'openai';
    if (/\bzai\b/.test(text) || /GLM|Z\.?AI/i.test(tip))
        return 'zai';
    if (/\bopr\b/.test(text) || /OpenRouter/i.test(tip))
        return 'openrouter';
    return null;
}

// Replace Nerd Font / MDI glyphs (PUA codepoints) with a single space so the
// box-drawing borders stay aligned on systems without a Nerd Font installed.
export function stripNerdGlyphs(markup) {
    return markup.replace(PUA_RE, ' ');
}
