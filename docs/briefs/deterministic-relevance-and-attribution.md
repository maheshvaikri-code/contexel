# Project/Task Brief — Deterministic relevance and attribution
<!-- G0 artifact. Separate from the four-sub-project "context excellence" programme;
     see Open question 1 for where it sits in the order. -->

**Date:** 2026-12-13 · **Class:** L (new public API and a changed audit record, in
three language ports held to shared vectors) · **Requested by:** human ("are those
limits overcome-able by adding special features", then "write the brief for step 2")

## Problem

Three limits that people hit when they put contexel in front of an agent, each
real today and each fixable without a model call:

1. **Relevance ignores the caller's own vocabulary.** `rescore` is lexical, with
   an optional English suffix stemmer. A caller who knows that "auth",
   "authentication" and "login" mean the same thing in their codebase has no way
   to say so. A record that says "authentication" scores 0 for the query
   "auth", and a budget trim then cuts it. The README says synonyms are
   "invisible either way".
2. **Long fields are cut by position, not by relevance.** `truncate_field` keeps
   the first N tokens. A 5,000-character page whose one relevant sentence is near
   the end loses exactly that sentence. `split` can cut text by lines,
   paragraphs or fixed size, but not by sentence, so prose has no relevance-aware
   cut that keeps the original wording.
3. **The audit cannot say whether two runs saw the same input.** `t.audit()` names
   the policy (fingerprint) and what each stage dropped. When the same policy
   produces different contexts on two days, the audit cannot separate "the policy
   changed" from "the batch it was given changed". contexel pins the shaping, not
   the inputs; today it gives no evidence of the second half.

Who hurts: agent authors whose domain vocabulary or long documents defeat the
lexical scorer; reviewers and auditors who must explain an unexpected context.
Why now: the use-cases page names all three as limits; each can be reduced
without breaking the invariants the project sells (zero dependencies, no model
calls, byte-identical output, one result in Python, TypeScript and C#).

## Scope

### In (three workstreams; the slices are proposed at G2)

**A. Caller-supplied query aliases for `rescore`.** The caller passes a table that
says which terms count as the same. contexel ships no dictionary. The mechanism
(a parameter on `rescore`, a new `match` name, or a separate query-expansion
helper) is a G1 decision; the problem is the requirement.

**B. A relevance-aware, wording-preserving cut for long text.** Sentence-level
chunks, ranked and trimmed with the existing stages, keeping the surviving
sentences in their original order and their offsets into the original field. The
mechanism (a `by="sentences"` mode for `split` plus a documented recipe, or a
dedicated stage) is a G1 decision.

**C. An input fingerprint in the audit record.** `t.audit()` reports a digest of
the batch that entered the traced run, next to the existing policy fingerprint,
so two audits can be compared: same policy and same input digest should give the
same output; same policy and different digest explains the difference.

- **Non-goals:**
  - Any model call, embedding, or network use. The model-backed stages
    (semantic rerank, summarize, semantic dedupe) stay out; the README calls them
    "deliberately out of scope".
  - A bundled synonym dictionary or any shipped word list.
  - Other-language stemming or a lemmatizer. The stemmer is frozen (ADR-006).
  - Paraphrasing or rewriting text. Extraction keeps the original characters.
  - A memory layer or any state between calls.
  - Any claim that these features make `quarantine` a security boundary.
  - A version bump, a tag or a publish. Work accumulates under `[Unreleased]`.
  - Changing the output of any existing call that does not use the new
    parameters.
- Deferred (ideas parked during intake):
  - A cross-language canonical policy fingerprint (ADR-008 roadmap). Workstream C
    must not depend on it.
  - Per-record or per-field weights in `rescore`.
  - Trust marks on records (provenance tiers).
  - A shipped starter alias table for common programming terms (see Open
    question 3).
  - Model-backed stages as a separate, opt-in package.

## Acceptance criteria (numbered, testable)

Each criterion names an observable result. G2 maps every one to a named test; G5
verifies against that map.

### Workstream C — input fingerprint

1. Given a pipeline and a batch, when it runs twice under a trace that asks for
   the digest and `t.audit()` is read after each run, then the input digest is
   identical in both;
   when one field of one record differs, then the digest differs and `policies`
   is unchanged.
2. Given an empty batch, or a trace in which no stage ran, when `t.audit()` is
   called, then it returns without error and the digest has a documented value.
3. Given a run whose trace does not ask for the digest, when its audit is compared
   with today's, then it is byte-identical: no new key, no changed value. When the
   digest is asked for, every existing key and value is still unchanged and the
   only difference is the added digest.
4. Given the same batch, when run under different `PYTHONHASHSEED` values, then
   the digest is identical; given a batch inside the parity envelope, when run in
   the TypeScript and C# ports, then the digest equals Python's.
5. Given no open `trace()`, when a pipeline runs, then no hashing happens and
   the existing "inactive tracing" cost benchmark is unchanged.
6. Given a batch that contains sensitive text, when the audit is serialized, then
   the record content does not appear in it; only a fixed-length digest does.

### Workstream A — query aliases

7. Given records where only record R contains "authentication", the query "auth"
   and an alias table that maps "auth" to "authentication", when `rescore` runs,
   then R's score is greater than 0 and `rank` puts R above the records that
   match neither term; with no table, the same input gives R a score of 0.
8. Given no alias argument, when any existing vector or example runs, then the
   output is byte-identical to today's.
9. Given an alias table combined with `match="stem"`, `normalize="nfc"` and
   `proximity=True`, when `rescore` runs, then the behavior is the one documented
   in the ADR and pinned by shared vectors.
10. Given two pipelines that differ only in their alias table, then their policy
    fingerprints differ; given a table mutated after `stage()` was called, then
    the stage still behaves as it did when built (the ADR-008 snapshot rule).
11. Given a table that is not a mapping, has a non-string or empty-string term,
    or exceeds the documented size cap, when `rescore` is configured, then it
    raises `ConfigError` naming the stage and parameter, in every port.
12. Given a table with cycles or self-references (a to b, b to a; a to a) and the
    same table built in a different insertion order, when `rescore` runs, then it
    terminates and the scores are identical.
13. Given a table at the size cap, when `rescore` runs on the scenario in
    `docs/performance.md`, then the time stays within the bound recorded there.
    (`docs/performance.md` shows `rescore` cost grows with the number of distinct
    query terms, and an alias table adds terms.)

### Workstream B — relevance-aware cut

14. Given a record whose `text` is at least 5,000 characters and whose only
    relevant sentence is in the last 200 characters, when the new flow runs under
    a budget smaller than the field, then the kept text contains that sentence;
    `truncate_field` on the same input with the same budget does not.
15. Given the kept sentences, when they are joined, then they appear in their
    original order, each exactly as in the original (no character changed), and
    each carries its start and end offset into the original field.
16. Given text containing `.`, `?`, `!`, an ellipsis, a decimal such as `3.14`, an
    abbreviation such as `e.g.`, CRLF line ends, a CJK full stop, no terminator at
    all, an empty string, whitespace only, and a lone surrogate, when it is split
    into sentences, then the result is the one the documented rule gives, and it
    is identical in Python, TypeScript and C# (shared vectors).
17. Given a budget, when the flow finishes, then the kept text's token count does
    not exceed it under the active counter; given a single sentence longer than the
    budget, then the behavior (keep, truncate, or drop) is the documented one.
18. Given a field of 1 MB, when the flow runs, then a measured time and peak
    memory figure is recorded in `docs/performance.md`, produced by a committed
    script. (Earlier slices found memory problems that no timing test showed.)

### Cross-cutting

19. Given the new vectors, when the Python, TypeScript and C# suites run, then all
    pass the same cases; and the differential fuzz, widened to the new
    parameters, shows zero divergences over the same number of seeds used in
    Slice 9.
20. Given a misconfigured new parameter, when it is used in strict or default mode,
    then the typed error code is the one pinned in the vectors (ADR-003).
21. Given the README, the stage reference (`site/stages.html`), the TypeScript and
    C# READMEs and `CHANGELOG.md` `[Unreleased]`, then each documents the new
    surface, every example in them runs, and the documentation states what the
    features do not do (not semantic, no bundled dictionary, English-only sentence
    rule if so).
22. Given any published claim that these features improve recall or relevance,
    then a committed, re-runnable measurement backs it; if none exists, the
    documents make no such claim.

## Constraints

- Zero runtime dependencies in all three ports; no network or file access in
  library code; no model calls. Python 3.9 to 3.13; the existing Linux, macOS and
  Windows CI matrix.
- Python is canon. A feature is not done until TypeScript and C# pass the same
  vectors; the shared vector format and fuzz corpus (ADR-007) are the means.
- Precedent from the stemmer (ADR-006): once released, a matching or splitting
  rule is frozen. A later improvement ships under a new name, never by editing
  the rule. G1 must decide the rule carefully for that reason.
- Audit keys are a public contract (ADR-008). Additions only.
- The Slice 9 gate set applies: per-task review, whole-branch review, QA mutation
  run, security review with a ship veto, a differential fuzz run.

## Assumptions (chosen defaults — correct me if wrong)

- Python first; the ports follow in the same release, not later.
- The alias table is supplied by the caller per call or per stage. contexel ships
  no word list, because a bundled list is data to maintain and carries a language
  bias.
- Sentence splitting is English-style punctuation plus the CJK full stop, with
  known misses (abbreviations, URLs) documented rather than hidden.
- The input digest is SHA-256 over the canonical serialization the library already
  uses for token accounting, truncated or full as G1 decides.
- Slicing, proposed here and settled at G2: C first (smallest and additive, with
  no scoring change), then A, then B.
- Existing default behavior is byte-identical (the Hybrid compatibility rule from
  the hardening programme).

## Open questions (answered 2026-12-13, all three by taking the default)

1. **Order.** Should this work start after 0.2.0 ships, or before? The release
   decision is still open, and these features add public API that would otherwise
   join the 0.2.0 changelog. Default if you do not choose: after 0.2.0.
   **Answer: after 0.2.0.** No design or code lands before the 0.2.0 release
   decision; G1 may start, but nothing is built into 0.2.0.
2. **Audit privacy.** A digest of a low-entropy batch can be guessed by brute
   force. Should the input digest be on whenever a trace is open, or opt-in
   (for example `trace(input_digest=True)`)? Default if you do not choose: opt-in,
   so the existing audit is unchanged.
   **Answer: opt-in.** The existing audit stays byte-identical unless the caller
   asks for the digest. The exact switch is a G1 decision.
3. **Starter alias table.** Do you want contexel to ship none (assumed), or an
   optional, clearly separate table of common programming terms later?
   **Answer: none.** The starter table stays in Deferred.

Decisions this brief leaves to G1 (not blocking intake): how alias hits are
weighted against the original term and whether they count as one term for
IDF; where the alias table lives in the API; whether extraction is a mode of
`split` or its own stage; the exact sentence rule; what the digest covers when
one trace spans several pipelines; whether the digest is portable across ports
or documented as language-local like the policy fingerprint.

**Human confirmed:** yes · 2026-12-13, as written, with the default for each of the three open questions
