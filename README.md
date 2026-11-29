# Descent — a two-phase Rubik's Cube solver

Entry for make.fun's [Build the best Rubik's Cube solver, 29 November 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129) bounty.

`main.ts` (Node 22, run as `node /bot/main.ts`) reads 10 scrambled-cube facelet
strings from `/input/<id>/cube.txt` and writes a solution for each to
`/output/<id>/solution.txt`, budgeting one 60 s wall across the whole set.

The search core is Herbert Kociemba's two-phase algorithm as cubejs 1.3.2
implements it (cube.mjs / twophase.mjs, MIT — see NOTICE). The driver is the
entry's own contribution: after the first solution of ≤ 22 moves it keeps
iteratively deepening for strictly shorter solutions, with escalating,
deterministic per-step search-node budgets and a global node budget shared by
the 10 instances (it counts nodes, never the wall clock, so the two required
executions write byte-identical outputs).

Practice-set results (kit's local grader): score 638,142 / 1,000,000 vs the
house baseline two-phase 1.0.0's 564,967.

Licence: MIT.
