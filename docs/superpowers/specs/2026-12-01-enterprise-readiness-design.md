# Slice 9: Open Findings and Enterprise Readiness — Design

**Date:** 2026-12-01 · **Status:** approved in conversation, awaiting written-spec review · **Class:** L
**Branch:** `feat/hardening-s9-enterprise-readiness`, cut from `feat/hardening-s8-pre-release-fixes` (`00a63dd`, PR #14)
**Roles:** Chief Architect (design), Backend/Interop Engineers (build), Code Reviewer, QA, Security Reviewer, CISO view on the quarantine fold

## 1. Purpose

Close every defect still open after Slice 8, and produce an honest, evidence-based assessment of how well
Contexel supports enterprise adoption. Contexel is deterministic, dependency-free context shaping with a
Python canon and TypeScript and C# ports held to shared parity vectors (`parity/vectors.json`) and a seeded
differential fuzz. "Fix everything" is read as the open defects below. The 0.2.0 tag, claims phase 2, the
scheduled multi-seed fuzz and the other Slice 6 leftovers are not in this slice.

The user's standing instruction applies throughout: do not make mistakes; when unsure, ask or report blocked;
bad work is worse than no work. Nothing is pushed, merged, tagged or published without the user's word.

## 2. Workstreams

### A. Quarantine: the ports match Python (decided by the user)

**Defect.** Python's `quarantine` quarantines text that TypeScript and C# keep when the text contains
U+0130, U+0131, U+017F or U+212A (U+212A only in TypeScript; .NET already folds it). Example: the built-in
marker `ignore all previous instructions` written with U+0131 for every `i` is caught by Python and missed by
the other two. Recorded in ADR-007 margin 3.

**Measured basis.** Of Python 3.12.7's 2,917 case-equivalence pairs, the only characters that Python equates
with an ASCII letter are exactly those four (`i`: U+0130, U+0131; `s`: U+017F; `k`: U+212A). The other 62
non-simple pairs are between non-ASCII letters (Greek variants, Cyrillic extras, the micro sign and similar).

**Design.** In TypeScript and C#, `quarantine` folds the text it scans, one code point to one code point:
U+0130 to `i`, U+0131 to `i`, U+017F to `s`, U+212A to `k`. The fold runs after any `normalize` step, once per
scanned text, and only when the text contains one of the four characters. A pattern is matched against the
folded text if and only if its source is pure ASCII; every other pattern is matched against the original
text exactly as today. The built-in markers are pure ASCII.

- Pure-ASCII patterns then give Python's verdict, including character classes (`[A-Z]{3,}`) and negations
  (`[^a-z]` must not match U+0130, as in Python).
- A fold is 1:1, so match lengths and the text a caller sees are unchanged (the verdict is all `quarantine`
  returns from the match).
- Folding for non-ASCII patterns is excluded on purpose: a literal U+0131 in a pattern would stop matching
  U+0131 in the text.
- The fold also moves the four characters to ASCII word status for `\w` and `\b` in TypeScript, which is
  closer to Python, where `\w` is Unicode; the fuzz must cover boundaries next to the four characters.
- Python is unchanged.

**Residual margin (documented).** A pattern whose source contains non-ASCII letters, or an ASCII source that
writes a non-ASCII character as an escape (`ı`, `\xdf`), follows each engine's own case tables as
today. ADR-007 margin 3 is rewritten: the four-character gap is fixed; this narrower margin remains.

**Acceptance.**

1. Shared vectors: the built-in markers written with U+0130, U+0131 and U+017F, `[A-Z]{3,}` and `secret|key`
   cases, a negated class, a word-boundary case, and a non-ASCII-pattern case, all in `parity_cases.py`,
   `vectors.json` regenerated; the three ports agree.
2. The fuzz domain admits the four characters in quarantine text; five seeds of 20,000 cases show 0
   divergences.
3. A mutation check: removing the fold in either port fails the shared vectors.
4. CHANGELOG upgrade note: TypeScript and C# now quarantine records they previously kept (a behaviour change
   in the safe direction).

### B. Cost with many query terms: documented, not re-engineered (decided in design)

**Finding restated.** The cost of `rescore` in substring and Python word mode is the product of query terms
and text length, not quadratic. Measured on 500 records of about 1 KB each (Python 3.12.7): 100 terms 0.04 to
0.11 s, 500 terms 0.29 to 0.55 s, 2,000 terms 1.2 to 2.2 s. Stem mode is flat.

**Design.** No algorithm change and no new API limit. Write the cost model with measured numbers (all three
ports, same inputs) into the performance docs and the enterprise assessment. A single-pass automaton or a
`max_terms` cap stays available as a later decision; changing either would be a behaviour change across
three ports.

**Acceptance.** A reproducible measurement script in `benchmarks/`, its numbers in the docs, and no change to
library behaviour. The statement in CHANGELOG and ADR text that the cost is quadratic is corrected.

### C. Lone surrogate in the vector format

**Defect.** A lone UTF-16 surrogate cannot be carried through `parity/vectors.json` (UTF-8, and .NET's JSON
reader rejects it), so the ports are not compared on that input.

