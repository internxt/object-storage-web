import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { Field } from '../../components/FormField';
import { inputClass } from '../../components/inputClass';
import { ExportButton } from '../../components/ExportButton';
import { exportPartnersMonthlyUsage } from '../services/partnersUsageExport';

const MONTH_FORMAT = 'YYYY-MM';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ExportPartnersUsageModal = ({ isOpen, onClose }: Props) => {
  const [month, setMonth] = useState(() => dayjs().format(MONTH_FORMAT));
  const currentMonth = dayjs().format(MONTH_FORMAT);
  const error = month ? undefined : 'Select a month';

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isOpen) setMonth(dayjs().format(MONTH_FORMAT));
  }, [isOpen]);

  const handleExport = async () => {
    const count = await exportPartnersMonthlyUsage(month);
    onClose();
    return count;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-gray-100">Export partners usage</h2>
          <p className="text-sm text-gray-60">
            One row per partner with its average active storage (TB) in the month. For the current month the average
            only covers the days elapsed so far and is marked as partial. It can take a while with many partners.
          </p>
        </div>

        <Field label="Month">
          <input
            type="month"
            value={month}
            max={currentMonth}
            onChange={(e) => setMonth(e.target.value)}
            className={inputClass()}
          />
        </Field>

        {error && <p className="text-sm text-red">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <ExportButton
            variant="primary"
            onExport={handleExport}
            successText={(count) => `Exported usage for ${count} ${count === 1 ? 'partner' : 'partners'}`}
            title={error ?? month}
            disabled={!!error}
          />
        </div>
      </div>
    </Modal>
  );
};
