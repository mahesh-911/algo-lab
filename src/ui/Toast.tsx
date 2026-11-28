import { useEffect, useState } from 'react';

type Listener = (msg: string) => void;
const listeners = new Set<Listener>();
/** Show a short message at the bottom of the screen. */
export const toast = (msg: string) => listeners.forEach((l) => l(msg));

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const l: Listener = (m) => { setMsg(m); clearTimeout(timer); timer = setTimeout(() => setMsg(null), 3200); };
    listeners.add(l);
    return () => { listeners.delete(l); clearTimeout(timer); };
  }, []);
  return <div className={msg ? 'toast show' : 'toast'} role="status" aria-live="polite">{msg}</div>;
}
