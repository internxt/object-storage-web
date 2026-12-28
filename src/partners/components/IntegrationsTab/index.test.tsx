import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { IntegrationsTab } from './index';
import { acronisIntegrationService } from '../../services/acronis-integration.service';
import notificationsService from '../../../services/notifications.service';
import { apiError } from '../../../testing/api-error';
import { renderWithProviders } from '../../../testing/render';

const GENERATED_KEY = 'iak_generated-key';
const WARNING = 'Deactivate your API keys?';
const activeKeysError = () => apiError(409, { code: 'ACTIVE_API_KEYS_EXIST', message: 'Confirm to proceed.' });

describe('IntegrationsTab', () => {
  const generateApiKey = vi.spyOn(acronisIntegrationService, 'generateApiKey');
  const getStatus = vi.spyOn(acronisIntegrationService, 'getStatus');
  const notifyError = vi.spyOn(notificationsService, 'error');

  beforeEach(() => {
    getStatus.mockResolvedValue({ connected: false, createdAt: null });
    notifyError.mockImplementation(() => {});
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  const clickButton = async (user: ReturnType<typeof renderWithProviders>['user'], name: string) => {
    const button = await screen.findByRole('button', { name });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
  };

  test('when there are no active API keys, then the key is generated without a warning', async () => {
    generateApiKey.mockResolvedValue({ apiKey: GENERATED_KEY });
    const { user } = renderWithProviders(<IntegrationsTab />);

    await clickButton(user, 'Generate API key');

    expect(await screen.findByText(GENERATED_KEY)).toBeInTheDocument();
    expect(generateApiKey.mock.calls).toEqual([[false]]);
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });

  test('when there are active API keys, then they are only deactivated after confirming', async () => {
    generateApiKey.mockRejectedValueOnce(activeKeysError()).mockResolvedValueOnce({ apiKey: GENERATED_KEY });
    const { user } = renderWithProviders(<IntegrationsTab />);

    await clickButton(user, 'Generate API key');

    expect(await screen.findByText(WARNING)).toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(generateApiKey.mock.calls).toEqual([[false]]);

    await clickButton(user, 'Deactivate and continue');

    expect(await screen.findByText(GENERATED_KEY)).toBeInTheDocument();
    expect(generateApiKey.mock.calls).toEqual([[false], [true]]);
    await waitFor(() => expect(screen.queryByText(WARNING)).not.toBeInTheDocument());
  });

  test('when the warning is cancelled, then nothing else is sent', async () => {
    generateApiKey.mockRejectedValueOnce(activeKeysError());
    const { user } = renderWithProviders(<IntegrationsTab />);

    await clickButton(user, 'Generate API key');
    await clickButton(user, 'Cancel');

    await waitFor(() => expect(screen.queryByText(WARNING)).not.toBeInTheDocument());
    expect(generateApiKey).toHaveBeenCalledTimes(1);
  });

  test('when regenerating finds active API keys, then the warning replaces the regenerate dialog', async () => {
    getStatus.mockResolvedValue({ connected: true, createdAt: '2026-01-01T00:00:00.000Z' });
    generateApiKey.mockRejectedValueOnce(activeKeysError());
    const { user } = renderWithProviders(<IntegrationsTab />);

    await clickButton(user, 'Regenerate API key');
    await clickButton(user, 'Regenerate');

    expect(await screen.findByText(WARNING)).toBeInTheDocument();
    expect(generateApiKey.mock.calls).toEqual([[false]]);
    await waitFor(() => expect(screen.queryByText('Regenerate API key?')).not.toBeInTheDocument());
  });

  test("when generating fails for another reason, then the server's message is shown", async () => {
    generateApiKey.mockRejectedValueOnce(apiError(403, { message: 'Not allowed' }));
    const { user } = renderWithProviders(<IntegrationsTab />);

    await clickButton(user, 'Generate API key');

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith({ text: 'Not allowed' }));
    expect(screen.queryByText(WARNING)).not.toBeInTheDocument();
  });
});
