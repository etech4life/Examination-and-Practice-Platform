import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  FileQuestion,
  GraduationCap,
  ShieldAlert,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type CourseStat,
  type IntegritySession,
  type StaffOverviewData,
} from '@/services/staffService';
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  ScoreBar,
  Spinner,
  StatTile,
} from '../ui';
import { formatDateTime } from '../format';

export default function OverviewPanel() {
  const [overview, setOverview] = useState<StaffOverviewData | null>(null);
  const [courses, setCourses] = useState<CourseStat[]>([]);
  const [sessions, setSessions] = useState<IntegritySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [o, c, s] = await Promise.allSettled([
      staffService.getOverview(),
      staffService.getCourseStats(),
      staffService.getIntegritySessions(),
    ]);
    if (o.status === 'fulfilled') setOverview(o.value);
    if (c.status === 'fulfilled') setCourses(c.value);
    if (s.status === 'fulfilled') setSessions(s.value);
    const failed = [o, c, s].find((result) => result.status === 'rejected') as PromiseRejectedResult | undefined;
    if (failed) setError(staffErrorMessage(failed.reason, 'Some dashboard data could not be loaded.'));
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner label="Loading overview..." />;

  const cohort = overview?.cohort || {};
  const live = sessions.filter((s) => s.status === 'in_progress');
  const flagged = sessions
    .filter((s) => s.status !== 'in_progress' && (s.tabSwitchCount > 0 || s.autoSubmittedForIntegrity))
    .slice(0, 5);
  const isAdmin = overview?.staff?.role === 'admin';
  const attention = [...courses]
    .filter((course) => course.attempts > 0)
    .sort((a, b) => a.average - b.average)
    .slice(0, 6);
  const untouched = courses.filter((course) => course.attempts === 0);

  return (
    <div className="space-y-5">
      {error && <Notice tone="warning" onRetry={load}>{error}</Notice>}

      {/* Welcome strip */}
      <div className="bg-[#003852] text-white rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/60">
            {isAdmin ? 'Administrator · institution-wide' : `Lecturer · ${cohort.scope || 'your programme'}`}
          </p>
          <h2 className="text-lg font-extrabold mt-0.5">
            Welcome back{overview?.staff?.fullName ? `, ${overview.staff.fullName}` : ''}
          </h2>
          <p className="text-xs text-white/70 mt-1">
            {live.length
              ? `${live.length} student${live.length === 1 ? ' is' : 's are'} sitting an assessment right now.`
              : 'No assessments are in progress right now.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/staff/dashboard/exams" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-white text-[#003852] text-xs font-bold hover:bg-slate-100">
            <BookOpen className="w-3.5 h-3.5" /> Manage assessments
          </Link>
          <Link to="/staff/dashboard/upload" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-white/30 text-white text-xs font-bold hover:bg-white/10">
            <FileQuestion className="w-3.5 h-3.5" /> Question bank
          </Link>
          <Link to="/staff/dashboard/monitor" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-white/30 text-white text-xs font-bold hover:bg-white/10">
            <Activity className="w-3.5 h-3.5" /> Live monitor
            {live.length > 0 && <span className="ml-0.5 px-1.5 rounded bg-emerald-400 text-[#003852] tabular-nums">{live.length}</span>}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatTile icon={Users} label="Active students" value={cohort.activeStudents ?? 0} sub={`${cohort.students ?? 0} on the roster`} tone="text-emerald-700 bg-emerald-50" />
        <StatTile icon={BookOpen} label="Modules" value={cohort.courses ?? 0} sub={isAdmin ? 'All programmes' : cohort.scope} />
        <StatTile icon={GraduationCap} label="Graded attempts" value={cohort.gradedAttempts ?? 0} sub={`Average score ${cohort.averageScore ?? 0}%`} tone="text-violet-700 bg-violet-50" />
        <StatTile icon={TrendingUp} label="Pass rate" value={`${cohort.passRate ?? 0}%`} sub="Across all graded attempts" tone="text-[#00618B] bg-sky-50" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-start">
        <Card
          className="xl:col-span-3"
          title="Module performance"
          subtitle="Lowest averages first: where teaching support helps most"
          icon={Target}
          bodyClassName="p-0"
        >
          {attention.length === 0 ? (
            <EmptyState icon={BookOpen} title="No graded attempts yet">
              Results will appear here once students complete assessments in your modules.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {attention.map((course) => (
                <li key={course.id} className="px-4 sm:px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        <span className="font-mono text-[#004D70]">{course.code}</span> · {course.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Year {course.yearOfStudy} · {course.students} student{course.students === 1 ? '' : 's'} · {course.attempts} attempt{course.attempts === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold tabular-nums text-slate-900">{course.average}%</p>
                      <p className="text-[10px] text-slate-500 tabular-nums">{course.passRate}% pass</p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <ScoreBar value={course.average} />
                  </div>
                  {course.weakestTopics.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 self-center">Weakest</span>
                      {course.weakestTopics.map((topic) => (
                        <span key={topic.topic} className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-900">
                          {topic.title} · {topic.percentage}%
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {untouched.length > 0 && (
            <p className="px-4 sm:px-5 py-3 border-t border-slate-100 text-[11px] text-slate-500">
              No attempts yet in: {untouched.map((course) => course.code).join(', ')}
            </p>
          )}
        </Card>

        <div className="xl:col-span-2 space-y-5">
          <Card
            title="Recent integrity flags"
            icon={ShieldAlert}
            actions={
              <Link to="/staff/dashboard/monitor" className="text-[11px] font-bold text-[#004D70] hover:underline inline-flex items-center gap-1">
                Review all <ArrowRight className="w-3 h-3" />
              </Link>
            }
            bodyClassName="p-0"
          >
            {flagged.length === 0 ? (
              <EmptyState icon={ShieldAlert} title="No flags">
                Completed sessions with tab switches or auto-submission will be listed here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {flagged.map((session) => (
                  <li key={session.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{session.student?.fullName || 'Unknown student'}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        <span className="font-mono">{session.courseCode}</span> · {formatDateTime(session.submittedAt)}
                      </p>
                    </div>
                    {session.autoSubmittedForIntegrity ? (
                      <Badge tone="red">Auto-submitted</Badge>
                    ) : (
                      <Badge tone={session.tabSwitchCount >= 2 ? 'red' : 'amber'}>
                        {session.tabSwitchCount} strike{session.tabSwitchCount === 1 ? '' : 's'}
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Your responsibilities" icon={GraduationCap}>
            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex gap-2"><span className="text-[#004D70] font-bold">1.</span> Keep each module's question bank large enough for its assessments (Question Bank).</li>
              <li className="flex gap-2"><span className="text-[#004D70] font-bold">2.</span> Publish assessments only when ready; drafts stay hidden from students.</li>
              <li className="flex gap-2"><span className="text-[#004D70] font-bold">3.</span> Review integrity flags after each sitting (Live Monitoring).</li>
              {isAdmin && (
                <li className="flex gap-2"><span className="text-[#004D70] font-bold">4.</span> Set platform exam rules and manage locked accounts (Rules &amp; Security, Students).</li>
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
