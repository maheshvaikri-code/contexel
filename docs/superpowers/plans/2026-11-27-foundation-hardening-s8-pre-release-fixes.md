# Foundation hardening, Slice 8: Pre-release fixes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the four items the 0.2.0 release decision (2026-11-27) put in front of the tag: the stemmer's `added` to `ad` outcome, the C# fix for U+0130 and letters outside the Basic Multilingual Plane, tests for the fuzz gaps Slice 7's QA found, and upgrade notes. After this slice the three ports agree on every character the fuzz can draw, and the stemmer can be frozen at its first release.

**Architecture:** Four small, separable corrections, each with its own shared vectors so the three languages keep proving it. (1) One condition in the three stemmers (a doubled letter is dropped only when the base keeps four code points). (2) A code-point word tokenizer and a Python-faithful lower-casing in C# `rescore` (no new dependency, no regular expression). (3) The fuzz generator's domain widens to the characters (1) and (2) fixed, and it reaches the stemmer's new branch. (4) The corpus guard of the two fuzz replays becomes a pure function with unit tests. Documentation, ADR amendments and the upgrade notes ride with the code they describe.

**Tech Stack:** Python 3.9+ standard library and contexel (pytest); `node:test` for TypeScript; xunit 2.9.2 for C# (.NET 8). No new dependency.

