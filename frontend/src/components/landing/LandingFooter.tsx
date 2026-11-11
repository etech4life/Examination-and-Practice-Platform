import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ArrowUp } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';

export default function LandingFooter() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#004D70] text-white border-t border-white/10">
      {/* Top brand header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 border-b border-white/10">
        <Link to="/" className="inline-flex items-center gap-3">
          <img
            src={urLogo}
            alt="University of Rwanda Logo"
            className="h-10 w-10 object-contain"
          />
          <div>
            <span className="text-sm font-bold uppercase tracking-wider block text-white leading-tight">
              University of Rwanda
            </span>
            <span className="text-xs text-white/80 font-medium">
              Online Exam Practice Platform
            </span>
          </div>
        </Link>
      </div>

      {/* Main footer columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10">
          {/* Column 1: About the platform */}
          <div className="md:col-span-7 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              About This Platform
            </h3>
            <p className="text-xs text-white/85 leading-relaxed">
              This is the official online exam practice platform for University of Rwanda students.
              It allows students to practice with real past exam papers, timed test sessions, and
              step-by-step answers before their final university exams.
            </p>
            <p className="text-xs text-white/70 leading-relaxed">
              Official university portal managed under University of Rwanda academic regulations.
            </p>
          </div>

          {/* Column 2: Contact and campus location */}
          <div className="md:col-span-5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Support & Location
            </h3>
            <div className="space-y-2 text-xs text-white/85">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-white shrink-0 mt-0.5" />
                <span>University of Rwanda Head Office, Gikondo Campus, Kigali, Rwanda</span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-white shrink-0" />
                  <a href="tel:+250796194401" className="hover:underline text-white">
                    +250 796 194 401
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-white shrink-0" />
                  <a href="mailto:exams.support@ur.ac.rw" className="hover:underline text-white">
                    exams.support@ur.ac.rw
                  </a>
                </div>
              </div>

              <div className="pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-white/70">Support Hours:</span>
                <span className="text-xs font-semibold text-white">
                  Monday – Friday, 8:00 AM – 5:00 PM CAT
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom copyright bar */}
      <div className="border-t border-white/10 bg-[#003852]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/80">
          <span>&copy; {new Date().getFullYear()} University of Rwanda. All rights reserved.</span>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="w-3.5 h-3.5 text-white" />
          </button>
        </div>
      </div>
    </footer>
  );
}
