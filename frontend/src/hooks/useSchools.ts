import { useEffect, useState } from 'react';
import { platformService, type Institution } from '@/services/platformService';

/**
 * Active partner schools (one request per page load, shared by every caller).
 * `error` is true when the list could not be loaded.
 */
export function useSchools() {
  const [state, setState] = useState<{ schools: Institution[]; loading: boolean; error: boolean }>({
    schools: [],
    loading: true,
    error: false,
  });

  useEffect(() => {
    let alive = true;
    platformService
      .listInstitutions()
      .then((schools) => alive && setState({ schools, loading: false, error: false }))
      .catch(() => alive && setState({ schools: [], loading: false, error: true }));
    return () => {
      alive = false;
    };
  }, []);

  return state;
}
