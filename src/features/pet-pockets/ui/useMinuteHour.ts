import { useEffect, useState } from 'react';

/** The local hour, checked every minute, so an open screen follows the evening. */
export function useMinuteHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return hour;
}
