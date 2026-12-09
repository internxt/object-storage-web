import { describe, expect, test } from 'vitest';
import { buildPartnersUsageWorkbook } from './partnersUsageExport';
import { WholesalerPartnerMonthlyUsage } from './wholesalers.service';

const partner = (overrides: Partial<WholesalerPartnerMonthlyUsage>): WholesalerPartnerMonthlyUsage => ({
  partnerId: 'p',
  name: 'Partner',
  email: 'partner@internxt.com',
  status: 'ACTIVE',
  avgActiveStorageTb: 1,
  partial: false,
  daysCounted: null,
  ...overrides,
});

describe('buildPartnersUsageWorkbook', () => {
  test('when partners are given, then it has one row per partner sorted by name with the average in TB', () => {
    const { sheets, filename } = buildPartnersUsageWorkbook('2026-11', [
      partner({ name: 'Zeta', email: 'z@internxt.com', avgActiveStorageTb: 3 }),
      partner({ name: 'Alpha', email: 'a@internxt.com', avgActiveStorageTb: 1.5 }),
    ]);

    expect(filename).toBe('partners_usage_2026-11');
    expect(sheets[0].columns.map((c) => c.header)).toEqual([
      'Partner',
      'Email',
      'Status',
      'Avg Active Storage (TB)',
      'Partial',
      'Days counted',
    ]);
    expect(sheets[0].cells).toEqual([
      ['Alpha', 'a@internxt.com', 'Active', 1.5, 'No', null],
      ['Zeta', 'z@internxt.com', 'Active', 3, 'No', null],
    ]);
  });

  test('when a partner is partial, then it is marked with the days counted', () => {
    const { sheets } = buildPartnersUsageWorkbook('2026-12', [partner({ partial: true, daysCounted: 9 })]);

    expect(sheets[0].cells[0]).toEqual(['Partner', 'partner@internxt.com', 'Active', 1, 'Yes', 9]);
  });

  test('when a partner has no value or is deleted, then the value stays empty and the status is shown', () => {
    const { sheets } = buildPartnersUsageWorkbook('2026-11', [
      partner({ status: 'DELETED', avgActiveStorageTb: null }),
    ]);

    expect(sheets[0].cells[0]).toEqual(['Partner', 'partner@internxt.com', 'Deleted', null, 'No', null]);
  });
});
