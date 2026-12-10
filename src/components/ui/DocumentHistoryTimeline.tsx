import React, { useMemo, useState } from 'react';
import { Clock, Plus, Edit3, Trash2, CheckCircle2, FileText, User, ChevronDown, ChevronRight, History, Search, Filter } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { format, isSameDay, isToday, isYesterday } from 'date-fns';

interface AuditLog {
  id: number | string;
  action: string;
  module_name: string;
  model_name: string;
  object_id: string;
  object_repr: string;
  changes: string | null;
  description: string;
  user_detail: {
    display_name?: string;
    username?: string;
    email?: string;
  };
  timestamp: string;
}

interface DocumentHistoryTimelineProps {
  logs: AuditLog[];
}

export function DocumentHistoryTimeline({ logs }: DocumentHistoryTimelineProps) {
  const { primaryColor } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const uniqueActions = useMemo(() => {
    if (!logs) return [];
    return Array.from(new Set(logs.map(log => log.action?.toUpperCase() || 'UNKNOWN')));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    return logs.filter(log => {
      const matchesAction = actionFilter === 'ALL' || log.action?.toUpperCase() === actionFilter;
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = !searchQuery || (
        log.description?.toLowerCase().includes(searchLower) ||
        log.user_detail?.display_name?.toLowerCase().includes(searchLower) ||
        log.user_detail?.username?.toLowerCase().includes(searchLower) ||
        log.action?.toLowerCase().includes(searchLower)
      );
      return matchesAction && matchesSearch;
    });
  }, [logs, actionFilter, searchQuery]);

  const groupedLogs = useMemo(() => {
    const groups: { date: Date; label: string; items: AuditLog[] }[] = [];
    
    filteredLogs.forEach(log => {
      const logDate = new Date(log.timestamp);
      let label = format(logDate, 'MMM d, yyyy');
      
      if (isToday(logDate)) label = 'Today';
      else if (isYesterday(logDate)) label = 'Yesterday';

      const existingGroup = groups.find(g => g.label === label);
      if (existingGroup) {
        existingGroup.items.push(log);
      } else {
        groups.push({ date: logDate, label, items: [log] });
      }
    });

    // Sort groups by date descending
    return groups.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [filteredLogs]);

  if (!logs || logs.length === 0) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="h-16 w-16 rounded-2xl bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center mb-6 border border-slate-200 dark:border-slate-700/50 shadow-inner">
          <History className="h-8 w-8 text-slate-400" />
        </div>
        <h3 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-200">Timeline is Empty</h3>
        <p className="text-sm text-slate-500 mt-2 max-w-sm">There are no recorded modifications or events for this document yet.</p>
      </div>
    );
  }

  const getActionStyles = (action: string) => {
    switch (action?.toUpperCase()) {
      case 'CREATE':
        return { icon: Plus, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-900/40', border: 'border-emerald-200 dark:border-emerald-800/50' };
      case 'UPDATE':
        return { icon: Edit3, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-100 dark:bg-blue-900/40', border: 'border-blue-200 dark:border-blue-800/50' };
      case 'DELETE':
        return { icon: Trash2, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-100 dark:bg-rose-900/40', border: 'border-rose-200 dark:border-rose-800/50' };
      case 'APPROVE':
        return { icon: CheckCircle2, color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-100 dark:bg-purple-900/40', border: 'border-purple-200 dark:border-purple-800/50' };
      default:
        return { icon: FileText, color: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-100 dark:bg-slate-800/50', border: 'border-slate-200 dark:border-slate-700/50' };
    }
  };

  return (
    <div className="py-2 w-full mx-auto">
      <div className="mb-8 border-b border-slate-200 dark:border-slate-800/60 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3 tracking-tight">
            <History className="h-5 w-5" style={{ color: primaryColor }} />
            Audit Trail
          </h3>
          <p className="text-sm text-slate-500 mt-1">A grouped timeline of all actions taken on this record.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search user, action..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          <div className="relative w-full sm:w-auto">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <select 
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full sm:w-auto pl-9 pr-8 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary appearance-none cursor-pointer"
            >
              <option value="ALL">All Actions</option>
              {uniqueActions.map(action => (
                <option key={action} value={action}>{action}</option>
              ))}
            </select>
          </div>
          <div className="hidden md:flex text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-800/80 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700/50 shadow-sm shrink-0">
            {filteredLogs.length} Events
          </div>
        </div>
      </div>

      <div className="space-y-10 pl-2">
        {groupedLogs.length === 0 ? (
          <div className="py-12 text-center text-slate-500 text-sm">
            No events match your filter criteria.
          </div>
        ) : (
          groupedLogs.map((group, groupIdx) => (
            <div key={group.label} className="relative">
              {/* Group Header (Date) */}
            <div className="sticky top-0 z-10 -ml-2 mb-6">
              <span className="inline-flex items-center text-xs font-bold uppercase tracking-widest text-slate-700 dark:text-slate-200 bg-slate-100/90 dark:bg-slate-800/90 backdrop-blur-md px-4 py-2 rounded-full border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
                {group.label}
              </span>
            </div>

            {/* Timeline for the day */}
            <div className="relative border-l-[2px] border-slate-200 dark:border-slate-800 ml-4 pl-6 space-y-6">
              {group.items.map((log, idx) => {
                const styles = getActionStyles(log.action);
                const Icon = styles.icon;
                const isLastInGroup = idx === group.items.length - 1;

                return (
                  <div key={log.id} className="relative group">
                    {/* Timeline Node */}
                    <div className="absolute -left-[35px] top-1 rounded-full p-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 shadow-sm group-hover:scale-110 transition-transform">
                      <div className={cn("w-5 h-5 rounded-full flex items-center justify-center", styles.bg)}>
                        <Icon className={cn("w-3 h-3", styles.color)} />
                      </div>
                    </div>

                    {/* Main Log Card */}
                    <div className="bg-white/60 dark:bg-slate-900/40 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden hover:shadow-md transition-all duration-300">
                      <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <div className="mt-0.5">
                            <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border", styles.bg, styles.color, styles.border)}>
                              {log.action}
                            </span>
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                              {log.model_name || 'Record'} {log.action.toLowerCase()}
                            </h4>
                            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                              <span className="flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
                                <Clock className="w-3.5 h-3.5" />
                                {format(new Date(log.timestamp), 'h:mm a')}
                              </span>
                              <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                              <span className="flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5" />
                                {log.user_detail?.display_name || log.user_detail?.username || 'System User'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Collapsible Changes Section */}
                      <ChangesRenderer changes={log.changes} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
        )}
      </div>
    </div>
  );
}

function ChangesRenderer({ changes }: { changes: string | null }) {
  const [expanded, setExpanded] = useState(false);

  if (!changes) return null;

  try {
    const parsed = typeof changes === 'string' ? JSON.parse(changes) : changes;
    
    if (typeof parsed === 'object' && parsed !== null) {
      const entries = Object.entries(parsed);
      
      if (entries.length === 0) return null;

      return (
        <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30">
          <button 
            onClick={() => setExpanded(!expanded)}
            className="w-full flex items-center justify-between px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900/50 transition-colors"
          >
            <span className="flex items-center gap-2">
              <FileText className="w-3.5 h-3.5" />
              {entries.length} field{entries.length !== 1 ? 's' : ''} modified
            </span>
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          
          {expanded && (
            <div className="px-5 pb-5 pt-2 animate-in slide-in-from-top-2 fade-in duration-200">
              <div className="overflow-hidden border border-slate-200 dark:border-slate-700/60 rounded-lg bg-white dark:bg-slate-900 shadow-sm">
                <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700/60 text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold text-slate-500 w-1/3 uppercase tracking-wider">Field</th>
                      <th className="px-4 py-2.5 font-semibold text-slate-500 w-1/3 uppercase tracking-wider">Previous Value</th>
                      <th className="px-4 py-2.5 font-semibold text-slate-500 w-1/3 uppercase tracking-wider">New Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {entries.map(([key, val]: [string, any]) => {
                      let oldVal = '-';
                      let newVal = '-';
                      
                      if (Array.isArray(val) && val.length === 2) {
                         oldVal = val[0] === null ? 'None' : String(val[0]);
                         newVal = val[1] === null ? 'None' : String(val[1]);
                      } else if (typeof val === 'object' && val !== null && ('old' in val || 'new' in val)) {
                         oldVal = val.old === null || val.old === undefined ? 'None' : String(val.old);
                         newVal = val.new === null || val.new === undefined ? 'None' : String(val.new);
                      } else {
                         newVal = val === null ? 'None' : (typeof val === 'object' ? JSON.stringify(val) : String(val));
                      }

                      const formattedKey = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

                      return (
                        <tr key={key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                            {formattedKey}
                          </td>
                          <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-800 bg-rose-50/30 dark:bg-rose-950/10">
                            <span className="text-rose-600 dark:text-rose-400 font-medium break-words break-all whitespace-normal">
                              {oldVal}
                            </span>
                          </td>
                          <td className="px-4 py-3 bg-emerald-50/30 dark:bg-emerald-950/10">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400 break-words break-all whitespace-normal">
                              {newVal}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }
  } catch (e) {
    // If it's not valid JSON, ignore detailed rendering in compact mode
  }

  return null;
}
