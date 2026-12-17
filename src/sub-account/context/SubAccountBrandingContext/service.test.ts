import { describe, expect, test } from 'vitest';
import { mapToBranding } from './service';

describe('mapToBranding', () => {
  test('when the response has a Help Center button URL, then it keeps it', () => {
    expect(
      mapToBranding({ logoUrl: null, primaryColor: null, helpCenterButtonUrl: 'https://help.partner.com' }),
    ).toEqual({
      logoUrl: null,
      primaryColor: null,
      helpCenterButtonUrl: 'https://help.partner.com',
    });
  });

  test('when the response has no Help Center button URL, then the URL is null', () => {
    expect(mapToBranding({ logoUrl: null, primaryColor: null })).toEqual({
      logoUrl: null,
      primaryColor: null,
      helpCenterButtonUrl: null,
    });
  });
});
