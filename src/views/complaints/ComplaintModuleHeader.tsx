import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  ListFilter, 
  PlusCircle, 
  AlertTriangle,
  ArrowLeft
} from 'lucide-react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';

interface ComplaintModuleHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  showTabs?: boolean;
  actions?: React.ReactNode;
}

export const ComplaintModuleHeader: React.FC<ComplaintModuleHeaderProps> = ({
  title = 'Complaints Management',
  subtitle,
  showBack = false,
  showTabs = true,
  actions,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { primaryColor } = useStore();

  const currentPath = location.pathname;

  const tabs = [
    {
      id: 'dashboard',
      label: 'Analytics Dashboard',
      icon: LayoutDashboard,
      path: '/complaints/dashboard',
      isActive: currentPath === '/complaints/dashboard' || currentPath === '/complaints',
    },
    {
      id: 'list',
      label: 'Complaints Register',
      icon: ListFilter,
      path: '/complaints/list',
      isActive: currentPath === '/complaints/list',
    },
    {
      id: 'create',
      label: 'Register Complaint',
      icon: PlusCircle,
      path: '/complaints/create',
      isActive: currentPath === '/complaints/create',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink 
              onClick={() => navigate('/dashboard')}
              className="cursor-pointer text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              Home
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink 
              onClick={() => navigate('/complaints/dashboard')}
              className="cursor-pointer text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
            >
              Complaints
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-semibold text-slate-900 dark:text-slate-100">
              {tabs.find(t => t.isActive)?.label || title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Main Header Card with Glassmorphic Accent */}
      <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs backdrop-blur-md">
        {/* Soft background ambient gradient glow */}
        <div 
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-10 pointer-events-none transition-all duration-500"
          style={{ backgroundColor: primaryColor }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Title Area */}
          <div className="flex items-start sm:items-center gap-3.5">
            {showBack && (
              <button
                onClick={() => navigate(-1)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition-colors"
                title="Go Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div 
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
              style={{ 
                backgroundColor: `${primaryColor}15`, 
                color: primaryColor,
                border: `1px solid ${primaryColor}30` 
              }}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {title}
                </h1>
                <span 
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold"
                  style={{ 
                    backgroundColor: `${primaryColor}15`, 
                    color: primaryColor,
                    border: `1px solid ${primaryColor}25`
                  }}
                >
                  <span className="w-1.5 h-1.5 rounded-full animate-ping" style={{ backgroundColor: primaryColor }} />
                  Live Quality Telemetry
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {subtitle || 'Manage, investigate, and analyze supplier & customer quality disputes across Trading and Store.'}
              </p>
            </div>
          </div>

          {/* Module Tab Switcher & Action Buttons */}
          {(showTabs || actions) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Segmented Tab Pill Control */}
              {showTabs && (
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 shadow-inner">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = tab.isActive;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => navigate(tab.path)}
                        className={cn(
                          'relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer',
                          active
                            ? 'text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        )}
                        style={active ? { backgroundColor: primaryColor } : undefined}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Custom page-level action buttons (e.g. Filter, Export) */}
              {actions && (
                <div className="flex items-center gap-2 shrink-0">
                  {actions}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
