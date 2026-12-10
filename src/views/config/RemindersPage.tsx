import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Bell, Search, RefreshCcw, CheckCircle2, Clock, Trash2, Edit3, XCircle, Eye } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { reminderService } from '@/services/config/reminderService';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { ReminderOverviewModal } from './ReminderOverviewModal';

export default function RemindersPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [reminderToCancel, setReminderToCancel] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonError, setCancelReasonError] = useState('');
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [overviewId, setOverviewId] = useState<string | number | null>(null);
  const { primaryColor } = useStore();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['remindersList', currentPage, searchQuery],
    queryFn: () => reminderService.getReminders(currentPage, searchQuery)
  });

  const reminders = data?.data || data?.results || (Array.isArray(data) ? data : []);

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string | number; reason: string }) =>
      reminderService.cancelReminder(id, { reason }),
    onSuccess: () => {
      toast.success('Reminder cancelled successfully');
      queryClient.invalidateQueries({ queryKey: ['remindersList'] });
      setCancelConfirmOpen(false);
      setReminderToCancel(null);
      setCancelReason('');
      setCancelReasonError('');
    },
    onError: (error: any) => {
      console.error('Cancel error:', error);
      toast.error(error?.data?.message || error?.message || 'Failed to cancel reminder');
    }
  });

  const handleCancel = (id: string) => {
    setReminderToCancel(id);
    setCancelReason('');
    setCancelReasonError('');
    setCancelConfirmOpen(true);
  };

  const confirmCancel = () => {
    if (!reminderToCancel) return;
    if (!cancelReason.trim()) {
      setCancelReasonError('Cancellation reason is required');
      return;
    }
    cancelMutation.mutate({ id: reminderToCancel, reason: cancelReason.trim() });
  };

  const getStatusBadge = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="h-3 w-3" /> Completed
          </span>
        );
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
            <Clock className="h-3 w-3" /> Pending
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <XCircle className="h-3 w-3" /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
            {status || 'UNKNOWN'}
          </span>
        );
    }
  };

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'title',
      header: 'Title / Description',
      width: 350,
      render: (item: any) => (
        <div className="flex flex-col gap-1">
          <span className="text-sm text-slate-900 dark:text-white font-bold">{item.title}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs" title={item.description}>{item.description}</span>
        </div>
      )
    },
    {
      key: 'users',
      header: 'Assigned To / By',
      width: 200,
      render: (item: any) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">To: {item.target_username || item.target_user || 'N/A'}</span>
          <span className="text-slate-500">By: {item.created_by_username || item.created_by || 'System'}</span>
        </div>
      )
    },
    {
      key: 'scheduled',
      header: 'Scheduled Date',
      width: 200,
      render: (item: any) => {
        const d = item.scheduled_at ? new Date(item.scheduled_at) : null;
        return d ? (
          <div className="flex flex-col text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">{d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
            <span>{d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        ) : <span className="text-xs text-slate-400">N/A</span>;
      }
    },
    {
      key: 'module',
      header: 'Module / Channel',
      width: 150,
      render: (item: any) => {
        const channelMap: Record<string, string> = {
          IN_APP: 'In-App Notification',
          EMAIL: 'Email',
          WEBSOCKET: 'WebSocket',
          ALL: 'All Channels',
          SYSTEM: 'In-App Notification'
        };
        const channelLabel = channelMap[item.delivery_channel] || item.delivery_channel || 'All Channels';

        return (
          <div className="flex flex-col gap-0.5 text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300 capitalize">{item.module_name || 'Global'}</span>
            <span className="text-slate-500 text-[10px] tracking-wider">{channelLabel}</span>
          </div>
        );
      }
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      render: (item: any) => getStatusBadge(item.status)
    },
    {
      key: 'actions',
      header: 'Actions',
      width: 120,
      render: (item: any) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
            onClick={() => {
              setOverviewId(item.id);
              setOverviewOpen(true);
            }}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30"
            onClick={() => navigate(`/config/reminders/edit/${item.id}`)}
          >
            <Edit3 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
            onClick={() => handleCancel(item.id)}
            disabled={item.status === 'CANCELLED' || item.status === 'COMPLETED'}
          >
            <XCircle className="h-3.5 w-3.5" />
          </Button>
        </div>
      )
    }
  ], []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6 min-h-screen text-left"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config">Config</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Reminders</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <Bell className="h-7 w-7" style={{ color: primaryColor }} /> Reminders List
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            View and manage all scheduled system reminders and notifications.
          </p>
        </div>
        
        <div className="flex items-center gap-3 mt-4 md:mt-0">
          <Button
            variant="outline"
            className="bg-white dark:bg-slate-900 border-slate-200 shadow-sm"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCcw className={cn("h-4 w-4 mr-2 text-slate-500", isLoading && "animate-spin")} />
            Refresh
          </Button>
          <Button
            className="shadow-sm gap-2"
            style={{ backgroundColor: primaryColor }}
            onClick={() => navigate('/config/reminders/create')}
          >
            <Bell className="h-4 w-4" /> Create Reminder
          </Button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-950/50 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800/60 overflow-hidden">

        <ReusableTable
          data={reminders}
          columns={columns}
          loading={isLoading}
          showRowsPerPage={false}
        />
      </div>

      <Dialog open={cancelConfirmOpen} onOpenChange={(open) => {
        if (!open) {
          setCancelConfirmOpen(false);
          setCancelReason('');
          setCancelReasonError('');
        }
      }}>
        <DialogContent className="max-w-md p-6 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <div className="p-2 rounded-full bg-rose-50 dark:bg-rose-950/50">
                <XCircle className="h-5 w-5" />
              </div>
              <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Cancel Reminder</DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
              Are you sure you want to cancel this reminder? It will not be sent to the target user. Please enter a cancellation reason for the audit trail.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 my-2 text-left">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cancellation Reason <span className="text-red-500">*</span>
            </label>
            <Textarea
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                if (cancelReasonError) setCancelReasonError('');
              }}
              placeholder="e.g., Task completed earlier than scheduled, meeting rescheduled, duplicate..."
              rows={3}
              className={cn(
                "text-xs bg-slate-50 dark:bg-slate-800/50 resize-none",
                cancelReasonError ? "border-red-500 ring-1 ring-red-500" : "border-slate-200 dark:border-slate-700"
              )}
            />
            {cancelReasonError && (
              <p className="text-[11px] text-red-500 font-medium">{cancelReasonError}</p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelConfirmOpen(false)}
              disabled={cancelMutation.isPending}
              className="text-xs h-9"
            >
              Back
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmCancel}
              disabled={cancelMutation.isPending}
              className="text-xs h-9 bg-rose-600 hover:bg-rose-700 text-white font-medium"
            >
              {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Reminder'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ReminderOverviewModal
        isOpen={overviewOpen}
        onClose={() => {
          setOverviewOpen(false);
          setOverviewId(null);
        }}
        reminderId={overviewId}
      />
    </motion.div>
  );
}
