import { describe } from 'vitest';
import { CreateWholesalerPartnerModal } from './CreateWholesalerPartnerModal';
import { describeCreateAccountModalContract } from '../../testing/create-account-modal-contract';

describe('CreateWholesalerPartnerModal', () => {
  describeCreateAccountModalContract({
    render: (props) => <CreateWholesalerPartnerModal {...props} />,
    placeholders: { name: 'Partner name', email: 'contact@example.com', password: '••••••••' },
    fallbackError: 'Failed to create partner',
    closesOnCreate: true,
  });
});
