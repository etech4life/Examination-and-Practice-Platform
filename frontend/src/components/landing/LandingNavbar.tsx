import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, Phone, Mail, FileText } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';

export default function LandingNavbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full bg-white shadow-xs">
      {/* Top contact bar */}
      <div className="bg-[#004D70] text-white text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-8 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-row items-center justify-between gap-2">
          {/* Institution label */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="font-semibold text-white tracking-wide uppercase text-[11px] sm:text-xs whitespace-nowrap">
              University of Rwanda
            </span>
            <span className="text-white/40 hidden sm:inline">|</span>
            <a
              href="tel:+250796194401"
              className="hidden sm:inline-flex items-center gap-1.5 text-white hover:underline transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-white" />
              <span>Helpdesk: +250 796 194 401</span>
            </a>
          </div>

          {/* Contact shortcuts */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Phone link for mobile */}
            <a
              href="tel:+250796194401"
              aria-label="Call Helpdesk: +250 796 194 401"
              title="Helpdesk: +250 796 194 401"
              className="sm:hidden inline-flex items-center justify-center p-1 rounded-full text-white hover:bg-white/10 transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-white" />
            </a>

            {/* Email link */}
            <a
              href="mailto:exams.support@ur.ac.rw"
              aria-label="Email Helpdesk: exams.support@ur.ac.rw"
              title="exams.support@ur.ac.rw"
              className="inline-flex items-center gap-1.5 text-white hover:underline transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-white" />
              <span className="hidden sm:inline">exams.support@ur.ac.rw</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="bg-[#00618B] text-white px-4 sm:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Logo and site title */}
          <Link to="/" className="flex items-center gap-3.5">
            <img
              src={urLogo}
              alt="University of Rwanda"
              className="h-13 w-13 sm:h-14 sm:w-14 object-contain shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-bold tracking-tight uppercase leading-tight text-white">
                University of Rwanda
              </span>
              <span className="text-xs text-white font-medium tracking-wide">
                Online Exam Practice Platform
              </span>
            </div>
          </Link>

          {/* Desktop links */}
          <div className="hidden sm:flex items-center gap-6">
            <Link
              to="/guidelines"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:underline transition-colors"
            >
              <FileText className="w-4 h-4 text-white" />
              <span>Exam Guidelines</span>
            </Link>

            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 rounded-full transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-5 py-2 text-sm font-semibold text-[#004D70] bg-white hover:bg-slate-100 rounded-full shadow-xs transition-colors"
              >
                Register
              </Link>
            </div>
          </div>

          {/* Mobile hamburger button */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="sm:hidden p-2 rounded-md hover:bg-white/10 text-white cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {isMobileMenuOpen ? (
              <X className="w-6 h-6 text-white" />
            ) : (
              <Menu className="w-6 h-6 text-white" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile dropdown drawer */}
      {isMobileMenuOpen && (
        <div className="sm:hidden bg-[#004D70] text-white border-t border-white/15 px-4 py-3.5 space-y-3 shadow-lg">
          {/* Navigation links */}
          <div className="space-y-1">
            <Link
              to="/guidelines"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-white shrink-0" />
                <span>Exam Guidelines</span>
              </span>
              <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
            </Link>

            <a
              href="tel:+250796194401"
              className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-white shrink-0" />
                <span>Helpdesk: +250 796 194 401</span>
              </span>
              <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
            </a>

            <a
              href="mailto:exams.support@ur.ac.rw"
              className="flex items-center justify-between p-2.5 rounded-lg text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-white shrink-0" />
                <span>exams.support@ur.ac.rw</span>
              </span>
              <span className="text-white/60 font-sans text-sm leading-none">&gt;</span>
            </a>
          </div>

          {/* Action buttons (side-by-side on mobile) */}
          <div className="pt-2 border-t border-white/15 grid grid-cols-2 gap-2">
            <Link
              to="/login"
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2.5 px-3 text-center text-xs font-bold text-white border border-white/30 rounded-full hover:bg-white/10 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={() => setIsMobileMenuOpen(false)}
              className="py-2.5 px-3 text-center text-xs font-bold bg-white text-[#004D70] rounded-full hover:bg-slate-100 transition-colors shadow-xs"
            >
              Register
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
