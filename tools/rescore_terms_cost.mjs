// What `rescore` costs as the query grows, TypeScript port (docs/performance.md).
// Times the workload written by `python tools/rescore_terms_cost.py --write work.json`.
//
//     cd ts && npm run build && cd ..
//     node tools/rescore_terms_cost.mjs work.json
import { readFileSync } from "node:fs";
import { rescore } from "../ts/dist/index.js";

const path = process.argv[2];
if (!path) {
  console.error("usage: node tools/rescore_terms_cost.mjs <workload.json>");
  process.exit(2);
}
const workload = JSON.parse(readFileSync(path, "utf-8"));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const counts = Object.keys(workload.queries);
const lines = [
  `| match | ${counts.map((c) => `${c} terms`).join(" | ")} |`,
  `|---|${"---|".repeat(counts.length)}`,
];
for (const mode of workload.modes) {
  const cells = [];
  for (const count of counts) {
    const run = () => rescore(workload.records, { query: workload.queries[count], match: mode });
    run(); // warm-up
    const times = [];
    for (let i = 0; i < workload.repeats; i++) {
      const started = process.hrtime.bigint();
      run();
      times.push(Number(process.hrtime.bigint() - started) / 1e9);
    }
    cells.push(`${median(times).toFixed(3)} s`);
  }
  lines.push(`| ${mode} | ${cells.join(" | ")} |`);
}
console.log(`${workload.records.length} records, median of ${workload.repeats} runs, Node ${process.version}`);
console.log(lines.join("\n"));
