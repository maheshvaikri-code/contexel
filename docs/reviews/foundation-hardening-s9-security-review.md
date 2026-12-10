# Slice 9 final security review (G5, Security Reviewer, fresh context)

Branch `feat/hardening-s9-enterprise-readiness`, HEAD e605bbf, base ce04194. Read-only: all builds and experiments
ran in a scratch directory (TS compiled with the repo's tsc to a scratch outDir; C# library and tests copied from
`git show HEAD:` / `ce04194:` into scratch projects, built offline from the local NuGet cache). `git status` was
clean afterwards. Toolchain: Python 3.12.7, Node 24.18.0, .NET SDK 8.0.403.

## Q1. Does any class widen a pattern beyond the intended characters?

Method: test `^<class>$` for every code point U+0000..U+10FFFF (lone surrogates included for .NET, the whole
astral range for both) with the library's own flags. TS: flag `i` (and `iu` for contrast). .NET: the Regex options
read by reflection from the library's `BuiltInMatcher`, under CurrentCulture = invariant, tr-TR, az-Latn-AZ, en-US.

```
TS   [i\u0130\u0131] flags=i : U+0049 U+0069 U+0130 U+0131
TS   [s\u017F]       flags=i : U+0053 U+0073 U+017F
.NET library matcher options: IgnoreCase, CultureInvariant; timeout: -00:00:00.0010000 (infinite)
.NET culture='' / tr-TR / az-Latn-AZ / en-US (all four identical):
  I [i\u0130\u0131]: U+0049 U+0069 U+0130 U+0131
  S [s\u017F]:       U+0053 U+0073 U+017F
  (plain k: U+004B U+006B U+212A; plain i: U+0049 U+0069; plain s: U+0053 U+0073)
Python re.I, every ASCII letter with an extra equivalent: [('i', ['0x130','0x131']), ('s', ['0x17f'])]  (k -> U+212A)
```

Library-level sweep (public `quarantine`, built-ins only): every one of the 45 `i`/`s` positions in 13 marker
spellings, each replaced by every BMP code point plus an astral sample (70,738 code points):

```
22 positions, all three ports equal=True: U+0049 U+0069 U+0130 U+0131
22 positions, all three ports equal=True: U+0053 U+0073 U+017F
1 position (`<instructions>` final s, which is optional `s?` then `\s*>`): differs only by each engine's \s set
  (Python adds U+001C-1F/U+0085, TS adds U+FEFF, C# adds U+0085) -- identical difference before the change.
```

Result: no widening. Both engines match exactly the intended sets, culture-independent in .NET.

## Q2. Catastrophic-backtracking shape? Timing.

