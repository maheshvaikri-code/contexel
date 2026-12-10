# ADR-007 — Parity vectors v2 and cross-language differential fuzz

**Date:** 2026-11-19 · **Status:** accepted (cases format implemented in Slice 1; differential fuzz implemented in Slice 7) · **Amends:** ADR-001 §2, ADR-002 §2
**Deciders:** Chief Architect + human (fuzz slice approved 2026-11-19)

## Context
`vectors.json` stores expected outputs only. Stage arguments and edge inputs are
hand-copied into the generator, `parity.test.ts` and `ParityTests.cs`, so they can
drift. `merge`, `shaped` and `trace.report` have no vector. The 118k-case and
100k-pair fuzz runs cited in earlier ADRs were ad hoc and are not committed, so
they cannot be re-run.

## Decision
We will add a `cases` array (`{id, stage, args, input, expect | expect_error:{code}}`
and pipeline cases) generated from one Python case table; TypeScript and C#
replay it through one adapter per stage. Legacy sections stay until converted.
We will also add a **seeded differential fuzz**: `parity/generate_fuzz.py` emits
random cases inside the documented parity envelope; CI generates and replays them
in TypeScript and C#. Divergences are fixed or recorded as an ADR margin that
narrows the domain — never filtered silently.

## Alternatives considered
| Option | Pros | Cons | Why not |
|--------|------|------|---------|
| A (chosen) data-driven cases + generated fuzz | one place to add cases; reproducible fuzz; nothing large committed | one adapter per stage per port | — |
| B keep hand-copied vectors | no work | drift stays possible | the defect being fixed |
| C commit a large fuzz corpus | no generation step | repo bloat; stale corpora | regenerate instead |
| D property tests per port | local | not differential — cannot detect cross-language divergence | misses the real risk |

## Consequences
- Positive: adding a case touches only the generator; errors compared by `code`.
- Negative / debt: callable-valued arguments remain hand-written edges; fuzz may surface real port bugs (scope growth is the point).
- Invalidation triggers: fuzz runtime exceeding the CI budget; an envelope too narrow to be meaningful.

