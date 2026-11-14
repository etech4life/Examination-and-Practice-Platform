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
    <section className="relative overflow-hidden w-full min-h-[calc(100vh-99px)] lg:h-[calc(100vh-104px)] lg:min-h-[580px] flex items-center justify-center text-white px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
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

        {/* High contrast navy gradient keeping campus photography visible */}
        <div className="absolute inset-0 bg-gradient-to-b lg:bg-gradient-to-r from-[#002738]/85 via-[#004D70]/72 to-[#0A2540]/85" />
      </div>

      {/* Main hero layout (centered, without simulation card) */}
      <div className="relative max-w-4xl mx-auto w-full text-center space-y-6 sm:space-y-8 z-10 py-6">
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight">
          Practice University of Rwanda Past Exams{' '}
          <span className="underline decoration-white/40 underline-offset-6 sm:underline-offset-8 block sm:inline mt-1 sm:mt-0">
            with Real Timers and Answers.
          </span>
        </h1>

        <p className="text-sm sm:text-base md:text-lg text-white/95 font-normal leading-relaxed max-w-2xl mx-auto">
          The official exam practice platform for University of Rwanda students. Access real past papers
          from your college, practice with realistic countdown timers, and check step by step worked solutions.
        </p>

        {/* Action buttons */}
        <div className="flex flex-row items-center justify-center gap-3 sm:gap-4 pt-2 w-full max-w-md mx-auto">
          <Link
            to="/register"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center px-6 sm:px-8 py-3 rounded-full bg-white text-[#004D70] font-bold text-xs sm:text-sm shadow-lg hover:bg-slate-100 hover:scale-105 transition-all cursor-pointer whitespace-nowrap text-center"
          >
            <span>Start Practice Exam</span>
          </Link>

          <Link
            to="/guidelines"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center px-6 sm:px-8 py-3 rounded-full border border-white/50 text-white font-semibold text-xs sm:text-sm hover:bg-white/10 hover:border-white backdrop-blur-xs transition-all cursor-pointer whitespace-nowrap text-center"
          >
            <span>View Exam Guidelines</span>
          </Link>
        </div>

        {/* Quick feature points */}
        <div className="pt-6 border-t border-white/20 flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-8 gap-y-2 text-xs sm:text-sm font-semibold text-white/95">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4FC3F7]" />
            6 UR Colleges
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4FC3F7]" />
            Real Exam Timers
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4FC3F7]" />
            Step by Step Answers
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4FC3F7]" />
            Works Offline
          </span>
        </div>
      </div>
    </section>
  );
}
