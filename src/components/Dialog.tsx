import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { IconX } from './Icons';

interface Props {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Short line under the title. */
  sub?: ReactNode;
  size?: 'md' | 'lg';
  /** Opens as a side panel on wide screens. */
  side?: boolean;
  children: ReactNode;
}

/** Who opened each dialog, so focus can return there; a dialog opened from another dialog inherits its opener. */
const openers = new WeakMap<HTMLDialogElement, Element | null>();

/**
 * Modal built on the native <dialog> element: focus trap, Escape to close and
 * the inert background come from the browser. Focus returns to the opener on close.
 */
export function Dialog({ open, onClose, title, sub, size = 'md', side = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();
  const { t } = useI18n();
  // Latest "open" prop: a close caused by the parent (open → false) must not call onClose again.
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      let o: Element | null = document.activeElement;
      // Opened from another dialog (whose content may already be gone): inherit that dialog's opener.
      const parent = o?.closest('dialog') ?? Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).find(x => x !== d) ?? null;
      if (parent && parent !== d && openers.has(parent)) o = openers.get(parent) ?? null;
      opener.current = o;
      openers.set(d, o);
      d.showModal();
      document.documentElement.classList.add('sr-noscroll');
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onDialogClose = () => {
      // Another dialog may already be open (one replaced the other): keep the page locked then.
      if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('sr-noscroll');
      const o = opener.current as HTMLElement | null;
      if (openRef.current) {
        if (o && typeof o.focus === 'function' && document.contains(o)) o.focus();
        onClose();
      }
    };
    d.addEventListener('close', onDialogClose);
    return () => d.removeEventListener('close', onDialogClose);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={'sr-dialog ' + size + (side ? ' side' : '')}
      aria-labelledby={titleId}
      onClick={e => { if (e.target === ref.current) ref.current?.close(); }}
    >
      {open && (
        <div className="sr-dialog-in">
          <header className="sr-dialog-head">
            <div>
              <h2 id={titleId}>{title}</h2>
              {sub && <div className="sr-dialog-sub">{sub}</div>}
            </div>
            <button type="button" className="icon-btn" onClick={() => ref.current?.close()} aria-label={t('close')}>
              <IconX />
            </button>
          </header>
          <div className="sr-dialog-body" tabIndex={0}>{children}</div>
        </div>
      )}
    </dialog>
  );
}
