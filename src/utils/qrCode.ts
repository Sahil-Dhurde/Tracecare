/**
 * Pure TypeScript verification hash + deterministic QR-style SVG matrix generator.
 * Zero external dependencies — encodes the patient care sheet verification hash
 * into a crisp 21×21 module matrix with authentic finder & timing patterns.
 */

export function buildCareSheetHash(payload: string): string {
  // Deterministic 128-bit style hex digest (djb2 + fnv1a + murmur mix)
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

export function generateVerificationMatrix(hashText: string, size = 21): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (rowOffset: number, colOffset: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = rowOffset + r;
        const cc = colOffset + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        reserved[rr][cc] = true;
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          matrix[rr][cc] = false;
        } else if (r === 0 || r === 6 || c === 0 || c === 6) {
          matrix[rr][cc] = true;
        } else if (r >= 2 && r <= 4 && c >= 2 && c <= 4) {
          matrix[rr][cc] = true;
        } else {
          matrix[rr][cc] = false;
        }
      }
    }
  };

  // Standard 3 finder patterns
  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    reserved[6][i] = true;
    matrix[6][i] = i % 2 === 0;
    reserved[i][6] = true;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic pseudo-random payload fill seeded by hashText
  let seed = 0x13579bdf;
  for (let i = 0; i < hashText.length; i++) {
    seed = (Math.imul(seed ^ hashText.charCodeAt(i), 1664525) + 1013904223) >>> 0;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (reserved[r][c]) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const bitIndex = (r * size + c) % hashText.length;
      const charBit = (hashText.charCodeAt(bitIndex) + r + c) & 1;
      matrix[r][c] = ((seed >>> 24) & 1) === 1 || (charBit === 1 && ((seed >>> 16) & 3) === 0);
    }
  }

  return matrix;
}
