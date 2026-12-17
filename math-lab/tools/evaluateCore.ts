// Exact evaluation of a slot math config: enumerates every stop combination
// and scores it with the same evaluateWin the game uses. No LLM, no sampling.
import {
  columnFromStop,
  evaluateWin,
  MATH_VERSION,
  PAYTABLE,
  REEL_STRIPS,
  type Paytable,
  type SymbolKey,
} from '../../supabase/functions/_shared/slotMath.ts';

export const SYMBOLS: readonly SymbolKey[] = [
  'strawberry',
  'red-cherry',
  'raspberry',
  'black-cherry',
  'black-berry-dark',
  'black-berry-light',
];

const REELS = 4;
const ROWS = 3;
const STRIP_LENGTH = 24;
const FULL_COLUMN_REELS = [0, 3];
const MAX_RUN = 3;
const BIG_WIN = 10;

export interface MathConfig {
  id: string;
  reelStrips: SymbolKey[][];
  paytable: Paytable;
}

export interface Metrics {
  rtp: number;
  hitRate: number;
  maxWinMultiplier: number;
  rtpBySymbol: Record<string, number>;
  winDistribution: Record<string, number>;
}

export interface EvaluationReport {
  id: string;
  valid: boolean;
  violations: string[];
  rtp: number | null;
  hitRate: number | null;
  maxWinMultiplier: number | null;
  rtpBySymbol: Record<string, number> | null;
  winDistribution: Record<string, number> | null;
  fullColumnReels: number[];
  symbolCounts: Record<string, number[]>;
  diffFromBaseline: { stripCellsChanged: number; paytableValuesChanged: number };
}

export function baselineConfig(): MathConfig {
  return {
    id: MATH_VERSION,
    reelStrips: REEL_STRIPS.map((strip) => [...strip]),
    paytable: Object.fromEntries(Object.entries(PAYTABLE).map(([symbol, pays]) => [symbol, { ...pays }])),
  };
}

/** Accepts parsed candidate JSON. Shape problems are reported as violations, not thrown. */
export function toConfig(raw: unknown): MathConfig {
  const value = (raw ?? {}) as Partial<MathConfig>;
  return {
    id: typeof value.id === 'string' ? value.id : 'candidate',
    reelStrips: Array.isArray(value.reelStrips) ? value.reelStrips : [],
    paytable: value.paytable && typeof value.paytable === 'object' ? value.paytable : {},
  };
}

