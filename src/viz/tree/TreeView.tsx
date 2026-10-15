import { useEffect, useRef, useState } from 'react';
import { useCanvasTheme } from '../useCanvasTheme';
import { buildScene, drawScene, type Scene } from './scene';

interface Props {
  kind: 'binary' | 'btree';
  state: readonly Float64Array[] | null;
  cursor: number;
  /** Animate moves when stepping slowly (ms per step); 0 = jump. */
  tweenMs: number;
  showBalance: boolean;
}

/**
 * Canvas tree view. Each new frame is laid out from the node pointers; when the step changes by
 * one and playback is slow, nodes glide from their previous positions so rotations and splits read
 * as movement rather than a redraw.
 */
export function TreeView({ kind, state, cursor, tweenMs, showBalance }: Props) {
  const theme = useCanvasTheme();
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const shown = useRef<{ scene: Scene; cursor: number } | null>(null);
  const raf = useRef(0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || size.w === 0 || !state) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== size.w * dpr || c.height !== size.h * dpr) { c.width = size.w * dpr; c.height = size.h * dpr; }
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = buildScene(kind, state, size.w, size.h, showBalance);
    const prev = shown.current;
    const animate = tweenMs > 40 && prev !== null && prev.scene.kind === kind && Math.abs(cursor - prev.cursor) === 1;
    cancelAnimationFrame(raf.current);
    if (!animate) {
      drawScene(g, size.w, size.h, null, target, 1, theme);
      shown.current = { scene: target, cursor };
      return;
    }
    const from = prev.scene, start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / tweenMs);
      drawScene(g, size.w, size.h, from, target, t, theme);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    shown.current = { scene: target, cursor };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [kind, state, cursor, size, tweenMs, showBalance, theme]);

  return (
    <div ref={boxRef} className="canvas-box">
      <canvas ref={canvasRef} role="img" aria-label="Tree: nodes coloured by what the current operation is doing" style={{ width: size.w, height: size.h }} />
    </div>
  );
}
