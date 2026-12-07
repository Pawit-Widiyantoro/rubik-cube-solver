// Two-phase iterative-deepening search with deterministic node budgets.
import { CubeState, MOVES, parseFacelets } from './cube.ts';
import type { Cubie } from './cube.ts';
import {
  PHASE2_MOVES, PARITY_FLIP, PARITY_OF_CP,
  TWIST_MOVE, FLIP_MOVE, SLICE_MOVE,
  PRUNE_TWIST_SLICE, PRUNE_FLIP_SLICE,
  PRUNE_CP_SP, PRUNE_EP_SP,
  CP_MOVE, EP_MOVE, SP_MOVE,
  twistOfCube, flipOfCube, sliceOfCube,
  cornerPermOfCube, edgePermOfCube, slicePermOfCube,
} from './coords.ts';

const TWIST_N = 2187;
const FLIP_N = 2048;
const SLICE_N = 495;
const PERM8_N = 40320;
const SLICE_PERM_N = 24;

const FALLBACK_BUDGET = 1_500_000;
const IMPROVE_BUDGET = 750_000;
const IMPROVE_PHASE1_CAP = 12;

const FACE_OF_MOVE = new Int8Array(18);
const OPPOSITE = [3, 4, 5, 0, 1, 2];
for (let m = 0; m < 18; m++) FACE_OF_MOVE[m] = Math.floor(m / 3);

function allowed(lastFace: number, face: number): boolean {
  if (lastFace < 0) return true;
  if (face === lastFace) return false;
  if (face === OPPOSITE[lastFace] && face < lastFace) return false;
  return true;
}

interface Context {
  nodes: number;
  budget: number;
  aborted: boolean;
}

function dfs2(
  cp: number, ep: number, sp: number, parity: number,
  depthLeft: number, lastFace: number, path: number[], ctx: Context,
): boolean {
  if (ctx.aborted) return false;
  ctx.nodes++;
  if (ctx.nodes > ctx.budget) { ctx.aborted = true; return false; }

  const cpKey = ((cp * SLICE_PERM_N + sp) << 1) | parity;
  const epKey = ((ep * SLICE_PERM_N + sp) << 1) | parity;
  const h = Math.max(PRUNE_CP_SP[cpKey], PRUNE_EP_SP[epKey]);
  if (h > depthLeft) return false;
  if (depthLeft === 0) return cp === 0 && ep === 0 && sp === 0;

  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < PHASE2_MOVES.length; k++) {
      const m = PHASE2_MOVES[k];
      const face = FACE_OF_MOVE[m];
      if (!allowed(lastFace, face)) continue;
      const ncp = CP_MOVE[k * PERM8_N + cp];
      const nep = EP_MOVE[k * PERM8_N + ep];
      const nsp = SP_MOVE[k * SLICE_PERM_N + sp];
      const np = parity ^ PARITY_FLIP[k];
      const childH = Math.max(
        PRUNE_CP_SP[((ncp * SLICE_PERM_N + nsp) << 1) | np],
        PRUNE_EP_SP[((nep * SLICE_PERM_N + nsp) << 1) | np],
      );
      if ((pass === 0) !== (childH <= h)) continue;
      path.push(m);
      if (dfs2(ncp, nep, nsp, np, depthLeft - 1, face, path, ctx)) return true;
      path.pop();
      if (ctx.aborted) return false;
    }
  }
  return false;
}

