import { ReactNode, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import './PageLayout.css';

interface PageLayoutProps {
  children: ReactNode;
  header?: ReactNode;
  noPadding?: boolean;
}

const NAV_ORDER = ['/', '/tornei', '/inventario', '/combo', '/profilo'];

export function PageLayout({ children, header, noPadding }: PageLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    // Don't navigate when the swipe originates inside a modal or scrollable container
    const target = e.target as HTMLElement;
    if (target.closest('.modal-backdrop')) return;

    const dx = touchStartX.current - e.changedTouches[0].clientX;
    const dy = Math.abs(touchStartY.current - e.changedTouches[0].clientY);

    // Only horizontal swipe (dx dominant, min 60px threshold)
    if (Math.abs(dx) < 60 || Math.abs(dx) < dy * 1.5) return;

    const currentIdx = NAV_ORDER.findIndex((p) =>
      p === '/' ? location.pathname === '/' : location.pathname.startsWith(p),
    );
    if (currentIdx < 0) return;

    const nextIdx = dx > 0
      ? Math.min(currentIdx + 1, NAV_ORDER.length - 1)
      : Math.max(currentIdx - 1, 0);

    if (nextIdx !== currentIdx) {
      navigate(NAV_ORDER[nextIdx]);
    }
  };

  return (
    <div className="page-layout">
      {header && <div className="page-layout__header">{header}</div>}
      <main
        className={`page-layout__content ${noPadding ? 'page-layout__content--no-pad' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
