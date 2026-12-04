import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { CreateWholesalerModal } from './CreateWholesalerModal';
import { describeCreateAccountModalContract, VALID_PASSWORD } from '../../testing/create-account-modal-contract';
import { renderWithProviders } from '../../testing/render';

const PASSWORD_HINT = '12–50 characters, with uppercase and lowercase letters, a digit and a special character.';

describe('CreateWholesalerModal', () => {
  describeCreateAccountModalContract({
    render: (props) => <CreateWholesalerModal {...props} />,
    placeholders: { name: 'Wholesaler name', email: 'contact@example.com', password: '••••••••' },
    fillRest: async (user) => {
      await user.selectOptions(screen.getByRole('combobox'), 'ES');
      await user.type(screen.getByPlaceholderText('12345'), '28001');
    },
    restOfPayload: { country: 'ES', postalCode: '28001' },
    fallbackError: 'Failed to create wholesaler',
    closesOnCreate: true,
  });

  test('when the password is empty, then it describes the policy, and it hides it once the password is valid', async () => {
    const { user } = renderWithProviders(
      <CreateWholesalerModal isOpen onClose={vi.fn()} onSubmit={vi.fn().mockResolvedValue(undefined)} />,
    );
    expect(screen.getByText(PASSWORD_HINT)).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('••••••••'), VALID_PASSWORD);

    expect(screen.queryByText(PASSWORD_HINT)).not.toBeInTheDocument();
  });
});