/** Length of the longest run of identical consecutive symbols, wrapping around the strip. */
export function longestRun(strip: SymbolKey[]): number {
  const n = strip.length;
  if (n === 0) return 0;
  const start = strip.findIndex((symbol, i) => symbol !== strip[(i - 1 + n) % n]);
  if (start === -1) return n;
  let best = 1;
  let run = 1;
  for (let step = 1; step < n; step += 1) {
    const i = (start + step) % n;
    run = strip[i] === strip[(i - 1 + n) % n] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

function pay(paytable: Paytable, symbol: SymbolKey, count: 3 | 4): number | undefined {
  return paytable[symbol]?.[count];
}

/** Structural problems (constraint 1). If any exist, the config cannot be enumerated. */
export function structureViolations(config: MathConfig): string[] {
  const violations: string[] = [];
  if (config.reelStrips.length !== REELS) {
    violations.push(`C1: expected ${REELS} reel strips, got ${config.reelStrips.length}`);
    return violations;
  }
  config.reelStrips.forEach((strip, reel) => {
    if (!Array.isArray(strip) || strip.length !== STRIP_LENGTH) {
      violations.push(`C1: reel ${reel + 1} must have ${STRIP_LENGTH} symbols, got ${Array.isArray(strip) ? strip.length : 'not an array'}`);
      return;
    }
    strip.forEach((symbol, position) => {
      if (!SYMBOLS.includes(symbol)) {
        violations.push(`C1: reel ${reel + 1}, position ${position}: unknown symbol "${symbol}"`);
      }
    });
  });
  return violations;
}

/** Static hard constraints 1–6 from brief.md. Constraint 7 needs metrics and is checked in evaluateConfig. */
export function staticViolations(config: MathConfig): string[] {
  const violations = structureViolations(config);
  if (violations.length > 0) return violations;

  for (const key of Object.keys(config.paytable)) {
    if (!SYMBOLS.includes(key)) violations.push(`C2: paytable has unknown symbol "${key}"`);
  }
  for (const symbol of SYMBOLS) {
    const three = pay(config.paytable, symbol, 3);
    const four = pay(config.paytable, symbol, 4);
    for (const [count, value] of [[3, three], [4, four]] as const) {
      if (!Number.isInteger(value) || (value as number) < 1) {
        violations.push(`C2: ${symbol} ×${count} must be an integer ≥ 1, got ${value}`);
      }
    }
    if (Number.isInteger(three) && Number.isInteger(four) && (four as number) <= (three as number)) {
      violations.push(`C2: ${symbol} ×4 (${four}) must be greater than ×3 (${three})`);
    }
  }

  for (const count of [3, 4] as const) {
    const strawberry = pay(config.paytable, 'strawberry', count) ?? 0;
    const topOther = Math.max(...SYMBOLS.filter((s) => s !== 'strawberry').map((s) => pay(config.paytable, s, count) ?? 0));
    if (strawberry < topOther) {
      violations.push(`C3: strawberry ×${count} (${strawberry}) must be the highest payout, another symbol pays ${topOther}`);
    }
  }

  const totals = totalCounts(config);
  for (const symbol of SYMBOLS) {
    if (symbol !== 'strawberry' && totals.strawberry >= totals[symbol]) {
      violations.push(`C4: strawberry (${totals.strawberry} in total) must be rarer than ${symbol} (${totals[symbol]})`);
    }
  }

  for (const reel of FULL_COLUMN_REELS) {
    if (longestRun(config.reelStrips[reel]) < 3) {
      violations.push(`C5: reel ${reel + 1} needs a run of 3 identical symbols for a full column`);
    }
  }

  config.reelStrips.forEach((strip, reel) => {
    const run = longestRun(strip);
    if (run > MAX_RUN) violations.push(`C6: reel ${reel + 1} has a run of ${run} identical symbols, max is ${MAX_RUN}`);
  });

  return violations;
}

export function symbolCounts(config: MathConfig): Record<string, number[]> {
  return Object.fromEntries(
    SYMBOLS.map((symbol) => [symbol, config.reelStrips.map((strip) => strip.filter((s) => s === symbol).length)]),
  );
}

function totalCounts(config: MathConfig): Record<string, number> {
  const counts = symbolCounts(config);
  return Object.fromEntries(SYMBOLS.map((symbol) => [symbol, counts[symbol].reduce((a, b) => a + b, 0)]));
}

function winBucket(win: number): string {
  if (win === 0) return '0';
  if (win <= 2) return '(0,2]';
  if (win <= 5) return '(2,5]';
  if (win < BIG_WIN) return '(5,10)';
  return '>=10';
}

/** Enumerates all stop combinations. Requires a structurally valid config. */
export function computeMetrics(config: MathConfig): Metrics {
  // Every visible window of every reel, precomputed once: columns[reel][stop] = [top, middle, bottom].
  const columns = config.reelStrips.map((strip) => strip.map((_, stop) => columnFromStop(strip, stop, ROWS)));
  const matrix: SymbolKey[][] = Array.from({ length: ROWS }, () => new Array<SymbolKey>(REELS));
  const stops = new Array<number>(REELS).fill(0);

  let combinations = 0;
  let totalWin = 0;
  let hits = 0;
  let maxWin = 0;
  const winBySymbol: Record<string, number> = Object.fromEntries(SYMBOLS.map((s) => [s, 0]));
  const buckets: Record<string, number> = { '0': 0, '(0,2]': 0, '(2,5]': 0, '(5,10)': 0, '>=10': 0 };

  for (;;) {
    for (let reel = 0; reel < REELS; reel += 1) {
      const column = columns[reel][stops[reel]];
      for (let row = 0; row < ROWS; row += 1) matrix[row][reel] = column[row];
    }

    // bet = 1, so the win is already in bets.
    const { winAmount, lines } = evaluateWin(matrix, 1, config.paytable);
    combinations += 1;
    totalWin += winAmount;
    if (winAmount > 0) hits += 1;
    if (winAmount > maxWin) maxWin = winAmount;
    buckets[winBucket(winAmount)] += 1;
    for (const line of lines) {
      const symbol = matrix[line[0].row][line[0].col];
      winBySymbol[symbol] += config.paytable[symbol]?.[line.length as 3 | 4] ?? 0;
    }

    // Odometer: advance the last reel, carry into the previous ones.
    let reel = REELS - 1;
    while (reel >= 0) {
      stops[reel] += 1;
      if (stops[reel] < columns[reel].length) break;
      stops[reel] = 0;
      reel -= 1;
    }
    if (reel < 0) break;
  }

  return {
    rtp: totalWin / combinations,
    hitRate: hits / combinations,
    maxWinMultiplier: maxWin,
    rtpBySymbol: Object.fromEntries(SYMBOLS.map((s) => [s, winBySymbol[s] / combinations])),
    winDistribution: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v / combinations])),
  };
}

