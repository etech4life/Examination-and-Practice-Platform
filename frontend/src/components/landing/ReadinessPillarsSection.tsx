import { useEffect, useRef, useState } from 'react';
import {
  FileStack,
  AlarmClock,
  CloudCheck,
  ListOrdered,
  Lightbulb,
  BadgeCheck,
  Check,
  X,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import bannerImage from '@/assets/image/image_2.jpg';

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

/** True once the element has scrolled into view; `live` follows visibility. */
function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      setLive(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setLive(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { threshold }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold]);
  return { ref, seen, live };
}

/* ---------- tile visuals (illustrations, not live data) ---------- */

function TimerVisual({ live }: { live: boolean }) {
  const [seconds, setSeconds] = useState(42 * 60 + 18);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => setSeconds((s) => (s <= 1 ? 60 * 60 : s - 1)), 1000);
    return () => window.clearInterval(t);
  }, [live]);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const ratio = seconds / 3600;
  return (
    <div className="flex items-center justify-center">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="44" fill="none" stroke="#E2E8F0" strokeWidth="7" />
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="#23A8DE"
            strokeWidth="7"
            strokeDasharray={2 * Math.PI * 44}
            strokeDashoffset={2 * Math.PI * 44 * (1 - ratio)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xl font-extrabold tabular-nums tracking-tight text-ur-primary-dark">
              {mm}:{ss}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-black/40">left</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PapersVisual({ live }: { live: boolean }) {
  return (
    <div className="relative h-24">
      {['2024 · Semester II', '2023 · Semester I', '2022 · Main exam'].map((label, i) => (
        <div
          key={label}
          className="absolute left-0 right-6 border border-slate-200 bg-white px-3 py-2 transition-transform duration-700 ease-out"
          style={{
            top: `${i * 18}px`,
            transform: live ? `translateX(${i * 12}px) rotate(${(i - 1) * 1.5}deg)` : 'none',
            zIndex: 3 - i,
            transitionDelay: `${i * 120}ms`,
          }}
        >
          <p className="text-[11px] font-bold text-ur-primary-dark">SE4101 · Past paper</p>
          <p className="text-[10px] text-black/50">{label}</p>
        </div>
      ))}
    </div>
  );
}

function AutosaveVisual({ live }: { live: boolean }) {
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => {
      setSaving(true);
      window.setTimeout(() => setSaving(false), 900);
    }, 2600);
    return () => window.clearInterval(t);
  }, [live]);
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`grid place-items-center w-7 h-7 text-[10px] font-bold ${
              n <= 3 ? 'bg-emerald-500 text-white' : n === 4 ? 'border-2 border-ur-primary text-ur-primary' : 'border border-slate-200 text-slate-400'
            }`}
          >
            {n}
          </span>
        ))}
      </div>
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-bold transition-colors ${saving ? 'text-ur-ink' : 'text-emerald-700'}`}
        aria-hidden="true"
      >
        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudCheck className="w-3.5 h-3.5" />}
        {saving ? 'Saving…' : 'Saved'}
      </span>
    </div>
  );
}

function ReviewVisual({ live }: { live: boolean }) {
  const rows = [
    { text: 'Breadth-first search visits nodes level by level.', ok: true },
    { text: 'A stack is first-in, first-out.', ok: false },
  ];
  return (
    <div className="grid sm:grid-cols-[1fr_auto] gap-4 items-start">
      <div className="space-y-2">
        {rows.map((row, i) => (
          <div
            key={row.text}
            className={` border px-3 py-2 transition-all duration-500 ${
              row.ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-red-200 bg-red-50/60'
            } ${live ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
            style={{ transitionDelay: `${i * 200}ms` }}
          >
            <p className="flex items-start gap-2 text-[12px] font-semibold text-black/80">
              {row.ok ? <Check className="w-3.5 h-3.5 mt-px text-emerald-600 shrink-0" /> : <X className="w-3.5 h-3.5 mt-px text-red-600 shrink-0" />}
              {row.text}
            </p>
          </div>
        ))}
      </div>
      <div className="space-y-2 min-w-[150px]">
        {[
          { name: 'Algorithms', value: 92, tone: 'bg-emerald-500' },
          { name: 'Data structures', value: 61, tone: 'bg-amber-500' },
        ].map((topic, i) => (
          <div key={topic.name}>
            <div className="flex justify-between text-[10px] font-semibold text-black/60">
              <span>{topic.name}</span>
              <span className="tabular-nums">{topic.value}%</span>
            </div>
            <div className="mt-1 h-1.5 bg-slate-100 overflow-hidden">
              <div
                className={`h-full ${topic.tone} transition-[width] duration-1000 ease-out`}
                style={{ width: live ? `${topic.value}%` : '0%', transitionDelay: `${300 + i * 200}ms` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HintVisual({ live }: { live: boolean }) {
  const hint = 'Think about which item leaves first.';
  return (
    <div className="border border-amber-200 bg-amber-50/70 px-3 py-2">
      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Hint</p>
      <p className="mt-0.5 text-[12px] font-medium text-black/75 overflow-hidden whitespace-nowrap">
        <span
          className={`inline-block overflow-hidden align-bottom transition-[max-width] ease-out ${live ? 'max-w-[260px] duration-[1600ms]' : 'max-w-0 duration-0'}`}
        >
          {hint}
        </span>
        <span className="ml-px inline-block w-px h-3 bg-black/50 animate-pulse align-middle" />
      </p>
    </div>
  );
}

function CertificateVisual({ live }: { live: boolean }) {
  return (
    <div className="flex items-center gap-3 border border-slate-200 bg-white px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-ur-primary-dark truncate">Certificate of Exam Readiness</p>
        <p className="font-mono text-[10px] text-black/45 truncate">ID 9F3A·C21E·77B0·4D18</p>
      </div>
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold transition-all duration-500 ${
          live ? 'bg-emerald-50 text-emerald-700 scale-100' : 'bg-slate-100 text-slate-400 scale-90'
        }`}
        style={{ transitionDelay: live ? '500ms' : '0ms' }}
      >
        <ShieldCheck className="w-3 h-3" /> Verified
      </span>
    </div>
  );
}

/* ---------- tiles ---------- */

interface Tile {
  icon: LucideIcon;
  title: string;
  text: string;
  Visual: (props: { live: boolean }) => React.ReactElement;
  span?: string;
}

const TILES: Tile[] = [
  {
    icon: AlarmClock,
    title: 'Real exam conditions',
    text: 'Server-timed and refresh-proof.',
    Visual: TimerVisual,
    span: 'lg:col-span-2',
  },
  {
    icon: FileStack,
    title: 'Your school’s past papers',
    text: 'Matched to your modules.',
    Visual: PapersVisual,
  },
  {
    icon: CloudCheck,
    title: 'Never lose an answer',
    text: 'Saved as you go.',
    Visual: AutosaveVisual,
  },
  {
    icon: ListOrdered,
    title: 'Step-by-step answers',
    text: 'Explanations and topic scores.',
    Visual: ReviewVisual,
    span: 'lg:col-span-2',
  },
  {
    icon: Lightbulb,
    title: 'Study hints in practice',
    text: 'Practice only, never the answer.',
    Visual: HintVisual,
  },
  {
    icon: BadgeCheck,
    title: 'Verifiable certificates',
    text: 'Checked online with one code.',
    Visual: CertificateVisual,
  },
];

export default function ReadinessPillarsSection() {
  const reduced = useReducedMotion();
  const { ref, seen, live } = useInView<HTMLUListElement>(0.15);
  const animate = !reduced;
  const showVisual = reduced || live;

  return (
    <section id="features" className="scroll-mt-28 py-16 sm:py-20 lg:py-24 bg-white text-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ur-ink">For learners</p>
            <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">Everything you need to prepare</h2>
          </div>
        </div>

        <ul ref={ref} className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5">
          {TILES.map(({ icon: Icon, title, text, Visual, span }, index) => (
            <li
              key={title}
              className={`group relative flex flex-col border border-slate-200 bg-white p-6 overflow-hidden transition-all duration-700 ease-out hover:-translate-y-1 hover:border-ur-primary/30 ${span || ''} ${
                animate ? (seen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6') : ''
              }`}
              style={animate ? { transitionDelay: seen ? `${index * 90}ms` : '0ms' } : undefined}
            >
              <div aria-hidden="true" className="relative bg-slate-50 border border-slate-100 p-4 min-h-[7.5rem] flex items-center">
                <div className="w-full">
                  <Visual live={showVisual} />
                </div>
              </div>
              <div className="relative mt-5 flex items-center gap-2.5">
                <Icon className="w-6 h-6 shrink-0 text-ur-ink transition-transform duration-300 group-hover:scale-110" strokeWidth={1.7} aria-hidden="true" />
                <h3 className="text-base font-bold">{title}</h3>
              </div>
              <p className="relative mt-1.5 text-sm text-black/65 leading-relaxed">{text}</p>
            </li>
          ))}

          {/* Photo tile */}
          <li
            className={`relative overflow-hidden min-h-[16rem] sm:col-span-2 lg:col-span-1 transition-all duration-700 ease-out ${
              animate ? (seen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6') : ''
            }`}
            style={animate ? { transitionDelay: seen ? `${TILES.length * 90}ms` : '0ms' } : undefined}
          >
            <img src={bannerImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-ur-navy-deep/75" />
            <div className="relative h-full flex flex-col justify-end p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ur-primary-light">Your school, your rules</p>
              <p className="mt-2 text-lg font-extrabold text-white leading-snug">
                Own modules, papers and rules.
              </p>
            </div>
          </li>
        </ul>
      </div>
    </section>
  );
}
