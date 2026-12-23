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
} from 'lucide-react';
import { Badge, Card, EmptyState, Notice, Spinner, StatTile, inputClass, primaryButton } from '@/components/staff/ui';
import { formatDateTime } from '@/components/staff/format';
import { PlatformLogo, SchoolLogo } from '@/components/brand/Brand';
import RegisterSchoolModal from '@/components/platform/RegisterSchoolModal';
import ManageSchoolModal from '@/components/platform/ManageSchoolModal';
import { useBrand } from '@/hooks/useBrand';
import { staffErrorMessage, staffService } from '@/services/staffService';
import { platformAdminService, type ManagedSchool, type PlatformTotals } from '@/services/platformAdminService';
import { schoolTypeName } from '@/services/platformService';

type TypeFilter = 'all' | 'university' | 'secondary';
type StatusFilter = 'all' | 'active' | 'suspended';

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
        (!q || [school.name, school.shortName, school.code, school.city || ''].some((field) => field.toLowerCase().includes(q)))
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
              Register universities and secondary schools, set their branding and wording, and suspend or reactivate access.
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
          <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
            <StatTile icon={Building2} label="Schools" value={totals.schools} sub={`${totals.active} active · ${totals.suspended} suspended`} />
            <StatTile icon={GraduationCap} label="Universities" value={totals.universities} tone="text-violet-700 bg-violet-100" />
            <StatTile icon={School} label="Secondary schools" value={totals.secondary} tone="text-emerald-700 bg-emerald-100" />
            <StatTile icon={Users} label="Learners" value={totals.students.toLocaleString()} sub={`${totals.staff} staff`} />
            <StatTile icon={ClipboardCheck} label="Graded attempts" value={totals.gradedAttempts.toLocaleString()} tone="text-sky-700 bg-sky-100" />
            <StatTile icon={Award} label="Certificates" value={totals.certificates.toLocaleString()} tone="text-amber-700 bg-amber-100" />
          </div>
        )}

        <Card
          title="All schools"
          subtitle={schools ? `${visible.length} of ${schools.length} shown` : undefined}
          icon={Building2}
          bodyClassName="p-0"
          actions={
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, code or city"
                  aria-label="Search schools"
                  className={`${inputClass} pl-8 w-56 py-1.5 text-xs`}
                />
              </div>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as TypeFilter)} aria-label="Filter by type" className={`${inputClass} w-auto py-1.5 text-xs`}>
                <option value="all">All types</option>
                <option value="university">Universities</option>
                <option value="secondary">Secondary schools</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} aria-label="Filter by status" className={`${inputClass} w-auto py-1.5 text-xs`}>
                <option value="all">Any status</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          }
        >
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
              {schools.length ? 'Clear the search or change the filters.' : 'Register a university or secondary school to get started.'}
            </EmptyState>
          )}
          {visible.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">School</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Learners</th>
                    <th className="px-4 py-2.5 text-right">Staff</th>
                    <th className="px-4 py-2.5 text-right">Modules</th>
                    <th className="px-4 py-2.5 text-right">Attempts</th>
                    <th className="px-4 py-2.5">Last activity</th>
                    <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((school) => (
                    <tr key={school.id} className={`hover:bg-slate-50/70 ${school.status === 'suspended' ? 'opacity-70' : ''}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[16rem]">
                          <SchoolLogo institution={school} className="h-9 w-9" />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{school.name}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              <span className="font-mono font-semibold text-slate-600">{school.code}</span> · {schoolTypeName(school.type)}
                              {school.city ? ` · ${school.city}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {school.status === 'active' ? <Badge tone="green">Active</Badge> : <Badge tone="red">Suspended</Badge>}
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
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedId(school.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          <Settings2 className="w-3.5 h-3.5" /> Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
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
