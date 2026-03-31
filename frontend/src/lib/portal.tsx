import { createPortal } from 'react-dom';
import { ReactNode } from 'react';

/**
 * Renders children directly on document.body, escaping any ancestor
 * stacking context (e.g. elements with CSS transform) that would otherwise
 * break position:fixed children.
 */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
