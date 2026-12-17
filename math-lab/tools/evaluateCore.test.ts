import {
  baselineConfig,
  computeMetrics,
  evaluateConfig,
  longestRun,
  staticViolations,
  type MathConfig,
} from './evaluateCore.ts';

function withStrip(config: MathConfig, reel: number, position: number, symbol: string): MathConfig {
  const reelStrips = config.reelStrips.map((strip) => [...strip]);
  reelStrips[reel][position] = symbol;
  return { ...config, reelStrips };
}

describe('evaluateCore', () => {
  const baseline = baselineConfig();
  const baselineMetrics = computeMetrics(baseline);

  it('reproduces the documented strips-v4 metrics', () => {
    expect(baselineMetrics.rtp).toBeCloseTo(1.2811, 4);
    expect(baselineMetrics.hitRate).toBeCloseTo(0.3458, 4);
  });

  it('splits the RTP by symbol without losing any of it', () => {
    const sum = Object.values(baselineMetrics.rtpBySymbol).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(baselineMetrics.rtp, 9);
  });

  it('win distribution covers every combination', () => {
    const sum = Object.values(baselineMetrics.winDistribution).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 9);
    expect(baselineMetrics.winDistribution['0']).toBeCloseTo(1 - baselineMetrics.hitRate, 9);
  });

  it('RTP is linear in the paytable and hit rate does not depend on it', () => {
    const doubled: MathConfig = {
      ...baseline,
      paytable: Object.fromEntries(
        Object.entries(baseline.paytable).map(([symbol, pays]) => [symbol, { 3: pays[3]! * 2, 4: pays[4]! * 2 }]),
      ),
    };
    const metrics = computeMetrics(doubled);
    expect(metrics.rtp).toBeCloseTo(baselineMetrics.rtp * 2, 9);
    expect(metrics.hitRate).toBe(baselineMetrics.hitRate);
  });

  it('the baseline passes every hard constraint', () => {
    const report = evaluateConfig(baseline);
    expect(report.violations).toEqual([]);
    expect(report.valid).toBe(true);
    expect(report.fullColumnReels).toEqual([1, 4]);
    expect(report.diffFromBaseline).toEqual({ stripCellsChanged: 0, paytableValuesChanged: 0 });
  });

  it('does not enumerate a structurally broken config', () => {
    const broken: MathConfig = { ...baseline, reelStrips: baseline.reelStrips.slice(0, 3) };
    const report = evaluateConfig(broken);
    expect(report.valid).toBe(false);
    expect(report.rtp).toBeNull();
    expect(report.violations[0]).toMatch(/^C1:/);
  });

  it('flags unknown symbols', () => {
    expect(staticViolations(withStrip(baseline, 1, 0, 'banana'))).toEqual([
      'C1: reel 2, position 0: unknown symbol "banana"',
    ]);
  });

  it('flags a 4-of-a-kind payout that is not above 3-of-a-kind', () => {
    const config: MathConfig = { ...baseline, paytable: { ...baseline.paytable, raspberry: { 3: 4, 4: 4 } } };
    expect(staticViolations(config)).toContain('C2: raspberry ×4 (4) must be greater than ×3 (4)');
  });

  it('flags strawberry when it is not the top payout', () => {
    const config: MathConfig = { ...baseline, paytable: { ...baseline.paytable, 'red-cherry': { 3: 6, 4: 10 } } };
    expect(staticViolations(config).some((v) => v.startsWith('C3: strawberry ×3'))).toBe(true);
  });

  it('flags strawberry when it is not the rarest symbol', () => {
    let config = baseline;
    for (const position of [1, 5, 8]) config = withStrip(config, 0, position, 'strawberry');
    expect(staticViolations(config).some((v) => v.startsWith('C4:'))).toBe(true);
  });

  it('flags runs longer than 3 and missing full-column runs', () => {
    // Reel 4 has black-berry-dark at 8, 9, 10 and red-cherry at 11.
    const tooLong = withStrip(baseline, 3, 11, 'black-berry-dark');
    expect(staticViolations(tooLong)).toContain('C6: reel 4 has a run of 4 identical symbols, max is 3');
    const broken = withStrip(baseline, 3, 9, 'raspberry');
    expect(staticViolations(broken)).toContain('C5: reel 4 needs a run of 3 identical symbols for a full column');
  });

  it('counts runs across the end of the strip', () => {
    expect(longestRun(['a', 'b', 'c', 'a', 'a'])).toBe(3);
    expect(longestRun(['a', 'a', 'a'])).toBe(3);
    expect(longestRun(['a', 'b'])).toBe(1);
  });

  it('counts the difference from the baseline', () => {
    const config: MathConfig = {
      ...withStrip(baseline, 1, 17, 'raspberry'),
      paytable: { ...baseline.paytable, raspberry: { 3: 2, 4: 7 } },
    };
    expect(evaluateConfig(config).diffFromBaseline).toEqual({ stripCellsChanged: 1, paytableValuesChanged: 1 });
  });
});
