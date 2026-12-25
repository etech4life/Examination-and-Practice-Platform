import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Timer, BarChart3, Check, Search, CloudUpload, Award } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface StepItem {
  icon: LucideIcon;
  title: string;
  description: string;
  details: string[];
  Preview: (props: { on: boolean }) => React.ReactElement;
}

const STEP_MS = 3400;

/* ---------- small illustrative previews (not live data) ---------- */

function SignInPreview({ on }: { on: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 h-8 px-2.5 border border-slate-200 bg-white text-[11px] text-slate-500">
        <Search className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-700">University of Rwanda</span>
        <span className={`ml-auto inline-flex items-center gap-1 px-1.5 py-px text-[9px] font-bold transition-all duration-500 ${on ? 'bg-emerald-50 text-emerald-700 opacity-100' : 'opacity-0'}`}>
          <Check className="w-2.5 h-2.5" /> Selected
        </span>
      </div>
      <div className="flex items-center h-8 px-2.5 border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 tabular-nums overflow-hidden">
        <span className={`inline-block overflow-hidden whitespace-nowrap align-bottom transition-[max-width] ease-out ${on ? 'max-w-[90px] duration-[1400ms]' : 'max-w-0 duration-0'}`}>223452022</span>
        <span className="ml-px w-px h-3.5 bg-slate-500 animate-pulse" />
        <span className="ml-auto text-slate-300 tracking-[0.2em]">••••</span>
      </div>
      <div className={`h-8 grid place-items-center text-[11px] font-bold text-white transition-colors duration-500 ${on ? 'bg-ur-primary' : 'bg-slate-300'}`}>Sign in</div>
    </div>
  );
}

function ExamPreview({ on }: { on: boolean }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex gap-3">
      <div className="relative w-14 h-14 shrink-0">
        <svg viewBox="0 0 44 44" className="w-full h-full -rotate-90">
          <circle cx="22" cy="22" r={r} fill="none" stroke="#E2E8F0" strokeWidth="4" />
          <circle
            cx="22"
            cy="22"
            r={r}
            fill="none"
            stroke="#23A8DE"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={on ? c * 0.38 : c * 0.05}
            className={`transition-[stroke-dashoffset] ease-linear ${on ? 'duration-[3200ms]' : 'duration-500'}`}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-[10px] font-extrabold tabular-nums text-ur-primary-dark">42:18</span>
      </div>
      <div className="flex-1 space-y-1.5">
        {['A', 'B', 'C'].map((letter, i) => {
          const picked = on && i === 1;
          return (
            <div
              key={letter}
              className={`flex items-center gap-2 h-6 px-2 border text-[10px] transition-all duration-500 ${
                picked ? 'border-ur-primary bg-ur-primary-soft text-ur-primary-dark font-bold' : 'border-slate-200 bg-white text-slate-400'
              }`}
              style={{ transitionDelay: picked ? '700ms' : '0ms' }}
            >
              <span className={`w-4 h-4 grid place-items-center text-[8px] font-bold ${picked ? 'bg-ur-primary text-white' : 'bg-slate-100 text-slate-500'}`}>{letter}</span>
              <span className={`h-1.5 ${picked ? 'bg-ur-primary/40' : 'bg-slate-200'}`} style={{ width: `${[60, 72, 48][i]}%` }} />
            </div>
          );
        })}
        <span
          className={`inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'}`}
          style={{ transitionDelay: on ? '1300ms' : '0ms' }}
        >
          <CloudUpload className="w-3 h-3" /> Answer saved
        </span>
      </div>
    </div>
  );
}

