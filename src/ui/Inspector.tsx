import type { SortAlgorithm } from '../algorithms/types';
import type { Metrics } from '../core/Metrics';
import { describeStep, type Step } from '../core/Step';

interface Props {
  algo: SortAlgorithm;
  cursor: number;
  total: number;
  metrics: Metrics | null;
  last: Step<number> | undefined;
  wallMs: number | null;
  sorted: boolean | null;
  n: number;
  seed: number | null;
}

const fmt = (x: number) => x.toLocaleString();

export function Inspector({ algo, cursor, total, metrics, last, wallMs, sorted, n, seed }: Props) {
  return (
    <div className="inspector">
      <h3>{algo.name}</h3>
      <dl>
        <dt>Step</dt><dd>{fmt(cursor)} / {fmt(total)}</dd>
        <dt>Now</dt><dd>{describeStep(last)}</dd>
        <dt>Comparisons</dt><dd>{metrics ? fmt(metrics.comparisons) : '—'}</dd>
        <dt>Swaps</dt><dd>{metrics ? fmt(metrics.swaps) : '—'}</dd>
        <dt>Writes</dt><dd>{metrics ? fmt(metrics.writes) : '—'}</dd>
        <dt>Aux space</dt><dd>{metrics ? `${fmt(metrics.auxPeak)} elements` : '—'}</dd>
        <dt>Time</dt><dd>{wallMs === null ? '—' : `${wallMs.toFixed(3)} ms`}</dd>
        <dt>Result</dt><dd>{sorted === null ? '—' : sorted ? 'Sorted' : 'NOT sorted'}</dd>
      </dl>
      <h4>Properties</h4>
      <dl>
        <dt>Best</dt><dd>{algo.complexity.best}</dd>
        <dt>Average</dt><dd>{algo.complexity.average}</dd>
        <dt>Worst</dt><dd>{algo.complexity.worst}</dd>
        <dt>Space</dt><dd>{algo.complexity.space}</dd>
        <dt>Stable</dt><dd>{algo.stable ? 'Yes' : 'No'}</dd>
        <dt>Type</dt><dd>{algo.kind === 'comparison' ? 'Comparison' : 'Integer keys'}</dd>
      </dl>
      <p className="note">Counts are for n={fmt(n)} ({seed === null ? 'custom input' : `seed ${seed}`}), up to the current step. Time is one uninstrumented run.</p>
    </div>
  );
}
