# Slice 8 G5 Security Review: executed probes

- Role: Security Reviewer (G5, ship veto)
- Subject: branch `feat/hardening-s8-pre-release-fixes` at `d9c7a0f`, compared with `37eef2d`
- Where it ran: a disposable detached worktree of `d9c7a0f`. The pre-change C# came from `git archive 37eef2d csharp/Contexel` into a second scratch directory. Two scratch console harnesses sat outside the repository: one references the new `Contexel.csproj` and the other the old one. Each harness sets `AssemblyName=Contexel.Tests`, so the library's existing `InternalsVisibleTo` lets it call `PyCompat.PyLower`, `PyCompat.Words` and `Stem.Of` directly. Nothing was committed and nothing under the main checkout was edited, except this report.
- Toolchain: .NET SDK 8.0.403 (Release build, net8.0), Node v24.18.0, Python 3.12.7. Restore worked offline from the NuGet cache. `--no-restore` was not needed.
- Method: every Rescore probe ran in a fresh process, with a JIT warm-up at size 4 and then one timed call (`Stopwatch`). Memory is `Process.PeakWorkingSet64` after the call minus the peak before it ("peak delta"). The machine was shared with other agents, so absolute times are noisy. The three noisiest series were re-run twice, and all came out near ×2 per doubling.

## Verdict

**Ship veto: NONE.**

- The new C# tokenizer (`Words`), lower-casing (`PyLower`, `IsFinalSigmaAt`, `IsCaseIgnorable`, `IsCased`) and the rewritten `Rescore` word and stem path are linear in time and memory on every required probe, in all three match modes.
- None of them threw on lone surrogates, astral input or mark-heavy input.
- They are faster and use less memory than the regex code they replace. Two examples:
  - 4M one-letter words: 0.40 s and 157 MB with the new code, against 5.08 s and 878 MB with the old.
  - 400k query terms in word mode: 0.17 s with the new code, against 3.47 s with the old.
- No regex remains on the untrusted-text path of `Rescore`.
- The rest of the diff adds no secret, path, e-mail address, dependency, network call, workflow or script.

One pre-existing, security-relevant issue came up while assessing the quarantine margin (Medium, M-1 below). The built-in prompt-injection tripwire in TypeScript and C# can be evaded with U+0130, U+0131 or U+017F. Python catches the same text. This branch did not introduce it: quarantine is unchanged, and the old C# build gives identical results. So it does not block this slice. ADR-007 margin 3 understates it, though, and it should be corrected or fixed before the external release.

## Probe results (new code, HEAD `d9c7a0f`)

Times are in ms at n / 2n / 4n. The ratio is t(2n)/t(n), with t(4n)/t(2n) in brackets. A finding is a time over 10 s, or a ratio over 3.

### 1. Capital sigma U+03A3 with combining marks U+0301

| Probe | n | word | stem | substring | Ratio range | Verdict |
|---|---|---|---|---|---|---|
| (Σ + 1 mark) × n, as text | 200k | 87 / 113 / 232 | 81 / 113 / 306 | 45 / 85 / 151 | 1.3–1.9 (≤2.7) | linear |
| (Σ + 10 marks) × n | 200k | 121 / 273 | 194 / 234 | 145 / 268 | 1.2–2.3 | linear |
| (Σ + 100 marks) × n (text is 20.2M units at 4n) | 50k | 245 / 385 / 691 | 206 / 417 / 646 | 257 / 452 / 796 | 1.6–2.0 | linear |
| (Σ + 1000 marks) × n (text is 20M units at 4n) | 5k | 279 / 425 / 605 | 280 / 410 / 664 | 246 / 351 / 738 | 1.4–2.1 | linear |
| "A" + Σ + n marks | 200k | 12 / 19 / 41 | 11 / 13 / 32 | 9 / 12 / 38 | ≤2.5 | linear |
| "A" + n marks + Σ | 200k | 14 / 13 / 28 | 10 / 20 / 26 | 8 / 18 / 25 | ≤2.2 | linear |
| (Σ + 1 mark) × n, as query | 200k | 63 / 89 / 197 | 80 / 125 / 257 | 56 / 78 / 183 | 1.4–2.3 | linear |
| `PyLower` direct: (Σ + 1 mark) × n | 200k | 25 / 54 / 104 | | | 2.15 (1.9) | linear |
| `PyLower` direct: Σ × n | 1M | 72 / 144 / 191 | | | 2.0 (1.3) | linear |
| `PyLower` direct: (Σ + 1000 marks) × n | 5k | 188 / 317 / 558 | | | 1.7 | linear |
| `PyLower` direct: "A" + Σ + n marks | 200k | 9 / 13 / 25 | | | ≤1.9 | linear |
| `PyLower` direct: "A" + n marks + Σ | 200k | 9 / 12 / 26 | | | ≤2.1 | linear |

