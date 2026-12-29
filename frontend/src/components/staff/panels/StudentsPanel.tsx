import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, Check, Download, Lock, LogOut, Search, ShieldAlert, Timer, Unlock, UserPlus, Users, X } from 'lucide-react';
import {
  staffErrorMessage,
  staffService,
  type SignupRequest,
  type StudentDetail,
  type StudentRecord,
} from '@/services/staffService';
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  Notice,
  ScoreBar,
  Spinner,
  inputClass,
  primaryButton,
  secondaryButton,
} from '../ui';
import { MODE_LABEL, formatDateTime, levelText, staffLabels } from '../format';
import { downloadText } from '../questionImport';

type SortKey = 'name' | 'average' | 'attempts' | 'flags' | 'lastLogin';

function SortHeader({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 uppercase tracking-wider cursor-pointer hover:text-slate-900">
      {label}
      <ArrowDownUp className={`w-3 h-3 ${active ? 'text-ur-primary-dark' : 'text-slate-300'}`} />
    </button>
  );
}

/** Accounts created through self sign-up, waiting for the school admin. */
function SignupRequests({ onDecided, onError }: { onDecided: (message: string, approved: boolean) => void; onError: (message: string) => void }) {
  const [requests, setRequests] = useState<SignupRequest[] | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let alive = true;
    staffService
      .getSignups()
      .then((list) => alive && setRequests(list))
      .catch(() => alive && setRequests([]));
    return () => {
      alive = false;
    };
  }, []);

  if (!requests?.length) return null;

  const decide = async (request: SignupRequest, decision: 'approve' | 'reject') => {
    setBusy(`${request.registrationNumber}:${decision}`);
    try {
      const message = await staffService.decideSignup(request.registrationNumber, decision);
      setRequests((list) => (list || []).filter((r) => r.registrationNumber !== request.registrationNumber));
      onDecided(message, decision === 'approve');
    } catch (err) {
      onError(staffErrorMessage(err, 'The request could not be updated.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <Card bodyClassName="p-0">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2 border-l-4 border-l-amber-500">
        <UserPlus className="w-4 h-4 text-amber-600" />
        <p className="text-sm font-extrabold text-slate-900">New account requests</p>
        <Badge tone="amber">{requests.length} waiting</Badge>
        <p className="ml-auto hidden sm:block text-[11px] text-slate-500">Accepted students can sign in and take exams.</p>
      </div>
      <ul className="divide-y divide-slate-100">
        {requests.map((r) => (
          <li key={r.registrationNumber} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">
                {r.fullName} <span className="ml-1 font-mono text-[11px] font-bold text-ur-primary-dark">{r.registrationNumber}</span>
              </p>
              <p className="text-[12px] text-slate-500 truncate">
                {r.email}
                {r.phone ? ` · ${r.phone}` : ''} · {r.program} · {levelText(r.yearOfStudy)} · {formatDateTime(r.requestedAt)}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <button type="button" onClick={() => void decide(r, 'reject')} disabled={Boolean(busy)} className={secondaryButton}>
                <X className="w-3.5 h-3.5" /> Decline
              </button>
              <button type="button" onClick={() => void decide(r, 'approve')} disabled={Boolean(busy)} className={primaryButton}>
                <Check className="w-3.5 h-3.5" /> {busy === `${r.registrationNumber}:approve` ? 'Accepting…' : 'Accept'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function csvCell(value: unknown) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export default function StudentsPanel() {
  const isAdmin = staffService.isAdmin();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [program, setProgram] = useState('');
  const [segment, setSegment] = useState<'all' | 'risk' | 'flagged' | 'locked' | 'inactive'>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'name', dir: 1 });
  const [selected, setSelected] = useState<StudentRecord | null>(null);
  const [confirm, setConfirm] = useState<{ action: 'unlock' | 'revoke'; student: StudentRecord } | null>(null);
  const [acting, setActing] = useState(false);
  // Stable so the drawer does not refetch on every parent render.
  const closeDrawer = useCallback(() => setSelected(null), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStudents(await staffService.getStudents());
    } catch (err) {
      setError(staffErrorMessage(err, 'The student roster could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const programs = useMemo(() => [...new Set(students.map((s) => s.program).filter(Boolean))] as string[], [students]);
  const years = useMemo(() => [...new Set(students.map((s) => s.yearOfStudy).filter(Boolean))].sort() as number[], [students]);

  const counts = useMemo(
    () => ({
      all: students.length,
      risk: students.filter((s) => (s.performance?.attempts || 0) > 0 && (s.performance?.average || 0) < 50).length,
      flagged: students.filter((s) => (s.performance?.integrityFlags || 0) > 0).length,
      locked: students.filter((s) => s.account?.locked).length,
      inactive: students.filter((s) => s.enrollmentStatus && s.enrollmentStatus !== 'active').length,
    }),
    [students]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = students.filter((s) => {
      if (year && String(s.yearOfStudy) !== year) return false;
      if (program && s.program !== program) return false;
      if (segment === 'risk' && !((s.performance?.attempts || 0) > 0 && (s.performance?.average || 0) < 50)) return false;
      if (segment === 'flagged' && !(s.performance?.integrityFlags || 0)) return false;
      if (segment === 'locked' && !s.account?.locked) return false;
      if (segment === 'inactive' && (!s.enrollmentStatus || s.enrollmentStatus === 'active')) return false;
      return !q || s.registrationNumber.toLowerCase().includes(q) || (s.fullName || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q);
    });
    const value = (s: StudentRecord): string | number => {
      switch (sort.key) {
        case 'average': return s.performance?.attempts ? s.performance.average : -1;
        case 'attempts': return s.performance?.attempts || 0;
        case 'flags': return s.performance?.integrityFlags || 0;
        case 'lastLogin': return s.lastLoginAt ? new Date(s.lastLoginAt).getTime() : 0;
        default: return (s.fullName || '').toLowerCase();
      }
    };
    return [...list].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [students, search, year, program, segment, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((current) => (current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: key === 'name' ? 1 : -1 }));

  const exportCsv = () => {
    const header = [staffLabels().studentId, 'Full name', 'Email', staffLabels().group, staffLabels().level, 'Status', 'Attempts', 'Average %', 'Best %', 'Pass rate %', 'Integrity strikes', 'Last sign-in'];
    const lines = filtered.map((s) =>
      [
        s.registrationNumber,
        s.fullName,
        s.email,
        s.program,
        s.yearOfStudy,
        s.account?.locked ? 'locked' : s.enrollmentStatus,
        s.performance?.attempts ?? 0,
        s.performance?.average ?? 0,
        s.performance?.best ?? 0,
        s.performance?.passRate ?? 0,
        s.performance?.integrityFlags ?? 0,
        s.lastLoginAt ? new Date(s.lastLoginAt).toISOString() : '',
      ].map(csvCell).join(',')
    );
    downloadText(`${(staffService.getStoredInstitution()?.code || 'school').toLowerCase()}-students-${new Date().toISOString().slice(0, 10)}.csv`, [header.join(','), ...lines].join('\n'), 'text/csv');
  };

  const runAction = async () => {
    if (!confirm) return;
    setActing(true);
    try {
      const message =
        confirm.action === 'unlock'
          ? await staffService.unlockStudent(confirm.student.registrationNumber)
          : await staffService.revokeStudentSessions(confirm.student.registrationNumber);
      setNotice({ tone: 'success', text: message });
      if (confirm.action === 'unlock') {
        setStudents((list) =>
          list.map((s) =>
            s.registrationNumber === confirm.student.registrationNumber
              ? { ...s, account: { locked: false, lockedUntil: null, failedLoginAttempts: 0 } }
              : s
          )
        );
      }
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The action could not be completed.') });
    } finally {
      setActing(false);
      setConfirm(null);
    }
  };

  if (loading) return <Spinner label="Loading students..." />;

  const header = (label: string, k: SortKey) => <SortHeader label={label} active={sort.key === k} onClick={() => toggleSort(k)} />;

  return (
    <div className="space-y-4">
      {error && <Notice tone="error" onRetry={load}>{error}</Notice>}
      {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      {isAdmin && (
        <SignupRequests
          onDecided={(message, approved) => {
            setNotice({ tone: 'success', text: message });
            if (approved) void load();
          }}
          onError={(message) => setNotice({ tone: 'error', text: message })}
        />
      )}

      <Card bodyClassName="p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, registration number or email" aria-label="Search students" className={`${inputClass} pl-9`} />
          </div>
          {programs.length > 1 && (
            <select value={program} onChange={(e) => setProgram(e.target.value)} aria-label={`Filter by ${staffLabels().group.toLowerCase()}`} className={`${inputClass} lg:w-60`}>
              <option value="">All {staffLabels().group.toLowerCase()}s</option>
              {programs.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          )}
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter by year" className={`${inputClass} lg:w-36`}>
            <option value="">All years</option>
            {years.map((y) => <option key={y} value={y}>{levelText(y)}</option>)}
          </select>
          <button type="button" onClick={exportCsv} disabled={!filtered.length} className={`${secondaryButton} shrink-0`}>
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Segments">
          {([
            ['all', 'All students'],
            ['risk', 'Below pass mark'],
            ['flagged', 'Integrity strikes'],
            ['locked', 'Locked accounts'],
            ['inactive', 'Not active'],
          ] as const).map(([key, label]) =>
            key === 'all' || counts[key] > 0 ? (
              <button
                key={key}
                type="button"
                onClick={() => setSegment(key)}
                aria-pressed={segment === key}
                className={`px-3 py-1.5  border text-[11px] font-bold cursor-pointer transition-colors ${
                  segment === key ? 'bg-ur-primary-dark border-ur-primary-dark text-white' : 'bg-white border-slate-300 text-slate-600 hover:border-slate-400'
                }`}
              >
                {label} <span className="tabular-nums opacity-75">{counts[key]}</span>
              </button>
            ) : null
          )}
        </div>
      </Card>

      <Card bodyClassName="p-0">
        {filtered.length === 0 ? (
          <EmptyState icon={Users} title={students.length ? 'No students match your filters' : 'No students in your cohort'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-[10px] font-bold text-slate-600">
                  <th className="px-4 py-2.5">{header('Student', 'name')}</th>
                  <th className="px-4 py-2.5 uppercase tracking-wider">{staffLabels().group}</th>
                  <th className="px-4 py-2.5">{header('Attempts', 'attempts')}</th>
                  <th className="px-4 py-2.5 min-w-[150px]">{header('Average', 'average')}</th>
                  <th className="px-4 py-2.5">{header('Strikes', 'flags')}</th>
                  <th className="px-4 py-2.5 uppercase tracking-wider">Account</th>
                  <th className="px-4 py-2.5">{header('Last sign-in', 'lastLogin')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const p = s.performance;
                  return (
                    <tr key={s.registrationNumber} onClick={() => setSelected(s)} className="hover:bg-slate-50 cursor-pointer">
                      <td className="px-4 py-3">
                        <button type="button" onClick={(e) => { e.stopPropagation(); setSelected(s); }} className="text-left cursor-pointer">
                          <span className="block font-bold text-slate-900 hover:text-ur-primary-dark">{s.fullName || '—'}</span>
                          <span className="block font-mono text-[11px] text-ur-primary-dark">{s.registrationNumber}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p className="truncate max-w-[200px]">{s.program}</p>
                        <p className="text-[11px] text-slate-500">{levelText(s.yearOfStudy)}</p>
                      </td>
                      <td className="px-4 py-3 font-bold tabular-nums text-slate-800">{p?.attempts ?? 0}</td>
                      <td className="px-4 py-3">
                        {p?.attempts ? (
                          <div className="space-y-1">
                            <span className={`font-bold tabular-nums ${p.average < 50 ? 'text-amber-700' : 'text-slate-900'}`}>{p.average}%</span>
                            <ScoreBar value={p.average} />
                          </div>
                        ) : (
                          <span className="text-slate-400">No attempts</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-extrabold tabular-nums ${(p?.integrityFlags || 0) >= 2 ? 'text-red-600' : p?.integrityFlags ? 'text-amber-600' : 'text-slate-300'}`}>
                          {p?.integrityFlags || 0}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {s.account?.locked ? (
                          <Badge tone="red"><Lock className="w-2.5 h-2.5" /> Locked</Badge>
                        ) : s.enrollmentStatus && s.enrollmentStatus !== 'active' ? (
                          <Badge tone="slate">{s.enrollmentStatus}</Badge>
                        ) : (
                          <Badge tone="green">Active</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTime(s.lastLoginAt, false)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-500">
          Showing {filtered.length} of {students.length} · Identity and enrolment come from the University registry and are read-only here.
        </p>
      </Card>

      {selected && (
        <StudentDrawer
          student={selected}
          isAdmin={isAdmin}
          onClose={closeDrawer}
          onAction={(action) => setConfirm({ action, student: selected })}
          onExtraTime={(percent) => {
            const reg = selected.registrationNumber;
            setStudents((list) => list.map((s) => (s.registrationNumber === reg ? { ...s, extraTimePercent: percent } : s)));
            setSelected((s) => (s ? { ...s, extraTimePercent: percent } : s));
          }}
        />
      )}

      <Modal
        open={Boolean(confirm)}
        size="sm"
        title={confirm?.action === 'unlock' ? 'Unlock account?' : 'Sign out all sessions?'}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <button type="button" onClick={() => setConfirm(null)} className={secondaryButton}>Cancel</button>
            <button type="button" onClick={() => void runAction()} disabled={acting} className={primaryButton}>
              {acting ? 'Working...' : confirm?.action === 'unlock' ? 'Unlock now' : 'Sign out everywhere'}
            </button>
          </>
        }
      >
        {confirm && (
          <p className="text-sm text-slate-700 leading-relaxed">
            {confirm.action === 'unlock'
              ? <>Clear the failed sign-in counter for <strong>{confirm.student.fullName}</strong> so they can sign in immediately. Only do this after confirming the student's identity.</>
              : <>Every device signed in as <strong>{confirm.student.fullName}</strong> will be signed out at once. Use this if an account may have been shared or compromised. An assessment in progress keeps running on the server and is submitted when its time ends.</>}
          </p>
        )}
      </Modal>
    </div>
  );
}

// Exam access arrangement: a percentage of extra time on every timed attempt.
function ExtraTime({ student, isAdmin, onSaved }: { student: StudentRecord; isAdmin: boolean; onSaved: (percent: number) => void }) {
  const current = student.extraTimePercent || 0;
  const [value, setValue] = useState(String(current));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const save = async (percent: number) => {
    setSaving(true);
    setMessage(null);
    try {
      const result = await staffService.setExtraTime(student.registrationNumber, percent);
      setValue(String(result.extraTimePercent));
      onSaved(result.extraTimePercent);
      setMessage({ tone: 'success', text: result.message });
    } catch (err) {
      setMessage({ tone: 'error', text: staffErrorMessage(err, 'Extra time could not be saved.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border border-slate-200 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
          <Timer className="w-3.5 h-3.5" /> Exam arrangements
        </h3>
        <span className="text-xs font-bold text-ur-navy">{current ? `+${current}% time` : 'Standard time'}</span>
      </div>
      {isAdmin ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 25, 50].map((p) => (
            <button
              key={p}
              type="button"
              disabled={saving}
              onClick={() => void save(p)}
              className={`px-2.5 py-1  text-[11px] font-semibold cursor-pointer ${current === p ? 'bg-ur-primary text-white' : 'bg-slate-100 text-slate-600 hover:bg-ur-primary-soft hover:text-ur-ink'}`}
            >
              {p ? `+${p}%` : 'None'}
            </button>
          ))}
          <input
            type="number"
            min={0}
            max={200}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label="Extra time percentage"
            className={`${inputClass} w-20 ml-auto`}
          />
          <button type="button" disabled={saving || Number(value) === current} onClick={() => void save(Math.round(Number(value) || 0))} className={secondaryButton}>
            Save
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">Only an administrator can change this.</p>
      )}
      {message && <p className={`text-[11px] font-semibold ${message.tone === 'success' ? 'text-emerald-700' : 'text-red-600'}`}>{message.text}</p>}
    </section>
  );
}

function StudentDrawer({
  student,
  isAdmin,
  onClose,
  onAction,
  onExtraTime,
}: {
  student: StudentRecord;
  isAdmin: boolean;
  onClose: () => void;
  onAction: (action: 'unlock' | 'revoke') => void;
  onExtraTime: (percent: number) => void;
}) {
  const [detail, setDetail] = useState<{ reg: string; data: StudentDetail | null; error: string | null } | null>(null);
  const current = detail?.reg === student.registrationNumber ? detail : null;

  useEffect(() => {
    let cancelled = false;
    staffService
      .getStudentDetail(student.registrationNumber)
      .then((data) => !cancelled && setDetail({ reg: student.registrationNumber, data, error: null }))
      .catch((err) => !cancelled && setDetail({ reg: student.registrationNumber, data: null, error: staffErrorMessage(err) }));
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      document.removeEventListener('keydown', onKey);
    };
  }, [student.registrationNumber, onClose]);

  const data = current?.data;
  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-slate-900/40" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${student.fullName} details`}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white flex flex-col"
      >
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-ur-primary-dark">{student.registrationNumber}</p>
            <h2 className="text-base font-extrabold text-slate-900 truncate">{student.fullName}</h2>
            <p className="text-xs text-slate-500 truncate">{student.program} · {levelText(student.yearOfStudy)}</p>
            {student.email && <p className="text-xs text-slate-500 truncate">{student.email}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {student.account?.locked && (
            <Notice tone="warning">
              Locked after {student.account.failedLoginAttempts} wrong PINs until {formatDateTime(student.account.lockedUntil)}.
            </Notice>
          )}

          <ExtraTime key={student.registrationNumber} student={student} isAdmin={isAdmin} onSaved={onExtraTime} />

          {!current ? (
            <Spinner label="Loading analytics..." />
          ) : current.error ? (
            <Notice tone="error">{current.error}</Notice>
          ) : data ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-slate-200 border border-slate-200 overflow-hidden">
                {[
                  ['Attempts', data.stats.attempts],
                  ['Average', `${data.stats.averagePercentage}%`],
                  ['Pass rate', `${data.stats.passRate}%`],
                  ['Time on task', `${data.stats.studyMinutes} min`],
                ].map(([label, value]) => (
                  <div key={label as string} className="bg-white p-3">
                    <p className="text-base font-extrabold tabular-nums text-slate-900">{value}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                  </div>
                ))}
              </div>

              {data.coursePerformance.length > 0 && (
                <section>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">By module</h3>
                  <ul className="space-y-2.5">
                    {data.coursePerformance.map((c) => (
                      <li key={c.code}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800 truncate"><span className="font-mono text-ur-primary-dark">{c.code}</span> · {c.title}</span>
                          <span className="font-bold tabular-nums shrink-0 ml-2">{c.average}%</span>
                        </div>
                        <ScoreBar value={c.average} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {data.weakTopics.length > 0 && (
                <section>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Needs support</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {data.weakTopics.map((t) => (
                      <span key={t.key} className="px-2 py-1 bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
                        {t.title} · {t.percentage}%
                      </span>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Recent attempts</h3>
                {data.recentAttempts.length === 0 ? (
                  <p className="text-xs text-slate-500">No graded attempts yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 border border-slate-200">
                    {data.recentAttempts.slice(0, 8).map((a) => (
                      <li key={a.id} className="px-3 py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-800 truncate">{a.assessmentTitle || 'Assessment'}</p>
                          <p className="text-[11px] text-slate-500">
                            <span className="font-mono">{a.courseCode}</span> · {MODE_LABEL[a.mode || ''] || a.mode} · {formatDateTime(a.submittedAt, false)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {a.autoSubmitted && <ShieldAlert className="w-3.5 h-3.5 text-red-500" aria-label="Auto-submitted" />}
                          {a.percentage == null ? <Badge tone="slate">Held</Badge> : <Badge tone={a.passed ? 'green' : 'amber'}>{a.percentage}%</Badge>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>

        {isAdmin && (
          <footer className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 w-full">Administrator actions</span>
            <button type="button" onClick={() => onAction('unlock')} disabled={!student.account?.locked} className={secondaryButton} title={student.account?.locked ? undefined : 'The account is not locked'}>
              <Unlock className="w-3.5 h-3.5" /> Unlock account
            </button>
            <button type="button" onClick={() => onAction('revoke')} className={secondaryButton}>
              <LogOut className="w-3.5 h-3.5" /> Sign out all sessions
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
