import React from 'react';
import { useAuthStore } from '@/store/useAuthStore';

export interface BusinessUnitAccess {
  canTrading: boolean;
  canStore: boolean;
  canAll: boolean;
  defaultUnit: 'all' | 'trading' | 'store';
}

/**
 * Determines which business units (Trading, Store, All) the current user
 * can select in Dashboard, 360° Overviews, Reports, and Analytics dropdowns
 * based on their sidebar/module permissions.
 */
export function useBusinessUnitAccess(): BusinessUnitAccess {
  const user = useAuthStore((state) => state.user);

  return React.useMemo(() => {
    const userPermissions: string[] = user?.permissions || [];
    const roleName =
      user?.role_detail?.name?.toLowerCase() ||
      (typeof user?.role === 'string' ? user.role.toLowerCase() : '');
    const username = user?.username?.toLowerCase() || '';
    const displayName = user?.display_name?.toLowerCase() || '';

    const isAdmin =
      roleName === 'admin' ||
      roleName === 'useradmin' ||
      username === 'admin' ||
      displayName === 'admin' ||
      Boolean(user?.is_superuser) ||
      Boolean(user?.is_staff);

    if (isAdmin) {
      return { canTrading: true, canStore: true, canAll: true, defaultUnit: 'all' };
    }

    const hasTrading = userPermissions.some(
      (p) => p === 'trading' || p.startsWith('trading.')
    );
    const hasStore = userPermissions.some(
      (p) => p === 'store' || p.startsWith('store.')
    );

    if (hasTrading && !hasStore) {
      return { canTrading: true, canStore: false, canAll: false, defaultUnit: 'trading' };
    }
    if (!hasTrading && hasStore) {
      return { canTrading: false, canStore: true, canAll: false, defaultUnit: 'store' };
    }

    return { canTrading: true, canStore: true, canAll: true, defaultUnit: 'all' };
  }, [user]);
}
