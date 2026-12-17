import { useTranslation } from 'react-i18next';
import { QuestionIcon } from '@phosphor-icons/react';
import { T } from '../sub-account/tokens';

const HELP_CENTER_URL = 'https://help.internxt.com/en/collections/10286865-internxt-s3';

/**
 * Opens a Help Center in a new tab: the Internxt S3 Help Center unless a partner's `url` is given.
 */
export const HelpCenterLink = ({ url = HELP_CENTER_URL }: { url?: string }) => {
  const { t } = useTranslation('common');

  return (
    <button
      onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
      aria-label={t('helpCenter.label')}
      title={t('helpCenter.label')}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        marginRight: 12,
        background: 'transparent',
        border: 'none',
        borderRadius: '50%',
        color: T.gray60,
        cursor: 'pointer',
      }}
    >
      <QuestionIcon size={20} />
    </button>
  );
};
