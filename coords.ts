// Coordinate encodings and breadth-first pruning tables, all generated from cube.ts.
import { MOVES } from './cube.ts';

const TWIST_N = 2187;
const FLIP_N = 2048;
const SLICE_N = 495;
const PERM8_N = 40320;
const SLICE_PERM_N = 24;

export const PHASE2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const P2_COUNT = PHASE2_MOVES.length;

export function rankPerm(p: ArrayLike<number>, n: number): number {
  let r = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) smaller++;
    r = r * (n - i) + smaller;
  }
  return r;
}

export function unrankPerm(rank: number, n: number): Int32Array {
  const digits = new Int32Array(n);
  for (let i = n - 1; i >= 0; i--) {
    const radix = n - i;
    digits[i] = rank % radix;
    rank = Math.floor(rank / radix);
  }
  const avail: number[] = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const p = new Int32Array(n);
  for (let i = 0; i < n; i++) p[i] = avail.splice(digits[i], 1)[0];
  return p;
}

function twistCode(co: ArrayLike<number>): number {
  let x = 0;
  for (let i = 0; i < 7; i++) x = x * 3 + co[i];
  return x;
}

function twistDecode(code: number, out: Int32Array): void {
  let x = code;
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    out[i] = x % 3;
    x = Math.floor(x / 3);
    sum += out[i];
  }
  out[7] = (3 - (sum % 3)) % 3;
}

function flipCode(eo: ArrayLike<number>): number {
  let x = 0;
  for (let i = 0; i < 11; i++) x = x * 2 + eo[i];
  return x;
}

function flipDecode(code: number, out: Int32Array): void {
  let x = code;
  let sum = 0;
  for (let i = 10; i >= 0; i--) {
    out[i] = x % 2;
    x = Math.floor(x / 2);
    sum += out[i];
  }
  out[11] = sum % 2;
}

const SLICE_RANK = new Int16Array(4096).fill(-1);
const SLICE_MASK = new Int32Array(SLICE_N);
{
  const masks: number[] = [];
  for (let a = 0; a < 12; a++) {
    for (let b = a + 1; b < 12; b++) {
      for (let c = b + 1; c < 12; c++) {
        for (let d = c + 1; d < 12; d++) {
          masks.push((1 << a) | (1 << b) | (1 << c) | (1 << d));
        }
      }
    }
  }
  masks.sort((x, y) => y - x);
  for (let r = 0; r < SLICE_N; r++) {
    SLICE_RANK[masks[r]] = r;
    SLICE_MASK[r] = masks[r];
  }
}

function sliceCode(ep: ArrayLike<number>): number {
  let mask = 0;
  for (let p = 0; p < 12; p++) if (ep[p] >= 8) mask |= 1 << p;
  return SLICE_RANK[mask];
}

export const TWIST_MOVE = new Int16Array(18 * TWIST_N);
export const FLIP_MOVE = new Int16Array(18 * FLIP_N);
export const SLICE_MOVE = new Int16Array(18 * SLICE_N);
{
  const co = new Int32Array(8);
  const eo = new Int32Array(12);
  const ep = new Int32Array(12);
  for (let m = 0; m < 18; m++) {
    const mv = MOVES[m];
    for (let idx = 0; idx < TWIST_N; idx++) {
      twistDecode(idx, co);
      let code = 0;
      for (let to = 0; to < 7; to++) {
        const from = mv.cp[to];
        code = code * 3 + ((co[from] + mv.co[to]) % 3);
      }
      TWIST_MOVE[m * TWIST_N + idx] = code;
    }
    for (let idx = 0; idx < FLIP_N; idx++) {
      flipDecode(idx, eo);
      let code = 0;
      for (let to = 0; to < 11; to++) {
        const from = mv.ep[to];
        code = code * 2 + ((eo[from] + mv.eo[to]) % 2);
      }
      FLIP_MOVE[m * FLIP_N + idx] = code;
    }
    for (let code = 0; code < SLICE_N; code++) {
      const mask = SLICE_MASK[code];
      let sliceCount = 0;
      let otherCount = 0;
      for (let p = 0; p < 12; p++) {
        if (mask & (1 << p)) ep[p] = 8 + sliceCount++;
        else ep[p] = otherCount++;
      }
      let nextMask = 0;
      for (let to = 0; to < 12; to++) {
        if (ep[mv.ep[to]] >= 8) nextMask |= 1 << to;
      }
      SLICE_MOVE[m * SLICE_N + code] = SLICE_RANK[nextMask];
    }
  }
}

function bfs(size: number, start: number, neighborCount: number, neighbor: (state: number, k: number) => number): Uint8Array {
  const dist = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const state = queue[head++];
    const d = dist[state] + 1;
    for (let k = 0; k < neighborCount; k++) {
      const next = neighbor(state, k);
      if (dist[next] === 255) {
        dist[next] = d;
        queue[tail++] = next;
      }
    }
  }
  return dist;
}

function buildPrune1(baseN: number, move: Int16Array): Uint8Array {
  return bfs(baseN * SLICE_N, 0, 18, (state, m) => {
    const base = Math.floor(state / SLICE_N);
    const slice = state - base * SLICE_N;
    return move[m * baseN + base] * SLICE_N + SLICE_MOVE[m * SLICE_N + slice];
  });
}

export const PRUNE_TWIST_SLICE = buildPrune1(TWIST_N, TWIST_MOVE);
export const PRUNE_FLIP_SLICE = buildPrune1(FLIP_N, FLIP_MOVE);

