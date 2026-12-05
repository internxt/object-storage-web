import { useTranslation } from 'react-i18next';
import Input from '../../../components/Input';
import { T } from '../../tokens';
import { StatPlaceholder } from '../ListStates';
import { ListStatus } from '../../hooks/listLoad';

interface SharesCardHeaderProps {
  totalCount: number;
  status: ListStatus;
  search: string;
  onSearchChange: (value: string) => void;
}

export const SharesCardHeader = ({ totalCount, status, search, onSearchChange }: SharesCardHeaderProps) => {
  const { t } = useTranslation('subaccount');
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', gap: 16 }}
    >
      <div>
        <p style={{ fontSize: 16, fontWeight: 600, color: T.gray100 }}>{t('shares.title')}</p>
        <p style={{ fontSize: 13, color: T.gray50, marginTop: 2 }}>
          {status === 'ready' ? (
            t('shares.linkCount', { count: totalCount })
          ) : status === 'loading' ? (
            <StatPlaceholder status="loading" width={80} height={12} />
          ) : (
            ' '
          )}
        </p>
      </div>
      <div style={{ width: 280 }}>
        <Input
          variant="search"
          placeholder={t('shares.searchPlaceholder')}
          value={search}
          onChange={onSearchChange}
          onClear={() => onSearchChange('')}
        />
      </div>
    </div>
  );
};
