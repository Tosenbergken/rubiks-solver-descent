// Whole-cube rotations as facelet-string transformations + move conjugation.
// Positions follow Kociemba's standard net (U,R,F,D,L,B). Each rotation rho is
// derived from a 3D rotation matrix over the cubie lattice, so it is correct by
// construction; the solved-cube self-check and the solve-back verification in
// test-views.mjs confirm it empirically.
export const FACES = 'URFDLB';

// face -> (row, col) -> [x, y, z]
const POS = [];
POS.push((r, c) => [c - 1, 1, r - 1]);       // U: row0 back, col0 left
POS.push((r, c) => [1, 1 - r, 1 - c]);       // R: row0 top, col0 front
POS.push((r, c) => [c - 1, 1 - r, 1]);       // F: row0 top, col0 left
POS.push((r, c) => [c - 1, -1, 1 - r]);      // D: row0 front, col0 left
POS.push((r, c) => [-1, 1 - r, c - 1]);      // L: row0 top, col0 back
POS.push((r, c) => [1 - c, 1 - r, -1]);      // B: row0 top, col0 right

const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

// lookup: key "x,y,z|nx,ny,nz" -> facelet index
const LOOKUP = new Map();
for (let f = 0; f < 6; f++)
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const [x, y, z] = POS[f](r, c);
      const [nx, ny, nz] = NORMALS[f];
      LOOKUP.set(`${x},${y},${z}|${nx},${ny},${nz}`, 9 * f + 3 * r + c);
    }

const mul = (M, v) => [
  M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
  M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
  M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
];
const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// 90-degree rotation about axis: cw looking down the +axis
const rot = (M, axis, k) => {
  const A = axis === 0 ? [1, 0, 0, 0, 0, -1, 0, 1, 0]   // x: y->z, z->-y
    : axis === 1 ? [0, 0, 1, 0, 1, 0, -1, 0, 0]         // y: z->x, x->-z
    : [0, -1, 0, 1, 0, 0, 0, 0, 1];                     // z: x->y, y->-x
  let R = M;
  for (let i = 0; i < k; i++) {
    R = [
      A[0] * R[0] + A[1] * R[3] + A[2] * R[6], A[0] * R[1] + A[1] * R[4] + A[2] * R[7], A[0] * R[2] + A[1] * R[5] + A[2] * R[8],
      A[3] * R[0] + A[4] * R[3] + A[5] * R[6], A[3] * R[1] + A[4] * R[4] + A[5] * R[7], A[3] * R[2] + A[4] * R[5] + A[5] * R[8],
      A[6] * R[0] + A[7] * R[3] + A[8] * R[6], A[6] * R[1] + A[7] * R[4] + A[8] * R[7], A[6] * R[2] + A[7] * R[5] + A[8] * R[8],
    ];
  }
  return R;
};

// all 24 rotation matrices
export const ROTATIONS = [];
for (const z of [0, 1, 2, 3])
  for (const y of [0, 1, 2, 3])
    for (const x of [0, 1, 2, 3]) {
      const M = rot(rot(rot(I3, 2, z), 1, y), 0, x);
      if (!ROTATIONS.some((N) => N.join() === M.join())) ROTATIONS.push(M);
    }
if (ROTATIONS.length !== 24) throw new Error(`got ${ROTATIONS.length} rotations`);

// rho(matrices): facelet permutation p -> rho(p) for a rotation matrix M
function faceletPerm(M) {
  const perm = new Array(54);
  for (let f = 0; f < 6; f++)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const i = 9 * f + 3 * r + c;
        const [x, y, z] = POS[f](r, c);
        const n = NORMALS[f];
        const p2 = mul(M, [x, y, z]);
        const n2 = mul(M, n);
        const j = LOOKUP.get(`${p2[0]},${p2[1]},${p2[2]}|${n2[0]},${n2[1]},${n2[2]}`);
        if (j === undefined) throw new Error(`no facelet for ${p2}|${n2}`);
        perm[i] = j;
      }
  return perm;
}

// build [perm, faceMap] for all 24 rotations; faceMap: old face -> view face
export const VIEWS = ROTATIONS.map((M) => {
  const perm = faceletPerm(M);
  const faceMap = new Array(6);
  for (let f = 0; f < 6; f++) {
    const p = perm[9 * f + 4]; // center goes to center
    faceMap[f] = (p / 9) | 0;
  }
  return { perm, faceMap };
});

/** The view cube's facelets: rotate positions, relabel letters so centers are URFDLB. */
export function toView(facelets, view) {
  const out = new Array(54);
  for (let p = 0; p < 54; p++) {
    const letter = FACES.indexOf(facelets[p]);
    out[view.perm[p]] = FACES[view.faceMap[letter]];
  }
  return out.join('');
}

/** Map a view-frame move (index 0..17, face*3+power) back to the original frame. */
export function moveFromView(m, view) {
  const g = (m / 3) | 0;
  const f = view.faceMap.indexOf(g);
  if (f < 0) throw new Error('bad view face');
  return f * 3 + (m % 3);
}
