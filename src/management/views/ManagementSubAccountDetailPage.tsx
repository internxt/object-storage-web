import { useMemo } from 'react';
import { SubAccountDetailPage } from './SubAccountDetailPage';
import { managementService } from '../services/management.service';
import { useManagement } from '../context/useManagement';

export const ManagementSubAccountDetailPage = () => {
  const { isOwner, isSales } = useManagement();
  const service = useMemo(
    () => (isSales ? { ...managementService, migrateSubAccountToNewConsole: undefined } : managementService),
    [isSales],
  );

  return (
    <SubAccountDetailPage
      service={service}
      deleteSubAccount={isOwner ? managementService.deleteSubAccount : undefined}
    />
  );
};
