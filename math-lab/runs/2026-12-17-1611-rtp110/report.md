# Report: run 2026-12-17-1611-rtp110

## Targets

- RTP 110% ± 0.5 pp (109.5–110.5%)
- Hit rate 30–36%
- Hard constraints 1–7 and soft criteria from `math-lab/brief.md`

## Result

**Best candidate:** `math-lab/runs/2026-12-17-1611-rtp110/candidate-01.json`, accepted by the Critic in round 1.

| Metric | Baseline (strips-v4) | Candidate 01 |
| --- | --- | --- |
| RTP | 128.11% | **110.30%** |
| Hit rate | 34.58% | 34.58% |
| Max win | 31× | 28× |
| Wins ≥ 10× (share of spins) | 2.78% | 2.23% |
| Wins in (2, 5]× | 12.44% | 3.98% |
| Wins in (0, 2]× | 16.93% | 25.46% |
| Strip cells changed | — | 0 |
| Paytable values changed | — | 3 |

RTP by symbol (candidate): red-cherry 44.4%, raspberry 43.9%, black-berry-dark 9.6%, black-berry-light 9.2%, black-cherry 1.9%, strawberry 1.4%.

## Changes

- red-cherry ×3: 3 → 2
- raspberry ×4: 8 → 6
- black-cherry ×3: 3 → 2

The strips are untouched, so the hit rate and the full-column runs stay exactly as in `strips-v4`.

## Round history

| Round | Candidate | RTP | Hit rate | Verdict | Main reason |
| --- | --- | --- | --- | --- | --- |
| 1 | candidate-01.json | 110.30% | 34.58% | pass | Payout-only change (3 values), strips untouched; all hard constraints met |

The Designer needed 5 internal iterations. Dropped along the way: red-cherry ×3 and raspberry ×4 alone gave 110.99% (just above the band); lowering red-cherry ×4 to 9 overshot to 108.86% and cut wins ≥ 10× from 2.2% to 0.8%.

## Critic's verdict on the best candidate

Pass. All hard constraints are met and the change is minimal and easy to explain.
Noted concerns, not blocking:

- Wins became more concentrated at small values: the (2, 5]× band fell from 12.4% to 4.0% while the (0, 2]× band rose from 16.9% to 25.5%. Most 3-of-a-kind wins now pay 2×.
- Strawberry (1.4%) and black-cherry (1.9%) still contribute very little to the RTP. This was already true in `strips-v4` and is not a regression.

## Cost of the run

| Agent | Tokens | Tool calls | Time |
| --- | --- | --- | --- |
| Designer (opus) | ~23k | 7 | 45 s |
| Critic (sonnet) | ~19k | 4 | 15 s |

## Next steps for a human

1. Decide whether the shift towards 2× wins is acceptable for the feel of the demo. If not, rerun with an extra requirement, for example a minimum share for the (2, 5]× band, and add it to the brief's soft criteria.
2. To apply: copy the paytable into `PAYTABLE` in `supabase/functions/_shared/slotMath.ts` and bump `MATH_VERSION`.
3. Check replays recorded with `strips-v4`: the strips did not change, but the payouts did, so stored win amounts will not match a re-evaluation.
4. Update the RTP and paytable in `README.md`, run the tests, and redeploy the `spin` Edge Function.
