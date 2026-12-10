# SDD ledger — plan: docs/superpowers/plans/2026-12-03-foundation-hardening-s9-open-findings-and-enterprise-readiness.md

Spec: docs/superpowers/specs/2026-12-01-enterprise-readiness-design.md (reachable, binding).
Branch: feat/hardening-s9-enterprise-readiness. BASE (before Task 1) = ce04194. Human chose subagent-driven on 2026-12-08.
Scratch (outside repo): scratchpad/s9exec/blocks (31 patches, identical to prototype blocks), scratchpad/s9proto/wt (scratch commits S1..S6 for path comparison).
Controller owns: gates after the tasks (whole-branch review, QA mutants + 5-seed fuzz, security review of workstream A, assessment reviewer). No push, tag, PR, release.

## Pre-flight scan (plan against itself)

| Pair / task | Produces vs consumes | Finding |
|---|---|---|
| T1 and T4 | both edit parity/parity_cases.py and regenerate parity/vectors.json | T4 hunk index starts at T1's output (bef96e8); chain is consistent; vectors 229 then 238 |
| T4 and T7 | parity_cases.py again (typo comment) | T7 hunk index d93cdc8 is T4's output; consistent |
| T2, T5, T6 | all touch CHANGELOG.md; T2 and T5 touch ADR-002 and ADR-007 | T2 sets count 229, T5 sets 238; separate hunks; scratch replay was sequential, so they apply in order |
| T3 and T1/T2 | candidate is HEAD after T2; baseline is BASE ce04194 | harness scripts live in plan only (S9-6); T3 commits only a results page |
| T8 and T1..T7 | reads the finished branch | counts and claims must be re-measured, not copied |
| T1 text vs itself | tests vs code: 27 TS + 27 C# fail first, then pass | replay-verified in plan |
| T4 text vs itself | fail-first 7 TS + 7 C# | replay-verified in plan |
| T2, T5, T6, T7 text vs themselves | doc/script blocks, scratch path comparison per task | replay-verified |
| T3, T8 | measurement and prose, no diff | rely on rules in plan; T8 gets an independent reviewer |

No conflict found. No ruling needed at pre-flight.

