## ADDED Requirements

### Requirement: Vendor logo from structured data
The extension SHALL resolve the panel vendor logo from the JSON `vendor` field,
falling back to text/tooltip heuristics only when the field is absent.

#### Scenario: Field present drives the logo
- **WHEN** the CLI `--json` output includes a `vendor` slug
- **THEN** the extension displays `icons/<vendor>.svg` for that vendor

#### Scenario: Field absent falls back to heuristics
- **WHEN** the `vendor` field is absent from the output (older binary)
- **THEN** the extension falls back to detecting the vendor from the bar text and tooltip

#### Scenario: Logo follows cycling
- **WHEN** the user scroll-cycles the active vendor
- **THEN** the next refresh's `vendor` drives the displayed logo

### Requirement: Single CLI access module
The extension SHALL route every `ai-usagebar` invocation — fetch, cycle, binary
resolution, and TUI launch — through one module that owns binary resolution,
subprocess execution, cancellation, and JSON parsing.

#### Scenario: Refresh fetches through the module
- **WHEN** the panel refreshes
- **THEN** it calls the module's fetch operation and receives parsed `{text, tooltip, class, vendor}` without itself constructing a subprocess

#### Scenario: Scroll cycles through the module
- **WHEN** the user scrolls over the indicator
- **THEN** it calls the module's cycle operation and then refreshes

#### Scenario: Binary not found is reported
- **WHEN** the binary cannot be resolved
- **THEN** the module reports a not-found condition that the indicator renders as the `⚠` fallback
