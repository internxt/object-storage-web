import { useTranslation } from 'react-i18next';
import { QuestionIcon } from '@phosphor-icons/react';
import { T } from '../sub-account/tokens';

const HELP_CENTER_URL = 'https://help.internxt.com/en/collections/10286865-internxt-s3';

/**
 * Opens the Internxt S3 Help Center in a new tab.
 *
 * It carries the Internxt brand, so render it only on consoles confirmed to be unbranded.
 */
export const HelpCenterLink = () => {
  const { t } = useTranslation('common');

  return (
    <a
      href={HELP_CENTER_URL}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        height: 36,
        padding: '0 12px',
        border: `1px solid ${T.gray20}`,
        borderRadius: 8,
        fontSize: 13,
        fontWeight: 500,
        color: T.gray60,
        textDecoration: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <QuestionIcon size={15} />
      {t('helpCenter.label')}
    </a>
  );
};
