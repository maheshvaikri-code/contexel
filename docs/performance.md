# What `rescore` costs as the query grows

`rescore` is the one stage whose cost depends on the query as well as on the records. This page says how, with
numbers from all three ports measured on the same inputs, and how to measure it again. The other stages and the
published end-to-end timings are in [`benchmarks/RESULTS.md`](../benchmarks/RESULTS.md).

## The cost model

In `match="substring"` and in the `word` mode of Python and TypeScript, `rescore` looks for every query term in
every record, so the work grows with the number of distinct query terms times the length of the text, and with
the number of records. In `match="stem"` and in the `word` mode of C#, it reads each record once and looks each
word up among the terms, so the terms add little.

- **`match="substring"`** counts each term in each record in all three ports: time grows in step with the number
  of terms.
- **`match="word"`** grows with the number of terms in Python and TypeScript (the terms are one alternation that
  the regex engine tries at each word) and hardly at all in C#, which reads each record once and looks each word
  up.
- **`match="stem"`** is nearly flat in all three ports: each record is read once, and each word is stemmed and
  looked up.

It is a product, not a blow-up: doubling the terms doubles the substring time. In the measurement below, 5 to
100 terms cost from 3 ms to about 0.18 s for 500 records, depending on mode and port; in `stem` mode the cost is
mostly fixed (Python about 0.16 to 0.18 s from 5 to 100 terms), because every word of every record is stemmed
whatever the query. There is no limit on the number of terms in the API.

## Measured numbers

500 records of about 1.4 KB each (200 words from a 5,000-word vocabulary), one query per column with that many
distinct terms, median of 5 runs after one warm-up. One Windows 11 development machine; Python 3.12.7, Node
24.18.0, .NET 8.0.10 (Release build). The seconds depend on the machine and vary between runs; the shapes are
what to read.

The query terms are drawn from the same 5,000-word vocabulary as the record text, so the share of the 100,000
text words that are query terms grows with the query: 0.09 percent at 5 terms, 2 percent at 100 and 40 percent
at 2,000 (counted on the generated workload), and recording those hits is part of the time. Every record that
matches at least two terms also loops once over all the terms to look for proximity, in every mode.

**Python**

| match | 5 terms | 20 terms | 100 terms | 500 terms | 2000 terms |
|---|---|---|---|---|---|
| word | 0.040 s | 0.043 s | 0.093 s | 0.323 s | 1.362 s |
| substring | 0.009 s | 0.030 s | 0.131 s | 0.611 s | 2.323 s |
| stem | 0.160 s | 0.181 s | 0.176 s | 0.206 s | 0.301 s |

**TypeScript**

| match | 5 terms | 20 terms | 100 terms | 500 terms | 2000 terms |
|---|---|---|---|---|---|
| word | 0.003 s | 0.005 s | 0.007 s | 0.029 s | 0.098 s |
| substring | 0.009 s | 0.032 s | 0.137 s | 0.636 s | 2.513 s |
| stem | 0.020 s | 0.027 s | 0.028 s | 0.042 s | 0.086 s |

**C#**

| match | 5 terms | 20 terms | 100 terms | 500 terms | 2000 terms |
|---|---|---|---|---|---|
| word | 0.025 s | 0.025 s | 0.030 s | 0.035 s | 0.062 s |
| substring | 0.010 s | 0.025 s | 0.074 s | 0.307 s | 1.135 s |
| stem | 0.023 s | 0.022 s | 0.026 s | 0.032 s | 0.069 s |

From 100 to 2,000 terms (20 times as many) the substring time grows about 15 to 24 times in every port, the word
time of Python and TypeScript about 9 to 15 times, C#'s word time about 2 times, and the stem time about 1.5 to 4
times (Python as low as 1.6, TypeScript as high as 3.7). These ranges cover the table above and repeat runs of the
same workload, and the ratios move between runs: the TypeScript word time at 100 terms is only about 7 ms, so a
rounding of 0.0005 s alone moves its ratio between about 13 and 15. The seconds and the ratios come from one
machine; the shapes are what to read: substring in step with the terms, word in Python and TypeScript growing
roughly ten-fold or more over this range, and C# word and every stem mode nearly flat.

## What to do with it

- Keep a query to the terms that matter. Up to 100 terms every cell above stays at or under about 0.18 s;
  thousands make `substring` and Python `word` visibly slower, and Contexel will not stop you.
- `match="stem"` stays flat as the query grows, but it matches stems (ADR-006), so it gives different results,
  not the same results faster.
- If the query comes from a user or a model and its size is not under your control, cap it before the call.

## Measure it again

```
python tools/rescore_terms_cost.py --write work.json     # builds the workload, times Python
cd ts && npm run build && cd ..
node tools/rescore_terms_cost.mjs work.json              # times TypeScript on the same file
```

The workload is deterministic (seed 20261201, only `random.random()`), so the three ports read identical
records and queries. For C#, time `Stages.Rescore` on the same file with a throwaway console project that
references `csharp/Contexel/Contexel.csproj`:

```csharp
using System.Diagnostics;
using System.Text.Json;
using Contexel;
using Records = System.Collections.Generic.List<System.Collections.Generic.Dictionary<string, object?>>;

using var doc = JsonDocument.Parse(File.ReadAllText(args[0]));
var root = doc.RootElement;
var records = new Records();
foreach (var r in root.GetProperty("records").EnumerateArray())
    records.Add(new() { ["id"] = r.GetProperty("id").GetInt64(), ["snippet"] = r.GetProperty("snippet").GetString() });
var queries = root.GetProperty("queries").EnumerateObject().Select(p => (p.Name, p.Value.GetString()!)).ToList();
int repeats = root.GetProperty("repeats").GetInt32();
foreach (var mode in root.GetProperty("modes").EnumerateArray().Select(m => m.GetString()!))
{
    var cells = new List<string>();
    foreach (var (name, query) in queries)
    {
        Stages.Rescore(records, query, match: mode);              // warm-up
        var times = new List<double>();
        for (int i = 0; i < repeats; i++)
        {
            var sw = Stopwatch.StartNew();
            Stages.Rescore(records, query, match: mode);
            times.Add(sw.Elapsed.TotalSeconds);
        }
        times.Sort();
        cells.Add($"{times[times.Count / 2]:F3} s");
    }
    Console.WriteLine($"| {mode} | " + string.Join(" | ", cells) + " |");
}
```

Run it with `dotnet run -c Release -- work.json`.
