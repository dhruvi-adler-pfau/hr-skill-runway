import { useEffect } from 'react';
import { useI18n } from '../i18n';
import { IconX } from './Icons';

/** Small message at the bottom of the screen with an optional Undo. Closes after 8 seconds. */
export function Toast({ id, message, onUndo, onClose }: { id: number; message: string; onUndo?: () => void; onClose: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const timer = window.setTimeout(onClose, 8000);
    return () => window.clearTimeout(timer);
  }, [id, onClose]);
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      {onUndo && <button type="button" className="toast-undo" onClick={onUndo}>{t('undo')}</button>}
      <button type="button" className="icon-btn toast-x" onClick={onClose} aria-label={t('close')}><IconX width={16} height={16} /></button>
    </div>
  );
}