## The differential fuzz as built (Slice 7)
`parity/generate_fuzz.py` writes a seeded corpus (default seed 20261126, 20,000 cases, about 37 MB, never
committed) in the `cases` format of `vectors.json`; the Python canon computes every expectation. The
TypeScript (`ts/test/fuzz.test.ts`) and C# (`FuzzTests.cs`) suites replay it through the runners that replay
the shared vectors. `CONTEXEL_FUZZ_CASES` names the corpus file; unset, the replay does nothing locally (in
TypeScript the test is reported as skipped; in C# the three tests return at once and show as passed, because
xunit 2.9.2 has no dynamic skip) and **fails when `CI` is set**, so a job cannot go green by testing nothing
(the decision is a pure function in each suite, `decideCorpus` and `DecideCorpus`, with unit tests over synthetic
values, so a weakened guard fails a test; before Slice 8 no test would have noticed). CI and the release workflow
generate the corpus and set the variable in every job that runs the replays: the two parity jobs of
`ci.yml`, and in `release.yml` the TypeScript and C# test jobs and the npm and NuGet publish jobs
(`npm publish` runs `prepublishOnly`, which runs `npm test`, and `nuget-publish` re-runs the C# suite).
The generator draws only from `random.random()`, the one method Python keeps stable, so a seed gives the
same corpus on every Python and operating system; case `i` depends on `(seed, i)` alone, and `python parity/generate_fuzz.py --seed S --show I` prints one case.

**Domain.** The documented parity envelope (ADR-001 4a, ADR-002 3), and in addition: a case whose canon
output contains an integer-valued float at ANY stage (an empty query scores every record 0.0, which TypeScript
serializes as `0` and so counts differently downstream) is redrawn, and every redraw is counted in
`_meta.redrawn` (about one case in a thousand); a scalar or null item in a list of records appears only in
cases that expect `input.not_mapping` (a C# list holds mappings); text uses ASCII, Latin-1, BMP CJK, Hangul
and Cyrillic letters, astral letters, emoji, combining marks, control characters and quote characters, U+0130,
and a Greek capital sigma that is final, not final, or behind an apostrophe (all of which `rescore` reads in
every field since Slice 8), and records carry non-string values and wide numbers (down to 5e-324, up to
2^53 - 1) that the text stages read. The stemmer's undoubling guard (three-code-point bases such as `added`) is
reached by the generator's two-letter roots.

**Margins the domain excludes** (each was measured by allowing the character class, then excluded):
1. *Astral letters in text that `rescore` reads*, *U+0130* and *the Greek sigmas U+03A3 and U+03C2*: **fixed in
   Slice 8, no longer excluded.** Slice 7 left them out because the C# word tokenizer and `ToLowerInvariant`
   differed from Python (135 divergences in 20,000 cases for astral letters, 31 in 6,000 for U+0130). Slice 8 made C#
   tokenize by code point and lower-case as `str.lower()` does (ADR-002 item 7), widened the generator, and replayed
   five seeds of 20,000 cases: 0 divergences in TypeScript and C#, where the old C# tokenizer gave 62 to 70 per seed
   (45, 30 and 10 for astral letters, U+0130 and sigma on one seed, measured one class at a time).
2. *Other case-special characters* (U+0131, U+017F, U+00DF, U+212A, U+212B, U+1E9E and U+01C5: the whole of
   `EXCLUDED` in `parity/generate_fuzz.py`): ADR-001 and ADR-002
   already record that the runtimes' case tables differ for `quarantine`'s case-insensitive matching
   (U+212A against `[A-Z]` diverged once in 20,000 cases in TypeScript). All are excluded as case-special.
   Of these, U+0131 and U+01C5 were allowed in one 6,000-case run and diverged in neither port; they stay
   excluded with the rest.
3. *Case-insensitive `quarantine` matching of U+0130, U+0131, U+017F and U+212A* (found while widening the domain;
   the case-insensitive margin of ADR-001 and ADR-002). Matching follows each language's regular-expression engine:
   Python treats U+0130 (capital I with dot above) and U+0131 (dotless i) as `i`, U+017F (long s) as `s` and U+212A
   (Kelvin sign) as `k`; TypeScript's `RegExp(p, "i")` without the `u` flag treats none of the four that way; .NET's
   `IgnoreCase | CultureInvariant` treats U+212A as `k` and none of the other three.
   **Resolved for the six built-in markers (Slice 9, 2026-12-03).** Python equates exactly these four characters with an
   ASCII letter (measured over its 2,917 case-equivalence pairs on 3.12), and the shipped markers hold a literal `i` and
   `s` and no `k`. The TypeScript and C# built-ins now spell every `i` as the class `[i\u0130\u0131]` and every `s` as
   `[s\u017F]`, so all three ports quarantine `ignore all previous instructions` written with U+0131 for every `i`, and
   the other spellings. Shared cases (`quarantine/builtin_*`: 35 cases, among them a lane over every `i` and `s`
   position of fifteen marker spellings) pin it, and look-alike letters (fullwidth, Cyrillic, `i` + U+0307, and the Kelvin sign U+212A, which Python folds only to `k`)
   stay unmatched. TypeScript and C# therefore drop or flag records they used to keep (an upgrade note says so).
   **Retained margin: caller-supplied patterns.** They are compiled as written and follow each engine's case rules,
   so `[A-Z]{3,}` on `a` + U+0130 + `b`, `secret|key` on U+017F + `ecret` and `^i$` on U+0131 are `true` in Python and
   `false` in TypeScript and C#, and `^key$` on U+212A + `ey` is `true` in Python and C# and `false` in TypeScript (the Kelvin-sign
   `^key$` row is `true` in all three ports with `normalize="nfc"`, which turns the Kelvin sign into `K`; NFC leaves
   U+0130, U+0131 and U+017F alone, so the other rows do not change). These native results are pinned per port
   (`tests/test_quarantine_builtin_letters.py`, `ts/test/rescore-modes.test.ts`,
   `csharp/Contexel.Tests/RescoreModeTests.cs`) and are not shared cases. A caller who needs the same coverage in every
   port names the characters in the pattern. Folding the scanned text instead was rejected: it changes what customer
   patterns match (negated classes, case-sensitive sub-expressions), adds a scan and an allocation to every record, and
   needs a pinned Unicode algorithm. The general fuzz still does not draw U+0131, U+017F or U+212A (margin 2) and puts
   U+0130 only alone or before ASCII letters, so the targeted shared cases above cover the built-ins; a future word
   such as `a` + U+0130 + `b` would surface the retained margin: record it here, do not filter it. `quarantine` is a
   tripwire for crude, verbatim markers, not a security boundary.

**Lone surrogates in the vectors (Slice 9).** `vectors.json` is UTF-8 text, which cannot carry a lone UTF-16
surrogate, and .NET's JSON reader throws when a string read from a lone-surrogate escape is used, so the envelope
excluded them (ADR-002 item 7) and no shared case pinned what the ports do with one. Measured first: nine
texts holding a lone high or low surrogate (alone, beside or between letters, or two lone halves in a row), scored
by `rescore` in the three modes and scanned by `quarantine` with the built-in markers and the patterns `a.b`, `^.$`
and `[^a]`, gave the same results in Python, TypeScript and C#, so there was no divergence to fix; nine shared cases
(`rescore/lone_surrogates_*`, `quarantine/lone_surrogates_*`) pin those verdicts, together with a valid surrogate
pair as a control record. The format gains one
additive convention so that this stays pinned: a string that holds a lone surrogate is written as
`{"$utf16": [UTF-16 code units]}`. `parity/generate_vectors.py` writes it (`parity_cases.encode_utf16`), and
`tests/test_parity_cases.py` (through `parity_cases.decode_utf16`, in its committed-equals-built check),
`ts/test/runner.ts` (`decodeUtf16`) and `csharp/Contexel.Tests/VectorData.cs` read it. The key is
reserved: an object whose only key is `$utf16` is always a wrapper, and one with other keys is data. Strings
without a lone surrogate, and the 229 earlier cases, keep their form byte for byte. A Python string has no pairs,
so the encoder refuses a high surrogate directly followed by a low one (TypeScript and C# read that as one
character): write the character instead. A key cannot hold a lone surrogate, and the fuzz generator does
not draw them.

**Findings fixed.** The C# case adapter did not pass `truncate_field`'s `suffix` argument (the library did);
fixed, with three shared cases. A defect of the kind the fuzz is for: with the budget floor of
`truncate_field` changed from 1 to 0 in either port the shared vectors stayed green and 112 fuzz cases failed.

**Process.** A divergence is either fixed (the fix adds a shared case to `parity/parity_cases.py`, so the
vectors keep it) or recorded here as a margin that narrows the domain, and the generator is narrowed in the
same change. Nothing is filtered silently: redraws are counted and the replays name every divergence.