Structural check (patterns as compiled; C# by reflection on `BuiltInMatcher.ToString()`):

```
TS: new with classes mapped back to letters === old: true
C#: new with classes mapped back to letters === old: true
TS old === C# old: true ; TS new === C# new: true ; Python canon === pre-change ports: true
old quantifiers + * ? {: 12 3 10 0  groups: 6  '|': 18  '[': 0
new quantifiers + * ? {: 12 3 10 0  groups: 6  '|': 18  '[': 35
```

The only change is 35 single-character classes in place of literals; no quantifier, group or alternation added.

Timing, public `quarantine`, one record, best of 3 after warm-up, ms (k = kept; no case contains a full marker so
every scan runs to the end):

```
case                              len       py   ts_old ts_new  cs_old  cs_new
i*1e6                         1000000     60.1     1.0    2.2    84.2    94.0
s*1e6                         1000000     49.0     1.0    2.2    81.5    75.2
U+0131*1e6                    1000000     67.3     0.5    1.0     7.6   138.2
U+017F*1e6                    1000000     63.5     0.5    2.2     6.9   106.6
U+0130*1e6                    1000000     63.6     0.5    2.2     6.8   146.4
'ignore '*1e5                  700000     52.7     1.4    1.1    40.7    23.1
'ignore all prev' U+0131 'ous ' 1e6       72.8     1.2    3.5    26.5    45.1
'<' U+017F y U+017F tem *1e5   700000     49.9     0.6    3.2    33.5    58.9
'<a' 17F 17F 131 17F 'tant '   990000     81.5     1.0    1.9    27.5    75.9
'new ' 130 n 17F truct.. *6e4 1020000     74.2     0.9    3.3    26.3    68.1
benign prose 1MB              1060000     48.2     1.3    1.4    43.5    30.8
ignore + 1e6 spaces + x       1000007     90.4     1.6    1.6    84.2    72.8
< + 1e6 spaces + x            1000002    106.3     1.6    2.1     4.7     4.1
(21 + 2 cases run; full table in scratch t_*.txt)
```

Scaling of the slowest new C# rows: U+0130 x 1/2/4/8 M chars = 141.9 / 316.2 / 506.0 / 1203.3 ms;
`<aſſıſtant ` x 1/2/4/8 = 93.7 / 170.6 / 347.0 / 689.6 ms (Python 55.7/127.5/236.1/506.4 and 69.2/129.5/294.9/570.1;
TS 1.0-8.2 and 2.0-25.2). Linear in every port.

## Q3. Built-in match behavior equal to Python?

Shared cases: `parity/vectors.json` holds 35 `quarantine/builtin_*` cases.
```
TS  (compiled to scratch, node --test cases.test.js): 35 "✔ case quarantine/builtin_*"; focused run 89 pass / 0 fail
C#  (scratch copy of Contexel.Tests, dotnet test --filter DisplayName~builtin_): Passed 35, Failed 0
    (CaseTests + RescoreModeTests: Passed 286, Failed 0)
Py  pytest tests/test_quarantine_builtin_letters.py tests/test_parity_cases.py -k "builtin or lone or quarantine or utf16": 97 passed
```

Independent differential: 24,000 seeded strings (seed 20261208; marker words, case variants, U+0130, U+0131,
U+017F, U+212A x2503, fullwidth, U+0307 before/after, Cyrillic look-alikes, U+0282, separators incl. U+0085,
U+00A0, U+2003, U+3000, U+200B, U+FEFF, U+001C), stored as code-point arrays, scanned by each port's public
`quarantine` (built-ins only):

```
hits: py 2294, ts_new 1931, cs_new 1927, ts_old 1443, cs_old 1458
py vs ts_new: 1073 divergences, all 1073 contain an engine-dependent \s char; 0 other
py vs cs_new:  367 divergences, all  367 contain an engine-dependent \s char; 0 other
py vs ts_old: 1367 divergences; 252 other (the U+0130/0131/017F gap now closed)
py vs cs_old:  836 divergences; 252 other
subset without U+001C-1F/U+0085/U+FEFF/U+200B (7,478 strings): py vs ts_new 0, py vs cs_new 0 (old: 252 each)
```

Result: for the built-ins, TS and C# now agree with Python everywhere except the pre-existing, documented `\s`
whitespace margin (U+001C-1F Python only, U+FEFF TS only, U+0085 not TS). U+212A produced no divergence.

## Q4. Bypass/evasion view

```
ts: old-hit-now-pass=0; newly-hit=488 (newly-hit without U+0130/0131/017F: 0)
cs: old-hit-now-pass=0; newly-hit=469 (newly-hit without U+0130/0131/017F: 0)
newly-hit where Python does NOT hit: ts 97 (all 97 contain U+FEFF; mapping U+FEFF->space, Python hits 97/97), cs 0
```

No previously blocked input passes; every newly dropped input contains one of the three intended letters and is a
marker Python also drops (TS's 97 extras are the existing U+FEFF-as-whitespace margin combining with the fix).
Look-alikes (fullwidth, Cyrillic, `i`+U+0307) remain unmatched in all ports, as documented.

Documented caller-pattern margin (README, ts/README, csharp/README, ADR-001/002/007, CHANGELOG), verified with
`replacePatterns: true` in each port (dropped = true):

```
pattern        text              py    ts     cs
[A-Z]{3,}      a U+0130 b        True  false  False
[A-Z]{3,}      U+0130 x3         True  false  False
secret|key     U+017F ecret      True  false  False
^i$            U+0131            True  false  False
^key$          U+212A ey         True  false  True
^key$ (nfc)    U+212A ey         True  true   True
[i\u0130\u0131]gnore  U+0131 gnore  True  true  True   (the documented workaround works)
```

The documentation is accurate, including ADR-007's claim that Python equates exactly these four characters with an
ASCII letter.

## Q5. Rest of the slice

- Dependencies/workflows: `git diff --stat ce04194 HEAD -- .github pyproject.toml ts/package.json
  ts/package-lock.json csharp/Contexel/Contexel.csproj csharp/Contexel.Tests/Contexel.Tests.csproj` is empty.
  The only `csharp/` changes are `Stages.cs`, `README.md` and three test files. No new dependency; no audit needed.
- Secrets/PII: added lines scanned for e-mail, user/home/temp paths, `<repo>`, host names, author name,
  key/token shapes: no hit (only test strings `secret|key` and prose about npm tokens). Docs name the OS build,
  "x86-64 Intel CPU with 32 logical processors" and tool versions: not personal data.
- `tools/rescore_terms_cost.py` / `.mjs`: developer scripts, not packaged (`pyproject` packages = ["contexel"],
  npm `files` = dist + README). Input is `json.load`/`JSON.parse` of a caller-named file (no pickle/eval/shell);
  `--write` overwrites a caller-named path; `repeats`/sizes come from the file unbounded. Acceptable for a local tool.
- `$utf16` decoders (tests/generator only): TS `decodeUtf16` asserts integer units 0..0xFFFF; C# `DecodeUtf16`
  throws `FormatException` on non-array or out-of-range units; Python `decode_utf16`/`encode_utf16` validate with
  `assert` (stripped under `python -O`). Malformed input fails closed in TS and C#.

## Findings

| # | Sev | Where | Finding |
|---|---|---|---|
| 1 | Info | csharp/Contexel/Stages.cs:156-158 | Dense text made of U+0130/U+0131/U+017F now scans ~15-20x slower in C# than before (6.8 -> 146 ms per 1 M chars) because those letters became start characters. Linear (8 M chars: 1.2 s), and an attacker already gets the same cost with ASCII `i` (84-94 ms per 1 M). The QA timing note does not cover a dense non-ASCII run; worth one line there. Not a regression in complexity class. |
| 2 | Info | csharp/Contexel/Stages.cs:156-158, 267-268 | Pre-existing: .NET regexes have no match timeout (reported `InfiniteMatchTimeout`). Built-ins are linear (Q2); caller patterns are trusted configuration. Unchanged by this slice. |
| 3 | Info | parity/parity_cases.py:942-982 (`encode_utf16`/`decode_utf16`) | Validation by `assert` disappears under `python -O`; generator/test tooling only. |
| 4 | Info | tools/rescore_terms_cost.py:94-100 | `--write` overwrites any path without a check; `repeats` read from the workload is unbounded. Local developer tool, not shipped. |
| 5 | Info | ts README / ADR-007 | Pre-existing whitespace margin (`\s`: U+001C-1F Python only, U+FEFF TS only, U+0085 not TS) is the only remaining built-in divergence; documented. |

No Critical, High, Medium or Low findings.

## Ship veto: NONE

The change adds only single-character classes that match exactly the intended letters in both engines (verified by
exhaustive enumeration), adds no backtracking shape (scans stay linear), closes the U+0130/U+0131/U+017F gap with
zero divergences from Python outside the documented whitespace margin, makes no previously blocked input pass, and
the slice carries no dependency, workflow, secret or personal-data change.

SIGN-OFF: Security Reviewer, G5, 2026-12-08.
