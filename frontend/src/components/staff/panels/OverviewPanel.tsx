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
import { formatDateTime, levelText } from '../format';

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
      <div className="relative overflow-hidden bg-gradient-to-br from-ur-navy-deep via-ur-primary-dark to-ur-royal text-white rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-ur-primary/30 blur-3xl" />
        <div>
          <p className="relative text-[11px] font-bold uppercase tracking-[0.12em] text-ur-primary-light">
            {isAdmin ? 'Administrator · whole school' : `Lecturer · ${cohort.scope || 'your programme'}`}
          </p>
          <h2 className="relative text-2xl font-extrabold tracking-[-0.02em] mt-1">
            Welcome back{overview?.staff?.fullName ? `, ${overview.staff.fullName}` : ''}
          </h2>
          <p className="relative text-sm text-white/70 mt-1.5 flex items-center gap-2">
            {live.length > 0 && <span className="h-2 w-2 rounded-full bg-ur-accent animate-pulse" />}
            {live.length
              ? `${live.length} sitting an assessment now`
              : 'No assessments in progress'}
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <Link to="/staff/dashboard/exams" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-ur-accent text-white text-[13px] font-semibold hover:bg-ur-accent-hover hover:-translate-y-px transition-all">
            <BookOpen className="w-4 h-4" /> Assessments
          </Link>
          <Link to="/staff/dashboard/upload" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border-[1.5px] border-white/35 text-white text-[13px] font-semibold hover:bg-white hover:text-ur-primary-dark transition-colors">
            <FileQuestion className="w-4 h-4" /> Question bank
          </Link>
          <Link to="/staff/dashboard/monitor" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border-[1.5px] border-white/35 text-white text-[13px] font-semibold hover:bg-white hover:text-ur-primary-dark transition-colors">
            <Activity className="w-4 h-4" /> Live monitor
            {live.length > 0 && <span className="ml-0.5 px-1.5 rounded-full bg-ur-accent text-white tabular-nums">{live.length}</span>}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatTile icon={Users} label="Active students" value={cohort.activeStudents ?? 0} sub={`${cohort.students ?? 0} on the roster`} tone="text-ur-accent" />
        <StatTile icon={BookOpen} label="Modules" value={cohort.courses ?? 0} sub={isAdmin ? 'Whole school' : cohort.scope} />
        <StatTile icon={GraduationCap} label="Graded attempts" value={cohort.gradedAttempts ?? 0} sub={`Average score ${cohort.averageScore ?? 0}%`} tone="text-violet-600" />
        <StatTile icon={TrendingUp} label="Pass rate" value={`${cohort.passRate ?? 0}%`} sub="All graded attempts" tone="text-ur-ink" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-start">
        <Card
          className="xl:col-span-3"
          title="Module performance"
          subtitle="Lowest averages first"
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
                <li key={course.id} className="px-5 sm:px-6 py-4 hover:bg-ur-bg/60 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-black truncate">
                        <span className="text-ur-ink">{course.code}</span> · {course.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {levelText(course.yearOfStudy)} · {course.students} student{course.students === 1 ? '' : 's'} · {course.attempts} attempt{course.attempts === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-extrabold tracking-tight tabular-nums text-ur-primary-dark">{course.average}%</p>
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
                        <span key={topic.topic} className="px-2 py-0.5 rounded-full bg-amber-50 text-[10px] font-semibold text-amber-800">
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
            <p className="px-5 sm:px-6 py-3 border-t border-ur-border text-xs text-ur-muted">
              No attempts yet in: {untouched.map((course) => course.code).join(', ')}
            </p>
          )}
        </Card>

        <div className="xl:col-span-2 space-y-5">
          <Card
            title="Recent integrity flags"
            icon={ShieldAlert}
            actions={
              <Link to="/staff/dashboard/monitor" className="text-xs font-semibold text-ur-ink hover:underline inline-flex items-center gap-1">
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
                  <li key={session.id} className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-ur-bg/60 transition-colors">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-black truncate">{session.student?.fullName || 'Unknown student'}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        <span className="font-semibold">{session.courseCode}</span> · {formatDateTime(session.submittedAt)}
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

        </div>
      </div>
    </div>
  );
}
