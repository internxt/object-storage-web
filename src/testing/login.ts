import { screen } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';

export const LOGIN_EMAIL = 'user@internxt.com';
export const LOGIN_PASSWORD = 'secret';

export async function submitCredentials(user: UserEvent, email = LOGIN_EMAIL, password = LOGIN_PASSWORD) {
  await user.type(screen.getByPlaceholderText('Email'), email);
  await user.type(screen.getByPlaceholderText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

export async function submitTwoFactorCode(user: UserEvent, code: string) {
  await user.type(await screen.findByPlaceholderText('6-digit code'), code);
  await user.click(screen.getByRole('button', { name: 'Verify' }));
}
