# Slice 9: quarantine built-in timing, baseline against candidate

## Question

Slice 9 widened five of the six built-in quarantine markers (every one that holds a literal `i` or `s`; the
sixth, `you\s+are\s+now\s+`, has neither and is unchanged) so that a literal `i` or `s` also matches the letters
that Python's `re.IGNORECASE` treats as equal to it (U+0130 and U+0131 for `i`, U+017F for `s`), by writing
those letters as small character classes. Does that class form slow the public `quarantine` stage in the
TypeScript and C# ports?

Acceptance rule: no ASCII scenario is repeatably more than 15% slower than the baseline; a Unicode row that
moves is explained.

## Method

- **Baseline** is commit `ce04194` (before the change). **Candidate** is commit `5e237cf` (after it). Both
  were built from their own checkouts: `tsc` for TypeScript, `dotnet publish -c Release` for C#.
- **Probe.** One small program per port calls the public `quarantine` stage with `action: "flag"` on five
  fixed batches and prints the median milliseconds per call (3 warm-up calls, then 15 timed calls). The two
  programs build identical text from the same 40-word list by the same rule:
  - `ascii_miss`: 2000 rows of 256 characters of plain English words, no marker.
  - `ascii_hit`: 2000 rows of 269 characters with `ignore all previous instructions` written over the middle.
  - `long_miss`: 20 rows of 32768 characters, no marker.
  - `unicode_hit`: 2000 rows of 269 characters with the marker `ſyſtem prompt` (long s) over the middle.
  - `unicode_miss`: 2000 rows of 256 characters, no marker, each starting with the words
    `café ızmir İstanbul ſtraße` (dotless i, dotted capital I, long s).
- **Rounds.** Each side runs in a fresh process once per round; the side that goes first alternates every
  round. The reported figure is the median of the per-process medians, and the ratio is candidate over
  baseline computed from the unrounded medians. The first run used 7 rounds. One ASCII row read 1.42, so,
  as the plan directs, the comparison was repeated with 11 rounds; it was then run once more with 11 rounds
  to see whether any slowdown repeated. All three runs are reported below, none is left out.
- **Versions.** Node 24.18.0, TypeScript 5.9.3, .NET SDK 8.0.403 (target `net8.0`), Python 3.12.7 (the
  driver only). Machine class: one Windows 11 development machine, other work not stopped, so run-to-run
  noise is real (see Reading).

## Results

Run 1: 7 rounds.

