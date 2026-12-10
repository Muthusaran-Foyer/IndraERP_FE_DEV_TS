import React, { useMemo, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChevronRight,
  Shield,
  Fingerprint,
  Activity,
  KeyRound,
  Workflow,
  Sparkles,
  Check,
  Edit3,
  Layers,
  Lock
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { rolesService } from '@/services/admin/rolesService';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';

const permissionOptions = ['All', 'Add', 'Edit', 'Delete', 'View', 'Import', 'Export'];

export default function RolesPrivilegesOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'MATRIX'>('OVERVIEW');
  const [activeModuleId, setActiveModuleId] = useState<number | null>(null);

  const { data: response, isLoading } = useQuery({
    queryKey: ['role', id],
    queryFn: () => rolesService.getRoleById(id!),
    enabled: !!id
  });

  const { data: menuTreeResponse } = useQuery({
    queryKey: ['menuTree'],
    queryFn: () => rolesService.getMenuTree(),
  });

  const { data: permissionsResponse } = useQuery({
    queryKey: ['rolePermissions', id],
    queryFn: () => rolesService.getRolePermissions(id!),
    enabled: !!id
  });

  const selectedPermissions = useMemo(() => {
    const raw = permissionsResponse?.data?.data || permissionsResponse?.data || [];
    if (Array.isArray(raw)) {
      if (raw[0] && typeof raw[0] === 'object' && raw[0].permission_code) {
        return raw.map((r: any) => r.permission_code);
      }
      if (raw[0] && typeof raw[0] === 'string') {
        return raw;
      }
      return raw.map((r: any) => r.permission_codes || r.permission_code).flat().filter(Boolean);
    }
    if (raw && Array.isArray(raw.permission_codes)) {
      return raw.permission_codes;
    }
    return [];
  }, [permissionsResponse]);

  const roleData = response?.data || response;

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

  const roleCode = roleData?.code || roleData?.role_code || (id ? `ROLE-${id}` : 'ROLE');
  const roleName = roleData?.name || roleData?.role_name || 'System Role';
  const roleGroup = roleData?.role_group || 'Administrator';
  const roleDescription = roleData?.description || roleData?.role_description || 'Standard access privileges applied across system modules.';

  if (isLoading || !roleData) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-4">
          <div
            className="h-10 w-10 rounded-full border-4 border-t-transparent animate-spin"
            style={{ borderColor: `${primaryColor} transparent transparent transparent` }}
          />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading role details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative p-2 overflow-hidden flex flex-col text-left">
      <div className="space-y-6 max-w-[1600px] mx-auto w-full animate-in fade-in slide-in-from-bottom-8 duration-700 relative z-10">

        {/* Top Back / Breadcrumb Row */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span
              className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer font-medium"
              onClick={() => navigate('/admin/roles')}
            >
              Roles & Privileges
            </span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-900 dark:text-white font-semibold font-mono">{roleCode}</span>
          </div>

          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/admin/roles')}
            className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to list
          </Button>
        </div>

        {/* Main Glassmorphic Card Container */}
        <Card className="mt-0 overflow-hidden bg-white/60 dark:bg-slate-950/60 backdrop-blur-2xl border border-white/60 dark:border-slate-800/50 dark:shadow-[0_8px_30px_rgb(0,0,0,0.2)] rounded-[1rem] transition-all duration-500">

          {/* Header Section inside Card */}
          <div className="p-4 md:p-6 border-b border-white/50 dark:border-slate-800/50 relative bg-gradient-to-br from-white/40 via-transparent to-primary/5 dark:from-slate-900/40">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pr-4">
              <div>
                <div className="flex items-center gap-3 mb-2.5">
                  <span
                    className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md"
                    style={{ color: primaryColor }}
                  >
                    Security Profile
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full capitalize">
                    Group: {roleGroup}
                  </span>
                </div>

                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-1.5 font-mono">
                  {roleCode}
                </h1>

                <div className="text-slate-500 dark:text-slate-400 text-sm space-y-0.5">
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-base flex items-center gap-2">
                    {roleName}
                    <Sparkles className="h-4 w-4 text-amber-500" />
                  </p>
                  <p className="text-xs text-slate-400">
                    Active Module Permissions: <span className="font-semibold text-slate-700 dark:text-slate-300">{modules.length} Modules</span>
                  </p>
                </div>
              </div>

              {/* Status Stamp & Edit Button */}
              <div className="flex items-center gap-4 mt-4 md:mt-0">
                <div className="relative group">
                  <div
                    className={cn(
                      "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105",
                      "border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-6deg]"
                    )}
                  >
                    CONFIGURED
                  </div>
                </div>

                <Button
                  size="lg"
                  onClick={() => navigate(`/admin/roles/edit/${id}`)}
                  className="text-white shadow-lg gap-2 rounded-full px-6 transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Edit3 className="h-4 w-4" /> Edit Role
                </Button>
              </div>
            </div>

            {/* Floating Navigation Tabs */}
            <div className="flex items-center gap-8 mt-8 border-b border-slate-200/60 dark:border-slate-800">
              <button
                onClick={() => setActiveTab('OVERVIEW')}
                className={cn(
                  "pb-3 text-xs font-bold uppercase tracking-wider transition-all relative flex items-center gap-2 cursor-pointer",
                  activeTab === 'OVERVIEW'
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
              >
                <Shield className="h-4 w-4" />
                Overview
                {activeTab === 'OVERVIEW' && (
                  <motion.div
                    layoutId="role-overview-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: primaryColor }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </button>

              <button
                onClick={() => setActiveTab('MATRIX')}
                className={cn(
                  "pb-3 text-xs font-bold uppercase tracking-wider transition-all relative flex items-center gap-2 cursor-pointer",
                  activeTab === 'MATRIX'
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
              >
                <KeyRound className="h-4 w-4" />
                Security Matrix
                {activeTab === 'MATRIX' && (
                  <motion.div
                    layoutId="role-overview-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: primaryColor }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </button>
            </div>
          </div>

          {/* Tab Content Section */}
          <div className="p-4 md:p-6 bg-slate-50/50 dark:bg-slate-950/20">
            <AnimatePresence mode="wait">
              {activeTab === 'OVERVIEW' && (
                <motion.div
                  key="overview-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                    {/* Role Digital Identity Card */}
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                          <Fingerprint className="h-4 w-4" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Digital Identity</h3>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Role Identifier Code</p>
                          <p className="text-base font-bold text-slate-900 dark:text-white font-mono mt-0.5">{roleCode}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Display Name</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">{roleName}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Operational Description</p>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                            {roleDescription}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Access Profile & Level Card */}
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                          <Activity className="h-4 w-4" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Access Level & Scope</h3>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Hierarchy Group</p>
                          <span className="inline-block mt-1 px-3 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40 capitalize">
                            {roleGroup}
                          </span>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Permissions Enforced</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Lock className="h-4 w-4 text-slate-400" />
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                              {selectedPermissions.length} Granular Permissions Assigned
                            </span>
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">System Modules Integrated</p>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1">
                            {modules.length} registered system modules are accessible for privilege verification.
                          </p>
                        </div>
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

              {activeTab === 'MATRIX' && (
                <motion.div
                  key="matrix-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl border border-slate-200/60 dark:border-slate-800/60 shadow-sm overflow-hidden"
                >
                  {/* Top Bar for Matrix */}
                  <div className="p-4 border-b border-slate-200/50 dark:border-slate-800/50 bg-slate-50/50 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-md">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight">Security Matrix</h2>
                        <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Module Level Permissions</p>
                      </div>
                    </div>
                    <div className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{modules.length} Modules Available</span>
                    </div>
                  </div>

                  {/* Modules Sidebar + Matrix Table */}
                  <div className="flex flex-col md:flex-row min-h-[500px]">
                    {/* Sidebar */}
                    <div className="w-full md:w-[240px] shrink-0 border-r border-slate-200/50 dark:border-slate-800/50 bg-white/50 dark:bg-slate-900/30 flex flex-col">
                      <div className="p-3 border-b border-slate-200/50 dark:border-slate-800/50">
                        <h2 className="font-semibold text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">Modules</h2>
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
                          const isChecked = selectedPermissions.includes(moduleStr) || allPerms.some((p: string) => selectedPermissions.includes(p));

                          return (
                            <div key={module.id} className="flex items-center gap-1.5 px-0 py-0.5">
                              <div className="relative flex items-center justify-center shrink-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled
                                  className="sr-only peer"
                                />
                                <div className={cn(
                                  "w-[20px] h-[20px] rounded border-2 flex items-center justify-center shadow-sm",
                                  isChecked
                                    ? "bg-red-500 border-red-500 opacity-80"
                                    : "bg-slate-50 border-slate-200 opacity-60 dark:bg-slate-800 dark:border-slate-700"
                                )}>
                                  <Check className={cn("w-3.5 h-3.5 text-white transition-transform duration-300", isChecked ? "scale-100 opacity-100" : "scale-50 opacity-0")} strokeWidth={4} />
                                </div>
                              </div>
                              <button
                                onClick={() => setActiveModuleId(module.id)}
                                className={cn(
                                  "flex-1 text-left px-2.5 py-1.5 rounded-lg text-sm font-semibold tracking-tight transition-all duration-300 flex items-center justify-between cursor-pointer",
                                  activeModuleId === module.id
                                    ? "bg-rose-500 text-white shadow-sm border-transparent"
                                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent"
                                )}
                              >
                                <span className="truncate">{module.name}</span>
                                {activeModuleId === module.id && <ChevronRight className="h-4 w-4 shrink-0" />}
                              </button>
                            </div>
                          );
                        })}
                        {modules.length === 0 && (
                          <div className="p-4 text-center text-xs font-medium text-slate-400 animate-pulse">Loading modules...</div>
                        )}
                      </div>
                    </div>

                    {/* Content Area */}
                    <div className="flex-1 flex flex-col bg-white/40 dark:bg-slate-950/40 relative w-full min-w-0">
                      <div className="p-3 border-b border-slate-200/50 dark:border-slate-800/50 flex justify-between items-center bg-slate-50/20 dark:bg-slate-900/20">
                        <div>
                          <h4 className="font-bold text-[15px] text-slate-800 dark:text-white flex items-center gap-2">
                            <Workflow className="h-4 w-4 text-indigo-500" />
                            {activeModule?.name || 'Select a module'}
                          </h4>
                          <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                            View mode only. Modify access in the roles edit page.
                          </p>
                        </div>
                        {activeModule && (
                          <div className={cn("px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider", (selectedPermissions.length > 0) ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700")}>
                            {(selectedPermissions.length > 0) ? 'Active' : 'Inactive'}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 overflow-x-auto p-4">
                        {activeModule ? (() => {
                          const filteredSubmodules = (activeModule.children || []).filter((sm: any) => !sm.is_form && sm.type !== 'form' && sm.menu_type !== 'form' && sm.menu_type !== 'Form');
                          return (
                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                              <table className="w-full text-sm text-left">
                                <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                  <tr>
                                    <th className="px-5 py-3 font-bold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-widest">Submodule</th>
                                    {permissionOptions.map(p => (
                                      <th key={p} className="px-3 py-3 font-bold text-center text-slate-500 dark:text-slate-400 text-[10px] uppercase tracking-widest">{p}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                  {filteredSubmodules.length > 0 ? (
                                    filteredSubmodules.map((submodule: any) => (
                                      <tr key={submodule.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                        <td className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-200 text-[13px] tracking-tight">
                                          {submodule.name}
                                        </td>
                                        {permissionOptions.map(p => {
                                          const getActionString = (action: string) => {
                                            const lower = action.toLowerCase();
                                            return lower === 'add' ? 'create' : lower;
                                          };
                                          const moduleStr = activeModule.name.toLowerCase().replace(/\s+/g, '');
                                          const subModuleStr = submodule.name.toLowerCase().replace(/\s+/g, '');

                                          const formNames = (submodule.children || [])
                                            .filter((child: any) => child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form')
                                            .map((child: any) => (child.code || child.name).split('.').pop().toLowerCase());

                                          const isAvailable = p === 'All' ? formNames.length > 0 : (formNames.includes(getActionString(p)) || formNames.includes(p.toLowerCase()));

                                          let permCode = `${moduleStr}.${subModuleStr}.${getActionString(p)}`;

                                          if (p === 'All') {
                                            permCode = `${moduleStr}.${subModuleStr}.all`;
                                          }

                                          const hasPermission = isAvailable && selectedPermissions.includes(permCode);
                                          return (
                                            <td key={p} className="px-3 py-3 text-center">
                                              <div className={cn("inline-flex relative items-center", isAvailable ? "opacity-100" : "opacity-30")}>
                                                <div className={cn(
                                                  "w-8 h-4 rounded-full border relative overflow-hidden transition-all duration-300",
                                                  hasPermission
                                                    ? "bg-primary border-primary/20 dark:border-primary/20"
                                                    : "bg-slate-200 dark:bg-slate-700/50 border-slate-300 dark:border-slate-600"
                                                )}>
                                                  <div className={cn(
                                                    "absolute top-[1px] rounded-full h-3 w-3 transition-all duration-300",
                                                    hasPermission
                                                      ? "right-[1px] bg-white border border-primary/30 shadow-sm"
                                                      : "left-[1px] bg-white dark:bg-slate-400 border border-slate-300 dark:border-slate-500"
                                                  )}></div>
                                                </div>
                                              </div>
                                            </td>
                                          );
                                        })}
                                      </tr>
                                    ))
                                  ) : (
                                    <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                                      <td className="px-5 py-3.5 font-bold text-slate-700 dark:text-slate-200 text-[13px] tracking-tight">
                                        {activeModule.name}
                                      </td>
                                      {permissionOptions.map(p => {
                                        const getActionString = (action: string) => {
                                          const lower = action.toLowerCase();
                                          return lower === 'add' ? 'create' : lower;
                                        };
                                        const moduleStr = activeModule.name.toLowerCase().replace(/\s+/g, '');

                                        const formNames = (activeModule.children || [])
                                          .filter((child: any) => child.is_form || child.type === 'form' || child.menu_type === 'form' || child.menu_type === 'Form')
                                          .map((child: any) => (child.code || child.name).split('.').pop().toLowerCase());

                                        const isAvailable = p === 'All' ? formNames.length > 0 : (formNames.includes(getActionString(p)) || formNames.includes(p.toLowerCase()));

                                        let permCode = `${moduleStr}.${getActionString(p)}`;

                                        if (p === 'All') {
                                          permCode = `${moduleStr}.all`;
                                        }

                                        const hasPermission = isAvailable && selectedPermissions.includes(permCode);
                                        return (
                                          <td key={p} className="px-3 py-3 text-center">
                                            <div className={cn("inline-flex relative items-center", isAvailable ? "opacity-100" : "opacity-30")}>
                                              <div className={cn(
                                                "w-8 h-4 rounded-full border relative overflow-hidden transition-all duration-300",
                                                hasPermission
                                                  ? "bg-primary border-primary/20 dark:border-primary/20"
                                                  : "bg-slate-200 dark:bg-slate-700/50 border-slate-300 dark:border-slate-600"
                                              )}>
                                                <div className={cn(
                                                  "absolute top-[1px] rounded-full h-3 w-3 transition-all duration-300",
                                                  hasPermission
                                                    ? "right-[1px] bg-white border border-primary/30 shadow-sm"
                                                    : "left-[1px] bg-white dark:bg-slate-400 border border-slate-300 dark:border-slate-500"
                                                )}></div>
                                              </div>
                                            </div>
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          );
                        })() : (
                          <div className="flex items-center justify-center h-full text-slate-400 text-sm font-medium">
                            No module selected
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </div>
  );
}
