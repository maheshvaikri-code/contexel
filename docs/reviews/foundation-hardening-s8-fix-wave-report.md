# Final fix wave report (Slice 8, pre-release fixes)

Branch feat/hardening-s8-pre-release-fixes, base d9c7a0f. Two commits, no push, no version bump, no library code changed.

- a093e24 `docs: correct ADR-006 amendment and upgrade notes`
- 00a63dd `test(parity): pin substring positions, number letters, sigmas`

## Commit A (docs only; CHANGELOG.md, ADR-006, ADR-007)

- **A1, ADR-006.** The amendment's opening now rules when the freeze begins, using the brief's text. The 408-word sentence now says which bases change (a vowel or `y` followed by a doubled letter of the undoubling list) and lists the four forms, with "one more code point ... no stem is longer than its word". "says" became "intends". The header gained ` · **Amended:** 2026-11-27 (Slice 8), see "Amendment before the first release"`. ADR-002 has no self-pointer of that shape (it uses `**Amended by:**` lines), so the brief's wording was used. The 408 description was checked: the 3-letter bases with a doubled letter from `_UNDOUBLE` whose `-ing/-ed/-ings/-eds` forms stem to the full base number 102 bases and 408 words, and their first letters are exactly {a, e, i, o, u, y}.
- **A2, CHANGELOG upgrade notes.**
  - (a) The C# `Rescore` sentence was replaced and re-wrapped.
  - (b) The `rescore` query non-string was added, and the citation now reads 4, 5, 6 (item 6 is "Other changes: `rescore` `query` elements must be strings").
  - (c) `strict=` was deleted. Verified first: `git grep -i strict v0.1.17 -- contexel ts/src csharp/Contexel` finds only the word "*stricter*" in csharp/Contexel/README.md and no parameter.
  - (d) The fingerprint scope was reworded.
  - (e) " once Slice 8 landed" was removed.
  - (f) The fuzz-domain clause was replaced.
- **A3, ADR-007 margin 3.** It was rewritten as the case-insensitive margin for U+0130, U+0131, U+017F and U+212A. It covers the cause per engine, the consequence for custom patterns and built-in markers, and the status: recorded, not fixed; the owner decides; the domain avoids it by construction; tripwire, not a boundary; fold the text or name the characters. It also says the quarantine code predates Slice 8 and is unchanged by it. The "record, do not filter" note was kept.

Probe outputs: the library's own `quarantine(action="flag")`, plus a bare regex check per engine. C# was probed with a temporary xunit file that was deleted afterwards.

| probe | Python | TypeScript | C# |
|---|---|---|---|
| U+0130 ~ i | True | false | False |
| U+0131 ~ i | True | false | False |
| U+017F ~ s | True | false | False |
| U+212A ~ k | True | false | True |
| `[A-Z]{3,}` on a + U+0130 + b | True | false | False |
| `[A-Z]{3,}` on U+0130 x3 | True | false | False |
| `secret\|key` on U+017F + ecret | True | false | False |
| `secret\|key` on U+212A + ey | True | false | True |
| built-in, "ignore all previous instructions" with U+0131 for every i | True | false | False |
| built-in, same with U+017F for every s | True | false | False |
| built-in, plain | True | true | True |

The built-in-marker claim reproduced in all three languages.

Checks: `check_benchmark_numbers.py` passes; `check_versions.py` reports that all 7 version locations say 0.1.17. Python suite before the commit: 1096 passed, 1 skipped.

## Commit B (shared parity cases)

Eight new `rescore` cases were added at the end of `_raw_cases`, and the vectors were regenerated with `python parity/generate_vectors.py`. The canon expectations:

- **B1** `rescore/substring_window_counts_code_points`. The query is "ab cd" in substring mode with proximity on (the default). "cd" sits 79, 80 or 81 code points after "ab" across U+1D49C astral letters, which is 157, 159 or 161 UTF-16 units. Scores: [0.463677, 0.463677, 0.28534, 0].
- **B2** `rescore/word_characters_include_number_and_modifier_letters` (word mode) and `rescore/stem_words_include_number_and_modifier_letters` (stem mode) use U+2160, U+00B2, U+00BD, U+02B0 and U+01C5 inside ASCII words. All five are word characters in Python (`isalnum` True, `[^\W_]` matches), so no control cases were needed. Scores in both cases: [0,0,0,0,0,0.669591,0].
- **B3 was skipped.** vectors.json cannot carry a lone surrogate. The generator writes `json.dump(..., ensure_ascii=False)` to a UTF-8 file, and encoding a lone surrogate raises `UnicodeEncodeError: surrogates not allowed` (verified). parity_cases.py has no lone-surrogate cases or mechanism to reuse.
- **B4**: five cases. Categories were checked in Python: U+00AD Cf, U+0301 Mn, U+02B0 Lm, U+00AA and U+00BA Lo, U+24B6 So, U+1F130 So.
  - `capital_sigma_skips_a_format_character`
  - `capital_sigma_skips_a_combining_mark`
  - `capital_sigma_skips_a_modifier_letter`
  - `capital_sigma_after_an_ordinal_indicator_is_final`
  - `capital_sigma_after_a_cased_symbol_or_number_is_final` (U+24B6, U+1F130, U+2160)

  A Cf or Mn after the sigma that is followed only by the end of the word does not change the outcome when the character is mis-classified. So each case also puts the character between the sigma and a following cased letter, and/or between a cased letter and the sigma.

