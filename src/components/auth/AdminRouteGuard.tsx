import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from 'sonner';

export function AdminRouteGuard() {
  const user = useAuthStore((state) => state.user);
  const userPermissions: string[] = user?.permissions || [];
  const roleName =
    user?.role_detail?.name?.toLowerCase() ||
    (typeof user?.role === 'string' ? user?.role.toLowerCase() : '');

  const hasAdminAccess =
    roleName === 'admin' ||
    roleName === 'useradmin' ||
    Boolean(user?.is_superuser) ||
    Boolean(user?.is_staff) ||
    userPermissions.includes('admin') ||
    userPermissions.some((p) => p.startsWith('admin.'));

  if (!hasAdminAccess) {
    toast.error('Access Denied: You do not have permission to view administrative settings.');
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
