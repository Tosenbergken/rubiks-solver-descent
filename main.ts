// Entry: "Descent" — two-phase Kociemba solver (cubejs 1.3.2 core, MIT, see NOTICE)
// with an iterative-deepening driver over 8 cube orientations (views): after the
// first solution it keeps searching for strictly shorter solutions, in each view,
// under fixed deterministic node budgets (it counts nodes, never the wall clock),
// then writes the best solution found, mapped back to the original frame.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName, parseMoves } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { toView, moveFromView, VIEWS } from './views.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Deterministic work budgets (search nodes; identical run to run).
const BUDGET = 12_000_000;          // first-solution search in the main view
const DESCENT_MAIN = [3_000_000, 15_000_000, 50_000_000, 50_000_000];
const VIEW_TRIES = 15;               // other views tried per instance
const VIEW_BUDGET = 15_000_000;      // per-view first-solution budget
const VIEW_DESCENT = [15_000_000, 40_000_000];
const TOTAL_NODES = 1_600_000_000;  // deterministic wall bound: each instance gets TOTAL_NODES / 10
let remaining = 0;

function spend(n) { remaining -= n; }

initTables();
for (const id of readdirSync(I).sort()) {
  remaining = TOTAL_NODES / 10; // fair per-instance share, unused share not carried
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  let best = null; // best solution as move indices in the original frame
  const consider = (moves) => {
    if (moves !== null && (best === null || moves.length < best.length)) best = moves.slice();
    return best === null ? Infinity : best.length;
  };

  // Phase A: main view (identity), first solution + descent
  {
    const r0 = solve(cube, { maxLength: 22, first: true, nodes: BUDGET });
    spend(r0.nodes);
    if (r0.moves !== null) {
      consider(r0.moves);
      for (let step = 0, target = best.length - 1;
           step < DESCENT_MAIN.length && target >= 12;
           step++, target--) {
        const b = Math.min(DESCENT_MAIN[step], remaining);
        const r = solve(cube, { maxLength: target, first: false, nodes: b });
        spend(r.nodes);
        const len = consider(r.moves);
        if (r.moves === null || len >= target + 1) break;
      }
    }
  }

  // Phase B: other views, first solutions at (bestLen - 1), then a short descent
  if (best !== null && best.length > 17) {
    for (let vi = 1; vi <= VIEW_TRIES && best.length > 17 && remaining > 1_000_000; vi++) {
      const view = VIEWS[vi];
      const vcube = Cube.fromFacelets(toView(cube.toFacelets(), view));
      const target = best.length - 1;
      const b = Math.min(VIEW_BUDGET, remaining);
      const r = solve(vcube, { maxLength: target, first: true, nodes: b });
      spend(r.nodes);
      if (r.moves === null) continue;
      const mapped = r.moves.map((m) => moveFromView(m, view));
      if (mapped.length < best.length) {
        consider(mapped);
        for (let step = 0, target2 = best.length - 1;
             step < VIEW_DESCENT.length && target2 >= 12;
             step++, target2--) {
          const b2 = Math.min(VIEW_DESCENT[step], remaining);
          const r2 = solve(vcube, { maxLength: target2, first: false, nodes: b2 });
          spend(r2.nodes);
          const len = consider(r2.moves === null ? null : r2.moves.map((m) => moveFromView(m, view)));
          if (r2.moves === null || len >= target2 + 1) break;
        }
      }
    }
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'),
    (best ?? []).map(moveName).join(' ') + '\n');
}
