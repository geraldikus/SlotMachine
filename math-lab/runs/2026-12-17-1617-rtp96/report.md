# Report: run 2026-12-17-1617-rtp96

## Targets

- RTP 96% ± 0.5 pp (95.5–96.5%)
- Hit rate 25–30% (overrides the brief's 30–36%)
- Hard constraints 1–7 and soft criteria from `math-lab/brief.md`

The baseline hit rate (34.58%) is above the band and payouts do not affect hit rate, so the strips had to change.

## Result

**Best candidate:** `math-lab/runs/2026-12-17-1617-rtp96/candidate-01.json`, accepted by the Critic in round 1.

| Metric | Baseline (strips-v4) | Candidate 01 |
| --- | --- | --- |
| RTP | 128.11% | **96.05%** |
| Hit rate | 34.58% | **28.11%** |
| Max win | 31× | 31× |
| Wins ≥ 10× (share of spins) | 2.78% | 1.74% |
| Wins in (5, 10)× | 2.43% | 1.90% |
| Wins in (2, 5]× | 12.44% | 9.22% |
| Wins in (0, 2]× | 16.93% | 15.26% |
| Strip cells changed | — | 6 |
| Paytable values changed | — | 0 |

RTP by symbol (candidate): red-cherry 35.9%, raspberry 33.0%, black-berry-light 11.7%, black-berry-dark 10.3%, black-cherry 3.8%, strawberry 1.4%.

## Changes

Positions are 0-based.

- Reel 2, position 8: red-cherry → black-berry-light
- Reel 2, position 12: raspberry → black-berry-dark
- Reel 2, position 21: raspberry → black-cherry
- Reel 3, position 13: red-cherry → black-berry-light
- Reel 3, position 20: red-cherry → black-berry-light
- Reel 3, position 22: raspberry → black-berry-light

The paytable is untouched. Reels 1 and 4 are untouched, so the full-column runs stay as in `strips-v4`.

## Round history

| Round | Candidate | RTP | Hit rate | Verdict | Main reason |
| --- | --- | --- | --- | --- | --- |
| 1 | candidate-01.json | 96.05% | 28.11% | pass | 6 strip cells on reels 2–3 (red-cherry/raspberry → dark symbols), paytable untouched |

The Designer needed 4 internal iterations. Dropped along the way: 4 edits gave RTP 105.96% and hit rate 30.21% (too high); 6 edits with a different last cell gave 96.64% (just above the band); cutting black-berry-dark ×4 from 6 to 5 only reached 96.59%, so the payout cut was dropped and the last strip edit was changed instead.

## Critic's verdict on the best candidate

Pass. All hard constraints are met; the change is small (6 of 96 cells, no payout changes) and the `changes` list matches the actual diff.
Noted, not blocking:

- Strawberry (1.4%) and black-cherry (3.8%) still contribute little to the RTP, as in the baseline.
- The candidate format did not say whether positions are 0- or 1-based. Fixed after this run: `candidate-format.md` now says 0-based.

Unlike the RTP 110 run, the win distribution keeps its shape: every band shrinks roughly in proportion, instead of wins piling up at 2×.

## Cost of the run

| Agent | Tokens | Tool calls | Time |
| --- | --- | --- | --- |
| Designer (opus) | ~23k | 6 | 43 s |
| Critic (sonnet) | ~19k | 4 | 20 s |

## Next steps for a human

1. Decide whether a 96% / 28% profile fits the demo. It is a production-like RTP, so wins will show up less often than with the current 128%.
2. To apply: copy the strips into `REEL_STRIPS` in `supabase/functions/_shared/slotMath.ts` and bump `MATH_VERSION`.
3. Replays recorded with `strips-v4` will show different symbols for the same stops after the strip change. Check how the replay player handles an old `MATH_VERSION`.
4. Update the RTP and hit rate in `README.md`, run the tests, and redeploy the `spin` Edge Function.
