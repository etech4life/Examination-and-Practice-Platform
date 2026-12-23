import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, Eye, EyeOff, Flag, Pencil, Search } from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type AssessmentAnalysis,
  type ResultAttemptRow,
  type ResultStudentRow,
  type StaffAssessment,
} from '@/services/staffService';
import { Badge, EmptyState, Modal, Notice, Spinner, inputClass, primaryButton, secondaryButton } from '../ui';

type Tab = 'sheet' | 'analysis';

function downloadCsv(name: string, rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens accents correctly.
  const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const fileSafe = (s: string) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();
const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');
const minutes = (s: number | null) => (s == null ? '' : Math.round(s / 60));

export default function AssessmentResults({
  assessment,
  onClose,
  onReleased,
}: {
  assessment: StaffAssessment;
  onClose: () => void;
  onReleased: () => void;
}) {
  const [tab, setTab] = useState<Tab>('sheet');
  const [students, setStudents] = useState<ResultStudentRow[]>([]);
  const [attempts, setAttempts] = useState<ResultAttemptRow[]>([]);
  const [analysis, setAnalysis] = useState<AssessmentAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [releasing, setReleasing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [results, items] = await Promise.all([staffService.getResults(assessment.id), staffService.getAnalysis(assessment.id)]);
      setStudents(results.students);
      setAttempts(results.attempts);
      setAnalysis(items);
    } catch (err) {
      setError(staffErrorMessage(err, 'Results could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, [assessment.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const held = attempts.filter((a) => !a.released).length;
  const toMark = attempts.filter((a) => a.markingStatus === 'pending').length;

  const release = async () => {
    setReleasing(true);
    try {
      const result = await staffService.releaseResults(assessment.id);
      setNotice(result.message);
      onReleased();
      await load();
    } catch (err) {
      setError(staffErrorMessage(err, 'Results could not be released.'));
    } finally {
      setReleasing(false);
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? students.filter((s) => s.fullName.toLowerCase().includes(q) || s.registrationNumber.toLowerCase().includes(q)) : students;
  }, [students, query]);

  const base = `${fileSafe(assessment.course.code || 'module')}-${fileSafe(assessment.title)}`;
  const exportSheet = () =>
    downloadCsv(`${base}-marks.csv`, [
      ['Registration number', 'Full name', 'Attempts', 'Best %', 'Latest %', 'Result', 'Last submitted', 'Awaiting marking'],
      ...students.map((s) => [s.registrationNumber, s.fullName, s.attempts, s.best, s.last, s.passed ? 'Pass' : 'Fail', fmtDate(s.lastSubmittedAt), s.toMark]),
    ]);
  const exportAttempts = () =>
    downloadCsv(`${base}-attempts.csv`, [
      ['Registration number', 'Full name', 'Score', 'Out of', '%', 'Result', 'Released', 'Marking', 'Minutes used', 'Extra minutes', 'Tab switches', 'Auto-submitted', 'Submitted'],
      ...attempts.map((a) => [
        a.registrationNumber,
        a.fullName,
        a.score,
        a.maxScore,
        a.percentage,
        a.passed ? 'Pass' : 'Fail',
        a.released ? 'Yes' : 'No',
        a.markingStatus,
        minutes(a.timeUsedSeconds),
        a.extraMinutes,
        a.tabSwitchCount,
        a.autoSubmitted ? 'Yes' : 'No',
        fmtDate(a.submittedAt),
      ]),
    ]);

  return (
    <Modal
      open
      size="lg"
      title={`${assessment.course.code} · ${assessment.title}`}
      onClose={onClose}
      footer={
        <>
          {tab === 'sheet' && students.length > 0 && (
            <>
              <button type="button" onClick={exportAttempts} className={`${secondaryButton} mr-auto`}>
                <Download className="w-3.5 h-3.5" /> All attempts (CSV)
              </button>
              <button type="button" onClick={exportSheet} className={secondaryButton}>
                <Download className="w-3.5 h-3.5" /> Mark sheet (CSV)
              </button>
            </>
          )}
          {(held > 0 || assessment.resultsRelease === 'manual') && (
            <button type="button" onClick={() => void release()} disabled={releasing || (held > 0 && held === toMark) || Boolean(assessment.resultsReleasedAt && held === 0)} className={primaryButton}>
              <Eye className="w-3.5 h-3.5" /> {releasing ? 'Releasing...' : `Release results${held - toMark > 0 ? ` (${held - toMark})` : ''}`}
            </button>
          )}
          <button type="button" onClick={onClose} className={secondaryButton}>Close</button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-1 border-b border-slate-200 -mt-1" role="tablist">
          {([
            ['sheet', 'Mark sheet'],
            ['analysis', 'Question analysis'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-3 py-2 text-[13px] font-semibold border-b-2 -mb-px cursor-pointer ${
                tab === id ? 'border-ur-primary text-ur-ink' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {label}
              {id === 'analysis' && analysis?.summary.flagged ? (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">{analysis.summary.flagged}</span>
              ) : null}
            </button>
          ))}
        </div>

        {error && <Notice tone="error" onRetry={load}>{error}</Notice>}
        {notice && <Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice>}
        {toMark > 0 && (
          <Notice tone="warning">
            {toMark} attempt{toMark === 1 ? '' : 's'} have written answers to mark.{' '}
            <Link to="/staff/dashboard/marking" className="font-bold underline">Open Marking</Link>
          </Notice>
        )}

        {loading ? (
          <Spinner label="Loading results..." />
        ) : tab === 'sheet' ? (
          students.length === 0 ? (
            <EmptyState icon={Pencil} title="No submitted attempts yet">Results appear here as students submit.</EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-slate-600">
                <span><strong className="text-ur-navy text-base">{students.length}</strong> students</span>
                <span><strong className="text-ur-navy text-base">{attempts.length}</strong> attempts</span>
                <span><strong className="text-ur-navy text-base">{students.filter((s) => s.passed).length}</strong> passed</span>
                {held > 0 && <span className="inline-flex items-center gap-1"><EyeOff className="w-3.5 h-3.5" />{held} held from students</span>}
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a student" aria-label="Find a student" className={`${inputClass} pl-9`} />
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      {['Student', 'Attempts', 'Best', 'Latest', 'Result', 'Last submitted'].map((h) => (
                        <th key={h} className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((s) => (
                      <tr key={s.registrationNumber}>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-slate-900">{s.fullName}</p>
                          <p className="text-[11px] font-mono text-slate-500">{s.registrationNumber}</p>
                        </td>
                        <td className="px-3 py-2 tabular-nums">{s.attempts}</td>
                        <td className="px-3 py-2 tabular-nums font-bold text-slate-900">{s.best}%</td>
                        <td className="px-3 py-2 tabular-nums">{s.last}%</td>
                        <td className="px-3 py-2">
                          {s.toMark > 0 ? <Badge tone="amber">To mark</Badge> : s.passed ? <Badge tone="green">Pass</Badge> : <Badge tone="red">Fail</Badge>}
                        </td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{fmtDate(s.lastSubmittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : analysis && analysis.summary.attempts > 0 ? (
          <AnalysisView analysis={analysis} />
        ) : (
          <EmptyState icon={Flag} title="No data yet">Question analysis needs submitted attempts. It becomes reliable from about 10.</EmptyState>
        )}
      </div>
    </Modal>
  );
}

function AnalysisView({ analysis }: { analysis: AssessmentAnalysis }) {
  const { summary, distribution, questions } = analysis;
  const peak = Math.max(1, ...distribution.map((d) => d.count));
  const [onlyFlagged, setOnlyFlagged] = useState(summary.flagged > 0);
  const list = onlyFlagged ? questions.filter((q) => q.flags.length) : questions;

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {[
          ['Attempts', summary.attempts],
          ['Average', `${summary.average}%`],
          ['Median', `${summary.median}%`],
          ['Highest', `${summary.highest}%`],
          ['Lowest', `${summary.lowest}%`],
          ['Pass rate', `${summary.passRate}%`],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</dt>
            <dd className="text-xl font-extrabold text-ur-navy tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Score distribution: one series, so one hue and no legend. */}
      <figure>
        <figcaption className="text-xs font-bold text-slate-700 mb-2">Score distribution (pass mark {summary.passMark}%)</figcaption>
        <div className="flex items-end gap-[2px] h-32 border-b border-slate-300" role="img" aria-label={distribution.map((d) => `${d.from} to ${d.to}%: ${d.count}`).join(', ')}>
          {distribution.map((d) => (
            <div key={d.from} className="flex-1 h-full flex flex-col justify-end items-center group" title={`${d.from}–${d.to}%: ${d.count} attempt${d.count === 1 ? '' : 's'}`}>
              {d.count > 0 && <span className="text-[10px] text-slate-600 tabular-nums mb-0.5">{d.count}</span>}
              <div
                className={`w-full rounded-t-[4px] transition-opacity group-hover:opacity-80 ${d.from >= summary.passMark ? 'bg-ur-primary' : 'bg-ur-primary/45'}`}
                style={{ height: `${(d.count / peak) * 85}%`, minHeight: d.count ? 3 : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-[2px] mt-1">
          {distribution.map((d) => (
            <span key={d.from} className="flex-1 text-center text-[10px] text-slate-500 tabular-nums">{d.from}</span>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-1">Lighter bars are below the pass mark.</p>
      </figure>

      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-extrabold text-ur-navy">Questions</h3>
        <label className="text-[12px] text-slate-600 inline-flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="accent-ur-primary" />
          Only questions to check ({summary.flagged})
        </label>
      </div>
      <p className="text-[11px] text-slate-500 -mt-3">
        <strong>Facility</strong>: share of marks earned (higher = easier). <strong>Discrimination</strong>: how much better the top 27% did than the bottom 27%; above 0.3 is good, below 0 means something is wrong.
      </p>

      <ol className="space-y-3">
        {list.map((q, index) => (
          <li key={q.questionId || index} className={`rounded-xl border p-4 ${q.flags.length ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] text-slate-900 leading-snug">{q.prompt}</p>
              <span className="text-[10px] font-bold uppercase text-slate-500 whitespace-nowrap">{q.type} · {q.marks}m</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{q.topic} · {q.difficulty} · seen {q.attempts}× · answered {q.answeredRate}%</p>

            <div className="grid grid-cols-2 gap-4 mt-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Facility</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-ur-primary rounded-full" style={{ width: `${q.facility}%` }} />
                  </div>
                  <span className="text-sm font-bold text-ur-navy tabular-nums w-10 text-right">{q.facility}%</span>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Discrimination</p>
                <p className="text-sm font-bold text-ur-navy tabular-nums">
                  {q.discrimination == null ? <span className="text-slate-400 font-normal text-xs">needs 4+ attempts</span> : q.discrimination.toFixed(2)}
                </p>
              </div>
            </div>

            {q.options.length > 0 && (
              <ul className="mt-3 space-y-1">
                {q.options.map((o) => {
                  const share = q.attempts ? Math.round((o.picks / q.attempts) * 100) : 0;
                  const correct = o.key === q.correctAnswer;
                  return (
                    <li key={o.key} className="flex items-center gap-2 text-[12px]" title={`${o.picks} of ${q.attempts} chose ${o.key}`}>
                      <span className={`w-5 font-bold ${correct ? 'text-emerald-700' : 'text-slate-500'}`}>{o.key}</span>
                      <span className="w-40 sm:w-56 truncate text-slate-700">{o.text}</span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-ur-primary/70 rounded-full" style={{ width: `${share}%` }} />
                      </div>
                      <span className="w-9 text-right tabular-nums text-slate-600">{share}%</span>
                      <span className="w-16 text-[10px] font-bold text-emerald-700 inline-flex items-center gap-0.5">
                        {correct && (<><CheckCircle2 className="w-3 h-3" />Correct</>)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            {q.flags.length > 0 && (
              <ul className="mt-3 space-y-1">
                {q.flags.map((flag) => (
                  <li key={flag} className="text-[12px] text-amber-900 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {flag}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {!list.length && <li className="text-center text-[13px] text-slate-500 py-6">No questions need checking.</li>}
      </ol>
    </div>
  );
}
