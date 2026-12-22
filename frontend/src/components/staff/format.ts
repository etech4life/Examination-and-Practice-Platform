// Non-component helpers shared by the staff console panels.

export const MODE_LABEL: Record<string, string> = {
  practice: 'Practice',
  mock: 'Mock',
  exam: 'Final simulation',
};

export const MODE_TONE: Record<string, 'green' | 'amber' | 'blue'> = {
  practice: 'green',
  mock: 'amber',
  exam: 'blue',
};

export function formatDateTime(iso?: string | null, withTime = true): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}
