import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Rich, useI18n } from '../i18n';
import { IconPlay, IconX } from './Icons';
import { Scene } from './Scene';

/**
 * Hero visual: the animated runway picture, which can be turned into a one-minute game.
 * The game has a single action: a colleague walks towards retirement, and the player taps
 * "Hire now" when they reach the green zone. It teaches the core idea of the calculator: start
 * hiring early enough for a handover, but not so early that you pay two salaries.
 * Rendered only after a click (never on the server), so the inline positions are set through the
 * DOM and are allowed by the strict CSP.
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
          <button ref={btn} type="button" className="btn-game" onClick={() => setPlay(true)} aria-label={t('gameBtnAria')}>
            <span className="btn-game-icon" aria-hidden="true"><IconPlay width={18} height={18} /></span>
            <span className="btn-game-t">{t('gameBtn')}</span>
          </button>
        </>
      )}
    </div>
  );
}

/* ---------------- rules ---------------- */

interface Round { role: { de: string; en: string }; shortage: boolean; lead: number; start: number; speed: number }
type Kind = 'perfect' | 'early' | 'late';
interface Outcome { kind: Kind; points: number; months: number }

/** Months of handover that count as perfect timing (the green zone is this wide). */
const WINDOW = 4;
const ROUNDS = 5;
const MAX = ROUNDS * 100;

const NORMAL = [
  { de: 'Büroleitung', en: 'Office manager' },
  { de: 'Buchhalter/in', en: 'Accountant' },
  { de: 'Lagerleitung', en: 'Warehouse lead' },
  { de: 'Vertriebsassistenz', en: 'Sales assistant' },
];
const SHORT = [
  { de: 'Elektromeister/in', en: 'Master electrician' },
  { de: 'Schweißer/in', en: 'Welder' },
  { de: 'Berufskraftfahrer/in', en: 'Truck driver' },
  { de: 'Pflegefachkraft', en: 'Nurse' },
  { de: 'Anlagenmechaniker/in SHK', en: 'Heating engineer' },
];

const shuffle = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/** Two easy rounds, then three shortage jobs (hiring takes twice as long), getting a little faster each time. Speed is in months per second. */
function makeRounds(): Round[] {
  const n = shuffle(NORMAL), s = shuffle(SHORT);
  const plan: [boolean, number][] = [[false, 3.5], [false, 4.5], [true, 4.5], [true, 5.5], [true, 6.5]];
  return plan.map(([shortage, speed], i) => {
    const lead = shortage ? 12 : 6;
    return { role: shortage ? s[i] : n[i], shortage, lead, start: lead + 18, speed };
  });
}

/** Handover months = months left when the newcomer arrives. Negative = the job was empty. */
function score(handover: number): Outcome {
  const h = Math.round(handover);
  if (h < 0) return { kind: 'late', points: Math.max(0, 60 - 10 * -h), months: -h };
  if (h <= WINDOW) return { kind: 'perfect', points: 100, months: 0 };
  return { kind: 'early', points: Math.max(20, 100 - 10 * (h - WINDOW)), months: h - WINDOW };
}

/* ---------------- scene geometry (SVG units) ---------------- */

const ROAD_X = 36;
const EXIT_X = 446;
const ROAD_Y = 196;
const FEET_Y = 204;

/* ---------------- game ---------------- */

type Phase = 'intro' | 'run' | 'result' | 'end';

