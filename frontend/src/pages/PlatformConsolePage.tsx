import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  GraduationCap,
  LogOut,
  Plus,
  School,
  Search,
  ShieldCheck,
  Users,
  ClipboardCheck,
  Settings2,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Badge, EmptyState, Notice, Spinner, StatTile, inputClass, primaryButton } from '@/components/staff/ui';
import { formatDateTime } from '@/components/staff/format';
import { PlatformLogo, SchoolLogo } from '@/components/brand/Brand';
import RegisterSchoolModal from '@/components/platform/RegisterSchoolModal';
import ManageSchoolModal from '@/components/platform/ManageSchoolModal';
import { useBrand } from '@/hooks/useBrand';
import { staffErrorMessage, staffService } from '@/services/staffService';
import { platformAdminService, type ManagedSchool, type PlatformTotals } from '@/services/platformAdminService';
import { schoolTypeName, type SchoolType } from '@/services/platformService';

type TypeFilter = 'all' | SchoolType;
type StatusFilter = 'all' | 'active' | 'suspended';

const TYPE_TABS: Array<{ id: TypeFilter; label: string; icon?: LucideIcon }> = [
  { id: 'all', label: 'All' },
  { id: 'university', label: 'Universities', icon: GraduationCap },
  { id: 'tvet', label: 'TVET / Polytechnics', icon: Wrench },
  { id: 'secondary', label: 'Secondary schools', icon: School },
];
const TYPE_ICON: Record<SchoolType, LucideIcon> = { university: GraduationCap, tvet: Wrench, secondary: School };
const TYPE_TONE: Record<SchoolType, string> = {
  university: 'bg-violet-50 text-violet-700',
  tvet: 'bg-orange-50 text-orange-700',
  secondary: 'bg-emerald-50 text-emerald-700',
};
const OWNERSHIP_LABEL: Record<string, string> = { public: 'Public', private: 'Private', 'government-aided': 'Government-aided' };

/** "Year 1–4 · 2 semesters" or "Senior 4–6 · 3 terms". */
function levelSummary(school: ManagedSchool) {
  const levels = [...(school.levels || [])].sort((a, b) => a - b);
  const label = school.labels?.level || 'Year';
  const range = levels.length ? `${label} ${levels[0]}${levels.length > 1 ? `–${levels[levels.length - 1]}` : ''}` : label;
  const period = (school.labels?.period || (school.type === 'secondary' ? 'Term' : 'Semester')).toLowerCase();
  const count = school.periodsPerYear || (school.type === 'secondary' ? 3 : 2);
  return `${range} · ${count} ${period}${count === 1 ? '' : 's'}`;
}

// Platform operator console: every partner school at a glance, registration of
// new schools with their first administrator, branding, wording and status.
export default function PlatformConsolePage() {
  if (!staffService.isStaffAuthenticated()) return <Navigate to="/staff/login" replace />;
  if (!staffService.isSuperAdmin()) return <Navigate to="/staff/dashboard" replace />;
  return <PlatformConsole />;
}

