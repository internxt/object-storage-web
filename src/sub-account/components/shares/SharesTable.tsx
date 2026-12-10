import { useTranslation } from 'react-i18next';
import { card } from '../../tokens';
import { ShareListItem } from '../../services/share.service';
import { ListStatus } from '../../types';
import { COLUMN_KEYS, GRID_TEMPLATE, toBodyState } from './constants';
import { headerCell, headerRow } from './styles';
import { ListErrorState, ListSkeletonRows } from '../ListStates';
import { SharesCardHeader } from './SharesCardHeader';
import { SharesEmptyState } from './SharesEmptyState';
import { ShareRow } from './ShareRow';

interface SharesTableProps {
  shares: ShareListItem[];
  totalCount: number;
  status: ListStatus;
  loadErrorMessage: string;
  onRetry: () => void;
  search: string;
  onSearchChange: (value: string) => void;
  onRevoke: (share: ShareListItem) => void;
  canToggleVisibility: (share: ShareListItem) => boolean;
  onToggleVisibility: (share: ShareListItem) => void;
}

export const SharesTable = ({
  shares,
  totalCount,
  status,
  loadErrorMessage,
  onRetry,
  search,
  onSearchChange,
  onRevoke,
  canToggleVisibility,
  onToggleVisibility,
}: SharesTableProps) => {
  const { t } = useTranslation('subaccount');
  const bodyState = toBodyState(status, shares.length);

  const renderBody = () => {
    switch (bodyState) {
      case 'error':
        return <ListErrorState title={t('shares.loadError')} message={loadErrorMessage} onRetry={onRetry} />;
      case 'loading':
        return (
          <ListSkeletonRows
            cells={['tile', 'text', 'text', 'pill', 'text', 'none']}
            gridTemplateColumns={GRID_TEMPLATE}
            rowHeight={56}
          />
        );
      case 'empty':
        return <SharesEmptyState hasSearch={!!search} />;
      case 'items':
        return shares.map((share) => (
          <ShareRow
            key={share.id}
            share={share}
            onRevoke={() => onRevoke(share)}
            onToggleVisibility={canToggleVisibility(share) ? () => onToggleVisibility(share) : undefined}
          />
        ));
    }
  };

  return (
    <div style={{ ...card, overflow: 'hidden' }}>
      <SharesCardHeader totalCount={totalCount} status={status} search={search} onSearchChange={onSearchChange} />

      <div role="row" style={headerRow}>
        {COLUMN_KEYS.map((column) => (
          <span key={column.key} style={headerCell}>
            {column.labelKey ? t(column.labelKey) : ''}
          </span>
        ))}
      </div>

      {renderBody()}
    </div>
  );
};
