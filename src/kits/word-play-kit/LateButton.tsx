import { useEffect, useState } from 'react';
import { Button } from '@/core/ui';
import type { ButtonProps } from '@/core/ui';

const DOUBLE_TAP_MS = 400;

/** A button that turns up where the finger just was: it wakes a moment later, so a double tap does not press it too. */
export function LateButton(props: ButtonProps) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setAwake(true), DOUBLE_TAP_MS);
    return () => clearTimeout(timer);
  }, []);
  return <Button {...props} disabled={!awake} />;
}
