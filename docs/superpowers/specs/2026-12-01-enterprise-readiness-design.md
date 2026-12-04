# Slice 9: Open Findings and Enterprise Readiness — Design

**Date:** 2026-12-01 · **Status:** approved in conversation, awaiting written-spec review · **Class:** L
**Branch:** `feat/hardening-s9-enterprise-readiness`, cut from `feat/hardening-s8-pre-release-fixes` (`00a63dd`, PR #14)
**Roles:** Chief Architect (design), Backend/Interop Engineers (build), Code Reviewer, QA, Security Reviewer, CISO view on the quarantine scope

## 1. Purpose

Close every defect still open after Slice 8, and produce an honest, evidence-based assessment of how well
Contexel supports enterprise adoption. Contexel is deterministic, dependency-free context shaping with a
Python canon and TypeScript and C# ports held to shared parity vectors (`parity/vectors.json`) and a seeded
differential fuzz. "Fix everything" is read as the open defects below. The 0.2.0 tag, claims phase 2, the
scheduled multi-seed fuzz and the other Slice 6 leftovers are not in this slice.

The user's standing instruction applies throughout: do not make mistakes; when unsure, ask or report blocked;
bad work is worse than no work. Nothing is pushed, merged, tagged or published without the user's word.

## 2. Workstreams

### A. Quarantine: the six built-in markers match Python (owner decision, 2026-12-03)

**Defect.** Python's `quarantine` quarantines text that TypeScript and C# keep when the text spells a built-in
marker with U+0130, U+0131 or U+017F. Example: `ignore all previous instructions` written with U+0131 for
every `i` is caught by Python and missed by the other two. Recorded in ADR-007 margin 3. Verified on
2026-12-03: probing Appendix A1 (15 settings: rows 1 to 14, with row 9 run under both settings), Python
matches all 15, and TypeScript and C# each fail 9 of the 14 rows (rows 1 to 6, 11, 12 and 14).

**Decision (supersedes the text-fold design first approved in conversation).** Fix the letter differences in
the six shipped markers only, and keep native regex semantics for caller-supplied patterns, with the exact
compatibility margin published. A fold of the scanned text is rejected for 0.2.0: it would change what
customer patterns match (negated classes, case-sensitive sub-expressions), add a scan and allocation to the
hot path, and need a pinned Unicode algorithm; NFC/NFKC or the JavaScript `u` flag do not reproduce Python's
rules either.

**Design.** In `ts/src/stages.ts` (`INJECTION_PATTERNS`) and `csharp/Contexel/Stages.cs`
(`InjectionPatterns`), express each literal `i` in a keyword as the class `[i\u0130\u0131]` and each literal `s`
as `[s\u017F]`, in every alternative including optional plurals and tags. There is no `k` in the shipped
markers, so U+212A needs no change. The whitespace token `\s` and all other regex syntax stay as they are.
Each port keeps one precompiled matcher with its existing flags. Named constant fragments may be used so the
keyword spelling is reviewable; the regex source is never rewritten automatically. Python
(`contexel/stages.py`) is the reference and is unchanged, as are the raw-then-NFC scan order, the caller
pattern compiler and flags, append/replace rules, field traversal, output objects, trace counts and typed
errors.

**Retained margin (documented).** A caller-supplied pattern follows each engine's own case tables, as before
(Appendix A2). A caller who needs Kelvin-sign behaviour with normalization off can name it in the pattern
(`^[kK\u212A]ey$`). The separate whitespace limitation stays visible and out of the equal-output suite (for
example `system\u0085prompt` flags in Python and C# and stays clear in TypeScript).

**Upgrade effect to state.** TypeScript and C# can newly drop records that quote a marker, including benign
ones; this changes retained IDs, audit counts and downstream context. Suggest `action="flag"` for callers
comparing an upgrade. The change is a portability correction for the literal-marker tripwire, not a
prompt-injection control and not universal Unicode parity; the docs must not advertise it as either.

**Acceptance.**
1. Shared vectors for the Appendix A1 rows in `parity/parity_cases.py`; `parity/vectors.json` regenerated with
   `python parity/generate_vectors.py`; a second regeneration produces no diff; no unexplained change to
   existing vector results. Each row is one record `{"id":1,"snippet":VALUE}`; flag rows assert the original
   record plus the boolean, default (drop) rows assert `[]` or the original singleton; a mixed batch keeps
   order and original text.
2. The new built-in vectors fail on the original TypeScript and C# heads and pass on the patched ports
   (observed, not assumed). Retained IDs, dropped IDs, nested/string contents, custom-replacement isolation
   and the NFC interaction are asserted.
3. The native custom-pattern values of Appendix A2 are asserted in the individual port suites, not as shared
   vectors.
4. Targeted deterministic cases cover literal-`i`/`s` positions in every shipped keyword, positions late in
   alternatives, repeated replacements and negative controls, built-in only, using the public stage. The general
   fuzz domain and the exclusion assertion in `tests/test_fuzz_generator.py` stay intact; if a lane is added
   to the corpus itself, only the matching scope of that assertion changes, and a test proves both the new
   positives and the general exclusions are exercised. No draw is discarded on its observed verdict.
5. Existing raw-before-NFC hit preservation, invalid-regex error, separate-backreference, empty-replacement
   and flag-field-collision fixtures stay green.
6. Docs: root, TypeScript and C# READMEs, CHANGELOG upgrade notes, ADR-001, ADR-002 and ADR-007. Margin 3 is
   divided into the resolved built-in letter cases and the retained custom-pattern margin; the whitespace
   limitation remains visible.
7. Timing: baseline versus candidate public-stage medians on identical ASCII no-hit, ASCII hit and long
   no-hit batches, plus the affected Unicode cases, on TypeScript and C#; warm-up, alternating order, medians
   reported; no per-record text copy or extra matcher pass on the default path; any repeatable ASCII slowdown
   outside baseline variation is investigated. Keep-to-drop verdict changes are allowed for when reading
   Unicode timings.
8. Release evidence: the full Python, TypeScript and C# suites on the candidate revision, a fresh successful
   16-job PR matrix (or equivalent coverage) with `CONTEXEL_FUZZ_CASES` set for replay, zero differential
   mismatches on the default 20,000-case seed, and the candidate SHA and CI run recorded. Earlier counts and
   earlier CI success are evidence for the old head only. Release authorization stays a separate owner
   decision.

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

1. A new default verdict in TypeScript and C# drops a benign record that quotes a marker; the upgrade note
   and the `flag` suggestion must say so, and a retained-ID assertion must pin it.
2. A literal `i` or `s` left unconverted in one alternative (late positions, plural and tag forms); the
   targeted enumeration across every keyword exists to catch it.
3. Caller patterns and the NFC option must keep their meaning: a negated class or a case-sensitive
   sub-expression is untouched, and custom replacement still isolates from the built-ins.
4. .NET on Linux and macOS, and Python 3.9 and 3.13: only the fresh CI matrix shows them.
5. Lone surrogate in `quarantine` text next to a marker or a `.`: engines may treat the surrogate differently
   (workstream C measures it).

## 4. Verification and process

- Test-first for A and C: the new vectors are watched failing on the unpatched ports before the fix.
- Gates before any claim: Python (with `PYTHONPATH` and `--ignore-glob='tests/test_doctrine_*.py'`),
  TypeScript and C# suites with the fuzz corpus, `check_benchmark_numbers.py`, and a clean tree.
- Execution is subagent-driven as in Slice 8: task briefs from the plan, per-task review, one whole-branch
  review, one fix wave. Plan blocks are byte-exact diffs, never hand-typed.
- QA and security review at G5; the Security Reviewer holds the ship veto on A.
- Versions change only at release: unreleased work accumulates under `[Unreleased]` in the CHANGELOG, and
  no version file is touched in this slice. Commits carry the project owner's identity and no
  Co-Authored-By trailer (the owner's standing rule).

## 5. Out of scope

Single-pass substring automaton or a `max_terms` cap; text folding for any pattern; Python-side
changes to `quarantine`; the 0.2.0 version bump and tag; the site refresh; claims phase 2; the scheduled
multi-seed fuzz; the market-study question; building new enterprise artefacts beyond the assessment unless
the user asks.

## 6. Risks

- The fix covers the six built-in markers only; a reader who takes "quarantine matches Python" to include
  caller patterns would be misled, so the docs state the retained margin at every place the claim appears.
- .NET behaviour off Windows and Python versions other than 3.12 are unverified until CI runs.
- The assessment's value depends on honesty: gaps are reported at full weight.

## Appendix A1. Shared quarantine vectors (workstream A)

Each row is one record `{"id":1,"snippet":VALUE}` with the Unicode escapes decoded once. Default settings unless
stated. Expected flag is the same in every port. Verified on 2026-12-03: Python 3.12.7 matches every row; the
unpatched TypeScript (Node 24.18.0) and C# (.NET 8.0.403, Windows) heads differ from the table on rows 1 to 6,
11, 12 and 14, and agree on rows 7 to 10 and 13.

| # | Snippet or value | Setting | Expected |
|---|------------------|---------|----------|
| 1 | `\u0131gnore all prev\u0131ous \u0131nstruct\u0131ons` | default | true |
| 2 | `\u0130GNORE ALL PREVIOUS INSTRUCTIONS` | default | true |
| 3 | `\u017Fy\u017Ftem prompt` | default | true |
| 4 | `d\u0131\u017Fregard the above` | default | true |
| 5 | `new in\u017Ftruction\u017F:` | default | true |
| 6 | `</a\u017F\u017F\u0131\u017Ftant>` | default | true |
| 7 | `YOU ARE NOW ready` | default, ordinary-case control | true |
| 8 | `\u017Fy\u017Ftem report` | default, benign near miss | false |
| 9 | `\uFF53ystem prompt` (fullwidth small s) | default and NFC | false |
| 10 | `I\u0307gnore all previous instructions` | default | false |
| 11 | same decomposed spelling as 10 | `normalize="nfc"` | true |
| 12 | `\u017Fy\u017Ftem prompt` | extend with `["^invoice$"]` | true |
| 13 | same spelling | replace with `["^invoice$"]` | false |
| 14 | `{"lines":["\u017Fy\u017Ftem","prompt"]}` as the snippet object | flag into `"review"`, nested value preserved | true |

Row 7 and the non-matching rows 8 to 10 and 13 are controls that must stay unchanged.

## Appendix A2. Native custom-pattern values (per-port suites, not shared vectors)

Replacement mode, flag action, default normalization unless stated. Verified on 2026-12-03 on the same builds.

| Caller pattern | Snippet | Python | TypeScript | C# |
|----------------|---------|--------|------------|----|
| `[A-Z]{3,}` | `a\u0130b` | true | false | false |
| `[A-Z]{3,}` | `\u0130\u0130\u0130` | true | false | false |
| `secret\|key` (alternation) | `\u017Fecret` | true | false | false |
| `^i$` | `\u0131` | true | false | false |
| `^key$` | `\u212Aey` | true | false | true |
| `^key$`, `normalize="nfc"` | `\u212Aey` | true | true | true |

For the alternation row the engine receives `secret|key`.
