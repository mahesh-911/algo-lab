import { CanvasView } from '../CanvasView';
import { useCanvasTheme } from '../useCanvasTheme';
import { dpRenderer, type DPFrame } from './DPRenderer';

export function DPView({ frame }: { frame: Omit<DPFrame, 'theme'> }) {
  const theme = useCanvasTheme();
  return <CanvasView frame={{ ...frame, theme }} renderer={dpRenderer} label="DP table: cells fill as subproblems are solved" />;
}