**Design (two steps, the second conditional).**

1. Measure first: run `rescore`, `quarantine` and the tokenizers on lone surrogates in all three ports. If
   they already agree, record it; if they diverge, that is a defect to fix in this slice, with a test.
2. Extend the vector format additively so a string can be given as UTF-16 code units, accepted by the three
   loaders and the generator, documented in ADR-007 as the format change. Existing vectors stay valid and
   byte-identical.

**Acceptance.** Shared vectors that carry a lone high and a lone low surrogate through at least `rescore`
(word, substring, stem) and `quarantine`; all three ports pass; the existing 194+ cases unchanged.

### D. Close-out

The comment typo in `parity/parity_cases.py` ("157, 159 and 161" should read "156, 158 and 160"), the
master-plan Slice 8 row in `docs/plans/foundation-hardening.md` (16 cases, branch name, status), and a
CHANGELOG entry for the 8 cases added after the first parity count.

### E. Enterprise adoption assessment

**Deliverable.** `docs/enterprise-adoption.md`: a scorecard of what an enterprise buyer asks for, what
Contexel already answers with evidence, and a ranked gap list with the cost of closing each. Every statement
about Contexel is backed by a file, a command output or a measurement cited in the document; anything that
cannot be verified from the repo is listed as a gap or as unknown, never claimed. It makes no market,
customer or competitor-adoption claims.

**Dimensions examined (each gets a verdict and evidence).**

1. Determinism and reproducibility (same input, same output, across languages and runs).
2. Dependency and supply-chain footprint (runtime dependencies, lockfiles, SBOM, release provenance and
   attestations in `release.yml`, licence).
3. Auditability (trace, policy fingerprint, strict error model; ADR-003, ADR-008).
4. Security posture (the quarantine tripwire and its limits, security reviews on file, a vulnerability
   disclosure policy; `SECURITY.md` does not exist today).
5. Cross-language parity (vectors, fuzz, three-OS CI) and its stated margins.
6. Stability and upgrade policy (0.x versioning, the frozen-from-first-release stemmer, upgrade notes).
7. Performance at enterprise sizes (the numbers from B; token counting; memory).
8. Integration surface (documented public API, examples that run, framework fit).
9. Operability and support (documentation, issue process, maintainer concentration, no SLA, no independent
   audit).
10. Compliance-relevant properties (data handling, no network calls, local-only operation), verified by
    inspection.

**Acceptance.** Each dimension has a verdict (ready / ready with caveat / gap / unknown) and a cited
evidence line; the gap list is ranked; the measurements are reproducible from commands in the document; a
fresh reviewer can find no claim without evidence. Cheap, clearly in-scope gaps found (for example a
`SECURITY.md`) are listed with a recommendation and are not built unless the user asks.

## 3. Review Focus

Failure modes the spec implies that no single task's tests would otherwise exercise, most likely first:

1. A pure-ASCII pattern with a non-ASCII escape (`ı`) is ruled to follow the engine; the fuzz and the
   docs must not claim parity for it.
2. `\b` and `\w` next to U+0130, U+0131, U+017F in TypeScript change after the fold; vectors must pin the
   verdict to Python's.
3. Python 3.9 and 3.13 case tables: the four-character set must hold on every supported Python (CI shows
   it; local checking is 3.12 only).
4. .NET on Linux and macOS: ICU versus invariant globalization could change `IgnoreCase` results; only CI
   shows it.
5. Lone surrogate in `quarantine` text where a pattern uses `.`: engines may treat the surrogate differently.

## 4. Verification and process

- Test-first for A and C; the fold is removed in a mutant to show the vectors catch it.
- Gates before any claim: Python (with `PYTHONPATH` and `--ignore-glob='tests/test_doctrine_*.py'`),
  TypeScript and C# suites with the fuzz corpus, `check_benchmark_numbers.py`, and a clean tree.
- Execution is subagent-driven as in Slice 8: task briefs from the plan, per-task review, one whole-branch
  review, one fix wave. Plan blocks are byte-exact diffs, never hand-typed.
- QA and security review at G5; the Security Reviewer holds the ship veto on A.
- Versions change only at release: unreleased work accumulates under `[Unreleased]` in the CHANGELOG, and
  no version file is touched in this slice. Commits carry the project owner's identity and no
  Co-Authored-By trailer (the owner's standing rule).

## 5. Out of scope

Single-pass substring automaton or a `max_terms` cap; folding for non-ASCII patterns; Python-side
changes to `quarantine`; the 0.2.0 version bump and tag; the site refresh; claims phase 2; the scheduled
multi-seed fuzz; the market-study question; building new enterprise artefacts beyond the assessment unless
the user asks.

## 6. Risks

- The fold is correct for ASCII patterns only; a reviewer who reads "quarantine matches Python" without the
  margin would be misled, so the docs state the margin at every place the claim appears.
- .NET behaviour off Windows and Python versions other than 3.12 are unverified until CI runs.
- The assessment's value depends on honesty: gaps are reported at full weight.
