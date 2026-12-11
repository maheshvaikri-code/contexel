# QA report (G5, adversarial) - Slice 8, branch HEAD d9c7a0f

Method: every result below was produced by executing in a disposable detached worktree of d9c7a0f. Each mutant was applied, the focused tests run, then reverted; `git status --porcelain` was empty after every one. No tracked file of the real repository was touched. Fuzz corpus: default seed 20261126, 20000 cases, replayed by TypeScript and C#. Mutant attempts that failed to apply or failed to compile because of my own shell quoting were discarded and redone; they are not counted.

## Mutant table

Paths are relative to the worktree root. "vec" = shared parity vectors (CaseTests / test_parity_cases / parity.test); "fuzz" = the seeded replay.

| # | Mutant | Tests that failed | Verdict |
|---|--------|-------------------|---------|
| 1a | Py stem guard `>= 5` (contexel/stem.py) | 6: test_stem (families[run], rule_table_examples), test_parity_cases (undoubling, each_listed_letter, keeps_three_code_points, committed_cases_equal_what_the_case_table_builds_today) | KILLED |
| 1b | TS stem guard `>= 5` (ts/src/stem.ts) | 6 of 694: cases undoubling, each_listed_letter, keeps_three_code_points; stem family run; rule table examples; every fuzz case | KILLED |
| 1c | C# stem guard `>= 5` (csharp/Contexel/Stem.cs) | 6 of 642: 3 CaseMatchesPython (undoubling*), StemFamiliesUnify[run], TheRuleTableExamples, EveryFuzzCaseMatchesPython | KILLED |
| 2a | Py guard removed | 4: rule_table_examples, keeps_three_code_points, committed_cases_equal..., fuzz-generator coverage test | KILLED |
| 2b | TS guard removed | 3: keeps_three_code_points, rule table examples, every fuzz case | KILLED |
| 2c | C# guard removed | 3: CaseMatchesPython[keeps_three_code_points], TheRuleTableExamples, EveryFuzzCaseMatchesPython | KILLED |
| 3a | Py guard `>= 3` | same 4 as 2a | KILLED |
| 3b | TS guard `>= 3` | same 3 as 2b | KILLED |
| 3c | C# guard `>= 3` | same 3 as 2c | KILLED |
| 4a | C# IsWordCodePoint widened with Mn | 3: CaseMatchesPython[capital_i_with_dot_above_in_stem_mode], [..._lower_cases_to_i_...], EveryFuzzCaseMatchesPython | KILLED |
| 4b | widened with underscore | 5: AuditRecordMatchesPython, ComposedContractMatchesPython, RescoreMatchesPython, CaseMatchesPython[trace_report/contract_on_fixture], EveryFuzzCaseMatchesPython | KILLED |
| 4c | narrowed: reject Nd | 2: ParityTests.EdgeRescoreNonStringFields, EveryFuzzCaseMatchesPython | KILLED |
| 4d | narrowed: reject Nl (Roman numerals etc.) | NONE (642 passed) | SURVIVED |
| 4e | narrowed: reject No (superscript two etc.) | NONE | SURVIVED |
| 4f | narrowed: reject Lm (modifier letters) | NONE | SURVIVED |
| 4g | narrowed: reject Lt (titlecase letters) | NONE | SURVIVED |
| 5a | IsCaseIgnorable always false | 1: CaseMatchesPython[capital_sigma_before_an_apostrophe_and_a_l...] | KILLED (vec only; fuzz did not) |
| 5b | IsCased always true | 2: CaseMatchesPython[capital_sigma_after_a_digit_is_not_final], EveryFuzzCaseMatchesPython | KILLED |
| 5c | IsCased always false | 3: CaseMatchesPython[sigma_at_the_end_of_a_word_is_final], [sigma_before_an_apostrophe...], EveryFuzzCaseMatchesPython | KILLED |
| 5d | FinalSigma look-behind cased test dropped | 2: [sigma_after_a_digit_is_not_final], EveryFuzzCaseMatchesPython | KILLED |
| 5d2 | look-behind removed entirely | 1: [sigma_after_a_digit_is_not_final] | KILLED (vec only) |
| 5e | look-ahead loop removed | 1: [sigma_before_an_apostrophe...] | KILLED (vec only) |
| 5e2 | look-ahead ignores Cased | 1: [sigma_before_an_apostrophe...] | KILLED (vec only) |
| 5f | MidWordPunctuation removed from IsCaseIgnorable | 1: [sigma_before_an_apostrophe...] | KILLED |
| 5g | IsCaseIgnorable without Cf | NONE | SURVIVED |
| 5h | IsCaseIgnorable without Mn | NONE | SURVIVED |
| 5i | IsCaseIgnorable without Lm | NONE | SURVIVED |
| 5j | IsCased without U+00AA/U+00BA | NONE | SURVIVED |
| 5k | IsCased without the case-mapping tail (Roman numerals, circled letters) | NONE | SURVIVED |
| 5l | IsCased without U+1F130..1F149 | NONE | SURVIVED |
| 6a | Words: each UTF-16 unit its own code point (no pair handling) | 6: CaseMatchesPython[stem_keeps_an_astral_letter..., word_keeps_an_astral_letter..., word_boundary_sees_an_astral_letter, stem_window_counts_code_points], RescoreModeTests.MatchStemWindowCountsCodePoints, EveryFuzzCaseMatchesPython | KILLED |
| 6b | lone surrogate treated as a word character | NONE | SURVIVED |
| 6c | Words start index in UTF-16 units | 2: RescoreModeTests.MatchStemWindowCountsCodePoints, CaseMatchesPython[stem_window_counts_code_points] | KILLED |
| 7a | PyLower: U+0130 special case removed | 3: CaseMatchesPython[capital_i_with_dot_above_in_stem_mode], [..._lower_cases_to_i_...], EveryFuzzCaseMatchesPython | KILLED |
| 7b | PyLower: sigma handling removed (always small sigma) | 3: [sigma_at_the_end_of_a_word_is_final], [sigma_before_an_apostrophe...], EveryFuzzCaseMatchesPython | KILLED |
| 7c | sigma always final | 2: [sigma_before_an_apostrophe...], [sigma_after_a_digit_is_not_final] | KILLED (vec only) |
| 7d | early-return guard ignores U+0130 | 3 (as 7a) | KILLED |
| 7e | early-return guard ignores sigma | 3 (as 7b) | KILLED |
| 8a | generator: two-letter ROOTS never drawn | test_fuzz_generator: pinned-digest test and test_every_kind_error_code_and_strict_mode_is_covered; with the pinned test deselected the coverage test alone still fails | KILLED |
| 8a2 | ROOTS made 3-letter | same two; coverage test alone still fails | KILLED |
| 8b | U+0130 dropped from the domain | same two; coverage test alone still fails | KILLED |
| 8c | astral letters dropped from NARROW | same two; coverage test alone still fails | KILLED |
| 8d | capital sigma dropped | same two; coverage test alone still fails | KILLED |
| 8e | astral letters replaced by BMP CJK | same two; coverage test alone still fails | KILLED |
| 9a | TS decideCorpus ignores CI | 1: "the corpus guard fails closed in CI, skips locally and replays..." | KILLED |
| 9b | TS CI="" treated as CI | same 1 | KILLED |
| 9c | TS configured="" treated as configured | same 1 | KILLED |
| 9d | TS CI="false" not CI | same 1 | KILLED |
| 9e | C# DecideCorpus ignores CI | 4: TheCorpusGuardFailsClosedInCi(null,"false"), (null,"1"), (null,"true"), ("","true") | KILLED |
| 9f | C# CI="" treated as CI | 2: (null,""), ("","") | KILLED |
| 9g | C# configured="" treated as configured | 3: ("",null), ("","true"), ("","") | KILLED |
| 9h | C# CI="false" not CI | 1: (null,"false") | KILLED |
| 10a | C# Rescore `first` = last occurrence | 3: ParityTests.ComposedContractMatchesPython, RescoreMatchesPython, EveryFuzzCaseMatchesPython | KILLED |
| 10b | `first` shifted +1 for every term | NONE | SURVIVED, equivalent (a uniform shift leaves every gap unchanged) |
| 10c | proximity term pair order swapped | 17 (vectors, RescoreModeTests, EveryFuzzCaseMatchesPython) | KILLED |
| 10d | score summed in term order instead of row order | NONE | SURVIVED, probably equivalent (differences vanish under round-6; not proven) |
| 10e | substring mode: `first[t]` is a UTF-16 index instead of `toCp(firstIdx)` | NONE in the suite; the extra probe (below) fails it | SURVIVED (real gap) |
| 10f | proximity pairs terms[j] with terms[j+2] | 6 incl. EveryFuzzCaseMatchesPython | KILLED |
| W1 | TS corpus-guard wiring (`if (decision.action === "fail")` disabled) | does not compile (TS2339 narrowing errors) | KILLED by the type checker |
| W2 | C# `Assert.False(action == Fail, NotSet)` removed | none in the normal run; under CI=true with the variable unset the 3 fuzz tests still fail, but through a null path rather than the NotSet message | SURVIVED (message wiring untested) |

