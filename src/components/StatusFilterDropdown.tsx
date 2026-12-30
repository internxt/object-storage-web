import { useState } from 'react';
import { FunnelSimpleIcon } from '@phosphor-icons/react';
import { T, shadow } from '../sub-account/tokens';

export interface StatusFilterOption<TValue extends string> {
  label: string;
  value: TValue;
}

interface Props<TValue extends string> {
  value: TValue;
  options: readonly StatusFilterOption<TValue>[];
  onChange: (value: TValue) => void;
  align?: 'left' | 'right';
}

export function StatusFilterDropdown<TValue extends string>({
  value,
  options,
  onChange,
  align = 'left',
}: Props<TValue>) {
  const [open, setOpen] = useState(false);
  const selectedLabel = value ? options.find((opt) => opt.value === value)?.label : undefined;

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          height: 40,
          padding: '0 12px',
          border: `1px solid ${value ? T.primary : T.gray20}`,
          borderRadius: 8,
          cursor: 'pointer',
          fontSize: 14,
          fontWeight: 500,
          background: value ? T.primaryBg : T.white,
          color: value ? T.primary : T.gray60,
          whiteSpace: 'nowrap',
        }}
      >
        <FunnelSimpleIcon size={14} />
        {selectedLabel ?? 'Filter'}
      </button>
      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 10 }} onClick={() => setOpen(false)} />
          <div
            role="menu"
            style={{
              position: 'absolute',
              [align]: 0,
              top: 'calc(100% + 4px)',
              background: T.white,
              border: `1px solid ${T.gray20}`,
              borderRadius: 8,
              boxShadow: shadow.lg,
              width: 192,
              zIndex: 20,
              overflow: 'hidden',
            }}
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="menuitemradio"
                aria-checked={value === opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  textAlign: 'left',
                  padding: '10px 16px',
                  fontSize: 14,
                  border: 'none',
                  cursor: 'pointer',
                  background: value === opt.value ? T.primaryBg : 'transparent',
                  color: value === opt.value ? T.primary : T.gray80,
                  fontWeight: value === opt.value ? 500 : 400,
                }}
                onMouseEnter={(e) => {
                  if (value !== opt.value) e.currentTarget.style.background = T.gray5;
                }}
                onMouseLeave={(e) => {
                  if (value !== opt.value) e.currentTarget.style.background = 'transparent';
                }}
              >
                {opt.label}
                {value === opt.value && <span style={{ color: T.primary }}>✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