function PlatformConsole() {
  const navigate = useNavigate();
  const brand = useBrand();
  const operator = staffService.getStoredStaff();

  const [schools, setSchools] = useState<ManagedSchool[] | null>(null);
  const [totals, setTotals] = useState<PlatformTotals | null>(null);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const load = useCallback(() => {
    setError('');
    Promise.all([platformAdminService.listSchools(), platformAdminService.overview()])
      .then(([list, summary]) => {
        setSchools(list);
        setTotals(summary);
      })
      .catch((problem) => setError(staffErrorMessage(problem, 'The platform data could not be loaded.')));
  }, []);

  useEffect(load, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (schools || []).filter(
      (school) =>
        (typeFilter === 'all' || school.type === typeFilter) &&
        (statusFilter === 'all' || school.status === statusFilter) &&
        (!q || [school.name, school.shortName, school.code, school.city || '', school.district || ''].some((field) => field.toLowerCase().includes(q)))
    );
  }, [schools, query, typeFilter, statusFilter]);

  const selected = schools?.find((school) => school.id === selectedId) || null;

  const upsert = (school: ManagedSchool, message: string) => {
    setSchools((list) => {
      const current = list || [];
      const exists = current.some((entry) => entry.id === school.id);
      const merged = exists
        ? current.map((entry) => (entry.id === school.id ? { ...entry, ...school, counts: school.counts || entry.counts } : entry))
        : [...current, school];
      return merged.sort((a, b) => a.name.localeCompare(b.name));
    });
    setFlash(message);
    platformAdminService.overview().then(setTotals).catch(() => undefined);
  };

  const signOut = async () => {
    setSigningOut(true);
    await staffService.staffLogout();
    navigate('/staff/login?reason=signed_out', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <header className="sticky top-0 z-40 bg-ur-navy text-white border-b border-ur-navy-deep">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center gap-3">
          <PlatformLogo name={brand.name} tagline="Platform console" tone="light" />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-200/40 bg-amber-300/15 text-[10px] font-bold uppercase tracking-wider text-amber-50">
              <ShieldCheck className="w-3 h-3" /> Platform operator
            </span>
            <span className="hidden sm:block text-xs font-semibold text-white/90 max-w-[180px] truncate">{operator?.fullName}</span>
            <button
              type="button"
              onClick={() => void signOut()}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-white/90 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-ur-ink">{brand.name} · Platform Console</p>
            <h1 className="text-xl font-extrabold text-slate-900 leading-tight mt-0.5">Partner schools</h1>
            <p className="text-xs text-slate-500 mt-1">
              Register universities, TVET colleges and secondary schools, each with its own structure, and suspend or reactivate access.
              Each school’s data stays separate; you see counts, never learners’ answers.
            </p>
          </div>
          <button type="button" className={primaryButton} onClick={() => setRegisterOpen(true)}>
            <Plus className="w-3.5 h-3.5" /> Register a school
          </button>
        </div>

        {flash && (
          <Notice tone="success" onDismiss={() => setFlash('')}>
            {flash}
          </Notice>
        )}
        {error && (
          <Notice tone="error" onRetry={load}>
            {error}
          </Notice>
        )}

        {totals && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile icon={Building2} label="Partner schools" value={totals.schools} sub={`${totals.active} active · ${totals.suspended} suspended`} />
            <StatTile icon={Users} label="Learners" value={totals.students.toLocaleString()} sub={`${totals.staff} staff`} tone="text-violet-700 bg-violet-100" />
            <StatTile icon={ClipboardCheck} label="Graded attempts" value={totals.gradedAttempts.toLocaleString()} tone="text-sky-700 bg-sky-100" />
            <StatTile icon={Award} label="Certificates issued" value={totals.certificates.toLocaleString()} tone="text-amber-700 bg-amber-100" />
          </div>
        )}

        <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden" aria-labelledby="schools-heading">
          <div className="px-4 sm:px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="schools-heading" className="text-sm font-extrabold text-slate-900">All schools</h2>
              {schools && <p className="text-[11px] text-slate-500">{visible.length} of {schools.length} shown</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, code or district"
                  aria-label="Search schools"
                  className={`${inputClass} pl-8 w-60 py-1.5 text-xs`}
                />
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} aria-label="Filter by status" className={`${inputClass} w-auto py-1.5 text-xs`}>
                <option value="all">Any status</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          {/* Type tabs with counts */}
          <div role="tablist" aria-label="School type" className="mt-3 px-4 sm:px-5 flex gap-1 overflow-x-auto border-b border-slate-200">
            {TYPE_TABS.map((tab) => {
              const count = tab.id === 'all' ? schools?.length ?? 0 : (schools || []).filter((s) => s.type === tab.id).length;
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${
                    active ? 'border-ur-primary-dark text-ur-primary-dark' : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.icon && <tab.icon className="w-3.5 h-3.5" />}
                  {tab.label}
                  <span className={`min-w-5 h-5 px-1.5 rounded-full text-[10px] grid place-items-center tabular-nums ${active ? 'bg-ur-primary-dark text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {!schools && !error && <Spinner label="Loading schools…" />}
          {schools && visible.length === 0 && (
            <EmptyState
              icon={Building2}
              title={schools.length ? 'No school matches these filters' : 'No schools yet'}
              action={
                !schools.length && (
                  <button type="button" className={primaryButton} onClick={() => setRegisterOpen(true)}>
                    <Plus className="w-3.5 h-3.5" /> Register the first school
                  </button>
                )
              }
            >
              {schools.length ? 'Clear the search or change the filters.' : 'Register a university, TVET college or secondary school to get started.'}
            </EmptyState>
          )}
          {visible.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 sm:px-5 py-2.5">School</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Learners</th>
                    <th className="px-4 py-2.5 text-right">Staff</th>
                    <th className="px-4 py-2.5 text-right">Modules</th>
                    <th className="px-4 py-2.5 text-right">Attempts</th>
                    <th className="px-4 py-2.5">Last activity</th>
                    <th className="px-4 sm:px-5 py-2.5"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((school) => {
                    const TypeIcon = TYPE_ICON[school.type] || GraduationCap;
                    const incomplete = !school.ownership || !school.phone || !school.contactEmail || !school.district;
                    return (
                      <tr key={school.id} className={`hover:bg-slate-50/70 ${school.status === 'suspended' ? 'opacity-70' : ''}`}>
                        <td className="px-4 sm:px-5 py-3">
                          <div className="flex items-center gap-3 min-w-[16rem]">
                            <SchoolLogo institution={school} className="h-9 w-9" />
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">{school.name}</p>
                              <p className="text-[11px] text-slate-500 truncate">
                                <span className="font-mono font-semibold text-slate-600">{school.code}</span>
                                {[school.district || school.city, school.ownership && OWNERSHIP_LABEL[school.ownership]].filter(Boolean).map((part) => ` · ${part}`)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] font-bold ${TYPE_TONE[school.type] || TYPE_TONE.university}`}>
                            <TypeIcon className="w-3 h-3" /> {schoolTypeName(school.type)}
                          </span>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {levelSummary(school)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            {school.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Suspended</Badge>}
                            {incomplete && <span className="text-[10px] font-semibold text-amber-700">Profile incomplete</span>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums font-semibold">{school.counts.students}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {school.counts.admins + school.counts.lecturers}
                          {school.counts.admins === 0 && <span className="block text-[10px] font-semibold text-amber-700">no admin</span>}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{school.counts.modules}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{school.counts.gradedAttempts}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {school.counts.lastActivityAt ? formatDateTime(school.counts.lastActivityAt) : 'No attempts yet'}
                        </td>
                        <td className="px-4 sm:px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedId(school.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <Settings2 className="w-3.5 h-3.5" /> Manage
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <RegisterSchoolModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onCreated={(school, message) => {
          setRegisterOpen(false);
          upsert(school, message);
        }}
      />
      <ManageSchoolModal school={selected} onClose={() => setSelectedId(null)} onSaved={upsert} />
    </div>
  );
}
