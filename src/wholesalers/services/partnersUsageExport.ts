import { wholesalersService, WholesalerPartnerMonthlyUsage } from './wholesalers.service';
import { exportAsXLSX, xlsxSheet, XLSX_DECIMAL_FORMAT, XLSXColumn, XLSXWorkbook } from '../../utils/exportUtils';
import { statusLabel } from '../../utils/statusLabel';

export const PARTNERS_USAGE_COLUMNS: XLSXColumn<WholesalerPartnerMonthlyUsage>[] = [
  { header: 'Partner', value: (p) => p.name ?? '', width: 30 },
  { header: 'Email', value: (p) => p.email ?? '', width: 36 },
  { header: 'Status', value: (p) => statusLabel(p.status), width: 14 },
  {
    header: 'Avg Active Storage (TB)',
    value: (p) => p.avgActiveStorageTb,
    numFmt: XLSX_DECIMAL_FORMAT,
    width: 24,
  },
  { header: 'Partial', value: (p) => (p.partial ? 'Yes' : 'No'), width: 10 },
  { header: 'Days counted', value: (p) => p.daysCounted, width: 14 },
];

const byPartner = (a: WholesalerPartnerMonthlyUsage, b: WholesalerPartnerMonthlyUsage) =>
  (a.name || a.email || '').localeCompare(b.name || b.email || '', undefined, { sensitivity: 'base' });

export const buildPartnersUsageWorkbook = (month: string, items: WholesalerPartnerMonthlyUsage[]): XLSXWorkbook => ({
  filename: `partners_usage_${month}`,
  sheets: [xlsxSheet('Partners usage', PARTNERS_USAGE_COLUMNS, [...items].sort(byPartner))],
});

export const exportPartnersMonthlyUsage = async (month: string): Promise<number> => {
  const items = await wholesalersService.getPartnersMonthlyUsage(month);
  await exportAsXLSX(buildPartnersUsageWorkbook(month, items));
  return items.length;
};
