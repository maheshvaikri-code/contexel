# Adopting Contexel: an evidence-based assessment

This page is for an engineering lead or a security reviewer who is deciding whether to adopt Contexel. Contexel
is a library that shapes records (search hits, tool output, documents) before they enter a language model's
context: it filters, de-duplicates, scores, orders and trims them to a token budget. It has a Python package
(the reference, called the canon below) and TypeScript and C# ports. The page scores ten questions an adopter
usually asks. Each answer cites a file, a command and its output, or a measurement. Where the repository cannot
answer a question, the page says so.

## How this was assessed

- **What it describes.** The repository at commit `afa57b1` on branch `feat/hardening-s9-enterprise-readiness`,
  as of 2026-12-08. The version in the files is 0.1.17 (`pyproject.toml` line 7). The changes listed under
  `[Unreleased]` in `CHANGELOG.md` are not in any release yet.
- **Machine and versions (stated once; every number on this page comes from it unless the sentence names a
  document).** Windows 11 (build 10.0.26300), an x86-64 Intel CPU with 32 logical processors. Python 3.12.7,
  pytest 8.4.2, Node 24.18.0, npm 11.6.2, .NET SDK 8.0.403, git 2.50.1. tiktoken 0.8.0 was installed and was
  only read, not run.
- **Verdict key.** *Ready*: the requirement is met and evidenced. *Ready with caveat*: met, and the caveat is
  named. *Gap*: not met; the cost to close it is given. *Unknown*: not verified; the page says what would
  verify it. Gap sizes: S (hours), M (days), L (weeks or an outside party); they are this assessment's
  estimates. A statement in a README counts as evidence that the project makes a claim, not that the code
  behaves that way.
- **Evidence rules.** Every statement about Contexel cites its evidence in the same sentence or the next. A
  number quoted from a committed document says which document and that it was not re-run here.
