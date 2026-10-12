import type { ReactNode } from 'react';

export function Layout(p: { sidebar: ReactNode; main: ReactNode; inspector: ReactNode; controls: ReactNode; headerActions?: ReactNode }) {
  return (
    <div className="layout">
      <header className="area-header"><span>Algorithm Laboratory</span>{p.headerActions}</header>
      <nav className="area-sidebar">{p.sidebar}</nav>
      <main className="area-main">{p.main}</main>
      <aside className="area-inspector">{p.inspector}</aside>
      <footer className="area-controls">{p.controls}</footer>
    </div>
  );
}
