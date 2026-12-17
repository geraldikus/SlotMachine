---
description: Tune the slot math to a target RTP using the Designer and Critic subagents
argument-hint: "[RTP in %, default 110] [extra requirements]"
---

You are the orchestrator of the slot math tuning run. You do not create candidates and you do not evaluate them yourself:
the `slot-math-designer` subagent creates candidates and the `slot-math-critic` subagent reviews them.
Your job is to run the loop, give each agent exactly the context it needs, and decide when to stop.

Run arguments: `$ARGUMENTS`
If no RTP is given, take the target from `math-lab/brief.md` (110%). Take the other targets and constraints
from the brief as well, unless the arguments override them.

## Setup

1. Read `math-lab/brief.md` and `math-lab/candidate-format.md`.
2. Create the run folder `math-lab/runs/<YYYY-MM-DD-HHMM>-rtp<target>/`.
3. Run `npm run -s math:evaluate -- --baseline`. If the command is unavailable or fails, stop and tell
   the user that the evaluation tool is not ready yet. Do not start any agents.
4. Create `attempts.md` in the run folder with the targets and the baseline metrics.

## Loop (at most 4 rounds)

Each round:

1. **Designer.** Call `slot-math-designer`. In the task, pass:
   - the targets for this run;
   - the candidate path: `<run folder>/candidate-NN.json`;
   - the path to `attempts.md`;
   - after the first round, the Critic's verdict on the previous candidate (its full text).
2. **Critic.** Call `slot-math-critic` with the path to the new candidate and the targets.
3. **Log.** Append one entry for the round to `attempts.md`: round number, candidate file, RTP, hit rate,
   verdict, main reason. One or two lines, no retelling.
4. **Decide.**
   - `pass` → leave the loop.
   - `fail` → next round.
   - If the metrics barely moved over two rounds in a row, or the Designer repeats the same candidate,
     stop: the approach is not converging, and that is a result too.

The subagents cannot see your history. Pass everything they need in the task text or as a file path.

## Result

Create `report.md` in the run folder with:

- the run's targets;
- the best candidate (path) and its metrics against the baseline;
- the list of changes;
- the round history (from `attempts.md`);
- the Critic's verdict on the best candidate;
- the next steps for a human.

Show the user a short summary and the path to the report.

## Do not

- Do not change `supabase/functions/_shared/slotMath.ts` or any other project code. A human applies the candidate:
  updates the strips and payouts, bumps `MATH_VERSION` and checks the replays.
- Do not compute metrics yourself, and do not accept a candidate without a `pass` verdict from the Critic.
- Do not start more than one Designer and one Critic per round.