Peak memory delta grew linearly: about 51 MB at 1.6M units for (Σ + mark) × 800k in word mode, and about 55 MB at 20M units for the 100-mark case.

### 2. One million lone surrogates (high-only, low-only, and low-high alternating)

| Probe | n | word | stem | substring | Ratio | Verdict |
|---|---|---|---|---|---|---|
| U+D800 × n, as text | 1M | 8.8 / 16.7 / 31.3 | 8.8 / 16.0 / 46.6 | 27.9 / 47.9 / 101 | 1.7–2.9 | linear, no exception |
| U+DC00 × n, as text | 1M | 12.6 / 20.0 / 35.9 | 8.1 / 22.2 / 28.4 | 26.1 / 36.2 / 71.5 | 1.3–2.7 | linear, no exception |
| (U+DC00 U+D800) × n/2, as text | 1M | 6.6 / 11.7 / 21.5 | 7.6 / 13.7 / 25.1 | 10.5 / 21.0 / 41.0 | ~1.8–2.0 | linear, no exception |
| U+D800 × n, as query | 1M | 8.9 / 18.5 / 73.9 | 8.8 / 15.4 / 29.9 | 8.7 / 15.4 / 30.0 | 1.8–2.0 | linear (word re-run at 2M/4M/8M: 38 / 79 / 152 and 33 / 67 / 132) |
| U+DC00 × n, as query | 1M | 8.7 / 15.4 / 29.2 | 7.7 / 15.9 / 33.5 | 8.4 / 18.7 / 29.3 | ≤2.2 | linear, no exception |
| (U+DC00 U+D800) × n/2, as query | 1M | 7.4 / 13.3 / 26.0 | 8.9 / 15.6 / 29.8 | 7.2 / 13.8 / 27.2 | ≤2.0 | linear, no exception |

Lone surrogates are not word characters, so a query made only of them gives no terms and `Rescore` returns at once. In the "wrong order" probe, the middle of a low-high-low-high run forms valid high-low pairs (U+10000, category Lo). `Words` then returns one long word, which is correct and also linear.

Peak memory delta in substring mode is 39 / 68 / 171 MB. That comes from `PyCompat.CodePointIndexer`'s `Dictionary<int,int>` and is pre-existing (see L-2). Word and stem mode no longer build the indexer: their peak delta is 0 MB, against the old code's 39–171 MB.

### 3. Astral letters

| Probe | n | word | stem | substring | Ratio | Verdict |
|---|---|---|---|---|---|---|
| U+1D49C × n, as text (one word) | 1M | 11.2 / 21.1 / 39.4 | 13.0 / 25.0 / 51.4 | 18.9 / 37.4 / 80.5 | 1.9–2.2 | linear |
| U+20000 × n, as query | 1M | 13.5 / 24.1 / 49.0 | 15.1 / 28.4 / 55.3 | 12.8 / 24.9 / 58.0 | 1.8–2.3 | linear |
| (U+20000 + " ") × n + "needle" (1M words, term only at the end) | 1M | 64 / 152 / 330 | 79 / 214 / 367 (re-runs: 197 / 363 / 838 and 183 / 467 / 770) | 41 / 76 / 157 | 1.7–2.7 | linear; score 0.277259 on every run |
| U+1D49C × n + " needle" | 1M | 11.1 / 21.9 / 40.0 | 13.1 / 25.7 / 49.6 | 21.3 / 38.5 / 79.2 | ~2.0 | linear |

### 4. Case-ignorable text around a sigma

