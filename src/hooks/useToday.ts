import { useEffect, useState } from 'react';
import { defaultClock, toIsoDate } from '../domain/clock';

export function useToday(): Date {
  const [todayIso, setTodayIso] = useState<string>(() => toIsoDate(defaultClock.today()));

  useEffect(() => {
    const syncToday = () => {
      const nextIso = toIsoDate(defaultClock.today());
      setTodayIso((prev) => (prev === nextIso ? prev : nextIso));
    };

    const intervalId = window.setInterval(syncToday, 60_000);

    const now = defaultClock.now();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 50);
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const midnightTimeoutId = window.setTimeout(() => {
      syncToday();
    }, msUntilMidnight);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(midnightTimeoutId);
    };
  }, [todayIso]);

  return new Date(`${todayIso}T00:00:00`);
}
