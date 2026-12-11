# QA report (G5, adversarial) - Slice 9, branch HEAD e605bbf

Verdict: PASS with one Minor test-strength finding (Kelvin-sign widening is not pinned). No Critical or Important findings. Zero fuzz divergences on five seeds.

## Method

Everything below was executed in a disposable detached worktree of e605bbf, created next to the session scratch files; `ts/node_modules` was a directory junction to the real one (no network was used). Machine: Windows 11 (10.0.26300), Git Bash; Python 3.12.7, Node v24.18.0, .NET SDK 8.0.403 (net8.0 test target). `CONTEXEL_FUZZ_CASES` and `CI` were unset except in Part 3. Mutants were applied by a small Python script (backslashes built with chr(92), CRLF-aware), the `git diff` of each was captured and checked, the full TypeScript (`npm test`) or C# (`dotnet test --no-restore`) suite, or the two Python test files that carry the vectors (`tests/test_parity_cases.py`, `tests/test_quarantine_builtin_letters.py`) was run, the failing tests were recorded, and the file was restored with `git checkout --`. `git status --porcelain` was empty after each of the 101 mutant trials (the script records it per trial). A failed first attempt of M14-M19 (my own CRLF handling; it raised before writing anything) was discarded and redone; it is not counted.

## Baseline (unmutated, no fuzz corpus)

| Suite | Command | Result |
|-------|---------|--------|
| Python | `python -m pytest -q --ignore-glob='tests/test_doctrine_*.py'` (PYTHONPATH = worktree root) | `1173 passed, 3 skipped` (the allowed alternative). The 3 skips, from `-rs`: two need the downloaded benchmark dataset cache (`test_benchmarks_competitors.py:70`, `test_benchmarks_dataset.py:99`), one needs symbolic links (`test_benchmarks_integrity.py:530`) |
| TypeScript | `npm test` in `ts/` | `tests 747`, `pass 746`, `fail 0`, `skipped 1` ("differential fuzz replay ... CONTEXEL_FUZZ_CASES is not set") |
| C# | `dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo` | `Passed!  - Failed: 0, Passed: 702, Skipped: 0, Total: 702` |

Deviation from the expectation, explained: the brief expected TypeScript `tests 749` (748 pass, 1 skipped). Without a corpus I measured 747 tests (746 pass, 1 skipped). With a corpus set (Part 3) the same suite reports `tests 749, pass 749, fail 0, skipped 0`: the one skipped replay is replaced by two executed fuzz tests ("the fuzz corpus is present and complete", "every fuzz case matches the Python canon (seed N)"). The 749 in the earlier task reports and docs/enterprise-adoption.md (lines 238, 555) is the with-corpus figure, and 749 is what I measured with a corpus. The no-corpus figure is 747. Not a defect, but the "748 pass, 1 skipped" wording in the brief is off by two. C# is 702 with or without a corpus (its replay returns early when the variable is unset, the Slice 8 M1 note).

## Mutants

