import { useEffect, useRef, useState } from 'react';

export function useDebounce<T>(value: T, delayMs: number, onSettle?: (value: T) => void): T {
  const [debounced, setDebounced] = useState(value);
  const onSettleRef = useRef(onSettle);

  useEffect(() => {
    onSettleRef.current = onSettle;
  });

  useEffect(() => {
    if (Object.is(value, debounced)) return;
    const timer = setTimeout(() => {
      setDebounced(value);
      onSettleRef.current?.(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs, debounced]);

  return debounced;
}
