import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadLab } from './persist/labState';
import './styles.css';

// Ask the browser not to evict saved data under storage pressure (best effort).
void navigator.storage?.persist?.().catch(() => false);

const root = createRoot(document.getElementById('root')!);
void loadLab().then((initial) => {
  root.render(<StrictMode><App initial={initial} /></StrictMode>);
});
