import { useEffect, useState } from 'react';
import { CanvasView } from '../CanvasView';
import { graphRenderer, type GraphFrame, type GraphTheme } from './GraphRenderer';

function readTheme(): GraphTheme {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { bg: v('--bg', '#ffffff'), text: v('--text', '#1d2330'), line: v('--line', '#d9dce2'), muted: v('--muted', '#7b8392') };
}

/** Re-reads colours when the OS switches between light and dark. */
function useTheme(): GraphTheme {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setTheme(readTheme());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return theme;
}

export function GraphView({ frame }: { frame: Omit<GraphFrame, 'theme'> }) {
  const theme = useTheme();
  return <CanvasView frame={{ ...frame, theme }} renderer={graphRenderer} label="Graph: nodes coloured by state, edges by role" />;
}
