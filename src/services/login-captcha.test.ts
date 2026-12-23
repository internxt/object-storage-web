import { afterEach, describe, expect, test, vi } from 'vitest';
import managementAxios from '../management/core/management-axios';
import partnersAxios from '../partners/core/partners-axios';
import wholesalersAxios from '../wholesalers/core/wholesalers-axios';
import { managementAuthService } from '../management/services/management-auth.service';
import { partnersAuthService } from '../partners/services/partners-auth.service';
import { wholesalersAuthService } from '../wholesalers/services/wholesalers-auth.service';
import { mockAdapter } from '../testing/mock-axios-adapter';
import { stubLocation } from '../testing/stub-location';
import { CAPTCHA_SLOT_ID, CaptchaUnavailableError, captchaService } from './captcha.service';

describe('console logins', () => {
  stubLocation('/login');

  describe.each([
    ['management', managementAxios, managementAuthService],
    ['partners', partnersAxios, partnersAuthService],
    ['wholesalers', wholesalersAxios, wholesalersAuthService],
  ])('when the %s backend rejects the captcha', (_, axiosInstance, authService) => {
    test('then logIn fails with a CaptchaUnavailableError', async () => {
      axiosInstance.defaults.adapter = mockAdapter(() => ({ status: 403, data: { code: 'CAPTCHA_FAILED' } }));

      const error = await authService.logIn('user@internxt.com', 'secret').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(CaptchaUnavailableError);
    });
  });
});

describe('captchaService.withCaptcha', () => {
  test('when the widget is not available, then the request still runs without the captcha header', async () => {
    const result = await captchaService.withCaptcha('Login', async (headers) => headers);

    expect(result).toEqual({});
  });

  test('when the request fails for another reason, then the error is rethrown untouched', async () => {
    const failure = new Error('boom');

    await expect(
      captchaService.withCaptcha('Login', async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
  });
});

describe('captchaService.getHeaders', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  const renderWidget = async () => {
    vi.resetModules();
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key');
    let parent: HTMLElement | null = null;
    let onToken: (token: string) => void = () => {};
    vi.stubGlobal('turnstile', {
      render: (container: HTMLElement, options: { callback: (token: string) => void }) => {
        parent = container.parentElement;
        onToken = options.callback;
        return 'widget-id';
      },
      execute: () => onToken('token'),
      remove: () => {},
    });
    const { captchaService: freshCaptchaService } = await import('./captcha.service');

    const headers = await freshCaptchaService.getHeaders('Login');

    return { headers, parent };
  };

  test('when the page has a captcha slot, then the widget is rendered inside it', async () => {
    const slot = document.createElement('div');
    slot.id = CAPTCHA_SLOT_ID;
    document.body.appendChild(slot);

    const { headers, parent } = await renderWidget();

    expect(parent).toBe(slot);
    expect(headers).toEqual({ 'x-internxt-captcha': 'token' });
    expect(slot.childElementCount).toBe(0);
  });

  test('when the page has no captcha slot, then the widget is rendered in a page overlay', async () => {
    const { parent } = await renderWidget();

    expect(parent).toBe(document.body);
  });
});
