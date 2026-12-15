import { useI18n } from '../i18n';
import { pathFor } from '../routes';

export function NotFoundPage() {
  const { t, lang } = useI18n();
  return (
    <section className="sect legal">
      <div className="wrap narrow">
        <h1>{t('notFoundH')}</h1>
        <p>{t('notFoundP')}</p>
        <p><a className="btn primary" href={pathFor(lang, 'calculator')}>{t('backToTool')}</a></p>
      </div>
    </section>
  );
}
