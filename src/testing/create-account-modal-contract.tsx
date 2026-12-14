import { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { renderWithProviders } from './render';
import { apiError } from './api-error';

export const VALID_PASSWORD = 'Sup3r-Secret-Pass';

type SubmitAccount = (dto: unknown) => Promise<void>;

export interface CreateAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: SubmitAccount;
}

export interface CreateAccountModalSpec {
  render: (props: CreateAccountModalProps) => ReactElement;
  placeholders: { name: string; email: string; password: string };
  fillRest?: (user: UserEvent) => Promise<void>;
  restOfPayload?: Record<string, string>;
  fallbackError: string;
  closesOnCreate: boolean;
}

export function createAccountModalHelpers(spec: CreateAccountModalSpec) {
  function setup(onSubmit = vi.fn<SubmitAccount>().mockResolvedValue(undefined)) {
    const onClose = vi.fn();
    const result = renderWithProviders(spec.render({ isOpen: true, onClose, onSubmit }));
    return { ...result, onClose, onSubmit };
  }

  const field = (key: keyof CreateAccountModalSpec['placeholders']) =>
    screen.getByPlaceholderText(spec.placeholders[key]);
  const createButton = () => screen.getByRole('button', { name: 'Create' });

  async function fillValid(user: UserEvent) {
    await user.type(field('name'), '  Acme  ');
    await user.type(field('email'), 'ops@acme.com');
    await user.type(field('password'), VALID_PASSWORD);
    await spec.fillRest?.(user);
  }

  return { setup, field, createButton, fillValid };
}

export function describeCreateAccountModalContract(spec: CreateAccountModalSpec) {
  const { setup, field, createButton, fillValid } = createAccountModalHelpers(spec);

  async function submitRejectedWith(error: unknown) {
    const { user } = setup(vi.fn<SubmitAccount>().mockRejectedValue(error));
    await fillValid(user);
    await user.click(createButton());
  }

  test('when the required fields are not all filled in, then Create stays disabled', async () => {
    const { user } = setup();
    expect(createButton()).toBeDisabled();

    await user.type(field('name'), 'Acme');
    await user.type(field('email'), 'ops@acme.com');
    expect(createButton()).toBeDisabled();

    await user.type(field('password'), VALID_PASSWORD);
    await spec.fillRest?.(user);
    expect(createButton()).toBeEnabled();
  });

  test('when the name is only spaces, then it is required', async () => {
    const { user } = setup();

    await user.type(field('name'), '   ');

    expect(await screen.findByText('Name is required')).toBeInTheDocument();
  });

  test('when the email is malformed, then it says so and Create stays disabled', async () => {
    const { user } = setup();
    await fillValid(user);

    await user.clear(field('email'));
    await user.type(field('email'), 'not-an-email');

    expect(await screen.findByText('Invalid email')).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });

  test('when the password is weak, then the missing requirements are listed until it is fixed', async () => {
    const { user } = setup();

    await user.type(field('password'), 'short');

    expect(screen.getByText('Password must contain:')).toBeInTheDocument();
    expect(screen.getByText('• At least 12 characters')).toBeInTheDocument();
    expect(screen.getByText('• At least one uppercase letter')).toBeInTheDocument();
    expect(screen.queryByText('• At least one lowercase letter')).not.toBeInTheDocument();

    await user.clear(field('password'));
    await user.type(field('password'), VALID_PASSWORD);

    expect(screen.queryByText('Password must contain:')).not.toBeInTheDocument();
  });

  test('when submitted, then it sends the trimmed name and the other fields', async () => {
    const { user, onSubmit } = setup();
    await fillValid(user);

    await user.click(createButton());

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Acme',
      email: 'ops@acme.com',
      password: VALID_PASSWORD,
      ...spec.restOfPayload,
    });
  });

  test("when the server rejects it, then the server's message is shown", async () => {
    await submitRejectedWith(apiError(409, { message: 'Email already in use' }));

    expect(await screen.findByText('Email already in use')).toBeInTheDocument();
  });

  test('when the server rejects it with several validation messages, then they are all shown', async () => {
    await submitRejectedWith(apiError(400, { message: ['email must be an email', 'name is too long'] }));

    expect(await screen.findByText('email must be an email. name is too long')).toBeInTheDocument();
  });

  test('when it fails without a server message, then the fallback copy is shown', async () => {
    await submitRejectedWith(new Error('Network down'));

    expect(await screen.findByText(spec.fallbackError)).toBeInTheDocument();
  });

  test('when Cancel is clicked, then it closes without submitting', async () => {
    const { user, onClose, onSubmit } = setup();
    await user.type(field('name'), 'Acme');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field('name')).toHaveValue('');
  });

  if (spec.closesOnCreate) {
    test('when the account is created, then it closes and clears the form', async () => {
      const { user, onClose } = setup();
      await fillValid(user);

      await user.click(createButton());

      expect(onClose).toHaveBeenCalledTimes(1);
      expect(field('name')).toHaveValue('');
    });
  }
}
