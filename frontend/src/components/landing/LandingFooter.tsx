import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ArrowUp, ExternalLink } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';

// Official website URLs for the six University of Rwanda colleges
const COLLEGES = [
  { name: 'College of Science and Technology (CST)', url: 'https://cst.ur.ac.rw' },
  { name: 'College of Business and Economics (CBE)', url: 'https://cbe.ur.ac.rw' },
  { name: 'College of Medicine and Health Sciences (CMHS)', url: 'https://cmhs.ur.ac.rw' },
  {
    name: 'College of Agriculture, Animal Sciences and Veterinary Medicine (CAVM)',
    url: 'https://cavm.ur.ac.rw',
  },
  { name: 'College of Education (CE)', url: 'https://ce.ur.ac.rw' },
  { name: 'College of Arts and Social Sciences (CASS)', url: 'https://cass.ur.ac.rw' },
];

export default function LandingFooter() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#004D70] text-white border-t border-white/10">
      {/* Top brand header without redundant buttons */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-b border-white/10">
        <Link to="/" className="inline-flex items-center gap-3">
          <img
            src={urLogo}
            alt="University of Rwanda Logo"
            className="h-12 w-12 object-contain"
          />
          <div>
            <span className="text-base font-bold uppercase tracking-wider block text-white leading-tight">
              University of Rwanda
            </span>
            <span className="text-xs text-white/80 font-medium">
              Online Exam Practice Platform
            </span>
          </div>
        </Link>
      </div>

      {/* Main footer columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Column 1: About the platform and legal links */}
          <div className="md:col-span-5 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              About This Platform
            </h3>
            <p className="text-xs text-white/85 leading-relaxed">
              This is the official online exam practice platform for University of Rwanda students.
              It allows students to practice with real past exam papers, timed test sessions, and
              step by step answers before their final university exams.
            </p>
            <p className="text-xs text-white/70 leading-relaxed">
              Official university portal managed under University of Rwanda academic regulations.
            </p>
          </div>

          {/* Column 2: The 6 UR colleges with real official websites */}
          <div className="md:col-span-4 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              UR Colleges
            </h3>
            <ul className="divide-y divide-white/10 text-xs">
              {COLLEGES.map((college) => (
                <li key={college.name} className="py-2">
                  <a
                    href={college.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/85 hover:text-white transition-colors flex items-center justify-between group"
                  >
                    <span className="group-hover:underline">{college.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-white/50 group-hover:text-white shrink-0 ml-2 transition-colors" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact and campus location */}
          <div className="md:col-span-3 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Support & Location
            </h3>
            <div className="space-y-3 text-xs text-white/85">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-white shrink-0 mt-0.5" />
                <span>
                  University of Rwanda Head Office
                  <br />
                  Gikondo Campus, Kigali, Rwanda
                </span>
              </div>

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

              <div className="pt-2 border-t border-white/10">
                <span className="text-[11px] text-white/70 block">Support Hours:</span>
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/80">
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
