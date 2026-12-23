import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Timer, BarChart3, Check } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface StepItem {
  icon: LucideIcon;
  title: string;
  description: string;
  details: string[];
}

const STEPS: StepItem[] = [
  {
    icon: Building2,
    title: 'Choose your school and sign in',
    description:
      'Pick your university or secondary school, then sign in with the student ID and PIN your school gave you.',
    details: ['Modules matched to your programme and level', 'Past papers published by your own teachers'],
  },
  {
    icon: Timer,
    title: 'Practise with a real exam timer',
    description:
      'Take module tests and past papers on a clean exam screen with a server-controlled countdown, like a computer-based exam hall.',
    details: ['Answers save automatically', 'Resume after a dropped connection'],
  },
  {
    icon: BarChart3,
    title: 'Review your answers and improve',
    description:
      'See your score as soon as you submit, read step-by-step explanations, and find the topics to revise next.',
    details: ['Per-topic breakdown', 'Certificate when you complete your modules'],
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-28 py-14 sm:py-16 lg:py-20 bg-slate-50 text-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">How it works</p>
          <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            From sign-in to exam-ready in three steps
          </h2>
          <p className="mt-3 text-sm sm:text-base text-black/70 leading-relaxed">
            The same simple flow at university or secondary school.
          </p>
        </div>

        <ol className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {STEPS.map((item, index) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="relative rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 shadow-xs">
                <Icon className="w-9 h-9 text-ur-ink" strokeWidth={1.6} aria-hidden="true" />
                <h3 className="mt-5 text-base sm:text-lg font-bold leading-snug">
                  <span className="sr-only">Step {index + 1}: </span>
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-black/70 leading-relaxed">{item.description}</p>
                <ul className="mt-4 space-y-2">
                  {item.details.map((detail) => (
                    <li key={detail} className="flex items-start gap-2 text-xs sm:text-[13px] font-medium text-black/80">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-px" />
                      {detail}
                    </li>
                  ))}
                </ul>
                {index < STEPS.length - 1 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden md:block absolute top-1/2 -right-[1.05rem] lg:-right-[1.2rem] -translate-y-1/2 w-5 h-5 text-slate-300"
                  />
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-10 flex flex-col sm:flex-row items-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-ur-primary hover:bg-ur-primary-dark text-white font-bold text-sm shadow-sm transition-colors"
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
