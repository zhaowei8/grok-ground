# Changelog

All notable changes to this project are documented in this file.

## 0.1.0 — 2026-12-07

### Added

- Initial release: grounded ask over `@grok/sdk` Responses API with JSON Schema structured output
- Claim↔citation alignment (`alignClaims`) and `grok-ground check` exit-code gate
- Optional server-side `web_search` via `@grok/sdk/tools`
- Merge of Responses API `url_citation` annotations into the citation pool
- Fake client + fixture examples (`examples/pass`, `examples/fail`) for offline CI
- Optional live smoke behind `GROK_GROUND_LIVE=1`
