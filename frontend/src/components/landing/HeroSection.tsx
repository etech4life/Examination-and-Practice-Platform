import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CloudUpload, ShieldCheck, Timer, ListChecks } from 'lucide-react';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';
import { useBrand } from '@/hooks/useBrand';
import SchoolFinder from './SchoolFinder';

// Background photos for the hero slider
const BACKGROUND_SLIDES = [image1, image2, image3];

const TRUST_POINTS = [
  { icon: Timer, text: 'Server-timed exams' },
  { icon: CloudUpload, text: 'Answers autosaved' },
  { icon: ListChecks, text: 'Step-by-step review' },
  { icon: ShieldCheck, text: 'Each school’s data kept separate' },
];

export default function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const brand = useBrand();

  // Rotate hero photo every 7 seconds (paused for users who prefer reduced motion)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % BACKGROUND_SLIDES.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative overflow-hidden w-full lg:min-h-[calc(100svh-104px)] flex items-center text-white px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-12">
      {/* Background image slider */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {BACKGROUND_SLIDES.map((slide, index) => (
          <div
            key={slide}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              index === currentSlide ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={slide}
              alt=""
              className="w-full h-full object-cover object-[center_20%] sm:object-center motion-safe:lg:animate-kenburns"
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-b lg:bg-gradient-to-r from-ur-navy-deep/92 via-ur-primary-dark/78 to-ur-royal/55" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/30 to-transparent" />
      </div>

      <div className="relative max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left column: title, intro and actions */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[11px] sm:text-xs font-semibold backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-ur-accent" />
              For universities and secondary schools
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-[3.4rem] font-extrabold tracking-[-0.035em] leading-[1.06] [text-shadow:0_2px_28px_#00000047]">
              Practise your real exams{' '}
              <br className="hidden lg:block" />
              <span className="dts-gradient-text">before the exam hall.</span>
            </h1>

            <p className="text-sm sm:text-base lg:text-lg text-white/85 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {brand.name} gives every learner timed practice on their own school’s past papers and module tests, then
              shows step-by-step answers and the topics to revise.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 max-w-md sm:max-w-none mx-auto lg:mx-0">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-ur-accent text-white font-semibold text-sm hover:bg-ur-accent-hover hover:-translate-y-px transition-all shadow-lg shadow-black/20"
              >
                Start practising
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center px-6 py-3 rounded-lg border-[1.5px] border-white/50 text-white font-semibold text-sm hover:bg-white hover:text-ur-primary-dark backdrop-blur-xs transition-colors"
              >
                See how it works
              </a>
            </div>

            <ul className="pt-5 border-t border-white/15 grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-2.5 max-w-lg mx-auto lg:mx-0 text-xs sm:text-[13px] font-medium text-white/90">
              {TRUST_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2 text-left">
                  <Icon className="w-4 h-4 text-ur-primary-light shrink-0" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Right column: school finder */}
          <div className="lg:col-span-5 w-full max-w-md mx-auto lg:max-w-none">
            <SchoolFinder />
          </div>
        </div>
      </div>
    </section>
  );
}
