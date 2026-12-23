import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap, Briefcase, Mail, ShieldCheck, FileText, BadgeCheck } from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { PlatformLogo } from '@/components/brand/Brand';
import StudentSignInForm, { type StudentContext } from '@/components/auth/StudentSignInForm';
import StaffSignInForm from '@/components/auth/StaffSignInForm';
import SignInSidePanel from '@/components/auth/SignInSidePanel';
import { STAFF_ACCENT } from '@/components/auth/signInStyles';

type Mode = 'student' | 'staff';

const MODES: { id: Mode; label: string; hint: string; path: string; icon: typeof GraduationCap }[] = [
  { id: 'student', label: 'Student', hint: 'Learners', path: '/login', icon: GraduationCap },
  { id: 'staff', label: 'Staff', hint: 'Teachers & admins', path: '/staff/login', icon: Briefcase },
];

const YEAR = new Date().getFullYear();

/**
 * The one sign-in page. /login opens the student form and /staff/login the
 * staff form; the switch at the top of the card changes only the form. A
 * context panel beside the form follows what the user is doing.
 */
export default function LoginPage() {
  const brand = useBrand();
  const navigate = useNavigate();
  const location = useLocation();
  const mode: Mode = location.pathname.startsWith('/staff') ? 'staff' : 'student';

  const [student, setStudent] = useState<StudentContext>({ accent: '#0E7FB5', school: null, step: 1, schools: [], loading: true });
  const onStudentContext = useCallback((context: StudentContext) => setStudent(context), []);
  const [staffStep, setStaffStep] = useState<1 | 2>(1);
  const onStaffStep = useCallback((step: 1 | 2) => setStaffStep(step), []);

  const accent = mode === 'staff' ? STAFF_ACCENT : student.accent;

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    if (next === 'staff') setStaffStep(1);
    navigate(MODES.find((m) => m.id === next)!.path, { replace: true });
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-ur-bg text-black font-sans flex flex-col">
      {/* Background: soft colour wash in the school (or staff) colour over a dot grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute top-10 left-1/2 -translate-x-1/2 h-[26rem] w-[64rem] rounded-full blur-3xl opacity-20 transition-colors duration-700"
          style={{ backgroundColor: accent }}
        />
        <div className="absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-ur-accent/10 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(#0f172a12_1px,transparent_1px)] [background-size:20px_20px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      </div>

      <header className="dts-rule sticky top-0 z-20 w-full bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 min-h-[68px]">
        <Link to="/" aria-label={`${brand.name} home`}>
          <PlatformLogo name={brand.name} tagline="Online exam practice" />
        </Link>
        <nav aria-label="Help" className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/guidelines"
            className="hidden md:inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink transition-colors"
          >
            <FileText className="w-4 h-4" />
            Exam guidelines
          </Link>
          <Link
            to="/verify"
            className="hidden md:inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium tracking-[-0.01em] text-ur-muted hover:text-ur-ink transition-colors"
          >
            <BadgeCheck className="w-4 h-4" />
            Verify a certificate
          </Link>
          <Link
            to="/"
            className="ml-1 inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-ur-primary px-4 py-2 text-sm font-semibold text-ur-ink hover:bg-ur-primary hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </Link>
        </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-start md:items-center justify-center px-4 sm:px-6 pb-8 pt-6 md:py-10">
        <div className="w-full max-w-[1040px]">
          <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] rounded-3xl bg-white shadow-[0_20px_40px_-12px_#14285126] ring-1 ring-ur-border overflow-hidden md:min-h-[620px]">
            {mode === 'staff' ? (
              <SignInSidePanel mode="staff" step={staffStep} accent={accent} />
            ) : (
              <SignInSidePanel
                mode="student"
                step={student.step}
                school={student.school}
                schools={student.schools}
                loading={student.loading}
                accent={accent}
              />
            )}

            {/* Form column */}
            <section className="flex flex-col min-w-0">
              <div className="h-1 md:hidden transition-colors duration-500" style={{ backgroundColor: accent }} />

              <div className="px-6 sm:px-10 pt-6 sm:pt-8">
                <div role="tablist" aria-label="Sign in as" className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
                  {MODES.map(({ id, label, hint, icon: Icon }) => {
                    const active = mode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchMode(id)}
                        className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left transition-all cursor-pointer ${
                          active ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-white/60'
                        }`}
                      >
                        <Icon
                          className={`w-6 h-6 shrink-0 transition-colors ${active ? '' : 'text-black/35'}`}
                          style={active ? { color: accent } : undefined}
                          strokeWidth={1.7}
                        />
                        <span className="min-w-0">
                          <span className={`block text-sm font-bold ${active ? 'text-black' : 'text-black/55'}`}>{label}</span>
                          <span className="hidden sm:block truncate text-[11px] text-black/45">{hint}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div role="tabpanel" aria-label={mode === 'staff' ? 'Staff sign-in' : 'Student sign-in'} className="flex-1">
                {mode === 'staff' ? (
                  <StaffSignInForm key="staff" onStep={onStaffStep} />
                ) : (
                  <StudentSignInForm key="student" onContext={onStudentContext} />
                )}
              </div>

              <div className="mt-auto flex items-start gap-2 border-t border-slate-100 bg-slate-50/80 px-6 sm:px-10 py-3.5 text-[11px] leading-relaxed text-black/55">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-px" style={{ color: accent }} />
                {mode === 'staff'
                  ? 'Restricted to staff of partner schools and the platform team. Each school only sees its own data.'
                  : 'One active session per student: signing in here signs you out on any other device.'}
              </div>
            </section>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-2 px-2 text-xs text-black/50">
            <span>
              &copy; {YEAR} {brand.name} · Exam practice for universities and secondary schools
            </span>
            {brand.supportEmail && (
              <a href={`mailto:${brand.supportEmail}`} className="inline-flex items-center gap-1.5 font-semibold text-black/65 hover:text-black hover:underline">
                <Mail className="w-3.5 h-3.5" />
                {brand.supportEmail}
              </a>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
