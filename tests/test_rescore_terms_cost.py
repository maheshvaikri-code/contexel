"""tools/rescore_terms_cost.py (docs/performance.md): the workload is deterministic across machines and the
measurement has the shape the page documents. The timings themselves are not asserted."""
import hashlib
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import rescore_terms_cost as cost  # noqa: E402


def _digest(workload):
    return hashlib.sha256(json.dumps(workload, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def test_the_workload_is_the_same_on_every_machine():
    first = cost.build_workload()
    assert _digest(first) == "8c5b382af97497c408a585c937e99c0f829b5ea5fab477f896b7f6274014b999"
    assert _digest(cost.build_workload()) == _digest(first)
    assert _digest(cost.build_workload(seed=1)) != _digest(first)


def test_the_workload_has_the_documented_shape():
    work = cost.build_workload()
    assert len(work["records"]) == 500
    assert list(work["queries"]) == ["5", "20", "100", "500", "2000"]
    for count, query in work["queries"].items():
        terms = query.split()
        assert len(terms) == int(count) and len(set(terms)) == len(terms)
    assert work["modes"] == ["word", "substring", "stem"]


def test_measure_returns_a_time_for_every_mode_and_term_count():
    work = cost.build_workload(records=5, words=10, term_counts=(2, 4))
    work["repeats"] = 1
    results = cost.measure(work)
    assert list(results) == ["word", "substring", "stem"]
    assert all(list(row) == ["2", "4"] and all(t >= 0 for t in row.values()) for row in results.values())
    table = cost.render(results, work).splitlines()
    assert table[0] == "| match | 2 terms | 4 terms |" and len(table) == 5
