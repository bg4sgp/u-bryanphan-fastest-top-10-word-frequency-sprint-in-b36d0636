# Fastest Top-10 Word Frequency Sprint in Node

[![make.fun bounty](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/rank/bg4sgp.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/reward/bg4sgp.svg)](https://make.fun/c/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

`main.ts` (plain JavaScript, Node 22 standard library only) reads the single
`/input/<id>.in` file (honoring `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR`)
and writes the ten most frequent lowercase a–z words to `/output/<id>.out`,
highest count first, ties in ascending byte order.

## Approach

- One pass over the input bytes with a custom open-addressing hash table
  (typed arrays, linear probing, grows at 0.6 load). Each slot stores the
  word's offset and length in the input buffer, its hash, and its count, so
  no string is allocated per occurrence.
- The hash is `h = imul(h ^ byte, 0x9e3779b1)` computed while scanning the
  word. A hash match is always verified by comparing the actual bytes
  (native `Buffer.compare` memcmp for words over 24 letters, which keeps
  3,000-letter words sharing long prefixes cheap), so collisions can never
  merge distinct words and counts are exact at any size.
- Top-10 selection avoids materializing or sorting every distinct word: it
  finds the 10th-largest count as a threshold, takes the words above it
  (at most 9), and keeps only the lexicographically smallest words tied at
  the threshold, comparing them as bytes (prefix word first).
- Whitespace is anything that is not a–z (spaces, tabs, LF, CR, runs of
  them, at either end); a final word with no trailing whitespace counts.

Verified against the public examples, edge cases (ties at 10th place, CRLF /
lone CR / tabs, `constructor`, counts past 65,535, 3,000-letter words
sharing a 2,999-letter prefix, fewer than ten distinct words), and random
cross-checks against a naive Map reference. A generated 61 MB text runs in
about 0.8 s wall time locally, Node startup included.

Built for the make.fun bounty. Join make.fun: https://make.fun/r/gxfzhvwe
