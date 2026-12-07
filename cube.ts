// Original cubie model for the Kociemba facelet convention.
// Coordinates: x right, y up, z front. Each facelet carries a position and a face normal.

export const FACE_LETTERS = 'URFDLB';
const FACE_NUMBER: { [key: string]: number } = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

export const faceletIndex = (face: string, n: number): number => 9 * FACE_NUMBER[face] + n - 1;

export const CORNER_FACELET: number[][] = [
  [faceletIndex('U', 9), faceletIndex('R', 1), faceletIndex('F', 3)],
  [faceletIndex('U', 7), faceletIndex('F', 1), faceletIndex('L', 3)],
  [faceletIndex('U', 1), faceletIndex('L', 1), faceletIndex('B', 3)],
  [faceletIndex('U', 3), faceletIndex('B', 1), faceletIndex('R', 3)],
  [faceletIndex('D', 3), faceletIndex('F', 9), faceletIndex('R', 7)],
  [faceletIndex('D', 1), faceletIndex('L', 9), faceletIndex('F', 7)],
  [faceletIndex('D', 7), faceletIndex('B', 9), faceletIndex('L', 7)],
  [faceletIndex('D', 9), faceletIndex('R', 9), faceletIndex('B', 7)],
];
export const EDGE_FACELET: number[][] = [
  [faceletIndex('U', 6), faceletIndex('R', 2)],
  [faceletIndex('U', 8), faceletIndex('F', 2)],
  [faceletIndex('U', 4), faceletIndex('L', 2)],
  [faceletIndex('U', 2), faceletIndex('B', 2)],
  [faceletIndex('D', 6), faceletIndex('R', 8)],
  [faceletIndex('D', 2), faceletIndex('F', 8)],
  [faceletIndex('D', 4), faceletIndex('L', 8)],
  [faceletIndex('D', 8), faceletIndex('B', 8)],
  [faceletIndex('F', 6), faceletIndex('R', 4)],
  [faceletIndex('F', 4), faceletIndex('L', 6)],
  [faceletIndex('B', 6), faceletIndex('L', 4)],
  [faceletIndex('B', 4), faceletIndex('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export interface Cubie {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];
}

export function identityCubie(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubie(c: Cubie): Cubie {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

/** a followed by b, in the "new position receives old cubie" convention. */
export function compose(a: Cubie, b: Cubie): Cubie {
  const cp = new Array<number>(8);
  const co = new Array<number>(8);
  const ep = new Array<number>(12);
  const eo = new Array<number>(12);
  for (let to = 0; to < 8; to++) {
    const from = b.cp[to];
    cp[to] = a.cp[from];
    co[to] = (a.co[from] + b.co[to]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    const from = b.ep[to];
    ep[to] = a.ep[from];
    eo[to] = (a.eo[from] + b.eo[to]) % 2;
  }
  return { cp, co, ep, eo };
}

/** Facelet string -> cubies, or null for an impossible string. */
export function parseFacelets(s: string): Cubie | null {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let f = 0; f < 6; f++) if (s[9 * f + 4] !== FACE_LETTERS[f]) return null;
  const c = identityCubie();
  const usedCorners = new Array<boolean>(8).fill(false);
  const usedEdges = new Array<boolean>(12).fill(false);
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const a = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const b = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === a && cc[2] === b);
    if (j < 0 || usedCorners[j]) return null;
    usedCorners[j] = true;
    c.cp[i] = j;
    c.co[i] = ori % 3;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let ori = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      ori = 1;
    }
    if (j < 0 || usedEdges[j]) return null;
    usedEdges[j] = true;
    c.ep[i] = j;
    c.eo[i] = ori;
  }
  const ct = c.co.reduce((x, y) => x + y, 0) % 3;
  const et = c.eo.reduce((x, y) => x + y, 0) % 2;
  if (ct !== 0 || et !== 0) return null;
  return c;
}

/** Cubies -> facelet string (used only for internal consistency checks). */
export function toFacelets(c: Cubie): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACE_LETTERS[i];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) {
      out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) {
      out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
    }
  }
  return out.join('');
}

type Vec = [number, number, number];
interface Geom { p: Vec; n: Vec }

function geomOf(idx: number): Geom {
  const face = Math.floor(idx / 9);
  const k = idx % 9;
  const r = Math.floor(k / 3);
  const c = k % 3;
  switch (face) {
    case 0: return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };              // U
    case 1: return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };               // R
    case 2: return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };               // F
    case 3: return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] };             // D
    case 4: return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };             // L
    default: return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] };            // B
  }
}

function key(v: Vec): string { return v[0] + ',' + v[1] + ',' + v[2]; }

