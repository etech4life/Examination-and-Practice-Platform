import { useEffect } from 'react';
import StaffLayout from '@/components/staff/StaffLayout';
import StaffDashboard from '@/components/staff/StaffDashboard';
import { staffService } from '@/services/staffService';

export default function StaffDashboardPage() {
  // Ensure staff session is initialized for frontend preview
  useEffect(() => {
    if (!staffService.isStaffAuthenticated()) {
      staffService.enterDemoSession();
    }
  }, []);

  return (
    <StaffLayout>
      <StaffDashboard />
    </StaffLayout>
  );
}
