// Tide Question — the time of day on this phone, for the delivery time. Checked once a minute.
import { useEffect, useState } from 'react';
import { now } from '@/core/sdk';
import { ROLLOVER_CHECK_MS } from './model';

const minutesNow = (): number => {
  const d = new Date(now());
  return d.getHours() * 60 + d.getMinutes();
};

/** Local minutes since midnight. */
export function useMinutes(): number {
  const [minutes, setMinutes] = useState(minutesNow);
  useEffect(() => {
    const timer = setInterval(() => setMinutes(minutesNow()), ROLLOVER_CHECK_MS);
    return () => clearInterval(timer);
  }, []);
  return minutes;
}
