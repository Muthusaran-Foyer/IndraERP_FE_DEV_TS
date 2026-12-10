import { apiClient } from '@/lib/api-client';

export const rolesService = {
  getRoles: async (page: number = 1, entriesPerPage: number = 10, searchQuery: string = '') => {
    const params: any = { page, page_size: entriesPerPage };
    if (searchQuery) {
      params.search = searchQuery;
    }
    const data = await apiClient.get<any>('/api/auth/roles/', { params });
    return data;
  },
  getRoleById: async (id: string) => {
    return await apiClient.get<any>(`/api/auth/roles/${id}/`);
  },
  updateRole: async (id: string, payload: any) => {
    return await apiClient.put<any>(`/api/auth/roles/${id}/`, payload);
  },
  createRole: async (payload: any) => {
    return await apiClient.post<any>(`/api/auth/roles/`, payload);
  },
  deleteRole: async (id: string) => {
    return await apiClient.delete<any>(`/api/auth/roles/${id}/`);
  },
  getMenuTree: async () => {
    return await apiClient.get<any>('/api/auth/menu-tree/');
  },
  createRolePermissions: async (payload: { role: number; permission_codes: string[] }) => {
    return await apiClient.post<any>('/api/auth/role-permissions-crud/', payload);
  },
  updateRolePermissions: async (roleId: string | number, payload: { role: number; permission_codes: string[] }) => {
    return await apiClient.put<any>(`/api/auth/role-permissions-crud/${roleId}/`, payload);
  },
  getRolePermissions: async (roleId: string | number) => {
    return await apiClient.get<any>('/api/auth/role-permission-get/', { params: { role: roleId } });
  }
};
