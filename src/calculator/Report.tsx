import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isTight } from '../core/ba';
import { ageStructure, departments, knowledgeLoss, marketGroups, metrics, priorityList, replacementTimeline, retirementByYear, roleRisk, scenario, type AgeBand } from '../core/analysis';
import { routes } from '../core/calc';
import { toCsv } from '../core/exporter';
import type { PersonResult, Settings } from '../core/types';
import { fmt1, Rich, useI18n, type I18n, type TextKey } from '../i18n';
import { IconCheck, IconDownload, IconFile, IconLock } from '../components/Icons';
import { BrandMark } from '../components/Layout';
import { downloadText } from './download';
import { levelLabel, retLabel, scoreText, timingText } from './helpers';

/** Results as a CSV table (one row per person). */
export function resultsCsv(M: PersonResult[], S: Settings, i18n: I18n): string {
  const { t, lang } = i18n;
  const head = [t('hNr'), t('hRole'), t('thDept'), t('hAge'), t('hRetYear'), t('hYears'), t('hMonths'), t('hImp'), t('hScore'), t('hUrg'), t('mHRole'), t('hLevel'), t('hMkt'), t('mHState'), t('hLocal'), t('hAbroad'), t('hTrain'), t('thExp'), t('thCerts')];
  const rows = priorityList(M, 'All').map((e, i) => {
    const r = routes(e, S);
    return [i + 1, e.role, e.dept, e.ageNow, e.retYear, e.yearsLeft, e.monthsLeft, t(e.importance), e.risk, t(e.band), e.ba?.name ?? '', e.ba ? levelLabel(e.ba, lang) : '', e.ba?.score !== null && e.ba ? fmt1(e.ba.score, lang) : '', t(e.market), ...r.map(x => timingText(x, t)), e.exp ?? '', e.certs];
  });
  return toCsv([head, ...rows], lang);
}

/**
 * Report card under the results: save a full PDF report (via the browser's print dialog,
 * so nothing leaves the device) or the results as CSV.
 */
export function ReportCard({ M, S, ready }: { M: PersonResult[]; S: Settings; ready: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!printing) return;
    document.documentElement.classList.add('sr-printing');
    const done = () => { document.documentElement.classList.remove('sr-printing'); setPrinting(false); };
    window.addEventListener('afterprint', done, { once: true });
    // Let the report render, then open the print dialog.
    const id = window.setTimeout(() => { window.print(); }, 50);
    return () => { window.clearTimeout(id); window.removeEventListener('afterprint', done); document.documentElement.classList.remove('sr-printing'); };
  }, [printing]);

  return (
    <section className="repcard reveal" id="report" aria-labelledby="sr-rep-h">
      <div className="rep-copy">
        <span className="badge"><IconFile width={16} height={16} /> PDF · CSV · {t('repFree')}</span>
        <h2 id="sr-rep-h">{t('repH')}</h2>
        <p>{t('repP')}</p>
        <ul className="rep-list">
          {(['rep1', 'rep2', 'rep3', 'rep4'] as const).map(k => <li key={k}><IconCheck width={18} height={18} /> {t(k)}</li>)}
        </ul>
      </div>
      <div className="rep-cta">
        <button type="button" className="btn primary big" disabled={!ready} onClick={() => setPrinting(true)} aria-describedby="sr-rep-hint">
          {ready ? <IconFile width={18} height={18} /> : <IconLock width={18} height={18} />} {t('printRep')}
        </button>
        <button type="button" className="btn ghost" disabled={!ready} onClick={() => downloadText(resultsCsv(M, S, i18n), t('resFile'), 'text/csv')}>
          <IconDownload width={18} height={18} /> {t('exportRes')}
        </button>
        <span className="note" id="sr-rep-hint">{ready ? t('repHint') : t('repNeedCalc')}</span>
      </div>
      {printing && createPortal(<PrintReport M={M} S={S} />, document.body)}
    </section>
  );
}

