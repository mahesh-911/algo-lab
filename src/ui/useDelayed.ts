import { useEffect, useState } from 'react';

/** True only after `flag` has stayed true for `ms` (avoids flashing "Preparing…" on fast runs). */
export function useDelayed(flag: boolean, ms: number): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!flag) { setShown(false); return; }
    const t = setTimeout(() => setShown(true), ms);
    return () => clearTimeout(t);
  }, [flag, ms]);
  return shown;
}
