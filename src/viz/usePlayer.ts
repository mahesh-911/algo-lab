import { useCallback, useEffect, useRef, useState } from 'react';

export const SPEEDS = [1, 2, 5, 10, 20, 60, 250, 1_000, 10_000, 100_000, 1_000_000];

/**
 * Playback over a step timeline. When `resetKey` changes, playback stops and the
 * cursor moves to `startAt()` (0 normally; a saved position when resuming after a reload).
 */
export function usePlayer(total: number, resetKey: unknown, initialSpeed = 60, startAt: () => number = () => 0) {
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(initialSpeed); // steps per second
  const carry = useRef(0);

  useEffect(() => {
    setCursor(Math.max(0, Math.min(total, startAt())));
    setPlaying(false);
    carry.current = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on a new run
  }, [resetKey]);
  useEffect(() => { if (playing && cursor >= total) setPlaying(false); }, [playing, cursor, total]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      carry.current += (speed * Math.min(100, now - prev)) / 1000;
      prev = now;
      const advance = Math.floor(carry.current);
      if (advance > 0) {
        carry.current -= advance;
        setCursor((c) => Math.min(total, c + advance));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, total]);

  const play = useCallback(() => {
    setCursor((c) => (c >= total ? 0 : c));
    setPlaying(true);
  }, [total]);
  const pause = useCallback(() => setPlaying(false), []);
  const step = useCallback((d: number) => { setPlaying(false); setCursor((c) => Math.max(0, Math.min(total, c + d))); }, [total]);
  const reset = useCallback(() => { setPlaying(false); setCursor(0); }, []);
  const seek = useCallback((k: number) => setCursor(Math.max(0, Math.min(total, k))), [total]);

  return { cursor, playing, speed, setSpeed, play, pause, step, reset, seek, total };
}
export type Player = ReturnType<typeof usePlayer>;
