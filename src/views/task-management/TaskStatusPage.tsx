import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useUsersDropdown } from '@/hooks/useUsersDropdown';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';
import { Task } from '@/types/tasks';
import { 
  FileText, Clock, Calendar, Tag, User, ChevronRight, ChevronLeft, 
  ArrowRight, ArrowLeft, Plus, Play, CheckCircle2, AlertCircle, Edit, Trash2, Filter,
  Search, ExternalLink, MoreVertical, CheckCircle, AlertTriangle, Layers
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

interface KanbanColumnConfig {
  id: string;
  label: string;
  status: Task['status'];
  badgeBg: string;
  badgeText: string;
  dotColor: string;
  columnBg: string;
  borderHover: string;
}

const COLUMNS: KanbanColumnConfig[] = [
  { 
    id: 'To Do', 
    label: 'To Do', 
    status: 'To Do', 
    badgeBg: 'bg-slate-100 dark:bg-slate-800', 
    badgeText: 'text-slate-700 dark:text-slate-300', 
    dotColor: 'bg-slate-500',
    columnBg: 'bg-slate-50/40 dark:bg-slate-900/20 border-slate-200/80 dark:border-slate-800',
    borderHover: 'hover:border-slate-400'
  },
  { 
    id: 'In Progress', 
    label: 'In Progress', 
    status: 'In Progress', 
    badgeBg: 'bg-blue-50 dark:bg-blue-950/40', 
    badgeText: 'text-blue-700 dark:text-blue-300', 
    dotColor: 'bg-blue-500',
    columnBg: 'bg-blue-50/20 dark:bg-blue-950/10 border-blue-200/60 dark:border-blue-900/40',
    borderHover: 'hover:border-blue-400'
  },
  { 
    id: 'Completed', 
    label: 'Completed', 
    status: 'Completed', 
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/40', 
    badgeText: 'text-emerald-700 dark:text-emerald-300', 
    dotColor: 'bg-emerald-500',
    columnBg: 'bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-200/60 dark:border-emerald-900/40',
    borderHover: 'hover:border-emerald-400'
  },
  { 
    id: 'Cancelled', 
    label: 'Cancelled', 
    status: 'Cancelled', 
    badgeBg: 'bg-rose-50 dark:bg-rose-950/40', 
    badgeText: 'text-rose-700 dark:text-rose-300', 
    dotColor: 'bg-rose-500',
    columnBg: 'bg-rose-50/20 dark:bg-rose-950/10 border-rose-200/60 dark:border-rose-900/40',
    borderHover: 'hover:border-rose-400'
  },
];

const PRIORITY_BADGES: Record<string, { bg: string; text: string; dot: string }> = {
  High: { bg: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200', text: 'text-rose-700 dark:text-rose-400', dot: 'bg-rose-500' },
  Medium: { bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200', text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  Low: { bg: 'bg-blue-50 dark:bg-blue-950/30 border-blue-200', text: 'text-blue-700 dark:text-blue-400', dot: 'bg-blue-500' },
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  Task: FileText,
  Call: Clock,
  Meeting: Calendar,
  Email: Tag
};

export default function TaskStatusPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const authUser = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const currentUserId = useMemo(() => {
    const rawId = authUser?.id ?? authUser?.user_id ?? localStorage.getItem('userId') ?? localStorage.getItem('user_id');
    const parsed = Number(rawId);
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }, [authUser]);

  // Scope filter: 'assigned_to_me' (default) | 'assigned_by_me'
  const [scope, setScope] = useState<'assigned_to_me' | 'assigned_by_me'>('assigned_to_me');
  const [selectedAssignee, setSelectedAssignee] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  // Cached users dropdown query
  const { data: usersData } = useUsersDropdown();
  const users = usersData?.results || [];

  // Compute effective query filters
  const effectiveFilter = useMemo(() => {
    let assigned_to: number | undefined = undefined;
    let assigned_by: number | undefined = undefined;

    if (scope === 'assigned_to_me' && currentUserId) {
      assigned_to = currentUserId;
    } else if (scope === 'assigned_by_me' && currentUserId) {
      assigned_by = currentUserId;
    } else if (selectedAssignee !== 'all') {
      const parsed = Number(selectedAssignee);
      if (!isNaN(parsed) && parsed > 0) {
        assigned_to = parsed;
      }
    }

    return { assigned_to, assigned_by, search: searchQuery.trim() || undefined };
  }, [scope, selectedAssignee, searchQuery, currentUserId]);

  // Column page states
  const [todoPage, setTodoPage] = useState(1);
  const [inProgressPage, setInProgressPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const [cancelledPage, setCancelledPage] = useState(1);

  // Reset pagination on filter change
  useEffect(() => {
    setTodoPage(1);
    setInProgressPage(1);
    setCompletedPage(1);
    setCancelledPage(1);
  }, [effectiveFilter]);

  const PAGE_SIZE = 8;

  // Column queries querying unified Task table directly
  const { data: todoData, isLoading: todoLoading } = useQuery({
    queryKey: ['tasks', 'kanban', 'TO_DO', effectiveFilter, todoPage],
    queryFn: () => taskService.getTasks({ ...effectiveFilter, status: 'TO_DO', page: todoPage, page_size: PAGE_SIZE }),
  });

  const { data: inProgressData, isLoading: inProgressLoading } = useQuery({
    queryKey: ['tasks', 'kanban', 'IN_PROGRESS', effectiveFilter, inProgressPage],
    queryFn: () => taskService.getTasks({ ...effectiveFilter, status: 'IN_PROGRESS', page: inProgressPage, page_size: PAGE_SIZE }),
  });

  const { data: completedData, isLoading: completedLoading } = useQuery({
    queryKey: ['tasks', 'kanban', 'COMPLETED', effectiveFilter, completedPage],
    queryFn: () => taskService.getTasks({ ...effectiveFilter, status: 'COMPLETED', page: completedPage, page_size: PAGE_SIZE }),
  });

  const { data: cancelledData, isLoading: cancelledLoading } = useQuery({
    queryKey: ['tasks', 'kanban', 'CANCELLED', effectiveFilter, cancelledPage],
    queryFn: () => taskService.getTasks({ ...effectiveFilter, status: 'CANCELLED', page: cancelledPage, page_size: PAGE_SIZE }),
  });

  // Direct status update mutation on unified Task model
  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: Task['status'] }) =>
      taskService.updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  // Move task to next or previous stage
  const moveTask = async (task: Task, direction: 'left' | 'right') => {
    const currentIndex = COLUMNS.findIndex(col => 
      col.status === task.status || col.label === task.status
    );
    if (currentIndex === -1) return;

    const nextIndex = currentIndex + (direction === 'right' ? 1 : -1);
    if (nextIndex < 0 || nextIndex >= COLUMNS.length) return;

    const newColumn = COLUMNS[nextIndex];
    const toastId = toast.loading(`Moving "${task.title}" to ${newColumn.label}...`);
    try {
      await updateStatusMutation.mutateAsync({ id: task.id, status: newColumn.status });
      toast.success(`Moved "${task.title}" to ${newColumn.label}`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message || `Failed to move "${task.title}"`, { id: toastId });
    }
  };

  const setDirectStatus = async (task: Task, newStatus: Task['status']) => {
    if (task.status === newStatus) return;
    const toastId = toast.loading(`Updating "${task.title}"...`);
    try {
      await updateStatusMutation.mutateAsync({ id: task.id, status: newStatus });
      toast.success(`Updated status to ${newStatus}`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message || `Failed to update status`, { id: toastId });
    }
  };

  const getInitials = (name?: string) => {
    if (!name || name === 'Unassigned') return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const isOverdue = (dueDateStr?: string, status?: string) => {
    if (!dueDateStr || status === 'Completed' || status === 'Cancelled') return false;
    try {
      const due = new Date(dueDateStr);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return due < now;
    } catch {
      return false;
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb Navigation matching Agency Enquiry */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/">Indra</Link>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/task-management/list">Task Management</Link>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-semibold">Task Status (Kanban)</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card matching Agency Enquiry */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Task Status Board
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              KANBAN WORKFLOW & PIPELINE
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Scope Filter Switch */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setScope('assigned_to_me'); setSelectedAssignee('all'); }}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                  scope === 'assigned_to_me' 
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                )}
              >
                Assigned to Me
              </button>
              <button
                type="button"
                onClick={() => { setScope('assigned_by_me'); setSelectedAssignee('all'); }}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all cursor-pointer",
                  scope === 'assigned_by_me' 
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                )}
              >
                Assigned by Me
              </button>
            </div>

            <Button
              onClick={() => navigate('/task-management/new')}
              className="text-white font-semibold text-xs h-9 px-4 gap-2 rounded-xl shadow-sm cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, number, or description..."
              className="pl-9 h-9 text-xs bg-slate-50/50 dark:bg-slate-900/50 rounded-xl"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-semibold text-muted-foreground">Assignee:</span>
            <div className="w-[185px]">
              <CustomSearchSelect
                options={[
                  { label: 'All Assignees', value: 'all' },
                  ...users.map((u: any, idx: number) => ({
                    label: u.display_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User ${u.id || idx}`,
                    value: String(u.id),
                  }))
                ]}
                value={selectedAssignee}
                onChange={(val) => {
                  const target = val || 'all';
                  setSelectedAssignee(target);
                  if (target !== 'all') {
                    setScope('all');
                  }
                }}
                placeholder="All Assignees"
                className="!h-9 text-xs bg-slate-50/50 dark:bg-slate-900/50"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Kanban Board Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {COLUMNS.map((column, colIdx) => {
          let colTasks: Task[] = [];
          let totalCount = 0;
          let currentPage = 1;
          let setCurrentPage: React.Dispatch<React.SetStateAction<number>> = () => {};
          let isColLoading = false;

          if (column.status === 'To Do') {
            colTasks = todoData?.results || [];
            totalCount = todoData?.count || 0;
            currentPage = todoPage;
            setCurrentPage = setTodoPage;
            isColLoading = todoLoading;
          } else if (column.status === 'In Progress') {
            colTasks = inProgressData?.results || [];
            totalCount = inProgressData?.count || 0;
            currentPage = inProgressPage;
            setCurrentPage = setInProgressPage;
            isColLoading = inProgressLoading;
          } else if (column.status === 'Completed') {
            colTasks = completedData?.results || [];
            totalCount = completedData?.count || 0;
            currentPage = completedPage;
            setCurrentPage = setCompletedPage;
            isColLoading = completedLoading;
          } else if (column.status === 'Cancelled') {
            colTasks = cancelledData?.results || [];
            totalCount = cancelledData?.count || 0;
            currentPage = cancelledPage;
            setCurrentPage = setCancelledPage;
            isColLoading = cancelledLoading;
          }

          const totalPages = Math.ceil(totalCount / PAGE_SIZE) || 1;
          const isFirstColumn = colIdx === 0;
          const isLastColumn = colIdx === COLUMNS.length - 1;

          return (
            <div 
              key={column.id} 
              className={cn(
                "rounded-2xl border p-4 flex flex-col min-h-[580px] transition-all",
                column.columnBg
              )}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", column.dotColor)} />
                  <span className="font-bold text-sm text-slate-800 dark:text-slate-100">
                    {column.label}
                  </span>
                </div>
                <Badge 
                  variant="secondary" 
                  className={cn("font-mono text-xs px-2.5 py-0.5 rounded-full font-bold", column.badgeBg, column.badgeText)}
                >
                  {totalCount}
                </Badge>
              </div>

              {/* Task Cards Column */}
              <div className="flex-1 space-y-3 overflow-y-auto max-h-[640px] pr-1">
                {isColLoading ? (
                  <div className="h-48 flex items-center justify-center text-xs text-muted-foreground">
                    <svg className="animate-spin h-5 w-5 mr-2 text-slate-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Loading tasks...
                  </div>
                ) : (
                  <AnimatePresence mode="popLayout">
                    {colTasks.length === 0 ? (
                      <div className="h-44 flex flex-col items-center justify-center border-2 border-dashed border-slate-200/80 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-muted-foreground">
                        <CheckCircle className="h-6 w-6 text-slate-300 dark:text-slate-700 mb-2" />
                        <span>No tasks in {column.label}</span>
                      </div>
                    ) : (
                      colTasks.map((task, idx) => {
                        const TypeIcon = TYPE_ICONS[task.type] || FileText;
                        const priorityInfo = PRIORITY_BADGES[task.priority] || PRIORITY_BADGES.Medium;
                        const overdue = isOverdue(task.dueDate, task.status);

                        return (
                          <motion.div
                            key={task.id}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.18, delay: idx * 0.02 }}
                            className={cn(
                              "rounded-xl border bg-card p-3.5 shadow-sm space-y-2.5 transition-all hover:shadow-md group relative cursor-pointer",
                              column.borderHover
                            )}
                            onClick={() => navigate(`/task-management/overview/${task.id}`)}
                          >
                            {/* Card Top: Task Number + Priority */}
                            <div className="flex items-center justify-between gap-2">
                              <span 
                                className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-primary transition-colors"
                                title="Click to view task"
                              >
                                {task.taskNumber || `TASK-${task.id}`}
                              </span>

                              <div className="flex items-center gap-1.5">
                                <span className={cn(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                                  priorityInfo.bg, priorityInfo.text
                                )}>
                                  <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", priorityInfo.dot)} />
                                  {task.priority}
                                </span>

                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                    <Button variant="ghost" size="sm" className="h-6 w-6 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md">
                                      <MoreVertical className="h-3.5 w-3.5 text-muted-foreground" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="text-xs">
                                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/task-management/overview/${task.id}`); }}>
                                      View Details
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/task-management/edit/${task.id}`); }}>
                                      Edit Task
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    {COLUMNS.map((targetCol) => (
                                      <DropdownMenuItem 
                                        key={targetCol.status}
                                        disabled={task.status === targetCol.status}
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          setDirectStatus(task, targetCol.status); 
                                        }}
                                      >
                                        Move to {targetCol.label}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>

                            {/* Card Title */}
                            <div>
                              <h4 
                                className="font-bold text-xs text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-primary transition-colors"
                                title={task.title}
                              >
                                {task.title}
                              </h4>
                              {task.description && (
                                <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                                  {task.description}
                                </p>
                              )}
                            </div>

                            {/* Assignee & Type metadata */}
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <div 
                                  className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 shadow-xs"
                                  style={{ backgroundColor: primaryColor }}
                                >
                                  {getInitials(task.assignedTo)}
                                </div>
                                <span className="font-medium truncate max-w-[100px]" title={task.assignedTo}>
                                  {task.assignedTo || 'Unassigned'}
                                </span>
                              </div>

                              <span className="flex items-center gap-1 text-[10px] text-slate-500 font-medium bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                                <TypeIcon className="h-3 w-3 shrink-0" />
                                {task.type}
                              </span>
                            </div>

                            {/* Footer: Due Date & Move Arrows */}
                            <div className="flex items-center justify-between pt-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                                disabled={isFirstColumn}
                                title={isFirstColumn ? 'First stage' : 'Move left'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveTask(task, 'left');
                                }}
                              >
                                <ArrowLeft className="h-3.5 w-3.5 text-slate-500" />
                              </Button>

                              <div className="flex items-center gap-1">
                                {overdue ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-200">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    Overdue: {task.dueDate}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    {task.dueDate || 'No due date'}
                                  </span>
                                )}
                              </div>

                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 w-6 p-0 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                                disabled={isLastColumn}
                                title={isLastColumn ? 'Last stage' : 'Move right'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveTask(task, 'right');
                                }}
                              >
                                <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                              </Button>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                  </AnimatePresence>
                )}
              </div>

              {/* Column Pagination Footer */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200/70 dark:border-slate-800 pt-3 mt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-semibold px-2 gap-1 rounded-lg"
                    disabled={currentPage <= 1 || isColLoading}
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </Button>
                  <span className="text-[11px] font-bold text-slate-500">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-semibold px-2 gap-1 rounded-lg"
                    disabled={currentPage >= totalPages || isColLoading}
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
