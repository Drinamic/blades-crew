import { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import './PageLayout.css';

interface PageLayoutProps {
  children: ReactNode;
  header?: ReactNode;
  /** Remove default padding from the scroll area */
  noPadding?: boolean;
}

export function PageLayout({ children, header, noPadding }: PageLayoutProps) {
  return (
    <div className="page-layout">
      {header && <div className="page-layout__header">{header}</div>}
      <main className={`page-layout__content ${noPadding ? 'page-layout__content--no-pad' : ''}`}>
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