function RunwayGame({ onClose }: { onClose: () => void }) {
  const { t, lang } = useI18n();
  const [rounds, setRounds] = useState(makeRounds);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [m, setM] = useState(0);
  const [press, setPress] = useState<number | null>(null);
  const [results, setResults] = useState<Outcome[]>([]);
  const head = useRef<HTMLHeadingElement>(null);
  const hireBtn = useRef<HTMLButtonElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const r = rounds[idx];

  // Focus follows the action, so Space or Enter always does the obvious thing.
  useEffect(() => {
    if (phase === 'run') hireBtn.current?.focus();
    else if (phase === 'result') nextBtn.current?.focus();
    else head.current?.focus();
  }, [phase, idx]);

  // The clock: months left count down while the round runs.
  useEffect(() => {
    if (phase !== 'run') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setM(v => v - dt * r.speed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, r.speed]);

  // Round rules: nobody hired by retirement → hiring starts then (too late);
  // the round ends once the person has retired and the newcomer has arrived.
  useEffect(() => {
    if (phase !== 'run') return;
    if (press === null && m <= 0) { setPress(0); return; }
    if (press !== null && m <= Math.min(0, press - r.lead)) {
      setResults(rs => [...rs, score(press - r.lead)]);
      setPhase('result');
    }
  }, [m, press, phase, r.lead]);

  const startRound = (i: number, rs = rounds) => {
    setIdx(i);
    setM(rs[i].start);
    setPress(null);
    setPhase('run');
  };
  const hire = () => { if (phase === 'run' && press === null) setPress(Math.max(0, m)); };
  const next = () => (idx + 1 < ROUNDS ? startRound(idx + 1) : setPhase('end'));
  const again = () => { const rs = makeRounds(); setRounds(rs); setResults([]); startRound(0, rs); };

  const total = results.reduce((a, o) => a + o.points, 0);
  const last = results[results.length - 1];
  let streak = 0;
  for (let i = results.length - 1; i >= 0 && results[i].kind === 'perfect'; i--) streak++;

  /* scene positions */
  const X = (months: number) => EXIT_X - (Math.max(0, months) / r.start) * (EXIT_X - ROAD_X);
  const left = Math.max(0, Math.ceil(m));
  const arrival = press !== null ? press - r.lead : null;
  const arrived = arrival !== null && m <= arrival;
  const retired = m <= 0;
  const hiringPct = press !== null && !arrived ? Math.min(100, ((press - m) / r.lead) * 100) : 0;
  const ticks: number[] = [];
  for (let k = 0; k <= r.start; k += 6) ticks.push(k);

  const outcomeText = (o: Outcome) => (o.kind === 'perfect' ? t('gPerfect') : o.kind === 'early' ? t('gEarly', o.months) : t('gLate', o.months));
  const stars = total >= 420 ? 3 : total >= 250 ? 2 : 1;

  return (
    <section className="game" aria-label={t('gameAria')}>
      <div className="game-top">
        <h2 ref={head} tabIndex={-1}><span className="game-logo">Skill<b>Run</b></span>{phase === 'intro' && <small>{t('gameH')}</small>}</h2>
        {phase !== 'intro' && phase !== 'end' && <span className="game-score num" key={total}>{t('gameScore', total)}</span>}
        <button type="button" className="game-x" onClick={onClose} aria-label={t('gameBack')} title={t('gameBack')}><IconX width={18} height={18} /></button>
      </div>

      {phase === 'intro' && (
        <div className="game-intro">
          <ol className="game-how">
            <li><span className="gh-ico walk" aria-hidden="true" /><span>{t('gameHow1')}</span></li>
            <li><span className="gh-ico zone" aria-hidden="true" /><span><Rich text={t('gameHow2')} /></span></li>
            <li><span className="gh-ico star" aria-hidden="true">★</span><span>{t('gameHow3')}</span></li>
          </ol>
          <button type="button" className="game-go" onClick={() => startRound(0)}><IconPlay width={18} height={18} /> {t('gameGo')}</button>
        </div>
      )}

      {(phase === 'run' || phase === 'result') && (
        <>
          <div className="game-hud">
            <div className="game-dots" aria-label={t('gameRound', idx + 1, ROUNDS)}>
              {rounds.map((_, i) => <span key={i} className={'gd ' + (results[i]?.kind ?? (i === idx ? 'now' : ''))} />)}
            </div>
            <div className="game-who">
              <b>{r.role[lang]}</b>
              {r.shortage && <span className="game-tag">{t('gameShortTag')}</span>}
            </div>
          </div>

          <div className="game-stage" onClick={hire}>
            <svg className={'game-svg' + (phase === 'run' ? ' running' : '')} viewBox="0 0 520 270" aria-hidden="true">
              <defs>
                <radialGradient id="gw-sun"><stop offset=".5" stopColor="#FFE7A8" /><stop offset="1" stopColor="#FFE7A8" stopOpacity="0" /></radialGradient>
                <linearGradient id="gw-zone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4ADE80" stopOpacity=".95" /><stop offset="1" stopColor="#16A34A" stopOpacity=".75" /></linearGradient>
              </defs>
              <circle className="gw-sunglow" cx={EXIT_X + 30} cy="108" r="70" fill="url(#gw-sun)" />
              <circle cx={EXIT_X + 30} cy="108" r="30" fill="#FFD98A" />
              <g className="gw-cloud a"><ellipse cx="110" cy="58" rx="40" ry="10" fill="#fff" opacity=".14" /><ellipse cx="136" cy="50" rx="24" ry="9" fill="#fff" opacity=".14" /></g>
              <g className="gw-cloud b"><ellipse cx="300" cy="34" rx="34" ry="9" fill="#fff" opacity=".1" /></g>
              <g fill="#3A1A63">
                <rect x="20" y="120" width="40" height="80" /><rect x="66" y="96" width="34" height="104" /><rect x="106" y="132" width="46" height="68" />
                <rect x="300" y="126" width="40" height="74" /><rect x="346" y="104" width="36" height="96" />
              </g>
              <text x={EXIT_X + 30} y="62" textAnchor="middle" className="gw-exit-t">{t('gameExit')}</text>

              {/* road */}
              <rect x="10" y={ROAD_Y} width="500" height="48" rx="10" fill="#1E0B33" />
              <line className="gw-road" x1="20" y1={ROAD_Y + 24} x2="500" y2={ROAD_Y + 24} stroke="#CAAF66" strokeWidth="3" strokeDasharray="18 16" strokeLinecap="round" />
              <rect x={EXIT_X - 2} y={ROAD_Y - 64} width="4" height="112" rx="2" fill="#FFD98A" />
              <path d={`M${EXIT_X + 2} ${ROAD_Y - 64} l22 8 -22 8z`} fill="#FFD98A" />

              {/* green zone: start hiring here */}
              <g className={'gw-zone' + (press !== null ? ' used' : '')}>
                <rect x={X(r.lead + WINDOW)} y={ROAD_Y + 4} width={X(r.lead) - X(r.lead + WINDOW)} height="40" rx="8" fill="url(#gw-zone)" />
                <text x={(X(r.lead) + X(r.lead + WINDOW)) / 2} y={ROAD_Y - 72} textAnchor="middle" className="gw-zone-t">{t('gameZone')}</text>
                <path className="gw-arrow" d={`M${(X(r.lead) + X(r.lead + WINDOW)) / 2 - 6} ${ROAD_Y - 64} h12 l-6 8z`} fill="#4ADE80" />
              </g>

              {ticks.map(k => <text key={k} x={X(k)} y="262" textAnchor="middle" className="gw-tick">{k}</text>)}

              {/* where the hire was started */}
              {press !== null && <circle cx={X(press)} cy={ROAD_Y + 24} r="6" className="gw-press" />}

              {/* empty seat once the person has retired and nobody is there yet */}
              {retired && !arrived && (
                <g className="gw-empty">
                  <rect x={EXIT_X - 44} y={FEET_Y - 66} width="34" height="62" rx="8" fill="none" stroke="#F87171" strokeWidth="2.5" strokeDasharray="5 5" />
                  <text x={EXIT_X - 27} y={FEET_Y - 74} textAnchor="middle" className="gw-empty-t">!</text>
                </g>
              )}

              {/* the newcomer walks behind the colleague (handover), or takes the empty seat */}
              {arrived && <Figure x={retired ? EXIT_X - 27 : X(m) - 34} hat="#fff" shirt="#F1ECF7" cls={'gw-new' + (phase === 'run' && !retired ? ' walking' : '')} />}
              {!retired && <Figure x={X(m)} hat="#CAAF66" shirt="#8B6BB5" cls={'gw-old' + (phase === 'run' ? ' walking' : '')} />}
            </svg>

            {phase === 'result' && last && (
              <div className={'game-banner ' + last.kind} role="status">
                <b>{outcomeText(last)}</b>
                <span className="num">+{last.points}</span>
                {last.kind === 'perfect' && streak >= 2 && <span className="game-combo">{t('gameCombo', streak)}</span>}
              </div>
            )}
            {phase === 'result' && last?.kind === 'perfect' && <Confetti key={idx} />}
          </div>

          <div className="game-controls">
            {phase === 'run' && press === null && (
              <>
                <div className="game-info">
                  <span className="game-months"><b className="num">{left}</b> {t('gameLeft')}</span>
                  <span className={'game-takes' + (r.shortage ? ' short' : '')}>{t('gameTakes', r.lead)}</span>
                </div>
                <button ref={hireBtn} type="button" className="game-hire" onClick={e => { e.stopPropagation(); hire(); }}>{t('gameHire')}</button>
              </>
            )}
            {phase === 'run' && press !== null && (
              <div className="game-progress">
                <span>{t('gameHiring')}</span>
                <div className="gp-track"><div className="gp-fill" style={{ width: hiringPct + '%' }} /></div>
              </div>
            )}
            {phase === 'result' && (
              <button ref={nextBtn} type="button" className="game-hire" onClick={next}>{idx + 1 < ROUNDS ? t('gameNext') : t('gameResults')}</button>
            )}
          </div>
        </>
      )}

      {phase === 'end' && (
        <div className="game-end">
          <p className="game-stars" role="img" aria-label={t('gameStars', stars)}>
            {[0, 1, 2].map(i => <span key={i} className={i < stars ? 'on' : ''}>★</span>)}
          </p>
          <p className="game-final num">{t('gameEndH', total, MAX)}</p>
          <p className="game-msg">{t(stars === 3 ? 'gameEnd3' : stars === 2 ? 'gameEnd2' : 'gameEnd1')}</p>
          <ul className="game-recap">
            {results.map((o, i) => (
              <li key={i} className={o.kind}><span>{rounds[i].role[lang]}</span><span>{outcomeText(o)}</span></li>
            ))}
          </ul>
          <p className="game-lesson">{t('gameLesson')}</p>
          <div className="game-end-btns">
            <a className="game-go" href="#calculator" onClick={onClose}>{t('gameCta')}</a>
            <button type="button" className="game-again" onClick={again}>{t('gameAgain')}</button>
          </div>
          {stars === 3 && <Confetti />}
        </div>
      )}
    </section>
  );
}

/** A worker on the road. The outer group places it, the inner group carries the CSS animation. */
function Figure({ x, hat, shirt, cls }: { x: number; hat: string; shirt: string; cls: string }) {
  return (
    <g transform={`translate(${x - 15} ${FEET_Y - 68})`}>
      <g className={'gw-fig ' + cls}>
        <path d="M4 68V41a11 11 0 0 1 22 0v27z" fill={shirt} />
        <rect x="4" y="49" width="22" height="4" fill="#CAAF66" opacity=".85" />
        <circle cx="15" cy="23" r="7" fill="#E8B88E" />
        <path d="M7 21a8 8 0 0 1 16 0z" fill={hat} />
        <rect x="4" y="20" width="22" height="3" rx="1.5" fill={hat} />
      </g>
    </g>
  );
}

const CONFETTI_COLORS = ['#CAAF66', '#FFD98A', '#4ADE80', '#fff', '#C4A5F0', '#F9A8D4'];

/** Decorative burst for perfect timing. Hidden with reduced motion (all animations stop there). */
function Confetti() {
  const [bits] = useState(() => Array.from({ length: 36 }, (_, i) => ({
    left: 30 + Math.random() * 40,
    dx: (Math.random() - 0.5) * 360,
    dy: 160 + Math.random() * 160,
    r: (Math.random() - 0.5) * 900,
    delay: Math.random() * 0.15,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
  })));
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} className={b.round ? 'round' : ''} style={{ left: b.left + '%', background: b.color, animationDelay: b.delay + 's', '--dx': b.dx + 'px', '--dy': b.dy + 'px', '--r': b.r + 'deg' } as CSSProperties} />
      ))}
    </div>
  );
}
