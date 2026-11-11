import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2 } from 'lucide-react';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';

// Background photos for the hero slider
const BACKGROUND_SLIDES = [image1, image2, image3];

export default function HeroSection() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('c');

  // Rotate hero photo every 6 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % BACKGROUND_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  // Practice question choices
  const options = [
    { id: 'a', label: 'A', text: 'O(1)' },
    { id: 'b', label: 'B', text: 'O(log n)' },
    { id: 'c', label: 'C', text: 'O(n)' },
    { id: 'd', label: 'D', text: 'O(n log n)' },
  ];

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
          <div className="lg:col-span-7 space-y-4 sm:space-y-5 text-center lg:text-left">
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Practice University of Rwanda Past Exams{' '}
              <span className="underline decoration-white/40 underline-offset-4 sm:underline-offset-8">
                with Real Timers and Answers.
              </span>
            </h1>

            <p className="text-xs sm:text-sm md:text-base text-white font-normal leading-relaxed max-w-2xl mx-auto lg:mx-0">
              The official exam practice platform for University of Rwanda students. Access real past papers
              from your college, practice with a live countdown timer, and check step-by-step solutions.
            </p>

            {/* Action buttons (kept side-by-side on mobile and desktop) */}
            <div className="flex flex-row items-center justify-center lg:justify-start gap-2 sm:gap-3 pt-1 w-full max-w-md mx-auto lg:mx-0">
              <Link
                to="/register"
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
            <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 sm:gap-x-4 lg:gap-x-6 gap-y-1.5 text-[11px] sm:text-xs font-semibold text-white">
              <span>6 UR Colleges</span>
              <span>Real Exam Timer</span>
              <span>Step-by-Step Answers</span>
              <span>Works Offline</span>
            </div>
          </div>

          {/* Right column: live interactive practice question preview */}
          <div className="lg:col-span-5 w-full">
            <div className="bg-white rounded-xl shadow-2xl overflow-hidden text-black max-w-md mx-auto">
              {/* Question header */}
              <div className="bg-[#004D70] text-white px-4 py-2.5 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-white block">
                    UR Practice Exam
                  </span>
                  <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                    CST2201 · Data Structures & Algorithms
                  </h2>
                </div>
                <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[11px] tabular-nums font-bold">
                  <Clock className="w-3 h-3 text-white" />
                  <span>01:45:00</span>
                </div>
              </div>

              {/* Module and question progress indicator */}
              <div className="px-4 py-1.5 bg-slate-100 flex items-center justify-between text-[11px]">
                <span className="font-bold text-black">
                  College of Science & Technology
                </span>
                <span className="bg-[#00618B] text-white font-bold px-2 py-0.5 rounded-full text-[10px]">
                  Question 1 of 40
                </span>
              </div>

              {/* Question body */}
              <div className="p-4 space-y-3">
                <p className="text-xs font-semibold text-black leading-snug">
                  What is the worst-case time complexity of searching for an element in an
                  unbalanced Binary Search Tree (BST) containing{' '}
                  <span className="font-serif italic font-bold">n</span> nodes?
                </p>

                {/* Multiple choice options */}
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {options.map((option) => {
                    const isSelected = selectedOption === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedOption(option.id)}
                        className={`flex items-center gap-2 p-2 rounded-lg text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-200 text-black font-bold'
                            : 'bg-slate-50 hover:bg-slate-100 text-black font-medium'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? 'bg-[#00618B] text-white'
                              : 'bg-slate-200 text-black'
                          }`}
                        >
                          {option.label}
                        </span>
                        <span className="text-black text-xs truncate">{option.text}</span>
                        {isSelected && option.id === 'c' && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#00618B] ml-auto shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Instant explanation box */}
                <div className="p-2.5 rounded-lg bg-slate-100 text-black text-xs space-y-0.5">
                  <div className="flex items-center gap-1 font-bold text-[#004D70] text-[11px]">
                    <CheckCircle2 className="w-3 h-3 text-[#00618B] shrink-0" />
                    <span>Correct Answer & Simple Explanation</span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] leading-relaxed text-black">
                    In the worst case, an unbalanced tree works like a simple list. Checking all{' '}
                    <span className="font-serif italic font-bold">n</span> items takes{' '}
                    <strong className="font-mono text-black font-bold">O(n)</strong> time.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