function ResultsPreview({ on }: { on: boolean }) {
  const topics = [
    { name: 'Algorithms', value: 92, tone: 'bg-emerald-500' },
    { name: 'Databases', value: 78, tone: 'bg-ur-primary' },
    { name: 'Networks', value: 54, tone: 'bg-amber-500' },
  ];
  return (
    <div className="flex gap-3">
      <div className="w-14 shrink-0 text-center">
        <p className="text-xl font-extrabold tabular-nums text-ur-primary-dark leading-none">82%</p>
        <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-emerald-600">Passed</p>
        <span className={`mt-1.5 inline-grid place-items-center w-6 h-6 bg-amber-50 text-amber-600 transition-transform duration-500 ${on ? 'scale-100' : 'scale-0'}`} style={{ transitionDelay: on ? '1200ms' : '0ms' }}>
          <Award className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="flex-1 space-y-2">
        {topics.map((topic, i) => (
          <div key={topic.name}>
            <div className="flex justify-between text-[10px] font-semibold text-slate-600">
              <span>{topic.name}</span>
              <span className="tabular-nums">{topic.value}%</span>
            </div>
            <div className="mt-0.5 h-1.5 bg-slate-100 overflow-hidden">
              <div
                className={`h-full ${topic.tone} transition-[width] ease-out ${on ? 'duration-1000' : 'duration-0'}`}
                style={{ width: on ? `${topic.value}%` : '0%', transitionDelay: on ? `${i * 180}ms` : '0ms' }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const STEPS: StepItem[] = [
  {
    icon: Building2,
    title: 'Choose your school and sign in',
    description: 'Pick your school, then sign in with the student ID and PIN it gave you.',
    details: ['Modules matched to your programme and level', 'Past papers published by your own teachers'],
    Preview: SignInPreview,
  },
  {
    icon: Timer,
    title: 'Practise with a real exam timer',
    description: 'Module tests and past papers on a clean exam screen with a server-controlled countdown.',
    details: ['Answers save automatically', 'Resume after a dropped connection'],
    Preview: ExamPreview,
  },
  {
    icon: BarChart3,
    title: 'Review your answers and improve',
    description: 'Your score as soon as you submit, step-by-step explanations and the topics to revise next.',
    details: ['Per-topic breakdown', 'Certificate when you are exam-ready'],
    Preview: ResultsPreview,
  },
];

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export default function HowItWorksSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  // Start the walkthrough when the section scrolls into view.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || reduced || paused) return;
    const timer = window.setInterval(() => setActive((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => window.clearInterval(timer);
  }, [visible, reduced, paused]);

  // With reduced motion every preview shows its finished state.
  const isOn = (index: number) => (reduced ? true : visible && index === active);
  const progress = reduced ? 100 : (active / (STEPS.length - 1)) * 100;

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="scroll-mt-28 relative overflow-hidden py-16 sm:py-20 lg:py-24 bg-slate-50 text-black"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ur-ink">How it works</p>
          <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            From sign-in to exam-ready in three steps
          </h2>
          <p className="mt-3 text-sm sm:text-base text-black/65 leading-relaxed">
            The same simple flow at a university, a TVET college or a secondary school.
          </p>
        </div>

        {/* Connected progress rail (desktop) */}
        <div className="relative mt-12 hidden md:block" aria-hidden="true">
          <div className="absolute top-1/2 left-[16.66%] right-[16.66%] h-[3px] -translate-y-1/2 bg-slate-200" />
          <div className="absolute top-1/2 left-[16.66%] right-[16.66%] h-[3px] -translate-y-1/2">
            <div
              className="relative h-full bg-ur-primary transition-[width] duration-700 ease-out"
              style={{ width: `${progress}%` }}
            >
              {!reduced && visible && (
                <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 bg-white ring-4 ring-ur-primary/30" />
              )}
            </div>
          </div>
          <div className="relative grid grid-cols-3">
            {STEPS.map((step, index) => {
              const done = !reduced && index < active;
              const current = reduced || index === active;
              return (
                <div key={step.title} className="flex justify-center">
                  <span
                    className={`relative grid place-items-center w-11 h-11 text-sm font-extrabold transition-all duration-500 ${
                      done
                        ? 'bg-ur-accent text-white'
                        : current
                          ? 'bg-ur-primary text-white'
                          : 'bg-white text-slate-400 ring-2 ring-slate-200'
                    }`}
                  >
                    {current && !reduced && visible && <span className="absolute inset-0 bg-ur-primary/40 animate-ping" />}
                    <span className="relative">{done ? <Check className="w-5 h-5" /> : index + 1}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <ol className="mt-8 md:mt-8 grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {STEPS.map((item, index) => {
            const Icon = item.icon;
            const on = isOn(index);
            const Preview = item.Preview;
            return (
              <li
                key={item.title}
                onMouseEnter={() => {
                  setPaused(true);
                  setActive(index);
                }}
                onMouseLeave={() => setPaused(false)}
                className={`group relative bg-white border p-6 sm:p-7 transition-all duration-500 ${
                  on && !reduced
                    ? 'border-ur-primary/40 md:-translate-y-1.5'
                    : 'border-slate-200'
                }`}
              >
                {/* Mobile step number */}
                <span className="md:hidden absolute top-5 right-5 grid place-items-center w-7 h-7 bg-ur-primary-soft text-[11px] font-extrabold text-ur-primary-dark">
                  {index + 1}
                </span>

                {/* Live preview */}
                <div
                  aria-hidden="true"
                  className={`border p-3.5 transition-colors duration-500 ${on ? 'bg-ur-primary-soft/40 border-ur-primary/20' : 'bg-slate-50 border-slate-100'}`}
                >
                  <Preview on={on} />
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <Icon
                    className={`w-7 h-7 shrink-0 transition-colors duration-500 ${on ? 'text-ur-primary' : 'text-ur-ink'}`}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <h3 className="text-base sm:text-lg font-bold leading-snug">
                    <span className="sr-only">Step {index + 1}: </span>
                    {item.title}
                  </h3>
                </div>
                <p className="mt-2.5 text-sm text-black/65 leading-relaxed">{item.description}</p>
                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                  {item.details.map((detail) => (
                    <li key={detail} className="flex items-start gap-2 text-xs sm:text-[13px] font-medium text-black/80">
                      <span className="mt-px grid place-items-center w-4 h-4 bg-emerald-50 shrink-0">
                        <Check className="w-3 h-3 text-emerald-600" />
                      </span>
                      {detail}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>

        <div className="mt-12 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 bg-ur-primary hover:bg-ur-primary-dark text-white font-bold text-sm transition-all hover:-translate-y-px"
          >
            Start practising
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/guidelines" className="text-sm font-semibold text-ur-ink hover:underline px-2">
            Read the exam guidelines
          </Link>
        </div>
      </div>
    </section>
  );
}
