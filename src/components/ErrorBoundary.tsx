import { Component, type ContextType, type ReactNode } from 'react';
import { I18nContext } from '../i18n';
import { IconAlert } from './Icons';

/** Catches render errors so a bug never leaves a blank page. No error details or user data are sent anywhere. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  static contextType = I18nContext;
  declare context: ContextType<typeof I18nContext>;
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { t } = this.context;
    return (
      <div className="error-box big" role="alert">
        <IconAlert width={22} height={22} />
        <div>
          <strong>{t('errH')}</strong>
          <p>{t('errP')}</p>
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>{t('errBtn')}</button>
        </div>
      </div>
    );
  }
}
