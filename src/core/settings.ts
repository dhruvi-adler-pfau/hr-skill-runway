import type { Settings } from './types';

/**
 * Standard constants (handover section 5, workbook sheet "Einstellungen_Settings").
 * The planning year defaults to the current calendar year, as in the prototype and workbook.
 */
export function defaultSettings(year: number = new Date().getFullYear()): Settings {
  return {
    year,
    ret: 67,
    hi: 70,
    med: 40,
    dom: 6,
    intl: 12,
    transfer: 12,
    ramp: 3,
    w: [0.3, 0.25, 0.2, 0.15, 0.1],
    sc: { growth: 20, prod: 10, sage: 69, loss: 3, app: 4, intl: 2, dom: 2 },
  };
}

/** Bounds for user-editable settings; values outside are clamped so the page never breaks. */
export const SETTING_LIMITS = {
  year: [2000, 2100],
  ret: [55, 75],
  hi: [0, 100],
  med: [0, 100],
  dom: [0, 120],
  intl: [0, 120],
  transfer: [0, 60],
  ramp: [0, 10],
  w: [0, 1],
  /** Business growth (%): a company can also shrink. */
  sc: [-100, 1000],
  /** Numbers of people in the scenario (leavers, apprentices, hires): never negative. */
  count: [0, 1000],
  /** Productivity change: below −90 % the scenario would divide by (almost) zero. */
  prod: [-90, 1000],
} as const;

/** Bounds for one scenario field. */
export function scenarioLimits(k: keyof Settings['sc']): readonly [number, number] {
  if (k === 'growth') return SETTING_LIMITS.sc;
  if (k === 'prod') return SETTING_LIMITS.prod;
  if (k === 'sage') return SETTING_LIMITS.ret;
  return SETTING_LIMITS.count;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Maximum people per team list (file upload and manual entry). */
export const MAX_PEOPLE = 1000;
/** Maximum upload size in MB. */
export const MAX_FILE_MB = 5;
/** Plausible age range; rows outside are flagged and not counted. */
export const MIN_AGE = 14;
export const MAX_AGE = 90;