function diffFromBaseline(config: MathConfig, baseline: MathConfig): EvaluationReport['diffFromBaseline'] {
  let stripCellsChanged = 0;
  baseline.reelStrips.forEach((strip, reel) => {
    strip.forEach((symbol, position) => {
      if (config.reelStrips[reel]?.[position] !== symbol) stripCellsChanged += 1;
    });
  });
  let paytableValuesChanged = 0;
  for (const symbol of SYMBOLS) {
    for (const count of [3, 4] as const) {
      if (pay(config.paytable, symbol, count) !== pay(baseline.paytable, symbol, count)) paytableValuesChanged += 1;
    }
  }
  return { stripCellsChanged, paytableValuesChanged };
}

const round = (value: number): number => Math.round(value * 1e6) / 1e6;
const roundAll = (record: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.entries(record).map(([k, v]) => [k, round(v)]));

let baselineMetricsCache: Metrics | undefined;

function baselineMetrics(): Metrics {
  baselineMetricsCache ??= computeMetrics(baselineConfig());
  return baselineMetricsCache;
}

export function evaluateConfig(config: MathConfig): EvaluationReport {
  const baseline = baselineConfig();
  const violations = staticViolations(config);
  const enumerable = structureViolations(config).length === 0;
  const metrics = enumerable ? computeMetrics(config) : null;

  if (metrics) {
    const baselineMax = baselineMetrics().maxWinMultiplier;
    if (metrics.maxWinMultiplier > baselineMax) {
      violations.push(`C7: max win ${metrics.maxWinMultiplier}× exceeds the baseline ${baselineMax}×`);
    }
  }

  return {
    id: config.id,
    valid: violations.length === 0,
    violations,
    rtp: metrics ? round(metrics.rtp) : null,
    hitRate: metrics ? round(metrics.hitRate) : null,
    maxWinMultiplier: metrics ? metrics.maxWinMultiplier : null,
    rtpBySymbol: metrics ? roundAll(metrics.rtpBySymbol) : null,
    winDistribution: metrics ? roundAll(metrics.winDistribution) : null,
    fullColumnReels: enumerable
      ? config.reelStrips.flatMap((strip, reel) => (longestRun(strip) >= 3 ? [reel + 1] : []))
      : [],
    symbolCounts: enumerable ? symbolCounts(config) : {},
    diffFromBaseline: diffFromBaseline(config, baseline),
  };
}
