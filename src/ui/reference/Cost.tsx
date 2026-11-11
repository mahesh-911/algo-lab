import { toneOf } from '../../reference/tone';

export function Cost({ value }: { value: string }) {
  return <span className={`cost t-${toneOf(value)}`}>{value}</span>;
}