Totals: 60 mutants run; 45 killed (44 by tests, 1 by the compiler); 15 survived. Of the 15: 12 are real gaps (4d, 4e, 4f, 4g, 5g-5l, 6b, 10e), 2 are equivalent or probably equivalent (10b, 10d), 1 is the guard-message wiring (W2).

Verification that each real survivor is a divergence and not an equivalent mutant: I added a temporary xunit file in the scratch worktree only (deleted afterwards, nothing committed) that replays Python-canon outputs. Against the unmutated tree it passes. Against each survivor it fails: 4d, 4e, 4f, 4g, 6b, 10e (probe tests WordCodePointsAllUnicode and/or RescoreCases) and 5g-5l (FinalSigmaContextsAllUnicode).

## Probe results (against the Python canon)

- Stemmer 408: enumerating all 26^3 three-letter bases x {ing, ed, ings, eds} (70304 words), a guard-less copy of `stem` and the guarded `stem` differ for exactly 408 words. Confirmed.
- TypeScript and C# vs Python on those 408 words plus 200 random words (letters, astral letters U+20000, U+20001, U+2A6D6, U+1D49C, suffixes, doubled endings): 0 mismatches in each (608 words).
- Rescore, 19 inputs x 3 modes (word, substring, stem) = 57 cases (astral letters, U+0130 in text and in the query, final sigma, sigma before an apostrophe, after a digit, alone, doubled, before a combining mark, after an astral letter, NFC, lone high and lone low surrogates, superscript two, Roman numeral, Extended Arabic-Indic digit, modifier letter, titlecase letter, and substring and word proximity gaps of exactly 80 code points with 0, 5 and 40 astral letters inside): TypeScript 0 mismatches, C# 0 mismatches (score value and the int-0 vs float distinction).
- Exhaustive C# vs Python over all 1114112 code points: `IsWordCodePoint` vs Python `[^\W_]` 0 mismatches; `PyLower` of each single code point vs `str.lower()` 0 mismatches (1433 case-changing code points); Final_Sigma in 5 contexts per code point (before, after, between, behind a skipped neighbor, before a trailing letter), about 5.6 million checks, 0 mismatches. This is environment-dependent (Python 3.12 Unicode tables vs the .NET 8 runtime on this machine): a point-in-time result, not a CI guarantee.
- Default corpus (seed 20261126, 20000 cases) replay: TypeScript 0 divergences, C# 0 divergences. Seed 7 (2223 error cases, 25 redrawn) and seed 11 (2140, 19 redrawn): both ports 0 divergences (TS "every fuzz case matches the Python canon (seed N)" passes; C# 642 passed).
- Corpus guard in real runs: TS with CI=true and no variable fails ("the fuzz corpus is configured in CI"); with neither set: 1 skipped. C# with CI=true and no variable: 3 fuzz tests fail; with nothing set (or CI="" and variable ""): 642 passed, 0 skipped (see M1).
- Benchmarks: `python tools/check_benchmark_numbers.py` passes ("README, PyPI README and site agree with the generated results"). `git diff 37eef2d HEAD --stat -- benchmarks site README.md` prints nothing.

