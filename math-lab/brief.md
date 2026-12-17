# Brief: Slot Math Tuning

This file is the single source of requirements. The orchestrator, the Designer and the Critic all read it.
Agent prompts reference this file instead of copying its rules, so the requirements live in one place.

## What may change

- `reelStrips`: which symbols sit on each of the 4 strips, and in what order.
- `paytable`: the multipliers for 3 and 4 of a kind.

## What must not change

- The number of reels (4), rows (3) and the strip length (24).
- The symbol set: `strawberry`, `red-cherry`, `raspberry`, `black-cherry`, `black-berry-dark`, `black-berry-light`.
- Paylines and win evaluation rules (`PAYLINES`, `evaluateWin` in `supabase/functions/_shared/slotMath.ts`).
- Round logic, RNG, server and client code. Agents propose data only.

## Default targets

The orchestrator may override them with run arguments.

| Metric | Target | Tolerance |
| --- | --- | --- |
| RTP | 110% | ± 0.5 pp |
| Hit rate | 30–36% | — |

The current `strips-v4` for reference: RTP 128.1%, hit rate 34.6%, max win 31×.

## Hard constraints

A candidate that breaks any of these is rejected without discussion.

1. Exactly 4 strips of 24 symbols, using only the symbols listed above.
2. Multipliers are integers ≥ 1. For every symbol, the 4-of-a-kind payout is greater than the 3-of-a-kind payout.
3. `strawberry` has the highest multipliers for both 3 and 4 of a kind (ties are allowed).
4. `strawberry` is the rarest symbol: its total count across all strips is strictly lower than that of any other symbol.
5. Reels 1 and 4 each contain at least one run of 3 identical consecutive symbols (wrapping around the strip), so a full column stays possible.
6. No run of more than 3 identical consecutive symbols anywhere.
7. The maximum win per spin (in bets) is not higher than in `strips-v4`.
8. RTP and hit rate meet the targets.

## Soft criteria

The Critic judges these. Among candidates that pass the hard constraints, prefer the one that:

- changes less relative to `strips-v4` (easier to review, keeps the feel of the game);
- keeps wins varied: big wins (≥ 10× the bet) do not disappear entirely;
- gives every symbol a noticeable share of the RTP, with no "dead" symbols;
- can be explained in one or two sentences.

## The main rule

All metrics come only from the `npm run -s math:evaluate` tool (see `candidate-format.md`).
Agents never compute RTP in their head or estimate it by eye. If the tool is unavailable or fails, the work stops with a report.
