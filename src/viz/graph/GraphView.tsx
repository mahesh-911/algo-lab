import { CanvasView } from '../CanvasView';
import { useCanvasTheme } from '../useCanvasTheme';
import { graphRenderer, type GraphFrame } from './GraphRenderer';

export function GraphView({ frame }: { frame: Omit<GraphFrame, 'theme'> }) {
  const theme = useCanvasTheme();
  return <CanvasView frame={{ ...frame, theme }} renderer={graphRenderer} label="Graph: nodes coloured by state, edges by role" />;
}
