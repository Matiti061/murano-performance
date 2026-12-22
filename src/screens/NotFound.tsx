import { SearchX } from 'lucide-react';
import { Button, EmptyState } from '../components/ui';
import { useI18n } from '../lib/i18n';
import { navigate } from '../lib/router';

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="page">
      <EmptyState
        icon={SearchX}
        title={t('notFound.title')}
        text={t('notFound.text')}
        action={<Button variant="primary" onClick={() => navigate('', { replace: true })}>{t('nav.home')}</Button>}
      />
    </div>
  );
}
