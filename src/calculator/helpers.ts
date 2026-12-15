import levels from '../../data/levels.json';
import type { BaMatch, PersonResult, Route } from '../core/types';
import { fmt1, monthNames, type I18n } from '../i18n';

type T = I18n['t'];

export function timingText(r: Route, t: T): string {
  if (r.slack < 0) return t('startLate', -r.slack);
  if (r.slack === 0) return t('startNow');
  return t('startIn', r.slack);
}

export const timingClass = (r: Route) => (r.slack < 0 ? 'late' : r.slack <= 12 ? 'soon' : 'good');

export function retLabel(e: PersonResult, lang: 'de' | 'en'): string {
  return (e.birthMonth && e.birthYear !== null ? monthNames(lang)[e.birthMonth - 1] + ' ' : '') + e.retYear;
}

export function levelLabel(b: BaMatch, lang: 'de' | 'en'): string {
  return lang === 'de' ? b.level : (levels as Record<string, string>)[b.level] ?? b.level;
}

export function scoreText(b: BaMatch, i: I18n): string {
  return (b.score === null ? i.t('noRating') : i.t('score', fmt1(b.score, i.lang))) + (b.closest ? ', ' + i.t('approxT') : '');
}