## Suite numbers (unmutated tree, `git status --porcelain` empty before each run)

- Python (doctrine tests excluded, stale pip install shadowed by PYTHONPATH): 1094 passed, 3 skipped (1097 total; the plan expected 1096 passed + 1 skipped, same total). The 3 skips are environmental: two need the downloaded dataset cache, one needs symbolic links. No warnings.
- TypeScript (corpus set): tests 694, pass 694, fail 0, skipped 0. Type check clean.
- C#: Passed 642, Failed 0, Skipped 0, Total 642. Forced full rebuild: 0 warnings, 0 errors.

## Findings

No Critical findings. The implementation matches Python under every probe; the findings are test-strength gaps.

- I1 (Important) - Substring-mode position conversion is untested. Mutant 10e (`first[t] = firstIdx`, a UTF-16 index, instead of `toCp(firstIdx)` in csharp/Contexel/Stages.cs) passes all 642 C# tests, the shared vectors and the 20000-case fuzz. A C# substring rescore with proximity on, with astral letters between two query terms, would diverge from Python (probe case: "ab" + astral x k + dashes + "cd", code-point gap exactly 80). Stem mode has window vectors (MatchStemWindowCountsCodePoints); substring mode has none. Suggested: add one shared vector (match substring, proximity on, astral letters between the terms, gap 80).
- M1 (Minor) - The C# fuzz replay "skips" by returning early, so a local run without CONTEXEL_FUZZ_CASES reports 642 Passed and 0 Skipped, identical to a run that replayed 20000 cases. TypeScript reports 1 skipped. Under CI it fails closed, as intended.
- M2 (Minor) - IsWordCodePoint categories Nl, No, Lm and Lt (4d-4g) are not exercised by any vector or by the fuzz domain (U+01C5 is excluded by design). Add one vector with a Roman numeral, a superscript digit, a modifier letter and a titlecase letter.
- M3 (Minor) - "A lone surrogate is not a word character" (6b) is stated in a doc comment and untested.
- M4 (Minor) - Final_Sigma side conditions beyond the apostrophe are untested (5g Cf, 5h Mn, 5i Lm, 5j U+00AA/U+00BA, 5k case-mapped cased characters, 5l squared letters). The fuzz alone never catches a sigma-context mutant (5a, 5d2, 5e, 5e2, 7c); the vectors are the only defense there. The exhaustive probe shows the current code is exact for all code points; consider a compact permanent version of it if the Unicode data can be pinned.
- M5 (Minor) - W2: the NotSet message wiring of the corpus guard is not checked by any test; without the Assert the CI case still fails, but through a null dereference. The pure-function tests do kill every weakening of `decideCorpus` / `DecideCorpus` (9a-9h).
- I2 (Info) - The exhaustive Unicode agreement held for .NET 8 here against Python 3.12. It depends on the host runtime's Unicode data, so a Linux/ICU image or a newer .NET could differ; not reproducible from here.
- I3 (Info) - Python shows 3 skips instead of the expected 1 (dataset cache, symbolic links); the total of 1097 matches.
