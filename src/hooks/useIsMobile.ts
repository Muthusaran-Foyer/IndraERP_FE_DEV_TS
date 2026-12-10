import { useEffect, useState } from 'react';

/**
 * Tracks whether the viewport width is below the given breakpoint (default 768px / Tailwind `md`).
 * Ensures only the active layout (mobile cards or desktop table) mounts so React Hook Form
 * registers one DOM control per field without ref collisions.
 */
export function useIsMobile(breakpoint = 768): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < breakpoint;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [breakpoint]);

  return isMobile;
}
