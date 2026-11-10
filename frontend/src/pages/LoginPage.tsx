import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, AlertCircle, Phone, Mail, User, Lock } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import campusImage from '@/assets/image/image_1.jpg';
import { authService } from '@/services/authService';

export default function LoginPage() {
  const navigate = useNavigate();

  // Form input states
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Submission and error states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Handle form submission and backend API call
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanReg = registrationNumber.trim();
    if (!cleanReg) {
      setErrorMessage('Please enter your student registration number.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setIsLoading(true);

    try {
      // Call backend authentication endpoint
      const result = await authService.login({
        registrationNumber: cleanReg,
        password,
      });

      if (result.token && result.student) {
        authService.saveSession(result.token, result.student);
        navigate('/');
      } else {
        setErrorMessage('Invalid student registration number or password.');
      }
    } catch (err: unknown) {
      // Handle network errors or server connection errors
      const errorObj = err as { response?: { data?: { message?: string } }; message?: string };
      const serverMessage = errorObj?.response?.data?.message;

      if (serverMessage) {
        setErrorMessage(serverMessage);
      } else {
        setErrorMessage(
          'Unable to reach backend API. If the server is offline, you can continue in demo mode.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Demo bypass allowing developer to test without an active backend server
  const handleDemoLogin = () => {
    const mockStudent = {
      id: 'demo-student-1',
      registrationNumber: registrationNumber.trim() || '221000123',
      firstName: 'UR',
      lastName: 'Student',
      email: 'student@ur.ac.rw',
      college: 'College of Science and Technology (CST)',
      department: 'Computer Science',
      academicYear: 2,
    };
    authService.saveSession('demo-jwt-token-12345', mockStudent);
    navigate('/');
  };

  return (
    <div className="h-screen w-full bg-white text-black font-sans flex flex-col lg:flex-row overflow-hidden">
      {/* Left side: Wide institutional visual banner (increased to 60% on desktop) */}
      <div className="relative lg:w-3/5 bg-[#004D70] text-white p-6 sm:p-8 lg:p-10 flex flex-col justify-between shrink-0 overflow-hidden">
        {/* Background campus photo */}
        <img
          src={campusImage}
          alt="University of Rwanda Campus"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* High-contrast UR blue gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#002738]/95 via-[#004D70]/88 to-[#002738]/70" />

        {/* Top brand header */}
        <div className="relative z-10 flex items-center gap-3">
          <img
            src={urLogo}
            alt="University of Rwanda Emblem"
            className="h-11 w-11 sm:h-12 sm:w-12 object-contain"
          />
          <div>
            <span className="text-sm sm:text-base font-bold uppercase tracking-wider block text-white leading-tight">
              University of Rwanda
            </span>
            <span className="text-xs text-white/80 font-medium">
              Online Exam Practice Platform
            </span>
          </div>
        </div>

        {/* Center narrative info */}
        <div className="relative z-10 my-auto py-4 space-y-3 max-w-xl">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white leading-tight">
            Prepare for Your
            <br />
            UR Exams Online.
          </h2>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-normal">
            Sign in with your student registration number to access authentic past examination papers,
            timed practice tests, and step-by-step worked solutions for your modules.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/90">
            <span>6 UR Colleges</span>
            <span>-</span>
            <span>Real Exam Timers</span>
            <span>-</span>
            <span>Works Offline</span>
          </div>
        </div>

        {/* Bottom helpdesk direct line */}
        <div className="relative z-10 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-white" />
            <span>+250 796 194 401</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-white" />
            <span>exams.support@ur.ac.rw</span>
          </div>
        </div>
      </div>

      {/* Right side: Focused login form panel (reduced to 40% on desktop, fits screen without scroll) */}
      <div className="lg:w-2/5 h-full px-6 py-4 sm:px-8 sm:py-6 lg:px-8 lg:py-5 flex flex-col justify-between overflow-hidden bg-white">
        {/* Top return link */}
        <div className="flex items-center justify-between pb-1.5 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00618B] hover:text-[#004D70] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <span className="text-[11px] text-black/60 font-semibold uppercase tracking-wider">
            Portal Sign In
          </span>
        </div>

        {/* Form container (compact spacing so no scroll is required) */}
        <div className="max-w-sm w-full mx-auto space-y-3 my-auto">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-black tracking-tight">
              Sign In to Your Account
            </h1>
          </div>

          {/* Error message alert */}
          {errorMessage && (
            <div className="p-2.5 rounded-lg bg-slate-100 border-l-4 border-[#004D70] text-xs text-black space-y-1">
              <div className="flex items-center gap-2 font-bold text-[#004D70]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Notice</span>
              </div>
              <p className="leading-relaxed">{errorMessage}</p>
              {errorMessage.includes('offline') && (
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  className="text-xs font-bold text-[#00618B] underline cursor-pointer hover:text-[#004D70] block"
                >
                  Click here to sign in with demo student account
                </button>
              )}
            </div>
          )}

          {/* Login form with well-designed input fields */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Student Registration Number with icon */}
            <div className="space-y-0.5">
              <label
                htmlFor="regNumber"
                className="block text-[11px] font-bold text-black uppercase tracking-wider"
              >
                Student Registration Number
              </label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="regNumber"
                  type="text"
                  autoComplete="username"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="e.g. 221000123"
                  required
                  className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                />
              </div>
            </div>

            {/* Password with icon and visibility toggle */}
            <div className="space-y-0.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-[11px] font-bold text-black uppercase tracking-wider"
                >
                  Password
                </label>
                <Link
                  to="/guidelines"
                  className="text-[11px] font-semibold text-[#00618B] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full pl-9 pr-10 py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-slate-400" />}
                </button>
              </div>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-1 py-2 sm:py-2.5 rounded-full bg-[#00618B] hover:bg-[#004D70] disabled:bg-slate-300 text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          {/* Switch to Register */}
          <div className="pt-1.5 text-center text-xs text-black">
            <span>Do not have an account yet? </span>
            <Link
              to="/register"
              className="font-bold text-[#00618B] hover:text-[#004D70] hover:underline"
            >
              Register here
            </Link>
          </div>
        </div>

        {/* Bottom institutional regulation footer */}
        <div className="pt-1.5 text-center text-[10px] text-black/60 shrink-0">
          Official Examination Portal · Managed under University of Rwanda Academic Regulations.
        </div>
      </div>
    </div>
  );
}
