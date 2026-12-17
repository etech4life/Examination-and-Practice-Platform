// Seconds a student actually spent in a finished session: from when the timer
// started (begunAt, else startedAt) to submission, capped at the allotted time.
// Using the allotted durationSeconds instead would credit a full exam's time
// to an attempt submitted after a few seconds.
export function sessionSecondsUsed(session) {
  const start = session.begunAt || session.startedAt;
  if (!start || !session.submittedAt) return 0;
  const elapsed = Math.round((new Date(session.submittedAt) - new Date(start)) / 1000);
  const allotted = session.durationSeconds || Infinity;
  return Math.min(allotted, Math.max(0, elapsed));
}
