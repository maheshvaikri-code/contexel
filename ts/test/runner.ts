/**
 * The data-driven case runner (ADR-007): replays every case in vectors.json
 * `cases` through one adapter per stage. Kept in a module of its own so its
 * own rules (unknown keys, unknown arguments, expect_error) are testable.
 */
import assert from "node:assert/strict";

import { stem } from "../src/stem.js";
import {
  ContexelError,
  allowlist,
  asRecords,
  dedupe,
  join,
  merge,
  pipeline,
  quarantine,
  rank,
  rescore,
  select,
  shaped,
  split,
  stage,
  strict,
  trace,
  trimToBudget,
  truncateField,
  type Records,
  type StageFn,
} from "../src/index.js";

/** Vectors are UTF-8 JSON, which cannot carry a lone UTF-16 surrogate, so the generator writes a string
 * that holds one as `{"$utf16": [code units]}` (ADR-007). Turn every such object, at any depth, back into
 * the string; everything else is returned unchanged. */
export const UTF16_KEY = "$utf16";
export function decodeUtf16(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeUtf16);
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 1 && entries[0][0] === UTF16_KEY) {
      const units = entries[0][1];
      assert.ok(
        Array.isArray(units) && units.every((u) => Number.isInteger(u) && u >= 0 && u <= 0xffff),
        `${UTF16_KEY} must hold a list of UTF-16 code units`
      );
      return (units as number[]).map((u) => String.fromCharCode(u)).join("");
    }
    return Object.fromEntries(entries.map(([k, v]) => [k, decodeUtf16(v)]));
  }
  return value;
}

export type Args = Record<string, unknown>;
export interface Spec {
  stage: string;
  args: Args;
}
export interface Case extends Spec {
  id: string;
  input: unknown;
  expect?: unknown;
  expect_error?: { code: string };
  strict?: boolean;
}

export const ALLOWED_KEYS = new Set([
  "id",
  "stage",
  "args",
  "input",
  "expect",
  "expect_error",
  "strict",
]);

// Python snake_case argument names -> TypeScript camelCase option names.
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
function toOptions(args: Args): Args {
  return Object.fromEntries(Object.entries(args).map(([k, v]) => [camel(k), v]));
}

// One adapter per record stage: every TS stage has the shape (records, options).
type RecordStage = (records: Records, options: never) => Records;
export const RECORD_STAGES: Record<string, RecordStage> = {
  select,
  dedupe,
  allowlist,
  quarantine,
  rescore,
  rank,
  truncate_field: truncateField,
  trim_to_budget: trimToBudget,
  split,
};

/** The argument names a JSON case may use, per stage kind (snake_case, as in
 * the JSON). A typo'd name must fail loudly: it must never be silently ignored
 * or defaulted (callable-valued arguments, such as a tokenizer, are not JSON
 * and are not listed). */
export const ARG_NAMES: Record<string, readonly string[]> = {
  select: ["fields"],
  dedupe: ["key"],
  allowlist: ["field", "allowed"],
  quarantine: ["fields", "patterns", "action", "into", "replace_patterns", "normalize"],
  rescore: ["query", "fields", "into", "proximity", "match", "normalize"],
  rank: ["by", "desc"],
  truncate_field: ["field", "max_tokens", "suffix"],
  trim_to_budget: ["max_tokens", "min_records"],
  split: ["field", "by", "size", "into"],
  stem: [],
  as_records: ["field"],
  join: ["field", "sep"],
  text_pipeline: ["stages", "field", "sep"],
  merge: ["schema", "dedupe_key"],
  pipeline: ["stages"],
  shaped: ["stages"],
  trace_report: ["stages", "id_field"],
  trace_dropped_ids: ["stages", "id_field"],
};

const SPEC_KEYS = new Set(["stage", "args"]);

/** Throw unless `spec` is a known stage kind whose arguments are all known —
 * and, for pipeline/shaped/text_pipeline/trace_report/trace_dropped_ids, so is
 * every nested stage spec. */
export function validateSpec(spec: Spec, where: string): void {
  assert.ok(
    Object.hasOwn(ARG_NAMES, spec.stage),
    `${where}: unknown stage ${JSON.stringify(spec.stage)}`
  );
  const known = ARG_NAMES[spec.stage];
  for (const name of Object.keys(spec.args ?? {})) {
    assert.ok(
      known.includes(name),
      `${where}: unknown argument ${JSON.stringify(name)} for stage ${spec.stage}`
    );
  }
  const nested = (spec.args as Args | undefined)?.stages;
  if (nested !== undefined) {
    assert.ok(Array.isArray(nested), `${where}: args.stages must be a list`);
    (nested as Spec[]).forEach((s, i) => {
      for (const key of Object.keys(s)) {
        assert.ok(SPEC_KEYS.has(key), `${where}.stages[${i}]: unsupported key ${key}`);
      }
      assert.ok(
        Object.hasOwn(RECORD_STAGES, s.stage),
        `${where}.stages[${i}]: unknown stage ${JSON.stringify(s.stage)}`
      );
      validateSpec(s, `${where}.stages[${i}]`);
    });
  }
}

