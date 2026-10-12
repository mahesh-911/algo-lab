# Algorithm Laboratory

Implement, run, step through, inspect and benchmark algorithms. MVP: sorting.

## Run it

    npm install
    npm run dev        # http://localhost:5173
    npm test           # 92 correctness tests
    npm run build      # typecheck + production build

Stack: Vite, React 18, TypeScript (strict), Canvas 2D, Web Worker, Vitest, fast-check. Nothing else.

## Using your own numbers

Open the **Custom input** tab and paste numbers in any common format: `5 3 8 1`, `5,3,8,1`,
`[5, 3, 8, 1]`, or one per line (e.g. a column copied from Excel). Negatives, decimals and `1e3`
work. For big arrays use **Load from file…** (.txt/.csv/.json, up to 5,000,000 numbers).
Then pick "Custom" in the Input dropdown to visualize it, or "My custom input" in the Benchmark tab.

## Saved state

Your custom input, settings, playback position and benchmark results are saved in the
browser (IndexedDB) as you work, so a reload, a dev-server restart or a sleeping laptop loses
nothing. A benchmark interrupted by a reload can be resumed. "Clear saved data" in the header
wipes it. Data is per browser: Chrome and Edge each keep their own copy.

## How it fits together

    algorithm(ctx) ──emits──▶ Step stream ──▶ Runner mode
                                              ├─ trace: packed StepTape (≤3M steps) + checkpoints,
                                              │         built in viz/trace.worker → Timeline → renderer
                                              ├─ count: stream into Metrics, store nothing (benchmarks)
                                              └─ time:  no instrumentation (createRawCtx)

- **Algorithms** (`src/algorithms/sorting/*`) are pure functions `<T>(ctx: SortCtx<T>) => void`.
  They touch data only through `ctx.compare / compareTo / compareValues / swap / set / get / key`,
  so every operation is recorded and metrics can't drift from what actually happened.
- **Metrics** (`core/Metrics.ts`) are computed only from the step stream.
- **StepTape** (`core/StepTape.ts`) stores steps in typed arrays (~17 bytes/step) so a trace can be
  transferred from the worker without copying.
- **Timeline** (`core/Timeline.ts`) gives O(interval) random access to any step via adaptive
  checkpoints (≈4M elements max), built in the worker. Powers Back, scrubbing, and resume.
- **Renderer** (`viz/Renderer.ts`) is an interface. `ArrayRenderer` downsamples to one column
  per pixel when N > width.
- **Benchmarks** run in `bench/worker.ts`: one streaming count run + R untraced timing runs
  (median). Quadratic sorts are skipped above `maxBenchN` (10k), and any cell that exceeds
  300M steps is stopped and labelled (this caught middle-pivot quick sort's O(n²) case).
- **Determinism**: every input comes from `generateInput(generatorId, n, seed)` (mulberry32).

## Adding a sorting algorithm

1. Create `src/algorithms/sorting/foo.ts` exporting a `SortAlgorithm`.
2. Add it to `SORTING_ALGORITHMS` in `index.ts`.
3. `npm test` — it's automatically tested against every generator, property tests,
   replay consistency, aux accounting, and stability (if `stable: true`).

## Adding a new domain (graphs, DP)

1. Add step types to the `Step` union in `core/Step.ts` (e.g. `visitNode`, `relaxEdge`).
2. Add a context (`GraphCtx`) that performs + emits, like `SortCtx`.
3. Add a renderer implementing `Renderer<GraphFrame>` and a Timeline `applyStep` for the new state.
4. Enable the category in `core/registry.ts`.

## Known limits (by design, for now)

- Visualization is capped at 3M steps. Bubble sort on reversed input hits that around N≈1,700.
- "Time" for tiny N is dominated by JIT warm-up; trust the benchmark medians, not single runs.
- Aux space counts declared buffers only, not the recursion stack.
- Counting sort refuses key ranges over 10M; counting/radix need integer keys.