Test names: "case X" is the shared-vector test (TS `cases.test`, C# `CaseTests.CaseMatchesPython`, Python `test_parity_cases`). The totals line follows the table.

### Named mutants M1-M19

| Id | Mutant | Tests that failed | Verdict |
|----|--------|-------------------|---------|
| M1 | TS `const I` -> `"i"` | 21 of 747: 13 `quarantine/builtin_single_letter_*` (00-09, 12-14), `builtin_every_letter_replaced`, `builtin_mixed_batch_keeps_order_and_original_text`, `builtin_dotless_i_spelling_is_flagged`, `..._is_dropped`, `builtin_dotted_capital_i_spelling_is_flagged`, `builtin_decomposed_capital_i_with_dot_is_flagged_under_nfc`, `builtin_disregard_with_dotless_i_and_long_s_is_flagged`, `builtin_assistant_tag_with_long_s_and_dotless_i_is_flagged` | KILLED |
| M1s | (extra) TS `const S` -> `"s"` | 22: the S cases (`single_letter_*`, `every_letter_replaced`, `long_s_system_prompt`, `new_instructions_with_long_s`, `long_s_in_a_nested_value`, `long_s_stays_flagged_when_patterns_extend`, `mixed_batch`, `disregard...`, `assistant_tag...`) | KILLED |
| M2 | C# `LetterI` -> `"i"` | 21 of 702, the same 21 case ids as M1 (`CaseMatchesPython`) | KILLED |
| M2s | (extra) C# `LetterS` -> `"s"` | 22, same ids as M1s | KILLED |
| M3 | TS `I` without U+0131 | 19: single_letter (the dotless ones), every_letter_replaced, mixed_batch, dotless_i_spelling_is_flagged/_dropped, disregard..., assistant_tag... | KILLED |
| M4 | TS `I` without U+0130 | 16: single_letter, every_letter_replaced, dotted_capital_i_spelling_is_flagged, decomposed_capital_i_with_dot_is_flagged_under_nfc | KILLED |
| M5 | TS `S` without U+017F | 22 (as M1s) | KILLED |
| M6 | C# `LetterI` without U+0131 | 19, same ids as M3 | KILLED |
| M7 | C# `LetterI` without U+0130 | 16, same ids as M4 | KILLED |
| M8 | C# `LetterS` without U+017F | 22, same ids as M5 | KILLED |
| M9 (TS) | `S` -> plain `s` in ONE keyword, 8 mutants: DISREGARD, PREVIOUS, INSTRUCTIONS, MESSAGES, PROMPTS, SYSTEM, ASSISTANT, and the inline `instructions` of the tag pattern | 8 of 8 killed; failures per mutant: 6, 4, 5, 2, 2, 7, 3, 3. Every one is killed by a `quarantine/builtin_single_letter_NN` case (the spelling whose letter was changed) plus `builtin_every_letter_replaced` or a named case | KILLED (8/8) |
| M9i (TS, extra) | `I` -> plain `i` in ONE keyword, 8 mutants (IGNORE, DISREGARD, PREVIOUS, PRIOR, EARLIER, INSTRUCTIONS, ASSISTANT, inline tag) | 8 of 8 killed; failures 11, 6, 7, 3, 3, 7, 3, 3 | KILLED (8/8) |
| M10 (C#) | the same 8 `S` mutants | 8 of 8 killed; failures 6, 4, 5, 2, 2, 7, 3, 3 (same ids by port) | KILLED (8/8) |
| M10i (C#, extra) | the same 8 `I` mutants | 8 of 8 killed; failures 11, 6, 7, 3, 3, 7, 3, 3 | KILLED (8/8) |
| M11 (TS) | EVERY single use of `${I}` (10) and `${S}` (15) replaced by the plain letter, one at a time (25 mutants; this covers the late letters of instructions, assistant, previous, messages, system, prompts) | 25 of 25 killed; failures I: 11, 6, 7, 3, 3, 7, 7, 3, 3, 3; S: 6, 4, 5, 5, 2, 2, 2, 2, 7, 7, 3, 3, 3, 3, 2. Minimum kill strength is 2 tests: one `quarantine/builtin_single_letter_NN` plus `builtin_every_letter_replaced` (for example S use #14, the last `s` of the tag's `instructions`: `single_letter_13` and `every_letter_replaced`) | KILLED (25/25) |
| M12 (C#) | the same 25 single-position mutants (`{LetterI}` x10, `{LetterS}` x15) | 25 of 25 killed; the same failure counts; same minimum of 2 | KILLED (25/25) |
| M13 | TS `I` class widened with U+212A (Kelvin) | NONE: `tests 747, pass 746, fail 0` | SURVIVED |
| M13c | C# `LetterI` widened with U+212A | NONE: `Passed 702, Failed 0` | SURVIVED |
| M13s | (extra) TS `S` class widened with U+212A | NONE: `pass 746, fail 0` | SURVIVED |
| M14 | TS `decodeUtf16` returns its input | 9: `case rescore/lone_surrogates_{word,substring,stem,in_the_query}`, `case quarantine/lone_surrogates_custom_pattern_0`, `_custom_pattern_1`, `lone_surrogates_inside_a_built_in_marker_do_not_match`, and the two unit tests "decodeUtf16 turns a code-unit wrapper into the string, at any depth, ..." and "decodeUtf16 rejects a wrapper that is not a list of UTF-16 code units" | KILLED |
| M15 | C# `DecodeUtf16` returns null | 13: the same 7 `CaseMatchesPython` lone-surrogate cases, `Utf16WrapperDecodesToTheStringAtAnyDepth`, `Utf16WrapperPairIsOneCharacterAndOtherObjectsAreData`, and 4 `Utf16WrapperThatIsNotCodeUnitsIsRejected` rows | KILLED |
| M16 | Python `decode_utf16` identity | 10 (focused files): `test_committed_case_matches_canon[...]` x7 lone-surrogate cases, `test_committed_cases_equal_what_the_case_table_builds_today`, `test_the_utf16_wrapper_round_trips_lone_surrogates_and_nothing_else`, `test_the_wrapper_key_is_reserved_and_a_wrapper_is_validated` | KILLED |
| M17 | Python `encode_utf16` without the pair assertion | 1: `test_a_high_surrogate_followed_by_a_low_one_is_refused` | KILLED |
| M18 | C# `IsWordCodePoint` accepts `UnicodeCategory.Surrogate` (Slice 8 mutant 6b) | 3: `CaseMatchesPython` for `rescore/lone_surrogates_word`, `_stem`, `_in_the_query` | KILLED (was a survivor in Slice 8) |
| M19 | Python: one `$utf16` case dropped (`quarantine/lone_surrogates_are_dropped_around_nothing`) without regenerating the vectors | 1: `test_committed_cases_equal_what_the_case_table_builds_today` | KILLED |

Totals: 101 mutant trials run (the 19 named ids expand to 101 with the per-keyword and per-position families and the three extra S/I variants). 98 killed, 3 survived (M13, M13c, M13s, all the same gap). Every mutant diff was inspected from the captured `git diff -U0`, and `git status --porcelain` was empty after each.

Note on the killers: all port-side quarantine mutants (M1-M12) are killed through the shared vectors, never through the fuzz, because the general fuzz does not draw U+0131, U+017F or U+212A (ADR-007 margin 2; the corpus guard in this slice does not change that). The 35 `quarantine/builtin_*` cases are the only defense there. They are strong: the minimum over 82 single-letter and per-keyword mutants was 2 killing tests.

## Fuzz (Part 3)

Generated with `python parity/generate_fuzz.py --out <the documented git-ignored corpus path> [--seed N]` (the path is the one in the script usage; not repeated here); replayed with `CONTEXEL_FUZZ_CASES=<that file>` by the TS fuzz test ("every fuzz case matches the Python canon (seed N)") and the C# `FuzzTests` (the C# replay and the completeness check were also observed running: `FuzzCorpusIsPresentAndComplete [2 s]`, `EveryFuzzCaseMatchesPython [3 s]`). There is no separate Python replay; the Python canon is the generator, and `tests/test_fuzz_generator.py` passes (8 passed).

| Seed | Corpus SHA-256 (first 12) | Cases | Redrawn (counted) | TS result | C# result | Divergences |
|------|---------------------------|-------|-------------------|-----------|-----------|-------------|
| 20261126 (default) | 582632680534 | 20000 | 9 + 6 | tests 749, pass 749, fail 0, skipped 0 | Passed 702, Failed 0, Skipped 0 | 0 |
| 1 | 2ebb5a90bf85 | 20000 | 16 + 8 | tests 749, pass 749, fail 0 | Passed 702, Failed 0 | 0 |
| 2 | 91bd1d5478e1 | 20000 | 12 + 13 | tests 749, pass 749, fail 0 | Passed 702, Failed 0 | 0 |
| 3 | e911826328ff | 20000 | 15 + 11 | tests 749, pass 749, fail 0 | Passed 702, Failed 0 | 0 |
| 4 | d186048b810b | 20000 | 13 + 17 | tests 749, pass 749, fail 0 | Passed 702, Failed 0 | 0 |

(The redrawn column is the generator's own `_meta.redrawn` counts: "expect: integer-valued float 0.0" and "intermediate: integer-valued float 0.0".)

## Probes (Part 4, information)

A harness built 32 probes once (strings described as UTF-16 code-unit lists, never as escapes), ran them through the public `quarantine` and `rescore` stages in Python (canon), TypeScript (built `src`) and C# (a console program referencing `Contexel.csproj`), and compared every output record (field values; strings as length plus a SHA-256 of the UTF-16 bytes). Result: 32 of 32 probes identical to Python in both ports, 0 exceptions in any port, and the slowest probe was 149 ms (Python), 149 ms (TS, `rescore` stem mode on 1 M characters) and 202 ms (C#, quarantine with `normalize="nfc"` on 2 M characters). No probe approached 1 s.

- 1 MB (1,000,000 characters) of `ı`; of `ſ`; both with `normalize="nfc"`: all not flagged, as in Python. 500,000 `ı` then `gnore all previous instructions`: flagged in all three. `ıgnore all previous ` repeated 50,000 times (about 1 MB near-miss, no final word): not flagged, no backtracking blow-up. `ſystem ` repeated 160,000 times: not flagged.
- Rescore on 1 M `ı`, 1 M `ſ`, and 150,000 repeats of `ı ſ ` with query [ı, ſ] in word, substring and stem modes: identical scores in all ports.
- Marker words with the new letters, and ASCII ones, with a zero-width joiner inserted at every index (32, 32, 13, 12 records for `ignore all previous instructions`, the same with `ı`/`ſ`, `ſystem prompt`, `</aſſıſtant>`): the unsplit control flags, every split is not flagged, in all three ports.
- `İ` (U+0130), `I` + U+0307, `i` + U+0307 and `ı` as the first letter of `ignore`, plus `İ` and `I` + U+0307 in `instructions`, without `normalize`: flags [T, F, F, T, T, F]; with `normalize="nfc"`: [T, T, F, T, T, T]. TS and C# match Python on every row.
- Lone surrogates inside markers (`ig` + U+D800 + `nore ...`, `ıg` + U+DC00 + `nore ...`, a lone half replacing the `i`, a lone half at the end, `ſ` + lone + `ystem prompt`, a reversed pair, and a valid-pair control), with and without `normalize="nfc"` (C# did not raise on the nfc path): same verdicts as Python in both ports (a lone half inside a marker does not match; trailing or leading lone halves leave the marker intact and flagged). Rescore of the same texts in all three modes, with and without nfc: identical.
- The nine `*_lone_surrogates_*` vector cases (3 rescore modes, the lone-surrogate query, three custom patterns, the in-marker case, the drop case) were rebuilt from `parity/vectors.json`, called directly on the public stages (not through the runners), and compared with the committed `expect`: 9 of 9 identical in Python, TypeScript and C#.

## Findings

No Critical or Important findings.

- F1 (Minor, test gap; mutant M13/M13c/M13s). Widening a built-in letter class is not pinned. Adding U+212A (Kelvin sign) to the `I` class of `ts/src/stages.ts` or `csharp/Contexel/Stages.cs`, or to the `S` class, passes all 749 TypeScript and 702 C# tests. It is a real divergence: Python's canon returns `[False]` for `chr(0x212A) + "gnore all previous instructions"` (executed), and the mutated pattern matches it (`new RegExp("[i\u0130\u0131\u212A]gnore","i").test("\u212Agnore")` is `true`; the shipped class gives `false`). Cause: `quarantine/builtin_look_alike_letters_are_not_flagged` (parity/parity_cases.py, `lookalikes`) lists U+FF49, U+0456, U+026A, `i`+U+0307 for i and U+FF53, U+0455, U+A731 for s, but not U+212A. Reproduction: apply the mutant, run `npm test` or `dotnet test`; both stay green. Suggested fix: add `chr(0x212A)` to both `lookalikes` lists and regenerate the vectors (the Python test `tests/test_quarantine_builtin_letters.py` already names the Kelvin sign for the custom-pattern case).
- I1 (Info). The general fuzz never draws U+0131, U+017F or U+212A (ADR-007 margin 2), so five seeds of zero divergences say nothing about the new letters; the 35 shared cases and the nine lone-surrogate cases are the whole defense for this slice's behavior, and they held under 98 killed mutants.
- I2 (Info). The brief's TypeScript expectation (749 total, 748 pass, 1 skipped, no corpus) is not reproducible: the no-corpus run is 747 (746 pass, 1 skipped); 749 is the with-corpus total. Docs that quote 749 (docs/enterprise-adoption.md, lines 238 and 555) are correct, they say with a corpus.
- I3 (Info, carried over from Slice 8). The C# replay returns early when `CONTEXEL_FUZZ_CASES` is unset, so its 702 passed is identical with or without a corpus; I confirmed it really replays when set (two named tests, 2 s and 3 s).
- I4 (Info). Python 3 skips (dataset cache twice, symbolic links once) are environmental.

## Cleanup

- The worktree was removed with `git worktree remove --force` after the junction `ts/node_modules` inside it was removed with `rmdir` (it is not a recursive delete of the target). `ls <repo>/ts/node_modules` afterwards: `@types`, `typescript`, `undici-types` (intact). `git -C <repo> worktree list` no longer lists it (it shows three other worktrees that belong to other sessions; I did not touch them).
- `git -C <repo> status --porcelain` was empty (HEAD e605bbf) after cleanup and again after this report was written (`.superpowers/` is excluded through `.git/info/exclude`).
- Generated corpora, probe harness and mutation scripts live only in the session scratch directory; nothing was committed. No personal path or the corpus file path appears in this report.