function PrintReport({ M, S }: { M: PersonResult[]; S: Settings }) {
  const i18n = useI18n();
  const { t, lang } = i18n;
  const m = metrics(M);
  const people = priorityList(M, 'All');
  const bars = retirementByYear(M, S).filter(b => b.count > 0);
  const groups = marketGroups(M);
  const depts = departments(M, S, 10, Infinity);
  const high = people.filter(e => e.band === 'High');
  const age = ageStructure(M);
  const allRoles = roleRisk(M, S);
  const roles = allRoles.filter(r => r.band === 'High' || r.r10 > 0);
  const num1 = (x: number) => (Number.isInteger(x) ? String(x) : fmt1(x, lang));
  const loss = knowledgeLoss(M, 10);
  const plan = replacementTimeline(M, S, 10, 20);
  const sc = scenario(M, S);
  const now = new Date();
  const date = new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'long' }).format(now);
  const pc = (k: number) => (m.people ? Math.round((k / m.people) * 100) : 0);
  const mean = t('mean1', m.r10, m.people, m.people === 1 ? t('person') : t('people'), pc(m.r10), m.r5, m.r2) + (m.high === 1 ? t('meanHi1') : m.high > 1 ? t('meanHiN', m.high) : '');
  const short = (slack: number) => (slack < 0 ? t('shortLate', -slack) : slack === 0 ? t('shortNow') : t('shortIn', slack));
  const sections: TextKey[] = ['repSecSummary', 'repSecAge', 'repSecRole', 'mktH', 'repSecLoss', 'repSecPlan', 'repSecActions', 'repSecScen', 'repSecMethod'];
  const H = ({ n }: { n: number }) => <h2>{n}. {t(sections[n - 1])}</h2>;
  const maxShare = Math.max(1, ...age.bands.map(b => b.share));
  const bandLabel = (b: AgeBand) => (b.from === null ? t('ageUnder', (b.to as number) + 1) : b.to === null ? t('ageFrom', b.from) : `${b.from}–${b.to}`);

  // Timeline axis: month 0 is where the months-left count starts (this month, or January of a future planning year).
  const SPAN = 120;
  const ref = S.year === now.getFullYear() ? now.getMonth() : 0;
  const pos = (mo: number) => (Math.min(SPAN, Math.max(0, mo)) / SPAN) * 100;
  const ticks = Array.from({ length: 11 }, (_, k) => ({ year: S.year + k, at: k * 12 - ref })).filter(x => x.at >= 0 && x.at <= SPAN);

  const scIn: [TextKey, string][] = [
    ['scG', fmt1(S.sc.growth, lang)], ['scPr', fmt1(S.sc.prod, lang)], ['scA', String(S.sc.sage)], ['scL', String(S.sc.loss)],
    ['scAp', String(S.sc.app)], ['scI', String(S.sc.intl)], ['scD', String(S.sc.dom)],
  ];
  const scOut: [string, number][] = [
    [t('sc1'), sc.addDemand], [t('sc2'), sc.netGrowth], [t('sc3', S.sc.sage), sc.retiring], [t('sc4'), sc.buffer],
    [t('sc5'), sc.apprentices], [t('sc6'), sc.intl], [t('sc7'), sc.dom],
  ];

  return (
    <div className="print-report" lang={lang}>
      <header className="pr-head">
        <div className="pr-brand"><BrandMark size={40} /><div><b>Wings49 HR</b><br />Skill Runway</div></div>
        <div className="pr-meta">{t('repDate', date)}<br />{t('repBasis', S.year, S.ret, m.people)}</div>
      </header>
      <h1>{t('repTitle')}</h1>
      <nav className="pr-toc" aria-label={t('repToc')}>
        <b>{t('repToc')}</b>
        <ol>{sections.map(k => <li key={k}>{t(k)}</li>)}<li className="pr-toc-app">{t('repSecAppendix')}</li></ol>
      </nav>

      <section className="pr-sec">
        <H n={1} />
        <div className="pr-metrics">
          {([[m.people, t('mPeople')], [m.r2, t('mR2')], [m.r5, t('mR5')], [m.r10, t('mR10')], [m.high, t('mHi')]] as [number, string][]).map(([v, l]) => (
            <div key={l}><b>{v}</b><span>{l}</span></div>
          ))}
        </div>
        <p><Rich text={mean} /></p>
        {m.topTight > 0 && <p><Rich text={t(m.topTight === 1 ? 'mktSum1' : 'mktSum', m.topTight, m.topCount)} /></p>}
      </section>

      <section className="pr-sec">
        <H n={2} />
        <p><Rich text={t('repAgeSum', num1(age.avg), num1(age.median), age.over55, m.people, age.under35)} /></p>
        <div className="pr-bars">
          {age.bands.map(b => (
            <div className="pr-bar-row" key={bandLabel(b)}>
              <span className="pr-bar-l">{bandLabel(b)}</span>
              <span className="pr-bar-track"><span className={'pr-bar-fill' + (b.from !== null && b.from >= 55 ? ' old' : '')} style={{ width: (b.share / maxShare) * 100 + '%' }} /></span>
              <span className="pr-bar-v">{b.count} · {b.share} %</span>
            </div>
          ))}
        </div>
        <h3>{t('repSecTimeline')}</h3>
        {bars.length ? (
          <table>
            <thead><tr><th>{t('year')}</th><th>{t('hCount')}</th><th>{t('hRoles')}</th></tr></thead>
            <tbody>{bars.map(b => <tr key={b.offset}><td>{b.offset === 0 ? t('nowLbl') : b.year}</td><td>{b.count}</td><td>{b.people.map(p => p.role).join(', ')}</td></tr>)}</tbody>
          </table>
        ) : <p>{t('chartEmpty')}</p>}
      </section>

      <section className="pr-sec">
        <H n={3} />
        <p>{t('repRoleP')}</p>
        {roles.length === 0 ? <p>{t('repRoleNone')}</p> : (
        <table>
          <thead><tr><th>{t('hRole')}</th><th>{t('hCount')}</th><th>{t('hAvgAge')}</th><th>{t('hMaxUrg')}</th><th>{t('hFirstRet')}</th><th>{t('mH10')}</th><th>{t('hMkt')}</th><th>{t('hSingle')}</th></tr></thead>
          <tbody>
            {roles.map(r => (
              <tr key={r.key}>
                <td>{r.role}</td><td>{r.people}</td><td>{num1(r.avgAge)}</td><td>{t(r.band)} ({r.maxRisk})</td>
                <td>{r.firstRet}</td><td>{r.r10}</td><td>{t(r.market)}</td><td className={r.single ? 'pr-flag' : ''}>{r.single ? t('yes') : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
        {allRoles.length > roles.length && <p className="pr-small">{t(allRoles.length - roles.length === 1 ? 'repRoleMore1' : 'repRoleMore', allRoles.length - roles.length)}</p>}
        <h3>{t('repSecDept')}</h3>
        <table>
          <thead><tr><th>{t('thDept')}</th><th>{t('hCount')}</th><th>{t('mH10')}</th><th>{t('hScore')}</th></tr></thead>
          <tbody>{depts.map(d => <tr key={d.dept}><td>{d.dept}</td><td>{d.people}</td><td>{d.leaving}</td><td>{Math.round(d.avg)} ({t(d.band)})</td></tr>)}</tbody>
        </table>
      </section>

      <section className="pr-sec">
        <H n={4} />
        <table>
          <thead><tr><th>{t('mHRole')}</th><th>{t('mHYou')}</th><th>{t('mH10')}</th><th>{t('mHState')}</th><th>{t('mHMean')}</th></tr></thead>
          <tbody>
            {groups.map(g => (
              <tr key={g.key}>
                <td>{g.ba ? `${g.ba.name} (${levelLabel(g.ba, lang)})` : g.role}</td><td>{g.people}</td><td>{g.r10}</td>
                <td>{t(g.status)}{g.ba ? ' · ' + scoreText(g.ba, i18n) : ''}</td>
                <td>{t(g.ba ? (`mean_${g.status}` as TextKey) : 'mean_Nodata')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pr-sec">
        <H n={5} />
        {loss.rows.length === 0 ? <p>{t('repLossNone', loss.horizon)}</p> : (
          <>
            <p><Rich text={loss.rows.length === 1 ? t('repLoss1', loss.horizon) : t('repLossN', loss.rows.length, loss.horizon)} />
              {loss.withExp > 0 && <> <Rich text={t('repLossYears', loss.yearsAll, loss.years5)} />{loss.withExp < loss.rows.length && <> {t('repLossPartial', loss.withExp, loss.rows.length)}</>}</>}
            </p>
            {loss.emptiedRoles.length > 0 && <p><Rich text={loss.emptiedRoles.length === 1 ? t('repLossEmpty1', loss.emptiedRoles[0]) : (loss.emptiedRoles.length <= 5 ? t('repLossEmptyN', loss.emptiedRoles.length, loss.emptiedRoles.join(', ')) : t('repLossEmptyMany', loss.emptiedRoles.length))} /></p>}
            {loss.certs.length > 0 && (
              <p className="pr-certs"><b>{t('repLossCerts')}</b> {loss.certs.map(([c, n]) => <span key={c} className="pr-chip">{c}{n > 1 ? ` × ${n}` : ''}</span>)}</p>
            )}
            <table>
              <thead><tr><th>{t('hRole')}</th><th>{t('thDept')}</th><th>{t('hRet')}</th><th>{t('hImp')}</th><th>{t('hExp')}</th><th>{t('hCerts')}</th><th>{t('hEmptied')}</th></tr></thead>
              <tbody>
                {loss.rows.map(({ e, certs, emptied }) => (
                  <tr key={e.uid + e.n}>
                    <td>{e.role}</td><td>{e.dept}</td><td>{retLabel(e, lang)}</td><td>{t(e.importance)}</td>
                    <td>{e.exp === null ? '–' : t('expYears', e.exp)}</td><td>{certs.join(', ') || '–'}</td>
                    <td className={emptied ? 'pr-flag' : ''}>{emptied ? t('yes') : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {!loss.hasDetail && <p className="pr-tip">{t('repLossNoDetail')}</p>}
      </section>

      <section className="pr-sec">
        <H n={6} />
        {plan.rows.length === 0 ? <p>{t('repPlanNone')}</p> : (
          <>
            <p>{t('repPlanP', S.dom)}</p>
            <div className="pr-gantt">
              <div className="pr-g-row pr-g-axis">
                <span className="pr-g-l" />
                <span className="pr-g-track">
                  {ticks.map(x => <span key={x.year} className="pr-g-tick" style={{ left: pos(x.at) + '%' }}>{x.at === 0 && x.year === S.year && ref > 0 ? t('nowLbl') : x.year}</span>)}
                </span>
                <span className="pr-g-v" />
              </div>
              {plan.rows.map(({ e, start, end }) => (
                <div className="pr-g-row" key={e.uid + e.n}>
                  <span className="pr-g-l"><b>{e.role}</b><small>{e.dept} · {t(e.band)}</small></span>
                  <span className="pr-g-track">
                    {ticks.map(x => <span key={x.year} className="pr-g-grid" style={{ left: pos(x.at) + '%' }} />)}
                    <span className={'pr-g-bar' + (start < 0 ? ' late' : '')} style={{ left: pos(start) + '%', width: Math.max(0.8, pos(end) - pos(start)) + '%' }} />
                    <span className="pr-g-end" style={{ left: pos(end) + '%' }} />
                  </span>
                  <span className={'pr-g-v' + (start < 0 ? ' late' : '')}>{short(start)}<small>{t('pRet', retLabel(e, lang))}</small></span>
                </div>
              ))}
            </div>
            <p className="pr-legend">
              <span><i className="pr-lg-bar" /> {t('legSearch')}</span>
              <span><i className="pr-lg-bar late" /> {t('legLate')}</span>
              <span><i className="pr-lg-end" /> {t('legRet')}</span>
            </p>
            {plan.more > 0 && <p className="pr-small">{t(plan.more === 1 ? 'repPlanMore1' : 'repPlanMore', plan.more)}</p>}
          </>
        )}
      </section>

      <section className="pr-sec">
        <H n={7} />
        {high.length === 0 ? <p>{t('repNoHigh')}</p> : (
          <ol className="pr-actions">
            {high.map(e => {
              const tight = isTight(e.market);
              return (
                <li key={e.uid + e.n}>
                  <b>{e.role}</b> · {e.dept} · {t('pRet', retLabel(e, lang))} · {timingText(routes(e, S)[0], t)}
                  <ul>
                    <li>{e.importance === 'High' ? t('st1a') : t('st1b')}</li>
                    <li>{e.importance === 'High' ? t('st2a', S.transfer) : t('st2b', S.ramp)}</li>
                    <li>{tight ? t('st3a') : e.ba ? t('st3b') : t('st3c')}</li>
                  </ul>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="pr-sec">
        <H n={8} />
        <p>{t('repScenP')}</p>
        <div className="pr-scen">
          <table>
            <thead><tr><th colSpan={2}>{t('repScenIn')}</th></tr></thead>
            <tbody>{scIn.map(([k, v]) => <tr key={k}><td>{t(k)}</td><td className="pr-num">{v}</td></tr>)}</tbody>
          </table>
          <table>
            <thead><tr><th colSpan={2}>{t('repScenOut')}</th></tr></thead>
            <tbody>
              {scOut.map(([l, v]) => <tr key={l}><td>{l}</td><td className="pr-num">{fmt1(v, lang)}</td></tr>)}
              <tr className="pr-total"><td>{t('sc8')}</td><td className="pr-num">{fmt1(sc.gap, lang)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="pr-sec">
        <H n={9} />
        <ol className="pr-method">
          {(['how1', 'how2', 'how3', 'how4', 'how5'] as const).map(k => <li key={k}><Rich text={t(k)} /></li>)}
        </ol>
        <p className="pr-small">{t('mktSrc')}</p>
        <p className="pr-small">{t('foot1')}</p>
        <p className="pr-small">{t('repPrivacy')}</p>
      </section>

      <section className="pr-sec pr-appendix">
        <h2>{t('repSecAppendix')}</h2>
        <table className="pr-people">
          <thead><tr><th>{t('hNr')}</th><th>{t('hRole')}</th><th>{t('thDept')}</th><th>{t('hAge')}</th><th>{t('hRet')}</th><th>{t('hImp')}</th><th>{t('hUrg')}</th><th>{t('hMkt')}</th><th>{t('hLocalM')}</th><th>{t('hAbroadM')}</th><th>{t('hTrainM')}</th></tr></thead>
          <tbody>
            {people.map((e, i) => (
              <tr key={e.uid + e.n}>
                <td>{i + 1}</td><td>{e.role}</td><td>{e.dept}</td><td>{e.ageNow}</td><td>{retLabel(e, lang)}</td><td>{t(e.importance)}</td>
                <td>{t(e.band)} ({e.risk})</td><td>{t(e.market)}</td>
                {routes(e, S).map(x => <td key={x.kind} className={'pr-t ' + (x.slack < 0 ? 'late' : '')}>{short(x.slack)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
