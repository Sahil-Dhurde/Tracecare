/**
 * Pure TypeScript standards-compliant ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L).
 * Supports Versions 1–6 (21×21 up to 41×41, up to 134 UTF-8 bytes) with:
 *   - Real GF(256) Reed-Solomon error correction (primitive poly 0x11D)
 *   - Exact BCH(15,5) format information with mask 0x5412 (Figure 25 layout)
 *   - True alignment, timing, finder & dark modules
 *   - Standard zigzag placement + automatic best-mask evaluation (masks 0–7)
 * Zero external dependencies — scans natively on iOS Camera, Android Camera & Google Lens.
 */

export function buildCareSheetHash(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;

  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x27d4eb2d) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31), 0x165667b1) >>> 0;
    h4 = Math.imul(h4 ^ (h1 + ch), 0x85ebca6b) >>> 0;
  }

  const hex = (n: number) => n.toString(16).padStart(8, '0').toUpperCase();
  return `TC-${hex(h1)}-${hex(h2)}-${hex(h3).slice(0, 4)}-${hex(h4).slice(0, 4)}`;
}

// ── GF(256) arithmetic (primitive polynomial 0x11D) ───────────────────────────
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function polyMul(p: number[], q: number[]): number[] {
  const out = new Array<number>(p.length + q.length - 1).fill(0);
  for (let i = 0; i < p.length; i++) {
    for (let j = 0; j < q.length; j++) {
      out[i + j] ^= gfMul(p[i], q[j]);
    }
  }
  return out;
}

function computeReedSolomon(data: number[], ecCount: number): number[] {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    gen = polyMul(gen, [1, GF_EXP[i]]);
  }
  const rem = [...data, ...new Array<number>(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = rem[i];
    if (factor !== 0) {
      for (let j = 1; j < gen.length; j++) {
        rem[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return rem.slice(data.length);
}

// ── ISO/IEC 18004 Version Specs (ECC Level L, Byte Mode) ──────────────────────
interface VersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  alignCenter: number | null;
}

const VERSION_SPECS: VersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecPerBlock: 7, blocks: 1, alignCenter: null },
  { version: 2, size: 25, dataCodewords: 34, ecPerBlock: 10, blocks: 1, alignCenter: 18 },
  { version: 3, size: 29, dataCodewords: 55, ecPerBlock: 15, blocks: 1, alignCenter: 22 },
  { version: 4, size: 33, dataCodewords: 80, ecPerBlock: 20, blocks: 1, alignCenter: 26 },
  { version: 5, size: 37, dataCodewords: 108, ecPerBlock: 26, blocks: 1, alignCenter: 30 },
  { version: 6, size: 41, dataCodewords: 136, ecPerBlock: 18, blocks: 2, alignCenter: 34 },
];

function stringToUtf8Bytes(input: string): number[] {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(input));
  }
  const out: number[] = [];
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return out;
}

function encodeFormatInfoL(mask: number): number {
  // ECC Level L indicator = 0b01
  const data = (0b01 << 3) | (mask & 7);
  let bits = data << 10;
  const poly = 0x537; // BCH(15,5) generator x^10 + x^8 + x^5 + x^4 + x^2 + x + 1
  for (let i = 14; i >= 10; i--) {
    if ((bits >> i) & 1) {
      bits ^= poly << (i - 10);
    }
  }
  return (((data << 10) | bits) ^ 0x5412) & 0x7fff;
}

function applyMaskPredicate(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function placeFormatBits(matrix: boolean[][], size: number, formatBits: number) {
  const bit = (i: number) => ((formatBits >> i) & 1) === 1;

  // Copy 1: around top-left finder (ISO/IEC 18004 Fig. 25)
  for (let i = 0; i <= 5; i++) matrix[8][i] = bit(14 - i);
  matrix[8][7] = bit(8);
  matrix[8][8] = bit(7);
  matrix[7][8] = bit(6);
  for (let i = 0; i <= 5; i++) matrix[5 - i][8] = bit(5 - i);

  // Copy 2: bottom-left vertical (bits 14..8) & top-right horizontal (bits 7..0)
  for (let i = 0; i < 7; i++) matrix[size - 1 - i][8] = bit(14 - i);
  matrix[size - 8][8] = true; // Mandatory dark module
  for (let i = 0; i < 8; i++) matrix[8][size - 8 + i] = bit(7 - i);
}

function evaluatePenalty(matrix: boolean[][], size: number): number {
  let score = 0;

  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === matrix[r - 1][c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }

  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = matrix[r][c];
      if (v === matrix[r][c + 1] && v === matrix[r + 1][c] && v === matrix[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) dark++;
    }
  }
  const pct = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return score;
}

/**
 * Encodes any UTF-8 text (up to 134 bytes) into a real, scannable ISO/IEC 18004 QR matrix.
 */
export function generateVerificationMatrix(text: string): boolean[][] {
  let bytes = stringToUtf8Bytes(text);
  if (bytes.length > 134) {
    bytes = bytes.slice(0, 134);
  }

  const neededDataBytes = bytes.length + 2;
  const spec =
    VERSION_SPECS.find((s) => s.dataCodewords >= neededDataBytes) ??
    VERSION_SPECS[VERSION_SPECS.length - 1];

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataWords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataWords.push(val);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataWords.length < spec.dataCodewords) {
    dataWords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  const blockSize = spec.dataCodewords / spec.blocks;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataWords.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(slice);
    ecBlocks.push(computeReedSolomon(slice, spec.ecPerBlock));
  }

  const allCodewords: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) allCodewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) allCodewords.push(ecBlocks[b][i]);
  }

  const bitStream: number[] = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) bitStream.push((cw >> i) & 1);
  }

  const { size } = spec;
  const base: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) base[rr][cc] = false;
        else if (r === 0 || r === 6 || c === 0 || c === 6) base[rr][cc] = true;
        else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) base[rr][cc] = true;
        else base[rr][cc] = false;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  if (spec.alignCenter !== null) {
    const ac = spec.alignCenter;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const rr = ac + dr;
        const cc = ac + dc;
        reserved[rr][cc] = true;
        base[rr][cc] =
          Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    base[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    base[i][6] = i % 2 === 0;
  }

  for (let i = 0; i <= 8; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 8 + i] = true;
    reserved[size - 1 - i][8] = true;
  }
  reserved[size - 8][8] = true;
  base[size - 8][8] = true;

  let bitIdx = 0;
  let goingUp = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = goingUp ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = col - offset;
        if (reserved[row][c]) continue;
        base[row][c] = bitIdx < bitStream.length ? bitStream[bitIdx] === 1 : false;
        bitIdx++;
      }
    }
    goingUp = !goingUp;
  }

  let bestScore = Number.POSITIVE_INFINITY;
  let bestMatrix: boolean[][] = base;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row, r) =>
      row.map((val, c) =>
        reserved[r][c] ? val : applyMaskPredicate(mask, r, c) ? !val : val
      )
    );
    placeFormatBits(candidate, size, encodeFormatInfoL(mask));
    const score = evaluatePenalty(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}
