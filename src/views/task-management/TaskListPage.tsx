import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';
import { Task } from '@/types/tasks';
import { useUsersDropdown } from '@/hooks/useUsersDropdown';
import { cn } from '@/lib/utils';
import {
  Plus, Search, Edit, Trash2, CheckCircle2, AlertCircle, Clock,
  Calendar, Check, X, Tag, User, UserCheck, Briefcase, FileText,
  Eye, RefreshCw, AlertTriangle, MoreHorizontal, ChevronRight, ArrowRight, Loader2, Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';

const STATUS_STYLES: Record<string, string> = {
  'To Do': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'In Progress': 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'Completed': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'Cancelled': 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'TO_DO': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'IN_PROGRESS': 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'COMPLETED': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  'CANCELLED': 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'Pending': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'PENDING': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  'Accepted': 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'ACCEPTED': 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
  'Rejected': 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  'REJECTED': 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
};

const PRIORITY_STYLES: Record<string, string> = {
  High: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800',
  Critical: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/50 dark:text-rose-300 dark:border-rose-700 font-extrabold',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800',
  Low: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800',
};

export default function TaskListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  // Cached User Dropdown - eliminates repeated /user/ calls across renders
  const { data: usersData } = useUsersDropdown();
  const users = usersData?.results || [];

  // Scope filter: assigned (Assigned to Me - default), assign (Assigned by Me)
  const [activeScope, setActiveScope] = useState<'assigned' | 'assign'>('assigned');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Summary counts for both Assigned to Me and Assigned by Me KPI cards
  const { data: assignedToMeSummary } = useQuery({
    queryKey: ['tasksSummary', 'assigned'],
    queryFn: () => taskService.getTasks({ page_size: 1 }, 'assigned'),
    staleTime: 30 * 1000,
  });

  const { data: assignedByMeSummary } = useQuery({
    queryKey: ['tasksSummary', 'assign'],
    queryFn: () => taskService.getTasks({ page_size: 1 }, 'assign'),
    staleTime: 30 * 1000,
  });

  // Debounced search term
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(handler);
  }, [search]);

  // Query tasks
  const { data: responseData, isLoading, refetch } = useQuery({
    queryKey: ['tasks', activeScope, debouncedSearch, priorityFilter, statusFilter, assigneeFilter, currentPage, entriesPerPage],
    queryFn: () => taskService.getTasks({
      search: debouncedSearch || undefined,
      priority: priorityFilter === 'All' ? undefined : priorityFilter,
      status: statusFilter === 'All' ? undefined : statusFilter,
      assignee: assigneeFilter === 'All' ? undefined : Number(assigneeFilter),
      page: currentPage,
    }, activeScope),
  });

  const tasks = responseData?.results || [];
  const totalCount = responseData?.count ?? tasks.length;

  const assignedToMeTotal = assignedToMeSummary?.count ?? (activeScope === 'assigned' ? totalCount : 0);
  const assignedByMeTotal = assignedByMeSummary?.count ?? (activeScope === 'assign' ? totalCount : 0);

  const priorityDropdownOptions = [
    { label: 'All Priorities', value: 'All' },
    { label: 'Critical', value: 'Critical' },
    { label: 'High', value: 'High' },
    { label: 'Medium', value: 'Medium' },
    { label: 'Low', value: 'Low' },
  ];

  const statusDropdownOptions = [
    { label: 'All Statuses', value: 'All' },
    { label: 'To Do', value: 'To Do' },
    { label: 'In Progress', value: 'In Progress' },
    { label: 'Completed', value: 'Completed' },
    { label: 'Cancelled', value: 'Cancelled' },
  ];

  const assigneeDropdownOptions = useMemo(() => {
    return [
      { label: 'All Assignees', value: 'All' },
      ...users.map((u: any, idx: number) => ({
        label: u.display_name || (u.first_name || u.last_name ? `${u.first_name || ''} ${u.last_name || ''}`.trim() : '') || u.username || `User ${u.id || idx}`,
        value: String(u.id),
      }))
    ];
  }, [users]);

  // TanStack Mutations
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Task['status'] }) =>
      taskService.updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasksSummary'] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => taskService.deleteTask(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasksSummary'] });
    },
  });

  // Dialog State
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportCSV = async () => {
    if (isExporting) return;
    setIsExporting(true);
    const toastId = toast.loading('Exporting tasks to CSV...');
    try {
      const blob = await taskService.exportTasks(
        {
          search: debouncedSearch || undefined,
          priority: priorityFilter !== 'All' ? priorityFilter : undefined,
          status: statusFilter !== 'All' ? statusFilter : undefined,
          assignee: assigneeFilter !== 'All' ? Number(assigneeFilter) : undefined,
        },
        activeScope
      );
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tasks_${activeScope}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Tasks CSV exported successfully!', { id: toastId });
    } catch (error: any) {
      console.error('Failed to export tasks CSV:', error);
      toast.error(error?.message || 'Failed to export tasks CSV', { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const handleStatusQuickChange = async (task: Task, newStatus: Task['status']) => {
    const toastId = toast.loading(`Updating status to ${newStatus}...`);
    try {
      await updateStatusMutation.mutateAsync({ id: task.id, status: newStatus });
      toast.success(`Task status changed to ${newStatus}`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to update task status', { id: toastId });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTaskId) return;
    setIsDeleting(true);
    const toastId = toast.loading('Deleting task...');
    try {
      await deleteTaskMutation.mutateAsync(deleteTaskId);
      toast.success('Task deleted successfully', { id: toastId });
      setDeleteTaskId(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete task', { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  // Helper check overdue
  const isOverdue = (task: Task) => {
    if (!task.dueDate) return false;
    if (task.status === 'Completed' || task.status === 'COMPLETED' || task.status === 'Cancelled' || task.status === 'CANCELLED') {
      return false;
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    return task.dueDate < todayStr;
  };

  // Quick stats calculation
  const stats = useMemo(() => {
    return {
      total: totalCount,
      todo: tasks.filter(t => t.status === 'To Do' || t.status === 'TO_DO' || t.status === 'Pending' || t.status === 'PENDING').length,
      inprogress: tasks.filter(t => t.status === 'In Progress' || t.status === 'IN_PROGRESS' || t.status === 'Accepted' || t.status === 'ACCEPTED').length,
      completed: tasks.filter(t => t.status === 'Completed' || t.status === 'COMPLETED').length,
      cancelled: tasks.filter(t => t.status === 'Cancelled' || t.status === 'CANCELLED' || t.status === 'Rejected' || t.status === 'REJECTED').length,
    };
  }, [tasks, totalCount]);

  const hasActiveFilters = search !== '' || priorityFilter !== 'All' || statusFilter !== 'All' || assigneeFilter !== 'All';

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setPriorityFilter('All');
    setStatusFilter('All');
    setAssigneeFilter('All');
    setCurrentPage(1);
  };

  const columns: ColumnConfig<Task>[] = useMemo(() => [
    {
      key: 'taskNumber',
      header: 'Task ID',
      sortable: true,
      width: 130,
      render: (task) => {
        const taskCode = task.taskNumber || (task.id ? `TASK-${String(task.id).padStart(4, '0')}` : '-');
        return (
          <div className="flex flex-col py-0.5">
            <span
              className="font-bold text-xs hover:underline cursor-pointer transition-colors leading-tight"
              style={{ color: primaryColor }}
              onClick={() => navigate(`/task-management/overview/${task.id}`)}
            >
              {taskCode}
            </span>
            {task.type && (
              <span className="text-[9px] text-slate-500 uppercase tracking-wider font-semibold leading-none mt-0.5">
                Type {task.type}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'title',
      header: 'Task Title',
      sortable: true,
      render: (task) => (
        <div className="space-y-0.5 py-0.5">
          <span
            onClick={() => navigate(`/task-management/overview/${task.id}`)}
            className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-tight cursor-pointer hover:underline"
          >
            {task.title}
          </span>
          {task.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-[420px]">
              {task.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      width: 110,
      render: (task) => (
        <span className={cn("px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border", PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium)}>
          {task.priority || 'Medium'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      width: 140,
      render: (task) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className={cn(
                "px-2.5 py-1 rounded-full text-xs font-bold border text-left cursor-pointer transition-all hover:opacity-85 flex items-center justify-between gap-1 w-full max-w-[125px]",
                STATUS_STYLES[task.status] || STATUS_STYLES['To Do']
              )}
            >
              <span className="truncate">{task.status}</span>
              <ChevronRight className="h-3 w-3 rotate-90 shrink-0 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[140px] dark:bg-slate-800 dark:border-slate-700">
            {['To Do', 'In Progress', 'Completed', 'Cancelled'].map((st) => (
              <DropdownMenuItem
                key={st}
                onClick={() => handleStatusQuickChange(task, st as Task['status'])}
                className="text-xs font-semibold cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {st}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
    {
      key: 'assignedTo',
      header: 'Assignee',
      sortable: true,
      render: (task) => (
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-sm bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[9px] font-bold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
            {(task.assignedTo || 'U').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
              {task.assignedTo || 'Unassigned'}
            </div>
            {task.assignedBy && (
              <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                by {task.assignedBy}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      sortable: true,
      width: 130,
      render: (task) => {
        const overdue = isOverdue(task);
        return (
          <div className="space-y-0.5">
            <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold flex items-center gap-1">
              <Calendar className="h-3 w-3 text-slate-400" />
              {task.dueDate || '-'}
            </span>
            {overdue && (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.2 rounded border border-rose-200 dark:border-rose-900">
                <AlertTriangle className="h-2.5 w-2.5" />
                OVERDUE
              </span>
            )}
          </div>
        );
      },
    },
  ], [primaryColor]);

  const renderActions = (task: Task) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer">
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800 dark:border-slate-700 shadow-md rounded-xl">
          <DropdownMenuLabel className="dark:text-slate-300">Task Actions</DropdownMenuLabel>
          <DropdownMenuSeparator className="dark:bg-slate-700" />
          <DropdownMenuItem
            className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
            onClick={() => navigate(`/task-management/overview/${task.id}`)}
          >
            <Eye className="h-4 w-4 text-blue-600" /> Overview Details
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
            onClick={() => navigate(`/task-management/edit/${task.id}`)}
          >
            <Edit className="h-4 w-4 text-emerald-600" /> Edit Task
          </DropdownMenuItem>
          {task.status !== 'Completed' && task.status !== 'COMPLETED' && (
            <DropdownMenuItem
              className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
              onClick={() => handleStatusQuickChange(task, 'Completed')}
            >
              <Check className="h-4 w-4 text-emerald-500" /> Mark Completed
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator className="dark:bg-slate-700" />
          <DropdownMenuItem
            className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
            onClick={() => setDeleteTaskId(task.id)}
          >
            <Trash2 className="h-4 w-4" /> Delete Task
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left pb-12"
    >
      {/* Breadcrumb Navigation matching Agency Enquiry */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/task-management/list">Task Management</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-semibold">Task List</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Task Management
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {activeScope === 'assigned'
                ? `${assignedToMeTotal} TASKS ASSIGNED TO ME`
                : `${assignedByMeTotal} TASKS ASSIGNED BY ME`}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={handleExportCSV}
              disabled={isExporting}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {isExporting ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid - Showing Assigned to Me and Assigned by Me totals instead of generic Total Tasks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {/* Card 1: Assigned to Me */}
        <div
          onClick={() => {
            setActiveScope('assigned');
            setStatusFilter('All');
            setCurrentPage(1);
          }}
          className={cn(
            "bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm flex flex-col justify-between min-h-[120px] cursor-pointer transition-all",
            activeScope === 'assigned' && statusFilter === 'All'
              ? "border-blue-500 ring-2 ring-blue-500/20 shadow-md"
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Assigned to Me</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{assignedToMeTotal}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Tasks assigned to you</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q15,5 30,20 T65,10 T100,5" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Assigned by Me */}
        <div
          onClick={() => {
            setActiveScope('assign');
            setStatusFilter('All');
            setCurrentPage(1);
          }}
          className={cn(
            "bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm flex flex-col justify-between min-h-[120px] cursor-pointer transition-all",
            activeScope === 'assign' && statusFilter === 'All'
              ? "border-purple-500 ring-2 ring-purple-500/20 shadow-md"
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400">
              <Briefcase className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Assigned by Me</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{assignedByMeTotal}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Created & delegated</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,10 45,25 T75,10 T100,18" fill="none" stroke="#9333ea" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: In Progress */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'In Progress' ? 'All' : 'In Progress')}
          className={cn(
            "bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm flex flex-col justify-between min-h-[120px] cursor-pointer transition-all",
            statusFilter === 'In Progress'
              ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-md"
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400">
              <RefreshCw className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">In Progress</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{stats.inprogress}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Under execution</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Pending / To Do */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'To Do' ? 'All' : 'To Do')}
          className={cn(
            "bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm flex flex-col justify-between min-h-[120px] cursor-pointer transition-all",
            statusFilter === 'To Do'
              ? "border-amber-500 ring-2 ring-amber-500/20 shadow-md"
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">To Do</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{stats.todo}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Awaiting action</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,25 Q20,10 40,20 T70,5 T100,15" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 5: Completed */}
        <div
          onClick={() => setStatusFilter(statusFilter === 'Completed' ? 'All' : 'Completed')}
          className={cn(
            "bg-white dark:bg-slate-900 rounded-xl border p-4 shadow-sm flex flex-col justify-between min-h-[120px] cursor-pointer transition-all",
            statusFilter === 'Completed'
              ? "border-green-500 ring-2 ring-green-500/20 shadow-md"
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          )}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <span className="text-[13px] font-bold text-slate-700 dark:text-slate-300">Completed</span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{stats.completed}</div>
          </div>
          <div className="flex items-end justify-between mt-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Successfully closed</span>
            <div className="w-16 h-6">
              <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible" preserveAspectRatio="none">
                <path d="M0,20 Q20,30 40,15 T70,25 T100,10" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Grid Card matching Agency Enquiry */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-3 lg:p-5 shadow-sm space-y-3 bg-white dark:bg-slate-900">
        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-3 min-w-0">
          {/* Scope Segmented Buttons & Total Records */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {[
                { id: 'assigned', label: 'Assigned to Me' },
                { id: 'assign', label: 'Assigned by Me' },
              ].map((tab) => {
                const isActive = activeScope === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveScope(tab.id as 'assigned' | 'assign');
                      setCurrentPage(1);
                    }}
                    className={cn(
                      "px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer",
                      isActive
                        ? "text-slate-900 dark:text-white shadow-sm bg-white dark:bg-slate-900"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                    style={isActive ? { borderBottom: `2px solid ${primaryColor}` } : {}}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-2 text-xs">
              <span>Total records:</span>
              <span className="font-bold text-slate-900 dark:text-white">{totalCount}</span>
            </div>
          </div>

          {/* Right Controls: Live Search + Dropdown Filters + Create Task Button */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search tasks, codes..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Priority Filter using CustomSearchSelect matching Enquiry */}
            <div className="w-[125px]">
              <CustomSearchSelect
                options={priorityDropdownOptions}
                value={priorityFilter}
                onChange={(val) => { setPriorityFilter(val || 'All'); setCurrentPage(1); }}
                placeholder="Priority"
                className="!h-9 text-xs bg-slate-50 dark:bg-slate-800/50 border-0"
              />
            </div>

            {/* Status Filter using CustomSearchSelect matching Enquiry */}
            <div className="w-[130px]">
              <CustomSearchSelect
                options={statusDropdownOptions}
                value={statusFilter}
                onChange={(val) => { setStatusFilter(val || 'All'); setCurrentPage(1); }}
                placeholder="Status"
                className="!h-9 text-xs bg-slate-50 dark:bg-slate-800/50 border-0"
              />
            </div>

            {/* Assignee Filter using CustomSearchSelect matching Enquiry */}
            <div className="w-[155px]">
              <CustomSearchSelect
                options={assigneeDropdownOptions}
                value={assigneeFilter}
                onChange={(val) => { setAssigneeFilter(val || 'All'); setCurrentPage(1); }}
                placeholder="Assignee"
                className="!h-9 text-xs bg-slate-50 dark:bg-slate-800/50 border-0"
              />
            </div>

            {/* Reset Filters Button */}
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 px-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Reset
              </Button>
            )}

            {/* Create Task Button matching Agency Enquiry */}
            <Button
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/task-management/create')}
            >
              <Plus className="h-4 w-4" /> Create Task
            </Button>
          </div>
        </div>

        {/* Task Table matching Marketing Accounts & Agency Enquiry */}
        <div className="hidden md:block relative">
          <ReusableTable
            columns={columns}
            data={tasks}
            actions={renderActions}
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={totalCount}
            loading={isLoading}
            onChangePage={setCurrentPage}
            onChangePageSize={setEntriesPerPage}
            showRowsPerPage={false}
            compact={true}
            maxHeight="360px"
          />
        </div>

        {/* Task Cards - Mobile View (< md) */}
        <div className="block md:hidden space-y-3">
          {isLoading ? (
            <div className="py-12 text-center text-slate-500 flex flex-col items-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
              <span className="text-xs">Loading operational tasks...</span>
            </div>
          ) : tasks.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
              <FileText className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-50" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Tasks Found</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto">
                {hasActiveFilters ? "Try adjusting your filters or search keywords." : "Create your first task to start tracking assignments."}
              </p>
            </div>
          ) : (
            tasks.map((task) => {
              const overdue = isOverdue(task);
              const taskCode = task.taskNumber || (task.id ? `TASK-${String(task.id).padStart(4, '0')}` : '-');

              return (
                <div
                  key={task.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
                >
                  {/* Header: Code, Priority, Status & Actions */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-[11px] font-mono font-bold hover:underline cursor-pointer bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700"
                          style={{ color: primaryColor }}
                          onClick={() => navigate(`/task-management/overview/${task.id}`)}
                        >
                          #{taskCode}
                        </span>
                        <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border", PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium)}>
                          {task.priority || 'Medium'}
                        </span>
                        <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold border", STATUS_STYLES[task.status] || STATUS_STYLES['To Do'])}>
                          {task.status}
                        </span>
                      </div>
                      <h3
                        className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight hover:underline cursor-pointer truncate"
                        onClick={() => navigate(`/task-management/overview/${task.id}`)}
                        title={task.title}
                      >
                        {task.title}
                      </h3>
                    </div>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-white shrink-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 dark:bg-slate-800 dark:border-slate-700">
                        <DropdownMenuLabel className="dark:text-slate-300">Task Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator className="dark:bg-slate-700" />
                        <DropdownMenuItem
                          className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700 font-medium"
                          onClick={() => navigate(`/task-management/overview/${task.id}`)}
                        >
                          <Eye className="h-4 w-4 text-blue-600" /> Overview Details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                          onClick={() => navigate(`/task-management/edit/${task.id}`)}
                        >
                          <Edit className="h-4 w-4 text-emerald-600" /> Edit Task
                        </DropdownMenuItem>
                        {task.status !== 'Completed' && task.status !== 'COMPLETED' && (
                          <DropdownMenuItem
                            className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700"
                            onClick={() => handleStatusQuickChange(task, 'Completed')}
                          >
                            <Check className="h-4 w-4 text-emerald-500" /> Mark Completed
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator className="dark:bg-slate-700" />
                        <DropdownMenuItem
                          className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
                          onClick={() => setDeleteTaskId(task.id)}
                        >
                          <Trash2 className="h-4 w-4" /> Delete Task
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Details: Assignee & Due Date */}
                  <div className="space-y-1.5 text-xs py-1">
                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                      <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                        <User className="h-3 w-3 shrink-0" /> Assignee:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {task.assignedTo || 'Unassigned'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                      <span className="flex items-center gap-1.5 text-slate-400 font-medium">
                        <Calendar className="h-3 w-3 shrink-0" /> Due Date:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {task.dueDate || '-'}
                        </span>
                        {overdue && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-1 py-0.2 rounded border border-rose-200 dark:border-rose-900">
                            OVERDUE
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                      onClick={() => navigate(`/task-management/overview/${task.id}`)}
                    >
                      <Eye className="h-3 w-3 mr-1" /> View Details
                    </Button>
                  </div>
                </div>
              );
            })
          )}

          {/* Mobile Pagination */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="text-slate-500 font-medium text-[11px]">
              Page <span className="font-bold text-slate-700 dark:text-slate-200">{currentPage}</span> of <span className="font-bold text-slate-700 dark:text-slate-200">{Math.ceil(totalCount / entriesPerPage) || 1}</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1 || isLoading}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="h-8 px-2.5 text-xs rounded-lg dark:border-slate-800"
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= Math.ceil(totalCount / entriesPerPage) || isLoading}
                onClick={() => setCurrentPage(p => p + 1)}
                className="h-8 px-2.5 text-xs rounded-lg dark:border-slate-800"
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Box */}
      <ConfirmationDeleteBox
        isOpen={!!deleteTaskId}
        onClose={() => setDeleteTaskId(null)}
        onConfirm={confirmDelete}
        isDeleting={isDeleting}
        title="Delete Task"
        description="Are you sure you want to delete this task? This action cannot be undone."
      />
    </motion.div>
  );
}