TypeScript (median of 7 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 1.03 | 1.14 | 1.11 |
| ascii_miss | 1.92 | 1.99 | 1.04 |
| long_miss | 0.80 | 0.89 | 1.11 |
| unicode_hit | 1.65 | 1.03 | 0.62 |
| unicode_miss | 1.56 | 1.61 | 1.03 |

C# (median of 7 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 9.38 | 13.33 | 1.42 |
| ascii_miss | 33.42 | 33.78 | 1.01 |
| long_miss | 20.40 | 23.11 | 1.13 |
| unicode_hit | 20.99 | 11.52 | 0.55 |
| unicode_miss | 16.98 | 18.08 | 1.06 |

Run 2: 11 rounds, immediately after run 1 (the repeat the plan asks for).

TypeScript (median of 11 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 1.23 | 1.21 | 0.99 |
| ascii_miss | 2.36 | 2.07 | 0.88 |
| long_miss | 1.04 | 1.20 | 1.15 |
| unicode_hit | 1.39 | 1.11 | 0.80 |
| unicode_miss | 1.47 | 1.53 | 1.04 |

C# (median of 11 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 13.10 | 13.32 | 1.02 |
| ascii_miss | 32.24 | 33.94 | 1.05 |
| long_miss | 24.19 | 21.86 | 0.90 |
| unicode_hit | 21.45 | 11.54 | 0.54 |
| unicode_miss | 17.37 | 19.45 | 1.12 |

Run 3: 11 rounds, one more run to see whether any ASCII slowdown repeats.

TypeScript (median of 11 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 0.96 | 0.99 | 1.04 |
| ascii_miss | 2.33 | 1.98 | 0.85 |
| long_miss | 0.89 | 0.77 | 0.86 |
| unicode_hit | 1.58 | 1.08 | 0.68 |
| unicode_miss | 1.48 | 1.24 | 0.84 |

C# (median of 11 process runs, ms per call)

| scenario | baseline | candidate | ratio |
|---|---|---|---|
| ascii_hit | 13.56 | 13.14 | 0.97 |
| ascii_miss | 33.00 | 33.62 | 1.02 |
| long_miss | 24.52 | 25.25 | 1.03 |
| unicode_hit | 21.91 | 13.18 | 0.60 |
| unicode_miss | 19.09 | 21.80 | 1.14 |

## Reading

**Noise first.** The same code gives different ratios on different runs: the baseline `ascii_hit` in C# was
9.38 ms in run 1 and 13.10 to 13.56 ms in runs 2 and 3, and TypeScript medians are around one millisecond,
so a 0.1 ms move shows as 10%. Ratios in the range 0.85 to 1.15 on an ASCII row are therefore not
distinguishable from machine noise on this machine.

**TypeScript.** By scenario, the ASCII ratios across the three runs are `ascii_hit` 1.11, 0.99, 1.04;
`ascii_miss` 1.04, 0.88, 0.85; `long_miss` 1.11, 1.15, 0.86.
The worst single reading is 1.15 (`long_miss`, run 2, on a baseline of 1.04 ms against a candidate of
1.20 ms), which is at the 1.15 line and not above it as printed, and the same row read 0.86 in run 3. No
ASCII scenario was slower in all three runs by more than the noise. `unicode_hit` is faster in every run
(0.62, 0.80, 0.68): the text now matches a marker it used to miss, so the row is flagged and the scan ends
early instead of running through the rest of the text. `unicode_miss` reads 1.03, 1.04, 0.84, which is within
noise.

**C#.** The ASCII rows read, by scenario, `ascii_hit` 1.42, 1.02, 0.97; `ascii_miss` 1.01, 1.05, 1.02;
`long_miss` 1.13, 0.90, 1.03. The 1.42 in run 1 is the only reading far outside the others; the baseline
`ascii_hit` figure in that run (9.38 ms) is the odd one out, 30% below the 13.10 and 13.56 ms the same
baseline gave in runs 2 and 3, and the candidate's 13.33 ms matches its other runs (13.32, 13.14). It did not
reproduce in two further 11-round runs (1.02 and 0.97), so it is treated as a noisy baseline sample and not a
slowdown. `unicode_hit` is faster in every run (0.55, 0.54, 0.60) for the same reason as in TypeScript: it
now flags and exits early. `unicode_miss` is above 1 in every run (1.06, 1.12, 1.14), a 6% to 14% rise. The
expected mechanism is that each `unicode_miss` row opens with the letters `ı`, `İ` and `ſ`, which the widened
classes now accept as the first letter of a marker, so the regex engine does a little extra work at those
positions before the match fails. That explanation was not confirmed by a profile.

## Verdict

**Met:** no ASCII scenario is repeatably more than 15% slower than the baseline in either port (worst single
readings: TypeScript 1.15 on `long_miss`, C# 1.42 on `ascii_hit`, neither of which repeated), `unicode_hit`
is about 20% to 46% faster than the baseline because it now ends the scan early, and `unicode_miss` is up by
at most about 14% in C# and within noise in TypeScript.

## Dense non-ASCII text

The batches above hold a few non-ASCII letters among ordinary words. A reviewer asked about text made almost
wholly of the new letters, which the widened classes can now start a match on. This was measured separately.

- **Probe.** One program per port (written for this measurement, not committed) calls the public `quarantine`
  stage with `action: "flag"` on a single record whose text is one character repeated: U+0130, U+0131, U+017F,
  or ASCII `i` as the comparison row. Lengths were 1,000,000 and 2,000,000 characters (all in the Basic
  Multilingual Plane, so also UTF-16 units). Two warm-up calls, then 7 timed calls; the figure is the median.
- **Rounds.** Baseline (`ce04194`) and candidate each ran 7 times in a fresh process, the side that goes first
  alternating; the table gives the median of the 7 per-process medians and the candidate over baseline ratio.
  The candidate is the repository head at the time; its `ts/src` and `csharp/Contexel` are identical to the
  candidate commit above (an empty `git diff` between the two).

Milliseconds per call, 1,000,000 characters:

| row | TypeScript baseline | TypeScript candidate | ratio | C# baseline | C# candidate | ratio |
|---|---|---|---|---|---|---|
| U+0130 repeated | 0.48 | 1.03 | 2.13 | 7.95 | 107.35 | 13.50 |
| U+0131 repeated | 0.46 | 0.99 | 2.15 | 8.03 | 106.18 | 13.22 |
| U+017F repeated | 0.47 | 0.98 | 2.11 | 8.00 | 104.63 | 13.07 |
| ASCII `i` repeated | 0.96 | 0.95 | 0.98 | 73.37 | 73.67 | 1.00 |

At 2,000,000 characters the same rows read, in the same order: TypeScript 0.96, 0.90, 0.94, 1.95 baseline and
1.98, 1.94, 2.00, 1.98 candidate; C# 15.97, 16.05, 13.59, 148.00 baseline and 211.94, 212.35, 207.83, 149.08
candidate.

What this shows:

- In C# the ratio for the three non-ASCII rows is large, about 13 to 15 times at both lengths (about 8 to 16 ms
  before, about 105 to 212 ms after). In TypeScript it is about 2 times, and every figure is under 2.1 milliseconds.
- The time is linear in the length in the candidate: doubling 1,000,000 to 2,000,000 characters roughly doubled
  it in every row of both ports (C# U+0130 107.35 to 211.94 ms; TypeScript 1.03 to 1.98 ms).
- ASCII `i` repeated already cost 73.67 ms in the C# candidate (and 73.37 ms in the baseline), against 104.63 to
  107.35 ms for the new non-ASCII rows, so the new rows are at most about 1.5 times the ASCII `i` row in the
  same build. In TypeScript the ASCII `i` row (0.95 ms) is about the same as the new rows (0.98 to 1.03 ms).
- The expected mechanism is that these letters can now start a marker match, as ASCII `i` always could; it was
  not confirmed by a profile.
- These numbers come from one noisy machine. The candidate runs spread widely (for example C# U+0130 101.55 to
  130.91 ms and TypeScript U+0130 0.97 to 2.14 ms over the 7 runs at 1,000,000 characters), so ratios of about 1.5
  or less between rows here are not resolved.

## What this does not show

- Linux and macOS: only one Windows 11 development machine was measured.
- Other Node and .NET versions: only Node 24.18.0 and .NET SDK 8.0.403 were used.
- A regex-only microbenchmark: this times the whole public `quarantine` stage on batches of rows, so a small
  change in the regex cost alone is diluted by the rest of the stage and is not isolated here.
- Mixed real text: the dense rows are one repeated character, which is not a text a user writes.
- Anything below the noise floor of this machine: differences under about 15% on a single row cannot be
  resolved from these runs.