const GEOM_TO_INDEX = new Map<string, number>();
for (let i = 0; i < 54; i++) {
  const g = geomOf(i);
  GEOM_TO_INDEX.set(key(g.p) + '/' + key(g.n), i);
}

function rotate(v: Vec, axis: 'x' | 'y' | 'z', q: number): Vec {
  let turns = ((q % 4) + 4) % 4;
  let [x, y, z] = v;
  for (let k = 0; k < turns; k++) {
    if (axis === 'x') [x, y, z] = [x, -z, y];
    else if (axis === 'y') [x, y, z] = [z, y, -x];
    else [x, y, z] = [-y, x, z];
  }
  return [x, y, z];
}

const FACE_AXIS: { axis: 'x' | 'y' | 'z'; layer: number; q: number }[] = [
  { axis: 'y', layer: 1, q: -1 },  // U: clockwise seen from above
  { axis: 'x', layer: 1, q: -1 },  // R
  { axis: 'z', layer: 1, q: -1 },  // F
  { axis: 'y', layer: -1, q: 1 },  // D: clockwise seen from below
  { axis: 'x', layer: -1, q: 1 },  // L
  { axis: 'z', layer: -1, q: 1 },  // B
];

function quarterTurnFromFacelets(face: number): Cubie {
  const spec = FACE_AXIS[face];
  const perm = new Int32Array(54);
  const axisNumber = spec.axis === 'x' ? 0 : spec.axis === 'y' ? 1 : 2;
  for (let old = 0; old < 54; old++) {
    const g = geomOf(old);
    if (g.p[axisNumber] !== spec.layer) {
      perm[old] = old;
      continue;
    }
    const p = rotate(g.p, spec.axis, spec.q);
    const n = rotate(g.n, spec.axis, spec.q);
    const dest = GEOM_TO_INDEX.get(key(p) + '/' + key(n));
    if (dest === undefined) throw new Error('facelet rotation left the cube');
    perm[dest] = old;
  }
  const solved = new Array<string>(54);
  for (let i = 0; i < 54; i++) solved[i] = FACE_LETTERS[Math.floor(i / 9)];
  const turned = new Array<string>(54);
  for (let i = 0; i < 54; i++) turned[i] = solved[perm[i]];
  const parsed = parseFacelets(turned.join(''));
  if (parsed === null) throw new Error('rotated solved cube did not parse');
  return parsed;
}

/** Move indices are face*3 + power: 0 quarter clockwise, 1 half, 2 counter-clockwise. */
export const MOVES: Cubie[] = (() => {
  const all: Cubie[] = [];
  for (let face = 0; face < 6; face++) {
    const q = quarterTurnFromFacelets(face);
    let cur = identityCubie();
    for (let power = 0; power < 3; power++) {
      cur = compose(cur, q);
      all.push(cloneCubie(cur));
    }
  }
  return all;
})();

export function inverseMove(m: number): number {
  const face = Math.floor(m / 3);
  const power = m % 3;
  const inv = power === 0 ? 2 : power === 2 ? 0 : 1;
  return face * 3 + inv;
}

/** Mutable cube with swap buffers, so DFS moves need no allocations. */
export class CubeState {
  cp: Int32Array;
  co: Int32Array;
  ep: Int32Array;
  eo: Int32Array;
  private tcp = new Int32Array(8);
  private tco = new Int32Array(8);
  private tep = new Int32Array(12);
  private teo = new Int32Array(12);

  constructor(c?: Cubie) {
    const src = c ?? identityCubie();
    this.cp = Int32Array.from(src.cp);
    this.co = Int32Array.from(src.co);
    this.ep = Int32Array.from(src.ep);
    this.eo = Int32Array.from(src.eo);
  }

  clone(): CubeState {
    const s = new CubeState();
    s.cp = this.cp.slice();
    s.co = this.co.slice();
    s.ep = this.ep.slice();
    s.eo = this.eo.slice();
    return s;
  }

  apply(m: number): void {
    const mv = MOVES[m];
    for (let to = 0; to < 8; to++) {
      const from = mv.cp[to];
      this.tcp[to] = this.cp[from];
      this.tco[to] = (this.co[from] + mv.co[to]) % 3;
    }
    for (let to = 0; to < 12; to++) {
      const from = mv.ep[to];
      this.tep[to] = this.ep[from];
      this.teo[to] = (this.eo[from] + mv.eo[to]) % 2;
    }
    let t: Int32Array;
    t = this.cp; this.cp = this.tcp; this.tcp = t;
    t = this.co; this.co = this.tco; this.tco = t;
    t = this.ep; this.ep = this.tep; this.tep = t;
    t = this.eo; this.eo = this.teo; this.teo = t;
  }

  undo(m: number): void { this.apply(inverseMove(m)); }

  isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }
}
