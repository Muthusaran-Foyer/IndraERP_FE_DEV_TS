import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  ArrowLeft,
  ChevronRight,
  Edit3,
  Printer,
  FileCode,
  Layers,
  Globe,
  Calendar,
  Sparkles,
  Copy,
  Check,
  Code2,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { printTemplateService } from '@/services/admin/printTemplateService';

export default function PrintTemplateOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'CONTENT'>('OVERVIEW');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const { data: rawData, isLoading, error } = useQuery({
    queryKey: ['printTemplateOverview', id],
    queryFn: () => printTemplateService.getPrintTemplateById(id!),
    enabled: !!id,
  });

  const template = useMemo(() => {
    if (!rawData) return null;
    const d = (rawData as any)?.data || rawData;
    return {
      id: d.id,
      templateCode: d.template_code || `TMPL-${d.id}`,
      templateName: d.template_name || 'Untitled Template',
      menuType: d.menu_type || 'General Form',
      language: d.language || 'English',
      description: d.description || 'No description provided.',
      headerTemplate: d.header_template || '',
      footerTemplate: d.footer_template || '',
      isActive: !d.deleted,
      createdDate: d.created_date ? new Date(d.created_date).toISOString().split('T')[0] : 'N/A',
      updatedDate: d.last_updated_date ? new Date(d.last_updated_date).toISOString().split('T')[0] : 'N/A',
      ipaddress: d.ipaddress || '-',
      machineName: d.machine_name || '-',
    };
  }, [rawData]);

  const handleCopy = (text: string, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopiedKey(null), 2000);
  };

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
          <div
            className="h-10 w-10 rounded-full border-4 border-t-transparent animate-spin"
            style={{ borderColor: `${primaryColor} transparent transparent transparent` }}
          />
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading print template details...</p>
        </div>
      </div>
    );
  }

  if (error || !template) {
    return (
      <div className="p-6 space-y-6 max-w-[1600px] mx-auto flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-4">
          <h2 className="text-xl font-bold text-slate-700 dark:text-slate-300">Template Not Found</h2>
          <Button onClick={() => navigate('/admin/print-template')} style={{ backgroundColor: primaryColor }}>
            Return to Print Templates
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
              onClick={() => navigate('/admin/print-template')}
            >
              Print Templates
            </span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-slate-900 dark:text-white font-semibold font-mono">{template.templateCode}</span>
          </div>

          <Button
            variant="outline"
            size="lg"
            onClick={() => navigate('/admin/print-template')}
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
                    Print Template
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100/50 dark:bg-slate-800/50 px-3 py-1 rounded-full">
                    Created: {template.createdDate}
                  </span>
                </div>

                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3 drop-shadow-sm mb-1.5 font-mono">
                  {template.templateCode}
                </h1>

                <div className="text-slate-500 dark:text-slate-400 text-sm space-y-0.5">
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-base">{template.templateName}</p>
                  <p className="text-xs text-slate-400">
                    Menu: <span className="text-slate-600 dark:text-slate-300 font-semibold">{template.menuType}</span> • Language: <span className="capitalize">{template.language}</span>
                  </p>
                </div>
              </div>

              {/* Status Stamp & Edit Button */}
              <div className="flex items-center gap-4 mt-4 md:mt-0">
                <div className="relative group">
                  <div
                    className={cn(
                      "inline-block uppercase tracking-[0.2em] border-2 border-double rounded-md px-3 py-1 font-bold text-sm shadow transition-transform duration-300 select-none group-hover:scale-105",
                      getStampStyle(template.isActive)
                    )}
                  >
                    {template.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </div>
                </div>

                <Button
                  size="lg"
                  onClick={() => navigate(`/admin/print-template/edit/${template.id}`)}
                  className="text-white shadow-lg gap-2 rounded-full px-6 transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Edit3 className="h-4 w-4" /> Edit Template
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
                <FileText className="h-4 w-4" />
                Overview
                {activeTab === 'OVERVIEW' && (
                  <motion.div
                    layoutId="tmpl-overview-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: primaryColor }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                )}
              </button>

              <button
                onClick={() => setActiveTab('CONTENT')}
                className={cn(
                  "pb-3 text-xs font-bold uppercase tracking-wider transition-all relative flex items-center gap-2 cursor-pointer",
                  activeTab === 'CONTENT'
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                )}
              >
                <Code2 className="h-4 w-4" />
                Template Content
                {activeTab === 'CONTENT' && (
                  <motion.div
                    layoutId="tmpl-overview-tab-indicator"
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

                    {/* Template Identity Card */}
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                          <Printer className="h-4 w-4" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Template Identity</h3>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Template Code</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono mt-0.5">{template.templateCode}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Template Name</p>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">{template.templateName}</p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Operational Description</p>
                          <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-1 leading-relaxed bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                            {template.description}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Engine & Configuration Card */}
                    <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-4">
                      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                          <Layers className="h-4 w-4" />
                        </div>
                        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">System & Configuration</h3>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Assigned Menu Item</p>
                          <span className="inline-block mt-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded text-xs text-slate-800 dark:text-slate-200 font-bold">
                            {template.menuType}
                          </span>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Render Language</p>
                          <div className="flex items-center gap-1.5 mt-1 text-sm font-medium text-slate-800 dark:text-slate-200 capitalize">
                            <Globe className="h-3.5 w-3.5 text-slate-400" />
                            {template.language}
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Created Date</p>
                          <div className="flex items-center gap-1.5 mt-1 text-xs font-medium text-slate-700 dark:text-slate-300 font-mono">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {template.createdDate}
                          </div>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Last Updated</p>
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-300 font-mono mt-1">
                            {template.updatedDate}
                          </p>
                        </div>
                      </div>
                    </div>

                  </div>
                </motion.div>
              )}

              {activeTab === 'CONTENT' && (
                <motion.div
                  key="content-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {/* Header Template */}
                  <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                          <FileCode className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Header Template Markup</h3>
                          <p className="text-[10px] text-slate-400">Rendered at the top of generated print output</p>
                        </div>
                      </div>

                      {template.headerTemplate && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(template.headerTemplate, 'header')}
                          className="h-8 text-xs gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {copiedKey === 'header' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedKey === 'header' ? 'Copied' : 'Copy'}
                        </Button>
                      )}
                    </div>

                    {template.headerTemplate ? (
                      <pre className="p-4 bg-slate-900 text-slate-100 dark:bg-slate-950 rounded-lg text-xs font-mono overflow-x-auto border border-slate-800 leading-relaxed max-h-[300px]">
                        {template.headerTemplate}
                      </pre>
                    ) : (
                      <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                        No header template content specified for this template.
                      </div>
                    )}
                  </div>

                  {/* Footer Template */}
                  <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md rounded-xl p-5 border border-slate-200/60 dark:border-slate-800/60 shadow-sm space-y-3">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400">
                          <Code2 className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-slate-800 dark:text-slate-200">Footer Template Markup</h3>
                          <p className="text-[10px] text-slate-400">Rendered at the bottom of generated print output</p>
                        </div>
                      </div>

                      {template.footerTemplate && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopy(template.footerTemplate, 'footer')}
                          className="h-8 text-xs gap-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {copiedKey === 'footer' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedKey === 'footer' ? 'Copied' : 'Copy'}
                        </Button>
                      )}
                    </div>

                    {template.footerTemplate ? (
                      <pre className="p-4 bg-slate-900 text-slate-100 dark:bg-slate-950 rounded-lg text-xs font-mono overflow-x-auto border border-slate-800 leading-relaxed max-h-[300px]">
                        {template.footerTemplate}
                      </pre>
                    ) : (
                      <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                        No footer template content specified for this template.
                      </div>
                    )}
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