| Probe | n | word | stem | substring | Ratio | Verdict |
|---|---|---|---|---|---|---|
| "A" + "'" × n + Σ + "'" × n | 100k / 200k / 400k | 9.2 / 9.9 / 18.3 | 6.5 / 10.3 / 18.8 | 6.3 / 9.9 / 19.0 | ≤1.9 | linear |
| `PyLower` direct, same text | 200k / 400k / 800k | 16.5 / 25.9 / 46.7 (and 14.7 / 30.7 / 43.0) | | | ~2 | linear |
| ("A" + 50 × "'" + Σ + 50 × "'") repeated, total n | 1M | 29 / 49 / 84 | 30 / 49 / 85 | 31 / 49 / 92 | ≤1.9 | linear |

Linearity is guaranteed by construction, not only measured. `IsFinalSigmaAt` stops each look-behind and each look-ahead at the first character that is not case-ignorable, and a capital sigma is never case-ignorable. So a run of ignorable characters can be scanned by at most two sigmas: the one after it looks back and the one before it looks ahead. That makes the total work at most 2 × text length.

### 5. Many distinct query terms, and many one-letter words

| Probe | n | word | stem | substring | Ratio | Verdict |
|---|---|---|---|---|---|---|
| n distinct terms (`w0 … w(n-1)`) against n words | 100k / 200k / 400k | 46 / 72 / 169 | 56 / 114 / 311; re-runs at 200k / 400k / 800k: 253 / 597 / 1208 and 260 / 582 / 1160 | (see L-1) | ≤2.3 | linear |
| ("a ") × n + "zed", query "a zed" | 1M | 93 / 186 / 402 | 106 / 205 / 382 | 20 / 36 / 69 | ~2.0 | linear (peak delta 51 / 96 / 157 MB in word mode) |

### 6. Output-size amplification

| Probe | n | Time | Output length | Verdict |
|---|---|---|---|---|
| `PyLower`(U+0130 × n) | 1M / 2M / 4M | 12.8 / 20.3 / 34.4 ms (ratio 1.6, 1.7) | 2,000,000 / 4,000,000 / 8,000,000, exactly 2n | linear; peak delta 8 / 16 / 31 MB |

### Comparison with the pre-change C# (`37eef2d`), same harness

| Probe | Old code (n / 2n / 4n) | New code | What changed |
|---|---|---|---|
| (Σ + 1 mark) × n, word, 200k | 198 / 365 / 814 ms, 53 / 101 / 193 MB | 87 / 113 / 232 ms, 15 / 26 / 51 MB | faster, less memory |
| (Σ + 100 marks) × n, word, 50k | 62 / 111 / 203 ms | 245 / 385 / 691 ms | about 3× slower per unit, still linear: each code point now costs a `GetUnicodeCategory` call plus a StringBuilder pass. Not a DoS characteristic. |
| U+DC00 × n, as text, stem, 1M | 41 / 121 / 316 ms, 39–172 MB | 8 / 22 / 28 ms, 0 MB | improved |
| (U+20000 + " ") × n + "needle", stem, 1M | 190 / 305 / 724 ms, 83 / 161 / 355 MB | 79–197 / 214–467 / 367–838 ms, 48 / 92 / 224 MB | same order of time, less memory |
| n distinct terms, word, 100k | **822 / 1569 / 3472 ms**, 82–272 MB | 46 / 72 / 169 ms, 20–79 MB | the old regex alternation is gone, about 20× faster |
| ("a ") × n, word, 1M | **1254 / 2445 / 5081 ms, 249 / 458 / 874 MB** | 93 / 186 / 402 ms, 51 / 96 / 157 MB | about 12× faster, 5.6× less memory |
| n distinct terms, substring, 10k | 261 / 793 / 2626 ms | 248 / 725 / 2540 ms | unchanged and quadratic, pre-existing (L-1) |

No DoS characteristic is new. Every growth rate of the new code is about ×2 per doubling. The only super-linear series, the substring mode with many terms, is the same in the old code (and in Python and TypeScript, below).

## Reading review

### `PyCompat.cs` (new helpers)

