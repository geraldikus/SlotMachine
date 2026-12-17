# Candidate Format and Evaluation Tool

## Candidate: a JSON file

```json
{
  "id": "candidate-03",
  "basedOn": "strips-v4",
  "reelStrips": [
    ["red-cherry", "raspberry", "...24 symbols..."],
    ["...24..."],
    ["...24..."],
    ["...24..."]
  ],
  "paytable": {
    "strawberry":        { "3": 5, "4": 20 },
    "red-cherry":        { "3": 3, "4": 10 },
    "raspberry":         { "3": 2, "4": 8 },
    "black-cherry":      { "3": 3, "4": 10 },
    "black-berry-dark":  { "3": 2, "4": 6 },
    "black-berry-light": { "3": 2, "4": 6 }
  },
  "changes": [
    "Reel 2, position 17: strawberry → raspberry",
    "raspberry ×4: 8 → 7"
  ],
  "rationale": "Briefly: why these changes should move the metrics in the right direction."
}
```

All candidates from one run live in `math-lab/runs/<run-id>/`.
In `changes`, reels are numbered from 1 (as in the brief) and strip positions from 0 (as in the arrays).
The tool reads `id`, `reelStrips` and `paytable`; `basedOn`, `changes` and `rationale` are for the Critic and for humans.

## Tool: `npm run -s math:evaluate`

```bash
npm run -s math:evaluate -- math-lab/runs/<run-id>/candidate-03.json
npm run -s math:evaluate -- --baseline        # the current strips-v4
```

`-s` keeps npm from printing its own header, so stdout is pure JSON.

The tool is plain TypeScript with no LLM involved (`math-lab/tools/evaluate.ts`, logic in `evaluateCore.ts`).
It enumerates all 24⁴ = 331,776 stop combinations and scores each one with the same `evaluateWin`
from the shared `slotMath.ts` that the game uses, so the metrics are **exact**. A run takes under a second.

### Output (JSON on stdout)

Real output for `--baseline`:

```json
{
  "id": "strips-v4",
  "valid": true,
  "violations": [],
  "rtp": 1.281141,
  "hitRate": 0.345781,
  "maxWinMultiplier": 31,
  "rtpBySymbol": {
    "strawberry": 0.013744, "red-cherry": 0.559028, "raspberry": 0.494466,
    "black-cherry": 0.025391, "black-berry-dark": 0.096209, "black-berry-light": 0.092303
  },
  "winDistribution": { "0": 0.654219, "(0,2]": 0.169268, "(2,5]": 0.124412, "(5,10)": 0.024284, ">=10": 0.027817 },
  "fullColumnReels": [1, 4],
  "symbolCounts": {
    "strawberry": [1, 2, 2, 2], "red-cherry": [7, 7, 8, 6], "raspberry": [7, 9, 7, 7],
    "black-cherry": [3, 2, 3, 3], "black-berry-dark": [2, 2, 2, 5], "black-berry-light": [4, 2, 2, 1]
  },
  "diffFromBaseline": { "stripCellsChanged": 0, "paytableValuesChanged": 0 }
}
```

| Field | Meaning |
| --- | --- |
| `valid`, `violations` | Hard constraints 1–7 from `brief.md`. Each violation starts with its code (`C1:` … `C7:`). The targets (constraint 8) are compared by the agent. |
| `rtp`, `hitRate` | Fractions: 1.281141 = 128.11%. |
| `maxWinMultiplier` | The maximum win per spin, in bets. |
| `rtpBySymbol` | Each symbol's share of the RTP. The values add up to `rtp`. |
| `winDistribution` | Share of spins by win size, in bets. `"0"` = 1 − hit rate. |
| `fullColumnReels` | Reels (1-based) that have a run of 3 identical symbols. |
| `symbolCounts` | Count of each symbol on reels 1–4. |
| `diffFromBaseline` | How many strip cells and paytable values differ from `strips-v4`. |

If the strips are structurally broken (constraint 1), the tool does not enumerate: metrics are `null` and `valid` is `false`.

### Exit codes

- `0`: a report was printed, whether the candidate is valid or not.
- `1`: the input could not be read (missing file, invalid JSON, wrong arguments). The error goes to stderr.
