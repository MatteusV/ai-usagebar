## ADDED Requirements

### Requirement: Machine-readable active vendor
The widget JSON output SHALL include a `vendor` field identifying the active
vendor as a stable lowercase slug (`anthropic`, `openai`, `zai`, or
`openrouter`) whenever a vendor has been resolved.

#### Scenario: Vendor resolved on a normal render
- **WHEN** the widget renders a resolved vendor's usage (success or transient loading)
- **THEN** the emitted JSON includes `"vendor"` set to that vendor's slug

#### Scenario: Slug matches the canonical id
- **WHEN** the `vendor` field is present
- **THEN** its value equals `VendorId::slug()` and the lowercase serde form of the same `VendorId`

#### Scenario: Hard-error fallback may omit vendor
- **WHEN** the widget emits the `⚠` fallback for a hard error without a resolved vendor
- **THEN** the `vendor` field MAY be omitted from the JSON

#### Scenario: Additive for existing consumers
- **WHEN** a Waybar consumer parses the JSON
- **THEN** the added field does not change how `text`, `tooltip`, and `class` are read
