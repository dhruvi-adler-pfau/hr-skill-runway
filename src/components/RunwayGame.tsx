import { useEffect, useRef, useState } from 'react';
import { Rich, useI18n } from '../i18n';
import { IconPlay, IconX } from './Icons';
import { Scene } from './Scene';

/**
 * Hero visual: the animated runway picture, which can be turned into a short game.
 * The game teaches the core idea of the calculator: start a replacement early enough that the new
 * person arrives before the old one retires, but not so early that you pay two salaries for long.
 * Rendered only after a click (never on the server), so the inline positions below are set through
 * the DOM and are allowed by the strict CSP.
 */
export function HeroVisual() {
  const { t } = useI18n();
  const [play, setPlay] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (!play && wasPlaying.current) btn.current?.focus();
    wasPlaying.current = play;
  }, [play]);
  return (
    <div className="hero-visual">
      {play ? <RunwayGame onClose={() => setPlay(false)} /> : (
        <>
          <Scene />
          <button ref={btn} type="button" className="btn-game" onClick={() => setPlay(true)}>
            <IconPlay width={18} height={18} /> {t('gameBtn')}
          </button>
        </>
      )}
    </div>
  );
}

/* ---------------- game rules ---------------- */

type RouteKind = 'local' | 'abroad' | 'train';

/** Simulated months per real second, and the length of one round in months. */
const SPEED = 3;
const SPAN = 96;
const MAX_POINTS = 120;

/** Months a route takes. Local search is three times slower in a shortage occupation. */
const duration = (r: RouteKind, shortage: boolean) => (r === 'local' ? (shortage ? 18 : 6) : r === 'abroad' ? 12 : 36);
const BONUS: Record<RouteKind, number> = { local: 0, abroad: -10, train: 20 };

const ROLES: { de: string; en: string; shortage: boolean }[] = [
  { de: 'Elektromeister/in', en: 'Master electrician', shortage: true },
  { de: 'Anlagenmechaniker/in SHK', en: 'Plumbing and heating mechanic', shortage: true },
  { de: 'Schweißer/in', en: 'Welder', shortage: true },
  { de: 'Berufskraftfahrer/in', en: 'Truck driver', shortage: true },
  { de: 'Pflegefachkraft', en: 'Nurse', shortage: true },
  { de: 'Buchhalter/in', en: 'Accountant', shortage: false },
  { de: 'Büroleitung', en: 'Office manager', shortage: false },
  { de: 'Lagerleitung', en: 'Warehouse lead', shortage: false },
];

interface Hire { route: RouteKind; start: number; arrive: number }
interface Worker { id: number; role: { de: string; en: string }; shortage: boolean; retireAt: number; hire: Hire | null }

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** Five people, at least two of them in shortage jobs, retiring spread over the round. */
function makeWorkers(): Worker[] {
  const short = shuffle(ROLES.filter(r => r.shortage));
  const rest = shuffle(ROLES.filter(r => !r.shortage));
  const picked = shuffle([short[0], short[1], ...shuffle([...short.slice(2), ...rest]).slice(0, 3)]);
  // The first retirement leaves time for at least a hire from abroad plus a short handover.
  const slots = [16, 28, 44, 62, 80];
  return picked.map((r, i) => ({ id: i, role: { de: r.de, en: r.en }, shortage: r.shortage, retireAt: slots[i] + Math.floor(Math.random() * 7), hire: null }));
}

type Outcome = { kind: 'perfect' | 'just' | 'early' | 'gap' | 'empty'; points: number; months: number };

/** Result for one person once the new hire has arrived (or the round is over). */
function outcomeOf(w: Worker, month: number, over: boolean): Outcome | null {
  if (!w.hire || w.hire.arrive > month) return over ? { kind: 'empty', points: 0, months: 0 } : null;
  const lead = w.retireAt - w.hire.arrive;
  const bonus = BONUS[w.hire.route];
  if (lead > 12) return { kind: 'early', points: Math.max(30, 100 - 3 * (lead - 12)) + bonus, months: Math.round(lead - 12) };
  if (lead >= 3) return { kind: 'perfect', points: 100 + bonus, months: 0 };
  if (lead >= 0) return { kind: 'just', points: 70 + bonus, months: 0 };
  return { kind: 'gap', points: Math.max(0, 60 - 4 * Math.round(-lead)) + bonus, months: Math.round(-lead) };
}

/* ---------------- game UI ---------------- */

