import { describe, expect, test } from 'vitest';
import { validateHelpCenterUrl } from './service';

describe('validateHelpCenterUrl', () => {
  test('when the URL is empty, then it is valid', () => {
    expect(validateHelpCenterUrl('')).toEqual({ isValid: true });
  });

  test('when the URL is a valid HTTPS URL, then it is valid', () => {
    expect(validateHelpCenterUrl('https://help.partner.com')).toEqual({ isValid: true });
  });

  test('when the URL is not HTTPS, then it is invalid', () => {
    expect(validateHelpCenterUrl('http://help.partner.com')).toEqual({
      isValid: false,
      error: 'Help Center URL must use HTTPS',
    });
  });

  test('when the URL is malformed, then it is invalid', () => {
    expect(validateHelpCenterUrl('not a url')).toEqual({
      isValid: false,
      error: 'Help Center URL must be a valid HTTPS URL',
    });
  });
});
