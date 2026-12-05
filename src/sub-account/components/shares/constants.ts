import type { BODY_STATE } from '../../../components/settings/MembersTable';
import { ShareListItem } from '../../services/share.service';
import { ListStatus } from '../../hooks/listLoad';

export const NO_VALUE = '—';

export const COLUMN_KEYS = [
  { key: 'resource', labelKey: 'shares.columnResource', width: '2.4fr' },
  { key: 'creator', labelKey: 'shares.columnCreator', width: '1.4fr' },
  { key: 'type', labelKey: 'shares.columnType', width: '0.8fr' },
  { key: 'access', labelKey: 'shares.columnAccess', width: '1fr' },
  { key: 'created', labelKey: 'shares.columnCreated', width: '1fr' },
  { key: 'actions', labelKey: null, width: '80px' },
] as const;

export const GRID_TEMPLATE = COLUMN_KEYS.map((column) => column.width).join(' ');

export const shareResourcePath = (share: ShareListItem) => `${share.bucket}/${share.objectKey}`;

export const shareTypeLabelKey = (share: ShareListItem) => (share.isFolder ? 'shares.folder' : 'shares.file');

export const shareAccessLabelKey = (share: ShareListItem) =>
  share.isPublic ? 'shares.accessPublic' : 'shares.accessMembers';

export const toBodyState = (status: ListStatus, count: number): BODY_STATE | 'error' => {
  if (status !== 'ready') return status;
  return count === 0 ? 'empty' : 'items';
};
