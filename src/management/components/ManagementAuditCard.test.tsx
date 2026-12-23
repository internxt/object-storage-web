import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ManagementAuditCard } from './ManagementAuditCard';
import { ManagementAuditEvent, managementAuditService } from '../services/management-audit.service';
import { renderWithProviders } from '../../testing/render';

const event: ManagementAuditEvent = {
  id: 'event-id',
  actorEmail: 'owner@internxt.com',
  action: 'create',
  entityType: 'management',
  entityId: 'member-id',
  entitySnapshot: { email: 'sales@internxt.com', role: 'sales' },
  status: 'completed',
  error: null,
  ip: null,
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('ManagementAuditCard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when a sales member was added, then the event shows the role they were given', async () => {
    vi.spyOn(managementAuditService, 'getAuditEvents').mockResolvedValue({ items: [event], hasNextPage: false });

    renderWithProviders(<ManagementAuditCard />);

    expect(await screen.findByText(/As Sales/)).toBeInTheDocument();
  });

  test('when a member with accounts was deleted, then the event shows how many went to the owner', async () => {
    const entitySnapshot = {
      ...event.entitySnapshot,
      transferredAccounts: { wholesalers: 1, partners: 0, subAccounts: 983 },
    };
    vi.spyOn(managementAuditService, 'getAuditEvents').mockResolvedValue({
      items: [{ ...event, action: 'delete', entitySnapshot }],
      hasNextPage: false,
    });

    renderWithProviders(<ManagementAuditCard />);

    expect(await screen.findByText('Deleted member')).toBeInTheDocument();
    expect(screen.getByText(/1 wholesaler and 983 sub-accounts transferred to the owner/)).toBeInTheDocument();
  });

  test('when a member without accounts was deleted, then no transfer is shown', async () => {
    const entitySnapshot = {
      ...event.entitySnapshot,
      transferredAccounts: { wholesalers: 0, partners: 0, subAccounts: 0 },
    };
    vi.spyOn(managementAuditService, 'getAuditEvents').mockResolvedValue({
      items: [{ ...event, action: 'delete', entitySnapshot }],
      hasNextPage: false,
    });

    renderWithProviders(<ManagementAuditCard />);

    expect(await screen.findByText('Deleted member')).toBeInTheDocument();
    expect(screen.queryByText(/transferred to the owner/)).not.toBeInTheDocument();
  });

  test('when deleting a member failed, then no transfer is shown', async () => {
    const entitySnapshot = {
      ...event.entitySnapshot,
      transferredAccounts: { wholesalers: 1, partners: 0, subAccounts: 0 },
    };
    vi.spyOn(managementAuditService, 'getAuditEvents').mockResolvedValue({
      items: [{ ...event, action: 'delete', status: 'failed', entitySnapshot }],
      hasNextPage: false,
    });

    renderWithProviders(<ManagementAuditCard />);

    expect(await screen.findByText('Deleted member')).toBeInTheDocument();
    expect(screen.queryByText(/transferred to the owner/)).not.toBeInTheDocument();
  });
});
