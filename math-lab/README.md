# Math Lab: Slot Math Tuning with Agents

A learning project: a multi-agent pipeline built on Claude Code subagents.
Goal: tune the reel strips and the paytable to a target RTP (110% by default)
while meeting the hard constraints in `brief.md`.

## Architecture

```
/tune-math 110
      │
      ▼
Orchestrator (main Claude Code session, .claude/commands/tune-math.md)
      │  task: targets, file paths, Critic feedback
      ├──────────────► slot-math-designer (opus)  ── writes candidate-NN.json
      │                       │
      │                       └── npm run -s math:evaluate  (plain code, exact enumeration)
      │  candidate path
      ├──────────────► slot-math-critic (sonnet)  ── pass / fail verdict
      │                       │
      │                       └── npm run -s math:evaluate  (independent check)
      ▼
attempts.md, report.md  →  a human decides whether to apply it
```

Patterns: **orchestrator–workers** and **evaluator–optimizer**.

## Files

| File | Role |
| --- | --- |
| `.claude/commands/tune-math.md` | Orchestrator instructions, the `/tune-math` slash command |
| `.claude/agents/slot-math-designer.md` | Subagent that proposes candidates |
| `.claude/agents/slot-math-critic.md` | Subagent that reviews candidates (read-only) |
| `math-lab/brief.md` | Targets and constraints shared by everyone |
| `math-lab/candidate-format.md` | Candidate format and the evaluation tool contract |
| `math-lab/tools/evaluate.ts`, `evaluateCore.ts` | The evaluation tool: CLI and the exact enumeration |
| `math-lab/runs/<run>/` | Candidates, the `attempts.md` log, the final `report.md` |

## Principles

- **Code computes, the LLM reasons.** There are only 24⁴ = 331,776 combinations, so RTP is computed exactly by full enumeration.
- **Context isolation.** Subagents do not see the orchestrator's history and return a short summary.
  The long history lives in `attempts.md`, not in the context.
- **Least privilege.** The Critic cannot write files. Nobody changes project code.
- **Independent review.** The Critic reruns the evaluation itself and does not trust the Designer's numbers.
- **Limits.** At most 4 orchestrator rounds and 5 Designer iterations, plus a stop when the approach does not converge.
- **Human in the loop.** The output is a proposal. A human applies it: updates `slotMath.ts`,
  bumps `MATH_VERSION`, checks the replays and runs the tests.

## Status

- [x] Brief, candidate format, subagents, orchestrator
- [x] The `npm run -s math:evaluate` tool (exact enumeration on top of `evaluateWin`, tests in `math-lab/tools/evaluateCore.test.ts`)
- [ ] First run and trace review
- [ ] Evals: several targets (96 / 100 / 110 / 120), comparison with a plain non-LLM optimizer
