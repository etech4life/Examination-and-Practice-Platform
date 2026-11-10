import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, AlertCircle, Phone, Mail, User, Check } from 'lucide-react';
import urLogo from '@/assets/university-of-rwanda-logo.png';
import campusImage from '@/assets/image/image_2.jpg';
import { authService } from '@/services/authService';

export default function RegisterPage() {
  const navigate = useNavigate();

  // Form input states (only regNumber, email, and password as other details come from UR Student API)
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Submission and error states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Password strength and validation requirements (min 6 chars, uppercase, lowercase, number, special character)
  const hasMinLength = password.length >= 6;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-+=~`[\]\\/]/.test(password);

  let metCount = 0;
  if (hasMinLength) metCount++;
  if (hasUppercase) metCount++;
  if (hasLowercase) metCount++;
  if (hasNumber) metCount++;
  if (hasSpecial) metCount++;

  let strengthLevel: 'none' | 'weak' | 'medium' | 'strong' = 'none';

  if (!password) {
    strengthLevel = 'none';
  } else if (metCount === 5) {
    strengthLevel = 'strong';
  } else if (metCount >= 3) {
    strengthLevel = 'medium';
  } else {
    strengthLevel = 'weak';
  }

  const getStrengthConfig = () => {
    switch (strengthLevel) {
      case 'weak':
        return {
          label: 'Weak',
          textColor: 'text-red-600',
          bars: ['bg-red-500', 'bg-slate-200', 'bg-slate-200'],
        };
      case 'medium':
        return {
          label: 'Medium',
          textColor: 'text-orange-500',
          bars: ['bg-orange-500', 'bg-orange-500', 'bg-slate-200'],
        };
      case 'strong':
        return {
          label: 'Strong',
          textColor: 'text-green-600',
          bars: ['bg-green-600', 'bg-green-600', 'bg-green-600'],
        };
      default:
        return {
          label: 'Required',
          textColor: 'text-black/60',
          bars: ['bg-slate-200', 'bg-slate-200', 'bg-slate-200'],
        };
    }
  };

  const strengthConfig = getStrengthConfig();

  // Handle registration submission to backend API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanReg = registrationNumber.trim();
    if (!cleanReg) {
      setErrorMessage('Please enter your student registration number.');
      return;
    }

    if (!email.trim()) {
      setErrorMessage('Please enter your student email address.');
      return;
    }

    if (!hasMinLength) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (!hasUppercase) {
      setErrorMessage('Password must contain at least one uppercase letter (A-Z).');
      return;
    }

    if (!hasLowercase) {
      setErrorMessage('Password must contain at least one lowercase letter (a-z).');
      return;
    }

    if (!hasNumber) {
      setErrorMessage('Password must contain at least one number (0-9).');
      return;
    }

    if (!hasSpecial) {
      setErrorMessage('Password must contain at least one special character (e.g. @, #, $, !).');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-check.');
      return;
    }

    setIsLoading(true);

    try {
      // Backend handles UR Student API lookup (college, year, department)
      const result = await authService.register({
        registrationNumber: cleanReg,
        email: email.trim(),
        password,
      });

      if (result.token && result.student) {
        authService.saveSession(result.token, result.student);
        navigate('/');
      } else {
        setErrorMessage('Registration failed. Please check your registration details.');
      }
    } catch (err: unknown) {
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
  const handleDemoRegister = () => {
    const mockStudent = {
      id: 'demo-student-reg',
      registrationNumber: registrationNumber.trim() || '221000123',
      firstName: 'UR',
      lastName: 'Student',
      email: email.trim() || 'student@ur.ac.rw',
      college: 'College of Science and Technology (CST)',
      department: 'Computer Science',
      academicYear: 1,
    };
    authService.saveSession('demo-jwt-token-register', mockStudent);
    navigate('/');
  };

  return (
    <div className="h-screen w-full bg-white text-black font-sans flex flex-col lg:flex-row overflow-hidden">
      {/* Left side: Wide institutional visual banner (60% width on desktop) */}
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
            Create Your Exam
            <br />
            Practice Account.
          </h2>
          <p className="text-xs sm:text-sm text-white/90 leading-relaxed font-normal">
            Enter your registration number to automatically connect your official UR student record,
            college past papers, and module practice archives.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-semibold text-white/90">
            <span>All 6 UR Colleges</span>
            <span>-</span>
            <span>Auto UR Registry Lookup</span>
            <span>-</span>
            <span>Instant Answers</span>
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

      {/* Right side: Focused registration form panel (40% width, fits screen without scroll) */}
      <div className="lg:w-2/5 h-full px-6 py-3 sm:px-8 sm:py-4 lg:px-8 lg:py-4 flex flex-col justify-between overflow-hidden bg-white">
        {/* Top return link */}
        <div className="flex items-center justify-between pb-1 shrink-0">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00618B] hover:text-[#004D70] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>

        {/* Form container */}
        <div className="max-w-sm w-full mx-auto space-y-2.5 my-auto">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-black tracking-tight">
              Create Student Account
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
                  onClick={handleDemoRegister}
                  className="text-xs font-bold text-[#00618B] underline cursor-pointer hover:text-[#004D70] block"
                >
                  Click here to register with demo student account
                </button>
              )}
            </div>
          )}

          {/* Registration form with clean inputs and reduced placeholder font size */}
          <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-2.5">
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
                  className="w-full pl-9 pr-3.5 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="space-y-0.5">
              <label
                htmlFor="email"
                className="block text-[11px] font-bold text-black uppercase tracking-wider"
              >
                Student Email Address
              </label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. student@ur.ac.rw"
                  required
                  className="w-full pl-9 pr-3.5 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                />
              </div>
            </div>

            {/* Passwords (Side by Side in 2 columns) */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <label
                    htmlFor="password"
                    className="block text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      required
                      className="w-full px-3 py-1.5 sm:py-2 pr-8 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <label
                    htmlFor="confirmPassword"
                    className="block text-[11px] font-bold text-black uppercase tracking-wider"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    required
                    className="w-full px-3 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#00618B] focus:ring-2 focus:ring-[#00618B]/15 text-xs sm:text-sm text-black placeholder:text-[11px] placeholder:text-slate-400 transition-all"
                  />
                </div>
              </div>

              {/* Password strength indicator bar and requirements */}
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-black/70">Password Strength:</span>
                  <span className={`font-bold transition-colors ${strengthConfig.textColor}`}>
                    {strengthConfig.label}
                  </span>
                </div>

                {/* 3-bar color-coded strength meter (Red: Weak, Orange: Medium, Green: Strong) */}
                <div className="grid grid-cols-3 gap-1.5 h-1 w-full">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strengthConfig.bars[0]}`}
                  />
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strengthConfig.bars[1]}`}
                  />
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strengthConfig.bars[2]}`}
                  />
                </div>

                {/* Requirement checklist */}
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-black/60 pt-0.5">
                  <span
                    className={`inline-flex items-center gap-1 transition-colors ${
                      hasMinLength ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {hasMinLength ? (
                      <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
                    ) : (
                      <span className="inline-block w-2.5 text-center shrink-0">•</span>
                    )}
                    6+ characters
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 transition-colors ${
                      hasNumber ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {hasNumber ? (
                      <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
                    ) : (
                      <span className="inline-block w-2.5 text-center shrink-0">•</span>
                    )}
                    Number (0-9)
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 transition-colors ${
                      hasUppercase ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {hasUppercase ? (
                      <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
                    ) : (
                      <span className="inline-block w-2.5 text-center shrink-0">•</span>
                    )}
                    Uppercase (A-Z)
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 transition-colors ${
                      hasLowercase ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {hasLowercase ? (
                      <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
                    ) : (
                      <span className="inline-block w-2.5 text-center shrink-0">•</span>
                    )}
                    Lowercase (a-z)
                  </span>

                  <span
                    className={`col-span-2 inline-flex items-center gap-1 transition-colors ${
                      hasSpecial ? 'text-green-600 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {hasSpecial ? (
                      <Check className="w-2.5 h-2.5 text-green-600 shrink-0" />
                    ) : (
                      <span className="inline-block w-2.5 text-center shrink-0">•</span>
                    )}
                    Special symbol (@, #, $, !)
                  </span>
                </div>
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
                  <span>Creating Account...</span>
                </>
              ) : (
                <span>Register</span>
              )}
            </button>
          </form>

          {/* Switch to Login */}
          <div className="pt-1 text-center text-xs text-black">
            <span>Already have a student account? </span>
            <Link
              to="/login"
              className="font-bold text-[#00618B] hover:text-[#004D70] hover:underline"
            >
              Sign in here
            </Link>
          </div>
        </div>

        {/* Bottom institutional regulation footer */}
        <div className="pt-1 text-center text-[10px] text-black/60 shrink-0">
          Official Examination Portal · Managed under University of Rwanda Academic Regulations.
        </div>
      </div>
    </div>
  );
}
