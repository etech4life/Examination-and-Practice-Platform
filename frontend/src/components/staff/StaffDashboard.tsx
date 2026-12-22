import { useParams, Navigate } from 'react-router-dom';
import OverviewPanel from './panels/OverviewPanel';
import AssessmentsPanel from './panels/AssessmentsPanel';
import QuestionBankPanel from './panels/QuestionBankPanel';
import RulesPanel from './panels/RulesPanel';
import LiveMonitorPanel from './panels/LiveMonitorPanel';
import StudentsPanel from './panels/StudentsPanel';
import ProfilePanel from './panels/ProfilePanel';

// Every panel is backed by the staff API (routes/staff.js, routes/staffAdmin.js).
// Tab ids are kept stable so existing links (/staff/dashboard/upload) still work.
const STAFF_TABS = {
  overview: { title: 'Overview', description: 'Cohort performance, live activity and items that need your attention.', Panel: OverviewPanel },
  exams: { title: 'Manage Assessments', description: 'Create, publish and maintain the practice, mock and final assessments for your modules.', Panel: AssessmentsPanel },
  upload: { title: 'Question Bank', description: 'The questions each assessment draws from. Import a file or add questions one by one.', Panel: QuestionBankPanel },
  rules: { title: 'Rules & Security', description: 'Integrity rules applied to every timed assessment.', Panel: RulesPanel },
  monitor: { title: 'Live Monitoring', description: 'Students sitting assessments right now, and sessions with integrity events.', Panel: LiveMonitorPanel },
  students: { title: 'Students', description: 'Your cohort with results, integrity history and account status.', Panel: StudentsPanel },
  profile: { title: 'My Profile', description: 'Your staff record, permissions and sign-in security.', Panel: ProfilePanel },
} as const;

type StaffTabId = keyof typeof STAFF_TABS;

export default function StaffDashboard() {
  const { tab } = useParams<{ tab?: string }>();
  const id = (tab || 'overview') as StaffTabId;
  if (!(id in STAFF_TABS)) return <Navigate to="/staff/dashboard" replace />;
  const { title, description, Panel } = STAFF_TABS[id];

  return (
    <div className="space-y-5 w-full max-w-[1400px] mx-auto">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#00618B]">University of Rwanda · Staff Console</p>
        <h1 className="text-xl font-extrabold text-slate-900 leading-tight mt-0.5">{title}</h1>
        <p className="text-xs text-slate-500 mt-1">{description}</p>
      </div>
      {/* key: remount on tab change so each panel loads fresh data */}
      <Panel key={id} />
    </div>
  );
}
