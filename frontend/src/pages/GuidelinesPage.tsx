import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LandingNavbar, LandingFooter } from '@/components/landing';
import {
  Mail,
  ArrowRight,
  Check,
  X,
  Minus,
  LogIn,
  Layers,
  Timer,
  ClipboardCheck,
  ShieldAlert,
  HelpCircle,
  ChevronDown,
  Clock,
  CloudCheck,
  Building2,
  BookOpen,
  type LucideIcon,
} from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import heroImage from '@/assets/image/image_3.jpg';

interface Point {
  title: string;
  text: string;
}

const SECTIONS: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: 'before', label: 'Before you start', icon: LogIn },
  { id: 'modes', label: 'Exam modes', icon: Layers },
  { id: 'during', label: 'During the exam', icon: Timer },
  { id: 'results', label: 'Finishing & results', icon: ClipboardCheck },
  { id: 'rules', label: 'Integrity rules', icon: ShieldAlert },
  { id: 'faq', label: 'Questions', icon: HelpCircle },
];

const BEFORE: Point[] = [
  {
    title: 'Your school and student ID',
    text: 'Choose your school on the sign-in page, then use the student ID it gave you (registration number, student code or index number) and your PIN.',
  },
  {
    title: 'Check your modules',
    text: 'Your dashboard lists the modules for your programme or combination and level. Tell your school if one is missing.',
  },
  {
    title: 'Any device works',
    text: 'A phone, tablet or computer with a modern browser (Chrome, Edge, Safari or Firefox). A charged battery helps.',
  },
];

const DURING: Point[] = [
  {
    title: 'The timer is kept by the server',
    text: 'The countdown is shown at the top of the screen. When it reaches zero, the exam submits on its own.',
  },
  {
    title: 'Move freely between questions',
    text: 'Jump forward and back with the question map, flag questions to revisit, and change answers until you submit.',
  },
  {
    title: 'Answers save as you go',
    text: 'Each answer is saved straight away. If the connection drops, keep working: your answers sync when you are back online.',
  },
];

const RESULTS: Point[] = [
  {
    title: 'Review before you submit',
    text: 'You see which questions are unanswered or flagged, so you can go back before the final submit.',
  },
  {
    title: 'Your score',
    text: 'Practice and mock scores appear as soon as you submit. For some exams your school releases results later.',
  },
  {
    title: 'Step-by-step solutions',
    text: 'Read the correct answer and its explanation for each question, and see the topics to revise next.',
  },
];

const RULES: Point[] = [
  {
    title: 'Stay on the exam screen',
    text: 'Leaving the exam tab or window is recorded. Your school sets how many times are allowed before the exam is submitted.',
  },
  {
    title: 'Do not change your device clock',
    text: 'It does not add time: the countdown is enforced by the server.',
  },
  {
    title: 'Access codes come from your invigilator',
    text: 'Some exams open only with a code given in the room. Never share it.',
  },
  {
    title: 'One exam at a time',
    text: 'Submit the exam you are taking before you start another, so your results and weak topics are recorded correctly.',
  },
];

type Cell = 'yes' | 'no' | 'some' | string;
const MODES: Array<{ name: string; tone: string; rows: Cell[] }> = [
  { name: 'Practice', tone: 'text-emerald-700', rows: ['Yes', 'yes', 'yes', 'no', 'Usually unlimited'] },
  { name: 'Mock', tone: 'text-amber-700', rows: ['Yes', 'no', 'yes', 'yes', 'Set by your school'] },
  { name: 'Final simulation', tone: 'text-ur-primary-dark', rows: ['Full length', 'no', 'some', 'yes', 'Set by your school'] },
];
const MODE_ROWS = ['Timer', 'AI study hints', 'Solutions after submit', 'Integrity monitoring', 'Attempts'];