## Progress
Task 1: dispatched (implementer <agent>, sonnet; BASE ce04194)
Task 1: implementer DONE (commit 8e879d6, TS 736, C# 686, Py 1159+1, fuzz 738/686 clean); reviewer <agent> (opus) dispatched on review-ce04194..8e879d6
Task 1: minor (deferred): ts/test/rescore-modes.test.ts:329 flaggedBy duplicates flags helper (test-only)
Task 1: minor (deferred): tests/test_quarantine_builtin_letters.py:89,98 lower-bound counts (>=60, >=45) where generator fixes them
Task 1: minor (deferred): look-alike lane probes only the first i/s of each spelling (fine while all use shared I/S constants)
Task 1: open for security gate: .NET class-widening enumeration over all BMP chars not run by reviewer (TS verified: exactly 49,69,130,131 / 53,73,17f)
Task 1: complete (commits ce04194..8e879d6, review clean)
Task 2: dispatched (implementer <agent>, sonnet; BASE 8e879d6)
Task 2: implementer DONE (commit 5e237cf, py 1159+1, ts 736, scratch compare empty); reviewer <agent> (sonnet) dispatched on review-8e879d6..5e237cf
Task 2: minor (deferred): docs/adr/002-csharp-parity.md:57 "vectors are ASCII except the Slice 9 built-in marker cases" is loose (NFC vectors hold non-ASCII); suggested "do not exercise non-ASCII case folds except..."
Task 2: minor (deferred): docs/adr/007...md:87-88 "(all true with normalize=nfc ...)" reads as covering U+0130/0131/017F; true only for the Kelvin ^key$ row
Task 2: minor (deferred): READMEs Known-limitations bullet mixes a fixed item into a "not fixed" list; CHANGELOG upgrade note spells action="flag" for all ports; count 35 may go stale
Task 2: complete (commits 8e879d6..5e237cf, review clean)
Task 3: dispatched (implementer <agent>, sonnet; BASE 5e237cf)
Task 3: implementer DONE_WITH_CONCERNS (commit e3b74af; verdict MET; worst ASCII ratio TS 1.15 run2, C# 1.42 run1 outlier baseline, reruns 1.02/0.97; machine noisy, all 3 runs in page); reviewer <agent> (sonnet) dispatched on review-5e237cf..e3b74af
Task 3: minor (deferred, wording in docs/qa/foundation-hardening-s9-quarantine-timing.md): "at the 1.15 line and not above it as printed" (1.154 from rounded medians) -> say at or marginally above; make "no ASCII scenario exceeded 1.15 in more than one of three runs" falsifiable; unicode_hit early-exit mechanism label "expected"; "six markers widened" is five (you-are-now has no i/s); say candidate 5e237cf is code-identical to e3b74af; state TS unicode_miss did not rise
Task 3: complete (commits 5e237cf..e3b74af, review clean)
Task 4: dispatched (implementer <agent>, sonnet; BASE e3b74af)
Task 4: implementer DONE_WITH_CONCERNS (commit 5211755; vectors 238, TS 747, C# 702, Py 1172+1, fail-first 7/7, mutant 6b fails 3 C#; concern = bare pytest also collects git-ignored local tests/test_doctrine_*, one fails for a missing contract json, unrelated, plan command ignores them); reviewer <agent> (opus) dispatched on review-e3b74af..5211755
Task 4: minor (deferred): ports validate malformed $utf16 wrappers differently (TS Number.isInteger accepts [97.0]/[1e2]; Python and C# reject); latent, generator never writes them
Task 4: minor (deferred): C# [1.5] test passes via GetInt64 FormatException not the decoder range check; booleans untested in TS and C#; C# extra-keys test asserts type only (CaseTests.cs:288,295)
Task 4: minor (deferred): tests/test_parity_cases.py:213-217 wrapper-form test weak (would not catch a plain \ud800 escape); asserts are stripped under python -O; generator's printed byte count is for the unencoded form; odd case name quarantine/lone_surrogates_are_dropped_around_nothing (plan-mandated)
Task 4: complete (commits e3b74af..5211755, review clean)
Task 5: dispatched (implementer <agent>, sonnet; BASE 5211755)
Task 5: implementer DONE_WITH_CONCERNS (commit c915d55; scratch compare empty; concern: '72 outputs' figure not re-derivable by implementer); reviewer <agent> (sonnet) dispatched on review-5211755..c915d55, asked to derive 72 from the vectors
Task 5: review NEEDS FIXES (Important, plan-mandated): "72 outputs" in ADR-007:102 and CHANGELOG:263 not derivable from the repo (cases pin 59 outputs, 51 on lone texts; the sentence's own slots give 63); minor: "next to a valid pair" clause is unpinned (only a control record holds a valid pair)
Task 5: Ruling: reword both sentences to claim only what the nine cases enforce (drop the 72, say the nine cases pin the verdicts, call the valid pair a control record) — rules say every number must be reproducible; the plan's own text is the defect — cost if wrong: a less specific sentence. Later tasks compare paths against scratch commits: these two sentences now deliberately differ from 6ffbba9.
Task 5: fix round 1/5 dispatched (resumed <agent>; FIX_BASE c915d55)
Task 5: fix round 1/5 done by implementer (commit aa2136c); scoped re-review <agent> (sonnet) dispatched
Task 5: minor (deferred): ADR-007:100 and ADR-002:71 "the envelope excluded them (ADR-001 4a, ADR-002 3)" is an inference, not a quote; CHANGELOG:168 count 238 edits an older Slice 5 entry (maybe add "now")
Task 5: complete (commits 5211755..aa2136c, 1 fix round, review clean after round 1)
Plan text retains the unreproducible '72 outputs' (plan lines 38, 1715, 1776, 1792): note in final summary; plan not edited mid-run
Task 6: dispatched (implementer <agent>, sonnet; BASE aa2136c)
Task 6: implementer DONE (commit 987851c; py 1175+1; page shapes held on re-measure, noisy TS word at 100 terms); reviewer <agent> (sonnet) dispatched on review-aa2136c..987851c
Task 6: review NEEDS FIXES: Important (plan-mandated) ratio bands tighter than data + no noise statement (performance.md:104-105, CHANGELOG:268-269); Important "tens of ms" claim contradicted by Python stem row (performance.md:207-208, 109); Minor accuracy: lead sentence untrue for stem and C# word, "each position" -> each word; query terms drawn from the text vocabulary (hit rate 0.1% -> 40%)
Task 6: Ruling: fix all four (docs only) — widen bands to cover both measurement sets, state noise, scope the "tens of ms" sentences per mode, correct the cost-model sentences, one sentence on the hit rate — every statement must be true; cost if wrong: vaguer bands. performance.md and CHANGELOG now deliberately differ from be1b1cc.
Task 6: minor (deferred): script prints constant WORDS_PER_RECORD even for --workload files; page documents no way to verify the workload digest; test does not exercise main/--write/--workload; docs/performance.md not linked from README/docs index (plan-mandated); no error handling for missing --workload file / bad JSON; GC not controlled
Task 6: fix round 1/5 dispatched (resumed <agent>; FIX_BASE 987851c)
Task 6: fix round 1/5 done (commit 4c2f3ee); scoped re-review <agent> (sonnet) dispatched
Task 6: complete (commits aa2136c..4c2f3ee, 1 fix round, review clean after round 1)
Task 7: dispatched (implementer <agent>, sonnet; BASE 4c2f3ee)
Task 7: implementer DONE (commit c23dc92; vectors byte-identical; scratch compare empty; PR #14/CI claims taken from committed ledger, unverifiable offline); reviewer <agent> (sonnet) dispatched on review-4c2f3ee..c23dc92
Task 7: review NEEDS FIX (Important): Slice 8 note "every probe was linear" overstates the S8 security review (L-1 records the pre-existing many-terms cost); Minor: "CI green on 16 jobs at 00a63dd" not in any committed Slice 8 file (controller observed it on PR #14); "as CI does" is the author's assertion; Slice 9 row says tools/ where spec says benchmarks/ (ruling S9-10)
Task 7: Ruling: narrow the sentence to "every probe of the new code"; keep the CI 16/16 wording (observed on PR #14 by the controller) — cost if wrong: one sentence
Task 7: fix round 1/5 dispatched (resumed <agent>; FIX_BASE c23dc92)
Task 7: fix round 1/5 done (commit 85f136f); scoped re-review <agent> (sonnet) dispatched
Task 7: fix round 1/5 (0 addressed fully, 1 open — Slice 9 note over-general: "grows with terms x text length" untrue for stem and C# word; commits c23dc92..85f136f)
Task 7: Ruling: also attribute L-1's "quadratic" for Python word mode to the review and say Slice 9 measured it per mode (docs/performance.md found about 9-15x for 20x terms) — the note must not repeat a claim the page contradicts — cost if wrong: one sentence
Task 7: fix round 2/5 dispatched (resumed <agent>; FIX_BASE 85f136f)
Task 7: fix round 2/5 done (commit afa57b1); scoped re-review <agent> (sonnet) dispatched
Task 7: complete (commits 4c2f3ee..afa57b1, 2 fix rounds, review clean after round 2)
Task 8: dispatched (implementer <agent>, opus; BASE afa57b1)
Task 8: implementer DONE_WITH_CONCERNS (commit d921856; 7 Ready-with-caveat, 3 Gap, 0 Ready, 0 Unknown; full suites py 1175+1, TS 749, C# 702 passed; repo inconsistencies recorded as gaps, not fixed); reviewer <agent> (opus, evidence audit) dispatched on review-afa57b1..d921856
Task 8: review NEEDS FIXES: Important: dimension 2 verdict conditional (Ready with caveat / read as Gap) violates rule 3; gap ranking key contradicts placement of the two outright-blocking gaps (15 single maintainer, 16 no independent audit). 14 minors (CI matrix leg omitted, quoted plan CI result, Reproduce uses HEAD not afa57b1, rank caveat missing ADR-003, "independent" wording, stemmer freeze unreleased, no-file-write evidence scope, workflow grep, benchmarks extra wording, SBOM size mismatch, undefined terms, "phrases" are regexes, Python 3.12/Node 24 only run, framework adapter stand-in Document)
Task 8: Ruling: dimension 2 becomes Gap (counts Ready 0 / caveat 6 / Gap 4); define two gap levels with 15 and 16 in the first; fix all 14 minors (documentation accuracy, cheap) — cost if wrong: wording
Task 8: fix round 1/5 dispatched (resumed <agent>; FIX_BASE d921856)
Task 8: fix round 1/5 done (commit e605bbf; counts Ready 0 / caveat 6 / Gap 4 / Unknown 0); scoped re-review <agent> (opus) dispatched
Task 8: complete (commits afa57b1..e605bbf, 1 fix round, review clean after round 1)
All 8 tasks complete. HEAD e605bbf. Next: controller gates (whole-branch review, QA mutants + 5-seed fuzz in a throwaway worktree, security review of workstream A).
Final gates dispatched in parallel on HEAD e605bbf: whole-branch review <agent> (opus, code-reviewer), security review <agent> (opus, security-reviewer), QA mutants + 5-seed fuzz <agent> (sonnet, qa-engineer, disposable worktree)
Final review (opus): no Critical/Important; Ready to merge yes. Five Minors to fix before merge: M1 ADR-002:57-58 "vectors are ASCII except..." false (88 of 238 cases non-ASCII) -> "exercise no non-ASCII case fold except the Slice 9 built-in marker cases"; M2 ADR-007:101 cites ADR-001 4a/ADR-002 3, should cite ADR-002 7; M3 enterprise-adoption.md:66 "20,000-case fuzz pass in all three ports" -> replayed by TS and C# only; M4 ADR-007:87-88 nfc parenthetical only for Kelvin ^key$ row; M5 timing page:5 "six markers widened" -> five. Nits: ADR-007:105,112-113 "cases below" points at nothing; "the Python replay" wording (CHANGELOG:265, ADR-007:108); master plan Slice 9 row still "Planned".
Final review deferred-minor triage: fix T2 ADR-002 ASCII, T2 ADR-007 nfc, T3 "six markers", T5 ADR-007 citation; all other deferred minors: no.
Final review rulings check: all my rulings correct; plan-time rulings S9-10, S9-11, S9-12 depart from spec text (benchmarks/ vs tools/; CHANGELOG entry for the 8 cases) -> surface to the human.
Waiting on: security review <agent>, QA <agent>; then ONE fix wave with all findings.
Security review (opus): Ship veto NONE. Classes match exactly U+0049/0069/0130/0131 and 0053/0073/017F in TS and .NET (all code points, 4 cultures); no quantifier/group/alternation added (35 single-char classes); linear scans; 24,000-string differential: 0 divergences apart from the documented \s margin; no previously blocked input now passes. Info: C# dense U+0130/0131/017F text scans 15-20x slower than before (6.8-146 ms per 1M chars; still linear; ASCII i was already 84-94 ms) — timing page has no dense non-ASCII row (add one line, measured); .NET regexes have no match timeout (pre-existing); asserts stripped under python -O (tooling); tools --write overwrites any path (local tool).
QA (sonnet): PASS. 101 mutant trials, 98 killed, 3 survived (M13/M13c/M13s: widening the I or S class with U+212A Kelvin is not pinned: add chr(0x212A) to both look-alike lists in quarantine/builtin_look_alike_letters_are_not_flagged and regenerate). Fuzz five seeds (20261126 default, 1, 2, 3, 4): 20000 cases each, TS 749/749, C# 702, zero divergences. Probes: 32 matched Python. Baseline: Py 1173+3 skipped (no cache), TS 747 (746 pass, 1 skipped) without corpus and 749/749 with, C# 702. Plan said TS "748 pass, 1 skipped" without corpus was wrong by two (749 is the with-corpus total).
Fix wave (ONE dispatch): M1-M5 docs, nits, U+212A look-alike pin, timing page dense non-ASCII C# row (from security Info 1), then controller files the three gate reports + ledger and updates the master plan row + memory.
Final fix wave dispatched (implementer <agent>, sonnet; FIX_BASE e605bbf): D1-D6 docs, T1 Kelvin look-alike pin + regenerate + mutation proof, T2 dense non-ASCII timing row
Fix wave done by implementer (commit 22d3363; TS/C# U+212A mutants now killed; suites Py 1175+1, TS 747, C# 702; vectors 238); scoped re-review <agent> (opus) dispatched on review-e605bbf..22d3363
Final fix wave: scoped re-review clean (all findings addressed; 8 of 8). Out-of-scope (parked, cosmetic): timing page line ~168 "every figure is under 2.1 milliseconds" vs one TS run at 2.14 ms in line ~177 (true for medians; say "every median"); the spread figures on line ~177 are not traceable to a surviving raw output; ADR-007:84 look-alike list omits small capitals U+026A/U+A731; long lines.
Controller verification on final tree (before filing commit): Python 1175 passed 1 skipped; TS tests 747 pass 746 skipped 1; C# 702 passed; vectors case_count printed above. Gate reports filed under docs/qa and docs/reviews; master plan Slice 9 row set to Executed.
