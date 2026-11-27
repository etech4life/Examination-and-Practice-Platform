import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';

// Background photos for the hero slider
const BACKGROUND_SLIDES = [image1, image2, image3];

export default function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0);

  // Rotate hero photo every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % BACKGROUND_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative overflow-hidden w-full min-h-[calc(100vh-99px)] lg:h-[calc(100vh-104px)] lg:min-h-[580px] flex items-center text-white px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-0">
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
              alt="University of Rwanda Campus"
              className="w-full h-full object-cover object-[center_20%] sm:object-center lg:animate-kenburns"
            />
          </div>
        ))}

        {/* Navy blue overlay keeping campus photography visible on mobile and desktop */}
        <div className="absolute inset-0 bg-gradient-to-b lg:bg-gradient-to-r from-[#002738]/76 via-[#004D70]/64 to-[#0A2540]/78" />
      </div>

      {/* Main hero layout */}
      <div className="relative max-w-7xl mx-auto w-full py-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left column: main title, intro text, and action buttons */}
          <div className="lg:col-span-7 space-y-5 text-center lg:text-left">
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Practice University of Rwanda Past Exams{' '}
              <span className="text-amber-300 underline decoration-white/40 underline-offset-4 sm:underline-offset-8">
                with Real Timers and Answers.
              </span>
            </h1>

            <p className="text-xs sm:text-sm md:text-base text-white font-normal leading-relaxed max-w-2xl mx-auto lg:mx-0">
              The official exam practice platform for University of Rwanda students. Access real past papers
              from your college, practice with a live countdown timer, and check step by step solutions.
            </p>

            {/* Action buttons (kept side-by-side on mobile and desktop) */}
            <div className="flex flex-row items-center justify-center lg:justify-start gap-2 sm:gap-3 pt-1 w-full max-w-md mx-auto lg:mx-0">
              <Link
                to="/login"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center px-3 sm:px-6 py-2.5 rounded-full bg-white text-[#004D70] font-bold text-xs sm:text-sm shadow-md hover:bg-slate-100 transition-all cursor-pointer whitespace-nowrap text-center"
              >
                <span>Start Practice Exam</span>
              </Link>

              <Link
                to="/guidelines"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center px-3 sm:px-6 py-2.5 rounded-full border border-white/40 text-white font-semibold text-xs sm:text-sm hover:bg-white/10 backdrop-blur-xs transition-all cursor-pointer whitespace-nowrap text-center"
              >
                <span>View Exam Guidelines</span>
              </Link>
            </div>

            {/* Quick feature points */}
            <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 sm:gap-x-4 lg:gap-x-6 gap-y-2 sm:gap-y-1.5 text-[11px] sm:text-xs font-semibold leading-relaxed text-white">
              <span>6 UR Colleges</span>
              <span>Real Exam Timer</span>
              <span>Step by Step Answers</span>
              <span>Works Offline</span>
            </div>
          </div>

          <div aria-hidden="true" className="lg:col-span-5 min-h-[96px] sm:min-h-[128px] lg:min-h-[318px] w-full" />
        </div>
      </div>
    </section>
  );
}
