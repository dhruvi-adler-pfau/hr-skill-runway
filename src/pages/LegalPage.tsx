import type { ReactNode } from 'react';
import { CONTACT } from '../components/Layout';
import { useI18n, type Lang } from '../i18n';
import { pathFor } from '../routes';

/**
 * DRAFT legal texts. Everything in [square brackets] must be completed, and the whole text
 * reviewed by the legal team and the data protection officer before launch (handover section 9).
 */
type Section = { h: string; body: ReactNode };

const PH = ({ children }: { children: ReactNode }) => <mark className="ph">[{children}]</mark>;

const privacy: Record<Lang, { title: string; intro: ReactNode; sections: Section[] }> = {
  de: {
    title: 'Datenschutzerklärung',
    intro: <>Diese Erklärung beschreibt, wie beim Wings49 HR Skill Runway („Rechner“) mit Daten umgegangen wird.</>,
    sections: [
      { h: '1. Verantwortlicher', body: <p><PH>Firmenname, Rechtsform</PH><br /><PH>Straße, PLZ Ort</PH><br />E-Mail: <a href={'mailto:' + CONTACT.email}>{CONTACT.email}</a><br />Datenschutzbeauftragte/r: <PH>Name und Kontakt</PH></p> },
      { h: '2. Ihre Eingaben im Rechner', body: <><p>Alle Eingaben (Beruf, Geburtsjahr, Geburtsmonat, Abteilung, Wichtigkeit) und hochgeladene Dateien werden ausschließlich in Ihrem Browser verarbeitet. Sie werden nicht an unseren Server oder an Dritte übertragen. Wenn Sie die Seite schließen oder neu laden, sind die Eingaben gelöscht – außer Sie schalten „Liste in diesem Browser speichern“ ein. Dann bleiben Liste und Einstellungen im lokalen Speicher Ihres Browsers (localStorage) auf diesem Gerät, bis Sie die Option ausschalten; dabei wird die gespeicherte Liste gelöscht. Berichte (PDF) und Exporte (CSV) entstehen ebenfalls nur in Ihrem Browser.</p><p>Bitte geben Sie keine Namen oder Personalnummern ein. Auch Beruf und Geburtsjahr können in kleinen Betrieben eine Person erkennbar machen. Der Rechner ist eine Planungshilfe und nicht für Entscheidungen über einzelne Beschäftigte gedacht (AGG, Mitbestimmung des Betriebsrats).</p></> },
      { h: '3. Bereitstellung der Website (Server-Logdateien)', body: <p>Beim Aufruf der Seite verarbeitet unser Hosting-Anbieter <PH>Name, Sitz in der EU</PH> technisch notwendige Daten (IP-Adresse, Datum und Uhrzeit, aufgerufene Datei, Browsertyp) zur Auslieferung und Absicherung der Website. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO. Die Logdateien werden nach <PH>Anzahl</PH> Tagen gelöscht. Mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung.</p> },
      { h: '4. Speicherung der Sprachwahl', body: <p>Wenn Sie die Sprache ändern, speichern wir Ihre Wahl („de“ oder „en“) im lokalen Speicher Ihres Browsers (localStorage), damit die Seite beim nächsten Besuch in dieser Sprache erscheint. Dies ist für die von Ihnen gewünschte Funktion erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG). Es werden keine Cookies, keine Analyse- oder Tracking-Werkzeuge und keine Schriftarten oder Skripte von fremden Servern verwendet.</p> },
      { h: '5. Kontakt per E-Mail', body: <p>Wenn Sie uns per E-Mail schreiben, verarbeiten wir Ihre Angaben zur Bearbeitung der Anfrage (Art. 6 Abs. 1 lit. b bzw. f DSGVO) und löschen sie, wenn sie nicht mehr benötigt werden.</p> },
      { h: '6. Ihre Rechte', body: <p>Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde, z. B. <PH>zuständige Behörde</PH>.</p> },
      { h: '7. Stand', body: <p><PH>Datum</PH></p> },
    ],
  },
  en: {
    title: 'Privacy policy',
    intro: <>This policy describes how data is handled in the Wings49 HR Skill Runway (“calculator”). The German version is legally binding.</>,
    sections: [
      { h: '1. Controller', body: <p><PH>Company name, legal form</PH><br /><PH>Street, postcode, city</PH><br />Email: <a href={'mailto:' + CONTACT.email}>{CONTACT.email}</a><br />Data protection officer: <PH>name and contact</PH></p> },
      { h: '2. What you enter in the calculator', body: <><p>Everything you enter (job role, birth year, birth month, department, importance) and any file you upload is processed only in your browser. It is not sent to our server or to third parties. When you close or reload the page, your entries are gone – unless you turn on “Keep the list in this browser”. Then the list and settings stay in your browser’s local storage on this device until you turn the option off, which deletes the saved list. Reports (PDF) and exports (CSV) are also created only in your browser.</p><p>Please do not enter names or staff IDs. Even job role and birth year can identify a person in a small company. The calculator is a planning aid, not a basis for decisions about individual employees (German anti-discrimination law AGG, works council rights).</p></> },
      { h: '3. Hosting (server log files)', body: <p>When you open the page, our hosting provider <PH>name, based in the EU</PH> processes technically necessary data (IP address, date and time, requested file, browser type) to deliver and secure the website. Legal basis: Art. 6(1)(f) GDPR. Log files are deleted after <PH>number</PH> days. A data processing agreement is in place.</p> },
      { h: '4. Remembering your language', body: <p>When you change the language, your choice (“de” or “en”) is saved in your browser’s local storage so the page opens in that language next time. This is necessary for the function you requested (Section 25(2) no. 2 TDDDG). We use no cookies, no analytics or tracking tools, and no fonts or scripts from third-party servers.</p> },
      { h: '5. Contact by email', body: <p>If you email us, we process your details to handle your request (Art. 6(1)(b) or (f) GDPR) and delete them when no longer needed.</p> },
      { h: '6. Your rights', body: <p>You have the right of access, rectification, erasure, restriction of processing, data portability and objection, and the right to lodge a complaint with a supervisory authority, e.g. <PH>competent authority</PH>.</p> },
      { h: '7. Last updated', body: <p><PH>date</PH></p> },
    ],
  },
};

