import { FileStack, AlarmClock, CloudCheck, ListOrdered, Lightbulb, BadgeCheck } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import bannerImage from '@/assets/image/image_2.jpg';

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
}

const FEATURES: Feature[] = [
  {
    icon: FileStack,
    title: 'Your school’s past papers',
    text: 'Real papers published by your own lecturers and teachers, matched to your modules and level.',
  },
  {
    icon: AlarmClock,
    title: 'Real exam conditions',
    text: 'A server-controlled countdown that device clock changes and page refreshes cannot alter.',
  },
  {
    icon: CloudCheck,
    title: 'Never lose an answer',
    text: 'Every answer is saved as you go, so a dropped connection does not cost you your work.',
  },
  {
    icon: ListOrdered,
    title: 'Step-by-step answers',
    text: 'After you submit, see the correct answer, the explanation and your score for each topic.',
  },
  {
    icon: Lightbulb,
    title: 'Study hints in practice mode',
    text: 'AI hints guide your thinking during practice tests. They never give the answer, and are off in exams.',
  },
  {
    icon: BadgeCheck,
    title: 'Verifiable certificates',
    text: 'Complete your modules to earn a readiness certificate anyone can check online with its code.',
  },
];

export default function ReadinessPillarsSection() {
  return (
    <section id="features" className="scroll-mt-28 py-14 sm:py-16 lg:py-20 bg-white text-black">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-4 lg:sticky lg:top-32 space-y-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-ur-ink">For learners</p>
            <h2 className="mt-2 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
              Everything you need to prepare
            </h2>
            <p className="mt-3 text-sm sm:text-base text-black/70 leading-relaxed">
              Built for computer-based exams, and for learners whose internet is not always reliable.
            </p>
          </div>
          <div className="relative hidden lg:block overflow-hidden rounded-2xl aspect-[4/3]">
            <img src={bannerImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ur-navy-deep/85 via-transparent to-transparent" />
            <p className="absolute bottom-4 left-4 right-4 text-sm font-semibold text-white leading-snug">
              Each school brings its own modules, past papers and examination rules.
            </p>
          </div>
        </div>

        <ul className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 lg:gap-5">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-ur-primary/30 hover:shadow-md transition-all"
            >
              <span className="inline-flex text-ur-ink transition-transform duration-200 group-hover:-translate-y-0.5">
                <Icon className="w-9 h-9" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-bold">{title}</h3>
              <p className="mt-1.5 text-sm text-black/70 leading-relaxed">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
