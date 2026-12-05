import { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { WarningIcon } from '@phosphor-icons/react';
import Skeleton, { SkeletonTheme } from 'react-loading-skeleton';
import { T } from '../tokens';
import { ListStatus } from '../hooks/listLoad';

export type SkeletonCell = 'tile' | 'icon' | 'text' | 'pill' | 'checkbox' | 'none';

const TEXT_WIDTHS = ['55%', '40%', '62%', '35%', '48%'];

const SkeletonCellContent = ({ cell, row }: { cell: SkeletonCell; row: number }) => {
  if (cell === 'none') return <span />;
  if (cell === 'checkbox') return <Skeleton width={16} height={16} />;
  if (cell === 'pill') return <Skeleton width={70} height={20} borderRadius={999} />;
  if (cell === 'text') return <Skeleton width="65%" height={14} />;
  const iconSize = cell === 'tile' ? 32 : 20;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <Skeleton width={iconSize} height={iconSize} borderRadius={cell === 'tile' ? 8 : 4} />
      <div style={{ flex: 1, paddingRight: 16 }}>
        <Skeleton width={TEXT_WIDTHS[row % TEXT_WIDTHS.length]} height={14} />
      </div>
    </div>
  );
};

interface ListSkeletonRowsProps {
  cells: SkeletonCell[];
  gridTemplateColumns: string;
  rowHeight: number;
  padding?: string;
  rows?: number;
}

/** Placeholder rows with the same geometry as the real rows, so nothing shifts when data arrives. */
export const ListSkeletonRows = ({
  cells,
  gridTemplateColumns,
  rowHeight,
  padding = '0 24px',
  rows = 5,
}: ListSkeletonRowsProps) => {
  const { t } = useTranslation('subaccount');
  const rowStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns,
    alignItems: 'center',
    padding,
    height: rowHeight,
    borderBottom: `1px solid ${T.gray15}`,
  };
  return (
    <SkeletonTheme baseColor={T.gray15} highlightColor={T.gray10}>
      <div aria-busy="true" aria-label={t('listStates.loadingAriaLabel')}>
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} style={rowStyle}>
            {cells.map((cell, column) => (
              <SkeletonCellContent key={column} cell={cell} row={row} />
            ))}
          </div>
        ))}
      </div>
    </SkeletonTheme>
  );
};

interface ListErrorStateProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export const ListErrorState = ({ title, message, onRetry }: ListErrorStateProps) => {
  const { t } = useTranslation('subaccount');
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        padding: '56px 24px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          background: '#FEF2F2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <WarningIcon size={24} color={T.red} aria-hidden="true" />
      </div>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: T.gray100 }}>{title}</p>
      <p style={{ margin: 0, fontSize: 13, color: T.gray60, maxWidth: 360, wordBreak: 'break-word' }}>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        style={{
          marginTop: 6,
          height: 36,
          padding: '0 14px',
          border: `1px solid ${T.gray20}`,
          borderRadius: 8,
          background: T.white,
          color: T.gray80,
          fontSize: 13,
          fontWeight: 500,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        {t('listStates.retry')}
      </button>
    </div>
  );
};

interface StatPlaceholderProps {
  status: Exclude<ListStatus, 'ready'>;
  height: number;
  width: number;
}

export const StatPlaceholder = ({ status, height, width }: StatPlaceholderProps) =>
  status === 'loading' ? (
    <SkeletonTheme baseColor={T.gray15} highlightColor={T.gray10}>
      <Skeleton width={width} height={height} />
    </SkeletonTheme>
  ) : (
    <span style={{ color: T.gray50, fontWeight: 400 }}>—</span>
  );
