import { useEffect, useRef, useState } from 'react';
import { arrayRenderer, type ArrayFrame } from './ArrayRenderer';
import type { Renderer } from './Renderer';

export function ArrayView({ frame, renderer = arrayRenderer }: { frame: ArrayFrame; renderer?: Renderer<ArrayFrame> }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setSize({ w: Math.floor(entry.contentRect.width), h: Math.floor(entry.contentRect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c || size.w === 0) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== size.w * dpr || c.height !== size.h * dpr) { c.width = size.w * dpr; c.height = size.h * dpr; }
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.draw(g, size.w, size.h, frame);
  });

  return (
    <div ref={boxRef} className="canvas-box">
      <canvas ref={canvasRef} style={{ width: size.w, height: size.h }} />
    </div>
  );
}
