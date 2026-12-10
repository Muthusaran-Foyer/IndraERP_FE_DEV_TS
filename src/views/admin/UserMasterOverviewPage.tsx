import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  Shield,
  MapPin,
  Lock,
  Calendar,
  CheckCircle2,
  XCircle,
  Edit3,
  ChevronRight,
  Server,
  Layers,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { userService } from '@/services/admin/userService';

export default function UserMasterOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'PERMISSIONS'>('OVERVIEW');

  const { data: rawData, isLoading } = useQuery({
    queryKey: ['userMasterOverview', id],
    queryFn: () => userService.getUserById(id!),
    enabled: !!id,
  });

  const user = useMemo(() => {
    if (!rawData) return null;
    const d = (rawData as any)?.data || rawData;
    return {
      id: d.id,
      userCode: d.user_code || d.code || `USR-${d.id}`,
      username: d.username || 'N/A',
      displayName: d.display_name || d.username || 'N/A',
      firstName: d.first_name || '-',
      lastName: d.last_name || '-',
      email: d.email || '-',
      phone: d.user_phone || '-',
      mobile: d.user_mobile || '-',
      fax: d.user_fax || '-',
      role: d.designation || d.role_detail?.name || (typeof d.role === 'string' ? d.role : 'Staff'),
      roleId: d.role || d.role_detail?.id,
      isActive: d.is_active !== false,
      macAuth: Boolean(d.mac_authentication),
      noPrice: Boolean(d.no_price),
      appMode: d.user_appmode || 'System Default',
      theme: d.user_theme || 'Default',
      street: d.user_street || d.street || '-',
      city: d.user_city || d.city || '-',
      state: d.user_state || d.state || '-',
      zip: d.user_zip || d.zip || '-',
      country: d.user_country || d.country || '-',
      createdAt: d.date_joined || d.created_at ? new Date(d.date_joined || d.created_at).toISOString().split('T')[0] : 'N/A',
    };
  }, [rawData]);

  const getStampStyle = (isActive: boolean) => {
    if (isActive) {
      return 'border-emerald-500/80 text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rotate-[-6deg]';
    }
    return 'border-rose-500/80 text-rose-600 bg-rose-50/50 dark:bg-rose-950/20 rotate-[-6deg]';
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto flex items-center justify-center min-h-[500px]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 rounded-full border-4 border-t-transparent animate-spin" style={{ borderColor: `${primaryColor} transparent transparent transparent` }} />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading user details...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-700 dark:text-slate-300">User Not Found</h2>
          <Button onClick={() => navigate('/admin/user-master')} style={{ backgroundColor: primaryColor }}>
            Return to Users
          </Button>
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
              onClick={() => navigate('/admin/user-master')}
            >
              User Master
            </span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-900 dark:text-white font-semibold font-mono">{user.userCode}</span>
          </div>

          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/admin/user-master')}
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
                  <span className="text-[10px] uppercase tracking-[0.2em] font-bold px-3 py-1 bg-white/80 dark:bg-slate-800/80 rounded-full shadow-sm border border-slate-100 dark:border-slate-700 backdrop-blur-md" style={{ color: primaryColor }}>
                    User Profile
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">
                    Created: {user.createdAt}
                  </span>
                </div>

                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-1.5 font-mono">
                  {user.userCode}
                </h1>

                <div className="text-slate-500 dark:text-slate-400 text-sm space-y-0.5">
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-base">{user.displayName}</p>
                  <p className="text-xs text-slate-400">{user.email} • {user.role}</p>
                </div>
              </div>

              {/* Status Stamp & Edit Button */}
              <div className="flex items-center gap-4 mt-4 md:mt-0">
                <div className="relative group">
                  <div className={cn(
                    "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105",
                    getStampStyle(user.isActive)
                  )}>
                    {user.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </div>
                </div>

                <Button
                  size="lg"
                  onClick={() => navigate(`/admin/user-master/edit/${user.id}`)}
                  className="text-white shadow-lg gap-2 rounded-full px-6 transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Edit3 className="h-4 w-4" /> Edit User
                </Button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-6 mt-4 border-t border-slate-100 dark:border-slate-800/80 pt-4">
              {(['OVERVIEW', 'PERMISSIONS'] as const).map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "pb-2 text-sm font-semibold tracking-wider relative transition-colors duration-200 cursor-pointer uppercase",
                      isActive ? "text-slate-900 dark:text-white" : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                    )}
                  >
                    {tab === 'OVERVIEW' ? 'Overview Details' : 'Role & Access'}
                    {isActive && (
                      <motion.div
                        layoutId="activeUserTab"
                        className="absolute bottom-0 left-0 right-0 h-0.5"
                        style={{ backgroundColor: primaryColor }}
                        transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Content Panel */}
          <div className="p-4 md:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'OVERVIEW' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Account Identity Card */}
                    <div className="lg:col-span-1 space-y-6">
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-4">
                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold text-sm">
                          <User className="w-4 h-4" style={{ color: primaryColor }} />
                          Account Identity
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">User Code</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{user.userCode}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Username</span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">{user.username}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Display Name</span>
                            <span className="font-bold text-slate-900 dark:text-white uppercase">{user.displayName}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">First Name</span>
                              <span className="text-slate-700 dark:text-slate-300">{user.firstName}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Last Name</span>
                              <span className="text-slate-700 dark:text-slate-300">{user.lastName}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Interface Preferences */}
                      <div className="bg-slate-50/50 dark:bg-slate-900/30 rounded-xl p-5 border border-slate-100 dark:border-slate-800/60 space-y-3">
                        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold text-sm">
                          <Sparkles className="w-4 h-4" style={{ color: primaryColor }} />
                          UI Preferences
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">App Mode</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 capitalize">{user.appMode}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Theme Color</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="w-3.5 h-3.5 rounded-full border border-slate-200" style={{ backgroundColor: user.theme.startsWith('#') ? user.theme : primaryColor }} />
                              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{user.theme}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Columns: Contact & Location */}
                    <div className="lg:col-span-2 space-y-6">
                      {/* Contact Card */}
                      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm pb-2 border-b border-slate-100 dark:border-slate-800">
                          <Phone className="w-4 h-4" style={{ color: primaryColor }} />
                          Contact Channels
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Email Address</span>
                            <span className="font-mono font-medium text-slate-900 dark:text-white break-all">{user.email}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Primary Phone</span>
                            <span className="font-mono font-medium text-slate-900 dark:text-white">{user.phone}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Mobile Number</span>
                            <span className="font-mono font-medium text-slate-900 dark:text-white">{user.mobile}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Fax Number</span>
                            <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{user.fax}</span>
                          </div>
                        </div>
                      </div>

                      {/* Location Card */}
                      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm pb-2 border-b border-slate-100 dark:border-slate-800">
                          <MapPin className="w-4 h-4" style={{ color: primaryColor }} />
                          Address & Location
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                          <div className="sm:col-span-2">
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Street Address</span>
                            <span className="text-slate-800 dark:text-slate-200">{user.street}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">City</span>
                            <span className="text-slate-800 dark:text-slate-200">{user.city}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">State / Province</span>
                            <span className="text-slate-800 dark:text-slate-200">{user.state}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Postal Code</span>
                            <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{user.zip}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-0.5">Country</span>
                            <span className="text-slate-800 dark:text-slate-200 font-semibold">{user.country}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Permissions & Security Tab */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                      <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm pb-2 border-b border-slate-100 dark:border-slate-800">
                        <Shield className="w-4 h-4" style={{ color: primaryColor }} />
                        Assigned Role & Privileges
                      </div>
                      <div className="space-y-4 text-xs">
                        <div>
                          <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-1">Assigned Security Role</span>
                          <span className="inline-block px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-bold text-sm">
                            {user.role}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 uppercase tracking-wider text-[10px] font-bold block mb-1">Status</span>
                          <span className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold",
                            user.isActive ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400" : "bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400"
                          )}>
                            {user.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                            {user.isActive ? "Active Account" : "Suspended / Inactive"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                      <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200 font-bold text-sm pb-2 border-b border-slate-100 dark:border-slate-800">
                        <Lock className="w-4 h-4" style={{ color: primaryColor }} />
                        Security Flags
                      </div>
                      <div className="space-y-3 text-xs">
                        <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block">MAC Authentication</span>
                            <span className="text-[11px] text-slate-400">Restricts login to registered machine physical addresses</span>
                          </div>
                          <span className={cn("px-2 py-0.5 rounded text-[11px] font-bold uppercase", user.macAuth ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300")}>
                            {user.macAuth ? "Enabled" : "Disabled"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block">No Price Flag</span>
                            <span className="text-[11px] text-slate-400">Hides unit prices and financial amounts across transaction screens</span>
                          </div>
                          <span className={cn("px-2 py-0.5 rounded text-[11px] font-bold uppercase", user.noPrice ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300")}>
                            {user.noPrice ? "Restricted" : "Unrestricted"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </div>
  );
}
