// Entry: "Descent" — two-phase Kociemba solver (cubejs 1.3.2 core, MIT, see NOTICE)
// with an iterative-deepening driver: after the first solution it keeps searching
// for strictly shorter solutions under a fixed, deterministic node budget
// (it counts nodes, never the wall clock), then writes the best solution found.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic work budgets. The whole set must finish inside the 60 s wall:
// budget fixed NODES_PER_STEP per deepening step and BUDGET for the first solve,
// both counted in search nodes, identical run to run.
const BUDGET = Number(process.env.MAKEFUN_BUDGET ?? 12_000_000);        // nodes for the initial "first solution" search
// escalating node budgets per descent step (bestLen -> bestLen-1), deterministic
const DESCENT = [3_000_000, 15_000_000, 150_000_000, 150_000_000, 80_000_000, 40_000_000];
const TOTAL_NODES = 1_600_000_000; // deterministic wall bound: all 10 instances share this node budget
let remaining = TOTAL_NODES;

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  // 1. first solution of <= 22 moves (as the house baseline answers)
  let { moves, nodes: firstNodes } = solve(cube, { maxLength: 22, first: true, nodes: BUDGET });
  remaining -= firstNodes;
  if (moves === null) {
    // deterministic fallback: retry the first solution with an 8x node budget
    const r0 = solve(cube, { maxLength: 22, first: true, nodes: BUDGET * 8 });
    remaining -= r0.nodes;
    moves = r0.moves;
  }
  if (moves !== null) {
    // 2. descend: try strictly shorter lengths, escalating deterministic node budgets
    for (let step = 0, target = moves.length - 1;
         step < DESCENT.length && target >= 12;
         step++, target--) {
      const budget = Math.min(DESCENT[step], remaining);
      const r = solve(cube, { maxLength: target, first: false, nodes: budget });
      remaining -= r.nodes;
      if (r.moves !== null && r.moves.length < moves.length) {
        moves = r.moves;
      } else {
        break; // this depth found nothing within budget: stop
      }
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
