import { Link } from 'react-router-dom';
import {
  LandingNavbar,
  LandingFooter,
} from '@/components/landing';
import {
  Clock,
  Phone,
  Mail,
  ArrowRight,
} from 'lucide-react';
import heroImage from '@/assets/image/image_3.jpg';

export default function GuidelinesPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col justify-between">
      <div>
        <LandingNavbar />

        {/* Hero header banner matching the home page design identity */}
        <section className="relative overflow-hidden w-full py-12 sm:py-16 text-white px-4 sm:px-6 lg:px-8">
          <img
            src={heroImage}
            alt="University of Rwanda Campus"
            className="absolute inset-0 w-full h-full object-cover object-[center_25%] sm:object-center"
          />
          {/* Institutional navy shield overlay */}
          <div className="absolute inset-0 bg-gradient-to-b sm:bg-gradient-to-r from-[#002738]/80 via-[#004D70]/72 to-[#0A2540]/80" />

          <div className="relative max-w-7xl mx-auto space-y-3">
            {/* Breadcrumb navigation */}
            <div className="flex items-center gap-2 text-xs text-white/80">
              <Link to="/" className="hover:underline hover:text-white transition-colors">
                Home
              </Link>
              <span>/</span>
              <span className="text-white font-semibold">Exam Guidelines</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              Official Exam Guidelines & Rules
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-white/90 max-w-2xl font-normal leading-relaxed">
              Everything University of Rwanda students need to know before taking computer-based practice
              and final exams.
            </p>

            {/* Trust feature points */}
            <div className="pt-2 flex flex-nowrap items-center gap-x-2 sm:gap-x-4 lg:gap-x-5 text-[10px] sm:text-xs font-semibold text-white/90 overflow-x-auto whitespace-nowrap">
              <span>6 UR Colleges</span>
              <span>-</span>
              <span>Real Server Timers</span>
              <span>-</span>
              <span>Automatic Offline Save</span>
              <span>-</span>
              <span>Official Syllabus Rules</span>
            </div>
          </div>
        </section>

        {/* Main guidelines content layout */}
        <main className="max-w-7xl mx-auto py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left sidebar: Helpdesk card with structured header */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="overflow-hidden shadow-xs">
                {/* Header bar */}
                <div className="bg-[#004D70] text-white px-5 py-3.5 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                    Exam Support & Helpdesk
                  </span>
                  <span className="text-[10px] font-semibold text-white/80">Direct Assistance</span>
                </div>

                {/* Content body */}
                <div className="bg-slate-50 p-6 space-y-4">
                  <p className="text-xs text-black leading-relaxed">
                    If you run into any technical problem with your student account or practice session,
                    contact the examination helpdesk right away:
                  </p>
                  <div className="space-y-2.5 text-xs text-black font-medium">
                    <a
                      href="tel:+250796194401"
                      className="flex items-center gap-2 text-black hover:text-[#00618B] transition-colors"
                    >
                      <Phone className="w-4 h-4 text-[#00618B] shrink-0" />
                      <span>+250 796 194 401</span>
                    </a>
                    <a
                      href="mailto:exams.support@ur.ac.rw"
                      className="flex items-center gap-2 text-black hover:text-[#00618B] transition-colors"
                    >
                      <Mail className="w-4 h-4 text-[#00618B] shrink-0" />
                      <span>exams.support@ur.ac.rw</span>
                    </a>
                    <div className="flex items-center gap-2 text-black/70 text-[11px] pt-1">
                      <Clock className="w-3.5 h-3.5 text-[#00618B] shrink-0" />
                      <span>Monday – Friday, 8:00 AM – 5:00 PM CAT</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200">
                    <Link
                      to="/register"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] text-white font-bold text-xs shadow-xs transition-colors"
                    >
                      <span>Start Practice Exam</span>
                      <ArrowRight className="w-3.5 h-3.5 text-white" />
                    </Link>
                  </div>
                </div>
              </div>
            </aside>

            {/* Right content: differentiated, high-contrast phase cards */}
            <div className="lg:col-span-8 space-y-5">
              {/* Card 1: Phase 01 (Clean white with UR blue left-accent bar) */}
              <div className="bg-white p-6 sm:p-7 border-l-4 border-[#00618B] shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#00618B] text-white font-bold text-xs flex items-center justify-center">
                      01
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00618B]">
                      Phase 01 · Before You Start
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-black/60">Preparation</span>
                </div>

                <h2 className="text-base sm:text-lg font-bold text-black">
                  Student Sign In & Course Selection
                </h2>

                <p className="text-xs sm:text-sm text-black leading-relaxed">
                  Make sure you have your official student details ready before starting any practice test:
                </p>

                <ul className="space-y-2 pt-1 text-xs text-black">
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Student Registration Number:</strong> Sign in with your official UR student
                      ID number to view the correct past papers for your college.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Select Your Course Module:</strong> Double-check your college, department,
                      and module code (for example, CST2201) to practice the right curriculum.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Compatible Devices:</strong> The platform works on any smartphone, tablet,
                      or computer using modern browsers like Chrome, Edge, Safari, or Firefox.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Card 2: Phase 02 (Subtle slate tint with dark navy left-accent bar) */}
              <div className="bg-slate-50/80 p-6 sm:p-7 border-l-4 border-[#004D70] shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#004D70] text-white font-bold text-xs flex items-center justify-center">
                      02
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#004D70]">
                      Phase 02 · During The Exam
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-black/60">Testing Hall</span>
                </div>

                <h2 className="text-base sm:text-lg font-bold text-black">
                  Live Countdown Timer & Navigation
                </h2>

                <p className="text-xs sm:text-sm text-black leading-relaxed">
                  Get comfortable with how computer exams work in real University of Rwanda testing halls:
                </p>

                <ul className="space-y-2 pt-1 text-xs text-black">
                  <li className="flex items-start gap-2">
                    <span className="text-[#004D70] font-bold select-none">-</span>
                    <span>
                      <strong>Live Countdown Clock:</strong> Every exam session has a timer visible at the
                      top of your screen. When the timer hits 00:00:00, your exam will submit automatically.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#004D70] font-bold select-none">-</span>
                    <span>
                      <strong>Moving Between Questions:</strong> You can jump forward and backward between
                      questions anytime. You can change your chosen answer as many times as you like before
                      submitting.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#004D70] font-bold select-none">-</span>
                    <span>
                      <strong>Automatic Saving:</strong> Every answer you select is saved instantly. If your
                      campus Wi-Fi or mobile data disconnects, keep working—your progress stays safe and syncs
                      the moment your internet reconnects.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Card 3: Phase 03 (Clean white with UR blue left-accent bar) */}
              <div className="bg-white p-6 sm:p-7 border-l-4 border-[#00618B] shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#00618B] text-white font-bold text-xs flex items-center justify-center">
                      03
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#00618B]">
                      Phase 03 · Finishing & Results
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-black/60">Scoring</span>
                </div>

                <h2 className="text-base sm:text-lg font-bold text-black">
                  Submitting & Step by Step Answers
                </h2>

                <p className="text-xs sm:text-sm text-black leading-relaxed">
                  How scoring and answer reviews work after you complete your test:
                </p>

                <ul className="space-y-2 pt-1 text-xs text-black">
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Review Before Submit:</strong> Before your final submission, you will see a quick
                      list of any questions you left blank so you can go back and complete them.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Instant Total Score:</strong> You will see your percentage and score breakdown
                      immediately after clicking submit.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-[#00618B] font-bold select-none">-</span>
                    <span>
                      <strong>Step by Step Solutions:</strong> Read clear explanations for each question so
                      you understand how the correct answer was calculated or derived.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Card 4: Phase 04 / Security (High-Impact Dark Navy Institutional Card) */}
              <div className="bg-[#004D70] text-white p-6 sm:p-7 shadow-md space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-white text-[#004D70] font-bold text-xs flex items-center justify-center">
                      !
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                      Exam Security · Essential Rules
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-white/80 uppercase tracking-wider">
                    Required Rule
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-bold text-white">
                  Important Examination Rules to Follow
                </h2>

                <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                  Follow these rules during practice to build genuine exam-day confidence:
                </p>

                <ul className="space-y-2 pt-1 text-xs text-white/95">
                  <li className="flex items-start gap-2">
                    <span className="text-white font-bold select-none">-</span>
                    <span>
                      <strong>Do Not Change Your Clock:</strong> Changing your computer or phone time will
                      not add extra exam time. The countdown is enforced directly by the server.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-white font-bold select-none">-</span>
                    <span>
                      <strong>Practice Under Hall Conditions:</strong> Close external tabs and phone
                      notifications so you can test your actual knowledge under genuine exam pressure.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-white font-bold select-none">-</span>
                    <span>
                      <strong>Complete One Test at a Time:</strong> Submit your current active exam before
                      opening another so your scores and weak topics are recorded properly.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </main>
      </div>

      <LandingFooter />
    </div>
  );
}
