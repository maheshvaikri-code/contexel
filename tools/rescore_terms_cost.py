"""What `rescore` costs as the query grows (docs/performance.md).

The cost of `rescore` in `match="substring"` and in Python's `match="word"` is the number of query terms
times the length of the text: every term is searched for in every record. This script builds one
deterministic workload and times the Python port on it; `tools/rescore_terms_cost.mjs` times the
TypeScript port on the same file, and docs/performance.md shows the C# harness. Nothing here is a
benchmark of record: the numbers depend on the machine, so compare ratios, not seconds.

    python tools/rescore_terms_cost.py                       # build the workload, time Python
    python tools/rescore_terms_cost.py --write work.json     # also save the workload for the other ports
    python tools/rescore_terms_cost.py --workload work.json  # time Python on a saved workload

The workload uses only `random.random()`, the one generator method Python keeps stable, so a seed gives
the same records and queries on every Python and operating system.
"""
from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
from typing import Any, Dict, List

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from contexel import rescore  # noqa: E402

SEED = 20261201
VOCABULARY = 5000
RECORDS = 500
WORDS_PER_RECORD = 200
TERM_COUNTS = (5, 20, 100, 500, 2000)
MODES = ("word", "substring", "stem")
REPEATS = 5


def build_workload(seed: int = SEED, records: int = RECORDS, words: int = WORDS_PER_RECORD,
                   term_counts: tuple = TERM_COUNTS) -> Dict[str, Any]:
    """Records of `words` random words each, and one query per term count (distinct words)."""
    import random

    rng = random.Random(seed)
    vocabulary = [f"w{i}x" for i in range(VOCABULARY)]
    rows = [{"id": i, "snippet": " ".join(vocabulary[int(rng.random() * VOCABULARY)]
                                          for _ in range(words))} for i in range(records)]
    queries: Dict[str, str] = {}
    for count in term_counts:
        pool = list(vocabulary)
        picked: List[str] = []
        for _ in range(count):  # a partial Fisher-Yates shuffle: distinct words, only random.random()
            j = int(rng.random() * len(pool))
            picked.append(pool.pop(j))
        queries[str(count)] = " ".join(picked)
    return {"seed": seed, "modes": list(MODES), "repeats": REPEATS, "records": rows, "queries": queries}


def measure(workload: Dict[str, Any]) -> Dict[str, Dict[str, float]]:
    """Median seconds of `rescore` per mode and per term count (one warm-up run first)."""
    out: Dict[str, Dict[str, float]] = {}
    for mode in workload["modes"]:
        out[mode] = {}
        for count, query in workload["queries"].items():
            rescore(workload["records"], query, match=mode)
            times = []
            for _ in range(workload["repeats"]):
                started = time.perf_counter()
                rescore(workload["records"], query, match=mode)
                times.append(time.perf_counter() - started)
            out[mode][count] = statistics.median(times)
    return out


def render(results: Dict[str, Dict[str, float]], workload: Dict[str, Any]) -> str:
    counts = list(workload["queries"])
    lines = ["| match | " + " | ".join(f"{c} terms" for c in counts) + " |",
             "|---|" + "---|" * len(counts)]
    for mode, row in results.items():
        lines.append(f"| {mode} | " + " | ".join(f"{row[c]:.3f} s" for c in counts) + " |")
    return "\n".join(lines)


def main(argv: List[str] = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--write", metavar="PATH", help="save the workload as JSON for the other ports")
    parser.add_argument("--workload", metavar="PATH", help="time a saved workload instead of building one")
    args = parser.parse_args(argv)
    if args.workload:
        with open(args.workload, encoding="utf-8") as fh:
            workload = json.load(fh)
    else:
        workload = build_workload()
    if args.write:
        with open(args.write, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(workload, fh, separators=(",", ":"))
    print(f"{len(workload['records'])} records, {WORDS_PER_RECORD} words each, "
          f"median of {workload['repeats']} runs, Python {sys.version.split()[0]}")
    print(render(measure(workload), workload))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
