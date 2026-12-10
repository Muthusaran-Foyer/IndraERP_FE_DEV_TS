import { ChevronLeft, Ship, Globe, FileText, Calendar, User, ExternalLink, Pencil, Copy } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useParams } from 'react-router-dom';
import { forwarderTrackContainerService } from '@/services/config/forwarderTrackContainerService';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink,
} from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';

export default function ForwarderTrackContainerOverviewPage() {
  const { id } = useParams();
  const { primaryColor } = useStore();

  const { data: forwarder, isLoading: loading } = useQuery({
    queryKey: ['forwarderTrackContainer', id],
    queryFn: () => forwarderTrackContainerService.getForwarderById(id!),
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const handleCopyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success('Tracking URL copied to clipboard');
  };

  const getPersonName = (person: any) => {
    if (!person) return '-';
    if (typeof person === 'object') {
      return (
        person.display_name ||
        person.username ||
        `${person.first_name || ''} ${person.last_name || ''}`.trim() ||
        String(person.id || '-')
      );
    }
    return String(person);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return isNaN(d.getTime())
      ? dateStr
      : d.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  };

  if (loading || !forwarder) {
    return (
      <div className="flex h-[75vh] items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-500" />
          <p className="text-slate-500 dark:text-slate-400 font-medium text-sm animate-pulse">
            Loading forwarder profile...
          </p>
        </div>
      </div>
    );
  }

  const isActive = forwarder.status !== false;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1400px] mx-auto p-2 space-y-6 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/sales-org">Config</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/forwarder-track-container">Forwarder Tracker</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">
            {forwarder.forwarder_name}
          </BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Ship className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  {forwarder.forwarder_name}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                  {isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1">
                Forwarder Code: {forwarder.forwarder_code || `FWD-${forwarder.id}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end lg:self-center">
            <Link
              to="/config/forwarder-track-container"
              className="gap-1.5 h-9 px-3.5 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Back to List
            </Link>
            <Link
              to={`/config/forwarder-track-container/edit/${forwarder.id}`}
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center transition-all active:scale-95"
              style={{ backgroundColor: primaryColor }}
            >
              <Pencil className="w-3.5 h-3.5" /> Edit Profile
            </Link>
          </div>
        </div>
      </div>

      {/* Main Details Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Carrier Information */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
            <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Ship className="w-4 h-4" /> Carrier Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Forwarder Name
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {forwarder.forwarder_name}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Forwarder Code
                </p>
                <p className="text-base font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {forwarder.forwarder_code || '-'}
                </p>
              </div>
            </div>

            {/* Tracking URL Card */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-indigo-500" />
                Container Tracking URL
              </p>
              {forwarder.tracking_url ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-800 dark:text-slate-200 break-all">
                    {forwarder.tracking_url}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(forwarder.tracking_url!)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 flex items-center gap-1 transition-colors"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                    <a
                      href={forwarder.tracking_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      Open Link <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 italic">
                  No tracking URL configured for this carrier.
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-500" />
                Description / Remarks
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {forwarder.description || (
                  <span className="text-slate-400 italic">No description provided.</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Audit & Metadata Card */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
            <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Audit Information
            </h2>

            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="h-3 w-3" /> Created By
                </p>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {getPersonName(forwarder.created_by)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-3 w-3" /> Created Date
                </p>
                <p className="text-sm font-mono font-medium text-slate-800 dark:text-slate-200">
                  {formatDate(forwarder.created_date)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="h-3 w-3" /> Last Updated By
                </p>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {getPersonName(forwarder.last_updated_by)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-3 w-3" /> Last Updated Date
                </p>
                <p className="text-sm font-mono font-medium text-slate-800 dark:text-slate-200">
                  {formatDate(forwarder.last_updated_date)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
