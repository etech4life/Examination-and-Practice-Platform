import { Navigate } from 'react-router-dom';
import StaffLayout from '@/components/staff/StaffLayout';
import StaffDashboard from '@/components/staff/StaffDashboard';
import { staffService } from '@/services/staffService';

export default function StaffDashboardPage() {
  // The staff dashboard needs a real staff session from the email-code login.
  if (!staffService.isStaffAuthenticated()) {
    return <Navigate to="/staff/login" replace />;
  }
  if (staffService.isSuperAdmin()) {
    return <Navigate to="/platform" replace />;
  }

  return (
    <StaffLayout>
      <StaffDashboard />
    </StaffLayout>
  );
}