const FAQ: Point[] = [
  {
    title: 'My internet dropped during an exam. Did I lose my answers?',
    text: 'No. Answers already chosen are saved, and new ones sync when you reconnect. The timer keeps running on the server, so reconnect as soon as you can.',
  },
  {
    title: 'Why did my exam submit before I finished?',
    text: 'Either the timer reached zero, or the exam screen was left more times than your school allows. Your answers up to that moment are kept.',
  },
  {
    title: 'Why can’t I see my score yet?',
    text: 'For some exams your school releases results at a set time. They appear in Done Exams once released.',
  },
  {
    title: 'Who sets the rules for my exams?',
    text: 'Your own school: time limits, attempts, access codes and how many times the exam screen may be left. Your school’s examination regulations always apply.',
  },
  {
    title: 'How do I get a readiness certificate?',
    text: 'Meet your school’s readiness rules (graded attempts, average and best scores, timed practice). Then claim it from the Certificates tab.',
  },
];

function PointList({ points, tone = 'light', columns }: { points: Point[]; tone?: 'light' | 'dark'; columns?: boolean }) {
  return (
    <ol className={columns ? 'mt-5 grid sm:grid-cols-2 gap-x-8 gap-y-4' : 'mt-5 space-y-4'}>
      {points.map((point, i) => (
        <li key={point.title} className="flex gap-3.5">
          <span
            className={`mt-0.5 w-6 shrink-0 text-sm font-extrabold tabular-nums ${tone === 'dark' ? 'text-ur-primary-light' : 'text-ur-primary'}`}
          >
            {String(i + 1).padStart(2, '0')}
          </span>
          <div>
            <p className={`text-sm sm:text-[15px] font-bold ${tone === 'dark' ? 'text-white' : 'text-black'}`}>{point.title}</p>
            <p className={`mt-0.5 text-sm leading-relaxed ${tone === 'dark' ? 'text-white/75' : 'text-black/65'}`}>{point.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function SectionHead({ index, icon: Icon, eyebrow, title, intro, dark }: { index: number; icon: LucideIcon; eyebrow: string; title: string; intro?: string; dark?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <Icon className={`w-6 h-6 ${dark ? 'text-ur-primary-light' : 'text-ur-ink'}`} strokeWidth={1.7} aria-hidden="true" />
        <span className={`text-[11px] font-bold uppercase tracking-[0.14em] ${dark ? 'text-ur-primary-light' : 'text-ur-ink'}`}>
          {String(index).padStart(2, '0')} · {eyebrow}
        </span>
      </div>
      <h2 className={`mt-2 text-xl sm:text-2xl font-extrabold tracking-tight ${dark ? 'text-white' : 'text-black'}`}>{title}</h2>
      {intro && <p className={`mt-1.5 text-sm ${dark ? 'text-white/70' : 'text-black/60'}`}>{intro}</p>}
    </div>
  );
}

function ModeCell({ value }: { value: Cell }) {
  if (value === 'yes') return <Check className="w-4 h-4 text-emerald-600 mx-auto" aria-label="Yes" />;
  if (value === 'no') return <X className="w-4 h-4 text-slate-400 mx-auto" aria-label="No" />;
  if (value === 'some') return <Minus className="w-4 h-4 text-amber-600 mx-auto" aria-label="Depends on your school" />;
  return <span className="text-xs font-semibold text-black/70">{value}</span>;
}

export default function GuidelinesPage() {
  const brand = useBrand();
  const [active, setActive] = useState(SECTIONS[0].id);
  const [progress, setProgress] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Scroll-spy and reading progress for the "On this page" menu.
  useEffect(() => {
    const nodes = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => entries.forEach((entry) => entry.isIntersecting && setActive(entry.target.id)),
            { rootMargin: '-35% 0px -60% 0px' }
          )
        : null;
    nodes.forEach((node) => observer?.observe(node));
    const onScroll = () => {
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      const start = first.getBoundingClientRect().top + window.scrollY - 160;
      const end = last.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      setProgress(Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(1, end - start))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const card = 'scroll-mt-32 border border-slate-200 bg-white p-6 sm:p-8';

  return (
    <div className="min-h-screen bg-slate-50 text-black font-sans flex flex-col justify-between">
      <div>
        <LandingNavbar />

        {/* Hero */}
        <section className="relative overflow-hidden w-full py-14 sm:py-20 text-white px-4 sm:px-6 lg:px-8">
          <img src={heroImage} alt="" className="absolute inset-0 w-full h-full object-cover object-[center_25%] sm:object-center" />
          <div className="absolute inset-0 bg-ur-navy-deep/85" />

          <div className="relative max-w-7xl mx-auto">
            <nav aria-label="Breadcrumb" className="isz-rise flex items-center gap-2 text-xs text-white/75">
              <Link to="/" className="hover:text-white transition-colors">
                Home
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-white font-semibold" aria-current="page">
                Exam guidelines
              </span>
            </nav>
            <h1 className="isz-rise mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08]" style={{ animationDelay: '100ms' }}>
              Exam guidelines <span className="text-ur-primary-light">&amp; rules</span>
            </h1>
            <p className="isz-rise mt-4 text-sm sm:text-base lg:text-lg text-white/80 max-w-2xl leading-relaxed" style={{ animationDelay: '200ms' }}>
              What every learner should know before practice tests, mocks and final simulations on {brand.name}. Your own
              school’s examination regulations always apply.
            </p>
            <ul className="isz-rise mt-7 flex flex-wrap gap-x-6 gap-y-2.5 text-xs sm:text-[13px] font-semibold text-white/85" style={{ animationDelay: '300ms' }}>
              {[
                { icon: Building2, text: 'Universities, TVET & secondary' },
                { icon: Clock, text: 'Server-kept timers' },
                { icon: CloudCheck, text: 'Answers saved as you go' },
                { icon: BookOpen, text: 'Rules set by your school' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-ur-primary-light" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <main className="max-w-7xl mx-auto py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Sticky side menu */}
            <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-28 space-y-5">
              <nav aria-label="On this page" className="hidden lg:block border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between px-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-black/45">On this page</p>
                  <span className="text-[11px] font-semibold tabular-nums text-black/40">{Math.round(progress * 100)}%</span>
                </div>
                <div className="mx-2 mt-2 h-1 bg-slate-100 overflow-hidden">
                  <div className="h-full bg-ur-primary transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
                </div>
                <ul className="mt-3 space-y-0.5">
                  {SECTIONS.map(({ id, label, icon: Icon }) => {
                    const on = active === id;
                    return (
                      <li key={id}>
                        <a
                          href={`#${id}`}
                          aria-current={on ? 'true' : undefined}
                          className={`relative flex items-center gap-2.5 px-3 py-2 text-sm transition-colors ${
                            on ? 'bg-ur-primary-soft text-ur-ink font-bold' : 'text-black/60 hover:text-black hover:bg-slate-50 font-medium'
                          }`}
                        >
                          {on && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-ur-primary" aria-hidden="true" />}
                          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                          {label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>

              {/* Mobile jump links */}
              <nav aria-label="On this page" className="lg:hidden -mx-4 px-4 flex gap-2 overflow-x-auto pb-1">
                {SECTIONS.map(({ id, label }) => (
                  <a key={id} href={`#${id}`} className="shrink-0 border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-black/70">
                    {label}
                  </a>
                ))}
              </nav>

              <div className="bg-ur-primary-dark text-white p-5 relative overflow-hidden">
                <p className="relative text-sm font-bold">Need help?</p>
                <p className="relative mt-1.5 text-xs text-white/75 leading-relaxed">
                  Your school’s examinations office or IT helpdesk manages your account, modules and exam rules. Contact them first.
                </p>
                {brand.supportEmail && (
                  <a href={`mailto:${brand.supportEmail}`} className="relative mt-3 inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-ur-primary-light">
                    <Mail className="w-4 h-4 text-ur-primary-light" /> {brand.supportEmail}
                  </a>
                )}
                <Link
                  to="/login"
                  className="group relative mt-4 w-full inline-flex items-center justify-center gap-2 h-10 bg-ur-accent hover:bg-ur-accent-hover text-white font-bold text-xs transition-colors"
                >
                  Start a practice test
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </aside>

            {/* Content */}
            <div className="lg:col-span-8 xl:col-span-9 space-y-5">
              <section id="before" className={card}>
                <SectionHead index={1} icon={LogIn} eyebrow="Before you start" title="Sign in and check your modules" />
                <PointList points={BEFORE} />
              </section>

              <section id="modes" className={card}>
                <SectionHead index={2} icon={Layers} eyebrow="Exam modes" title="Practice, mock and final simulation" intro="Each module has up to three tracks. Work through them in order." />
                <div className="mt-5 overflow-x-auto border border-slate-200">
                  <table className="w-full min-w-[520px] text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-black/45">
                          <span className="sr-only">Feature</span>
                        </th>
                        {MODES.map((mode, i) => (
                          <th key={mode.name} className={`px-4 py-3 text-center text-sm font-extrabold ${mode.tone}`}>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-black/40">Step {i + 1}</span>
                            {mode.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {MODE_ROWS.map((row, r) => (
                        <tr key={row} className="hover:bg-slate-50/60">
                          <th scope="row" className="px-4 py-3 text-left text-sm font-semibold text-black/75">
                            {row}
                          </th>
                          {MODES.map((mode) => (
                            <td key={mode.name} className="px-4 py-3 text-center">
                              <ModeCell value={mode.rows[r]} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-black/50">
                  <Minus className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" /> Depends on your school’s settings for that exam.
                </p>
              </section>

              <section id="during" className={card}>
                <SectionHead index={3} icon={Timer} eyebrow="During the exam" title="Timer, navigation and saving" />
                <PointList points={DURING} />
              </section>

              <section id="results" className={card}>
                <SectionHead index={4} icon={ClipboardCheck} eyebrow="Finishing & results" title="Submit, then learn from every answer" />
                <PointList points={RESULTS} />
              </section>

              <section id="rules" className="scroll-mt-32 relative overflow-hidden bg-ur-primary-dark p-6 sm:p-8 text-white">
               <div className="relative">
                  <SectionHead index={5} icon={ShieldAlert} eyebrow="Integrity rules" title="Rules that apply in every exam" intro="They keep results fair, and practising with them builds real exam-day confidence." dark />
                  <PointList points={RULES} tone="dark" columns />
                </div>
              </section>

              <section id="faq" className={card}>
                <SectionHead index={6} icon={HelpCircle} eyebrow="Questions" title="Frequently asked questions" />
                <div className="mt-5 divide-y divide-slate-100 border-y border-slate-100">
                  {FAQ.map((item, i) => {
                    const open = openFaq === i;
                    return (
                      <div key={item.title}>
                        <h3>
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-controls={`faq-${i}`}
                            onClick={() => setOpenFaq(open ? null : i)}
                            className="w-full flex items-center justify-between gap-4 py-4 text-left text-sm sm:text-[15px] font-bold text-black hover:text-ur-ink transition-colors cursor-pointer"
                          >
                            {item.title}
                            <ChevronDown className={`w-4 h-4 shrink-0 text-black/40 transition-transform duration-300 ${open ? 'rotate-180 text-ur-ink' : ''}`} />
                          </button>
                        </h3>
                        <div id={`faq-${i}`} className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                          <div className="overflow-hidden">
                            <p className="pb-4 pr-8 text-sm text-black/65 leading-relaxed">{item.text}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Closing call to action */}
              <div className="border border-slate-200 bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <p className="text-lg font-extrabold text-black">Ready to try it?</p>
                  <p className="mt-1 text-sm text-black/60">Start with a practice test: hints are on and solutions are instant.</p>
                </div>
                <Link
                  to="/login"
                  className="group inline-flex items-center justify-center gap-2 h-11 px-6 bg-ur-primary hover:bg-ur-primary-dark text-white font-bold text-sm transition-colors shrink-0"
                >
                  Start practising
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>

      <LandingFooter />
    </div>
  );
}
