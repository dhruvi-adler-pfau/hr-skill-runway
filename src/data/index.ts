import raw from './ba.generated.json';
import sample from '../../data/sample_employees.json';
import { BaMatcher, type BaData } from '../core/ba';
import type { Importance, PersonInput } from '../core/types';

export const BA_DATA = raw as unknown as BaData;
export const matcher = new BaMatcher(BA_DATA);

/** Fictional 50-person sample (workbook sheet Sample_Employees). */
/** Example certificates by role, so the "what would be lost" part of the report has something to show. Fictional. */
const SAMPLE_CERTS: [RegExp, string][] = [
  [/meister/i, 'Meisterbrief'],
  [/bilanzbuchhalter/i, 'Bilanzbuchhalter/in (IHK)'],
  [/maschinist|bagger|bohrgerät|bohranlage/i, 'Baumaschinenführerschein'],
  [/elektr|PV|obermonteur/i, 'Elektrofachkraft'],
  [/SHK|kundendienst/i, 'Sachkunde Kältemittel'],
  [/bauleiter|projektleiter|geschäftsführer|leiter\/in|kolonnenführer|obermonteur/i, 'Ausbildereignung (AEVO)'],
];

export function sample50(): PersonInput[] {
  const year = new Date().getFullYear();
  return sample.map((x, i) => {
    const trainee = /auszubild/i.test(x.role);
    const certs = trainee ? [] : SAMPLE_CERTS.filter(([re]) => re.test(x.role)).map(([, c]) => c);
    return {
      uid: 's50-' + i, id: x.id, role: x.role, dept: x.department, birthYear: x.birthYear, birthMonth: null, age: null, importance: x.importance as Importance,
      exp: trainee ? 1 : Math.max(1, Math.min(45, year - x.birthYear - 20 - (i % 4) * 3)),
      certs: [...new Set(certs)].join(', '),
    };
  });
}

const SMALL_IDS = ['BEE-001', 'BEE-004', 'BEE-006', 'BEE-009', 'BEE-013', 'BEE-014', 'BEE-016', 'BEE-021', 'BEE-024', 'BEE-030', 'BEE-041', 'BEE-046'];

/** The 12-person example shown on first load. */
export function sampleSmall(): PersonInput[] {
  return sample50().filter(x => SMALL_IDS.includes(x.id)).map((x, i) => ({ ...x, uid: 's12-' + i, id: '' }));
}
