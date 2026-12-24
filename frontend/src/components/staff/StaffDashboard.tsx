import { useParams, Navigate } from 'react-router-dom';
import OverviewPanel from './panels/OverviewPanel';
import AssessmentsPanel from './panels/AssessmentsPanel';
import QuestionBankPanel from './panels/QuestionBankPanel';
import RulesPanel from './panels/RulesPanel';
import MarkingPanel from './panels/MarkingPanel';
import LiveMonitorPanel from './panels/LiveMonitorPanel';
import StudentsPanel from './panels/StudentsPanel';
import ProfilePanel from './panels/ProfilePanel';
import CertificatesPanel from './panels/CertificatesPanel';
import { staffService } from '@/services/staffService';

// Every panel is backed by the staff API (routes/staff.js, routes/staffAdmin.js).
// Tab ids are kept stable so existing links (/staff/dashboard/upload) still work.
const STAFF_TABS = {
  overview: { title: 'Overview', description: 'Performance and activity at a glance.', Panel: OverviewPanel },
  exams: { title: 'Manage Assessments', description: 'Practice, mock and final assessments.', Panel: AssessmentsPanel },
  upload: { title: 'Question Bank', description: 'Questions your assessments draw from.', Panel: QuestionBankPanel },
  marking: { title: 'Marking', description: 'Confirm AI marks on written answers, then release results.', Panel: MarkingPanel },
  rules: { title: 'Rules & Security', description: 'Integrity rules for timed assessments.', Panel: RulesPanel },
  monitor: { title: 'Live Monitoring', description: 'Sessions in progress and integrity events.', Panel: LiveMonitorPanel },
  students: { title: 'Students', description: 'Results, integrity and account status.', Panel: StudentsPanel },
  certificates: { title: 'Certificates', description: 'Issued certificates, revocation and the signatory.', Panel: CertificatesPanel },
  profile: { title: 'My Profile', description: 'Your account and sign-in security.', Panel: ProfilePanel },
} as const;

type StaffTabId = keyof typeof STAFF_TABS;

export default function StaffDashboard() {
  const { tab } = useParams<{ tab?: string }>();
  const id = (tab || 'overview') as StaffTabId;
  if (!(id in STAFF_TABS)) return <Navigate to="/staff/dashboard" replace />;
  const { title, description, Panel } = STAFF_TABS[id];
  const school = staffService.getStoredInstitution();

  return (
    <div className="space-y-6 w-full max-w-[1400px] mx-auto">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ur-ink">{school?.name || 'Your school'} · Staff Console</p>
        <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-[-0.03em] text-ur-primary-dark leading-tight mt-1">{title}</h1>
        <p className="text-sm text-ur-muted mt-1">{description}</p>
      </div>
      {/* key: remount on tab change so each panel loads fresh data */}
      <Panel key={id} />
    </div>
  );
}
