import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, ClipboardCheck, Lightbulb, Sparkles } from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type MarkingAttempt,
  type MarkingQueueItem,
} from '@/services/staffService';
import { Badge, Card, EmptyState, Notice, Spinner, inputClass, primaryButton, secondaryButton } from '../ui';

type Draft = Record<string, { awarded: string; comment: string }>;

const fmtDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export default function MarkingPanel() {
  const [status, setStatus] = useState<'pending' | 'done'>('pending');
  const [queue, setQueue] = useState<MarkingQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<MarkingAttempt | null>(null);
  const [attemptLoading, setAttemptLoading] = useState(false);
  const [draft, setDraft] = useState<Draft>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadQueue = useCallback(async (which: 'pending' | 'done') => {
    setLoading(true);
    setError(null);
    try {
      setQueue(await staffService.getMarkingQueue(which));
    } catch (err) {
      setError(staffErrorMessage(err, 'The marking queue could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue(status);
  }, [loadQueue, status]);

  const open = async (id: string) => {
    setSelected(id);
    setNotice(null);
    setAttemptLoading(true);
    try {
      const next = await staffService.getMarkingAttempt(id);
      setAttempt(next);
      setDraft(
        Object.fromEntries(
          next.answers.map((a) => [
            a.instanceId,
            { awarded: String(a.markedAt ? a.awarded : a.suggested), comment: a.teacherComment },
          ])
        )
      );
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'This attempt could not be opened.') });
      setAttempt(null);
    } finally {
      setAttemptLoading(false);
    }
  };

  const problems = attempt
    ? attempt.answers.filter((a) => {
        const v = Number(draft[a.instanceId]?.awarded);
        return draft[a.instanceId]?.awarded === '' || !Number.isFinite(v) || v < 0 || v > a.marks;
      })
    : [];

  const save = async (goNext: boolean) => {
    if (!attempt || problems.length) return;
    setSaving(true);
    setNotice(null);
    try {
      const result = await staffService.saveMarks(
        attempt.id,
        attempt.answers.map((a) => ({
          instanceId: a.instanceId,
          awarded: Number(draft[a.instanceId].awarded),
          comment: draft[a.instanceId].comment,
        }))
      );
      setNotice({ tone: 'success', text: result.message });
      const remaining = queue.filter((item) => item.id !== attempt.id);
      if (status === 'pending' && result.attempt.markingStatus !== 'pending') setQueue(remaining);
      if (goNext && status === 'pending' && remaining.length) {
        await open(remaining[0].id);
      } else {
        setAttempt(result.attempt);
      }
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The marks could not be saved.') });
    } finally {
      setSaving(false);
    }
  };

  const writtenTotal = attempt ? attempt.answers.reduce((sum, a) => sum + (Number(draft[a.instanceId]?.awarded) || 0), 0) : 0;
  const projected = attempt ? Math.round(((attempt.objectiveScore + writtenTotal) / Math.max(1, attempt.maxScore)) * 1000) / 10 : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-start">
      <Card bodyClassName="p-0">
        <div className="flex border-b border-ur-border text-xs font-bold" role="group" aria-label="Filter">
          {(['pending', 'done'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setStatus(key);
                setSelected(null);
                setAttempt(null);
              }}
              aria-pressed={status === key}
              className={`flex-1 px-3 py-3 cursor-pointer border-b-2 -mb-px ${status === key ? 'border-ur-primary text-ur-ink' : 'border-transparent text-slate-500'}`}
            >
              {key === 'pending' ? 'To mark' : 'Marked'}
            </button>
          ))}
        </div>
        {error && <div className="p-3"><Notice tone="error" onRetry={() => void loadQueue(status)}>{error}</Notice></div>}
        {loading ? (
          <Spinner label="Loading..." />
        ) : queue.length === 0 ? (
          <EmptyState icon={ClipboardCheck} title={status === 'pending' ? 'Nothing to mark' : 'Nothing marked yet'}>
            {status === 'pending'
              ? 'Written answers appear here when an assessment holds results for marking.'
              : 'Attempts you mark appear here.'}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
            {queue.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => void open(item.id)}
                  className={`w-full text-left px-4 py-3 flex items-center gap-3 cursor-pointer ${selected === item.id ? 'bg-ur-primary-soft' : 'hover:bg-slate-50'}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-slate-900 truncate">{item.student.fullName}</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      <span className="font-mono">{item.course.code}</span> · {item.assessment.title}
                    </span>
                    <span className="block text-[11px] text-slate-400">{fmtDate(item.submittedAt)}</span>
                  </span>
                  {status === 'pending' ? <Badge tone="amber">{item.toMark}</Badge> : <span className="text-xs font-bold text-ur-navy tabular-nums">{item.percentage}%</span>}
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="space-y-4">
        {notice && <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
        {attemptLoading ? (
          <Card><Spinner label="Opening attempt..." /></Card>
        ) : !attempt ? (
          <Card>
            <EmptyState icon={ClipboardCheck} title="Pick an attempt">
              The AI suggests a mark for every written answer. Confirm or change it, add a comment, and save.
            </EmptyState>
          </Card>
        ) : (
          <>
            <Card bodyClassName="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">{attempt.course.code} · {attempt.assessment.title}</p>
                  <h2 className="text-lg font-extrabold text-ur-navy">{attempt.student.fullName}</h2>
                  <p className="text-[12px] text-slate-500 font-mono">{attempt.student.registrationNumber} · submitted {fmtDate(attempt.submittedAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total with these marks</p>
                  <p className={`text-2xl font-extrabold tabular-nums ${projected >= attempt.assessment.passMark ? 'text-ur-accent' : 'text-ur-navy'}`}>{projected}%</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {Math.round((attempt.objectiveScore + writtenTotal) * 10) / 10} / {attempt.maxScore} · pass {attempt.assessment.passMark}%
                  </p>
                </div>
              </div>
            </Card>

            {attempt.answers.map((a, index) => {
              const d = draft[a.instanceId] || { awarded: '', comment: '' };
              const value = Number(d.awarded);
              const bad = d.awarded === '' || !Number.isFinite(value) || value < 0 || value > a.marks;
              const set = (patch: Partial<typeof d>) => setDraft((prev) => ({ ...prev, [a.instanceId]: { ...d, ...patch } }));
              return (
                <Card key={a.instanceId} bodyClassName="p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[13px] font-semibold text-slate-900 leading-snug">
                      <span className="text-ur-ink mr-1">Q{index + 1}.</span>
                      {a.prompt}
                    </p>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {a.markedAt && <CheckCircle2 className="w-4 h-4 text-ur-accent" aria-label="Marked" />}
                      <Badge tone="slate">{a.type} · {a.marks}m</Badge>
                    </span>
                  </div>

                  <div className="rounded-xl bg-ur-bg border border-ur-border p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Student's answer · {words(a.answer)} words</p>
                    <p className="text-[13px] text-slate-800 whitespace-pre-wrap leading-relaxed">{a.answer || <em className="text-slate-400">No answer</em>}</p>
                  </div>

                  <details className="text-[12px]">
                    <summary className="cursor-pointer font-semibold text-ur-ink inline-flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" />Model answer{a.keywords.length ? ' and keywords' : ''}</summary>
                    <p className="mt-2 text-slate-700 whitespace-pre-wrap">{a.modelAnswer || '—'}</p>
                    {a.keywords.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {a.keywords.map((k) => (
                          <span key={k} className={`px-2 py-0.5 rounded-full text-[11px] border ${a.answer.toLowerCase().includes(k.toLowerCase()) ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-white border-slate-200 text-slate-500'}`}>
                            {k}
                          </span>
                        ))}
                      </div>
                    )}
                  </details>

                  {a.aiFeedback && (
                    <p className="text-[12px] text-slate-600 flex items-start gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-ur-ink mt-0.5 shrink-0" />
                      <span><strong className="text-slate-800">AI suggests {a.suggested}/{a.marks}.</strong> {a.aiFeedback}</span>
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-start">
                    <div>
                      <label htmlFor={`mk-${a.instanceId}`} className="block text-xs font-bold text-slate-700 mb-1">Mark</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`mk-${a.instanceId}`}
                          type="number"
                          min={0}
                          max={a.marks}
                          step={0.5}
                          value={d.awarded}
                          onChange={(e) => set({ awarded: e.target.value })}
                          className={`${inputClass} w-20 ${bad ? 'border-red-400' : ''}`}
                        />
                        <span className="text-sm text-slate-500">/ {a.marks}</span>
                      </div>
                      <div className="flex gap-1 mt-1.5">
                        {[0, a.marks / 2, a.marks].map((v) => (
                          <button key={v} type="button" onClick={() => set({ awarded: String(v) })} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 hover:bg-ur-primary-soft hover:text-ur-ink cursor-pointer tabular-nums">
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label htmlFor={`cm-${a.instanceId}`} className="block text-xs font-bold text-slate-700 mb-1">Comment for the student (optional)</label>
                      <textarea id={`cm-${a.instanceId}`} rows={2} maxLength={1500} value={d.comment} onChange={(e) => set({ comment: e.target.value })} className={`${inputClass} resize-y`} />
                    </div>
                  </div>
                </Card>
              );
            })}

            <div className="flex flex-wrap justify-end gap-2 sticky bottom-3">
              {problems.length > 0 && <span className="mr-auto self-center text-[12px] font-semibold text-red-600">Check {problems.length} mark{problems.length === 1 ? '' : 's'}.</span>}
              <button type="button" onClick={() => void save(false)} disabled={saving || problems.length > 0} className={`${secondaryButton} shadow-sm`}>
                Save marks
              </button>
              {status === 'pending' && (
                <button type="button" onClick={() => void save(true)} disabled={saving || problems.length > 0} className={`${primaryButton} shadow-sm`}>
                  {saving ? 'Saving...' : 'Save and next'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
