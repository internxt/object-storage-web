import { T } from '../../sub-account/tokens';

export const Pill = ({ label, tone }: { label: string; tone: 'green' | 'gray' }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '4px 10px',
      borderRadius: 999,
      fontSize: 12,
      fontWeight: 500,
      background: tone === 'green' ? 'rgba(16,185,129,0.12)' : T.gray10,
      color: tone === 'green' ? '#10b981' : T.gray60,
    }}
  >
    <span
      style={{
        width: 6,
        height: 6,
        borderRadius: '50%',
        background: tone === 'green' ? '#10b981' : T.gray50,
        flexShrink: 0,
      }}
    />
    {label}
  </span>
);

export const SectionCard = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <div
    style={{
      background: T.white,
      border: `1px solid ${T.gray20}`,
      borderRadius: 12,
      padding: 24,
      boxShadow: '0 1px 2px 0 rgba(0,0,0,0.05)',
    }}
  >
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: T.gray100, margin: 0 }}>{title}</h2>
        {subtitle && <p style={{ fontSize: 13, color: T.gray50, margin: '2px 0 0' }}>{subtitle}</p>}
      </div>
      {action}
    </div>
    <div style={{ marginTop: 16 }}>{children}</div>
  </div>
);
