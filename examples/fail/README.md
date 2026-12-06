# Failing example

`packet.json` deliberately leaves claims uncovered:

- `claim-2` has an empty `citationIds` list
- `claim-3` references an unknown citation id

```bash
npx grok-ground check examples/fail/packet.json
# exit 1
```
