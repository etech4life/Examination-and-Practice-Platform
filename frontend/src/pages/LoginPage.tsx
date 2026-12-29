import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap, Briefcase, Mail } from 'lucide-react';
import { useBrand } from '@/hooks/useBrand';
import { PlatformLogo } from '@/components/brand/Brand';
import StudentSignInForm, { type StudentContext } from '@/components/auth/StudentSignInForm';
import StaffSignInForm from '@/components/auth/StaffSignInForm';
import SignInSidePanel from '@/components/auth/SignInSidePanel';
import { STAFF_ACCENT } from '@/components/auth/signInStyles';

type Mode = 'student' | 'staff';

const MODES: { id: Mode; label: string; path: string; icon: typeof GraduationCap }[] = [
  { id: 'student', label: 'Student', path: '/login', icon: GraduationCap },
  { id: 'staff', label: 'Staff', path: '/staff/login', icon: Briefcase },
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
      <header className="sticky top-0 z-20 w-full bg-white/90 border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 min-h-[68px]">
        <Link to="/" aria-label={`${brand.name} home`}>
          <PlatformLogo name={brand.name} tagline="Online exam practice" />
        </Link>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-ur-muted hover:text-ur-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-start md:items-center justify-center px-4 sm:px-6 pb-8 pt-6 md:py-10">
        <div className="w-full max-w-[1040px]">
          <div className="grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] bg-white ring-1 ring-ur-border overflow-hidden md:min-h-[560px]">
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

              <div className="px-6 sm:px-12 pt-7 sm:pt-10">
                <div role="tablist" aria-label="Sign in as" className="grid grid-cols-2 border-b border-slate-200">
                  {MODES.map(({ id, label, icon: Icon }) => {
                    const active = mode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchMode(id)}
                        className={`-mb-px flex items-center justify-center gap-2 border-b-2 py-3 text-sm font-bold transition-colors cursor-pointer ${
                          active ? 'text-black' : 'border-transparent text-black/45 hover:text-black/75'
                        }`}
                        style={active ? { borderColor: accent } : undefined}
                      >
                        <Icon className="w-4 h-4" style={active ? { color: accent } : undefined} strokeWidth={2} />
                        {label}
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

            </section>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-2 px-1 text-xs text-black/45">
            <span>
              &copy; {YEAR} {brand.name}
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
