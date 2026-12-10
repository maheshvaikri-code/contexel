# SDD ledger — plan: docs/superpowers/plans/2026-11-27-foundation-hardening-s8-pre-release-fixes.md
Branch: feat/hardening-s8-pre-release-fixes, cut from origin/main 37eef2d (plan merged as PR #13). Plan was verified on 1825844.
Spec: release decision 2026-11-27 (see plan header); ADR-002/006/007. Reachable in repo.
Block dir (pre-extracted, byte-identical to the verified blocks): scratchpad/s8exec/blocks
Scratch reference commits (object DB only): T1 d2000d1, T2 a3b783e, T3 06df7fd, T4 e98d7ed, T5 ebb92af.

## Pre-flight scan
Ruling: S8-12 applies. main moved 1825844 -> 37eef2d (adds only the plan file), so the plan's per-task tree ids no longer match. Verification per task: `git diff <scratch commit> HEAD --stat` must list ONLY docs/superpowers/plans/2026-11-27-foundation-hardening-s8-pre-release-fixes.md (and nothing else). — the scratch commits are the verified trees — if wrong: a byte difference would show in that diff.

| Pair / task | Produces vs consumes | Finding |
|---|---|---|
| T1 -> T2 | vectors.json 178 cases -> T2 adds 8 (186); parity_cases.py both | consistent, T2 regenerates |
| T1 -> T3 | stem guard branch -> generator two-letter roots reach it; tests import contexel.stem | consistent |
| T2 -> T3 | C# PyLower/Words -> fuzz domain widens to astral/U+0130/sigma | consistent; Review Focus 1 (non-Windows .NET) is CI evidence |
| T3 -> T4 | FuzzTests.cs / fuzz.test.ts both touched (T3 domain comments? T4 pure guard) | T4 consumes T3 tree; same files, sequential |
| T1,T2,T3,T4 -> T5 | CHANGELOG hunks; T5 cites Behavior changes 1-12, item 12 from T2 | consistent |
| T1 self | tests (vectors) vs code (guard>=4) | consistent: plan measured red 2/2 then green |
| T2 self | 8 cases vs Words/PyLower | consistent: red 7 then green |
| T3 self | digest pin vs generator | consistent: red 2 then green |
| T4 self | guard tests vs mutants | consistent |
| T5 self | docs only | consistent |
Scan: clean apart from the S8-12 ruling above. Global constraint conflicts: none found (no version bump/push; commits <=72 chars; no Co-Authored-By).
Task 1: dispatched (implementer a1baa7dc4d7c74bf7, sonnet), BASE 37eef2d
Task 1: implementer DONE_WITH_CONCERNS, commit 07d62ec (37eef2d..07d62ec). git diff d2000d1 HEAD = plan file only (controller re-verified). Python run needs --ignore-glob='tests/test_doctrine_*.py' (local gitignored tests); ts/node_modules was empty, npm ci run (no tracked change). Carry both facts into later dispatches. Task reviewer a4102beb35a662a5a dispatched (sonnet).
Task 1: minor (deferred): ADR-006 amendment bullet 1 says "no stem gets longer"; reviewer reads it as ambiguous (the 408 stems each gain one code point vs old output; meaning is "no stem longer than its word"). Plan-mandated text; triage at final review (wording-only fix would break byte-equality with the verified tree, so decide there).
Task 1: minor (deferred): when Task 3 regenerates vectors.json confirm committed bytes are LF (autocrlf warning).
Task 1: complete (commits 37eef2d..07d62ec, review clean)
Task 2: dispatched (implementer a084ccfc705f2eefb, sonnet), BASE 07d62ec
Task 2: implementer DONE, commit ba134ae (07d62ec..ba134ae). git diff a3b783e HEAD = plan file only (controller re-verified). Tests: Python 1096+1 skipped, TS 691/690/1 skipped, C# 632. Task reviewer a37e72fe26ae3aa5d dispatched (opus: untrusted-text Unicode code).
Task 2: review (opus a37e72fe26ae3aa5d): spec ok, code approved (linear PyLower, Final_Sigma helpers match CPython on all code points, vectors 186/186 match canon). 1 Important: CHANGELOG item 12 claimed substring mode "never splits words" but the QUERY is split in every mode (real score change for astral query in substring mode). Ruling: reviewer is right; plan text error; fix in CHANGELOG only (breaks byte-equality with scratch a3b783e in that one hunk; expected). Fix round 1/5 dispatched to implementer a084ccfc705f2eefb.
Task 2: minor (deferred): no shared case for surrogate pair in Final_Sigma look-around, lone surrogate beside sigma, sigma before uncased non-ignorable, or substring mode with astral query. Fuzz (Task 3) may cover; triage at final.
Task 2: minor (deferred): ADR-002 says fuzz domain "now includes all three" at this commit before Task 3 widens it; resolved once Task 3 lands.
Task 2: minor (deferred): PyLower slow path runs ToLowerInvariant then rebuilds; polish only.
Ruling: T3 and T5 verification vs scratch commits will show the CHANGELOG hunk of item 12 as the single expected difference (fix commit); all else must still be plan-only.
Task 2: fix round 1/5 implemented, commit 71767b7 (CHANGELOG only, 3+/2-); scoped re-review a80b17296e40c4eba dispatched (sonnet)
Task 2: re-review (a80b17296e40c4eba): all findings addressed, no new breakage.
Task 2: complete (commits 07d62ec..71767b7, 1 fix round, review clean)
Task 3: dispatched (implementer a3640b7c943d86174, sonnet), BASE 71767b7
Task 3: implementer DONE, commit 3b4bedf (71767b7..3b4bedf). Controller verified: git diff 06df7fd HEAD = plan file + only the item-12 CHANGELOG hunk (expected); vectors.json blob id identical to scratch, LF-only. Default corpus 0 divergences (TS 693 pass, C# 632); seeds 7/11/13/17 0 divergences; guard mutant fails 3. Python 1096+1 skipped. Reviewer a23526239e5cf31c2 dispatched (sonnet).
Task 3: review (sonnet a23526239e5cf31c2): spec compliant, Approved, no Critical/Important.
Task 3: minor (deferred): reach assertion is aggregate-only (not per field, final sigma U+03C2 not counted, tags/meta stringified) -- tests/test_fuzz_generator.py:94-103.
Task 3: minor (deferred): guard predicate also counts doubles outside _UNDOUBLE (only 'buu' possible) -- :106-108.
Task 3: minor (deferred): dead code left by plan: generate_fuzz.py WIDE=NARROW and the wide parameter; tests _stage_specs unused, unused loop var key.
Task 3: minor (deferred): ADR-007 margin 3 "U+0130 three times" ambiguous; "three consecutive U+0130" is clearer.
Task 3: complete (commits 71767b7..3b4bedf, review clean)
Task 4: dispatched (implementer a4e2dd65a4c24c6ab, sonnet), BASE 3b4bedf
Task 4: implementer DONE, commit aad941a (3b4bedf..aad941a). Controller verified: git diff e98d7ed HEAD = plan file + only the item-12 CHANGELOG hunk; tree clean. Mutants: TS guard weakened -> 1 fail; C# -> 4 rows fail; both reverted. TS 694 with corpus, C# 642, Python 1096+1 skipped. Reviewer a5d0578e9d1cd0a9c dispatched (sonnet).
Task 4: review (sonnet a5d0578e9d1cd0a9c): spec compliant, Approved, no Critical/Important. Truth table identical old vs new in both languages. The reviewer's tree-id doubt is expected (ruling S8-12; controller verified by diff against e98d7ed).
Task 4: minor (deferred): ADR-007/CHANGELOG sentence "weakening it fails a test" is true of the pure function; the 3-line dispatch below is uncovered and the sentence does not say so (plan-mandated wording; gap is in Review Focus 4).
Task 4: minor (deferred): skip `reason` and C# NotSet message not asserted; whitespace-only CI not in matrix.
Task 4: complete (commits 3b4bedf..aad941a, review clean)
Task 5: dispatched (implementer a44d11ef1aabf2839, sonnet), BASE aad941a
Task 5: implementer DONE, commit d9c7a0f (aad941a..d9c7a0f). Controller verified: git diff ebb92af HEAD = plan file + only the item-12 CHANGELOG hunk; branch vs 37eef2d changes exactly the 19 files the plan lists; tree clean. Reviewer a8cb24f1bb57ae066 dispatched (sonnet).
Task 5: review (sonnet a8cb24f1bb57ae066): spec compliant, Approved, no Critical/Important. 186 confirmed; every cited item exists.
Task 5: minor (deferred): upgrade-note bullet "Stored audits and fingerprints" sits under All languages but tiktoken is Python-only and nested-pipeline limit (only a pipeline used directly as a stage) omitted -- CHANGELOG ~44-47.
Task 5: minor (deferred): "Bound containers are copied" omits item 10's exact-type limit -- ~48-49.
Task 5: minor (deferred): strict= must-be-bool listed under Python only (item 6 says TS too); rescore query-element must-be-string (all three languages) only partly covered -- ~51-52.
Task 5: minor (deferred): C# bullet says scores change "for text that holds" an astral letter etc.; in substring mode an astral letter in the TEXT alone does not change the score (only in the query) -- ~59-63. Real wording tension with item 12.
Task 5: minor (deferred): "once Slice 8 landed" internal jargon in user-facing line ~162; master plan row "Planned" and no branch named (rows 1-7 name branch) -- update at close-out.
Task 5: complete (commits aad941a..d9c7a0f, review clean)
All 5 tasks complete; branch HEAD d9c7a0f. Next: whole-branch review (opus) + G5 gates in parallel (QA with mutants in a scratch worktree, security probes in another), then ONE fix wave if needed.
Final gates dispatched in parallel on HEAD d9c7a0f: whole-branch review (opus af71fc96b30d88cef), QA with mutants (sonnet a475df2d63d72e17f, scratch worktree wt-qa), security probes (opus a115370fb85d20e03, scratch worktree wt-sec). Reports to qa-report.md / security-report.md in this folder. After they return: ONE fix wave for confirmed findings + minors the final reviewer marks FIX NOW, one scoped re-review.
Final review (opus af71fc96b30d88cef): verdict READY AFTER FIXES, no Critical, code needs no change. Cross-port guard, C# Rescore, constraints, LF bytes, ruff, py3.9 usage all confirmed.
 Important I1: ADR-006 amendment (lines ~98-112, header line 3): says "That rule starts at the first release" and "as Decision (2) says" as if quoting; "no stem gets longer" false under natural reading. Exact replacement text in the reviewer's report.
 Important I2: CHANGELOG upgrade notes: (a) C# bullet should name query+text and the substring caveat; (b) rescore query-list non-string raises in TS and C# too (item 6): add to line ~14 and cite 4,5,6 at ~19.
 FIX NOW M1: CHANGELOG ~36 delete "strict= must be a bool" (strict mode is new, not an upgrade item). M2: ~28 pipeline/tiktoken wording. M3: ~162 drop "once Slice 8 landed". M4: ~249-250 sigmas were never an ADR-002 margin; reword.
 DEFER (reviewer's triage; ledgered): surrogate-pair-in-Final_Sigma vector, generator dead code, aggregate reach assertion, buu predicate, ADR-007 "three times", untested dispatch wording, Stages.cs:353 stale comment and doubled summary at PyCompat.cs:192-196 (pre-existing), master-plan row status (close-out).
 Awaiting QA (a475df2d63d72e17f) and security (a115370fb85d20e03) before the ONE fix wave.
Security review (opus a115370fb85d20e03, report security-report.md): Ship veto NONE. New C# code linear in time and memory on all probes in all three modes, no exceptions; stemmer guard identical across ports on 46 tricky inputs; no private strings/dependency/network. New code faster than old in word mode.
 M-1 (pre-existing, not introduced here; quarantine code unchanged): built-in prompt-injection markers and caller patterns can be dodged in TS and C# with U+0130, U+0131, U+017F (and K U+212A in TS); Python catches them (re.I case folding). ADR-007 margin 3 mentions only [A-Z]{3,} and U+0130 -> incomplete. Ruling: library fix is OUT OF SCOPE (Global Constraints: library changes limited to listed files; changing quarantine in two ports is a separate behavior change = escalate to human). In-scope action: make ADR-007 margin 3 accurate (list the verified characters and that built-in markers are affected) in the fix wave; surface M-1 to the human as an open decision before release.
 L-1 (pre-existing): substring mode and Python word mode are terms x text quadratic with many query terms. L-2: CodePointIndexer dictionary per UTF-16 unit (substring mode only now). I-1/I-2 info. All DEFER, report to human.
QA (sonnet a475df2d63d72e17f, qa-report.md): 60 mutants, 45 killed, 15 survived (12 real test gaps, 2 equivalent, 1 wiring). Probes clean: 408-word count identical in 3 ports; 57 Rescore cases 0 mismatches; exhaustive C# vs Python over all code points 0 mismatches; fuzz seeds 20261126/7/11 0 divergences; benchmarks unchanged.
 QA Important I1: substring-mode position conversion untested (mutant 10e). Minor: M2 Nl/No/Lm/Lt untested; M3 lone surrogate non-word untested; M4 Final_Sigma side conditions untested; M1 C# fuzz skip reports Passed (pre-existing, DEFER); M5 NotSet wiring untested (DEFER).
Ruling: ONE fix wave, two commits (brief: final-fix-brief.md). Commit A docs: final-review I1, I2, M1-M4 plus ADR-007 margin 3 made accurate for the security M-1 facts (docs only, no quarantine code change). Commit B tests: add shared parity cases (test-only, allowed by Global Constraints) that kill the QA survivors 10e, 4d-4g, 6b, 5g-5l; regenerate vectors.json; update quoted case counts. Why: Slice 8 code ships with behaviours no test pins; cost if wrong: counts and cases to revert. No library change. Fuzz digest unaffected (generator untouched).
Ruling: M-1 (quarantine fold gap, pre-existing) is OUT OF SCOPE for code (changing quarantine in two ports needs the human); documented in ADR-007 margin 3 and reported to the human.
Final fix wave dispatched: implementer a1132396b58094eca (opus), BASE d9c7a0f. Then: scoped re-review of d9c7a0f..HEAD, worktrees wt-qa/wt-sec removal, workspace cleanup, finishing-a-development-branch.
Final fix wave DONE_WITH_CONCERNS (opus a1132396b58094eca): commits a093e24 (docs: ADR-006 amendment, upgrade notes, ADR-007 margin 3) and 00a63dd (8 new shared rescore cases, 186 -> 194, vectors regenerated LF). Suites with corpus: Python 1104+1 skipped, TS 702, C# 650. Controller verified: tree clean, no library file changed, no private strings, no trailers, vectors.json 0 CR.
 Killed: 4d,4e,4f,5g-5l,10e. Not killed: 4g (reject Lt) = equivalent via Rescore (Words only sees lower-cased text; no Lt survives lower-casing); 6b (lone surrogate non-word) = not pinnable: vectors.json is written as UTF-8 and cannot carry a lone surrogate (vector-format change = owner's decision). ADR-007 margin 3 claims reproduced in all three languages per implementer.
 Scoped re-review ac12d366bc4186722 (sonnet) dispatched over d9c7a0f..00a63dd.
