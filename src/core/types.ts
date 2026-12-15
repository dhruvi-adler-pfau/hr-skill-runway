export type Importance = 'High' | 'Medium' | 'Low';
export type Band = 'High' | 'Medium' | 'Low';
export type MarketStatus = 'Strong' | 'Shortage' | 'Watch' | 'None' | 'Nodata';
export type SkillLevel = 'Fachkraft' | 'Spezialist' | 'Experte';

/** One row of the team list as the user entered or uploaded it. No names, ever. */
export interface PersonInput {
  /** Stable client-side key for React lists. Never shown, never exported. */
  uid: string;
  /** Optional staff ID from an uploaded file. Read, never shown. */
  id: string;
  role: string;
  dept: string;
  birthYear: number | null;
  /** 1–12 */
  birthMonth: number | null;
  /** Only used when no birth year is given (file upload with an Age column). */
  age: number | null;
  importance: Importance;
  /** Optional: years of experience in this job (0–60). Used for the "what would be lost" part of the report. */
  exp?: number | null;
  /** Optional: certificates and licences, free text (e.g. "Meisterbrief, Schweißschein"). */
  certs?: string;
}

export interface ScenarioSettings {
  growth: number;
  prod: number;
  sage: number;
  loss: number;
  app: number;
  intl: number;
  dom: number;
}

export interface Settings {
  /** Planning year: age = year − birth year. */
  year: number;
  /** Retirement age. */
  ret: number;
  /** Risk score from which the band is High. */
  hi: number;
  /** Risk score from which the band is Medium. */
  med: number;
  /** Months to hire locally. */
  dom: number;
  /** Months to hire from abroad. */
  intl: number;
  /** Months of knowledge handover for High importance roles. */
  transfer: number;
  /** Years an apprentice / internal trainee needs. */
  ramp: number;
  /** Weights: closeness to retirement, importance, role depth, department age, urgency. */
  w: [number, number, number, number, number];
  sc: ScenarioSettings;
}

export interface BaOccupation {
  code: string;
  /** German BA name. Stays German in both languages. */
  name: string;
  level: SkillLevel;
  /** 0–3, null = not rated */
  score: number | null;
}

export interface BaMatch extends BaOccupation {
  /** English description (rule matches only). */
  en: string | null;
  /** Rule marked as an approximation ("nächstliegende Zuordnung"). */
  closest: boolean;
  /** 'exact' or the rule key. */
  via: string;
}

export interface PersonResult {
  /** Index into the input list. */
  n: number;
  uid: string;
  role: string;
  dept: string;
  importance: Importance;
  birthYear: number | null;
  birthMonth: number | null;
  ageNow: number;
  yearsLeft: number;
  monthsLeft: number;
  risk: number;
  band: Band;
  retYear: number;
  ba: BaMatch | null;
  market: MarketStatus;
  exp: number | null;
  certs: string;
}

export interface Route {
  kind: 'local' | 'abroad' | 'train';
  need: number;
  slack: number;
}
