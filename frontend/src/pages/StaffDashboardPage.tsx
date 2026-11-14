import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffLayout from '@/components/staff/StaffLayout';
import StaffDashboard from '@/components/staff/StaffDashboard';
import { staffService } from '@/services/staffService';

export default function StaffDashboardPage() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!staffService.isStaffAuthenticated()) {
      navigate('/staff/login', { replace: true });
    }
  }, [navigate]);

  if (!staffService.isStaffAuthenticated()) {
    return null;
  }

  return (
    <StaffLayout>
      <StaffDashboard />
    </StaffLayout>
  );
}