function bind(spec: Spec): StageFn {
  assert.ok(Object.hasOwn(RECORD_STAGES, spec.stage), `unknown stage ${spec.stage}`);
  return stage(RECORD_STAGES[spec.stage] as never, toOptions(spec.args) as never);
}
const build = (specs: Spec[]): StageFn => pipeline(specs.map(bind));

function execute(c: Case, fixture: Records): unknown {
  // a null input reaches the stage as null, a null item as a null item
  const input = c.input === "$fixture" ? fixture : c.input;
  const records = input as Records;
  if (Object.hasOwn(RECORD_STAGES, c.stage)) {
    return RECORD_STAGES[c.stage](records, toOptions(c.args) as never);
  }
  const stages = c.args.stages as Spec[];
  switch (c.stage) {
    case "merge":
      return merge(input as Records[], toOptions(c.args));
    case "stem":
      // the frozen stemmer, one pair per word (input = words, expect = stems)
      return (input as string[]).map(stem);
    case "as_records":
      return asRecords(input, toOptions(c.args));
    case "join":
      return join(records, toOptions(c.args));
    case "text_pipeline": {
      // raw payload -> asRecords -> the stages -> join, the shape of a README example
      const field = (c.args.field as string | undefined) ?? "text";
      const sep = (c.args.sep as string | undefined) ?? "";
      return join(build(stages)(asRecords(input, { field })), { field, sep });
    }
    case "pipeline":
      return build(stages)(records);
    case "shaped":
      return shaped(build(stages))(() => records)();
    case "trace_report": {
      const [, tr] = trace({ idField: (c.args.id_field as string) ?? undefined }, () =>
        build(stages)(records)
      );
      return tr.report();
    }
    case "trace_dropped_ids": {
      // without an id field nothing is attributed, so every expectation of
      // empty lists would pass vacuously: refuse the case instead
      const idField = c.args.id_field;
      if (typeof idField !== "string" || idField === "") {
        throw new Error(`case ${c.id}: trace_dropped_ids needs a non-empty string id_field`);
      }
      const [, tr] = trace({ idField }, () =>
        build(stages)(records)
      );
      return (tr.audit().stages as { dropped_ids: unknown[] }[]).map((e) => e.dropped_ids);
    }
    default:
      throw new Error(`unknown case kind ${c.stage}`);
  }
}

/** Run one case (inside strict mode when it says so). Validates the case's
 * keys and arguments first. Returns the output, or throws what the stage threw. */
export function runCase(c: Case, fixture: Records): unknown {
  for (const key of Object.keys(c)) {
    assert.ok(ALLOWED_KEYS.has(key), `case ${c.id} has unsupported key ${key}`);
  }
  if (Object.hasOwn(c, "strict")) {
    assert.strictEqual(typeof c.strict, "boolean", `case ${c.id}: strict must be a boolean`);
  }
  validateSpec(c, `case ${c.id}`);
  return c.strict ? strict(() => execute(c, fixture)) : execute(c, fixture);
}

/** Assert the case's outcome: `expect` equals the output, or `expect_error`
 * names the code of the contexel error the call must throw. Any other
 * exception, or no exception, fails. */
export function checkCase(c: Case, fixture: Records): void {
  const hasExpect = "expect" in c;
  const hasError = "expect_error" in c;
  assert.ok(hasExpect !== hasError, `case ${c.id} needs exactly one of expect / expect_error`);
  if (!hasError) {
    assert.deepStrictEqual(runCase(c, fixture), c.expect);
    return;
  }
  let outcome: { threw: false; value: unknown } | { threw: true; error: unknown };
  try {
    outcome = { threw: false, value: runCase(c, fixture) };
  } catch (error) {
    outcome = { threw: true, error };
  }
  assert.ok(outcome.threw, `case ${c.id} should throw ${c.expect_error?.code}, but returned`);
  const error = (outcome as { error: unknown }).error;
  assert.ok(
    error instanceof ContexelError,
    `case ${c.id} threw a non-contexel error: ${String(error)}`
  );
  assert.strictEqual(error.code, c.expect_error?.code, `case ${c.id}: wrong error code`);
}
