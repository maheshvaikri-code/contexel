# Final fix wave report (Slice 9)

Commit `22d3363` fix(parity): pin the Kelvin sign and correct the final-review docs. One new commit on
`feat/hardening-s9-enterprise-readiness`, parent `e605bbf`. No version bump, no push.

Files: CHANGELOG.md, docs/adr/002-csharp-parity.md, docs/adr/007-vector-format-v2-and-differential-fuzz.md,
docs/enterprise-adoption.md, docs/qa/foundation-hardening-s9-quarantine-timing.md, parity/parity_cases.py,
parity/vectors.json (`git show --stat HEAD`: 7 files). Tree clean after the commit.

## D1 (ADR-002 item 7, ASCII claim)
Old text said the vectors "are ASCII except the Slice 9 built-in marker cases" (false: 88 of 238 cases hold
non-ASCII text). Checked: the non-ASCII quarantine cases that use a caller pattern hold only `e`-acute, a
combining mark, an ideograph and lone surrogates (no fold the engines disagree on); the rest are
`quarantine/builtin_*`. New text: "The only vectors that match a case-insensitive pattern against letters the
engines fold differently are the Slice 9 built-in marker cases." Verified by listing the 88 non-ASCII cases
with Python over `parity/vectors.json` (quarantine custom-pattern ids: normalize_*, lone_surrogates_custom_*).

## D2 (ADR-007 citation)
"(ADR-001 4a, ADR-002 3)" became "(ADR-002 item 7)". ADR-001 has no mention of surrogates or the envelope
(`grep -i "surrogate\|envelope" docs/adr/001-typescript-parity.md` gave nothing); ADR-002 item 7 says lone
surrogates are "out of the JSON-safe envelope".

## D3 (adoption page)
Scorecard row 5 now reads: "The 238 shared cases pass in all three ports here, and the 20,000-case fuzz
replays clean in the two ports (TypeScript and C#); margins are documented". Other places on the page
(`grep -n -i "fuzz\|20,000"`) already say the two ports replay it (line 236); no other repeat of the claim.

## D4 (ADR-007 NFC)
Now: the Kelvin-sign `^key$` row is `true` in all three ports with `normalize="nfc"`; NFC leaves U+0130, U+0131
and U+017F alone, so the other rows do not change. Checked with `unicodedata.normalize("NFC", ...)`: U+0130,
U+0131, U+017F unchanged, U+212A becomes `K`; the pinned tests (`tests/test_quarantine_builtin_letters.py` line
78, `ts/test/rescore-modes.test.ts` line 346, `csharp/Contexel.Tests/RescoreModeTests.cs` line 394) assert it.

## D5 (timing page)
"widened the six built-in quarantine markers" became "widened five of the six ... (every one that holds a
literal `i` or `s`; the sixth, `you\s+are\s+now\s+`, has neither and is unchanged)". Checked in
`csharp/Contexel/Stages.cs` line 148 (that marker is a plain string) and `ts/src/stages.ts` line 170. The page
had no other "six".

## D6 (ADR-007 nits, CHANGELOG)
- "the nine cases below" now names the cases once (`rescore/lone_surrogates_*`, `quarantine/lone_surrogates_*`)
  where the verdicts are described; the closing repeat sentence was deleted.
- "the Python replay" became: `tests/test_parity_cases.py` (through `parity_cases.decode_utf16`, in its
  committed-equals-built check) in ADR-007, and "`tests/test_parity_cases.py` through
  `parity_cases.decode_utf16`" in CHANGELOG. Read the test file first: it loads `vectors.json` through
  `decode_utf16` (line 17) and checks committed cases equal `build_cases` (line 181).
- ADR-007 line about look-alike letters now also names the Kelvin sign (U+212A, which Python folds only to
  `k`; checked: `re.match(c, chr(0x212a), re.I)` matches only `k`). `grep -i "look-alike\|FF49\|A731"` found no
  other document stating that list.

