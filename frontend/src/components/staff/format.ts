import { labelsOf } from '@/services/platformService';
import { staffService } from '@/services/staffService';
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

/** The signed-in staff member's school wording ("Year"/"Senior", "Programme"/"Combination"...). */
export function staffLabels() {
  return labelsOf(staffService.getStoredInstitution());
}

/** "Year 3" at a university, "Senior 5" at a secondary school. */
export function levelText(level?: number | string | null): string {
  return `${staffLabels().level} ${level ?? ''}`.trim();
}
