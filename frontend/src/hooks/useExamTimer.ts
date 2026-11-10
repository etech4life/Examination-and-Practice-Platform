import { useState, useEffect, useRef } from 'react';

interface UseExamTimerOptions {
  initialSeconds: number;
  onTimeout?: () => void;
  isPaused?: boolean;
}

export function useExamTimer({ initialSeconds, onTimeout, isPaused = false }: UseExamTimerOptions) {
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    setRemainingSeconds(initialSeconds);
  }, [initialSeconds]);

  useEffect(() => {
    if (isPaused || remainingSeconds <= 0) return;

    const intervalId = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(intervalId);
          if (onTimeoutRef.current) {
            onTimeoutRef.current();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [isPaused, remainingSeconds]);

  // Format as HH:MM:SS or MM:SS
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;

  const formattedTime =
    hours > 0
      ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      : `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 300; // < 5 minutes
  const isCritical = remainingSeconds > 0 && remainingSeconds <= 60; // < 1 minute

  return {
    remainingSeconds,
    formattedTime,
    isUrgent,
    isCritical,
    isExpired: remainingSeconds === 0,
    resetTimer: (newSeconds: number) => setRemainingSeconds(newSeconds),
  };
}
