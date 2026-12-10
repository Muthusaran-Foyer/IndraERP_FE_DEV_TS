import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery } from '@tanstack/react-query';
import { reminderService } from '@/services/config/reminderService';
import { format } from 'date-fns';
import { Bell, Calendar, Clock, Activity, Target, AlignLeft, Info, CheckCircle2, ArrowRight, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';

interface ReminderOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  reminderId: string | number | null;
}

export function ReminderOverviewModal({ isOpen, onClose, reminderId }: ReminderOverviewModalProps) {
  const { primaryColor } = useStore();

  const { data, isLoading } = useQuery({
    queryKey: ['reminderOverview', reminderId],
    queryFn: () => reminderService.getReminderById(reminderId!),
    enabled: !!reminderId && isOpen,
  });

  const reminder = data?.data || data;

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return format(new Date(dateString), 'dd MMM yyyy hh:mm a');
    } catch {
      return dateString;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'COMPLETED': return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20';
      case 'PENDING': return 'bg-amber-500/10 text-amber-600 border-amber-500/20';
      case 'CANCELLED': return 'bg-rose-500/10 text-rose-600 border-rose-500/20';
      default: return 'bg-slate-500/10 text-slate-600 border-slate-500/20';
    }
  };

  const renderAuditDetails = (details: any) => {
    if (!details || typeof details !== 'object') return null;

    return (
      <div className="mt-2 space-y-1.5 p-2.5 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/60">
        {Object.entries(details).map(([key, value]: [string, any]) => {
          const displayKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

          const formatValue = (v: any) => {
            if (typeof v === 'object') return JSON.stringify(v);
            const strVal = String(v);
            // Quick check for ISO date format (e.g., 2026-08-21T14:06:00+00:00 or ...Z)
            const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
            if (isoRegex.test(strVal)) {
              return formatDate(strVal);
            }
            return strVal;
          };

          if (value && typeof value === 'object' && 'old' in value && 'new' in value) {
            return (
              <div key={key} className="flex flex-col sm:flex-row sm:items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-slate-600 dark:text-slate-300 min-w-[100px]">{displayKey}:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 line-through decoration-rose-300">
                    {formatValue(value.old || 'None')}
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-400" />
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 font-medium">
                    {formatValue(value.new || 'None')}
                  </span>
                </div>
              </div>
            );
          }

          if (key.toLowerCase().includes('reason')) {
            const isMeaningless = !value || value === '-' || value === 'None' || value === 'null';
            return (
              <div key={key} className="flex flex-col sm:flex-row sm:items-start gap-1.5 text-[11px] mt-1 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                <span className="font-semibold text-slate-700 dark:text-slate-300 min-w-[100px]">{displayKey}:</span>
                {isMeaningless ? (
                  <span className="text-slate-400 dark:text-slate-500 italic">No cancellation reason specified</span>
                ) : (
                  <span className="text-slate-700 dark:text-slate-200 font-medium bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 px-2 py-0.5 rounded break-words">
                    {formatValue(value)}
                  </span>
                )}
              </div>
            );
          }

          return (
            <div key={key} className="flex flex-col sm:flex-row sm:items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-300 min-w-[100px]">{displayKey}:</span>
              <span className="text-slate-600 dark:text-slate-400 break-all bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-100 dark:border-slate-800">
                {formatValue(value)}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl p-0 overflow-hidden bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800">
        <DialogHeader className="p-6 pb-4 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <Bell className="h-5 w-5" style={{ color: primaryColor }} />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100">
                Reminder Overview
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-1">Detailed information and audit history</p>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="h-8 w-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" style={{ borderColor: `${primaryColor}4d`, borderTopColor: primaryColor }} />
              <p className="text-sm font-medium text-slate-500 mt-4">Loading details...</p>
            </div>
          ) : reminder ? (
            <div className="space-y-8">
              {/* Primary Info */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800/60 shadow-sm">
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white">{reminder.title}</h3>
                  <Badge variant="outline" className={`px-2.5 py-0.5 font-bold uppercase tracking-wider ${getStatusColor(reminder.status)}`}>
                    {reminder.status || 'UNKNOWN'}
                  </Badge>
                </div>
                
                <div className="flex items-start gap-3 mt-4 text-sm">
                  <AlignLeft className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-slate-600 dark:text-slate-300">{reminder.description}</p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Scheduled For</span>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDate(reminder.scheduled_at)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Target User</span>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Target className="h-3.5 w-3.5 text-emerald-500" />
                      {reminder.target_username || reminder.target_user || 'N/A'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Module / Channel</span>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 capitalize">
                      <Activity className="h-3.5 w-3.5 text-rose-500" />
                      {reminder.module_name || 'Global'} • {
                        (({
                          IN_APP: 'In-App Notification',
                          EMAIL: 'Email',
                          WEBSOCKET: 'WebSocket',
                          ALL: 'All Channels',
                          SYSTEM: 'In-App Notification'
                        } as Record<string, string>)[reminder.delivery_channel]) || reminder.delivery_channel || 'All Channels'
                      }
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Created By</span>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Info className="h-3.5 w-3.5 text-amber-500" />
                      {reminder.created_by_username || reminder.created_by || 'System'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Audit Logs Timeline */}
              {reminder.audit_logs && reminder.audit_logs.length > 0 && (
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2">
                    <Clock className="h-4 w-4 text-slate-400" /> Audit History
                  </h4>
                  <div className="space-y-4">
                    {reminder.audit_logs.map((log: any) => {
                      const actionUpper = (log.action || '').toUpperCase();
                      const isCreated = actionUpper.includes('CREATE');
                      const isCancelled = actionUpper.includes('CANCEL');
                      const isUpdated = actionUpper.includes('UPDATE');

                      return (
                        <div key={log.id} className="relative pl-7 pb-4 border-l-2 border-slate-200 dark:border-slate-800 last:border-0 last:pb-0">
                          {/* Distinct timeline markers */}
                          <div
                            className={cn(
                              "absolute -left-[11px] top-0.5 h-5 w-5 rounded-full flex items-center justify-center border-2 bg-white dark:bg-slate-950 shadow-xs",
                              isCreated && "border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80",
                              isCancelled && "border-rose-500 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/80",
                              isUpdated && "border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/80",
                              !isCreated && !isCancelled && !isUpdated && "border-slate-400 text-slate-500"
                            )}
                          >
                            {isCreated && <CheckCircle2 className="h-3 w-3" />}
                            {isCancelled && <XCircle className="h-3 w-3" />}
                            {isUpdated && <Activity className="h-3 w-3" />}
                            {!isCreated && !isCancelled && !isUpdated && <Clock className="h-2.5 w-2.5" />}
                          </div>

                          <div className="bg-white dark:bg-slate-900/50 rounded-xl p-3 border border-slate-100 dark:border-slate-800/80 shadow-sm">
                            <div className="flex justify-between items-center mb-1">
                              <span
                                className={cn(
                                  "text-xs font-bold px-2 py-0.5 rounded-full border",
                                  isCreated && "text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-900/40",
                                  isCancelled && "text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-950/40 dark:border-rose-900/40",
                                  isUpdated && "text-blue-700 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-950/40 dark:border-blue-900/40",
                                  !isCreated && !isCancelled && !isUpdated && "text-slate-700 bg-slate-50 border-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:border-slate-700"
                                )}
                              >
                                {log.action}
                              </span>
                              <span className="text-[10px] font-medium text-slate-400">{formatDate(log.created_at)}</span>
                            </div>
                            {log.performed_by_username && (
                              <p className="text-[11px] text-slate-500 mt-1">Performed by <span className="font-semibold text-slate-700 dark:text-slate-300">{log.performed_by_username}</span></p>
                            )}
                            {log.details && Object.keys(log.details).length > 0 && (
                              renderAuditDetails(log.details)
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            </div>
          ) : (
            <div className="text-center py-12 text-slate-500">
              No data found for this reminder.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
