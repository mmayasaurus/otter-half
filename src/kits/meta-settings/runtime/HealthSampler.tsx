// Reads the Tide Chart and the purse once a day. Its own chunk: the rest of the runtime must not wait for those kits.
import { useEffect, useRef } from 'react';
import { useLocalDay, useTideChart, useTuckedIn } from '@/core/days';
import { useWallet } from '@/core/rewards';
import { recordSample, type DaySample } from './signals';

export default function HealthSampler(): null {
  const day = useLocalDay();
  const { tuckedIn } = useTuckedIn();
  const { days, loading } = useTideChart();
  const { resting, ready } = useWallet();
  const bothIn = days.find((d) => d.day === day)?.stamps === 2;
  const latest = useRef<DaySample | null>(null);
  latest.current = loading || !ready ? null : { day, tucked: tuckedIn, bothIn, ceiling: resting };
  useEffect(() => {
    if (!loading && ready) recordSample({ day, tucked: tuckedIn, bothIn, ceiling: resting });
  }, [day, tuckedIn, bothIn, resting, loading, ready]);
  useEffect(() => {
    const keep = () => {
      if (latest.current) recordSample(latest.current);
    };
    window.addEventListener('pagehide', keep);
    return () => window.removeEventListener('pagehide', keep);
  }, []);
  return null;
}
