# Whole-branch code review (G4) - Slice 9, ce04194..e605bbf

Reviewer: fresh-context Code Reviewer, read-only, on the branch head e605bbf (base ce04194, the plan commit). The
review was run on the 13 commits before the final fix wave; the fix wave (22d3363) was re-reviewed separately and is
recorded in `foundation-hardening-s9-fix-wave-report.md`.

**Verdict: approve with nits. Ready to merge: yes.** No Critical and no Important finding. Five Minor findings, all
documentation corrections, all fixed in the fix wave.

## Evidence the reviewer ran

- **Scope.** The library changed only in `ts/src/stages.ts` and `csharp/Contexel/Stages.cs`; `contexel/` (Python) is
  untouched. `.github`, `pyproject.toml`, `ts/package.json`, `ts/package-lock.json` and both `.csproj` files are
  unchanged. All four version fields still read 0.1.17. Neither `.superpowers` nor `parity/fuzz-corpus.json` is
  tracked.
- **Commits.** All 13 subjects are at most 72 characters (the longest is 66) and follow Conventional Commits. One
  author identity. No trailers. No drive path, scratch path, agent identifier or e-mail address in any body or added
  line.
- **Patterns.** Compared token by token with `contexel/stages.py` lines 176 to 184: every literal `i` and `s` in
  every alternative is converted (ignore, previous, prior, earlier, instructions, messages, prompts, disregard,
  system, assistant, and the tag form with its optional final `s`); the you-are-now pattern, `above`, `context`, `all`,
  `any` and `the` correctly stay as they were. No quantifier was added. A TypeScript probe over every non-surrogate
  character in one slot, run through the TypeScript `quarantine` and Python's, printed the same sets for both: `i`
  class 49, 69, 130, 131; `s` class 53, 73, 17f.
- **Vectors.** `python -m pytest tests/test_parity_cases.py tests/test_quarantine_builtin_letters.py
  tests/test_rescore_terms_cost.py -q` gave 295 passed, including the committed-equals-built test. `case_count` is
  238 (194 earlier, plus 35 `quarantine/builtin_*`, plus 9 `*/lone_surrogates_*`). The 194 earlier cases and every
  other section are identical to ce04194.
- **Review Focus (plan).** 1, 2, 3 and 5 are pinned by shared cases, per-port native tests or documents. 4 (.NET on
  Linux and macOS, Python 3.9 and 3.13) cannot be pinned here and is the first CI run of the pushed branch.
- **Cross-document consistency.** The case count 238, the cost model per mode (`docs/performance.md`, CHANGELOG,
  master plan, adoption page) and the statements of what the built-ins match agree. No README, CHANGELOG or ADR still
  says the built-ins diverge for U+0130, U+0131 or U+017F. `benchmarks/prose_sample.md` still says "by Python only":
  it is the frozen README copy the benchmarks measure and was correctly left alone.

## Findings (all Minor, all fixed in 22d3363)

- **M1** `docs/adr/002-csharp-parity.md`: "vectors are ASCII except the Slice 9 built-in marker cases" was false
  (88 of the 238 cases hold non-ASCII text).
- **M2** `docs/adr/007-vector-format-v2-and-differential-fuzz.md`: the lone-surrogate sentence cited ADR-001 4a and
  ADR-002 3; the section that puts lone surrogates outside the envelope is ADR-002 item 7.
- **M3** `docs/enterprise-adoption.md`: "a 20,000-case fuzz pass in all three ports" is wrong: the Python canon
  generates the corpus and TypeScript and C# replay it.
- **M4** ADR-007: the "all `true` with `normalize="nfc"`" parenthetical reads as covering the U+0130, U+0131 and
  U+017F rows; it holds only for the Kelvin `^key$` row.
- **M5** `docs/qa/foundation-hardening-s9-quarantine-timing.md`: "widened the six built-in markers" is wrong: five
  hold an `i` or `s`.

Nits: ADR-007 "the nine cases below" pointed at nothing; "the Python replay" (CHANGELOG, ADR-007) named a replay
Python does not have; the master plan's Slice 9 row still read "Planned".

## Deferred minors from the task reviews (triage by the reviewer)

Fix before merge: ADR-002 "ASCII" wording, ADR-007 nfc parenthetical, timing page "six markers", ADR-007 citation.
Not needed: the duplicated `flaggedBy` test helper; lower-bound counts in `test_quarantine_builtin_letters.py`;
look-alike lane probing only the first `i` and `s` (the shared `I` and `S` constants make one position
representative); the malformed-wrapper differences between the three decoders (latent, the generator never writes
them); the C# `[1.5]` test path; the weak wrapper-form test; asserts stripped under `python -O` (tooling only); the
`tools/` script polish; `docs/performance.md` not linked from the README; the count 35 going stale.

## Rulings made during the run, checked by the reviewer

All of the controller's rulings (Task 5: drop the unreproducible "72 outputs"; Task 6: widen the ratio bands and say
they are noisy; Task 7: narrow the Slice 8 note and attribute the "quadratic" wording to the review; Task 8:
dimension 2 becomes a Gap, two gap levels) were judged correct. Three plan-time rulings depart from the spec's
wording and are surfaced to the owner: S9-10 (the cost script lives in `tools/`, the spec says `benchmarks/`),
S9-11 (no repository text calls the cost quadratic, so nothing to correct) and S9-12 (no CHANGELOG entry for the eight
cases Slice 8's fix wave added; the spec asks for one).
