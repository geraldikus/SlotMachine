// CLI: npm run -s math:evaluate -- <candidate.json> | --baseline
// Prints an EvaluationReport as JSON on stdout. Exit code 1 means the input could not be read.
import { readFileSync } from 'node:fs';
import { baselineConfig, evaluateConfig, toConfig, type MathConfig } from './evaluateCore.ts';

const USAGE = 'Usage: npm run -s math:evaluate -- <candidate.json> | --baseline';

function fail(message: string): never {
  console.error(message);
  console.error(USAGE);
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.length !== 1) fail('Expected exactly one argument.');

let config: MathConfig;
if (args[0] === '--baseline') {
  config = baselineConfig();
} else {
  let text: string;
  try {
    text = readFileSync(args[0], 'utf8');
  } catch (error) {
    fail(`Cannot read ${args[0]}: ${(error as Error).message}`);
  }
  try {
    config = toConfig(JSON.parse(text));
  } catch (error) {
    fail(`Invalid JSON in ${args[0]}: ${(error as Error).message}`);
  }
}

console.log(JSON.stringify(evaluateConfig(config), null, 2));
