// Top-10 word frequency: count lowercase a-z words, highest count first,
// ties in ascending byte (lexicographic) order.
//
// One pass over the input bytes with a custom open-addressing hash table.
// Each slot stores the word's offset/length in the input buffer, its hash
// and its count, so no string is allocated per occurrence. A hash match is
// always verified by comparing the actual bytes (native memcmp for long
// words), so hash collisions can never merge distinct words. The top 10
// are then picked by a count threshold: words above it (at most 9) plus
// the lexicographically smallest words tied at it, compared as bytes.
const fs = require('fs');

function solve(buf) {
  const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
  const n = buf.length;

  let cap = 16384;
  while (cap < n / 12 && cap < 262144) cap <<= 1;
  let mask = cap - 1;
  let starts = new Int32Array(cap);
  let lens = new Int32Array(cap);
  let counts = new Int32Array(cap);
  let hashes = new Int32Array(cap);
  let slots = new Int32Array(16384); // occupied slot indices, for selection/rehash
  let used = 0;

  let i = 0;
  outer:
  for (;;) {
    let c = b[i];
    while (!(c >= 97 && c <= 122)) { // skip whitespace (anything not a-z; also catches end-of-buffer)
      i++;
      if (i >= n) break outer;
      c = b[i];
    }
    const start = i;
    let h = 0;
    do {
      h = Math.imul(h ^ c, 0x9e3779b1);
      i++;
      c = b[i]; // undefined past the end: fails the a-z test, ends the word
    } while (c >= 97 && c <= 122);
    const len = i - start;

    let idx = (h ^ (h >>> 16)) & mask;
    for (;;) {
      const cnt = counts[idx];
      if (cnt === 0) {
        starts[idx] = start;
        lens[idx] = len;
        counts[idx] = 1;
        hashes[idx] = h;
        if (used === slots.length) {
          const bigger = new Int32Array(used * 2);
          bigger.set(slots);
          slots = bigger;
        }
        slots[used] = idx;
        used++;
        if (used * 5 > cap * 3) { // load > 0.6: grow and rehash
          const oS = starts, oL = lens, oC = counts, oH = hashes;
          cap <<= 1;
          mask = cap - 1;
          starts = new Int32Array(cap);
          lens = new Int32Array(cap);
          counts = new Int32Array(cap);
          hashes = new Int32Array(cap);
          for (let j = 0; j < used; j++) {
            const oj = slots[j];
            const hh = oH[oj];
            let k = (hh ^ (hh >>> 16)) & mask;
            while (counts[k] !== 0) k = (k + 1) & mask;
            starts[k] = oS[oj];
            lens[k] = oL[oj];
            counts[k] = oC[oj];
            hashes[k] = hh;
            slots[j] = k;
          }
        }
        break;
      }
      if (hashes[idx] === h && lens[idx] === len) {
        const s0 = starts[idx];
        let eq;
        if (len > 24) {
          eq = buf.compare(buf, s0, s0 + len, start, start + len) === 0;
        } else {
          eq = true;
          for (let j = 0; j < len; j++) {
            if (b[s0 + j] !== b[start + j]) { eq = false; break; }
          }
        }
        if (eq) { counts[idx] = cnt + 1; break; }
      }
      idx = (idx + 1) & mask;
    }
  }

  if (used === 0) return '';

  // Threshold: the 10th largest count (or the smallest, if fewer distinct).
  const top = [];
  for (let j = 0; j < used; j++) {
    const cnt = counts[slots[j]];
    if (top.length < 10) {
      top.push(cnt);
      if (top.length === 10) top.sort((x, y) => x - y);
    } else if (cnt > top[0]) {
      top[0] = cnt;
      top.sort((x, y) => x - y);
    }
  }
  let thresh = top[0];
  if (top.length < 10) for (let j = 1; j < top.length; j++) if (top[j] < thresh) thresh = top[j];

  const above = [];
  const ties = [];
  for (let j = 0; j < used; j++) {
    const idx = slots[j];
    const cnt = counts[idx];
    if (cnt > thresh) above.push(idx);
    else if (cnt === thresh) ties.push(idx);
  }

  // Byte-wise lexicographic compare of two table words (prefix first).
  function cmpWord(x, y) {
    const sx = starts[x], sy = starts[y], lx = lens[x], ly = lens[y];
    if (lx > 24 && ly > 24) return buf.compare(buf, sy, sy + ly, sx, sx + lx);
    const m = lx < ly ? lx : ly;
    for (let j = 0; j < m; j++) {
      const d = b[sx + j] - b[sy + j];
      if (d !== 0) return d;
    }
    return lx - ly;
  }

  const need = Math.min(10, used) - above.length;
  let chosen;
  if (ties.length <= need) {
    chosen = ties;
  } else {
    // Keep the `need` lexicographically smallest tied words.
    chosen = [];
    for (let j = 0; j < ties.length; j++) {
      const t = ties[j];
      if (chosen.length < need) {
        chosen.push(t);
        if (chosen.length === need) chosen.sort(cmpWord);
      } else if (cmpWord(t, chosen[need - 1]) < 0) {
        chosen[need - 1] = t;
        chosen.sort(cmpWord);
      }
    }
  }

  const final = above.concat(chosen);
  final.sort((x, y) => (counts[y] - counts[x]) || cmpWord(x, y));
  let out = '';
  for (let j = 0; j < final.length; j++) {
    const idx = final[j];
    out += buf.toString('latin1', starts[idx], starts[idx] + lens[idx]) + ' ' + counts[idx] + '\n';
  }
  return out;
}

function main() {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  let name = null;
  try {
    const files = fs.readdirSync(inDir);
    for (let i = 0; i < files.length; i++) {
      if (files[i].endsWith('.in')) { name = files[i]; break; }
    }
  } catch (e) { /* no input dir: fall through to stdin */ }
  if (name === null) {
    process.stdout.write(solve(fs.readFileSync(0)));
    return;
  }
  const out = solve(fs.readFileSync(inDir + '/' + name));
  const outPath = outDir + '/' + name.slice(0, -3) + '.out';
  try {
    fs.writeFileSync(outPath, out);
  } catch (e) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(outPath, out);
  }
}

main();