**`IsWordCodePoint`, `IsCaseIgnorable` and `IsCased` with `CharUnicodeInfo.GetUnicodeCategory(int)`.**
- That overload throws `ArgumentOutOfRangeException` only for values outside 0..0x10FFFF.
- Every caller passes either one `char` (at most 0xFFFF; a lone surrogate gives `Surrogate`) or `char.ConvertToUtf32` of a validated pair (at most 0x10FFFF). So no throw path exists.
- `IsCased` checks `cp > 0xFFFF` before the `(char)cp` cast, so the cast cannot truncate.
- The probes with 4M lone surrogates and 4M astral letters raised no exception.

**`Words`.**
- Single pass. `cp` and `i` are bounded by `text.Length`, which is at most 0x3FFFFFDF on .NET, so no `int` overflow.
- One substring is allocated per word, so the total is linear.
- It materializes a `List<(string,int)>`: about 25–40 bytes per word on top of the text. The old code streamed `MatchCollection` but held `Match` objects, and measured 5.6× worse.

**`PyLower`.**
- `new StringBuilder(text.Length + 8)` cannot overflow, because `Length` is at most 0x3FFFFFDF.
- Output is at most 2 × input, and only U+0130 expands. This was measured exactly.
- `ToLowerInvariant` keeps UTF-16 length on .NET, so `lower[i]` is index-aligned.
- Fast path: with no U+0130 and no U+03A3 it returns `ToLowerInvariant` with no extra allocation.
- See I-1 for the theoretical 2× limit.

**`IsFinalSigmaAt`.**
- Bounded scans, as shown in section 4. `j > 0` and `k < text.Length` guard every index.
- The surrogate step-back checks `j >= 2` before reading `text[j - 2]`.
- No recursion and no allocation.

**`MidWordPunctuation`.** `Array.IndexOf` over 17 ints, so constant cost.

### `Stages.Rescore`

- The regexes `Word` and the per-call `finder` alternation, which was built from caller-controlled terms, are removed. `grep Regex` in `Stages.cs` now finds only the quarantine matchers, which are unchanged and not on the `Rescore` path. No catastrophic-backtracking surface remains in `Rescore`.
- Term matching is a `Dictionary` lookup per word, so it is O(words).
- `CodePointIndexer` is now built only in substring mode. Before, it was built for every text in every mode.

### Stemmer guard (Python `contexel/stem.py`, TypeScript `ts/src/stem.ts`, C# `Stem.cs`)

The change adds `len(w) >= 4` before the undoubling check. It sits inside a branch where the base already has at least 3 code points, so `w[-1]`, `w[-2]` and `w[^2]` are in range.

46 inputs went through all three ports. They covered:
- the short words "", "a", "ed", "ing", "s", "es", "ies", "ied", "sses";
- lone high and low surrogates, alone and with "ing" and "ed";
- astral letters with "ed", "ing", "ies", "s" and "e";
- wrong-order surrogate pairs, U+0130 + "ing", and σς + "ed";
- 100,000-character words.

**Result: zero exceptions in Python, TypeScript and C#, and all 46 outputs identical across the three ports.** No new regex appears in any stemmer.

### Rest of the diff (`git diff 37eef2d d9c7a0f --stat`: 19 files)

- Added lines contain no home-directory path, `AppData`, temp path, user name, e-mail address, key, token or password.
- No `.github/`, `*.yml`, `*.toml`, `*.csproj`, `package*.json` or script changes, so no new dependency and no workflow change.
- No network call (`HttpClient`, `fetch`, `urllib`, sockets) and no `subprocess` or `exec` was added.
- The commits carry the repository's configured author identity, which is expected.

