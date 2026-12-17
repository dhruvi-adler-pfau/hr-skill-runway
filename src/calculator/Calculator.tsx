import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { compute, isValidRow } from '../core/calc';
import { matcher } from '../data';
import { Rich, useI18n } from '../i18n';
import { Dialog } from '../components/Dialog';
import { Toast } from '../components/Toast';
import { ChartView, HowCalculated, MoreTools, RoleDetail, type TurnoverInput } from './Dialogs';
import { ReportCard } from './Report';
import { Results, type ToolDialog } from './Results';
import { initialState, reducer } from './state';
import * as storage from './storage';
import { TeamEditor } from './TeamEditor';

/**
 * The calculator. Data lives in this component's memory and is never sent to a server.
 * A language switch re-renders the same state in the other language. Saving in the browser is opt-in.
 */
export function Calculator() {
  const { t } = useI18n();
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<ToolDialog | 'role' | null>(null);
  const [horizon, setHorizon] = useState(10);
  const [remember, setRememberState] = useState(false);
  const [info, setInfo] = useState<{ id: number; text: string } | null>(null);
  // Turnover numbers are kept in memory only (not saved with the list).
  const [turn, setTurn] = useState<TurnoverInput>({ leavers: {}, fallback: 0 });
  const lastRun = useRef(0);
  const restored = useRef(false);

  // Restore a list saved in this browser (opt-in) after hydration, so server and client HTML match.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (!storage.isRememberOn()) return;
    setRememberState(true);
    const saved = storage.load(new Date().getFullYear());
    if (saved && saved.rows.length) {
      dispatch({ type: 'restore', ...saved });
      setInfo({ id: Date.now(), text: t('restored') });
    }
  }, [t]);

  // Keep the saved copy up to date while the option is on.
  useEffect(() => {
    if (!remember || !restored.current) return;
    const id = window.setTimeout(() => storage.save(state.rows, state.settings, state.label), 300);
    return () => window.clearTimeout(id);
  }, [remember, state.rows, state.settings, state.label]);

  const onRemember = (on: boolean) => {
    setRememberState(on);
    storage.setRemember(on);
    if (on) storage.save(state.rows, state.settings, state.label);
  };

  // A file dropped next to the drop zone must not make the browser leave the page (and lose the list).
  useEffect(() => {
    const stop = (e: DragEvent) => { if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop); };
  }, []);

  const M = useMemo(
    () => (state.snapshot ? compute(state.snapshot, state.settings, { matcher, defaultDept: t('myTeam') }) : []),
    [state.snapshot, state.settings, t],
  );
  const calculated = state.snapshot !== null && M.length > 0;
  const sel = M.find(e => e.n === selected) ?? null;

  const onCalculate = () => {
    if (!state.rows.some(r => isValidRow(r, state.settings))) {
      dispatch({ type: 'showErrors' });
      document.getElementById('sr-status')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    dispatch({ type: 'calculate' });
  };

  // Move to the results after Calculate (and after a file upload that calculates automatically).
  useEffect(() => {
    if (state.runId === lastRun.current) return;
    lastRun.current = state.runId;
    if (!calculated) return;
    const el = document.getElementById('sr-results');
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  }, [state.runId, calculated]);

  const close = useCallback(() => setDialog(null), []);
  const closeUndo = useCallback(() => dispatch({ type: 'dismissUndo' }), []);
  const closeInfo = useCallback(() => setInfo(null), []);
  const openRole = (n: number) => { setSelected(n); setDialog('role'); };
  const u = state.undo;

  return (
    <>
      <TeamEditor state={state} dispatch={dispatch} onCalculate={onCalculate} remember={remember} onRemember={onRemember} />

      {calculated ? (
        <Results M={M} S={state.settings} stale={state.stale} runId={state.runId} onSelect={openRole} onOpen={setDialog} />
      ) : (
        <div className="idle" id="sr-results" tabIndex={-1}>
          <svg className="idle-art" viewBox="0 0 120 90" aria-hidden="true">
            <rect x="8" y="10" width="104" height="70" rx="10" fill="#fff" stroke="#C9B7DE" strokeWidth="2" />
            <rect x="24" y="48" width="14" height="22" rx="3" fill="#522583" />
            <rect x="46" y="36" width="14" height="34" rx="3" fill="#6B3AA0" />
            <rect x="68" y="26" width="14" height="44" rx="3" fill="#8A62B8" />
            <rect x="90" y="40" width="10" height="30" rx="3" fill="#D9CBEA" />
          </svg>
          <h2>{t('idleH')}</h2>
          <p><Rich text={t('idleP')} /></p>
        </div>
      )}

      <ReportCard M={M} S={state.settings} ready={calculated} />

      <div className="toasts">
        {u && <Toast id={u.id} message={t(u.message === 'undoPasted' && u.count === 1 ? 'undoPasted1' : u.message, u.count)} onUndo={() => dispatch({ type: 'undo' })} onClose={closeUndo} />}
        {info && !u && <Toast id={info.id} message={info.text} onClose={closeInfo} />}
      </div>

      <Dialog open={dialog === 'role' && !!sel} onClose={close} title={sel?.role ?? ''} side>
        {sel && <RoleDetail e={sel} S={state.settings} />}
      </Dialog>
      <Dialog open={dialog === 'chart'} onClose={close} title={t('chartH')} size="lg">
        <ChartView M={M} S={state.settings} horizon={horizon} setHorizon={setHorizon} onPick={n => { setSelected(n); setDialog('role'); }} />
      </Dialog>
      <Dialog open={dialog === 'more' || dialog === 'turn'} onClose={close} title={t('moreH')} size="lg">
        <MoreTools key={dialog === 'turn' ? 'turn' : 'more'} initialTab={dialog === 'turn' ? 'turn' : 'dept'} M={M} S={state.settings} horizon={horizon}
          onSettings={s => dispatch({ type: 'settings', settings: s })}
          onReset={() => dispatch({ type: 'resetSettings' })}
          turn={turn} onTurn={setTurn} />
      </Dialog>
      <Dialog open={dialog === 'how'} onClose={close} title={t('howH')} size="lg">
        <HowCalculated />
      </Dialog>
    </>
  );
}
