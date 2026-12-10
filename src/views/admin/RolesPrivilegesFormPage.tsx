import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Input } from '@/components/ui/input';
import { ChevronLeft, Check } from 'lucide-react';
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { toast } from 'sonner';
import { rolesService } from '@/services/admin/rolesService';

const permissionOptions = ['View'];

export default function RolesPrivilegesFormPage() {
  const [formData, setFormData] = useState({
    roleCode: '',
    roleName: '',
    description: '',
    roleGroup: 'admin'
  });
  const [activeModuleId, setActiveModuleId] = useState<number | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [hasExistingPermissions, setHasExistingPermissions] = useState(false);

  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isEdit = location.pathname.includes('/edit/');

  const { data: response } = useQuery({
    queryKey: ['role', id],
    queryFn: () => rolesService.getRoleById(id!),
    enabled: !!id
  });

  const { data: permissionsResponse } = useQuery({
    queryKey: ['rolePermissions', id],
    queryFn: () => rolesService.getRolePermissions(id!),
    enabled: !!id
  });

  useEffect(() => {
    if (response) {
      const role = response.data || response;
      setFormData({
        roleCode: role.code || role.role_code || '',
        roleName: role.name || role.role_name || '',
        description: role.description || role.role_description || '',
        roleGroup: 'admin'
      });
      if (role.permission_codes && role.permission_codes.length > 0) {
        setSelectedPermissions(role.permission_codes);
        setHasExistingPermissions(true);
      }
    }
  }, [response]);

  useEffect(() => {
    if (permissionsResponse) {
      const raw = permissionsResponse.data?.data || permissionsResponse.data || [];
      let perms: string[] = [];
      if (Array.isArray(raw)) {
        if (raw[0] && typeof raw[0] === 'object' && raw[0].permission_code) {
          perms = raw.map((r: any) => r.permission_code);
        } else if (raw[0] && typeof raw[0] === 'string') {
          perms = raw;
        } else {
          perms = raw.map((r: any) => r.permission_codes || r.permission_code).flat().filter(Boolean);
        }
      } else if (raw && Array.isArray(raw.permission_codes)) {
        perms = raw.permission_codes;
      }

      if (perms.length > 0) {
        setSelectedPermissions(perms);
        setHasExistingPermissions(true);
      }
    }
  }, [permissionsResponse]);

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const validate = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.roleName.trim()) {
      newErrors.roleName = 'Role Name is required';
    } else if (!/^[a-zA-Z0-9\s]+$/.test(formData.roleName)) {
      newErrors.roleName = 'Role Name can only contain letters and numbers';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.trim().length < 5) {
      newErrors.description = 'Description must be at least 5 characters long';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      let roleResponse;
      if (isEdit && id) {
        roleResponse = await rolesService.updateRole(id, payload);
      } else {
        roleResponse = await rolesService.createRole(payload);
      }

      const roleId = roleResponse?.data?.id || roleResponse?.id || id;
      if (roleId) {
        const permPayload = {
          role: parseInt(roleId as string, 10),
          permission_codes: selectedPermissions
        };
        if (isEdit) {
          await rolesService.updateRolePermissions(roleId, permPayload);
        } else {
          await rolesService.createRolePermissions(permPayload);
        }
      }

      return roleResponse;
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Role updated successfully' : 'Role saved successfully');
      navigate('/admin/roles');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save role');
    }
  });

  const handleSave = () => {
    if (validate()) {
      const storedUserId = localStorage.getItem('userId');
      const userId = storedUserId ? parseInt(storedUserId, 10) : 1;

      const payload = {
        name: formData.roleName,
        code: formData.roleCode,
        description: formData.description,
        is_active: true
      };

      saveMutation.mutate(payload);
    }
  };

  const { data: menuTreeResponse } = useQuery({
    queryKey: ['menuTree'],
    queryFn: () => rolesService.getMenuTree(),
  });

  const modules = useMemo(() => {
    const rawData = menuTreeResponse?.data?.data || menuTreeResponse?.data || menuTreeResponse || [];
    return Array.isArray(rawData) ? rawData : (rawData.results || []);
  }, [menuTreeResponse]);

  useEffect(() => {
    if (modules.length > 0 && activeModuleId === null) {
      setActiveModuleId(modules[0].id);
    }
  }, [modules, activeModuleId]);

  const activeModule = useMemo(() => {
    return modules.find((m: any) => m.id === activeModuleId) || null;
  }, [modules, activeModuleId]);

  const isModuleActive = useMemo(() => {
    if (!activeModule) return false;
    const moduleStr = activeModule.name.toLowerCase().replace(/\s+/g, '');
    let perms: string[] = [moduleStr];
    (activeModule.children || []).forEach((child: any) => {
      if (child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form') {
        const action = (child.code || child.name).split('.').pop().toLowerCase();
        perms.push(`${moduleStr}.${action}`);
        perms.push(`${moduleStr}.all`);
      } else {
        const subModuleStr = child.name.toLowerCase().replace(/\s+/g, '');
        perms.push(`${moduleStr}.${subModuleStr}`);
        (child.children || []).forEach((formChild: any) => {
          if (formChild.is_form || formChild.type === 'form' || formChild.menu_type === 'form' || formChild.menu_type === 'Form') {
            const action = (formChild.code || formChild.name).split('.').pop().toLowerCase();
            perms.push(`${moduleStr}.${subModuleStr}.${action}`);
            perms.push(`${moduleStr}.${subModuleStr}.all`);
          }
        });
      }
    });
    return selectedPermissions.includes(moduleStr) || perms.some(p => selectedPermissions.includes(p));
  }, [activeModule, selectedPermissions]);

  return (
    <div className="p-4 space-y-4 dark:bg-slate-950 min-h-screen">
      <div className='flex justify-between items-center'>
        <h1 className="text-2xl font-bold text-slate-700 dark:text-white">
          {isEdit ? 'Edit Role and Privilege' : 'Add Roles and Privilege'}
        </h1>
        <Link to="/admin/roles" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white')}>
          <ChevronLeft className='mr-2 h-4 w-4' />Back
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">Role Code</label>
            <Input
              className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
              value={formData.roleCode}
              onChange={(e) => setFormData({ ...formData, roleCode: e.target.value })}
              placeholder="Enter Role Code"
              disabled
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">Role Name <span className="text-red-500">*</span></label>
            <Input
              className={cn("h-9 dark:bg-slate-800 dark:text-white", errors.roleName ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
              value={formData.roleName}
              onChange={(e) => {
                setFormData({ ...formData, roleName: e.target.value });
                if (errors.roleName) setErrors({ ...errors, roleName: '' });
              }}
              placeholder="Enter Role Name"
            />
            {errors.roleName && <p className="text-xs text-red-500">{errors.roleName}</p>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">Description <span className="text-red-500">*</span></label>
            <Input
              className={cn("h-9 dark:bg-slate-800 dark:text-white", errors.description ? "border-red-500 focus-visible:ring-red-500" : "dark:border-slate-700")}
              value={formData.description}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value });
                if (errors.description) setErrors({ ...errors, description: '' });
              }}
              placeholder="Enter Description"
            />
            {errors.description && <p className="text-xs text-red-500">{errors.description}</p>}
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">Role Group</label>
            <CustomSearchSelect
              options={[
                { label: 'Admin', value: 'admin' },
                { label: 'Sales Group', value: 'sales_group' },
                { label: 'Sales Support', value: 'sales_support' },
                { label: 'Others', value: 'others' }
              ]}
              value={formData.roleGroup}
              onChange={(val) => setFormData({ ...formData, roleGroup: val ?? '' })}
              placeholder="Select Group"
            />
          </div>
        </div>

        {/* Permissions Sidebar UI */}
        <div className="mt-8 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl shadow-sm">
          <div className="flex flex-col md:flex-row min-h-[500px]">
            {/* Sidebar */}
            <div className="w-full md:w-[240px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 flex flex-col">
              <div className="p-3 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-semibold text-sm text-slate-800 dark:text-slate-200">Modules</h2>
              </div>
              <div className="overflow-y-auto flex-1 p-1.5 space-y-0.5">
                {modules.map((module: any) => {
                  const moduleStr = module.name.toLowerCase().replace(/\s+/g, '');

                  const getAllPermissionsForModule = (mod: any) => {
                    let perms: string[] = [moduleStr];
                    (mod.children || []).forEach((child: any) => {
                      if (child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form') {
                        const action = (child.code || child.name).split('.').pop().toLowerCase();
                        perms.push(`${moduleStr}.${action}`);
                        perms.push(`${moduleStr}.all`);
                      } else {
                        const subModuleStr = child.name.toLowerCase().replace(/\s+/g, '');
                        perms.push(`${moduleStr}.${subModuleStr}`);
                        (child.children || []).forEach((formChild: any) => {
                          if (formChild.is_form || formChild.type === 'form' || formChild.menu_type === 'form' || formChild.menu_type === 'Form') {
                            const action = (formChild.code || formChild.name).split('.').pop().toLowerCase();
                            perms.push(`${moduleStr}.${subModuleStr}.${action}`);
                            perms.push(`${moduleStr}.${subModuleStr}.all`);
                          }
                        });
                      }
                    });
                    return perms;
                  };

                  const allPerms = getAllPermissionsForModule(module);
                  // Checked if any permission related to this module is selected
                  const isChecked = selectedPermissions.includes(moduleStr) || allPerms.some(p => selectedPermissions.includes(p));

                  return (
                    <div key={module.id} className="flex items-center gap-2.5 px-1 py-0.5">
                      <label className="relative flex items-center justify-center cursor-pointer group shrink-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            setActiveModuleId(module.id);
                            if (e.target.checked) {
                              setSelectedPermissions(prev => Array.from(new Set([...prev, ...allPerms])));
                            } else {
                              setSelectedPermissions(prev => prev.filter(p => !allPerms.includes(p) && p !== moduleStr));
                            }
                          }}
                          className="sr-only peer"
                        />
                        <div className={cn(
                          "w-[20px] h-[20px] rounded border-2 transition-all duration-300 flex items-center justify-center shadow-sm",
                          isChecked
                            ? "bg-red-500 border-red-500 dark:bg-red-500 dark:border-red-500"
                            : "bg-white border-slate-300 dark:bg-slate-800 dark:border-slate-600 group-hover:border-red-400 dark:group-hover:border-red-400"
                        )}>
                          <Check className={cn("w-3.5 h-3.5 text-white transition-transform duration-300", isChecked ? "scale-100 opacity-100" : "scale-50 opacity-0")} strokeWidth={4} />
                        </div>
                      </label>
                      <button
                        onClick={() => setActiveModuleId(module.id)}
                        className={cn(
                          "flex-1 text-left px-2.5 py-1.5 rounded-lg text-sm font-semibold tracking-tight transition-all duration-300 flex items-center justify-between",
                          activeModuleId === module.id
                            ? "bg-rose-500 text-white shadow-sm border-transparent"
                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent"
                        )}
                      >
                        <span className="truncate">{module.name}</span>
                        {activeModuleId === module.id && <ChevronLeft className="h-4 w-4 shrink-0 rotate-180" />}
                      </button>
                    </div>
                  );
                })}
                {modules.length === 0 && (
                  <div className="p-4 text-center text-sm text-slate-500">Loading modules...</div>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 flex flex-col bg-white/20 dark:bg-slate-950/20 w-full min-w-0">
              <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center bg-slate-50/30 dark:bg-slate-900/30">
                <div>
                  <h4 className="font-semibold text-slate-800 dark:text-white">
                    {activeModule?.name || 'Select a module'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Configure permissions for {activeModule?.name?.toLowerCase()} submodules.
                  </p>
                </div>
                {activeModule && (
                  <div className={cn("px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider", isModuleActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700")}>
                    {isModuleActive ? 'Active' : 'Inactive'}
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-x-auto p-4">
                {activeModule ? (() => {
                  const filteredSubmodules = (activeModule.children || []).filter((sm: any) => !sm.is_form && sm.type !== 'form' && sm.menu_type !== 'form' && sm.menu_type !== 'Form');
                  return (
                    <div className="space-y-4">
                      {filteredSubmodules.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {filteredSubmodules.map((submodule: any) => {
                            const p = 'View';
                            const getActionString = (action: string) => {
                              const lower = action.toLowerCase();
                              return lower === 'add' ? 'create' : lower;
                            };
                            const moduleStr = activeModule.name.toLowerCase().replace(/\s+/g, '');
                            const subModuleStr = submodule.name.toLowerCase().replace(/\s+/g, '');

                            const formNames = (submodule.children || [])
                              .filter((child: any) => child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form')
                              .map((child: any) => (child.code || child.name).split('.').pop().toLowerCase());

                            const isAvailable = formNames.includes(getActionString(p)) || formNames.includes(p.toLowerCase());
                            const permCode = `${moduleStr}.${subModuleStr}.${getActionString(p)}`;

                            const isChecked = isAvailable && selectedPermissions.includes(permCode);

                            return (
                              <div
                                key={submodule.id}
                                className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 shadow-sm transition-all duration-200"
                              >
                                <span className="font-semibold text-sm text-slate-700 dark:text-slate-300">
                                  {submodule.name}
                                </span>
                                <label className={cn("relative inline-flex items-center", isAvailable ? "cursor-pointer" : "cursor-not-allowed opacity-40")}>
                                  <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    disabled={!isAvailable}
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (!isAvailable) return;
                                      if (e.target.checked) {
                                        setSelectedPermissions(prev => {
                                          const newSet = new Set(prev);
                                          newSet.add(permCode);
                                          newSet.add(moduleStr);
                                          newSet.add(`${moduleStr}.${subModuleStr}`);
                                          return Array.from(newSet);
                                        });
                                      } else {
                                        setSelectedPermissions(prev => {
                                          return prev.filter(c => c !== permCode && c !== `${moduleStr}.${subModuleStr}.all`);
                                        });
                                      }
                                    }}
                                  />
                                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-rose-500"></div>
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        (() => {
                          const p = 'View';
                          const getActionString = (action: string) => {
                            const lower = action.toLowerCase();
                            return lower === 'add' ? 'create' : lower;
                          };
                          const moduleStr = activeModule.name.toLowerCase().replace(/\s+/g, '');

                          const formNames = (activeModule.children || [])
                            .filter((child: any) => child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form')
                            .map((child: any) => (child.code || child.name).split('.').pop().toLowerCase());

                          const isAvailable = formNames.includes(getActionString(p)) || formNames.includes(p.toLowerCase());
                          const permCode = `${moduleStr}.${getActionString(p)}`;

                          const isChecked = isAvailable && selectedPermissions.includes(permCode);

                          return (
                            <div className="max-w-md mx-auto">
                              <div
                                className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 shadow-sm transition-all duration-200"
                              >
                                <span className="font-semibold text-sm text-slate-700 dark:text-slate-300">
                                  Enable {activeModule.name} Module
                                </span>
                                <label className={cn("relative inline-flex items-center", isAvailable ? "cursor-pointer" : "cursor-not-allowed opacity-40")}>
                                  <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    disabled={!isAvailable}
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (!isAvailable) return;
                                      if (e.target.checked) {
                                        setSelectedPermissions(prev => {
                                          const newSet = new Set(prev);
                                          newSet.add(permCode);
                                          newSet.add(moduleStr);
                                          return Array.from(newSet);
                                        });
                                      } else {
                                        setSelectedPermissions(prev => {
                                          return prev.filter(c => c !== permCode && c !== `${moduleStr}.all`);
                                        });
                                      }
                                    }}
                                  />
                                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-rose-500"></div>
                                </label>
                              </div>
                            </div>
                          );
                        })()
                      )}
                    </div>
                  );
                })() : (
                  <div className="flex items-center justify-center h-full text-slate-400">
                    No module selected
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-4">
          <Link to="/admin/roles" className={cn(buttonVariants({ variant: 'outline' }), "rounded-sm p-4")}>
            Cancel
          </Link>
          <Button onClick={handleSave} className="bg-primary text-white rounded-sm p-4 hover:bg-primary-700">
            {isEdit ? 'Update' : 'Save'}
          </Button>
        </div>
      </div>
    </div>
  );
}