function dfs1(
  cube: CubeState, twist: number, flip: number, slice: number,
  done: number, maxP1: number, totalMax: number, lastFace: number,
  path: number[], ctx: Context,
): boolean {
  if (ctx.aborted) return false;
  ctx.nodes++;
  if (ctx.nodes > ctx.budget) { ctx.aborted = true; return false; }

  if (twist === 0 && flip === 0 && slice === 0) {
    const cp = cornerPermOfCube(cube.cp);
    const ep = edgePermOfCube(cube.ep);
    const sp = slicePermOfCube(cube.ep);
    const parity = PARITY_OF_CP[cp];
    const remaining = totalMax - done;
    const cpKey = ((cp * SLICE_PERM_N + sp) << 1) | parity;
    const epKey = ((ep * SLICE_PERM_N + sp) << 1) | parity;
    const h2 = Math.max(PRUNE_CP_SP[cpKey], PRUNE_EP_SP[epKey]);
    for (let pd = h2; pd <= remaining; pd++) {
      if (dfs2(cp, ep, sp, parity, pd, lastFace, path, ctx)) return true;
      if (ctx.aborted) return false;
    }
    return false;
  }

  if (done === maxP1) return false;
  const h = Math.max(PRUNE_TWIST_SLICE[twist * SLICE_N + slice], PRUNE_FLIP_SLICE[flip * SLICE_N + slice]);
  if (h > maxP1 - done) return false;

  for (let pass = 0; pass < 2; pass++) {
    for (let m = 0; m < 18; m++) {
      const face = FACE_OF_MOVE[m];
      if (!allowed(lastFace, face)) continue;
      const nt = TWIST_MOVE[m * TWIST_N + twist];
      const nf = FLIP_MOVE[m * FLIP_N + flip];
      const ns = SLICE_MOVE[m * SLICE_N + slice];
      const childH = Math.max(PRUNE_TWIST_SLICE[nt * SLICE_N + ns], PRUNE_FLIP_SLICE[nf * SLICE_N + ns]);
      if ((pass === 0) !== (childH <= h)) continue;
      cube.apply(m);
      path.push(m);
      if (dfs1(cube, nt, nf, ns, done + 1, maxP1, totalMax, face, path, ctx)) return true;
      path.pop();
      cube.undo(m);
      if (ctx.aborted) return false;
    }
  }
  return false;
}

/** Finds one solution of at most totalMax moves, or null if the node budget runs out. */
const LAST_STATS = { nodes: 0, aborted: false };

export function searchOnce(start: Cubie, totalMax: number, budget: number, phase1Cap = 12): number[] | null {
  const cube = new CubeState(start);
  const twist = twistOfCube(cube.co);
  const flip = flipOfCube(cube.eo);
  const slice = sliceOfCube(cube.ep);
  const ctx: Context = { nodes: 0, budget, aborted: false };
  const path: number[] = [];
  const maxP1 = Math.min(phase1Cap, totalMax);
  for (let p1 = 0; p1 <= maxP1; p1++) {
    if (dfs1(cube, twist, flip, slice, 0, p1, totalMax, -1, path, ctx)) {
      LAST_STATS.nodes = ctx.nodes;
      LAST_STATS.aborted = false;
      return path.slice();
    }
    if (ctx.aborted) break;
  }
  LAST_STATS.nodes = ctx.nodes;
  LAST_STATS.aborted = ctx.aborted;
  return null;
}

export function moveText(m: number): string {
  const face = 'URFDLB'[Math.floor(m / 3)];
  const power = m % 3;
  return power === 0 ? face : power === 1 ? face + '2' : face + "'";
}

export function solveFacelets(s: string): string {
  const start = parseFacelets(s);
  if (start === null) throw new Error('cube.txt is not a valid cube');
  const fallback =
    searchOnce(start, 21, FALLBACK_BUDGET) ??
    searchOnce(start, 22, FALLBACK_BUDGET) ??
    searchOnce(start, 24, FALLBACK_BUDGET * 2);
  if (fallback === null) throw new Error('fallback search exhausted its node budget');
  let best = fallback;
  let spent = 0;
  for (let target = best.length - 1; target >= 17; target--) {
    const remaining = IMPROVE_BUDGET - spent;
    if (remaining <= 0) break;
    const candidate = searchOnce(start, target, remaining, IMPROVE_PHASE1_CAP);
    spent += LAST_STATS.nodes;
    if (candidate !== null) best = candidate;
    if (LAST_STATS.aborted) break;
  }
  return best.map(moveText).join(' ');
}

/** Exposed for the local consistency test. */
export function verifyMoveNotation(): boolean {
  const solved = new CubeState();
  for (let m = 0; m < 18; m++) {
    solved.apply(m);
    solved.undo(m);
    if (!solved.isSolved()) return false;
  }
  return true;
}

/** Parses a move string with our own move table (checker parity sanity check). */
export function applyMoveText(start: Cubie, text: string): CubeState {
  const lookup = new Map<string, number>();
  for (let m = 0; m < 18; m++) lookup.set(moveText(m), m);
  const c = new CubeState(start);
  for (const token of text.split(/\s+/)) {
    if (token === '') continue;
    const m = lookup.get(token);
    if (m === undefined) throw new Error('unknown move ' + token);
    c.apply(m);
  }
  return c;
}

export { MOVES };
