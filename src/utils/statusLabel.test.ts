import { describe, expect, test } from 'vitest';
import { statusLabel, toConsoleStatus } from './statusLabel';

describe('statusLabel', () => {
  test.each([
    ['ACTIVE', 'Active'],
    ['SUSPENDED', 'Suspended'],
    ['PARTNER_SUSPENDED', 'Suspended'],
    ['PENDING_DELETION', 'Pending deletion'],
    ['DELETED', 'Deleted'],
  ])('when given %s, then it returns %s', (status, expected) => {
    expect(statusLabel(status)).toBe(expected);
  });
});

describe('toConsoleStatus', () => {
  test('when a sub-account is suspended with its partner (PARTNER_SUSPENDED), then it maps to SUSPENDED', () => {
    expect(toConsoleStatus('PARTNER_SUSPENDED')).toBe('SUSPENDED');
  });

  test.each([
    ['ACTIVE', 'PAID_ACCOUNT'],
    ['SUSPENDED', 'SUSPENDED'],
    ['PENDING_DELETION', 'PENDING_DELETION'],
    ['DELETED', 'DELETED'],
  ])('when given %s, then it maps to %s', (status, expected) => {
    expect(toConsoleStatus(status)).toBe(expected);
  });
});