function RunwayGame({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const [phase, setPhase] = useState<'intro' | 'run' | 'pause' | 'end'>('intro');
  const [month, setMonth] = useState(0);
  const [workers, setWorkers] = useState<Worker[]>(makeWorkers);
  const [startYear] = useState(() => new Date().getFullYear());
  const [said, setSaid] = useState('');
  const announced = useRef(new Set<number>());
  const head = useRef<HTMLHeadingElement>(null);

  useEffect(() => { head.current?.focus(); }, [phase === 'end']);

  // The clock. Capped steps keep a slow frame from skipping months.
  useEffect(() => {
    if (phase !== 'run') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setMonth(m => Math.min(SPAN, m + dt * SPEED));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const hide = () => { if (document.hidden) setPhase('pause'); };
    document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', hide); };
  }, [phase]);

  const over = phase === 'end' || month >= SPAN;
  const outcomes = workers.map(w => outcomeOf(w, month, over));
  const total = outcomes.reduce((a, o) => a + (o?.points ?? 0), 0);
  const outcomeText = (o: Outcome) =>
    o.kind === 'perfect' ? t('gPerfect') : o.kind === 'just' ? t('gJust') : o.kind === 'early' ? t('gEarly', o.months) : o.kind === 'gap' ? t('gGap', o.months) : t('gEmpty');

  // End of the round: everyone replaced, or time is up. Announce each result once for screen readers.
  useEffect(() => {
    if (phase !== 'run') return;
    outcomes.forEach((o, i) => {
      if (o && !announced.current.has(i)) {
        announced.current.add(i);
        setSaid(workers[i].role[lang] + ': ' + outcomeText(o));
      }
    });
    if (month >= SPAN || outcomes.every(Boolean)) setPhase('end');
  });

  const hire = (id: number, route: RouteKind) => {
    if (phase !== 'run') return;
    setWorkers(ws => ws.map(w => (w.id === id && !w.hire ? { ...w, hire: { route, start: month, arrive: month + duration(route, w.shortage) } } : w)));
  };
  const restart = () => {
    setWorkers(makeWorkers());
    setMonth(0);
    setSaid('');
    announced.current = new Set();
    setPhase('run');
  };

  const pct = (m: number) => Math.max(0, Math.min(100, (m / SPAN) * 100)) + '%';
  const year = (m: number) => startYear + Math.floor(m / 12);
  const stars = total >= 420 ? 3 : total >= 260 ? 2 : 1;
  const routes: [RouteKind, string][] = [['local', t('gameLocal')], ['abroad', t('gameAbroad')], ['train', t('gameTrain')]];

  return (
    <section className="game" aria-label={t('gameAria')}>
      <div className="game-top">
        <h2 ref={head} tabIndex={-1}>{phase === 'end' ? t('gameEndH', total, workers.length * MAX_POINTS) : t('gameH')}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('gameBack')} title={t('gameBack')}><IconX width={18} height={18} /></button>
      </div>

      {phase === 'intro' ? (
        <div className="game-intro">
          <p>{t('gameIntro')}</p>
          <ul>
            <li><Rich text={t('gameR1')} /></li>
            <li><Rich text={t('gameR2')} /></li>
            <li><Rich text={t('gameR3')} /></li>
          </ul>
          <p className="note">{t('gameR4')}</p>
          <button type="button" className="btn primary" onClick={() => setPhase('run')}><IconPlay width={16} height={16} /> {t('gameStart')}</button>
        </div>
      ) : (
        <>
          <div className="game-bar">
            <span className="game-year num">{year(Math.min(month, SPAN - 0.01))}</span>
            <div className="game-clock" aria-hidden="true"><div className="game-clock-fill" style={{ width: pct(month) }} /></div>
            <span className="game-score num">{t('gameScore', total)}</span>
            {phase !== 'end' && (
              <button type="button" className="btn small" onClick={() => setPhase(phase === 'run' ? 'pause' : 'run')} aria-pressed={phase === 'pause'}>
                {phase === 'pause' ? t('gameResume') : t('gamePause')}
              </button>
            )}
          </div>

          <ol className="game-lanes">
            {workers.map((w, i) => {
              const o = outcomes[i];
              const gone = month >= w.retireAt;
              const arrived = !!w.hire && w.hire.arrive <= month;
              return (
                <li key={w.id} className={'g-lane' + (gone && !arrived ? ' g-empty' : '')}>
                  <div className="g-who">
                    <span className={'g-fig' + (gone ? ' gone' : '') + (arrived ? ' new' : '')} aria-hidden="true" />
                    <div>
                      <b>{w.role[lang]}</b>
                      <span className="sub">{t('gameRetires', year(w.retireAt))}{w.shortage && <> · <span className="g-short">{t('gameShort')}</span></>}</span>
                    </div>
                  </div>
                  <div className="g-acts">
                    {o ? (
                      <span className={'g-out ' + o.kind}>{outcomeText(o)} <span className="num">+{o.points}</span></span>
                    ) : w.hire ? (
                      <span className="g-out wait">{t('gameArr', year(w.hire.arrive))}</span>
                    ) : (
                      routes.map(([r, label]) => (
                        <button key={r} type="button" className={'g-btn ' + r} disabled={phase !== 'run'} onClick={() => hire(w.id, r)}
                          aria-label={t('gameHireAria', label, w.role[lang], duration(r, w.shortage))}>
                          {label} <span className="num">{duration(r, w.shortage)}</span>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="g-track" aria-hidden="true">
                    <div className="g-zone" style={{ left: pct(w.retireAt - 12), width: pct(9) }} />
                    {w.hire && <div className={'g-hire ' + w.hire.route} style={{ left: pct(w.hire.start), width: pct(w.hire.arrive - w.hire.start) }} />}
                    <div className="g-flag" style={{ left: pct(w.retireAt) }} />
                    <div className="g-now" style={{ left: pct(month) }} />
                  </div>
                </li>
              );
            })}
          </ol>

          <p className="sr-only" aria-live="polite">{said}</p>

          {phase === 'end' && (
            <div className="game-end">
              <p className="game-stars" role="img" aria-label={t('gameStars', stars)}>{'★'.repeat(stars)}<span>{'★'.repeat(3 - stars)}</span></p>
              <p>{t('gameLesson')}</p>
              <div className="game-end-btns">
                <a className="btn primary" href="#calculator" onClick={onClose}>{t('gameCta')}</a>
                <button type="button" className="btn" onClick={restart}>{t('gameAgain')}</button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
