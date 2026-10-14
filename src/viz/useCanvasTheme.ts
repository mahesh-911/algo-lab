import { useEffect, useState } from 'react';

export interface CanvasTheme { bg: string; text: string; line: string; muted: string; panel: string }

function readTheme(): CanvasTheme {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { bg: v('--bg', '#ffffff'), text: v('--text', '#1d2330'), line: v('--line', '#d9dce2'), muted: v('--muted', '#7b8392'), panel: v('--panel', '#f5f6f8') };
}

/** Page colours for canvas drawing; re-read when the OS switches light/dark. */
export function useCanvasTheme(): CanvasTheme {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setTheme(readTheme());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return theme;
}
