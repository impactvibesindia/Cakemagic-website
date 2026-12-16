import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Centered dialog on desktop, bottom drawer on phones. Shared by the item and filter drawers.
export default function Sheet({ open, onClose, label, title, children, footer, className = '' }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.();
    window.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label={label || title}>
        <span className="sheet-grip" aria-hidden="true" />
        {title ? (
          <header className="sheet-title">
            <h2>{title}</h2>
            <button type="button" className="sheet-x" onClick={onClose} aria-label="Close">
              <X size={20} />
            </button>
          </header>
        ) : (
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        )}
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>
  );
}