const imprint: Record<Lang, { title: string; intro: ReactNode; sections: Section[] }> = {
  de: {
    title: 'Impressum',
    intro: <>Angaben gemäß § 5 DDG</>,
    sections: [
      { h: 'Anbieter', body: <p><PH>Firmenname, Rechtsform</PH><br /><PH>Straße und Hausnummer</PH><br /><PH>PLZ Ort</PH><br />Deutschland</p> },
      { h: 'Vertreten durch', body: <p><PH>Geschäftsführung</PH></p> },
      { h: 'Kontakt', body: <p>E-Mail: <a href={'mailto:' + CONTACT.email}>{CONTACT.email}</a><br />Telefon: <PH>Telefonnummer</PH><br />Web: <a href={CONTACT.web} rel="noopener noreferrer">{CONTACT.webLabel}</a></p> },
      { h: 'Registereintrag', body: <p>Registergericht: <PH>Amtsgericht</PH><br />Registernummer: <PH>HRB …</PH></p> },
      { h: 'Umsatzsteuer-ID', body: <p><PH>USt-IdNr. gemäß § 27a UStG</PH></p> },
      { h: 'Verantwortlich für den Inhalt', body: <p><PH>Name, Anschrift (§ 18 Abs. 2 MStV)</PH></p> },
      { h: 'Hinweis zu den Arbeitsmarktdaten', body: <p>Quelle: Bundesagentur für Arbeit, Fachkräfteengpassanalyse 2025. Die Ergebnisse des Rechners sind eine Planungshilfe ohne Gewähr und keine Rechtsberatung.</p> },
    ],
  },
  en: {
    title: 'Imprint',
    intro: <>Information according to Section 5 DDG (German Digital Services Act)</>,
    sections: [
      { h: 'Provider', body: <p><PH>Company name, legal form</PH><br /><PH>Street and number</PH><br /><PH>Postcode, city</PH><br />Germany</p> },
      { h: 'Represented by', body: <p><PH>Managing director(s)</PH></p> },
      { h: 'Contact', body: <p>Email: <a href={'mailto:' + CONTACT.email}>{CONTACT.email}</a><br />Phone: <PH>phone number</PH><br />Web: <a href={CONTACT.web} rel="noopener noreferrer">{CONTACT.webLabel}</a></p> },
      { h: 'Commercial register', body: <p>Register court: <PH>local court</PH><br />Register number: <PH>HRB …</PH></p> },
      { h: 'VAT ID', body: <p><PH>VAT ID according to Section 27a UStG</PH></p> },
      { h: 'Responsible for content', body: <p><PH>name, address (Section 18(2) MStV)</PH></p> },
      { h: 'Job market data', body: <p>Source: Bundesagentur für Arbeit (German Federal Employment Agency), Fachkräfteengpassanalyse 2025. The calculator’s results are a planning aid without warranty and not legal advice.</p> },
    ],
  },
};

export function LegalPage({ page }: { page: 'privacy' | 'imprint' }) {
  const { t, lang } = useI18n();
  const c = (page === 'privacy' ? privacy : imprint)[lang];
  return (
    <section className="sect legal">
      <div className="wrap narrow">
        <p><a className="link" href={pathFor(lang, 'calculator')}>← {t('backToTool')}</a></p>
        <h1>{c.title}</h1>
        <p className="draft" role="note">{t('draftNote')}</p>
        <p className="lead">{c.intro}</p>
        {c.sections.map(s => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.body}
          </section>
        ))}
      </div>
    </section>
  );
}
