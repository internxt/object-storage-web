import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { CreateSubAccountModal } from './CreateSubAccountModal';
import {
  CreateAccountModalSpec,
  createAccountModalHelpers,
  describeCreateAccountModalContract,
  VALID_PASSWORD,
} from '../../testing/create-account-modal-contract';

const CONSOLE_URL = 'https://console.internxt.com';

const spec: CreateAccountModalSpec = {
  render: (props) => <CreateSubAccountModal {...props} consoleUrl={CONSOLE_URL} />,
  placeholders: { name: 'Account name', email: 'email@example.com', password: 'Password' },
  fillRest: async (user) => {
    await user.selectOptions(screen.getByRole('combobox'), 'ES');
    await user.type(screen.getByPlaceholderText('12345'), '28001');
  },
  restOfPayload: { country: 'ES', postalCode: '28001' },
  fallbackError: 'Failed to create sub-account',
  closesOnCreate: false,
};

describe('CreateSubAccountModal', () => {
  describeCreateAccountModalContract(spec);

  describe('success step', () => {
    const { setup, fillValid, createButton } = createAccountModalHelpers(spec);

    async function createAccount() {
      const rendered = setup();
      await fillValid(rendered.user);
      await rendered.user.click(createButton());
      return rendered;
    }

    test('when the account is created, then it shows the credentials to share, with the password masked', async () => {
      const { onClose } = await createAccount();

      expect(await screen.findByText('Sub-Account Created Successfully')).toBeInTheDocument();
      expect(screen.getByText(CONSOLE_URL)).toBeInTheDocument();
      expect(screen.getByText('ops@acme.com')).toBeInTheDocument();
      expect(screen.getByText('•'.repeat(VALID_PASSWORD.length))).toBeInTheDocument();
      expect(screen.queryByText(VALID_PASSWORD)).not.toBeInTheDocument();
      expect(onClose).not.toHaveBeenCalled();
    });

    test('when Done is clicked, then it closes', async () => {
      const { user, onClose } = await createAccount();

      await user.click(await screen.findByRole('button', { name: 'Done' }));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