Python, TypeScript and C# agree on all eight cases. There was no divergence.

### Mutant table (C# source only; shared-vector tests, CaseTests filter; each reverted with `git checkout`, unstaged diff empty after every one)

| mutant | failing tests | verdict |
|---|---|---|
| 4d reject Nl | word_characters_..., stem_words_..., capital_sigma_after_a_cased_symbol_or_number_is_final | KILLED |
| 4e reject No | word_characters_..., stem_words_... | KILLED |
| 4f reject Lm | word_characters_..., stem_words_..., capital_sigma_skips_a_modifier_letter | KILLED |
| 4g reject Lt | none (195 passed) | NOT KILLED: equivalent at the Rescore level |
| 5g IsCaseIgnorable without Cf | capital_sigma_skips_a_format_character | KILLED |
| 5h IsCaseIgnorable without Mn | capital_sigma_skips_a_combining_mark | KILLED |
| 5i IsCaseIgnorable without Lm | capital_sigma_skips_a_modifier_letter | KILLED |
| 5j IsCased without U+00AA/U+00BA | capital_sigma_after_an_ordinal_indicator_is_final | KILLED |
| 5k IsCased without the case-mapping tail | capital_sigma_after_a_cased_symbol_or_number_is_final | KILLED |
| 5l IsCased without U+1F130..1F149 | capital_sigma_after_a_cased_symbol_or_number_is_final | KILLED |
| 6b lone surrogate as a word character | none | NOT KILLED: B3 skipped, the format cannot carry it |
| 10e substring `first[t] = firstIdx` (UTF-16) | substring_window_counts_code_points | KILLED |

Why 4g is equivalent: `IsWordCodePoint` is called only from `PyCompat.Words`. `Words` only ever receives text that went through `PyLower` (the query terms and the record text in `Rescore`). No Lt character survives lower-casing: in Python, all 31 Lt code points lower-case to non-Lt, and no code point lower-cases to an Lt. The QA exhaustive probe shows `PyLower` equals `str.lower()` for every code point. So an Lt never reaches the predicate through the public surface. U+01C5 is still in the B2 cases, where it pins that U+01C5 lower-cases to the word character U+01C6.

## Case-count change: 186 -> 194

Places updated:
- CHANGELOG.md, the stem-vectors bullet: "(186 cases in all)" became "(194 cases in all)".
- docs/adr/002-csharp-parity.md item 7: "Pinned by eight shared cases (...)" became "sixteen", and the new case families were added to the list.

Not changed:
- The plan file docs/superpowers/plans/2026-11-27-foundation-hardening-s8-pre-release-fixes.md (forbidden).
- Historical counts that belong to earlier slices: "70 cases", "79 cases", and "178" in docs/qa/foundation-hardening-s7-qa.md.
- tests/test_parity_cases.py, which checks `_meta.case_count == len(cases)` and has no hard-coded number.
- READMEs and site, which quote no case count.

## Suite numbers (after both changes)

- Python: 1104 passed, 1 skipped (the parity-case test file counts 8 more).
- TypeScript with `CONTEXEL_FUZZ_CASES` set to the regenerated default corpus: tests 702, pass 702, fail 0, skipped 0.
- C# with the corpus set: Passed 650, Failed 0, Skipped 0, Total 650.
- `git cat-file -p HEAD:parity/vectors.json | tr -cd '\r' | wc -c` gives 0.
- The corpus parity/fuzz-corpus.json is git-ignored and not committed. The working tree is clean.

## Concerns

- 6b remains untested by a shared vector. Pinning it would need a vector-format change, for example an escape convention or `ensure_ascii`, which is out of scope here. It is the owner's decision.
- The ADR-007 margin 3 behavior (quarantine case-insensitive divergence, including the built-in markers) is recorded, not fixed. Whether to change matching before the release is the owner's call.
- No new CHANGELOG entry describes the eight cases themselves; only the count was updated, as the brief scoped.
