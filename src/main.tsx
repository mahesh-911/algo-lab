import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadLab } from './persist/labState';
import { readShareLink } from './persist/share';
import { toast } from './ui/Toast';
import './styles.css';

// Ask the browser not to evict saved data under storage pressure (best effort).
void navigator.storage?.persist?.().catch(() => false);

const root = createRoot(document.getElementById('root')!);
void (async () => {
  // A shared link (#share=…) opens its lab with its settings; then the fragment is cleared so a
  // reload keeps whatever the visitor changes afterwards.
  const link = await readShareLink().catch(() => null);
  const initial = await loadLab(link && link !== 'invalid' ? link.overrides : undefined);
  if (link) history.replaceState(null, '', location.pathname + location.search);
  root.render(<StrictMode><App initial={initial} /></StrictMode>);
  if (link === 'invalid') setTimeout(() => toast('That link looks broken, so the lab opened as you last left it.'), 300);
  else if (link) setTimeout(() => toast('Opened a shared link.'), 300);
})();
