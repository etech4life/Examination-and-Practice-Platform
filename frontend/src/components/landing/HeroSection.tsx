import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CloudCheck, ShieldCheck, Timer, ListChecks, ChevronDown } from 'lucide-react';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';
import { useBrand } from '@/hooks/useBrand';
import { useSchools } from '@/hooks/useSchools';
import { SchoolLogo } from '@/components/brand/Brand';
import SchoolFinder from './SchoolFinder';

// Background photos for the hero slider
const BACKGROUND_SLIDES = [image1, image2, image3];
const SLIDE_MS = 7000;

const AUDIENCES = ['universities', 'TVET colleges', 'secondary schools'];

const TRUST_POINTS = [
  { icon: Timer, text: 'Server-timed exams' },
  { icon: CloudCheck, text: 'Answers autosaved' },
  { icon: ListChecks, text: 'Step-by-step review' },
  { icon: ShieldCheck, text: 'Each school’s data kept separate' },
];

function useReducedMotion() {
  const [reduced] = useState(
    () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
  return reduced;
}

/** Fade-and-rise entrance, staggered by `step`. */
const rise = (step: number) => ({ className: 'isz-rise', style: { animationDelay: `${120 + step * 110}ms` } });

export default function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [audience, setAudience] = useState(0);
  const brand = useBrand();
  const { schools } = useSchools();
  const reduced = useReducedMotion();

  // Rotate hero photo (paused for users who prefer reduced motion).
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % BACKGROUND_SLIDES.length), SLIDE_MS);
    return () => clearInterval(timer);
  }, [reduced, currentSlide]);

  // Cycle the audience word in the eyebrow chip.
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setAudience((i) => (i + 1) % AUDIENCES.length), 2400);
    return () => clearInterval(timer);
  }, [reduced]);

  const avatars = schools.slice(0, 5);

  return (
    <section className="relative overflow-hidden w-full lg:min-h-[calc(100svh-104px)] flex items-center text-white px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-14">
      {/* Background image slider */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {BACKGROUND_SLIDES.map((slide, index) => (
          <div
            key={slide}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${index === currentSlide ? 'opacity-100' : 'opacity-0'}`}
          >
            <img src={slide} alt="" className="w-full h-full object-cover object-[center_20%] sm:object-center motion-safe:lg:animate-kenburns" />
          </div>
        ))}
        <div className="absolute inset-0 bg-ur-navy-deep/85" />
      </div>

      <div className="relative max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-12 items-center">
          {/* Left column: title, intro and actions */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <span
              {...rise(0)}
              className={`${rise(0).className} inline-flex items-center gap-2 bg-white/10 border border-white/20 pl-2 pr-3 py-1 text-[11px] sm:text-xs font-semibold`}
            >
              <span className="relative flex w-2 h-2">
                {!reduced && <span className="absolute inset-0 bg-ur-accent animate-ping opacity-70" />}
                <span className="relative w-2 h-2 bg-ur-accent" />
              </span>
              For
              <span className="relative inline-grid overflow-hidden h-[1.2em] align-bottom">
                <span key={audience} className="isz-word text-ur-primary-light font-bold">
                  {AUDIENCES[audience]}
                </span>
              </span>
            </span>

            <h1
              {...rise(1)}
              className={`${rise(1).className} text-[2rem] sm:text-5xl lg:text-[3.4rem] xl:text-[3.8rem] font-extrabold tracking-[-0.035em] leading-[1.04]`}
            >
              Practise your real exams <br className="hidden lg:block" />
              <span className="text-ur-primary-light">before the exam hall.</span>
            </h1>

            <p {...rise(2)} className={`${rise(2).className} text-sm sm:text-base lg:text-lg text-white/80 leading-relaxed max-w-2xl mx-auto lg:mx-0`}>
              {brand.name} gives every learner timed practice on their own school’s past papers and module tests, then shows
              step-by-step answers and the topics to revise.
            </p>

            <div
              {...rise(3)}
              className={`${rise(3).className} flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 max-w-md sm:max-w-none mx-auto lg:mx-0`}
            >
              <Link
                to="/login"
                className="group inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-ur-accent text-white font-bold text-sm hover:bg-ur-accent-hover hover:-translate-y-px transition-all"
              >
                Start practising
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center px-6 py-3.5 border border-white/35 bg-white/5 text-white font-bold text-sm hover:bg-white hover:text-ur-primary-dark transition-colors"
              >
                See how it works
              </a>
            </div>

            {/* Partner schools */}
            {avatars.length > 0 && (
              <div {...rise(4)} className={`${rise(4).className} flex items-center justify-center lg:justify-start gap-3`}>
                <div className="flex -space-x-2.5">
                  {avatars.map((school) => (
                    <span key={school.code} title={school.name} className="ring-2 ring-ur-navy-deep bg-white">
                      <SchoolLogo institution={school} className="h-8 w-8 text-[9px]" rounded="rounded-none" />
                    </span>
                  ))}
                </div>
                <p className="text-xs sm:text-[13px] text-white/75 text-left leading-snug">
                  <strong className="text-white font-bold">{schools.length} partner school{schools.length === 1 ? '' : 's'}</strong>
                  <br className="hidden sm:block" /> <span className="sm:hidden">· </span>already practise on {brand.name}
                </p>
              </div>
            )}

            <ul
              {...rise(5)}
              className={`${rise(5).className} pt-5 border-t border-white/15 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 max-w-lg mx-auto lg:mx-0 text-xs sm:text-[13px] font-medium text-white/85`}
            >
              {TRUST_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2 text-left">
                  <Icon className="w-4 h-4 text-ur-primary-light shrink-0" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Right column: school finder */}
          <div {...rise(2)} className={`${rise(2).className} lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none relative`}>
            <div className="relative">
              <div className="relative">
                <SchoolFinder />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Slide indicators */}
      <div className="absolute bottom-6 left-4 sm:left-6 lg:left-8 xl:left-[max(2rem,calc((100vw-80rem)/2+2rem))] flex gap-1.5">
        {BACKGROUND_SLIDES.map((slide, index) => (
          <button
            key={slide}
            type="button"
            onClick={() => setCurrentSlide(index)}
            aria-label={`Show photo ${index + 1}`}
            aria-current={index === currentSlide}
            className="relative h-1 w-8 bg-white/25 overflow-hidden cursor-pointer"
          >
            {index === currentSlide && (
              <span
                key={`${slide}-${currentSlide}`}
                className="absolute inset-y-0 left-0 bg-white isz-progress"
                style={{ width: reduced ? '100%' : undefined, animationDuration: `${SLIDE_MS}ms` }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Scroll cue */}
      <a
        href="#how-it-works"
        aria-label="Scroll to how it works"
        className="hidden lg:flex absolute bottom-5 left-1/2 -translate-x-1/2 flex-col items-center gap-1 text-white/60 hover:text-white transition-colors"
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.2em]">Scroll</span>
        <ChevronDown className="w-4 h-4 motion-safe:animate-bounce" />
      </a>
    </section>
  );
}
