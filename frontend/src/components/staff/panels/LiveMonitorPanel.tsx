import { Fragment, useCallback, useEffect, useState } from 'react';
import { Activity, Clock, RefreshCw, ShieldAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { staffErrorMessage, staffService, type IntegritySession } from '@/services/staffService';
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  Spinner,
  StatTile,
  secondaryButton,
} from '../ui';
import { MODE_LABEL, formatDateTime } from '../format';

const EVENT_LABELS: Record<string, string> = {
  tab_hidden: 'Tab switch',
  window_blur: 'Focus lost',
  fullscreen_exit: 'Left full screen',
  copy_attempt: 'Copy attempt',
  paste_attempt: 'Paste attempt',
  context_menu: 'Right-click',
  screenshot_key: 'Screenshot key',
  devtools_key: 'DevTools key',
  print_attempt: 'Print attempt',
  camera_ready: 'Camera on at start',
  camera_no_face: 'No face on camera',
  camera_multiple_faces: 'More than one face',
  camera_covered: 'Camera covered or dark',
  camera_off: 'Camera turned off',
  integrity_auto_submit: 'Auto-submitted (strikes)',
  server_time_expiry: 'Time expired',
  student_submit: 'Submitted',
};

type Level = 'Good' | 'Warning' | 'Flagged';

function level(s: IntegritySession): Level {
  const camera = (s.eventCounts.camera_no_face || 0) + (s.eventCounts.camera_covered || 0) + (s.eventCounts.camera_off || 0);
  if (
    s.autoSubmittedForIntegrity ||
    s.tabSwitchCount >= 2 ||
    s.eventCounts.screenshot_key ||
    s.eventCounts.devtools_key ||
    s.eventCounts.camera_multiple_faces ||
    camera >= 3
  )
    return 'Flagged';
  if (s.tabSwitchCount > 0 || s.eventCounts.window_blur || s.eventCounts.fullscreen_exit || camera > 0) return 'Warning';
  return 'Good';
}

const LEVEL_TONE: Record<Level, 'green' | 'amber' | 'red'> = { Good: 'green', Warning: 'amber', Flagged: 'red' };

