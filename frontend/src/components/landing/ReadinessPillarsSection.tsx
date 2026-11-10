import { Link } from 'react-router-dom';
import bannerImage from '@/assets/image/image_2.jpg';

interface TrackItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  modules: string[];
  ctaText: string;
  ctaLink: string;
}

// Three main practice pillars
const TRACKS: TrackItem[] = [
  {
    id: 'archives',
    tag: 'Past Exam Papers',
    title: 'Real Past Papers by Department',
    description:
      'Practice with real past exam papers from University of Rwanda colleges from 2018 to 2025, matched to your course syllabus.',
    modules: [
      'Real past papers from 2018 to 2025',
      'Matches your course syllabus outline',
      'Mid-semester and final exam questions',
      'Standardized question formats',
      'Available for all six UR colleges',
    ],
    ctaText: 'Explore Past Papers',
    ctaLink: '/register',
  },
  {
    id: 'simulation',
    tag: 'Exam Simulation',
    title: 'Practice Under Real Exam Conditions',
    description:
      'Get used to exam hall pressure with a live countdown clock and the same computer layout used in official UR testing centers.',
    modules: [
      'Live countdown clock on your screen',
      'Easy question navigation and bookmarking',
      'Your answers save automatically as you go',
      'Keeps working even if your internet cuts out',
      'Simple layout with zero distractions',
    ],
    ctaText: 'Try a Practice Exam',
    ctaLink: '/register',
  },
  {
    id: 'solutions',
    tag: 'Answers & Review',
    title: 'Step-by-Step Answers & Review',
    description:
      'Learn how each question is solved with clear step-by-step explanations, helpful revision notes, and instant score results.',
    modules: [
      'Step-by-step answers for every problem',
      'Helpful tips to avoid common mistakes',
      'Instant score breakdown when you finish',
      'Shows which topics you need to review more',
      'Track your practice scores over time',
    ],
    ctaText: 'Read Exam Guidelines',
    ctaLink: '/guidelines',
  },
];

export default function ReadinessPillarsSection() {
  return (
    <section className="py-10 sm:py-12 lg:py-14 bg-slate-50 text-black border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section title and subtitle */}
        <div className="text-center max-w-3xl mx-auto space-y-2.5 mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-black tracking-tight">
            Everything You Need to Prepare for Exams
          </h2>
          <p className="text-xs sm:text-sm md:text-base text-black font-normal leading-relaxed">
            A simple, reliable platform built to help University of Rwanda students practice and succeed
            in their computer-based exams.
          </p>
        </div>

        {/* Feature showcase panel */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left banner: student photo with UR branding */}
            <div className="relative lg:col-span-4 min-h-[300px] sm:min-h-[360px] lg:min-h-full flex flex-col justify-between p-6 sm:p-8 text-white overflow-hidden">
              <img
                src={bannerImage}
                alt="University of Rwanda Students"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />

              {/* Blue gradient overlay for readable text */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#002738]/95 via-[#004D70]/85 to-[#002738]/60" />

              <div className="relative z-10">
                <span className="text-[10px] font-sans font-bold uppercase tracking-widest text-white/80 block">
                  University of Rwanda
                </span>
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Official Exam Preparation
                </span>
              </div>

              <div className="relative z-10 space-y-2 pt-16">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  Built for All
                  <br />
                  6 UR Colleges
                </h3>
                <p className="text-xs text-white/90 leading-relaxed font-normal">
                  Practice past papers and follow official university examination rules.
                </p>
                <div className="pt-2">
                  <span className="inline-block text-[11px] font-semibold text-white/90 border-b border-white/40 pb-0.5">
                    Official Course Outline Alignment
                  </span>
                </div>
              </div>
            </div>

            {/* Right side: three practice tracks */}
            <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {TRACKS.map((track) => (
                <div key={track.id} className="flex flex-col justify-between bg-white">
                  <div className="p-6 sm:p-7 space-y-4">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00618B] block">
                      {track.tag}
                    </span>

                    <h4 className="text-base sm:text-lg font-bold text-black leading-snug">
                      {track.title}
                    </h4>

                    <p className="text-xs text-black font-normal leading-relaxed">
                      {track.description}
                    </p>

                    {/* Feature list */}
                    <div className="pt-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-black/60 block mb-2">
                        What you get
                      </span>
                      <ul className="divide-y divide-slate-100">
                        {track.modules.map((item) => (
                          <li
                            key={item}
                            className="py-2 text-[11px] sm:text-xs text-black font-medium leading-tight flex items-start gap-1.5"
                          >
                            <span className="text-[#00618B] font-bold select-none">-</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Full-width button linking to relevant page */}
                  <Link
                    to={track.ctaLink}
                    className="w-full bg-[#00618B] hover:bg-[#004D70] text-white px-5 py-3.5 text-xs font-bold flex items-center justify-between transition-colors mt-4"
                  >
                    <span>{track.ctaText}</span>
                    <span className="font-sans text-sm leading-none">&gt;</span>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
