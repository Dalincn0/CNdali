import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readPuzzle, gridText } from './puzzle.mjs';
import { search } from './nonogram.mjs';

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
for (const id of readdirSync(input).sort()) {
  const puzzle = readPuzzle(readFileSync(join(input, id, 'puzzle.txt'), 'utf8'));
  const result = search(puzzle, { limit: 1, budget: 100000, probing: true });
  const grid = result.solutions[0] ?? new Int8Array(puzzle.width * puzzle.height);
  mkdirSync(join(output, id), { recursive: true });
  writeFileSync(join(output, id, 'solution.txt'), gridText(puzzle, grid));
}
