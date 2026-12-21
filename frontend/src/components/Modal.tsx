import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './Icons.tsx';

function getModalPortalTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.fullscreenElement instanceof HTMLElement
    ? document.fullscreenElement
    : document.body;
}

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  disableClose?: boolean;
  topAccent?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  ariaLabel?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  size = 'md',
  disableClose = false,
  topAccent,
  footer,
  children,
  ariaLabel,
}: ModalProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(() => getModalPortalTarget());

  onCloseRef.current = onClose;
  disableCloseRef.current = disableClose;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncPortalTarget = () => {
      setPortalTarget(getModalPortalTarget());
    };
    syncPortalTarget();
    document.addEventListener('fullscreenchange', syncPortalTarget);
    return () => {
      document.removeEventListener('fullscreenchange', syncPortalTarget);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusTimer = window.setTimeout(() => {
      const box = boxRef.current;
      if (!box) return;
      const autoFocusTarget = box.querySelector<HTMLElement>('[data-autofocus="true"]');
      const firstFocusable = autoFocusTarget ?? box.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      firstFocusable?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!disableCloseRef.current && onCloseRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const box = boxRef.current;
        if (!box) return;
        const focusables = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const target =
    portalTarget && portalTarget.isConnected ? portalTarget : getModalPortalTarget() ?? document.body;

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !disableClose && onClose) {
          onClose();
        }
      }}
    >
      <div
        ref={boxRef}
        className={`modal-box modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
      >
        {topAccent}
        {title !== undefined && (
          <div className="modal-header">
            <h2 className="modal-title">{title}</h2>
            {!disableClose && onClose && (
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={onClose}
                aria-label="Kapat"
              >
                <CloseIcon />
              </button>
            )}
          </div>
        )}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>,
    target
  );
}