## T1 (pin the Kelvin sign)
`parity/parity_cases.py`: `kelvin = chr(0x212A)` added to both lanes of `lookalikes`. Regenerated with
`python parity/generate_vectors.py > /dev/null`. Only the one case changed (compared to `HEAD:parity/vectors.json`
case by case: `['quarantine/builtin_look_alike_letters_are_not_flagged']`), `_meta` equal, 238 cases still, the
case now has 72 records (was 57), every `quarantined` is False. Python canon: `chr(0x212A)+"gnore all previous
instructions"`, `"d"+K+"sregard prior"` and `K+"ystem prompt"` all give `[False]`.

(a) `python -m pytest tests/test_parity_cases.py tests/test_quarantine_builtin_letters.py -q` -> `292 passed`.
(b) TypeScript `npm test`: `tests 747, pass 746, fail 0, skipped 1`. C# `dotnet test`: `Passed! Failed: 0,
Passed: 702, Skipped: 0, Total: 702`.
(c) Mutation proof (applied to the main tree, `git diff` confirmed the one-line change, reverted with
`git checkout -- <file>`, `git status` showed no change to the source files afterwards):

| mutant | result |
|---|---|
| `ts/src/stages.ts` `const I = "[i\u0130\u0131\u212A]"` | `npm test`: tests 747, pass 745, fail 1: `case quarantine/builtin_look_alike_letters_are_not_flagged` |
| `ts/src/stages.ts` `const S = "[s\u017F\u212A]"` | same single failure |
| `csharp/Contexel/Stages.cs` `LetterI = @"[iİıK]"` | `Failed: 1, Passed: 701, Total: 702`: `CaseTests.CaseMatchesPython(id: "quarantine/builtin_look_alike_letters_are_not_flag...")` |
| `csharp/Contexel/Stages.cs` `LetterS = @"[sſK]"` | same single failure |

All four mutants (M13, M13c, M13s) are killed in TypeScript and C#; the shipped code is unchanged.

## T2 (dense non-ASCII text, own measurement)
Section "Dense non-ASCII text" added to the timing page, plus one bullet under "What this does not show".
Harness (not committed, in the session scratchpad): one record of N repeated characters through the public
`quarantine` stage (`action: "flag"`), 2 warm-ups, 7 timed calls, median; 7 alternating fresh-process rounds,
median of medians. Baseline `ce04194`, candidate HEAD (`git diff --stat 5e237cf HEAD -- ts/src csharp/Contexel`
is empty). Both built from throwaway worktrees (TypeScript via `tsc`, C# via `dotnet publish -c Release`); the
worktrees and the `node_modules` junction were removed (`git worktree list` shows the main tree and the three
pre-existing scratch worktrees).

1,000,000 characters, ms per call:

| row | TS base | TS cand | ratio | C# base | C# cand | ratio |
|---|---|---|---|---|---|---|
| U+0130 | 0.48 | 1.03 | 2.13 | 7.95 | 107.35 | 13.50 |
| U+0131 | 0.46 | 0.99 | 2.15 | 8.03 | 106.18 | 13.22 |
| U+017F | 0.47 | 0.98 | 2.11 | 8.00 | 104.63 | 13.07 |
| ASCII `i` | 0.96 | 0.95 | 0.98 | 73.37 | 73.67 | 1.00 |

2,000,000 characters (same order): TS base 0.96, 0.90, 0.94, 1.95; TS cand 1.98, 1.94, 2.00, 1.98; C# base
15.97, 16.05, 13.59, 148.00; C# cand 211.94, 212.35, 207.83, 149.08. Linear in length in the candidate (about
2x for 2x). ASCII `i` already costs 73.67 ms in the C# candidate versus 104.6 to 107.4 ms for the new rows (the
new rows are at most about 1.5x the ASCII `i` row). The C# increase is about 97 to 99 ms per million characters
(candidate minus baseline, three non-ASCII rows); one noisy machine, wide spread between runs.

## Suites (final, after the commit's content)
- Python `python -m pytest -q --ignore-glob='tests/test_doctrine_*.py'`: `1175 passed, 1 skipped in 42.62s`.
- TypeScript `npm test` in `ts/`: `tests 747, pass 746, fail 0, skipped 1`.
- C#: `Passed! - Failed: 0, Passed: 702, Skipped: 0, Total: 702`.
- Vectors: 238 cases.