export const PARITY_OF_CP = new Uint8Array(PERM8_N);
for (let r = 0; r < PERM8_N; r++) {
  const p = unrankPerm(r, 8);
  let inv = 0;
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (p[i] > p[j]) inv++;
  PARITY_OF_CP[r] = inv & 1;
}

const PERM8_TABLE = new Uint8Array(PERM8_N * 8);
for (let r = 0; r < PERM8_N; r++) {
  const p = unrankPerm(r, 8);
  for (let i = 0; i < 8; i++) PERM8_TABLE[r * 8 + i] = p[i];
}
const PERM4_TABLE = new Uint8Array(SLICE_PERM_N * 4);
for (let r = 0; r < SLICE_PERM_N; r++) {
  const p = unrankPerm(r, 4);
  for (let i = 0; i < 4; i++) PERM4_TABLE[r * 4 + i] = p[i];
}

export const CP_MOVE = new Int32Array(P2_COUNT * PERM8_N);
export const EP_MOVE = new Int32Array(P2_COUNT * PERM8_N);
export const SP_MOVE = new Int8Array(P2_COUNT * SLICE_PERM_N);
{
  const tmp = new Int32Array(24);
  for (let k = 0; k < P2_COUNT; k++) {
    const m = PHASE2_MOVES[k];
    const mv = MOVES[m];
    for (let r = 0; r < PERM8_N; r++) {
      const off = r * 8;
      for (let to = 0; to < 8; to++) tmp[to] = PERM8_TABLE[off + mv.cp[to]];
      CP_MOVE[k * PERM8_N + r] = rankPerm(tmp, 8);

      for (let i = 0; i < 8; i++) tmp[i] = PERM8_TABLE[off + i];
      for (let i = 0; i < 4; i++) tmp[8 + i] = 8 + i;
      for (let to = 0; to < 12; to++) tmp[12 + to] = tmp[mv.ep[to]];
      for (let to = 0; to < 8; to++) tmp[to] = tmp[12 + to];
      EP_MOVE[k * PERM8_N + r] = rankPerm(tmp, 8);
    }
    for (let r = 0; r < SLICE_PERM_N; r++) {
      const off = r * 4;
      for (let to = 0; to < 4; to++) tmp[to] = PERM4_TABLE[off + mv.ep[8 + to] - 8];
      SP_MOVE[k * SLICE_PERM_N + r] = rankPerm(tmp, 4);
    }
  }
}

export const PARITY_FLIP = new Uint8Array(P2_COUNT);
for (let k = 0; k < P2_COUNT; k++) {
  PARITY_FLIP[k] = PARITY_OF_CP[CP_MOVE[k * PERM8_N]];
}

const POPCOUNT = new Uint8Array(4096);
for (let i = 1; i < 4096; i++) POPCOUNT[i] = POPCOUNT[i >>> 1] + (i & 1);
const FACT12 = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800];

function rank12(p: Int32Array): number {
  let seenToRight = 0;
  let r = 0;
  for (let i = 11; i >= 0; i--) {
    const v = p[i];
    r += POPCOUNT[seenToRight & ((1 << v) - 1)] * FACT12[11 - i];
    seenToRight |= 1 << v;
  }
  return r;
}

/** Combines a UD-edge permutation rank and a slice-edge permutation rank into a full 12-edge rank. */
export const MERGE_TABLE = new Uint32Array(PERM8_N * SLICE_PERM_N);
{
  const full = new Int32Array(12);
  for (let ep = 0; ep < PERM8_N; ep++) {
    const p = unrankPerm(ep, 8);
    for (let i = 0; i < 8; i++) full[i] = p[i];
    const base = ep * SLICE_PERM_N;
    for (let sp = 0; sp < SLICE_PERM_N; sp++) {
      const off = sp * 4;
      for (let i = 0; i < 4; i++) full[8 + i] = 8 + PERM4_TABLE[off + i];
      MERGE_TABLE[base + sp] = rank12(full);
    }
  }
}

function buildPrune2(baseN: number, baseMove: Int16Array): Uint8Array {
  const size = baseN * SLICE_PERM_N * 2;
  return bfs(size, 0, P2_COUNT, (state, k) => {
    const parity = state & 1;
    let rest = state >>> 1;
    const sp = rest % SLICE_PERM_N;
    rest = Math.floor(rest / SLICE_PERM_N);
    const base = rest;
    const nb = baseMove[k * baseN + base];
    const ns = SP_MOVE[k * SLICE_PERM_N + sp];
    const np = parity ^ PARITY_FLIP[k];
    return ((nb * SLICE_PERM_N + ns) << 1) | np;
  });
}

export const PRUNE_CP_SP = buildPrune2(PERM8_N, CP_MOVE);
export const PRUNE_EP_SP = buildPrune2(PERM8_N, EP_MOVE);

export function twistOfCube(co: ArrayLike<number>): number { return twistCode(co); }
export function flipOfCube(eo: ArrayLike<number>): number { return flipCode(eo); }
export function sliceOfCube(ep: ArrayLike<number>): number { return sliceCode(ep); }

export function cornerPermOfCube(cp: ArrayLike<number>): number {
  return rankPerm(cp, 8);
}

export function edgePermOfCube(ep: ArrayLike<number>): number {
  return rankPerm(ep.subarray(0, 8), 8);
}

export function slicePermOfCube(ep: ArrayLike<number>): number {
  const q = new Int32Array(4);
  for (let i = 0; i < 4; i++) q[i] = ep[8 + i] - 8;
  return rankPerm(q, 4);
}