function timeLeft(seconds: number) {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m ${String(seconds % 60).padStart(2, '0')}s`;
}

export default function LiveMonitorPanel() {
  const [sessions, setSessions] = useState<IntegritySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setSessions(await staffService.getIntegritySessions());
      setError(null);
      setUpdatedAt(new Date());
    } catch (err) {
      setError(staffErrorMessage(err, 'Sessions could not be loaded.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 15000);
    return () => window.clearInterval(id);
  }, [load]);

  if (loading) return <Spinner label="Loading sessions..." />;

  const live = sessions.filter((s) => s.status === 'in_progress');
  const history = sessions.filter((s) => s.status !== 'in_progress');
  const flaggedLive = live.filter((s) => level(s) !== 'Good').length;
  const autoSubmitted = history.filter((s) => s.autoSubmittedForIntegrity).length;
  const shownHistory = onlyFlagged ? history.filter((s) => level(s) === 'Flagged') : history;

  const table = (rows: IntegritySession[], isLive: boolean) => (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200 text-left">
            {['Student', 'Assessment', isLive ? 'Time left' : 'Result', 'Progress', 'Strikes', 'Status', ''].map((h) => (
              <th key={h} className="px-4 py-2.5 font-bold text-slate-600 uppercase tracking-wider whitespace-nowrap text-[10px]">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((s) => {
            const lvl = level(s);
            const open = expanded === s.id;
            const pct = s.totalQuestions ? Math.round((s.answeredCount / s.totalQuestions) * 100) : 0;
            return (
              <Fragment key={s.id}>
                <tr className={lvl === 'Flagged' ? 'bg-red-50/40' : 'hover:bg-slate-50/70'}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{s.student?.fullName || 'Unknown'}</p>
                    <p className="font-mono text-[11px] text-ur-primary-dark">{s.student?.registrationNumber || '—'}</p>
                  </td>
                  <td className="px-4 py-3 max-w-[240px]">
                    <p className="font-semibold text-slate-800 truncate">{s.assessmentTitle}</p>
                    <p className="text-[11px] text-slate-500"><span className="font-mono">{s.courseCode}</span> · {MODE_LABEL[s.mode] || s.mode}</p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {s.begun ? timeLeft(s.remainingSeconds) : 'Reading instructions'}
                      </span>
                    ) : (
                      <>
                        <p className="font-bold tabular-nums text-slate-900">{s.percentage ?? 0}%</p>
                        <p className="text-[11px] text-slate-500">{formatDateTime(s.submittedAt)}</p>
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-100 overflow-hidden">
                        <div className="h-full bg-ur-primary-dark" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-slate-500 tabular-nums">{s.answeredCount}/{s.totalQuestions}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-extrabold tabular-nums ${s.tabSwitchCount >= 2 ? 'text-red-600' : s.tabSwitchCount ? 'text-amber-600' : 'text-slate-400'}`}>
                      {s.tabSwitchCount}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={LEVEL_TONE[lvl]}>{s.autoSubmittedForIntegrity ? 'Auto-submitted' : lvl}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.recentEvents.length > 0 && (
                      <button type="button" onClick={() => setExpanded(open ? null : s.id)} aria-expanded={open} className="text-[11px] font-bold text-ur-primary-dark hover:underline cursor-pointer whitespace-nowrap">
                        {open ? 'Hide log' : `Event log (${s.recentEvents.length})`}
                      </button>
                    )}
                  </td>
                </tr>
                {open && (
                  <tr className="bg-slate-50">
                    <td colSpan={7} className="px-4 py-3">
                      <ol className="space-y-1 border-l-2 border-slate-200 pl-3">
                        {s.recentEvents.map((event, i) => (
                          <li key={i} className="flex gap-3 text-[11px] text-slate-700">
                            <span className="font-mono text-slate-400 shrink-0 tabular-nums">{new Date(event.at).toLocaleTimeString()}</span>
                            <span className="font-bold shrink-0">{EVENT_LABELS[event.type] || event.type}</span>
                            {event.message && <span className="text-slate-500 truncate">{event.message}</span>}
                          </li>
                        ))}
                      </ol>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-5">
      {error && <Notice tone="error" onRetry={load}>{error}</Notice>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatTile icon={Activity} label="Sitting now" value={live.length} sub="Live sessions in your scope" tone="text-emerald-700 bg-emerald-50" />
        <StatTile icon={TriangleAlert} label="Live with warnings" value={flaggedLive} sub="Strikes or focus lost" tone="text-amber-700 bg-amber-50" />
        <StatTile icon={ShieldAlert} label="Auto-submitted" value={autoSubmitted} sub="Reached the strike limit" tone="text-red-700 bg-red-50" />
      </div>

      <Card
        title={
          <span className="inline-flex items-center gap-2">
            <span className="w-2 h-2 bg-emerald-500 animate-pulse" aria-hidden="true" /> Live sessions
          </span>
        }
        subtitle={updatedAt ? `Updated ${updatedAt.toLocaleTimeString()} · refreshes every 15 s` : undefined}
        actions={
          <button type="button" onClick={() => void load()} disabled={refreshing} className={secondaryButton}>
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
        bodyClassName="p-0"
      >
        {live.length ? table(live, true) : (
          <EmptyState icon={ShieldCheck} title="No one is sitting an assessment right now">
            Sessions appear here as soon as a student opens an assessment.
          </EmptyState>
        )}
      </Card>

      <Card
        title="Integrity review"
        subtitle="Completed sessions with recorded events, newest first"
        icon={ShieldAlert}
        actions={
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="accent-ur-primary-dark w-4 h-4" />
            Flagged only
          </label>
        }
        bodyClassName="p-0"
      >
        {shownHistory.length ? table(shownHistory, false) : (
          <EmptyState icon={ShieldCheck} title={onlyFlagged ? 'No flagged sessions' : 'No integrity events recorded'}>
            {onlyFlagged ? 'Clear the filter to see sessions with minor events.' : 'Your cohort has a clean record so far.'}
          </EmptyState>
        )}
      </Card>
    </div>
  );
}