**Spec:** the release decision of 2026-11-27 (the human's answers: version 0.2.0; stemmer "Fix before release"; before the tag "Upgrade notes", "Fuzz gap tests", "C# U+0130 and astral fix"), recorded in the master plan (`docs/plans/foundation-hardening.md`, Slice 8 row and deviation entry, written by Task 5); brief `docs/briefs/foundation-hardening.md` (AC 16 to 18b for the stemmer, AC 36 for the fuzz); ADR-002 item 7, ADR-006, ADR-007.

**Baseline (verified 2026-11-27 on `1825844`, `main` after the Slice 7 merge):** Python 1087 passed and 1 skipped (a symlink test, Windows; 1085 passed and 3 skipped where the benchmark dataset cache is absent); TypeScript 684 passed with the corpus variable set (681 passed and 1 skipped without it); C# 623. **Target after this slice (measured on the finished tree, same machine):** Python 1096 passed and 1 skipped (+9; expected 1094 and 3 skipped without the dataset cache, not measured); TypeScript 694 passed with the corpus, 691 passed and 1 skipped without it (+10); C# 642 (+19: nine shared cases, ten guard rows).

**How this plan was verified:** every block below is a `git diff` of a commit made in a scratch worktree of `1825844` (never typed by hand into the plan), and the plan was then **replayed onto a second fresh worktree of `1825844`** by extracting the blocks from this file with the script in "Execution notes": each task's tree id equals the scratch commit's (listed per task), and every red and green result quoted below was observed there. Measured on Windows, Python 3.12.7, Node 24, .NET SDK 8.0.403. Not verified: a CI run on Linux or macOS (the first CI run of the branch is that evidence; see Review Focus 1), and Python 3.9 and 3.13 (the pinned digest is checked by the CI matrix).

## Global Constraints

- **Scope.** Library code changes are exactly: `contexel/stem.py`, `ts/src/stem.ts`, `csharp/Contexel/Stem.cs`, `csharp/Contexel/PyCompat.cs`, `csharp/Contexel/Stages.cs`, and one comment in `ts/src/stages.ts`. Everything else is shared vectors, the fuzz generator and its tests, documentation and the CHANGELOG. If a task seems to need any other library change, **stop and report**.
- **No new dependency.** The C# word tokenizer uses `System.Globalization.CharUnicodeInfo`; Python and TypeScript are untouched except the stemmer condition.
- **No version bump, no release, no tag, no push, no pull request.** Identifiers change only at the release (the human's call); the work accumulates under `[Unreleased]` in `CHANGELOG.md`. Pushing and merging are the human's.
- **Generated files are regenerated, never edited:** `parity/vectors.json` only by `python parity/generate_vectors.py`; the corpus `parity/fuzz-corpus.json` is git-ignored and never committed.
- **Run Python with `PYTHONPATH` set to the repository root** (`export PYTHONPATH="$(pwd)"`): a stale pip-installed `contexel` shadows the repository otherwise.
- **The network is never used.** `ts/node_modules` must be present; if it is missing, **stop and ask**. The NuGet cache is present on this machine.
- One commit per task, Conventional Commits, **72 characters at most (count them)**. **No `Co-Authored-By` trailer** (the project owner's standing rule, which overrides the harness default).
- The repository is **public**: no Windows user name, home or temporary path, e-mail address or agent identifier in any file or commit message. The vector generator prints the path it wrote: do not paste that line anywhere.
- Tests are never weakened to go green. A fuzz divergence is **fixed or recorded as an ADR margin** (ADR-007, "Process"); it is never filtered, skipped or hidden. If a replay of the default corpus diverges, **stop and report** the cases (`python parity/generate_fuzz.py --seed 20261126 --show INDEX`): the plan measured zero on five seeds.
- This machine writes CRLF in the working tree; git stores LF. The blocks below are LF diffs and apply cleanly with `git apply` (`core.autocrlf=true`). **Never type a block by hand**: the editing tools decode backslash-u escapes and shells collapse backslashes. Extract them with the script in "Execution notes", then verify each task's tree id.
- The C# tests are run with `dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo`; the TypeScript tests with `npm test` in `ts/`. Environment variables are set with `export` in Git Bash.

## What the measurements decided

Before this plan was written, each change was prototyped and measured (scratch worktree of `1825844`, Python 3.12.7 with Unicode 15.0, Node 24 with Unicode 17.0, .NET 8). Numbers are from commands run there.

**The stemmer (Task 1).** With the guard (a doubled letter is undoubled only when the base has at least four code points), a stem changes if and only if, after the plural rule, the word is a vowel and two equal consonants from the undoubling list followed by `ing` or `ed`: 6 vowels times 17 letters = 102 bases, four forms each (`-ing`, `-ed`, `-ings`, `-eds`), so **exactly 408 words change** and the changed branch needs a three-code-point base, so every word that can change has at most seven code points. All 70,304 ASCII words of that shape were enumerated, and the prediction matched in 12,356,630 strings of length 1 to 5, the 30,522-word BERT vocabulary, 106,316 distinct tokens of three BEIR corpora and 400,000 random Unicode words (0 mismatches, no stem got longer). Effects: `added` and `adding` go from `ad` to `add` (1,518 occurrences in BEIR now meet `add` and `adds`); false joins disappear (`inning` with `in`, `offing` with `of`, `erring` with `er`); one real loss: `upped` and `upping` (16 occurrences) no longer meet `up`. The published inflected-query benchmark is unchanged (same episode digest, identical rows, with either stemmer). A guard of five instead of four fails three shared vector groups in TypeScript and in C# (it would keep `padd`), so four it is.

**C# `rescore` (Task 2).** Over every code point from U+0000 to U+10FFFF (surrogates excluded): the current C# word pattern differs from Python's `[^\W_]` on 88,235 code points (all astral letters and numbers); the new code-point predicate differs on **0**. `ToLowerInvariant` differs from Python's `lower()` on exactly one code point (U+0130) plus the context rule for a capital sigma at the end of a word; the new `PyLower` differs on **0** (checked with the final-sigma properties Cased and Case_Ignorable as well). TypeScript differs from Python only on 9,661 characters that Python 3.12's Unicode 15.0 calls unassigned (Node has Unicode 17); that is the existing Unicode-version margin, outside the fuzz alphabets. Runtime cost, 2,000 records of 2.5 million characters: word mode 95 ms (was 142), stem mode 125 ms (was 151), substring 32 ms (was 25) on a noisy machine, so no slower.

**The fuzz domain (Task 3).** With astral letters in every field, U+0130 and the sigmas allowed, the old C# tokenizer diverges on 62 to 70 cases per seed of 20,000 (seeds 20261126, 7, 11, 13, 17; 45, 30 and 10 for astral letters, U+0130 and sigma on one seed, one class at a time). The new C# and TypeScript: **0 on all five seeds**. The generator reached the stemmer's new branch **0 times** in the 2,000-case test corpus before this slice (its stems never form a three-letter base), so two-letter roots are added; they give 91 guard words in 2,000 cases and 884 in 20,000. With the guard removed in TypeScript alone, the shared vectors and the fuzz replay both fail (3 failures with the corpus: the new vector group, the fuzz replay, the rule table).

**The corpus guard (Task 4).** Weakening it (`if (process.env.CI)` replaced by `if (false)`) left every test passing: confirmed on `1825844` (`tests 690, pass 689, fail 0, skipped 1`). With the new unit tests, the same mutant fails one TypeScript test, and the equivalent C# mutant fails four rows.

**A margin found on the way (recorded in Task 3, not fixed).** With `patterns=["[A-Z]{3,}"]` (case-insensitive), Python quarantines `a` + U+0130 + `b` and U+0130 repeated three times; TypeScript and C# keep both (probed in all three). This is the case-insensitive margin of ADR-001 and ADR-002. The generator's words put U+0130 only alone or before ASCII letters, where the verdict does not change, so the domain avoids it by construction.

## Review Focus

1. **.NET on Linux and macOS.** The zero-difference result for `CharUnicodeInfo` and `ToLowerInvariant` was measured on Windows only; .NET may take a different path (ICU) for the invariant culture elsewhere. Expected: identical. Pinned by: the eight shared `rescore/...` cases (Task 2) and the fuzz replay (Task 3), both run by the three-OS CI. If a runner differs, **stop and report**; record an ADR-002 margin and narrow the generator in the same change, never filter.
2. **A C# user's stored scores change.** Text with an astral letter, U+0130 or a final sigma scores differently from 0.1.17 (and now equals Python and TypeScript). Pinned by: the eight cases; documented as Behavior changes item 12 and in the upgrade notes (Task 5).
3. **`upped` and `upping` stop meeting `up`** (16 occurrences in the BEIR corpora, against 1,518 `added`/`adding` that now meet `add`). Pinned by the vector group `stem/undoubling_keeps_three_code_points` (`upped` and `upping` to `upp`, with `padded` and `stopped` unchanged) and listed under "Known limits" in `docs/stemmer-rules.md`.
4. **The corpus guard weakened again.** Pinned by: `the corpus guard fails closed in CI, skips locally and replays a configured corpus` (TypeScript) and `TheCorpusGuardFailsClosedInCi` (C#, ten rows), with the mutants of Task 4. Not covered: the three-line dispatch below the pure function (skipping on `fail` would still pass); recorded, not fixed.
5. **A future fuzz word that puts U+0130 between ASCII letters** surfaces the quarantine margin above. Pinned by: ADR-007 margin 3 (Task 3) names it and says to record, not filter; the replay itself is the test.

## Rulings made at plan time (open to the human's correction)

- **S8-1. The stemmer is edited, with an ADR-006 amendment, because it has never been released.** ADR-006 Decision (2) and `docs/stemmer-rules.md` say `stem` is never edited, only replaced under a new mode name; that rule starts at the first release (`match="stem"` is under `[Unreleased]`; 0.1.17 has no such mode). The human's release decision ("fix before release") is the authority. Cost if wrong: revert Task 1; the old outcome (`added` to `ad`) is documented in the Slice 5 records.
- **S8-2. The guard is "the base has at least four code points", on the undoubling step only.** Measured: 408 words change, all predicted; five would break `padded` and `stopped`. Cost if wrong: one condition.
- **S8-3. C# is made to equal Python, not documented as a margin.** The human chose the fix. The behavior change is entered as Behavior changes item 12 and in the upgrade notes. Cost if wrong: C# users see changed scores for three character classes (Review Focus 2).
- **S8-4. Word mode tokenizes the text and keeps the words that are terms**, instead of building a regular expression of the terms. Python's boundary-guarded alternation matches exactly the maximal word runs equal to a term (every term is itself a maximal run), so the two are equivalent; the new code removes a regex per query. Cost if wrong: none observed (0 differences on 5 seeds of 20,000 cases and 9 shared cases).
- **S8-5. Substring mode only gains the Python lower-casing.** It never splits words. Cost if wrong: U+0130 and sigma behave as in the other modes.
- **S8-6. The fuzz domain widens to astral letters in every field, U+0130 and both sigmas; the other case-special characters stay excluded** (U+0131, U+017F, U+00DF, U+212A, U+212B, U+1E9E, U+01C5). The astral letters in the generator are the caseless CJK Extension B ideographs, and the new vector uses U+1D49C (assigned since Unicode 3.1), so Python 3.9's older database cannot disagree. Cost if wrong: a re-pin.
- **S8-7. Two-letter roots (`ad`, `up`, `er`, `eg`, `in`, `of`, `eb`) join the generator's stem words** so the fuzz reaches the new branch (not in the prototype; added at plan time after measuring 0 hits). This re-pins `PINNED_FIRST_300` once more and adds a coverage assertion (at least 20 guard words in 2,000 cases; measured 91). Cost if wrong: a re-pin.
- **S8-8. The guard tests exercise a pure function**, not child processes or a re-run of the suite. Cost if wrong: see Review Focus 4.
- **S8-9. `-0.0` stays outside the parity envelope.** The envelope rejects every integer-valued float by design; TypeScript's JSON serialization loses the sign. No change (this closes QA N5 of Slice 7).
- **S8-10. Upgrade notes sit at the top of `[Unreleased]`**, as a checklist per language, each bullet pointing to its Behavior changes item. The release retitles the section to 0.2.0. Cost if wrong: move the text.
- **S8-11. The `a` + U+0130 + `b` quarantine margin is recorded, not fixed.** It is the existing case-insensitive margin; a fix would change quarantine in two ports. Cost if wrong: one ADR paragraph.
- **S8-12. Branch and baseline.** The branch is cut from `main`. The plan was verified on `1825844`; the branches `docs/benchmark-claims-phase1` and `fix/site-mobile-overflow` touch only `CHANGELOG.md` and `docs/plans/foundation-hardening.md` among this slice's files, and the five commits cherry-pick onto the claims branch with one conflict (the master plan's last hunk, two appended entries: keep both). If `main` has moved, the per-task tree id will differ: compare each block's effect by `git diff` instead, and say so in the ledger.

## Coverage of the release decision

| The human asked for | Where |
|---|---|
| the stemmer's `added` to `ad` outcome fixed before the release | Task 1 (three stemmers, 32-word vector group, rule table, ADR-006 amendment) |
| the C# U+0130 and astral-letter fix | Task 2 (code-point tokenizer, Python lower-casing, eight shared cases, ADR-002), Task 3 (the fuzz proves it) |
| tests for the fuzz gaps | Task 4 (the corpus guard), Task 3 (the generator reaches the stemmer branch; `-0.0` stays outside by ruling S8-9) |
| upgrade notes before the tag | Task 5 (top of `[Unreleased]`) |

## Execution notes

**Branch.** `git fetch origin` then `git switch -c feat/hardening-s8-pre-release-fixes origin/main` (after this plan is on `main`). Record `BASE=$(git rev-parse HEAD)`.

**Environment (every shell).**

```bash
export PYTHONPATH="$(pwd)"
unset CONTEXEL_FUZZ_CASES CI
```

**Extracting the blocks.** Write this script to a scratch directory (outside the repository) with the Write tool, then run it once; it writes each block byte-exact to `<scratch>/blocks/<name>.patch`:

```python
import pathlib
import sys

NL = chr(10)
CR = chr(13)
plan = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
lines = plan.read_text(encoding="utf-8").replace(CR + NL, NL).split(NL)
name = None
inside = False
buf = []
count = 0
for line in lines:
    if not inside and line.startswith("<!-- block: ") and line.endswith(" -->"):
        name = line[len("<!-- block: "):-len(" -->")]
    elif name and not inside and line == "```diff":
        inside = True
        buf = []
    elif inside and line == "```":
        (out / (name + ".patch")).write_bytes((NL.join(buf) + NL).encode("utf-8"))
        count += 1
        inside = False
        name = None
    elif inside:
        buf.append(line)
print("wrote", count, "blocks to", out)
```

```bash
python <scratch>/extract_blocks.py docs/superpowers/plans/2026-11-27-foundation-hardening-s8-pre-release-fixes.md <scratch>/blocks
```

Expected: `wrote 11 blocks to <scratch>/blocks`. Apply a block with `git apply --check <scratch>/blocks/NAME.patch` and then `git apply <scratch>/blocks/NAME.patch`; never edit one.

**Verifying a task.** After each commit, `git rev-parse HEAD^{tree}` must equal the tree id printed in the task. That proves every file (including the regenerated `parity/vectors.json`) is byte-identical to the verified tree. It holds when `BASE` is `1825844`; if `main` has moved, see ruling S8-12.

**Gates after the tasks (the controller dispatches them):** a whole-branch code review; QA with mutants across the three languages (the mutants named in each task, plus the stemmer guard at four and at five, `IsWordCodePoint` widened and narrowed, `IsCaseIgnorable` and `IsCased` each weakened, the astral surrogate handling in `Words`); a security review of the C# code (the new tokenizer and `PyLower` run on untrusted text: probe linear time with a text of 200,000 capital sigmas separated by runs of combining marks, a text of 1,000,000 lone surrogates, and a text of 1,000,000 astral letters); and one check that the published benchmark numbers are unchanged (`python tools/check_benchmark_numbers.py`, and `git diff` of `benchmarks/COMPARISON.json` and `benchmarks/RESULTS.json` is empty).

**Stop and ask** if: a replay of the default corpus diverges; a runner differs from Windows in Review Focus 1; any other library change seems needed; `ts/node_modules` is missing.

## Task 1: The stemmer's undoubling guard

**Files:**
- Modify: `contexel/stem.py`, `ts/src/stem.ts`, `csharp/Contexel/Stem.cs` (one condition each, with the comment)
- Modify: `parity/parity_cases.py` (the group `undoubling_each_listed_letter` swaps `adding`/`added` for `padding`/`padded`; the new group `undoubling_keeps_three_code_points`), regenerate `parity/vectors.json`
- Modify: `docs/stemmer-rules.md` (rule 2, the example table, the known limits, the "frozen from its first release" wording), `docs/adr/006-rescore-matching-modes.md` (an amendment), `CHANGELOG.md` (the stem bullet and the pair count)

**Interfaces:**
- Consumes: the three existing `stem` functions and the shared case kind `stem` (a list of words and the expected stems).
- Produces: `stem(word)` undoubles a doubled letter only when the base has at least four code points (`added` to `add`); vectors 178 cases, 255 word-to-stem pairs in 17 groups; the guard branch that Task 3's generator must reach.

- [ ] **Step 1: Baseline.** Run the three suites on the fresh branch and record the numbers (expected on `1825844`: Python 1087 passed and 1 skipped; TypeScript `tests 682, pass 681, skipped 1`; C# `Passed: 623`).

```bash
python -m pytest -q 2>&1 | tail -2
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
```

- [ ] **Step 2: Apply block `t1a`: the canon, the shared cases and the documents. Regenerate the vectors.**

<!-- block: t1a -->
**Block `t1a`: Python stemmer, shared cases, stemmer rules, ADR-006 amendment, CHANGELOG**

```diff
diff --git a/CHANGELOG.md b/CHANGELOG.md
index be0d248..1adbede 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -98,8 +98,9 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
   `parses`, `parsed` and `parsing` are one term and `values` matches `value`. The
   stemmer is a small English suffix stemmer (plurals `sses`, `ies`, `ied` and `s`;
   `ing` and `ed` with a vowel-bearing base of at least three code points and consonant
-  undoubling; a final `e`), identical in all three languages, **frozen** (an
-  improvement ships under a new `match` name) and documented rule by rule, with
+  undoubling only when the base keeps at least four, so `added` and `adding` become
+  `add`, not `ad`; a final `e`), identical in all three languages, **frozen from this
+  release** (an improvement ships under a new `match` name) and documented rule by rule, with
   worked examples that a test runs, in `docs/stemmer-rules.md`. Scoring, IDF, the
   proximity bonus and the rounding are those of `match="word"`. The default
   `match="word"` and every existing output are unchanged.
@@ -112,7 +113,7 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
   other value raises `config.invalid_value`. In C#, `string.Normalize` throws on a
   lone surrogate and on U+FFFE where Python and JavaScript pass them through;
   contexel normalizes the text around such a character, so no input raises.
-- The shared vectors gain a `stem` case kind (223 word-to-stem pairs in 16
+- The shared vectors gain a `stem` case kind (255 word-to-stem pairs in 17
   groups, one per rule and edge: code-point lengths, ignorable characters, case,
   every undoubling letter) and rescore and quarantine cases for `match="stem"` and
   `normalize` (174 cases in all), identical in all three languages. `stem` itself is not part of the
diff --git a/contexel/stem.py b/contexel/stem.py
index 6ab3378..96c91aa 100644
--- a/contexel/stem.py
+++ b/contexel/stem.py
@@ -36,7 +36,8 @@ def stem(word: str) -> str:
         w = w[:-1]
     # 2. "ing" or "ed", never both: the one the word ends with is the only
     #    one considered; it is stripped only if a vowel-bearing base of at
-    #    least three code points remains
+    #    least three code points remains, and a doubled letter is undoubled
+    #    only if the base has at least four (added -> add, padded -> pad)
     if w.endswith("ing"):
         suffix = "ing"
     elif w.endswith("ed"):
@@ -47,7 +48,7 @@ def stem(word: str) -> str:
         base = w[: -len(suffix)]
         if len(base) >= 3 and any(c in _VOWELS for c in base):
             w = base
-            if w[-1] == w[-2] and w[-1] in _UNDOUBLE:
+            if len(w) >= 4 and w[-1] == w[-2] and w[-1] in _UNDOUBLE:
                 w = w[:-1]
     # 3. a final "e"
     if len(w) > 3 and w.endswith("e"):
diff --git a/docs/adr/006-rescore-matching-modes.md b/docs/adr/006-rescore-matching-modes.md
index 090fe4c..7a68478 100644
--- a/docs/adr/006-rescore-matching-modes.md
+++ b/docs/adr/006-rescore-matching-modes.md
@@ -93,3 +93,22 @@ Decisions the design left open, each recorded in the Slice 5 plan: S5-1 to S5-8
   mark (the Unicode stream-safe limit) and normalize each piece, prototyped by the
   reviewer (512,000 marks in about 70 ms); it would be a later change, because it
   makes the result differ from exact NFC for runs longer than 30 marks.
+
+## Amendment before the first release (Slice 8, 2026-11-27)
+Decision (2) says improvements ship under a new mode name, never by editing `stem`. That
+rule starts at the first release: `match="stem"` has never been published (it is under
+`[Unreleased]`; the last release, 0.1.17, has no such mode), so no policy in use depends
+on its output. The project owner ruled at the 0.2.0 release decision (2026-11-27, "fix
+before release") that one defect is corrected before the name is frozen:
+- **Undoubling needs a base of at least four code points.** `added` and `adding` became
+  `ad`, so they did not meet `add` and `adds`, and `inning` met `in`, `offing` met `of`
+  and `erring` met `er`. A doubled letter is now dropped only when the base has four or
+  more code points: `added` and `adding` become `add`, `padded` still becomes `pad`,
+  `stopped` still `stop`. Exactly 408 words change (102 three-letter bases, each in four
+  forms), found by exhaustive enumeration and predicted analytically; no stem gets longer.
+  On the BEIR vocabulary 1,518 occurrences of `added` and `adding` now meet `add`; 16
+  occurrences of `upped` and `upping` no longer meet `up`. The published inflected-query
+  benchmark is unchanged (same episodes, identical rows).
+- **From the first release the rule set is frozen**, as Decision (2) says: any later
+  change is a new mode name. The text is `docs/stemmer-rules.md`, which carries the
+  corrected rule and its examples.
diff --git a/docs/stemmer-rules.md b/docs/stemmer-rules.md
index 9feb84c..5823fa8 100644
--- a/docs/stemmer-rules.md
+++ b/docs/stemmer-rules.md
@@ -10,9 +10,12 @@ that all three must reproduce.
 
 It is a **small English suffix stemmer**, not a lemmatizer and not Porter. It
 does not know irregular forms (`ran`, `mice`), other languages, or meaning
-(`configure` and `config` stay apart). It is frozen: a future improvement ships
-under a new `match` name, never by editing these rules, so a policy that says
-`match="stem"` means the same thing for as long as the name exists.
+(`configure` and `config` stay apart). It is frozen from its first release: a
+later improvement ships under a new `match` name, never by editing these rules,
+so a policy that says `match="stem"` means the same thing for as long as the name
+exists. (Before any release, one rule was corrected: the undoubling guard of rule
+2, in Slice 8; see the amendment in
+[ADR-006](adr/006-rescore-matching-modes.md).)
 
 ## Input
 
@@ -38,9 +41,10 @@ any string including the empty one, and never returns a longer word.
    otherwise, if it ends with `ed`, the suffix is `ed`; otherwise there is none.
    Only that one suffix is considered, and only once. Strip it **only if** the
    remaining base has at least 3 code points **and** contains at least one of
-   `a e i o u y`. If it was stripped and the base ends in a doubled letter from
-   `b c d f g h j k m n p q r t v w x`, drop one of the two (`running` to `run`;
-   `falling` stays `fall` because `l` is not on the list).
+   `a e i o u y`. If it was stripped, the base has at least 4 code points and it
+   ends in a doubled letter from `b c d f g h j k m n p q r t v w x`, drop one
+   of the two (`running` to `run`; `falling` stays `fall` because `l` is not on
+   the list; `added` becomes `add` because the base `add` has only 3).
 3. **Final `e`.** If the word now ends with `e` and has more than 3 code
    points, drop the `e` (`parse` to `pars`).
 
@@ -83,6 +87,10 @@ Every row of the tables below is run against the stemmer by
 | `tested` | `test` |
 | `running` | `run` |
 | `stopped` | `stop` |
+| `padded` | `pad` |
+| `added` | `add` |
+| `adding` | `add` |
+| `egged` | `egg` |
 | `falling` | `fall` |
 | `passed` | `pass` |
 | `loading` | `load` |
@@ -126,8 +134,8 @@ Every row of the tables below is run against the stemmer by
 ## Known limits
 
 These are the price of a rule set small enough to repeat exactly in three
-languages. They are documented, not bugs, and changing any of them is a new
-mode, not an edit.
+languages. They are documented, not bugs, and changing any of them once the mode
+is released is a new mode, not an edit.
 
 | word | stem |
 |---|---|
@@ -141,10 +149,7 @@ mode, not an edit.
 | `bias` | `bia` |
 | `ran` | `ran` |
 | `mice` | `mic` |
-| `adds` | `add` |
-| `added` | `ad` |
-| `adding` | `ad` |
-| `egged` | `eg` |
+| `upped` | `upp` |
 | `died` | `died` |
 | `dies` | `die` |
 
@@ -154,10 +159,10 @@ mode, not an edit.
 - A word that ends in `ed` or `ing` by accident is cut when the base is long
   enough and has a vowel (`speed` to `spe`); `using` is left alone only because
   its base, `us`, is shorter than three letters.
-- Undoubling runs after the three-code-point test on the base, so a stem can be
-  two letters (`added` to `ad`) and a word and its inflections can split
-  (`add`/`adds` stay, `added`/`adding` become `ad`; `die`/`dies` stay, `died` is
-  unchanged).
+- Undoubling keeps at least three code points, so a two-letter root with a
+  doubled ending keeps it (`upped` becomes `upp` and does not meet `up`), while
+  `add`, `adds`, `added` and `adding` all become `add`. `die` and `dies` stay
+  `die` and `died` is unchanged (the `ied` rule needs more than 4 code points).
 - English only. Other languages are matched with `match="word"`.
 
 ## Where it applies
diff --git a/parity/parity_cases.py b/parity/parity_cases.py
index 395f8e1..3ca40be 100644
--- a/parity/parity_cases.py
+++ b/parity/parity_cases.py
@@ -112,10 +112,18 @@ STEM_GROUPS = [
     # that letter's stems change. The synthetic words ("taccing", "tacced", ...)
     # stand in for the letters with no everyday example (c h j q w x).
     ("undoubling_each_listed_letter", [
-        "rubbing", "robbed", "adding", "added", "swimming", "slammed", "barred", "starring",
+        "rubbing", "robbed", "padding", "padded", "swimming", "slammed", "barred", "starring",
         "revving", "revved", "trekking", "trekked", "stuffing", "stuffed", "logging", "logged",
         "running", "planned", "stopping", "stopped", "hitting", "batted"]
         + ["ta" + letter + letter + suffix for letter in "chjqwx" for suffix in ("ing", "ed")]),
+    # undoubling needs a base of at least four code points, so a stem keeps three:
+    # "added" and "adding" meet "add" and "adds"; "padded" still becomes "pad" and
+    # "stopped" "stop" (a guard of five would keep "padd"); "upped" becomes "upp"
+    ("undoubling_keeps_three_code_points", [
+        "add", "adds", "added", "adding", "egg", "eggs", "egged", "egging", "err", "errs",
+        "erred", "erring", "inn", "inned", "inning", "innings", "ebb", "ebbed", "ebbing", "odd",
+        "upped", "upping", "offing", "padded", "padding", "stopped", "bobbed", "bobbing",
+        "nodded", "webbed", "dimmed", "fanned"]),
     # a word ending in "ing" is judged for "ing" only, one ending in "ed" for "ed" only:
     # a stemmer that stripped one and then the other would cut these to "proc", "spe", "emb"
     ("ing_and_ed_are_considered_once", [
```

```bash
git apply --check <scratch>/blocks/t1a.patch && git apply <scratch>/blocks/t1a.patch
python parity/generate_vectors.py > /dev/null
python -c "import json; print(len(json.load(open('parity/vectors.json', encoding='utf-8'))['cases']))"
```

Expected: `178`.

- [ ] **Step 3: Run the suites; the two ports must now fail.** The canon is changed and the vectors say so, but TypeScript and C# still use the old rule.

```bash
python -m pytest -q 2>&1 | tail -1
(cd ts && npm test 2>&1 | grep -E "^✖|^ℹ (tests|pass|fail)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "^\s+Failed |Passed!|Failed!"
```

Expected: Python `1088 passed, 1 skipped`. TypeScript: `✖ case stem/undoubling_keeps_three_code_points`, `✖ the rule table examples are what the stemmer returns`, `ℹ tests 683`, `ℹ pass 680`, `ℹ fail 2`. C#: `Failed CaseTests.CaseMatchesPython(id: "stem/undoubling_keeps_three_code_points")`, `Failed StemTests.TheRuleTableExamplesAreWhatTheStemmerReturns`, `Failed!  - Failed: 2, Passed: 622, ... Total: 624`.

- [ ] **Step 4: Apply block `t1b`: the two ports.**

<!-- block: t1b -->
**Block `t1b`: TypeScript and C# stemmers**

```diff
diff --git a/csharp/Contexel/Stem.cs b/csharp/Contexel/Stem.cs
index 1dc1727..16ae872 100644
--- a/csharp/Contexel/Stem.cs
+++ b/csharp/Contexel/Stem.cs
@@ -48,7 +48,8 @@ internal static class Stem
             w = w[..^1];
         // 2. "ing" or "ed", never both: the one the word ends with is the only
         //    one considered; it is stripped only if a vowel-bearing base of at
-        //    least three code points remains
+        //    least three code points remains, and a doubled letter is undoubled
+        //    only if the base has at least four (added -> add, padded -> pad)
         string suffix = Ends(w, "ing") ? "ing" : Ends(w, "ed") ? "ed" : "";
         if (suffix.Length > 0)
         {
@@ -57,7 +58,8 @@ internal static class Stem
             {
                 w = stripped;
                 char last = w[^1];
-                if (last == w[^2] && Undouble.Contains(last)) w = w[..^1];
+                if (PyCompat.CodePointLength(w) >= 4 && last == w[^2] && Undouble.Contains(last))
+                    w = w[..^1];
             }
         }
         // 3. a final "e"
diff --git a/ts/src/stem.ts b/ts/src/stem.ts
index 393aa54..5e27f23 100644
--- a/ts/src/stem.ts
+++ b/ts/src/stem.ts
@@ -48,14 +48,17 @@ export function stem(word: string): string {
   }
   // 2. "ing" or "ed", never both: the one the word ends with is the only one
   //    considered; it is stripped only if a vowel-bearing base of at least
-  //    three code points remains
+  //    three code points remains, and a doubled letter is undoubled only if
+  //    the base has at least four (added -> add, padded -> pad)
   const suffix = w.endsWith("ing") ? "ing" : w.endsWith("ed") ? "ed" : "";
   if (suffix) {
     const base = w.slice(0, -suffix.length);
     if (cpLength(base) >= 3 && VOWEL.test(base)) {
       w = base;
       const last = w.charAt(w.length - 1);
-      if (last === w.charAt(w.length - 2) && UNDOUBLE.includes(last)) w = w.slice(0, -1);
+      if (cpLength(w) >= 4 && last === w.charAt(w.length - 2) && UNDOUBLE.includes(last)) {
+        w = w.slice(0, -1);
+      }
     }
   }
   // 3. a final "e"
```

```bash
git apply --check <scratch>/blocks/t1b.patch && git apply <scratch>/blocks/t1b.patch
```

- [ ] **Step 5: Run the suites; all green.**

```bash
python -m pytest -q 2>&1 | tail -1
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
python tools/check_benchmark_numbers.py | tail -1
```

Expected: Python `1088 passed, 1 skipped`; TypeScript `tests 683, pass 682, fail 0, skipped 1`; C# `Passed: 624`; `benchmark numbers: README, PyPI README and site agree with the generated results`.

- [ ] **Step 6: Commit and verify the tree.**

```bash
git add -A
git commit -m "fix(stem): keep three code points when undoubling"
git rev-parse HEAD^{tree}
```

Expected tree id: `4960a6878e6e7fa202a7c44fd1adcc5aa817ccc2`.

## Task 2: C# `rescore` reads words and lower-cases as Python does

**Files:**
- Modify: `csharp/Contexel/PyCompat.cs` (new `IsWordCodePoint`, `Words`, `PyLower` and the final-sigma helpers), `csharp/Contexel/Stages.cs` (`Rescore` uses them; the word regular expression and the word-mode alternation are removed)
- Modify: `parity/parity_cases.py` (eight shared `rescore` cases), regenerate `parity/vectors.json`
- Modify: `docs/adr/002-csharp-parity.md` (the two margins become "fixed in Slice 8"), `csharp/Contexel/README.md`, `ts/src/stages.ts` (one comment), `CHANGELOG.md` (Behavior changes item 12; the C# astral known limitation is removed)

**Interfaces:**
- Consumes: Task 1's tree (the vectors file already holds 178 cases).
- Produces: C# `Rescore` equals Python's for every code point of Unicode 15.0 in `match="word"`, `"stem"` and `"substring"`; 186 shared vector cases; the fuzz of Task 3 relies on it.

- [ ] **Step 1: Apply block `t2a`: the eight shared cases. Regenerate the vectors.**

<!-- block: t2a -->
**Block `t2a`: eight shared rescore cases**

```diff
diff --git a/parity/parity_cases.py b/parity/parity_cases.py
index 3ca40be..19219fa 100644
--- a/parity/parity_cases.py
+++ b/parity/parity_cases.py
@@ -695,6 +695,45 @@ def _raw_cases() -> List[dict]:
         {"field": "s", "max_tokens": 4, "suffix": ""}, [{"s": long_text}, {"s": "short"}])
     add("truncate_field/astral_suffix_is_one_code_point", "truncate_field",
         {"field": "s", "max_tokens": 4, "suffix": ASTRAL}, [{"s": long_text}])
+
+    # ---- Slice 8: rescore reads words code point by code point and lower-cases as str.lower() ----
+    # A letter outside the BMP is a word character: "a" + U+1D49C + "b" is ONE word (a port that
+    # splits it at the surrogate pair finds "a" and "b": 0.901091 in stem mode instead of 0.277259)
+    astral_word = "a" + ASTRAL_LETTER + "b"
+    add("rescore/stem_keeps_an_astral_letter_inside_its_word", "rescore",
+        {"query": astral_word, "match": "stem"}, [{"snippet": astral_word}, {"snippet": "other"}])
+    add("rescore/word_keeps_an_astral_letter_inside_its_word", "rescore",
+        {"query": astral_word},
+        [{"snippet": "x " + astral_word + " y"}, {"snippet": "a b"}, {"snippet": "other"}])
+    # ... and it is a word character on either side of a term: "a" after it is not the word "a"
+    add("rescore/word_boundary_sees_an_astral_letter", "rescore",
+        {"query": "a b"},
+        [{"snippet": ASTRAL_LETTER + "a b"}, {"snippet": "b" + ASTRAL_LETTER + " a"}, {"snippet": "a b"}])
+    # U+0130 lower-cases to "i" + U+0307 (a combining mark, not a word character), so the text
+    # U+0130 + "stanbul" holds the words "i" and "stanbul", as the query "i" + U+0307 + "stanbul" does
+    dotted_i = chr(0x130)
+    add("rescore/capital_i_with_dot_above_lower_cases_to_i_and_a_dot", "rescore",
+        {"query": "i" + chr(0x307) + "stanbul"},
+        [{"snippet": dotted_i + "stanbul"}, {"snippet": "istanbul"}, {"snippet": "other"}])
+    add("rescore/capital_i_with_dot_above_in_stem_mode", "rescore",
+        {"query": "stanbuls", "match": "stem"}, [{"snippet": dotted_i + "STANBUL"}, {"snippet": "other"}])
+    # A capital sigma at the end of a word lower-cases to the final sigma U+03C2, elsewhere to U+03C3;
+    # case-ignorable characters (here an apostrophe) are skipped when looking for a cased letter
+    sigma, small_sigma, final_sigma = chr(0x3A3), chr(0x3C3), chr(0x3C2)
+    omicron, delta, alpha = chr(0x39F), chr(0x394), chr(0x391)
+    odos_upper = omicron + delta + omicron + sigma
+    odos_lower = chr(0x3BF) + chr(0x3B4) + chr(0x3BF) + final_sigma
+    add("rescore/capital_sigma_at_the_end_of_a_word_is_final", "rescore",
+        {"query": odos_lower},
+        [{"snippet": odos_upper}, {"snippet": odos_lower[:-1] + small_sigma}, {"snippet": "other"}])
+    add("rescore/capital_sigma_before_an_apostrophe_and_a_letter_is_not_final", "rescore",
+        {"query": [chr(0x3B1) + small_sigma, final_sigma]},
+        [{"snippet": alpha + sigma + "'" + alpha}, {"snippet": alpha + "'" + sigma}, {"snippet": sigma + alpha},
+         {"snippet": "other"}])
+    # a digit is not a cased letter: a capital sigma after one is not final
+    add("rescore/capital_sigma_after_a_digit_is_not_final", "rescore",
+        {"query": "1" + small_sigma},
+        [{"snippet": "1" + sigma}, {"snippet": "1" + final_sigma}, {"snippet": "other"}])
     return cases
 
 
```

```bash
git apply --check <scratch>/blocks/t2a.patch && git apply <scratch>/blocks/t2a.patch
python parity/generate_vectors.py > /dev/null
python -m pytest -q tests/test_parity_cases.py 2>&1 | tail -1
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "^\s+Failed |Passed!|Failed!"
```

Expected: Python `216 passed`; TypeScript `tests 691, pass 690, fail 0, skipped 1` (TypeScript already agrees with Python); C# seven failures, `Failed!  - Failed: 7, Passed: 625, ... Total: 632`: the cases `rescore/stem_keeps_an_astral_letter_inside_its_word`, `rescore/word_keeps_an_astral_letter_inside_its_word`, `rescore/word_boundary_sees_an_astral_letter`, `rescore/capital_sigma_at_the_end_of_a_word_is_final`, `rescore/capital_sigma_before_an_apostrophe_and_a_letter_is_not_final`, `rescore/capital_i_with_dot_above_in_stem_mode`, `rescore/capital_i_with_dot_above_lower_cases_to_i_and_a_dot`. (The eighth, `capital_sigma_after_a_digit_is_not_final`, passes on the old code; it exists to kill a mutant that skips the "a cased letter must come before" check.)

- [ ] **Step 2: Apply block `t2b`: the C# tokenizer and lower-casing.**

<!-- block: t2b -->
**Block `t2b`: PyCompat.cs and Stages.cs**

```diff
diff --git a/csharp/Contexel/PyCompat.cs b/csharp/Contexel/PyCompat.cs
index cd69964..9322c19 100644
--- a/csharp/Contexel/PyCompat.cs
+++ b/csharp/Contexel/PyCompat.cs
@@ -408,4 +408,124 @@ internal static class PyCompat
     ];
 
     public static string PyRstrip(string text) => text.TrimEnd(PyWhitespace);
+
+    /* ------------------ rescore: words and lower-casing ------------------ */
+
+    /// <summary>Python's <c>[^\W_]</c> for one code point: a letter or a number
+    /// (general category L or N, exactly what Python's <c>str.isalnum()</c>
+    /// accepts), never the underscore. A .NET regular expression cannot say this
+    /// for a code point outside the BMP: it sees two surrogates, neither a word
+    /// character. A lone surrogate is not a word character, as in Python.</summary>
+    internal static bool IsWordCodePoint(int cp) =>
+        CharUnicodeInfo.GetUnicodeCategory(cp) is UnicodeCategory.UppercaseLetter
+            or UnicodeCategory.LowercaseLetter or UnicodeCategory.TitlecaseLetter
+            or UnicodeCategory.ModifierLetter or UnicodeCategory.OtherLetter
+            or UnicodeCategory.DecimalDigitNumber or UnicodeCategory.LetterNumber
+            or UnicodeCategory.OtherNumber;
+
+    /// <summary>The words of <paramref name="text"/> as Python's
+    /// <c>re.finditer(r"[^\W_]+", text)</c> finds them, read code point by code
+    /// point (a letter outside the BMP stays inside its word), each with the
+    /// code-point index where it starts.</summary>
+    internal static List<(string Word, int Start)> Words(string text)
+    {
+        var words = new List<(string, int)>();
+        int start = -1, startCp = 0, cp = 0;
+        for (int i = 0; i < text.Length; cp++)
+        {
+            bool pair = IsPairAt(text, i);
+            if (IsWordCodePoint(pair ? char.ConvertToUtf32(text[i], text[i + 1]) : text[i]))
+            {
+                if (start < 0) (start, startCp) = (i, cp);
+            }
+            else if (start >= 0)
+            {
+                words.Add((text[start..i], startCp));
+                start = -1;
+            }
+            i += pair ? 2 : 1;
+        }
+        if (start >= 0) words.Add((text[start..], startCp));
+        return words;
+    }
+
+    private const char CapitalIWithDotAbove = (char)0x130;
+    private const char CapitalSigma = (char)0x3A3;
+    private const char SmallSigma = (char)0x3C3;
+    private const char FinalSigma = (char)0x3C2;
+    private const char CombiningDotAbove = (char)0x307;
+
+    /// <summary>Python's <c>str.lower()</c> (and JavaScript's
+    /// <c>toLowerCase()</c>). .NET's <c>ToLowerInvariant</c> is a simple,
+    /// one-unit-for-one-unit mapping, which differs in two places: U+0130 lower-cases
+    /// to "i" followed by U+0307 (its full case mapping), and a capital sigma that
+    /// ends a word (Unicode's Final_Sigma context) lower-cases to the final sigma
+    /// U+03C2. Everything else is <c>ToLowerInvariant</c>.</summary>
+    internal static string PyLower(string text)
+    {
+        string lower = text.ToLowerInvariant();
+        if (text.IndexOf(CapitalIWithDotAbove) < 0 && text.IndexOf(CapitalSigma) < 0) return lower;
+        var sb = new StringBuilder(text.Length + 8);
+        for (int i = 0; i < text.Length; i++)
+        {
+            if (text[i] == CapitalIWithDotAbove) sb.Append('i').Append(CombiningDotAbove);
+            else if (text[i] == CapitalSigma) sb.Append(IsFinalSigmaAt(text, i) ? FinalSigma : SmallSigma);
+            else sb.Append(lower[i]); // ToLowerInvariant keeps every UTF-16 index in place
+        }
+        return sb.ToString();
+    }
+
+    /// <summary>Final_Sigma: a cased letter before the sigma and none after it,
+    /// skipping case-ignorable characters on both sides (CPython's
+    /// <c>handle_capital_sigma</c>).</summary>
+    private static bool IsFinalSigmaAt(string text, int at)
+    {
+        int j = at;
+        int before = -1;
+        while (j > 0)
+        {
+            j -= j >= 2 && char.IsLowSurrogate(text[j - 1]) && char.IsHighSurrogate(text[j - 2]) ? 2 : 1;
+            int c = CodePointAt(text, j);
+            if (!IsCaseIgnorable(c)) { before = c; break; }
+        }
+        if (before < 0 || !IsCased(before)) return false;
+        for (int k = at + 1; k < text.Length; k += IsPairAt(text, k) ? 2 : 1)
+        {
+            int c = CodePointAt(text, k);
+            if (!IsCaseIgnorable(c)) return !IsCased(c);
+        }
+        return true;
+    }
+
+    // Word_Break MidLetter, MidNumLet and Single_Quote: the case-ignorable
+    // characters that general categories do not name
+    private static readonly int[] MidWordPunctuation =
+        [0x27, 0x2E, 0x3A, 0xB7, 0x387, 0x55F, 0x5F4, 0x2018, 0x2019, 0x2024, 0x2027,
+         0xFE13, 0xFE52, 0xFE55, 0xFF07, 0xFF0E, 0xFF1A];
+
+    /// <summary>Unicode's Case_Ignorable: categories Mn, Me, Cf, Lm and Sk, and the
+    /// mid-word punctuation of the word-break rules.</summary>
+    private static bool IsCaseIgnorable(int cp) =>
+        CharUnicodeInfo.GetUnicodeCategory(cp) is UnicodeCategory.NonSpacingMark
+            or UnicodeCategory.EnclosingMark or UnicodeCategory.Format
+            or UnicodeCategory.ModifierLetter or UnicodeCategory.ModifierSymbol
+        || Array.IndexOf(MidWordPunctuation, cp) >= 0;
+
+    /// <summary>Unicode's Cased (Lowercase, Uppercase or Lt), for the characters
+    /// the Final_Sigma test can reach (case-ignorable ones are skipped before it
+    /// asks): categories Lu, Ll and Lt, a character with a case mapping (the Roman
+    /// numerals, the circled letters), U+00AA and U+00BA, and the squared,
+    /// circled and negative capital letters U+1F130 to U+1F189.</summary>
+    private static bool IsCased(int cp)
+    {
+        if (CharUnicodeInfo.GetUnicodeCategory(cp) is UnicodeCategory.UppercaseLetter
+            or UnicodeCategory.LowercaseLetter or UnicodeCategory.TitlecaseLetter)
+            return true;
+        if (cp is 0xAA or 0xBA || cp is >= 0x1F130 and <= 0x1F149 || cp is >= 0x1F150 and <= 0x1F169
+            || cp is >= 0x1F170 and <= 0x1F189)
+            return true;
+        if (cp > 0xFFFF || char.IsSurrogate((char)cp)) return false;
+        char ch = (char)cp;
+        return char.ToLowerInvariant(ch) != ch || char.ToUpperInvariant(ch) != ch;
+    }
 }
diff --git a/csharp/Contexel/Stages.cs b/csharp/Contexel/Stages.cs
index bde12ce..46a9214 100644
--- a/csharp/Contexel/Stages.cs
+++ b/csharp/Contexel/Stages.cs
@@ -305,10 +305,6 @@ public static class Stages
         });
     }
 
-    // Python's [^\W_] on ASCII; exotic Unicode word classes are a margin
-    private static readonly Regex Word =
-        new(@"[\p{L}\p{N}]+", RegexOptions.CultureInvariant);
-
     /// <summary>Replaces the tool's relevance score with a deterministic lexical
     /// one (BM25 style, computed inside the batch) and writes it to
     /// <paramref name="into"/> on a copy of each record; use before
@@ -348,15 +344,15 @@ public static class Stages
             Check.Str(into, "rescore", "into");
             Check.Choice(match, "rescore", "match", "word", "substring", "stem");
             bool nfc = Check.Normalize(normalize, "rescore") is not null;
-            // NFC first, then lower-case (ADR-006)
-            string Prepare(string text) =>
-                (nfc ? PyCompat.NormalizeNfc(text) : text).ToLowerInvariant();
+            // NFC first, then lower-case as Python's str.lower() does (ADR-006)
+            string Prepare(string text) => PyCompat.PyLower(nfc ? PyCompat.NormalizeNfc(text) : text);
+            // words as Python's [^\W_]+ finds them, code point by code point
             var rawTerms = (validQuery switch
             {
-                string q => Word.Matches(Prepare(q)).Select(m => m.Value),
+                string q => PyCompat.Words(Prepare(q)).Select(w => w.Word),
                 // Python: str(part) for each element of the list
                 System.Collections.IEnumerable qs => qs.Cast<object?>().SelectMany(p =>
-                    Word.Matches(Prepare(PyCompat.PyStr(p))).Select(m => m.Value)),
+                    PyCompat.Words(Prepare(PyCompat.PyStr(p))).Select(w => w.Word)),
                 _ => throw Check.InvalidValue("rescore", "query",
                     "query must be a string or a list of strings"),
             }).ToList();
@@ -367,48 +363,32 @@ public static class Stages
             var texts = records.Select(r => Prepare(string.Join(" ", fieldNames.Select(f =>
                 r.TryGetValue(f, out var v) ? PyCompat.PyStr(v) : "")))).ToList();
 
-            Regex? finder = null;
-            if (match == "word")
-            {
-                string alt = string.Join("|", terms
-                    .OrderByDescending(t => t.Length)
-                    .Select(Regex.Escape));
-                // boundary guards: underscore counts as a boundary
-                finder = new Regex($@"(?<![\p{{L}}\p{{N}}])(?:{alt})(?![\p{{L}}\p{{N}}])",
-                                   RegexOptions.CultureInvariant);
-            }
-
             int n = records.Count;
             var tfs = new List<Dictionary<string, int>>();
             var firsts = new List<Dictionary<string, int>>();
             var df = terms.ToDictionary(t => t, _ => 0);
             foreach (var text in texts)
             {
-                // Python positions are code points; .NET Match.Index is UTF-16
-                var toCp = PyCompat.CodePointIndexer(text);
                 var row = new Dictionary<string, int>();
                 var first = new Dictionary<string, int>();
-                if (finder is not null)
-                {
-                    foreach (Match m in finder.Matches(text))
-                    {
-                        string t = m.Value;
-                        row[t] = row.GetValueOrDefault(t) + 1;
-                        if (!first.ContainsKey(t)) first[t] = toCp(m.Index);
-                    }
-                }
-                else if (match == "stem")
+                if (match != "substring")
                 {
-                    foreach (Match m in Word.Matches(text))
+                    // Python's word mode finds each whole word that equals a term (its
+                    // pattern is the term between two non-word characters): the same
+                    // thing as tokenizing the text and keeping the words that are terms.
+                    // Positions are code points, as Python counts them.
+                    foreach (var (word, start) in PyCompat.Words(text))
                     {
-                        string t = Stem.Of(m.Value);
+                        string t = match == "stem" ? Stem.Of(word) : word;
                         if (!df.ContainsKey(t)) continue;
                         row[t] = row.GetValueOrDefault(t) + 1;
-                        if (!first.ContainsKey(t)) first[t] = toCp(m.Index);
+                        if (!first.ContainsKey(t)) first[t] = start;
                     }
                 }
                 else
                 {
+                    // Python positions are code points; .NET string indexes are UTF-16
+                    var toCp = PyCompat.CodePointIndexer(text);
                     foreach (var t in terms)
                     {
                         int idx = text.IndexOf(t, StringComparison.Ordinal);
```

```bash
git apply --check <scratch>/blocks/t2b.patch && git apply <scratch>/blocks/t2b.patch
```

- [ ] **Step 3: Apply block `t2c`: the documents and the TypeScript comment.**

<!-- block: t2c -->
**Block `t2c`: ADR-002, C# README, TypeScript comment, CHANGELOG**

```diff
diff --git a/CHANGELOG.md b/CHANGELOG.md
index 1adbede..61c8c8c 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -433,6 +433,22 @@ exceptions, all intentional:
 11. Python `tokens.tiktoken_tokenizer()` counts text such as `"<|endoftext|>"`
     as ordinary text (`disallowed_special=()`) instead of raising `ValueError`;
     counts for text without such literals are unchanged.
+12. C# `Rescore` now finds words and lower-cases exactly as Python does (ADR-002,
+    Slice 8), so its scores change for text that holds one of three things, in
+    all three `match` modes, and now equal Python's and TypeScript's. (a) A letter
+    outside the Basic Multilingual Plane (a mathematical script letter, a
+    historic script) used to split its word, because .NET's regular expressions
+    do not count a surrogate pair as a letter; it now stays inside the word, so
+    `a` + U+1D49C + `b` is one word and scores 0.277259 for `match="stem"` where
+    C# gave 0.901091, and a term next to such a letter no longer counts as a
+    whole word. (b) U+0130 (capital I with a dot above) used to stay one
+    character; it now lower-cases to `i` + U+0307, as Python and JavaScript do,
+    so the dot is a boundary and `İstanbul` holds the words `i` and `stanbul`.
+    (c) A capital sigma at the end of a word used to lower-case to the ordinary
+    sigma; it now becomes the final sigma, so the Greek upper-case text `ΟΔΟΣ`
+    matches the query `οδος`, as in Python and TypeScript. Text without those
+    characters scores exactly as before. Substring mode changes only through (b)
+    and (c) (it never splits words). Python and TypeScript are unchanged.
 
 ### Compatibility
 C#: the `Shaped.Wrap` overloads gained an optional `strict` parameter. That is
@@ -468,13 +484,6 @@ same obfuscations.
   the default takes milliseconds. Real text does not contain such runs.
   `normalize="nfc"` is opt-in; if you pass text you do not control, cap its size
   first.
-- In C#, a letter outside the Basic Multilingual Plane (a surrogate pair, such as
-  a mathematical script letter) is not a word character for .NET's regular
-  expressions, so a word is split at it wherever `rescore` tokenizes (the query in
-  every `match` mode, the text in `"word"` and `"stem"`), where Python and
-  TypeScript keep it in the word. This is the word pattern's existing margin,
-  found again by a randomized comparison of the ports; the stemmer itself counts
-  code points identically in all three languages.
 - C# `JsonElement` and `JsonNode`: `quarantine` and `allowlist` do not read
   `System.Text.Json` values (what `JsonSerializer.Deserialize<Dictionary<string,
   object?>>` produces by default). A marker split by a newline inside a nested
diff --git a/csharp/Contexel/README.md b/csharp/Contexel/README.md
index 4d4a224..27b0596 100644
--- a/csharp/Contexel/README.md
+++ b/csharp/Contexel/README.md
@@ -264,12 +264,12 @@ foreach (var normalize in new string?[] { null, "nfc" })
   the default takes milliseconds. Real text does not contain such runs.
   `normalize: "nfc"` is opt-in; if you pass text you do not control, cap its size
   first.
-- A letter outside the Basic Multilingual Plane (a surrogate pair, such as a
-  mathematical script letter) is not a word character for .NET's regular
-  expressions, so a word is split at it wherever `Rescore` tokenizes (the query in
-  every `match` mode, the text in `"word"` and `"stem"`), where Python and
-  TypeScript keep it in the word. Ordinary text, accented Latin, Hangul and CJK in
-  the BMP, and emoji are unaffected.
+- `Rescore` finds words and lower-cases as Python does, code point by code point:
+  a letter outside the Basic Multilingual Plane (such as a mathematical script
+  letter) stays inside its word, U+0130 becomes `i` plus U+0307, and a capital
+  sigma at the end of a word becomes the final sigma. It reads .NET's own Unicode
+  tables, so a character added to Unicode after the version of the Python you
+  compare with (15.0 in Python 3.12) can still differ.
 
 ## Errors and strict mode
 
diff --git a/docs/adr/002-csharp-parity.md b/docs/adr/002-csharp-parity.md
index d5265d0..21798a8 100644
--- a/docs/adr/002-csharp-parity.md
+++ b/docs/adr/002-csharp-parity.md
@@ -6,7 +6,8 @@
 `PyEqKey` (`True == 1 == 1.0`) is no longer how `Allowlist` matches (a bool
 never equals a number); in §7, `Quarantine` no longer scans the `repr` of a
 nested value, so the nested-container repr margin no longer applies to it
-(`Rescore` still does).
+(`Rescore` still does). Amended again in Slice 8 (2026-11-27): the two margins
+about letters outside the BMP and U+0130 in §7 are fixed, not recorded.
 
 ## Decision
 
@@ -71,21 +72,22 @@ nested value, so the nested-container repr margin no longer applies to it
      differently; vectors use text that is stable across versions. .NET's
      `Normalize` throws on a lone surrogate and U+FFFE, which contexel normalizes
      around (ADR-006 amendment).
-   - In C#, a letter outside the Basic Multilingual Plane (a surrogate pair)
-     is not a word character for .NET regular expressions, so a word is split
-     at it wherever `Rescore` tokenizes, in `word` and `stem` mode (Python and
-     TypeScript keep it in the word). Example: `a` + U+1D49C + `b` scores
-     0.277259 in Python and TypeScript and 0.901091 in C# for
-     `rescore(..., match="stem")`. Documented, not fixed in Slice 5; a later
-     slice can add an explicit code-point tokenizer, with a behavior-change
-     entry.
-   - C# `ToLowerInvariant` leaves U+0130 (capital I with a dot above) unchanged
-     where Python and JavaScript lower-case it to `i` plus U+0307 (the
-     combining dot above), so `rescore` of a text made of U+0130 followed by
-     "stanbul" against the query "i" + U+0307 + "stanbul" differs between
-     Python (a match) and C# (no match). This is older than Slice 5 and is now
-     recorded; no behavior change. The differential fuzz (ADR-007) leaves it out
-     of its domain.
+   - **Fixed in Slice 8 (2026-11-27), no longer a margin:** C# `Rescore` used
+     .NET regular expressions for words, so a letter outside the Basic
+     Multilingual Plane (a surrogate pair) split a word (`a` + U+1D49C + `b`
+     scored 0.901091 for `match="stem"`, 0.277259 in Python and TypeScript), and
+     `ToLowerInvariant` left U+0130 and gave a capital sigma at the end of a
+     word the wrong form. It now reads words code point by code point (a
+     character is a word character when its Unicode category is a letter or a
+     number, as Python's `[^\W_]` and `str.isalnum` define it) and lower-cases
+     as `str.lower()` does (U+0130 to `i` + U+0307; the final-sigma rule). Over
+     every code point from U+0000 to U+10FFFF (surrogates excluded) the word
+     predicate and the lower-casing equal Python 3.12's (Unicode 15.0), checked
+     on a Windows machine with .NET 8. The remaining margin is the one the
+     normalization bullet names: a character added to Unicode after the other
+     runtime's database. Pinned by eight shared cases (`rescore/..._astral_...`,
+     `..._capital_i_with_dot_above_...`, `..._capital_sigma_...`) and by the
+     differential fuzz, whose domain now includes all three.
 8. **Release**: NuGet publish rides the existing tag-gated pipeline as a
    `nuget-publish` job (needs `NUGET_API_KEY` repo secret — §5 human
    setup), gated on the 3-OS suites like npm, dry-run on dispatch,
diff --git a/ts/src/stages.ts b/ts/src/stages.ts
index 8c1ab91..7ea0d25 100644
--- a/ts/src/stages.ts
+++ b/ts/src/stages.ts
@@ -349,8 +349,9 @@ export const quarantine = checked(
   )
 );
 
-/* Word matching: identical to Python's [^\W_] on ASCII (all parity
-   vectors); exotic Unicode word classes may differ at the margin. */
+/* Word matching: Python's [^\W_]+ (letters and digits of any plane; an
+   underscore ends a word). Equal to Python 3.12's on every code point of Unicode
+   15.0; Node's newer database can differ on characters added after that. */
 const WORD = /[\p{L}\p{N}]+/gu;
 
 const rescoreStage = traced(
```

```bash
git apply --check <scratch>/blocks/t2c.patch && git apply <scratch>/blocks/t2c.patch
```

- [ ] **Step 4: Run the suites; all green.**

```bash
python -m pytest -q 2>&1 | tail -1
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
```

Expected: Python `1096 passed, 1 skipped`; TypeScript `tests 691, pass 690, skipped 1`; C# `Passed: 632`.

- [ ] **Step 5: Commit and verify the tree.**

```bash
git add -A
git commit -m "fix(csharp): tokenize and lower-case rescore as Python does"
git rev-parse HEAD^{tree}
```

Expected tree id: `c2e98015f2bc9ab3f68db6dde1d430f3d3a54205`.

## Task 3: The fuzz domain widens and reaches the stemmer

**Files:**
- Modify: `tests/test_fuzz_generator.py` (the re-pinned digest, the note-only rules removed, two coverage assertions), `parity/generate_fuzz.py` (the domain, the case-special words, the two-letter roots)
- Modify: `docs/adr/007-vector-format-v2-and-differential-fuzz.md` (margins 1 and 2 are fixed, margin 3 is new), `CHANGELOG.md` (the fuzz bullet)

**Interfaces:**
- Consumes: Task 2's tree (C# repeats Python on the widened classes) and Task 1's guard.
- Produces: a default corpus (seed 20261126, 20,000 cases, 15 redrawn) that TypeScript and C# replay with 0 divergences; `PINNED_FIRST_300` is `455267698d269961e84782c4ab2c315c61518986dab99b86ee3c864555d87fd6`.

- [ ] **Step 1: Apply block `t3a`: the tests first.**

<!-- block: t3a -->
**Block `t3a`: generator tests: re-pinned digest and two coverage assertions**

```diff
diff --git a/tests/test_fuzz_generator.py b/tests/test_fuzz_generator.py
index 0097e69..6dc127a 100644
--- a/tests/test_fuzz_generator.py
+++ b/tests/test_fuzz_generator.py
@@ -18,6 +18,7 @@ sys.path.insert(0, str(ROOT / "parity"))
 
 import generate_fuzz as gf  # noqa: E402
 from parity_cases import ALLOWED_KEYS, assert_in_envelope, outcome  # noqa: E402
+from contexel.stem import stem  # noqa: E402
 
 SMALL = 400
 LARGE = 2000
@@ -25,9 +26,12 @@ LARGE = 2000
 # draws and this digest of the first 300 cases (their inputs and arguments, not the canon's answers)
 # are the same on every Python and operating system. Change them only with the generator. The digest
 # still depends on the canon in two places: the redraw rule, and whether a scalar item in a list of
-# records is kept (a case's outcome decides it, ruling S7-6).
+# records is kept (a case's outcome decides it, ruling S7-6). Slice 8 widened the domain (astral
+# letters in every field, U+0130 and the sigmas allowed), which changed every draw from the word
+# list: the digest of Slice 7 was b0094c7ee3bd7ec0b69c1693a7b4e44290cc4440b22b4dd6372966c363c63635.
+# Adding the two-letter roots of the stemmer's undoubling guard moved the stem-word draws again.
 PINNED_DRAWS = [323, 150, 650, 72, 535, 365]
-PINNED_FIRST_300 = "b0094c7ee3bd7ec0b69c1693a7b4e44290cc4440b22b4dd6372966c363c63635"
+PINNED_FIRST_300 = "455267698d269961e84782c4ab2c315c61518986dab99b86ee3c864555d87fd6"
 ERROR_CODES = {"config.contradictory", "config.empty", "config.invalid_pattern",
                "config.invalid_value", "input.field_conflict", "input.not_mapping"}
 
@@ -91,7 +95,25 @@ def test_every_kind_error_code_and_strict_mode_is_covered(large):
     assert min(meta["error_codes"].values()) >= 1, meta["error_codes"]
     assert meta["strict_cases"] >= 100
     wide = [c for c in large["cases"] if any(ord(ch) > 0xFFFF for ch in json.dumps(c["input"], ensure_ascii=False))]
-    assert len(wide) >= 100                               # astral text really is generated (in `note`)
+    assert len(wide) >= 100                               # astral text really is generated
+    # the classes Slice 8 let in really reach rescore: an astral letter, U+0130 and a capital sigma
+    # in a field it reads (standalone rescore cases only; pipelines add more)
+    reads = {"astral": 0, "dotted": 0, "sigma": 0}
+    for c in large["cases"]:
+        if c["stage"] != "rescore" or "expect" not in c:
+            continue
+        fields = c["args"]["fields"]
+        read = "".join(str(r.get(f, "")) for r in c["input"] for f in fields)
+        reads["astral"] += any(ord(ch) > 0xFFFF and unicodedata.category(ch).startswith("L") for ch in read)
+        reads["dotted"] += chr(0x130) in read
+        reads["sigma"] += chr(0x3A3) in read
+    assert min(reads.values()) >= 5, reads               # 19, 11 and 22 of the 2,000 at Slice 8
+    # ... and the stemmer's undoubling guard is reached: a word whose stem keeps a doubled letter at
+    # three code points ("added" to "add"), which no word drawn before Slice 8 produced
+    guard = sum(1 for c in large["cases"] if c["stage"] == "stem" for w in c["input"]
+                if len(stem(w)) == 3 and stem(w)[1] == stem(w)[2] and w != stem(w)
+                and w.rstrip("s").endswith(("ing", "ed")))
+    assert guard >= 20, guard                            # 91 of the 2,000 at Slice 8
     assert sum(1 for c in large["cases"] if c["stage"] == "rescore" and c["args"].get("match") == "stem") >= 10
 
 
@@ -119,13 +141,7 @@ def test_the_domain_rules_hold_in_every_case(large):
     for case in large["cases"]:
         for key, text in list(_walk(case["input"])) + list(_walk(case["args"])):
             assert not excluded & set(text), (case["id"], "a case-special character")
-            for ch in text:
-                if ord(ch) > 0xFFFF and unicodedata.category(ch).startswith("L"):
-                    assert key == "note", (case["id"], "an astral letter outside `note`", key)
             assert not any(0xD800 <= ord(ch) <= 0xDFFF for ch in text), "a lone surrogate"
-        for spec in _stage_specs(case):
-            if spec["stage"] == "rescore":
-                assert "note" not in spec["args"].get("fields", []), case["id"]
         items = case["input"] if case["stage"] in gf.RECORD_KINDS + ["pipeline", "shaped", "join",
                                                                     "trace_report", "trace_dropped_ids"] else []
         if any(not isinstance(i, dict) for i in items):
```

```bash
git apply --check <scratch>/blocks/t3a.patch && git apply <scratch>/blocks/t3a.patch
python -m pytest -q tests/test_fuzz_generator.py 2>&1 | grep -E "^FAILED|passed|failed"
```

Expected: `FAILED ...::test_the_generator_and_the_first_cases_are_pinned`, `FAILED ...::test_every_kind_error_code_and_strict_mode_is_covered`, `2 failed, 6 passed`.

- [ ] **Step 2: Apply block `t3b`: the generator.**

<!-- block: t3b -->
**Block `t3b`: generator domain, case-special words, two-letter roots**

```diff
diff --git a/parity/generate_fuzz.py b/parity/generate_fuzz.py
index 8352c55..8d64720 100644
--- a/parity/generate_fuzz.py
+++ b/parity/generate_fuzz.py
@@ -16,10 +16,10 @@ divergence is reproduced from its index without regenerating the rest.
 
 The domain is the documented parity envelope (ADR-001 4a, ADR-002 3, ADR-007):
 JSON data only, no NaN or Inf, no integer-valued floats (a score of 0.0 that a
-later stage serializes is one: the case is redrawn), integers within 2**53, no
-case-special characters (U+0130 among them), and astral letters only in the
-``note`` field, which ``rescore`` never reads (the C# tokenizer margin of
-ADR-002 item 7, Slice 5 ruling S5-8). A scalar item in a list of records appears only in cases that expect
+later stage serializes is one: the case is redrawn), integers within 2**53, and no
+case-special characters other than U+0130 and the two Greek sigmas (whose
+lower-casing every port now repeats, Slice 8). Astral letters appear in every text
+field, ``rescore`` reads them all. A scalar item in a list of records appears only in cases that expect
 ``input.not_mapping``: a C# list holds mappings. Every redraw is counted in
 ``_meta.redrawn``; nothing is dropped silently.
 """
@@ -57,7 +57,16 @@ CONTROL = [chr(0), chr(7), chr(27), chr(127), chr(0x2028), chr(0x2029), chr(0x85
            chr(0x200B), chr(0xFEFF), chr(92), chr(34), chr(39)]
 # Characters outside the envelope, kept out of every generated string (a test pins this):
 # case-special letters, where the runtimes' case tables differ (ADR-001, ADR-002, ADR-007).
-EXCLUDED = [chr(c) for c in (0x130, 0x131, 0x17F, 0xDF, 0x212A, 0x212B, 0x1E9E, 0x3A3, 0x3C2, 0x1C5)]
+# U+0130 and the sigmas U+03A3 and U+03C2 left the list in Slice 8: rescore lower-cases them
+# as Python's str.lower() does in every port.
+EXCLUDED = [chr(c) for c in (0x131, 0x17F, 0xDF, 0x212A, 0x212B, 0x1E9E, 0x1C5)]
+# Words with the case-special characters every port lower-cases alike: U+0130 (to "i" and
+# U+0307) and a capital sigma that is final, not final, or behind an apostrophe.
+DOTTED_I, SIGMA, FINAL_SIGMA = chr(0x130), chr(0x3A3), chr(0x3C2)
+GREEK_UPPER = "".join(chr(c) for c in (0x39F, 0x394, 0x39F)) + SIGMA
+GREEK_LOWER = "".join(chr(c) for c in (0x3BF, 0x3B4, 0x3BF)) + FINAL_SIGMA
+CASE_SPECIAL = [DOTTED_I + "stanbul", DOTTED_I + "STANBUL", "i" + chr(0x307) + "stanbul", DOTTED_I,
+                GREEK_UPPER, GREEK_LOWER, SIGMA + chr(0x391), chr(0x391) + SIGMA + "'" + chr(0x391), SIGMA]
 
 WORDS = ["retry", "backoff", "jitter", "parse", "parsing", "parsed", "config", "value", "values",
          "error", "errors", "cache", "caches", "the", "of", "and", "a", "x", "Retry", "BACKOFF",
@@ -68,18 +77,20 @@ NARROW = (WORDS + ["caf" + LATIN1[0], "na" + chr(0xEF) + "ve", "r" + LATIN1[0] +
                    "emoji" + EMOJI[0], EMOJI[1],
                    "cafe" + COMBINING[0], "a" + COMBINING[1] + COMBINING[2],
                    chr(0x1112) + chr(0x1161) + chr(0x11AB)]
-          + ["a" + c + "b" for c in CONTROL] + ["".join(CONTROL[:5])])
-WIDE = NARROW + ["x" + ASTRAL_LETTERS[0], "".join(ASTRAL_LETTERS), ASTRAL_LETTERS[1] + "s", ASTRAL_LETTERS[2]]
+          + ["a" + c + "b" for c in CONTROL] + ["".join(CONTROL[:5])]
+          + ["x" + ASTRAL_LETTERS[0], "".join(ASTRAL_LETTERS), ASTRAL_LETTERS[1] + "s", ASTRAL_LETTERS[2]]
+          + CASE_SPECIAL)
+WIDE = NARROW  # astral letters are no longer kept to `note` (Slice 8)
 SEPS = [" ", " ", " ", "  ", "\n", "\r\n", "\n\n", "\n\n\n", ", ", ". ", "\t"]
 NUMBERS = [-3, 0, 7, 2 ** 53 - 1, -(2 ** 53 - 1), 10 ** 15, 1e-5, 1.5e-7, 123456789.123,
            4503599627370495.5, 0.1 + 0.2, -2.5, 5e-324, 1.5e-300, 0.5, 1e15 + 0.5, 99999.99999,
            0.0001, 1234567.891]
 
-# Field roles. ``note`` alone may hold astral letters; ``rescore`` never reads it.
+# Field roles. ``note`` is a text field like the others (until Slice 8 it alone held astral letters).
 TEXT_FIELDS = ["snippet", "title", "path", "text"]
 SCALAR_FIELDS = TEXT_FIELDS + ["note", "line", "source", "score", "hits"]
 ANY_FIELDS = SCALAR_FIELDS + ["tags", "meta"]
-RESCORE_FIELDS = [f for f in ANY_FIELDS if f != "note"]
+RESCORE_FIELDS = ANY_FIELDS
 RECORD_KINDS = ["select", "dedupe", "allowlist", "quarantine", "rescore", "rank",
                 "truncate_field", "trim_to_budget", "split"]
 OTHER_KINDS = ["merge", "stem", "as_records", "join", "text_pipeline", "pipeline", "shaped",
@@ -250,14 +261,22 @@ def specs(g: Gen, lo: int = 1, hi: int = 5) -> List[Dict[str, Any]]:
 STEMS = ["pars", "test", "load", "stop", "plan", "class", "stat", "quer", "stud", "valu", "fil", "run",
          "hit", "log", "need", "string", "bu", "gla"]
 ENDS = ["", "s", "es", "ies", "ied", "ing", "ed", "ings", "eds", "ss", "us", "is", "e", "y", "ly"]
+# Two-letter roots whose doubled form has a base of exactly three code points ("added", "upped",
+# "erring", "egged", "inning", "offing", "ebbed"): the branch of the stemmer's undoubling guard
+# (Slice 8), which the words above never reach.
+ROOTS = ["ad", "up", "er", "eg", "in", "of", "eb"]
 
 
 def stem_words(g: Gen) -> List[str]:
     out = []
     for _ in range(g.between(1, 12)):
-        word = g.choice(STEMS) + g.choice(ENDS)
-        if g.chance(0.15):
-            word = word + word[-1] + g.choice(["ing", "ed"])
+        if g.chance(0.12):
+            root = g.choice(ROOTS)
+            word = root + root[-1] + g.choice(["ing", "ed", "ings", "eds"])
+        else:
+            word = g.choice(STEMS) + g.choice(ENDS)
+            if g.chance(0.15):
+                word = word + word[-1] + g.choice(["ing", "ed"])
         out.append(word.upper() if g.chance(0.1) else word)
     return out
 
```

```bash
git apply --check <scratch>/blocks/t3b.patch && git apply <scratch>/blocks/t3b.patch
python -m pytest -q tests/test_fuzz_generator.py 2>&1 | tail -1
```

Expected: `8 passed`.

- [ ] **Step 3: Replay the default corpus through both ports.**

```bash
python parity/generate_fuzz.py --out parity/fuzz-corpus.json | cut -c1-110
export CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
```

Expected: `wrote 20000 cases (seed 20261126) to parity/fuzz-corpus.json; 2210 error cases, 3110 strict, 15 redrawn`; TypeScript `tests 693, pass 693, fail 0, skipped 0`; C# `Passed: 632`.

- [ ] **Step 4: Replay four more seeds (not a gate, evidence for ADR-007).**

```bash
for s in 7 11 13 17; do
  python parity/generate_fuzz.py --seed $s --out parity/fuzz-seed.json | cut -c1-110
  CONTEXEL_FUZZ_CASES=parity/fuzz-seed.json bash -c '(cd ts && npm test 2>&1 | grep -E "^ℹ (pass|fail)" | tr "\n" " "); dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"'
done
rm -f parity/fuzz-seed.json
```

Expected for each seed: `fail 0` and `Passed: 632` (redrawn counts 25, 19, 18 and 27).

- [ ] **Step 5: Mutant: the guard removed in TypeScript alone must fail the fuzz as well as the vectors.**

```bash
git add -A
sed -i 's/cpLength(w) >= 4 && //' ts/src/stem.ts
(cd ts && npm test 2>&1 | grep -E "^✖ case|^✖ every|^✖ the rule|^ℹ (pass|fail)")
git checkout -- ts/src/stem.ts
```

Expected (corpus variable still set): `✖ case stem/undoubling_keeps_three_code_points`, `✖ every fuzz case matches the Python canon (seed 20261126)`, `✖ the rule table examples are what the stemmer returns`, `ℹ pass 690`, `ℹ fail 3`. Then `git status --short` must show only this task's files (the mutation is reverted).

- [ ] **Step 6: Apply block `t3c`: ADR-007 and the CHANGELOG.**

<!-- block: t3c -->
**Block `t3c`: ADR-007 margins and the CHANGELOG fuzz bullet**

```diff
diff --git a/CHANGELOG.md b/CHANGELOG.md
index 61c8c8c..a3ef64c 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -201,8 +201,10 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
   Python and operating system, is never committed, and a divergence is reproduced with
   `python parity/generate_fuzz.py --seed S --show INDEX`.
 - The fuzz found one gap, in the C# test adapter (it did not pass `truncate_field`'s `suffix`), fixed with three
-  new shared cases. U+0130 and letters outside the Basic Multilingual Plane are margins already recorded in
-  ADR-002, which the fuzz domain excludes. The domain, the margins it excludes and why are in ADR-007.
+  new shared cases. U+0130, the Greek sigmas and letters outside the Basic Multilingual Plane were margins
+  recorded in ADR-002 that the first fuzz domain excluded; C# now repeats Python on all three (Behavior
+  changes, item 12), so the domain includes them, and the generator also reaches the stemmer's undoubling guard.
+  The domain, the margins it still excludes and why are in ADR-007.
 
 ### Changed — benchmark claims (documentation only)
 - "sub-20 ms import" (PyPI README, home page) is now "about 20 ms": contexel's
diff --git a/docs/adr/007-vector-format-v2-and-differential-fuzz.md b/docs/adr/007-vector-format-v2-and-differential-fuzz.md
index 2b9c55d..3c18247 100644
--- a/docs/adr/007-vector-format-v2-and-differential-fuzz.md
+++ b/docs/adr/007-vector-format-v2-and-differential-fuzz.md
@@ -50,24 +50,31 @@ output contains an integer-valued float at ANY stage (an empty query scores ever
 serializes as `0` and so counts differently downstream) is redrawn, and every redraw is counted in
 `_meta.redrawn` (about one case in a thousand); a scalar or null item in a list of records appears only in
 cases that expect `input.not_mapping` (a C# list holds mappings); text uses ASCII, Latin-1, BMP CJK, Hangul
-and Cyrillic letters, emoji, combining marks, control characters and quote characters, and records carry
-non-string values and wide numbers (down to 5e-324, up to 2^53 - 1) that the text stages read.
+and Cyrillic letters, astral letters, emoji, combining marks, control characters and quote characters, U+0130,
+and a Greek capital sigma that is final, not final, or behind an apostrophe (all of which `rescore` reads in
+every field since Slice 8), and records carry non-string values and wide numbers (down to 5e-324, up to
+2^53 - 1) that the text stages read. The stemmer's undoubling guard (three-code-point bases such as `added`) is
+reached by the generator's two-letter roots.
 
 **Margins the domain excludes** (each was measured by allowing the character class, then excluded):
-1. *Astral letters in text that `rescore` reads* (ADR-002 item 7, Slice 5 ruling S5-8): the C# word tokenizer treats
-   a letter outside the BMP differently (135 divergences in 20,000 cases). Astral letters are generated only
-   in the field `note`, which `rescore` never reads; every other stage handles them and is fuzzed on them.
-2. *U+0130 (capital I with dot above)*: already recorded in ADR-002 item 7 since Slice 5; the fuzz did not
-   discover it, it only needed to leave it out. Python and JavaScript lower-case it to `i` and U+0307; .NET's
-   `ToLowerInvariant` leaves it. C# `rescore` tokenizes text containing it differently (31 divergences in
-   6,000 cases when it was allowed). Excluded from the fuzz domain and **open**: a fix would change C#
-   behavior (recorded for the human).
-3. *Other case-special characters* (U+0131, U+017F, U+00DF, U+212A, U+212B, U+1E9E, U+03A3, U+03C2 and
-   U+01C5, with U+0130 above: the whole of `EXCLUDED` in `parity/generate_fuzz.py`): ADR-001 and ADR-002
+1. *Astral letters in text that `rescore` reads*, *U+0130* and *the Greek sigmas U+03A3 and U+03C2*: **fixed in
+   Slice 8, no longer excluded.** Slice 7 left them out because the C# word tokenizer and `ToLowerInvariant`
+   differed from Python (135 divergences in 20,000 cases for astral letters, 31 in 6,000 for U+0130). Slice 8 made C#
+   tokenize by code point and lower-case as `str.lower()` does (ADR-002 item 7), widened the generator, and replayed
+   five seeds of 20,000 cases: 0 divergences in TypeScript and C#, where the old C# tokenizer gave 62 to 70 per seed
+   (45, 30 and 10 for astral letters, U+0130 and sigma on one seed, measured one class at a time).
+2. *Other case-special characters* (U+0131, U+017F, U+00DF, U+212A, U+212B, U+1E9E and U+01C5: the whole of
+   `EXCLUDED` in `parity/generate_fuzz.py`): ADR-001 and ADR-002
    already record that the runtimes' case tables differ for `quarantine`'s case-insensitive matching
    (U+212A against `[A-Z]` diverged once in 20,000 cases in TypeScript). All are excluded as case-special.
    Of these, U+0131 and U+01C5 were allowed in one 6,000-case run and diverged in neither port; they stay
    excluded with the rest.
+3. *U+0130 inside a word that a case-insensitive `quarantine` pattern reads* (found while widening the domain; the
+   case-insensitive margin of ADR-001 and ADR-002): with `patterns=["[A-Z]{3,}"]`, Python quarantines `a` + U+0130 +
+   `b` and U+0130 three times; TypeScript and C# keep both. The generated words put U+0130 only alone or before ASCII
+   letters, where the verdict does not change (five seeds of 20,000 cases, 0 divergences), so the domain avoids it by
+   construction, not by a rule. A future word such as `a` + U+0130 + `b` would surface it; record it here, do not
+   filter it.
 
 **Findings fixed.** The C# case adapter did not pass `truncate_field`'s `suffix` argument (the library did);
 fixed, with three shared cases. A defect of the kind the fuzz is for: with the budget floor of
```

```bash
git apply --check <scratch>/blocks/t3c.patch && git apply <scratch>/blocks/t3c.patch
unset CONTEXEL_FUZZ_CASES
python -m pytest -q 2>&1 | tail -1
```

Expected: `1096 passed, 1 skipped`.

- [ ] **Step 7: Commit and verify the tree.**

```bash
git add -A
git commit -m "test(fuzz): include astral letters, U+0130, sigmas and stem roots"
git rev-parse HEAD^{tree}
```

Expected tree id: `563ee3e9ba89559b0a6cb9e2743ca6688ac53f03`.

## Task 4: The corpus guard cannot be weakened unnoticed

**Files:**
- Modify: `ts/test/fuzz.test.ts` (`decideCorpus`, a pure function, and one always-run test), `csharp/Contexel.Tests/FuzzTests.cs` (`DecideCorpus`, `CorpusAction`, a ten-row theory)
- Modify: `docs/adr/007-vector-format-v2-and-differential-fuzz.md`, `CHANGELOG.md` (one sentence each)

**Interfaces:**
- Consumes: Task 3's tree.
- Produces: `decideCorpus(env)` in TypeScript returning `skip`, `fail` (message `NOT_SET`) or `replay` (path); `internal static CorpusAction DecideCorpus(string? configured, string? ci)` in C#. Replay behavior, messages and path resolution are unchanged; any non-empty `CI` counts, as before.

- [ ] **Step 1: Apply block `t4a`: the two test files.**

<!-- block: t4a -->
**Block `t4a`: TypeScript and C# corpus-guard tests**

```diff
diff --git a/csharp/Contexel.Tests/FuzzTests.cs b/csharp/Contexel.Tests/FuzzTests.cs
index aa4d30a..9810c3b 100644
--- a/csharp/Contexel.Tests/FuzzTests.cs
+++ b/csharp/Contexel.Tests/FuzzTests.cs
@@ -14,7 +14,8 @@ using Rec = Dictionary<string, object?>;
 /// Python canon. <c>CONTEXEL_FUZZ_CASES</c> is the corpus path (relative to the
 /// repository root, or absolute). Unset, the replay returns at once locally; in CI
 /// (<c>CI</c> set) an unset variable fails, so the job cannot go green by testing
-/// nothing.
+/// nothing. That decision is <see cref="DecideCorpus"/>, a pure function of the two
+/// variables, tested with synthetic values (a weakened guard fails a test).
 /// </summary>
 public class FuzzTests
 {
@@ -28,19 +29,28 @@ public class FuzzTests
         return dir ?? throw new FileNotFoundException("repository root not found above the test directory");
     }
 
+    public enum CorpusAction { Skip, Fail, Replay }
+
+    internal const string NotSet =
+        "CONTEXEL_FUZZ_CASES is not set: generate the corpus and point the variable at it " +
+        "(python parity/generate_fuzz.py --out parity/fuzz-corpus.json, then set " +
+        "CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json)";
+
+    /// <summary>What the replay does: an unset or empty <c>CONTEXEL_FUZZ_CASES</c>
+    /// fails under CI (any non-empty <c>CI</c>) and skips elsewhere.</summary>
+    internal static CorpusAction DecideCorpus(string? configured, string? ci) =>
+        !string.IsNullOrEmpty(configured) ? CorpusAction.Replay
+        : !string.IsNullOrEmpty(ci) ? CorpusAction.Fail
+        : CorpusAction.Skip;
+
     /// <summary>The corpus, or null when the variable is unset and this is not CI.</summary>
     private static Rec? Corpus()
     {
         var configured = Environment.GetEnvironmentVariable("CONTEXEL_FUZZ_CASES");
-        if (string.IsNullOrEmpty(configured))
-        {
-            Assert.False(!string.IsNullOrEmpty(Environment.GetEnvironmentVariable("CI")),
-                "CONTEXEL_FUZZ_CASES is not set: generate the corpus and point the variable at it " +
-                "(python parity/generate_fuzz.py --out parity/fuzz-corpus.json, then set " +
-                "CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json)");
-            return null;
-        }
-        using var doc = JsonDocument.Parse(File.ReadAllText(Path.GetFullPath(configured, RepoRoot())));
+        var action = DecideCorpus(configured, Environment.GetEnvironmentVariable("CI"));
+        Assert.False(action == CorpusAction.Fail, NotSet);
+        if (action == CorpusAction.Skip) return null;
+        using var doc = JsonDocument.Parse(File.ReadAllText(Path.GetFullPath(configured!, RepoRoot())));
         return AsRec(Convert(doc.RootElement));
     }
 
@@ -59,6 +69,20 @@ public class FuzzTests
         return copy;
     }
 
+    [Theory]
+    [InlineData(null, null, CorpusAction.Skip)]
+    [InlineData("", null, CorpusAction.Skip)]
+    [InlineData(null, "", CorpusAction.Skip)]
+    [InlineData("", "", CorpusAction.Skip)]
+    [InlineData(null, "true", CorpusAction.Fail)]
+    [InlineData("", "true", CorpusAction.Fail)]
+    [InlineData(null, "1", CorpusAction.Fail)]
+    [InlineData(null, "false", CorpusAction.Fail)]   // any non-empty CI is CI
+    [InlineData("parity/fuzz-corpus.json", "true", CorpusAction.Replay)]
+    [InlineData("parity/fuzz-corpus.json", null, CorpusAction.Replay)]
+    public void TheCorpusGuardFailsClosedInCi(string? configured, string? ci, CorpusAction expected) =>
+        Assert.Equal(expected, DecideCorpus(configured, ci));
+
     [Fact]
     public void FuzzCorpusIsPresentAndComplete()
     {
diff --git a/ts/test/fuzz.test.ts b/ts/test/fuzz.test.ts
index 983b16d..6599b03 100644
--- a/ts/test/fuzz.test.ts
+++ b/ts/test/fuzz.test.ts
@@ -5,7 +5,9 @@
  *
  * `CONTEXEL_FUZZ_CASES` is the path of the corpus (relative to the repository
  * root, or absolute). Unset, the replay is skipped locally; in CI (`CI` set) an
- * unset variable fails, so the job cannot go green by testing nothing.
+ * unset variable fails, so the job cannot go green by testing nothing. That
+ * decision is `decideCorpus`, a pure function of the environment, tested below
+ * with synthetic environments (a weakened guard fails a test).
  */
 import assert from "node:assert/strict";
 import { readFileSync } from "node:fs";
@@ -18,7 +20,25 @@ import { checkCase, type Case } from "./runner.js";
 const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
 const MIN_CASES = 1000;
 const SHOWN = 20;
-const configured = process.env.CONTEXEL_FUZZ_CASES;
+const NOT_SET =
+  "CONTEXEL_FUZZ_CASES is not set: generate the corpus and point the variable at it " +
+  "(python parity/generate_fuzz.py --out parity/fuzz-corpus.json, then set " +
+  "CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json)";
+
+export type CorpusDecision =
+  | { action: "skip"; reason: string }
+  | { action: "fail"; message: string }
+  | { action: "replay"; path: string };
+
+/** What the replay does in this environment: an unset or empty
+ * CONTEXEL_FUZZ_CASES fails under CI (any non-empty CI) and skips elsewhere. */
+export function decideCorpus(env: { CONTEXEL_FUZZ_CASES?: string; CI?: string }): CorpusDecision {
+  const configured = env.CONTEXEL_FUZZ_CASES;
+  if (configured === undefined || configured === "") {
+    return env.CI ? { action: "fail", message: NOT_SET } : { action: "skip", reason: "CONTEXEL_FUZZ_CASES is not set" };
+  }
+  return { action: "replay", path: path.resolve(ROOT, configured) };
+}
 
 interface Corpus {
   _meta: { seed: number; case_count: number; kind_counts: Record<string, number> };
@@ -40,20 +60,30 @@ function corrupted(c: Case): Case {
   return copy;
 }
 
-if (configured === undefined || configured === "") {
-  if (process.env.CI) {
-    test("the fuzz corpus is configured in CI", () => {
-      assert.fail(
-        "CONTEXEL_FUZZ_CASES is not set: generate the corpus and point the variable at it " +
-          "(python parity/generate_fuzz.py --out parity/fuzz-corpus.json, then set " +
-          "CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json)"
-      );
-    });
-  } else {
-    test("differential fuzz replay", { skip: "CONTEXEL_FUZZ_CASES is not set" }, () => {});
+test("the corpus guard fails closed in CI, skips locally and replays a configured corpus", () => {
+  const corpusPath = "parity/fuzz-corpus.json";
+  for (const ci of ["true", "1", "false"]) {         // any non-empty CI is CI, as GitHub sets it
+    assert.equal(decideCorpus({ CI: ci }).action, "fail", `CI=${ci} with the variable unset`);
+    assert.equal(decideCorpus({ CI: ci, CONTEXEL_FUZZ_CASES: "" }).action, "fail", `CI=${ci} with it empty`);
+  }
+  assert.deepEqual(decideCorpus({ CI: "true" }), { action: "fail", message: NOT_SET });
+  for (const env of [{}, { CONTEXEL_FUZZ_CASES: "" }, { CI: "" }, { CI: "", CONTEXEL_FUZZ_CASES: "" }]) {
+    assert.equal(decideCorpus(env).action, "skip", JSON.stringify(env));
+  }
+  for (const env of [{ CONTEXEL_FUZZ_CASES: corpusPath }, { CI: "true", CONTEXEL_FUZZ_CASES: corpusPath }]) {
+    assert.deepEqual(decideCorpus(env), { action: "replay", path: path.resolve(ROOT, corpusPath) });
   }
+});
+
+const decision = decideCorpus(process.env);
+if (decision.action === "fail") {
+  test("the fuzz corpus is configured in CI", () => {
+    assert.fail(decision.message);
+  });
+} else if (decision.action === "skip") {
+  test("differential fuzz replay", { skip: decision.reason }, () => {});
 } else {
-  const corpus = JSON.parse(readFileSync(path.resolve(ROOT, configured), "utf-8")) as Corpus;
+  const corpus = JSON.parse(readFileSync(decision.path, "utf-8")) as Corpus;
 
   test("the fuzz corpus is present and complete", () => {
     assert.ok(corpus.cases.length >= MIN_CASES, `only ${corpus.cases.length} cases (a replay must never pass vacuously)`);
```

```bash
git apply --check <scratch>/blocks/t4a.patch && git apply <scratch>/blocks/t4a.patch
git add -A
```

- [ ] **Step 2: The behavior matrix.** (The corpus variable is unset.)

```bash
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
(cd ts && CI=true npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)|^✖ the" | sort -u)
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
CI=true dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
```

Expected: TypeScript `tests 692, pass 691, fail 0, skipped 1`; with `CI=true`: `fail 1` and `✖ the fuzz corpus is configured in CI`; C# `Passed: 642`; with `CI=true`: `Failed: 3` (the three replay tests; the guard rows pass).

- [ ] **Step 3: Mutants: weaken the guard in each port; the new tests must fail.** (The changes are staged, so `git checkout --` restores them.)

```bash
sed -i 's/return env.CI ? {/return false ? {/' ts/test/fuzz.test.ts
(cd ts && npm test 2>&1 | grep -E "^✖ the|^ℹ (pass|fail)" | sort -u)
git checkout -- ts/test/fuzz.test.ts
sed -i 's/: !string.IsNullOrEmpty(ci) ? CorpusAction.Fail/: false ? CorpusAction.Fail/' csharp/Contexel.Tests/FuzzTests.cs
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "^\s+Failed |Passed!|Failed!" | cut -c1-150
git checkout -- csharp/Contexel.Tests/FuzzTests.cs
git status --short
```

Expected: TypeScript `✖ the corpus guard fails closed in CI, skips locally and replays a configured corpus`, `ℹ fail 1`, `ℹ pass 690`; C# `Failed!  - Failed: 4, Passed: 638`, the four rows being `(configured: null, ci: "false")`, `(null, "1")`, `(null, "true")` and `("", "true")`, all expecting `Fail`; and `git status --short` lists only `csharp/Contexel.Tests/FuzzTests.cs` and `ts/test/fuzz.test.ts` as staged modifications.

- [ ] **Step 4: Apply block `t4b`: the two documentation sentences.**

<!-- block: t4b -->
**Block `t4b`: ADR-007 and CHANGELOG: the guard is a tested pure function**

```diff
diff --git a/CHANGELOG.md b/CHANGELOG.md
index a3ef64c..3b1f864 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -197,7 +197,9 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
   (`ts/test/fuzz.test.ts`) and C# (`FuzzTests.cs`) suites replay it through the runners that replay the shared
   vectors. CI and the release workflow generate it and set `CONTEXEL_FUZZ_CASES`; locally the replay does nothing
   unless that variable names the corpus (TypeScript reports a skip; in C# the three tests return at once and show
-  as passed, because xunit 2.9.2 has no dynamic skip), and under CI an unset variable fails. The corpus is the same on every
+  as passed, because xunit 2.9.2 has no dynamic skip), and under CI an unset variable fails (the decision is
+  a pure function, `decideCorpus` and `DecideCorpus`, tested with synthetic environments, so weakening it
+  fails a test). The corpus is the same on every
   Python and operating system, is never committed, and a divergence is reproduced with
   `python parity/generate_fuzz.py --seed S --show INDEX`.
 - The fuzz found one gap, in the C# test adapter (it did not pass `truncate_field`'s `suffix`), fixed with three
diff --git a/docs/adr/007-vector-format-v2-and-differential-fuzz.md b/docs/adr/007-vector-format-v2-and-differential-fuzz.md
index 3c18247..7e85239 100644
--- a/docs/adr/007-vector-format-v2-and-differential-fuzz.md
+++ b/docs/adr/007-vector-format-v2-and-differential-fuzz.md
@@ -38,7 +38,9 @@ committed) in the `cases` format of `vectors.json`; the Python canon computes ev
 TypeScript (`ts/test/fuzz.test.ts`) and C# (`FuzzTests.cs`) suites replay it through the runners that replay
 the shared vectors. `CONTEXEL_FUZZ_CASES` names the corpus file; unset, the replay does nothing locally (in
 TypeScript the test is reported as skipped; in C# the three tests return at once and show as passed, because
-xunit 2.9.2 has no dynamic skip) and **fails when `CI` is set**, so a job cannot go green by testing nothing. CI and the release workflow
+xunit 2.9.2 has no dynamic skip) and **fails when `CI` is set**, so a job cannot go green by testing nothing
+(the decision is a pure function in each suite, `decideCorpus` and `DecideCorpus`, with unit tests over synthetic
+values, so a weakened guard fails a test; before Slice 8 no test would have noticed). CI and the release workflow
 generate the corpus and set the variable in every job that runs the replays: the two parity jobs of
 `ci.yml`, and in `release.yml` the TypeScript and C# test jobs and the npm and NuGet publish jobs
 (`npm publish` runs `prepublishOnly`, which runs `npm test`, and `nuget-publish` re-runs the C# suite).
```

```bash
git apply --check <scratch>/blocks/t4b.patch && git apply <scratch>/blocks/t4b.patch
export CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
unset CONTEXEL_FUZZ_CASES
```

Expected: TypeScript `tests 694, pass 694, fail 0, skipped 0`; C# `Passed: 642`.

- [ ] **Step 5: Commit and verify the tree.**

```bash
git add -A
git commit -m "test(fuzz): unit-test the corpus guard so it cannot be weakened"
git rev-parse HEAD^{tree}
```

Expected tree id: `e6c6b40f7d48f719eba1c63ce10866425fc37efd`.

## Task 5: Upgrade notes and the records

**Files:**
- Modify: `CHANGELOG.md` (the section "Upgrade notes — from 0.1.17" at the top of `[Unreleased]`; the vector-count sentence)
- Modify: `docs/plans/foundation-hardening.md` (the Slice 8 row in the slice table; one deviation-log entry)

**Interfaces:**
- Consumes: Tasks 1 to 4. The notes cite Behavior changes items 1 to 12 and the Compatibility section; item 12 was written in Task 2.
- Produces: the text the release (0.2.0) retitles; nothing is versioned here.

- [ ] **Step 1: Apply block `t5a`.**

<!-- block: t5a -->
**Block `t5a`: CHANGELOG upgrade notes, vector count, master plan row and entry**

```diff
diff --git a/CHANGELOG.md b/CHANGELOG.md
index 3b1f864..3b4045e 100644
--- a/CHANGELOG.md
+++ b/CHANGELOG.md
@@ -6,6 +6,49 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
 
 ## [Unreleased]
 
+### Upgrade notes — from 0.1.17
+Read this first. With strict mode off, valid input keeps byte-identical output except for the changes
+below; each points to its full entry under Behavior changes.
+
+**All languages**
+- **Catch the new errors.** A wrong call (an unknown option value, a wrong-typed argument, an empty
+  `fields`, a bad `quarantine` regex) raises a typed `ConfigError`; wrong data raises `InputShapeError`. Both
+  derive from `ContexelError`. A handler for the old raw exception no longer sees it: Python `except
+  TypeError` and `except re.error`, TypeScript `instanceof TypeError` and `instanceof SyntaxError`, C#
+  `RegexParseException`. Catch `ContexelError` (Python also `ValueError`; C# `ArgumentException` still works).
+  (Behavior changes 4, 5)
+- **`allowlist`:** `True` no longer passes `allowed=[1]`; `allowed="github"` is one value, not its
+  characters. (1, 2)
+- **`quarantine`:** a nested value is scanned as its keys and leaves joined by spaces (a custom pattern
+  written against Python's `repr` punctuation stops matching); each pattern is compiled and matched on its
+  own, so a pattern list that relied on one pattern's flags applying to the next must be rewritten; a record
+  that already has the `into` key raises `input.field_conflict` (re-running a flag pipeline on its own output
+  now raises: pass a different `into`); an item that is not a mapping raises `input.not_mapping` in every
+  mode. (3)
+- **Stored audits and fingerprints.** A pipeline that binds a set, a nested pipeline or a tiktoken tokenizer
+  has a new fingerprint, so a fingerprint you stored for one no longer matches. `dropped_ids` now reports a
+  drop that an unrelated id-less record used to hide, so an audit recorded before may have under-reported.
+  (8, 9)
+- **Bound containers are copied** (Python and TypeScript): editing your own list, dict or set after building a
+  stage no longer changes it; build the stage again. (10)
+
+**Python:** `max_tokens` and `min_records` must be a real `int` (`1000.0` and `True` are rejected); `fields`,
+`key` and `query` must be a string or a list or tuple of strings; `strict=` must be a bool; `quarantine`
+also scans the `repr()` of an in-process object value; `tiktoken_tokenizer()` counts `"<|endoftext|>"` as
+text instead of raising. (4, 6, 11)
+
+**TypeScript:** `null` is no longer "use the default" for `fields`, `into`, `proximity`, `match`, `desc`,
+`suffix`, `minRecords`, `action` and `replacePatterns`: omit the option or pass `undefined`. (5)
+
+**C#:** recompile against the new assembly (`Shaped.Wrap` gained an optional `strict`, `Rescore` and
+`Quarantine` a trailing `normalize`); `Stages.Allowlist(r, "f", null)` is now ambiguous (cast the `null`); a
+`HashSet` or `SortedSet` passed as `fields`, `key`, `patterns` or `query` throws `ConfigException`; and
+`Rescore` scores change for text that holds a letter outside the Basic Multilingual Plane, U+0130 or a
+capital sigma at the end of a word, now equal to Python's and TypeScript's. (7, 12, Compatibility)
+
+**New, opt-in, nothing to do:** strict mode, `match="stem"`, `normalize="nfc"`, the payload stages
+`as_records`, `split` and `join`. The default `match="word"` scores are unchanged except as listed above.
+
 ### Added — typed errors and strict mode (ADR-003, all three languages)
 - `ContexelError` with `ConfigError` (a wrong *call*) and `InputShapeError`
   (wrong *data*), each carrying a stable `code` — `config.invalid_value`,
@@ -116,7 +159,7 @@ based on [Keep a Changelog](https://keepachangelog.com/). Versions follow
 - The shared vectors gain a `stem` case kind (255 word-to-stem pairs in 17
   groups, one per rule and edge: code-point lengths, ignorable characters, case,
   every undoubling letter) and rescore and quarantine cases for `match="stem"` and
-  `normalize` (174 cases in all), identical in all three languages. `stem` itself is not part of the
+  `normalize` (186 cases in all once Slice 8 landed), identical in all three languages. `stem` itself is not part of the
   public API: it is internal in TypeScript and C#, and in Python `contexel.stem`
   is the module.
 
diff --git a/docs/plans/foundation-hardening.md b/docs/plans/foundation-hardening.md
index 791d50e..6474172 100644
--- a/docs/plans/foundation-hardening.md
+++ b/docs/plans/foundation-hardening.md
@@ -24,6 +24,7 @@ The work is seven slices across three languages. A single plan with finished cod
 | 5 | **Stemmer + NFC normalization** | Backend Eng + ML Eng (matching quality) | 16–18b | ▸ `contexel/stem.py`; TS `stem.ts`; C# `Stem.cs`; `docs/stemmer-rules.md`; `tests/test_stem.py`, `tests/test_rescore_modes.py` ▪ `stages.py` (`match`, `normalize`), TS/C# equivalents, vectors, ADR-002 margin amendment | `test_stem_families_unify` (16 families), `test_stem_documented_limits`, `test_stem_never_raises_and_never_grows`, `test_stem_short_words_unchanged`, `test_default_match_word_output_is_unchanged` (existing vectors), `test_match_stem_scores_the_parse_family_equally`, `test_normalize_nfc_equalizes_nfc_and_nfd` (0.115073), `test_normalize_unknown_value_raises`, `test_quarantine_normalize_nfc`; ≥100 word→stem vector pairs in all three languages | **implemented, reviewed and gated (2026-11-22):** `feat/hardening-s5-stemmer-nfc`, 11 commits on `0b42966` (the plan: `docs/superpowers/plans/2026-11-22-foundation-hardening-s5-stemmer-nfc.md`). Python 685 → 841, TypeScript 536 → 678, C# 475 → 617 (0 warnings), vector cases 130 → 174 (223 stem pairs in 16 groups); G4 whole-branch review, G5 QA (151 mutants) and G5 security review filed under `docs/reviews/foundation-hardening-s5-*.md` and `docs/qa/foundation-hardening-s5-qa.md`; one fix wave and a scoped re-review (all addressed). Merged to `main` as PR #8 (`dc70380`, 2026-11-22); CI green on all 16 jobs (the pull request run and the run on `main`), which also settles Linux and macOS, Python 3.9 and 3.10 and the .NET normalizer there. |
 | 6 | **Honest benchmarks** | QA Eng + ML Eng | 23–27 | ▪ `benchmarks/competitors.py`, `benchmarks/fetch_dataset.py`, `benchmarks/COMPARISON.md`/`RESULTS.md` (regenerated), `site/benchmarks.html`, `README.md`; ▸ `tools/check_benchmark_numbers.py`, `tests/test_benchmarks_integrity.py` | `test_inflection_is_deterministic_and_never_a_verbatim_substring`, `test_native_op_counts_are_computed_from_definitions`, `test_published_numbers_match_generated_results`, `test_dataset_checksum_mismatch_fails`; the report shows `word` vs `stem` recall and the new baseline row | **implemented and gated (2026-11-24):** `feat/hardening-s6-honest-benchmarks`, 21 commits on `eddb5c3` (Python 841 → 1073 passed, 1 skipped; TypeScript 678 and C# 617 untouched); evidence in `docs/reviews/foundation-hardening-s6-*.md` and `docs/qa/foundation-hardening-s6-qa.md`. **Merged** (PR #10, `542ab28`, 2026-11-26): CI green on all 16 jobs on both runs (the first CI run confirmed pytest on Python 3.9); the timing columns were regenerated on a quiet machine and the import time became the median of 5 fresh interpreters (`c415079`). |
 | 7 | **Differential fuzz** | Interop Eng + QA Eng | 36 | ▸ `parity/generate_fuzz.py`, `tests/test_fuzz_generator.py`, `ts/test/fuzz.test.ts`, `csharp/Contexel.Tests/FuzzTests.cs` ▪ `.github/workflows/ci.yml` (generate corpus, set `CONTEXEL_FUZZ_CASES`), ADR-007 | `test_fuzz_corpus_is_deterministic_and_inside_the_envelope`; TS/C# replay of the generated corpus; every divergence recorded as a fix or an ADR margin **Implemented and gated (2026-11-26):** plan `docs/superpowers/plans/2026-11-26-foundation-hardening-s7-differential-fuzz.md`; 6 tasks, one fix round (Task 5) and a final fix wave; the code review, the security review and the QA run (with mutation testing) are filed under `docs/reviews/foundation-hardening-s7-*.md` and `docs/qa/foundation-hardening-s7-qa.md`. Not pushed: awaiting the human's push, the first CI run (the evidence for the 60-second target and for Linux, macOS and Windows behavior) and the merge. |
+| 8 | **Pre-release fixes**: stemmer undoubling guard, C# code-point tokenizer, fuzz domain and guard tests, upgrade notes | Backend Eng + Interop Eng + QA Eng | the release decision of 2026-11-27 (no new AC) | ▪ `contexel/stem.py`, TS `stem.ts`, C# `Stem.cs`, `PyCompat.cs`, `Stages.cs`, `docs/stemmer-rules.md`, ADR-002, ADR-006, ADR-007, `parity/parity_cases.py`, `parity/vectors.json`, `parity/generate_fuzz.py`, `tests/test_fuzz_generator.py`, `ts/test/fuzz.test.ts`, `csharp/Contexel.Tests/FuzzTests.cs`, `CHANGELOG.md` | the shared cases `stem/undoubling_keeps_three_code_points` and eight `rescore/...` cases (all three languages), `test_every_kind_error_code_and_strict_mode_is_covered` (the widened classes and the guard words reach the stages), `TheCorpusGuardFailsClosedInCi` and `the corpus guard fails closed in CI, skips locally and replays a configured corpus` | **Planned (2026-11-27):** plan `docs/superpowers/plans/2026-11-27-foundation-hardening-s8-pre-release-fixes.md` |
 
 Order rationale: **1 first** (a net under every later change); **2 before 3** (both edit `pipeline.py`; strict mode lands first and the fingerprint baseline from Slice 1 proves strict did not change it); **4 before 5** (stem vectors reuse the payload case kinds); **6 after 5** (the benchmark measures `stem`); **7 last** (fuzz exercises every stage including the new ones).
 
@@ -129,6 +130,7 @@ Nothing is released by this plan. After each slice the human may choose to merge
 - **2026-11-26 (Slice 7 executed, subagent-driven):** one implementer and one task reviewer per task, a fix round on Task 5, then the three whole-branch gates and one final fix wave. Totals on the branch: Python 1087 passed and 1 skipped (1085 and 3 skipped where the benchmark dataset cache is absent), TypeScript 684 with the corpus set (681 and 1 skipped without it), C# 623. Gates: the final code review said ready with fixes (fixed), the security review APPROVE WITH CONDITIONS with no veto (its one condition, F1, fixed at `4819262`), the QA run PASS on all six acceptance criteria. QA ran ten mutants: eight caught; the budget floor of `truncate_field` and a `dedupe` change that the shared vectors miss are caught by the fuzz only (112 and 103 of 20,000 cases); a weakened fail-closed guard survived (see below); a dropped `-0.0` normalization is not caught because the generator produces no `-0.0`. Seeds 1, 7, 99 and 31337 replay with 0 divergences in both ports.
 - **2026-11-26 (Slice 7, plan defects found at execution):** (1) the plan wired only the release gate's test jobs; the review of Task 5 found that the two publish jobs also run the replays under `CI` (`npm publish` runs `prepublishOnly`, which runs `npm test`; `nuget-publish` re-runs `dotnet test`), so a tagged release would have failed after PyPI had published; both jobs now generate the corpus (ruling, `9ff6ee9`), and the security review then found that the install step used there pulled an unpinned build backend into jobs that hold `id-token: write`, so those two jobs now run the generator with `PYTHONPATH` and no install (`4819262`); (2) the plan and its master-plan entry called the U+0130 margin new; it had been recorded in ADR-002 since Slice 5 (see the corrected entry above); (3) three `old` strings in the plan's edit pairs did not match byte for byte (a trailing blank line in `ci.yml` and in the CHANGELOG, a line prefix in `release.yml`); the implementers applied the intended edit, and the resulting text was checked by the reviewers; (4) the generator's pytest comparisons of two 700 KB strings would hang pytest's assertion rewriting on a failure (QA D1); they now compare digests; (5) the `.gitignore` entry is the glob `parity/fuzz-*.json` (security F2, QA D2). The ledger, with every ruling, is `docs/reviews/foundation-hardening-s7-sdd-ledger.md`.
 - **Open for the human (Slice 7 execution):** (1) push `feat/hardening-s7-differential-fuzz` and read the first CI run (the 60-second target, macOS and Windows behavior, the pinned digest on Python 3.9 and 3.13); the dispatch dry run of `release.yml` does not run `prepublishOnly`, so the first real replay in `npm-publish` happens on a tag push, after PyPI has published (same commit, variable and path as `ts-test`); (2) review the rulings in the ledger (the publish-job corpus, the docs correction); (3) nothing tests the fail-closed guard in either port (QA G1: weakening it would pass every test), the generator produces no `-0.0` (QA N5), and in C# the three fuzz tests show as passed, not skipped, when the variable is unset (xunit 2.9.2 has no dynamic skip); each is a small follow-up; (4) the earlier open items stay open: a scheduled multi-seed fuzz, a C# fix for U+0130 and astral letters (a behavior change), the Slice 6 leftovers, the stemmer's `added` to `ad` outcome before the first release, and the market study question.
+- **2026-11-27 (Slice 8 plan):** the release decision (0.2.0) asked for four fixes before the tag, each by the human: the stemmer's `added` to `ad` outcome ("fix before release"), the C# fix for U+0130 and letters outside the BMP, tests for the fuzz gaps that Slice 7's QA found, and upgrade notes. This slice does them. The stemmer was frozen only from its first release, so editing it now needs an ADR-006 amendment, not a new mode name. It also closes: Slice 5 close-out item (2), the Slice 7 open items (3) (the guard tests; `-0.0` stays outside the envelope by design) and (4) (the C# fix and the `added` outcome). Not in this slice: a scheduled multi-seed fuzz, the Slice 6 leftovers, the market study, benchmark claims phase 2, and the release itself (the human's go).
 
 ## Status snapshot
 
```

```bash
git apply --check <scratch>/blocks/t5a.patch && git apply <scratch>/blocks/t5a.patch
```

- [ ] **Step 2: Read the upgrade notes against the Behavior changes list.** For each bullet, open the item it cites and confirm the notes say nothing the item does not. (The notes were written from items 1 to 12 and the Compatibility section on 2026-11-27; a mismatch is a defect: fix the notes.)

- [ ] **Step 3: The whole-branch verification, with the corpus.**

```bash
python parity/generate_fuzz.py --out parity/fuzz-corpus.json | cut -c1-110
export CONTEXEL_FUZZ_CASES=parity/fuzz-corpus.json
python -m pytest -q 2>&1 | tail -1
python tools/check_versions.py | tail -1
python tools/check_benchmark_numbers.py | tail -1
python tools/site_check.py | tail -1
python -m ruff check contexel | tail -1
python -m mypy contexel | tail -1
(cd ts && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail|skipped)")
dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo 2>&1 | grep -E "Passed!|Failed!"
git diff --stat BASE -- benchmarks/COMPARISON.json benchmarks/RESULTS.json | tail -1
```

Expected: Python `1096 passed, 1 skipped`; `check_versions: all 7 version locations say 0.1.17`; `benchmark numbers: README, PyPI README and site agree with the generated results`; `checked 6 pages under site/ -> OK`; `All checks passed!`; `Success: no issues found in 10 source files`; TypeScript `tests 694, pass 694, fail 0, skipped 0`; C# `Passed: 642`; the last command prints nothing (the published measurements are untouched). Replace `BASE` with the commit recorded in "Execution notes".

- [ ] **Step 4: Commit and verify the tree.**

```bash
git add -A
git commit -m "docs: upgrade notes, case counts and the Slice 8 records"
git rev-parse HEAD^{tree}
git log --oneline BASE..HEAD
```

Expected tree id: `f3d35df53748455f2aa59f6d24046231a0deffb0`, and five commits, oldest first: `fix(stem): keep three code points when undoubling`, `fix(csharp): tokenize and lower-case rescore as Python does`, `test(fuzz): include astral letters, U+0130, sigmas and stem roots`, `test(fuzz): unit-test the corpus guard so it cannot be weakened`, `docs: upgrade notes, case counts and the Slice 8 records`.

## Open for the human after execution

1. Push the branch and read the first CI run on Linux, macOS and Windows: Review Focus 1 (does .NET agree with Windows elsewhere), the 60-second target of the fuzz, and the pinned digest on Python 3.9 and 3.13.
2. Merge order: this slice and the two pushed branches touch `CHANGELOG.md` and the master plan; see ruling S8-12.
3. The release itself (0.2.0): the Project Reviewer's sign-off, the `release.yml` dry run, the version bump in seven locations, the retitled changelog section and the tag, which publishes three registries. The first real replay of the fuzz in `npm-publish` happens on that tag push.
4. Still open and not in this slice: a scheduled multi-seed fuzz, the Slice 6 leftovers, benchmark claims phase 2, and the full site refresh after the release.