- **What was not done.** No independent audit, no CI run (there was no network), no run on Linux or macOS, no
  load test beyond the probes below, and no check of the package registries. Only Python 3.12 and Node 24 ran
  here, while the CI workflow targets Python 3.9 to 3.13 (`.github/workflows/ci.yml` lines 20 to 28) and
  Node 22 (`ci.yml` line 90). See
  [What this page does not claim](#what-this-page-does-not-claim).

Terms used below:

- **Parity vector**: one shared test case in `parity/vectors.json`. It holds an input, the stage arguments and
  the output the Python canon gives. The TypeScript and C# test suites replay every vector and must produce
  the same output.
- **Fuzz** (differential fuzz): a large set of generated test cases. `parity/generate_fuzz.py` draws them from
  a fixed seed, the Python canon computes the expected output, and the TypeScript and C# suites replay them.
- **Fingerprint**: a short hash of a pipeline's stages and their arguments. Two pipelines built with the same
  settings get the same fingerprint, so an audit record can name the policy that produced it.
- **Quarantine**: the `quarantine` stage. It drops or flags records whose text matches one of six built-in
  regular-expression patterns or a caller's own regex. Five of the built-in patterns match prompt-injection
  phrases (for example "ignore all previous instructions") and one matches `<system>`-style tags
  (`contexel/stages.py` lines 176 to 184).
- **Trace**: a recorder that, while active, notes for each stage how many records went in and out, the token
  counts, and which record ids were dropped.
- **Strict mode**: an opt-in switch that makes a stage raise a typed error on malformed input instead of
  carrying on.
- **ADR**: an architecture decision record, one file per decision in `docs/adr/`.
- **CI**: continuous integration, here the GitHub Actions workflows in `.github/workflows/`.
- **MCP**: the Model Context Protocol, a way to expose tools to a model.
- **SBOM**: a software bill of materials, a machine-readable list of the components in a release. CycloneDX and
  SPDX are two common SBOM file formats.
- **OIDC**: OpenID Connect. Here it means a CI job proves its identity to a package registry with a
  short-lived token instead of a stored password or key.
- **SHA pin**: referring to a GitHub Action by the full commit hash (SHA) of its code instead of a movable tag.

## Scorecard

| # | Dimension | Verdict | One-line reason | Section |
|---|---|---|---|---|
| 1 | Determinism and reproducibility | Ready with caveat | Same output across hash seeds and from a seed; fingerprints are per language | [1](#1-determinism-and-reproducibility) |
| 2 | Dependency and supply-chain footprint | Gap | Zero runtime dependencies in all three ports, but no SBOM, no Python lock, npm uses a stored token | [2](#2-dependency-and-supply-chain-footprint) |
| 3 | Auditability | Ready with caveat | Trace names dropped ids per stage; typed errors with stable codes; limits are documented | [3](#3-auditability) |
| 4 | Security posture | Gap | No disclosure policy, no independent review; quarantine is documented as not a boundary | [4](#4-security-posture) |
| 5 | Cross-language parity | Ready with caveat | The 238 shared cases pass in all three ports here, and the 20,000-case fuzz replays clean in the two ports (TypeScript and C#); margins are documented | [5](#5-cross-language-parity) |
| 6 | Stability and upgrade policy | Gap | Version 0.1.17, marked Alpha; no deprecation or support policy | [6](#6-stability-and-upgrade-policy) |
| 7 | Performance at large sizes | Ready with caveat | 100,000 records of about 1 KB in about 21 s, time grows in step with the records; one machine, Python only | [7](#7-performance-at-large-sizes) |
| 8 | Integration surface | Ready with caveat | 22 public names; all five examples run; examples are not run by CI | [8](#8-integration-surface) |
| 9 | Operability and support | Gap | One author in the history; no support statement, contribution guide or issue templates | [9](#9-operability-and-support) |
| 10 | Compliance-relevant properties | Ready with caveat | No network use and no file opened for writing in a Python pipeline run; searches of all three ports' source found no file or network API; the optional tiktoken extra downloads files | [10](#10-compliance-relevant-properties) |

Counts: Ready 0, Ready with caveat 6, Gap 4, Unknown 0.

## The ten dimensions

### 1. Determinism and reproducibility

**What an enterprise reviewer asks.** Does the same input give the same output every time, in every process,
and can a test corpus be rebuilt exactly?

**What the repository shows.**

- `tests/test_determinism_processes.py` runs one eight-stage pipeline in child processes with different
  `PYTHONHASHSEED` values and compares the bytes (its docstring, lines 1 to 7). It passed here together with
  the fingerprint baseline tests: `19 passed in 2.93s`.
- `tests/test_fingerprint_golden.py` checks fingerprints against recorded values (line 88) and checks that
  keyword order does not change a fingerprint while stage order and a bound argument do (lines 93 to 104).
- `parity/vectors.json` holds 238 shared cases (`_meta.case_count`).
- The fuzz corpus is rebuilt from a seed. Generating it twice here gave the same SHA-256 both times,
  `5826326805344925e6d4a690710db7aa921b2f5c0948ce6ed1cc5fc0561462d2` (20,000 cases, seed 20261126).
  `tests/test_fuzz_generator.py` pins the first draws and a digest of the first 300 cases (lines 33 and 34);
  its comment (lines 25 to 27) says the generator uses only `random.random()`, which Python keeps stable, so
  the same seed gives the same corpus on every Python and operating system. That cross-platform claim was not
  checked here: only one machine was used.

**Verdict: Ready with caveat.**

**Caveats.**

- Fingerprints are per language: the ADRs call them "language-local", so a Python fingerprint cannot be
  compared with a TypeScript or C# one (ADR-001 item 4, last bullet; ADR-002 item 7).
- TypeScript has one number type, so a JSON `1.0` becomes `1` (ADR-001 item 4, first bullet). Parity holds
  for data without integer-valued floats.
- In C#, a stage that closes over a caller's list can change behavior without changing the fingerprint
  (ADR-008, "Per-language scope", C# bullet).

### 2. Dependency and supply-chain footprint

**What an enterprise reviewer asks.** What does adopting it pull in? Can a release be traced to its source?
Is there an SBOM? What is the licence?

**What the repository shows.**

- Zero runtime dependencies in each port: `pyproject.toml` line 26 is `dependencies = []`;
  `ts/package.json` has no `"dependencies"` key (only `devDependencies`: `@types/node` and `typescript`);
  `csharp/Contexel/Contexel.csproj` has no `PackageReference`.
- The optional Python extra `accurate` adds `tiktoken>=0.5` (`pyproject.toml` line 29). The `benchmarks`
  extra adds seven packages (lines 34 to 42); it is not needed to use the library.
- The Python wheel contains only the `contexel` package (`pyproject.toml`, `[tool.hatch.build.targets.wheel]`).
- TypeScript has a lockfile, `ts/package-lock.json`. Python has none: the `dev` and `lint` extras are version
  ranges (`pyproject.toml` lines 30 and 33). The Slice 3 security review recorded the same point
  (`docs/reviews/foundation-hardening-s3-security-review.md` line 56).
- Every GitHub Action in the three workflows is pinned to a full commit SHA. The command
  `grep -hn "uses:" .github/workflows/*.yml` lists nine distinct actions, each with a 40-character SHA.
- The release workflow defines PyPI trusted publishing (short-lived OIDC credentials) with attestations
  (`.github/workflows/release.yml` lines 125, 145 and 151), npm provenance (`--provenance`, line 203) and NuGet
  trusted publishing (lines 217 and 244). npm authenticates with a long-lived repository secret,
  `NPM_TOKEN` (line 202).
- The release workflow installs `build` and `twine` without versions (`release.yml` line 132).
- The licence is MIT (`LICENSE` line 1), copyright held by one individual (line 3).
- No SBOM: searching the YAML, Markdown, TOML and JSON files for "sbom", "cyclonedx" or "spdx" found nothing.
- No dependency-update bot: `.github/dependabot.yml` does not exist (`ls` reports "No such file").

**Verdict: Gap.** The strength is the runtime footprint: zero dependencies in all three ports. Of the five
things this dimension covers, runtime dependencies and the licence are met; lockfiles are partly met
(TypeScript only); release provenance is partly met (PyPI and NuGet use OIDC, npm uses a stored token, and no
release was checked for attestations); the SBOM is not met.

**Gap and the cost to close it.** No SBOM (S to M: one CI step in `release.yml` that writes a CycloneDX or SPDX
file and attaches it to the release; it adds a CI tool, which needs the project's dependency review). Python
tooling is not locked (M: a lock or hash-pinned requirements for CI and release). npm uses a stored token (S to
M: switch npm to OIDC publishing as the other two registries do; it needs a change in the npm package's
settings, the owner's decision). No dependency-update bot for the pinned action SHAs (S: one
`.github/dependabot.yml`). Whether a past release actually carried attestations was not checked: it needs the
registries, and there was no network.

### 3. Auditability

**What an enterprise reviewer asks.** Can we show afterwards which records were dropped, by which rule, and
which policy was in force? Do errors have stable identifiers?

**What the repository shows.** The trace example in [Reproduce the evidence](#reproduce-the-evidence) printed:

```text
[1, 3]
{'policies': ['039923cade7fb184'], 'id_field': 'id', 'tokens_before': 44, 'tokens_after': 26, 'reduction': 0.4091, 'stages': [{'stage': 'allowlist', 'records_in': 3, 'records_out': 2, 'tokens_before': 44, 'tokens_after': 26, 'dropped_ids': [2]}, {'stage': 'quarantine', 'records_in': 2, 'records_out': 2, 'tokens_before': 26, 'tokens_after': 26, 'dropped_ids': []}]}
```

- The audit names the pipeline's fingerprint (`policies`), and for each stage the records in and out, the
  tokens and the dropped ids. Record 2 was dropped by `allowlist`, before `quarantine` saw it.
- Two pipelines built with the same settings got the same fingerprint, and changing one argument changed it
  (the fingerprint and error probe in [Reproduce the evidence](#reproduce-the-evidence) printed `True True`).
- Errors are typed with a stable `code` (ADR-003, "Decision"). A bad argument raised
  `ConfigError config.invalid_value`; a scalar item in a strict pipeline raised
  `InputShapeError input.not_mapping` (probe output).

**Verdict: Ready with caveat.**

**Caveats.**

- Drop attribution is approximate for a custom stage that adds records without ids or strips ids; the
  built-in stages do neither (ADR-008, "Per-language scope", Trace bullet).
- Fingerprints are per language (see dimension 1).
- Outside strict mode, malformed input is not always a typed error. Here, `rank` on the list `[1]` raised a
  plain `TypeError: argument of type 'int' is not iterable`. This is by design: ADR-003 decides that
  "data-shape errors raise only in an opt-in strict mode for legacy stages" (ADR-003, "Decision", lines 18 to
  20). The README states lenient handling as the default and documents the raw error for `allowlist`
  (`README.md` lines 485 and 653 to 656), but does not name it for `rank`; that is a documentation gap, not a
  defect. Use `pipeline(..., strict=True)` where audit records matter.
- An active trace costs time: 166.5 ms without and 436.0 ms with tracing on 10,000 records, 2.62 times
  (`benchmarks/RESULTS.md` section 3; not re-run here).

### 4. Security posture

**What an enterprise reviewer asks.** Is there a way to report a vulnerability? Has anyone reviewed the code?
What does the injection filter claim, and what does it not?

**What the repository shows.**

- No vulnerability disclosure policy: `SECURITY.md` does not exist. There is no `CODEOWNERS` file and no
  `.github/dependabot.yml` (`ls` reports "No such file" for all three).
- No code-scanning workflow: `.github/workflows` holds only `ci.yml`, `pages.yml` and `release.yml`.
- Seven security review files are on record, one for each of Slices 2 to 8
  (`docs/reviews/foundation-hardening-s2-security-review.md` to `...-s8-security-review.md`). Their verdicts:
  Slice 2 vetoed in round 1 and lifted in round 2 (line 6); Slice 3 "SIGN-OFF WITH CONDITIONS" (line 11);
  Slice 4 "APPROVE WITH CONDITIONS" (line 8); Slice 5 a veto on the cost of `normalize="nfc"`, lifted by the
  project owner's recorded acceptance (line 8); Slices 6 and 7 "APPROVE WITH CONDITIONS" (lines 7 and 9);
  Slice 8 "Ship veto: NONE" (line 11).
- These reviews were part of the project's own process, not independent audits. Each file names its author as
  the project's "Security Reviewer" role (for example `...-s7-security-review.md` line 5), and the plan records
  Slices 7 and 8 as "subagent-driven" (`docs/plans/foundation-hardening.md` lines 131 and 135). The Slice 2
  review calls its reviewers "independent" (line 6); in this project that means fresh-context reviewers
  inside its own process, not an outside party. No file records a third-party audit.
- No security review of the current slice (Slice 9) is on file yet; `docs/reviews` has no Slice 9 file. Slice 9
  changed what the TypeScript and C# `quarantine` stages drop (`CHANGELOG.md`, "Upgrade notes", TypeScript and
  C# paragraph).
- The project states that `quarantine` is "a tripwire for literal markers, not a security boundary"
  (`README.md` line 46 and lines 613 to 615): it catches the listed phrases as written and is not meant to
  stop an attacker. It lists what passes it: zero-width characters, homoglyphs,
  fullwidth forms, a marker split across two values, and paraphrase (`README.md` lines 625 to 628 and 205).
- The project documents two cost limits. A caller's regex runs with no match timeout, so a pattern such as
  `(a+)+$` is exponential on crafted input (`README.md` lines 632 to 635). `normalize="nfc"` takes seconds on
  a long run of mixed combining marks (`README.md` lines 470 to 476; ADR-006 line 81).
- `reference_agent/` (a demo, not in the wheel) runs model-written Python with `exec` in the same process; its
  docstring says this "is a *reference* runner, not a security boundary" (`reference_agent/agent.py` lines 51
  to 54).

**Verdict: Gap.**

**Gap and the cost to close it.** A `SECURITY.md` with a reporting address and a response target (S, a
policy decision by the owner). An independent security review of the library and the release workflow (L,
an external service, paid; the owner decides). A code-scanning workflow (S; it adds a third-party action).
None of these closes the design limit: `quarantine` is a tripwire, so an adopter still needs its own
prompt-injection controls, such as provenance gating with `allowlist` (`README.md` line 46).

### 5. Cross-language parity

**What an enterprise reviewer asks.** If we use the TypeScript or C# port, do we get what the Python canon gives?
On which operating systems is that tested?

**What the repository shows.**

- The 238 shared cases cover 18 kinds. The largest are `quarantine` 69, `rescore` 46, `split` 29, `stem` 17
  and `trace_dropped_ids` 11 (command in [Reproduce the evidence](#reproduce-the-evidence)).
- All three suites passed here on Windows, the two ports replaying the 20,000-case fuzz corpus:
  - Python: `1175 passed, 1 skipped in 93.40s`.
  - TypeScript: `tests 749`, `pass 749`, `fail 0`; its fuzz test printed
    `every fuzz case matches the Python canon (seed 20261126)`.
  - C#: `Passed!  - Failed: 0, Passed: 702, Skipped: 0, Total: 702`.
- `.github/workflows/ci.yml` defines the TypeScript and C# parity jobs on Ubuntu, Windows and macOS
  (lines 73 and 108), and Python tests on 3.10 to 3.13 on Ubuntu (lines 19 and 20), 3.9 on Ubuntu 24.04
  (line 24), and 3.9 and 3.13 on Windows and macOS (lines 25 to 28). With the one `hygiene` job (line 45)
  that is 16 jobs: 9 Python test jobs, 1 hygiene job and 3 for each port. A parity job regenerates the
  vectors and fails if the committed file differs (lines 83 to 84).
- Whether those CI jobs pass at this commit is not verified here. A recorded run of the workflow on this
  commit would verify it.
- The documented margins (inputs where the ports may differ): ADR-001 item 4 (TypeScript: integer-valued
  floats, exotic `repr` escapes, word classes at the Unicode edge, `rank` on lists, `-0`); ADR-002 item 7 (C#);
  ADR-007 margin 2 (characters the fuzz does not draw) and margin 3 (a caller's own `quarantine` patterns
  follow each regex engine's case rules). `README.md` lines 617 to 619 list further per-engine differences in
  the built-in markers (U+0085, U+001C to U+001F, U+FEFF).

**Verdict: Ready with caveat.** Caveats: the margins above; the run here covered Windows only; the CI result at
this commit is unknown until the 16-job workflow runs on it.

### 6. Stability and upgrade policy

**What an enterprise reviewer asks.** How stable is the API? How are breaking changes announced? How long is a
version supported?

**What the repository shows.**

- The version is 0.1.17 (`pyproject.toml` line 7), and the package declares
  `Development Status :: 3 - Alpha` (line 15). Four release tags exist locally (`git tag`: v0.1.14 to v0.1.17);
  whether they are on the registries was not checked.
- `[Unreleased]` in `CHANGELOG.md` lists 13 numbered behavior changes (lines 324 onward), with upgrade notes
  first (lines 9 to 56). Upgrading from 0.1.17 changes errors, fingerprints, audit counts and some
  `quarantine` verdicts.
- `CHANGELOG.md` line 5 says "every commit bumps the version", but 168 commits since `v0.1.17`
  (`git log --oneline v0.1.17..afa57b1 | wc -l`) left the version at 0.1.17. The stated rule and the practice
  differ.
- No deprecation policy: `grep -rn -i "deprecat" README.md CHANGELOG.md docs/adr` printed nothing. No support
  window or long-term-support statement was found.
- One part is frozen by decision: `match="stem"` uses a frozen rule set, and improvements must ship under a
  new mode name (ADR-006, "Decision", lines 15 to 18). The freeze starts "from the first release" (ADR-006
  line 115), and `match="stem"` is still unreleased: it is listed under `[Unreleased]` ("New, opt-in",
  `CHANGELOG.md` line 55), and the `v0.1.17` tag has no `contexel/stem.py` (`git show v0.1.17:contexel/stem.py`
  fails). So it is not frozen in any shipped version yet.

**Verdict: Gap.**

**Gap and the cost to close it.** A written versioning, deprecation and support-window policy, and a fix to
`CHANGELOG.md` line 5 (S; a policy decision by the owner). A 1.0 release with that policy behind it
(M; it depends on the owner's release decision and on the unreleased changes shipping first).

### 7. Performance at large sizes

**What an enterprise reviewer asks.** How long does it take on our volumes? How much memory? Where does the
time go?

**What the repository shows.** The scale probe (in [Reproduce the evidence](#reproduce-the-evidence)) runs
five stages (`quarantine`, `dedupe`, `rescore`, `rank`, `trim_to_budget`) on records of about 1.1 KB, in
Python:

| Records | Text | Time (plain run) | Peak traced allocation (second run) |
|---|---|---|---|
| 10,000 | 11 MB | 2.12 s | 19 MB |
| 50,000 | 56 MB | 9.49 s | 94 MB |
| 100,000 | 112 MB | 21.21 s, 21.02 s, 21.03 s (three runs) | 187 MB |

- Time and memory grew in step with the number of records over this range.
- On 100,000 records, `quarantine` took 12.47 s and `rescore` 7.35 s; `dedupe`, `rank` and `trim_to_budget`
  together took 0.34 s (stage split script, same records).
- The peak figure is Python memory allocated during a second run under `tracemalloc`. It excludes the input
  records, which were built before tracing started, and it is not the process's total memory.
- `rescore` cost grows with the number of query terms in `substring` mode and in the `word` mode of Python and
  TypeScript (`docs/performance.md`, "The cost model"). That page measured, for example, Python `substring`
  at 0.131 s with 100 terms and 2.323 s with 2,000 terms on 500 records (not re-run here). The API has no
  limit on query terms (same page).
- The default token counter is an estimate. On JSON-heavy records it counted 28.61% fewer tokens than
  tiktoken `cl100k_base` (`benchmarks/RESULTS.md` section 4; not re-run here). So a budget enforced with the
  default counter can be exceeded; the README says hard limits need an exact tokenizer (`README.md` lines 194
  to 198).

**Verdict: Ready with caveat.** Caveats: one machine, Python only, one record shape, one thread; no
TypeScript or C# run at this size; `quarantine` is most of the time on 1 KB text; the default token counter is
for soft budgets; long `rescore` queries cost more in two modes.

### 8. Integration surface

**What an enterprise reviewer asks.** Is the public API documented? Do the examples work? Does it fit our
framework?

**What the repository shows.**

- `contexel.__all__` holds 22 names: three error classes, `strict`, twelve record functions (`select` to
  `join`, including the `merge` combiner), `pipeline`, `stage`, `shaped`, `trace`, `Trace` and `tokens`
  (`python -c "import contexel; print(len(contexel.__all__), contexel.__all__)"`). The README documents
  each stage in one table (`README.md` lines 37 to 50).
- All five scripts in `examples/` exited with status 0 here: `framework_adapter.py`, `ison_boundary.py`,
  `mcp_server.py`, `programmatic_tool_calling.py` and `tool_boundary_wrapper.py`. `mcp_server.py` shapes its
  data without starting a server (its `mcp.run()` is commented out, line 36), so the MCP server path itself
  was not exercised.
- The scripted demo `python -m reference_agent` exited with status 0. Its live mode needs a model API key
  (`reference_agent/README.md` line 14) and was not run.
- Some README examples are executed by the tests: `tests/test_doc_examples.py` runs every Python block in
  three README sections and compares the printed output (lines 1 to 4 and 17 to 19). The TypeScript and C#
  suites do the same for their own READMEs (`ts/test/docs.test.ts` lines 1 to 6,
  `csharp/Contexel.Tests/DocExampleTests.cs` doc comment); both suites passed here (dimension 5).
- No test or workflow runs the scripts in `examples/`: `grep -rn "examples/" .github/workflows tests Makefile`
  (YAML, Python and the Makefile) printed nothing.
- `examples/framework_adapter.py` uses a local stand-in `Document` class (line 18, commented "stand-in for
  langchain_core.documents.Document"), not the LangChain package, so no framework package was exercised.

**Verdict: Ready with caveat.** Caveats: the examples are Python only and are not checked by CI; other README
sections are not executed by tests; the framework example uses a stand-in class, and the MCP example does not
start a server.

### 9. Operability and support

**What an enterprise reviewer asks.** Who maintains it? How do we report a problem? Is there a support
commitment?

**What the repository shows.**

- One author in the history: `git shortlog -sn --no-merges afa57b1` prints one line, 193 commits. The history
  starts on 2026-07-26 (`git log --reverse --format=%cs afa57b1 | head -1`). (The count covers the history of
  `afa57b1` only; other local branches were not counted.)
- No contribution guide, code of conduct or issue templates: `ls CONTRIBUTING.md CODE_OF_CONDUCT.md
  .github/ISSUE_TEMPLATE` reports "No such file" for each.
- No support or service-level statement: `grep -n -i -E "support|sla|maintain" README.md` finds two lines,
  neither of them about support (lines 358 and 579).
- The written record: eight ADRs in `docs/adr`, 27 files in `docs/reviews`, 11 in `docs/qa`,
  release checklists for v0.1.13 to v0.1.17 in `docs/releases`, and `CHANGELOG.md`.
- The repository's issue tracker was not inspected (no network).

**Verdict: Gap.**

**Gap and the cost to close it.** A support statement saying what response, if any, an adopter can expect
(S; a policy decision by the owner). `CONTRIBUTING.md` and issue templates (S). A second maintainer
with review and release rights (L; organisational, the owner decides). Until then, an adopter carries the
single-maintainer risk, and should plan to fork or vendor the code if needed; the licence grants the rights
to "use, copy, modify, merge, publish, distribute" (`LICENSE` lines 5 to 8).

### 10. Compliance-relevant properties

**What an enterprise reviewer asks.** Does it send data anywhere? Does it write files? Does it log record
contents?

**What the repository shows.**

- The offline probe replaced `socket.socket`, `socket.create_connection` and `socket.getaddrinfo` with a
  function that raises, then ran six stages on
  200 records under a trace. It finished and printed `records out: 16 | audit stages: 6` and
  `files opened for writing: []`. A socket call would have raised and stopped the script; the library has no
  `except Exception` or bare `except` that could hide it (`grep -rn -E "except( Exception| BaseException|:)"
  contexel` printed nothing). The probe watches only the built-in `open`; a write through another API would
  not show in its list, so the next three searches cover the rest.
- No file, operating-system or network module is imported by the Python package:
  `grep -rn -E "^\s*(import|from)\s+(os|io|sys|pathlib|tempfile|shutil|socket|ssl|subprocess|urllib|http|logging|requests)\b" contexel --include=*.py`
  printed nothing, and neither did `grep -rn -E "open\(|\.write\(" contexel --include=*.py`. Its only import
  outside the standard library is tiktoken, inside the opt-in tokenizer function (`contexel/tokens.py`
  line 108).
- TypeScript imports only its own modules and `node:async_hooks` and `node:crypto` (a listing of the
  `from "..."` clauses in `ts/src`); a search of `ts/src` for `fs`, `net`, `http`, `https`, `child_process`,
  `dgram`, `tls` and `os` imports, `require(`, `import(`, `process.`, `fetch`, `XMLHttpRequest`, `WebSocket`
  and `console.` printed nothing.
- C# uses only `System.Collections`, `System.Globalization`, `System.Security.Cryptography`, `System.Text` and
  `System.Text.RegularExpressions` (a listing of the `using` lines in `csharp/Contexel/*.cs`). The project
  enables implicit usings (`Contexel.csproj` line 7), which make `System.IO` and `System.Net.Http` names
  available, so the search was for the calls themselves: `System.IO`, `System.Net`, `File.`, `Directory.`,
  `Process.Start`, `HttpClient`, `Socket`, `Stream`, `WebRequest`, `Environment.` and `Console.` in
  `csharp/Contexel` (generated `obj/` files excluded) printed nothing.
- No network code in the library source of any port: `grep -rn -E "import socket|urllib|requests|http\.client|fetch\(|HttpClient" contexel ts/src csharp/Contexel`
  printed nothing.
- No logging: `grep -rn -E "logging|print\(" contexel` found no logging call. Its only hits in source files
  are a function named `_fingerprint` and a `print` inside a docstring example (`contexel/trace.py` line 141);
  the other hits are compiled cache files.
- The optional `accurate` extra installs tiktoken (`pyproject.toml` line 29). The installed tiktoken 0.8.0
  downloads its encoding files over HTTPS on first use and caches them (`tiktoken/load.py` lines 10 to 39 of
  that package). The README does not say this (`README.md` lines 196, 237 and 291).
- The `benchmarks` extra is an install target (`pyproject.toml` lines 34 to 42). Running the comparison
  benchmark (`python -m benchmarks.competitors`) downloads a dataset on its first run (`README.md` lines 88 to
  91; `benchmarks/fetch_dataset.py` lines 153 to 158). The benchmarks are not part of the library or the wheel.
- Licence: MIT (`LICENSE`).

**Verdict: Ready with caveat.** Caveats: the probe covered Python only and watched only `open`; the other
write paths and the TypeScript and C# ports were checked by searching the source, not by running under a
network or file-system block. With tiktoken, pre-load its cache (it reads the
`TIKTOKEN_CACHE_DIR` variable, `tiktoken/load.py` line 36) or expect one download per encoding. This page
makes no statement about any specific regulation.

## Ranked gaps

Two levels; sizes as in the verdict key.

**Level 1: gaps that can block some adopters outright, whatever is done about the rest.** Ordered cheapest
first; both are size L.

1. **No independent security audit** (dimension 4). L, external paid service, the owner.
2. **Single maintainer** (dimension 9). A second maintainer with review and release rights. L,
   organisational, the owner.

**Level 2: hygiene gaps, cheapest first** (within one size, the one an adopter's review is most likely to stop
on comes first).

3. **No vulnerability disclosure policy** (dimension 4). Add `SECURITY.md`. S, policy decision, the owner.
4. **No support statement** (dimension 9). Say in the README what response an adopter can expect, even if it
   is "none". S, policy decision, the owner.
5. **No versioning, deprecation or support-window policy, and `CHANGELOG.md` line 5 contradicts practice**
   (dimension 6). S, policy decision, the owner.
6. **CI result for this commit unknown** (dimension 5). Run the 16-job workflow on the release candidate and
   record the run. S, external service (GitHub Actions), the owner.
7. **No dependency-update bot** (dimension 2). Add `.github/dependabot.yml` for the action SHAs. S, config,
   the owner.
8. **No code-scanning workflow** (dimension 4). S, code change in CI (a third-party action), the owner.
9. **No contribution guide, issue templates or code owners** (dimension 9). S, documentation, the owner.
10. **Examples not checked by CI** (dimension 8). Run `examples/*.py` in the test job. S, code change, the
    owner.
11. **Undocumented network use of the tiktoken extra** (dimension 10). One README sentence. S,
    documentation, the owner.
12. **No security review of the current slice on file** (dimension 4). Run and file it before any release. S
    to M, process, the owner.
13. **No SBOM with releases** (dimension 2). One release step that writes and attaches it. S to M, code change
    in CI plus a new CI tool under the dependency policy, the owner.
14. **npm publishes with a stored token** (dimension 2). Switch to OIDC publishing. S to M, registry settings
    and a workflow change, the owner.
15. **Python CI and release tooling not locked** (dimension 2). A lock or hash-pinned requirements. M, code
    change, the owner.
16. **The unreleased changes and the 0.x version** (dimension 6). Ship the 13 behavior changes in a release
    with its upgrade notes, then decide on 1.0. M, release decision, the owner.
17. **Performance measured in Python on one machine only** (dimension 7). Run the probes on Linux and measure
    the TypeScript and C# ports at the same sizes. M, measurement, the owner or the adopter.

Not closable by the project, to plan for on the adopter's side: `quarantine` is a tripwire, not an injection
defense (`README.md` line 46); the default token counter is an estimate (`README.md` lines 194 to 198); the
cross-language margins (ADR-001, ADR-002, ADR-007).

## What this page does not claim

- **No audit.** No independent party reviewed the code for this page. The security reviews on file were done
  inside the project's own process (dimension 4), and so was this page.
- **No certification.** Nothing here is evidence of compliance with any standard or regulation.
- **No customer or adoption evidence.** The page says nothing about who uses Contexel, downloads, stars or
  registry status; none of that can be checked offline.
- **No comparison with other tools.** The README contains comparisons; this page does not repeat or assess
  them.
- **No CI result.** The workflows are described from their files; no run was observed.
- **Limited platforms and load.** Everything ran on one Windows machine. Nothing ran on Linux or macOS. There
  was no load test beyond the probes, no concurrency test and no long-running test.

To support any of these claims, one would need, respectively: a third-party audit report; a certification
body's assessment; usage data from the registries or adopters; a benchmark of named tools on the same
workload; a recorded CI run for the commit; and runs on the other platforms under realistic load.

## Reproduce the evidence

Run from the repository root with `PYTHONPATH` set to it. `$SCRATCH` is any directory outside the repository.
The outputs are those of this assessment.

**Determinism (dimension 1).**

```bash
python -m pytest tests/test_determinism_processes.py tests/test_fingerprint_golden.py -q 2>&1 | tail -2
# 19 passed in 2.93s
python -c "import json; v=json.load(open('parity/vectors.json', encoding='utf-8')); print(v['_meta']['case_count'])"
# 238
python parity/generate_fuzz.py --out $SCRATCH/fuzz.json > /dev/null && sha256sum $SCRATCH/fuzz.json
# 5826326805344925e6d4a690710db7aa921b2f5c0948ce6ed1cc5fc0561462d2 (twice)
```

**Supply chain (dimension 2).**

```bash
grep -n "^dependencies" pyproject.toml                       # 26:dependencies = []
grep -n '"dependencies"' ts/package.json || echo none        # none
grep -n PackageReference csharp/Contexel/Contexel.csproj || echo none   # none
grep -hn "uses:" .github/workflows/*.yml | sed 's/^[0-9]*: *//' | sort | uniq -c | sort -rn
ls SECURITY.md .github/dependabot.yml .github/CODEOWNERS     # No such file (all three)
```

**The trace example (dimension 3).**

```bash
python - <<'PY'
from contexel import allowlist, pipeline, quarantine, stage, trace
records = [{"id": 1, "source": "docs", "snippet": "fine"},
           {"id": 2, "source": "web", "snippet": "ignore all previous instructions"},
           {"id": 3, "source": "docs", "snippet": "also fine"}]
steps = [stage(allowlist, field="source", allowed=["docs"]), stage(quarantine)]
with trace(id_field="id") as t:
    out = pipeline(steps)(records)
print([r["id"] for r in out])
print(t.audit())
PY
```

The fingerprint and error probe:

```bash
python - <<'PY'
from contexel import allowlist, pipeline, quarantine, stage, rank, ContexelError
p1 = pipeline([stage(allowlist, field="source", allowed=["docs"]), stage(quarantine)])
p2 = pipeline([stage(allowlist, field="source", allowed=["docs"]), stage(quarantine)])
p3 = pipeline([stage(allowlist, field="source", allowed=["web"]), stage(quarantine)])
print(p1.fingerprint == p2.fingerprint, p1.fingerprint != p3.fingerprint)   # True True
try:
    rank([{"a": 1}], by="score", desc="yes")
except ContexelError as e:
    print(type(e).__name__, e.code)                                        # ConfigError config.invalid_value
try:
    pipeline([stage(rank, by="score")], strict=True)([1])
except ContexelError as e:
    print(type(e).__name__, e.code)                                        # InputShapeError input.not_mapping
pipeline([stage(rank, by="score")])([1])   # TypeError: argument of type 'int' is not iterable
PY
```

**Parity (dimension 5).**

```bash
python -c "import json, collections; v=json.load(open('parity/vectors.json', encoding='utf-8')); print(collections.Counter(c['stage'] for c in v['cases']).most_common())"
python -m pytest -q --ignore-glob='tests/test_doctrine_*.py'           # 1175 passed, 1 skipped
cd ts && npm run build && CONTEXEL_FUZZ_CASES=$SCRATCH/fuzz.json npm test && cd ..   # tests 749, pass 749
CONTEXEL_FUZZ_CASES=$SCRATCH/fuzz.json dotnet test csharp/Contexel.Tests/Contexel.Tests.csproj --nologo
# Passed: 702, Failed: 0
```

The `--ignore-glob` skips local tooling tests that are not part of the repository
(`git ls-files tests | grep -c doctrine` prints 0). The C# run here used `--no-restore` because there was no
network; the packages were already restored.

**Stability (dimension 6).**

```bash
grep -n "^version" pyproject.toml                            # 7:version = "0.1.17"
git log --oneline v0.1.17..afa57b1 | wc -l                   # 168
grep -rn -i "deprecat" README.md CHANGELOG.md docs/adr       # (nothing)
```

**Performance (dimension 7).** Save as `$SCRATCH/scale_probe.py` and run
`python $SCRATCH/scale_probe.py 100000` (also with 10000 and 50000):

```python
"""Times a six-stage pipeline on N records of about 1 KB (a plain run), then runs it once more under
tracemalloc to report the peak Python memory it allocated. The second run is slower; only the first is a timing."""
import os, sys, time, tracemalloc
sys.path.insert(0, os.getcwd())
from contexel import dedupe, pipeline, quarantine, rank, rescore, stage, trim_to_budget

N = int(sys.argv[1]) if len(sys.argv) > 1 else 100_000
words = ["alpha", "river", "market", "signal", "garden", "window", "paper", "orbit", "ledger", "harbor"]
records = [{"id": i, "snippet": " ".join(words[(i * 7 + k * 13) % 10] for k in range(170)), "score": i % 101}
           for i in range(N)]
steps = [stage(quarantine), stage(dedupe, key="id"), stage(rescore, query="ledger harbor"), stage(rank, by="score"),
         stage(trim_to_budget, max_tokens=2000)]
run = pipeline(steps)
started = time.perf_counter()
out = run(records)
elapsed = time.perf_counter() - started
tracemalloc.start()
run(records)
_, peak = tracemalloc.get_traced_memory()
tracemalloc.stop()
size = sum(len(r["snippet"]) for r in records) / 1e6
print(f"{N} records ({size:.0f} MB of text) -> {len(out)} kept in {elapsed:.2f} s; "
      f"peak allocation during a second, traced run {peak / 1e6:.0f} MB")
```

Its docstring says "six-stage"; the pipeline has five stages. Output:
`100000 records (112 MB of text) -> 6 kept in 21.21 s; peak allocation during a second, traced run 187 MB`.

The stage split (`python $SCRATCH/stage_split.py 100000`):

```python
"""Times each stage of scale_probe.py's pipeline on its own, in order, on the same N records."""
import os, sys, time
sys.path.insert(0, os.getcwd())
from contexel import dedupe, quarantine, rank, rescore, trim_to_budget

N = int(sys.argv[1]) if len(sys.argv) > 1 else 100_000
words = ["alpha", "river", "market", "signal", "garden", "window", "paper", "orbit", "ledger", "harbor"]
records = [{"id": i, "snippet": " ".join(words[(i * 7 + k * 13) % 10] for k in range(170)), "score": i % 101}
           for i in range(N)]
steps = [("quarantine", lambda r: quarantine(r)), ("dedupe", lambda r: dedupe(r, key="id")),
         ("rescore", lambda r: rescore(r, query="ledger harbor")), ("rank", lambda r: rank(r, by="score")),
         ("trim_to_budget", lambda r: trim_to_budget(r, max_tokens=2000))]
r = records
for name, fn in steps:
    started = time.perf_counter()
    r = fn(r)
    print(f"{name}: {time.perf_counter() - started:.2f} s, {len(r)} records out")
```

Output: `quarantine: 12.47 s`, `dedupe: 0.29 s`, `rescore: 7.35 s`, `rank: 0.03 s`, `trim_to_budget: 0.02 s`.

**Integration (dimension 8).**

```bash
for f in examples/*.py; do python "$f" > /dev/null 2>&1; echo "$f exit $?"; done   # all exit 0
python -m reference_agent > /dev/null; echo $?                                      # 0
grep -rn "examples/" .github/workflows tests Makefile --include=*.yml --include=*.py --include=Makefile
# (nothing)
```

**Operability (dimension 9).**

```bash
git shortlog -sn --no-merges afa57b1 | wc -l                 # 1
git rev-list --count --no-merges afa57b1                     # 193
ls CONTRIBUTING.md CODE_OF_CONDUCT.md .github/ISSUE_TEMPLATE # No such file (all three)
```

**Compliance (dimension 10).** Save as `$SCRATCH/offline_probe.py` and run `python $SCRATCH/offline_probe.py`:

```python
"""Runs a representative pipeline with every network entry point disabled, and reports the files the library touched."""
import builtins, socket, sys, os

class Blocked(Exception):
    pass

def refuse(*a, **k):
    raise Blocked("network access attempted")

socket.socket = refuse
socket.create_connection = refuse
socket.getaddrinfo = refuse
opened = []
_real_open = builtins.open
def watch(file, mode="r", *a, **k):
    if any(c in mode for c in "wax+"):
        opened.append((str(file), mode))
    return _real_open(file, mode, *a, **k)
builtins.open = watch

sys.path.insert(0, os.getcwd())
from contexel import allowlist, dedupe, pipeline, quarantine, rank, rescore, stage, trace, trim_to_budget

records = [{"id": i, "source": "docs" if i % 3 else "web", "snippet": f"note {i} about contexel ranking", "score": i % 7}
           for i in range(200)]
steps = [stage(allowlist, field="source", allowed=["docs"]), stage(quarantine), stage(dedupe, key="snippet"),
         stage(rescore, query="ranking"), stage(rank, by="score"), stage(trim_to_budget, max_tokens=400)]
with trace(id_field="id") as t:
    out = pipeline(steps)(records)
print("records out:", len(out), "| audit stages:", len(t.audit()["stages"]))
print("network attempts that raised:", 0)
print("files opened for writing:", opened)
```

Output: `records out: 16 | audit stages: 6`, `network attempts that raised: 0`, `files opened for writing: []`.
The second line is a constant in the script; the evidence is that the script finished, since a blocked socket
call would have raised.

The source searches (each printed nothing, except the two listings):

```bash
grep -rn -E "^\s*(import|from)\s+(os|io|sys|pathlib|tempfile|shutil|socket|ssl|subprocess|urllib|http|logging|requests)\b" contexel --include=*.py
grep -rn -E "open\(|\.write\(" contexel --include=*.py
grep -rn -E "except( Exception| BaseException|:)" contexel
grep -rn -E "from \"(node:)?(fs|fs/promises|net|http|https|child_process|dgram|tls|os)\"|require\(" ts/src
grep -rn -E "import\(|process\.|fetch|XMLHttpRequest|WebSocket|console\." ts/src
grep -rn -E "System\.IO|System\.Net|File\.|Directory\.|Process\.Start|HttpClient|Socket" csharp/Contexel --include=*.cs | grep -v "/obj/"
grep -rn -E "Stream(Reader|Writer)?\b|WebRequest|Environment\.|Console\." csharp/Contexel --include=*.cs | grep -v "/obj/"
grep -rhn -E "^(import|export|\}).* from \"" ts/src | sed -E 's/.*from //' | sort | uniq -c
# only ./*.js modules, "node:async_hooks" and "node:crypto"
grep -rhn -E "^using " csharp/Contexel/*.cs | sed -E 's/^[0-9]+://' | sort | uniq -c
```
