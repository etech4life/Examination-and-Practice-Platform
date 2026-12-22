import { useEffect, useRef, useState } from 'react';
import { examService } from '@/services/examService';

interface Options {
  sessionId: string | null;
  /** Remaining seconds as last reported by the server. */
  remainingSeconds: number;
  /** Tick only while the exam is live. */
  active: boolean;
  onExpire: () => void;
}

const RESYNC_MS = 30_000;

/**
 * Countdown that follows the server, not the browser. The server owns the
 * deadline (`endsAt`); this hook only displays it. It keeps a local deadline
 * derived from the server's `remainingSeconds` (immune to a wrong device
 * clock) and re-syncs it every 30 s and whenever the tab becomes visible.
 */
export function useServerClock({ sessionId, remainingSeconds, active, onExpire }: Options) {
  const deadlineRef = useRef(Date.now() + remainingSeconds * 1000);
  const [remaining, setRemaining] = useState(remainingSeconds);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  // Any fresh server value resets the local deadline.
  useEffect(() => {
    deadlineRef.current = Date.now() + remainingSeconds * 1000;
    setRemaining(remainingSeconds);
    expiredRef.current = false;
  }, [remainingSeconds]);

  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setRemaining(next);
      if (next <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [active]);

  useEffect(() => {
    if (!active || !sessionId) return;
    let cancelled = false;
    const resync = async () => {
      try {
        const clock = await examService.clock(sessionId);
        if (cancelled) return;
        deadlineRef.current = Date.now() + clock.remainingSeconds * 1000;
        if (clock.status !== 'in_progress' && !expiredRef.current) {
          expiredRef.current = true;
          onExpireRef.current();
        }
      } catch {
        // Offline: keep counting down locally; the server still enforces time.
      }
    };
    const id = window.setInterval(resync, RESYNC_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') resync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active, sessionId]);

  return remaining;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
