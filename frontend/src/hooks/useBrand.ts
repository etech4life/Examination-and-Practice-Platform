import { useEffect, useState } from 'react';
import { INSTITUTION_EVENT, platformService, type Institution, type PlatformBrand } from '@/services/platformService';

/** Platform name and tagline: cached value first, then the server's. */
export function useBrand(): PlatformBrand {
  const [brand, setBrand] = useState<PlatformBrand>(() => platformService.cachedBrand());
  useEffect(() => {
    let alive = true;
    platformService.getBrand().then((next) => {
      if (alive) setBrand(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return brand;
}

/** The signed-in student's school (null when signed out or unknown). */
export function useInstitution(): Institution | null {
  const [institution, setInstitution] = useState<Institution | null>(() => platformService.getActiveInstitution());
  useEffect(() => {
    const sync = () => setInstitution(platformService.getActiveInstitution());
    window.addEventListener(INSTITUTION_EVENT, sync);
    window.addEventListener('auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(INSTITUTION_EVENT, sync);
      window.removeEventListener('auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return institution;
}
