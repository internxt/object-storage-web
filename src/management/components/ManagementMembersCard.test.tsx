import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ManagementMembersCard } from './ManagementMembersCard';
import { ManagementMember, managementMembersService } from '../services/management-members.service';
import { renderWithProviders } from '../../testing/render';

const member = (overrides: Partial<ManagementMember>): ManagementMember => ({
  id: 'member-id',
  email: 'member@internxt.com',
  role: 'staff',
  twoFactorEnabled: false,
  createdAt: '2026-12-01',
  ...overrides,
});

const openCreateForm = async () => {
  const { user } = renderWithProviders(<ManagementMembersCard />, { management: { isOwner: true } });
  await user.click(screen.getByRole('button', { name: 'Add member' }));
  await user.type(screen.getByPlaceholderText('name@internxt.com'), 'new@internxt.com');
  await user.type(screen.getByPlaceholderText(/^Min\./), 'Secure-Pass1!');
  return user;
};

describe('ManagementMembersCard', () => {
  beforeEach(() => {
    vi.spyOn(managementMembersService, 'getMembers').mockResolvedValue([
      member({ id: 'sales-id', email: 'sales@internxt.com', role: 'sales' }),
    ]);
    vi.spyOn(managementMembersService, 'createMember').mockResolvedValue({ id: 'new-id' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('when a member has the sales role, then the list shows it', async () => {
    renderWithProviders(<ManagementMembersCard />, { management: { isOwner: true } });

    const row = (await screen.findByText('sales@internxt.com')).closest('tr')!;

    expect(within(row).getByText('Sales')).toBeInTheDocument();
  });

  test('when no role is chosen, then the member is created as staff', async () => {
    const user = await openCreateForm();

    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() =>
      expect(managementMembersService.createMember).toHaveBeenCalledWith({
        email: 'new@internxt.com',
        password: 'Secure-Pass1!',
        role: 'staff',
      }),
    );
  });

  test('when the sales role is chosen, then the member is created as sales', async () => {
    const user = await openCreateForm();

    await user.selectOptions(screen.getByLabelText('Role'), 'Sales');
    await user.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() =>
      expect(managementMembersService.createMember).toHaveBeenCalledWith(expect.objectContaining({ role: 'sales' })),
    );
  });

  test('when deleting a member, then the owner is told that they get the accounts of the member', async () => {
    const { user } = renderWithProviders(<ManagementMembersCard />, { management: { isOwner: true } });

    await user.click(await screen.findByRole('button', { name: 'Actions for sales@internxt.com' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByText(/the accounts they created will be assigned to you/)).toBeInTheDocument();
  });
});