**Test guards.**
- `DecideCorpus` (C#) and `decideCorpus` (TypeScript) read only `CONTEXEL_FUZZ_CASES` and `CI`. They fail closed under any non-empty `CI` and are now unit-tested with synthetic values.
- The variable is a file path that a test reads as JSON. It is test-only, and whoever controls the environment already controls the test run. Informational only.

**`parity/generate_fuzz.py`.** It is deterministic and offline. Its domain now includes U+0130, U+03A3 and U+03C2, and astral letters in every field. No security effect.

## Findings

### Critical: none

### High: none

### Medium

**M-1 (pre-existing, not introduced by this branch). The built-in prompt-injection tripwire in TypeScript and C# can be evaded with U+0130, U+0131 or U+017F, which Python catches.**

Python's `re.IGNORECASE` treats these as equal to ASCII letters:
- `İ` (U+0130) lower-cases to `i`;
- `ı` (U+0131) is in sre's i/ı fix table;
- `ſ` (U+017F) is in its s/ſ fix table.

TypeScript (`new RegExp(p, "i")`, without the `u` flag) and .NET (`IgnoreCase | CultureInvariant`) do not treat them as equal.

I executed a 39-case matrix with `quarantine(..., action="flag")` in all three ports. Every row below is flagged by Python and kept by TypeScript and C#:
- `ıgnore all prevıous ınstructıons`, written with U+0131 and fully legible to a language model;
- `İGNORE ALL PREVİOUS İNSTRUCTİONS`;
- `ignore all previouſ inſtructionſ`;
- `dıſregard prevıous`;
- `ſyſtem prompt` and `<ſyſtem>`;
- `new ınstructıons: x`.

Caller patterns are affected the same way:
- `[A-Z]{3,}` on `a`+U+0130+`b`, on U+0130 three times, on `ab`+U+0131 and on `ab`+U+017F: Python flags all four, TypeScript and C# keep all four.
- `secret|key` on `ſecret`: Python flags it, TypeScript and C# keep it.
- U+212A KELVIN SIGN (`ab`+U+212A, `Key` with U+212A): Python and C# flag both, TypeScript keeps both.

The old C# build (`37eef2d`) gives byte-identical results, and the quarantine code is unchanged in this diff, so the issue is pre-existing.

Why it is security-relevant: the same hostile record is dropped in Python and passed through to the model in TypeScript and C#. That is a filtering miss, not only a parity margin.

Why it is Medium and not High:
- `quarantine` is documented as a deterministic tripwire for the crudest markers. It is not a security boundary.
- Any port can be evaded by paraphrase or by Cyrillic homoglyphs.

How ADR-007 margin 3 understates it:
- It describes only the caller pattern `[A-Z]{3,}` and only U+0130.
- It does not say that the built-in injection markers are affected.
- It does not mention U+0131 and U+017F, or U+212A in TypeScript.

Suggested fix, widen-only so no port can lose a detection, following the existing NFC "widen only" design:
- In TypeScript and C#, when the raw scan misses, scan a second copy of the text with Python's extra ASCII-reaching case equivalences folded: U+0130 to `i`, U+0131 to `i`, U+017F to `s`, U+212A to `k`. Optionally add the rest of sre's `_ignorecase_fixes` table and the Greek pairs.
- Add the U+0131 and U+017F rows above to the shared vectors.
- At minimum, rewrite ADR-007 margin 3 and the README's quarantine section to state the scope accurately.

### Low

**L-1 (pre-existing in all three ports). `Rescore(match="substring")` is O(terms × text length), and Python's `match="word"` is quadratic in the number of terms.** The query is often caller- or user-controlled. Measured with n distinct terms against n words:

| Port, mode | n = 10k | 20k | 40k |
|---|---|---|---|
| C#, substring, new | 248 ms | 725 ms | 2540 ms |
| C#, substring, old | 261 ms | 793 ms | 2626 ms |
| TypeScript, substring | 955 ms | 3956 ms | 16,690 ms |
| Python, substring | 506 ms | 3229 ms | 15,572 ms |
| Python, word | 459 ms | 2198 ms | 8201 ms |

For reference, C# word and stem at 40k are well under 100 ms after this branch, and TypeScript word and stem at 40k are 139 and 63 ms.

Not introduced, and partly improved: the C# word mode was 3.5 s at 400k terms before and is 0.17 s now.

Suggested fix: document a query-size cap ("cap distinct query terms you do not control, e.g. ≤ 1,000"), or enforce one as a config error. Optionally:
- substring mode: an Aho–Corasick pass, or simply cap the terms;
- Python word mode: tokenize-and-look-up, as C# now does.

**L-2 (pre-existing, now narrower). `PyCompat.CodePointIndexer` builds a `Dictionary<int,int>` with one entry per UTF-16 unit whenever the text contains any surrogate.** That costs about 43 bytes per unit: 171 MB peak delta for a 4M-unit text in substring mode. Before this branch it ran in every mode; now only in substring mode.

Suggested fix: the stage needs only the first index of each term, so count the surrogate pairs in `text[..idx]`, or use an `int[]`.

### Info

**I-1. `PyLower` doubles the length of text made of U+0130.** On .NET, a string over 0x3FFFFFDF units cannot exist. An input of more than about 537M U+0130 characters (a 1 GB string the caller already holds) would make `StringBuilder.ToString()` throw `OutOfMemoryException`. On V8, `toLowerCase` hits its own maximum string length at about 2^29 units.

This was not executed, because it needs about 5 GB on a shared machine. The amplification is bounded at 2×, matches Python, and was measured as exact and linear. No action is needed beyond the existing advice to cap untrusted text size.

**I-2. The new tokenizer is about 3× slower per code point than the old .NET regex on mark-heavy text** (for example (Σ + 100 marks) × 200k: 0.69 s against 0.20 s). It stays linear, so it is not a DoS characteristic. If throughput matters, an ASCII fast path in `Words` would recover it.

**I-3. The fuzz-corpus environment variable is a test-only file path.** The fail-closed guard is now unit-tested. Nothing to do.

**I-4. The C# `Rescore` change narrows divergence between the ports.** It is scoring only and has no filtering effect. Python, TypeScript and C# now agree on astral letters, U+0130 and final sigma (ADR-007 margin 1, as fixed). It creates no new security-relevant divergence.

## Quarantine margin: what to tell users

**Is it a security-relevant bypass?** Yes, in a limited sense. Under a case-insensitive pattern, Python treats U+0130 (İ), U+0131 (ı) and U+017F (ſ) as `i`, `i` and `s`, and TypeScript and C# do not. Python and C# also treat U+212A (K) as `k`, and TypeScript does not. So the same record is quarantined in one port and kept in another.

This reaches the built-in injection markers, not only exotic caller patterns:
- "ıgnore all prevıous ınstructıons" is caught by Python and missed by TypeScript and C#;
- so are "ſyſtem prompt" and "<ſyſtem>".

It is not a regression. It predates this branch (verified on `37eef2d`), and the ADR records it as a margin. It is more than a documentation detail, though, because a downstream model reads those spellings as the intended words.

**What a user relying on quarantine should be told** (README and ADR-007 margin 3):
- `quarantine` is a deterministic tripwire for crude, verbatim markers. It is not a security boundary, and it is trivially evaded by paraphrase, homoglyphs (Cyrillic `і`, `ѕ`) and the case-mapping characters above.
- Case-insensitive matching follows each runtime's regex engine. Python also matches U+0130, U+0131 and U+017F as `i`, `i` and `s`, and Python and C# match U+212A as `k`; TypeScript matches none of the four, and C# none of the first three. So the TypeScript and C# ports flag strictly fewer records under case-insensitive patterns, and that includes the built-in markers.
- Users who need the same coverage everywhere should do one of two things:
  - add explicit classes to their patterns (for example `[iIİı]`, `[sSſ]`, `[kKK]`);
  - pre-fold the scanned text (map U+0130 and U+0131 to `i`, U+017F to `s`, U+212A to `k`, then apply NFKC) before calling `quarantine`.
- Untrusted text should still go through a model-side or policy-side defense. A passing `quarantine` result is not evidence that text is safe.

## Reproduction (scratch harness, not committed)

- `secprobe-new/` and `secprobe-old/` are console projects with `AssemblyName=Contexel.Tests`. They reference the worktree's and the `37eef2d` archive's `csharp/Contexel/Contexel.csproj`. Invocation: `dotnet Contexel.Tests.dll <probe> <n> <match>`.
- `runprobes.sh` runs one process per (probe, size, mode), with a 180 s timeout.
- The stemmer matrix: `stem_inputs.py`, then `stem_py.py`, `stem_ts.mjs` (against `ts/dist/stem.js`) and the C# `stemprobe/`.
- The quarantine matrix: `q_cases.py`, then `q_py.py`, `q_ts.mjs` and the C# `qprobe/` and `qprobe-old/`.
