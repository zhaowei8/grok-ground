# Contributing

Thanks for helping improve `grok-ground`.

## Setup

- Node.js 22.13+
- `npm install`
- `npm test` and `npm run typecheck` must pass before a PR

## Scope

Keep the project small:

- Prefer extending alignment / check rules over adding frameworks
- Match official `@grok/sdk` shapes; do not invent SDK methods
- Tests for new behavior should pass with no API key
- Live calls belong behind `GROK_GROUND_LIVE=1` only

## Style

- TypeScript strict, ESM, no default exports in library modules
- Useful error messages with stable `code` strings on `GrokGroundError`
- Do not commit secrets, `.env` files, or personal data

## Pull requests

1. Add or update tests
2. Update `CHANGELOG.md` under Unreleased
3. Keep the README example accurate
