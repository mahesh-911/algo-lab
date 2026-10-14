import { arrayRenderer, type ArrayFrame } from './ArrayRenderer';
import { CanvasView } from './CanvasView';

export function ArrayView({ frame }: { frame: ArrayFrame }) {
  return <CanvasView frame={frame} renderer={arrayRenderer} label="Array being sorted, drawn as bars" />;
}
