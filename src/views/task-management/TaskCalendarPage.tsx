import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';
import { Task } from '@/types/tasks';
import { 
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle2, Clock, 
  AlertCircle, Tag, Plus, Check, Play, FileText, ArrowRight, User, ExternalLink,
  Layers, Filter, Sparkles, ListFilter, CalendarDays
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { 
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, 
  eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths 
} from 'date-fns';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

const STATUS_COLORS: Record<string, { dot: string; bg: string; text: string }> = {
  'To Do': { dot: 'bg-slate-500', bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' },
  'TO_DO': { dot: 'bg-slate-500', bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300' },
  'In Progress': { dot: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300' },
  'IN_PROGRESS': { dot: 'bg-blue-500', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300' },
  'Completed': { dot: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300' },
  'COMPLETED': { dot: 'bg-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-300' },
  'Cancelled': { dot: 'bg-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300' },
  'CANCELLED': { dot: 'bg-rose-500', bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-300' },
  'Pending': { dot: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300' },
  'PENDING': { dot: 'bg-amber-500', bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-300' },
};

const PRIORITY_STYLES: Record<string, string> = {
  Critical: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/20 dark:text-purple-400',
  CRITICAL: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/20 dark:text-purple-400',
  High: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400',
  HIGH: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400',
  Medium: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400',
  Low: 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400',
  LOW: 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400',
};

// Helper: safely normalize any date or ISO string to YYYY-MM-DD
const normalizeDateStr = (val?: string | null): string | null => {
  if (!val) return null;
  const match = String(val).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
};

// Helper: determine the primary display date for a task
const getTaskPrimaryDate = (task: Task): string => {
  return (
    normalizeDateStr(task.dueDate) ||
    normalizeDateStr(task.startDate) ||
    normalizeDateStr(task.assignedDate) ||
    normalizeDateStr(task.createdAt) ||
    format(new Date(), 'yyyy-MM-dd')
  );
};

export default function TaskCalendarPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const authUser = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  const currentUserId = useMemo(() => {
    const rawId = authUser?.id ?? authUser?.user_id ?? localStorage.getItem('userId') ?? localStorage.getItem('user_id');
    const parsed = Number(rawId);
    return !isNaN(parsed) && parsed > 0 ? parsed : null;
  }, [authUser]);

  // Scope filter: 'assigned_to_me' | 'assigned_by_me' | 'all'
  const [scope, setScope] = useState<'assigned_to_me' | 'assigned_by_me' | 'all'>('assigned_by_me');

  // Right panel view tab: 'selected' | 'month' | 'all'
  const [panelTab, setPanelTab] = useState<'selected' | 'month' | 'all'>('selected');

  // Compute effective assigned_to / assigned_by query filter
  const effectiveParams = useMemo(() => {
    if (scope === 'assigned_to_me' && currentUserId) {
      return { assigned_to: currentUserId };
    }
    if (scope === 'assigned_by_me' && currentUserId) {
      return { assigned_by: currentUserId };
    }
    return {};
  }, [scope, currentUserId]);

  // Fetch tasks for the calendar view
  const { data: responseData, isLoading } = useQuery({
    queryKey: ['tasks', 'calendar', scope, effectiveParams],
    queryFn: () => taskService.getTasks({ ...effectiveParams, page_size: 200 }),
  });

  // KPI count for Assigned to Me
  const { data: assignedToMeCountData } = useQuery({
    queryKey: ['tasks', 'count', 'assigned_to_me', currentUserId],
    queryFn: () => taskService.getTasks(currentUserId ? { assigned_to: currentUserId, page_size: 1 } : { page_size: 1 }),
    enabled: !!currentUserId,
    staleTime: 30 * 1000,
  });

  // KPI count for Assigned by Me
  const { data: assignedByMeCountData } = useQuery({
    queryKey: ['tasks', 'count', 'assigned_by_me', currentUserId],
    queryFn: () => taskService.getTasks(currentUserId ? { assigned_by: currentUserId, page_size: 1 } : { page_size: 1 }),
    enabled: !!currentUserId,
    staleTime: 30 * 1000,
  });

  const tasks = responseData?.results || [];

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Task['status'] }) =>
      taskService.updateTask(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Generate calendar days
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = useMemo(() => {
    return eachDayOfInterval({ start: startDate, end: endDate });
  }, [startDate, endDate]);

  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
  const setToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today);
  };

  // Group tasks by date string (YYYY-MM-DD), supporting date ranges, fallback dates, and robust mapping
  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};

    const addTaskToDate = (dateKey: string, task: Task) => {
      if (!map[dateKey]) map[dateKey] = [];
      if (!map[dateKey].some(t => t.id === task.id)) {
        map[dateKey].push(task);
      }
    };

    tasks.forEach(task => {
      const startKey = normalizeDateStr(task.startDate);
      const dueKey = normalizeDateStr(task.dueDate);
      const fallbackKey = normalizeDateStr(task.assignedDate) || normalizeDateStr(task.createdAt);

      if (startKey && dueKey) {
        try {
          const startDateObj = new Date(`${startKey}T00:00:00`);
          const dueDateObj = new Date(`${dueKey}T00:00:00`);

          if (!isNaN(startDateObj.getTime()) && !isNaN(dueDateObj.getTime())) {
            const minDate = startDateObj <= dueDateObj ? startDateObj : dueDateObj;
            const maxDate = startDateObj <= dueDateObj ? dueDateObj : startDateObj;
            const diffDays = Math.round((maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));

            if (diffDays <= 62) {
              const rangeDays = eachDayOfInterval({ start: minDate, end: maxDate });
              rangeDays.forEach(d => {
                addTaskToDate(format(d, 'yyyy-MM-dd'), task);
              });
            } else {
              addTaskToDate(startKey, task);
              addTaskToDate(dueKey, task);
            }
          } else {
            addTaskToDate(dueKey, task);
            addTaskToDate(startKey, task);
          }
        } catch {
          addTaskToDate(dueKey, task);
          addTaskToDate(startKey, task);
        }
      } else if (dueKey) {
        addTaskToDate(dueKey, task);
      } else if (startKey) {
        addTaskToDate(startKey, task);
      } else if (fallbackKey) {
        addTaskToDate(fallbackKey, task);
      }
    });

    return map;
  }, [tasks]);

  // Aggregate months with tasks to guide the user when viewing an empty month
  const monthsWithTasks = useMemo(() => {
    const monthCounts: Record<string, { count: number; date: Date; name: string }> = {};
    tasks.forEach(task => {
      const primaryDateStr = getTaskPrimaryDate(task);
      const [y, m] = primaryDateStr.split('-');
      if (y && m) {
        const key = `${y}-${m}`;
        if (!monthCounts[key]) {
          const d = new Date(Number(y), Number(m) - 1, 1);
          monthCounts[key] = {
            count: 0,
            date: d,
            name: format(d, 'MMMM yyyy'),
          };
        }
        monthCounts[key].count += 1;
      }
    });
    return monthCounts;
  }, [tasks]);

  const currentMonthKey = format(currentDate, 'yyyy-MM');
  const tasksInCurrentMonth = useMemo(() => {
    return tasks.filter(task => {
      const pDate = getTaskPrimaryDate(task);
      return pDate.startsWith(currentMonthKey);
    });
  }, [tasks, currentMonthKey]);

  // Suggested month when the currently viewed month has 0 tasks but tasks exist in API
  const suggestedMonth = useMemo(() => {
    if (tasksInCurrentMonth.length > 0 || tasks.length === 0) return null;
    const keys = Object.keys(monthsWithTasks).sort().reverse();
    if (keys.length > 0) {
      return monthsWithTasks[keys[0]];
    }
    return null;
  }, [tasksInCurrentMonth, monthsWithTasks, tasks]);

  // Jump to a specific month and select an active date in it
  const jumpToMonth = (targetDate: Date) => {
    setCurrentDate(targetDate);
    const targetKey = format(targetDate, 'yyyy-MM');
    const firstTask = tasks.find(t => getTaskPrimaryDate(t).startsWith(targetKey));
    if (firstTask) {
      const dStr = getTaskPrimaryDate(firstTask);
      const [y, m, d] = dStr.split('-').map(Number);
      setSelectedDate(new Date(y, m - 1, d));
    } else {
      setSelectedDate(targetDate);
    }
    setPanelTab('selected');
  };

  // Jump directly to a task's date
  const jumpToTaskDate = (task: Task) => {
    const dStr = getTaskPrimaryDate(task);
    const [y, m, d] = dStr.split('-').map(Number);
    const targetDate = new Date(y, m - 1, d);
    setCurrentDate(targetDate);
    setSelectedDate(targetDate);
    setPanelTab('selected');
  };

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  const selectedTasks = tasksByDate[selectedDateStr] || [];

  const handleTaskComplete = async (id: string) => {
    const toastId = toast.loading('Marking task as completed...');
    try {
      await updateStatusMutation.mutateAsync({ id, status: 'Completed' });
      toast.success('Task marked as Completed', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to complete task', { id: toastId });
    }
  };

  const getInitials = (name?: string) => {
    if (!name || name === 'Unassigned') return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  // Render a task item in the right panel
  const renderTaskCard = (task: Task, idx: number, showJumpButton: boolean = false) => {
    const statusConfig = STATUS_COLORS[task.status] || STATUS_COLORS['To Do'];
    const pDate = getTaskPrimaryDate(task);

    return (
      <motion.div
        key={task.id}
        initial={{ opacity: 0, x: 15 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -15 }}
        transition={{ duration: 0.18, delay: idx * 0.03 }}
        className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-card p-3.5 shadow-xs space-y-2.5 hover:border-slate-300 dark:hover:border-slate-700 transition-all cursor-pointer group"
        onClick={() => navigate(`/task-management/overview/${task.id}`)}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] font-bold text-slate-500">
              {task.taskNumber || `TASK-${task.id}`}
            </span>
            <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100 leading-snug group-hover:text-primary transition-colors">
              {task.title}
            </h4>
          </div>
          <span 
            className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0", statusConfig.bg, statusConfig.text)}
          >
            {task.status}
          </span>
        </div>

        {task.description && (
          <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}

        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <div 
              className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              {getInitials(task.assignedTo)}
            </div>
            <span className="font-medium truncate max-w-[110px]" title={task.assignedTo}>
              {task.assignedTo || 'Unassigned'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {pDate}
            </span>
            <span className={cn("px-1.5 py-0.5 rounded border text-[10px] font-bold", PRIORITY_STYLES[task.priority])}>
              {task.priority}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          {showJumpButton ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 text-[10px] px-2 gap-1 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/20 rounded-lg cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                jumpToTaskDate(task);
              }}
            >
              <CalendarIcon className="h-3 w-3" />
              Go to Date
            </Button>
          ) : <div />}

          {task.status !== 'Completed' && (
            <Button 
              size="sm" 
              variant="outline" 
              className="h-6 text-[10px] px-2 gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 rounded-lg cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                handleTaskComplete(task.id);
              }}
            >
              <Check className="h-3 w-3" />
              Mark Complete
            </Button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 px-3 sm:px-6">
      {/* Breadcrumb Navigation */}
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
            <BreadcrumbPage className="dark:text-slate-300 font-semibold">Task Calendar</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="text-lg sm:text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Task Calendar
            </h2>
            <div className="text-[10px] font-bold tracking-widest mt-0.5 sm:mt-1 uppercase" style={{ color: primaryColor }}>
              SCHEDULES, DEADLINES & COMMITMENTS
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
            {/* Scope Filter Switch with Live Counts */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold gap-1 overflow-x-auto no-scrollbar w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setScope('assigned_to_me')}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5",
                  scope === 'assigned_to_me' 
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                )}
              >
                <span>Assigned to Me</span>
                {assignedToMeCountData?.count !== undefined && (
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.2 rounded-full font-mono",
                    scope === 'assigned_to_me' ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  )}>
                    {assignedToMeCountData.count}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setScope('assigned_by_me')}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5",
                  scope === 'assigned_by_me' 
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                )}
              >
                <span>Assigned by Me</span>
                {assignedByMeCountData?.count !== undefined && (
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold",
                    scope === 'assigned_by_me' ? "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  )}>
                    {assignedByMeCountData.count}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setScope('all')}
                className={cn(
                  "px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5",
                  scope === 'all' 
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm" 
                    : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                )}
              >
                <span>All Tasks</span>
              </button>
            </div>

            <Button
              onClick={() => navigate(`/task-management/create?date=${selectedDateStr}&from=calendar`)}
              className="w-full sm:w-auto text-white font-semibold text-xs h-9 px-4 gap-2 rounded-xl shadow-sm cursor-pointer justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          </div>
        </div>
      </div>

      {/* Smart Month Notification Banner if current month is empty */}
      {suggestedMonth && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-r from-blue-50/90 to-indigo-50/80 dark:from-blue-950/40 dark:to-indigo-950/30 text-blue-900 dark:text-blue-100 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/60 text-blue-600 dark:text-blue-300 shrink-0">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-xs sm:text-sm">
                No tasks scheduled in {format(currentDate, 'MMMM yyyy')}
              </div>
              <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">
                Found {suggestedMonth.count} task{suggestedMonth.count > 1 ? 's' : ''} in <span className="font-semibold underline">{suggestedMonth.name}</span> for this filter.
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => jumpToMonth(suggestedMonth.date)}
            className="text-xs h-8 px-4 rounded-xl font-bold shrink-0 cursor-pointer text-white shadow-xs"
            style={{ backgroundColor: primaryColor }}
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            Jump to {suggestedMonth.name} ({suggestedMonth.count})
          </Button>
        </motion.div>
      )}

      {/* Calendar Grid & Details View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid Area */}
        <Card className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden bg-card">
          <CardContent className="p-3 sm:p-4 md:p-6">
            {/* Calendar Controls */}
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <CalendarIcon className="h-5 w-5" style={{ color: primaryColor }} />
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {format(currentDate, 'MMMM yyyy')}
                </h2>
                <Badge variant="outline" className="font-mono text-[10px] font-bold px-2 py-0.5 ml-1">
                  {tasksInCurrentMonth.length} {tasksInCurrentMonth.length === 1 ? 'task' : 'tasks'}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Quick Jump to Suggested Month if viewing another month */}
                {suggestedMonth && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs font-semibold px-2.5 rounded-xl border-blue-200 dark:border-blue-900/60 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer hidden sm:flex items-center gap-1"
                    onClick={() => jumpToMonth(suggestedMonth.date)}
                  >
                    <span>{suggestedMonth.name}</span>
                    <span className="font-mono bg-blue-100 dark:bg-blue-900/80 px-1.5 py-0.2 rounded-full text-[10px]">
                      {suggestedMonth.count}
                    </span>
                  </Button>
                )}

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-slate-600 dark:text-slate-400 rounded-lg cursor-pointer" 
                    onClick={prevMonth}
                    title="Previous Month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 text-xs font-semibold px-3 text-slate-700 dark:text-slate-300 rounded-lg cursor-pointer" 
                    onClick={setToday}
                  >
                    Today
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-slate-600 dark:text-slate-400 rounded-lg cursor-pointer" 
                    onClick={nextMonth}
                    title="Next Month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-1 text-center mb-2">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
                <span key={d} className="text-xs font-bold text-slate-400 uppercase tracking-wider py-2">
                  {d}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 bg-slate-100/60 dark:bg-slate-900/40 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              {days.map((day, idx) => {
                const isSelected = isSameDay(day, selectedDate);
                const isCurrentMonth = isSameMonth(day, currentDate);
                const isToday = isSameDay(day, new Date());
                const dateKey = format(day, 'yyyy-MM-dd');
                const dayTasks = tasksByDate[dateKey] || [];

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedDate(day);
                      setPanelTab('selected');
                    }}
                    onDoubleClick={() => navigate(`/task-management/create?date=${dateKey}&from=calendar`)}
                    className={cn(
                      "min-h-[56px] sm:min-h-[90px] md:min-h-[115px] flex flex-col justify-between p-1 sm:p-2 rounded-lg sm:rounded-xl transition-all text-left relative outline-none border cursor-pointer",
                      isCurrentMonth ? "bg-card hover:bg-slate-50/80 dark:hover:bg-slate-800/40" : "bg-slate-50/40 dark:bg-slate-900/20 text-muted-foreground/40",
                      isSelected ? "border-primary shadow-sm" : "border-slate-100 dark:border-slate-800/70"
                    )}
                    style={{ 
                      borderColor: isSelected ? primaryColor : undefined,
                      boxShadow: isSelected ? `0 0 0 2px ${primaryColor}25` : undefined
                    }}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={cn(
                        "text-xs md:text-sm font-bold flex items-center justify-center h-6 w-6 rounded-full transition-colors",
                        isToday && "text-white font-extrabold shadow-xs",
                        !isCurrentMonth && "opacity-40"
                      )}
                      style={{ backgroundColor: isToday ? primaryColor : undefined }}
                      >
                        {format(day, 'd')}
                      </span>
                      {dayTasks.length > 0 && (
                        <span 
                          className={cn(
                            "text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full",
                            isSelected 
                              ? "text-white" 
                              : "text-slate-700 dark:text-slate-200 bg-slate-200/80 dark:bg-slate-800"
                          )}
                          style={{ backgroundColor: isSelected ? primaryColor : undefined }}
                        >
                          {dayTasks.length}
                        </span>
                      )}
                    </div>

                    {/* Task Previews on Desktop */}
                    <div className="hidden md:flex flex-col gap-1 w-full mt-2 overflow-hidden">
                      {dayTasks.slice(0, 3).map((task) => {
                        const statusConfig = STATUS_COLORS[task.status] || STATUS_COLORS['To Do'];
                        return (
                          <div
                            key={task.id}
                            className="text-[10px] leading-tight truncate px-1.5 py-0.5 rounded-md font-medium flex items-center gap-1 border border-slate-200/60 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                            title={`${task.taskNumber || ''} - ${task.title}`}
                          >
                            <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", statusConfig.dot)} />
                            <span className="truncate">{task.title}</span>
                          </div>
                        );
                      })}
                      {dayTasks.length > 3 && (
                        <div className="text-[9px] font-bold text-slate-400 px-1">
                          +{dayTasks.length - 3} more
                        </div>
                      )}
                    </div>

                    {/* Mobile Dots */}
                    <div className="flex md:hidden flex-wrap gap-0.5 mt-1 justify-center w-full">
                      {dayTasks.map((task) => {
                        const statusConfig = STATUS_COLORS[task.status] || STATUS_COLORS['To Do'];
                        return (
                          <span
                            key={task.id}
                            className={cn("h-1.5 w-1.5 rounded-full", statusConfig.dot)}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Selected Day / Month / All Tasks Panel */}
        <div className="space-y-4">
          <Card className="rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm bg-card overflow-hidden">
            <CardContent className="p-5 space-y-4">
              {/* Tab navigation for right panel */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold overflow-x-auto no-scrollbar w-full">
                  <button
                    type="button"
                    onClick={() => setPanelTab('selected')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0",
                      panelTab === 'selected'
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    Selected Date ({selectedTasks.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelTab('month')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0",
                      panelTab === 'month'
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    Month ({tasksInCurrentMonth.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPanelTab('all')}
                    className={cn(
                      "px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0",
                      panelTab === 'all'
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm"
                        : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    )}
                  >
                    All ({tasks.length})
                  </button>
                </div>
              </div>

              {/* View 1: Tasks for Selected Date */}
              {panelTab === 'selected' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">
                        {format(selectedDate, 'EEEE')}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(selectedDate, 'do MMMM yyyy')}
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5 shrink-0 font-bold">
                      {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'}
                    </Badge>
                  </div>

                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    <AnimatePresence mode="popLayout">
                      {selectedTasks.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground text-xs flex flex-col items-center justify-center gap-3">
                          <CalendarIcon className="h-9 w-9 opacity-25" />
                          <div className="space-y-1">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              No tasks scheduled for {format(selectedDate, 'do MMMM yyyy')}.
                            </span>
                            {suggestedMonth && (
                              <p className="text-[11px] text-muted-foreground">
                                You have {suggestedMonth.count} tasks in {suggestedMonth.name}.
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 mt-1 flex-wrap justify-center">
                            {suggestedMonth && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => jumpToMonth(suggestedMonth.date)}
                                className="text-xs font-semibold rounded-xl h-8 gap-1.5 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/60"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                Go to {suggestedMonth.name}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPanelTab('all')}
                              className="text-xs font-semibold rounded-xl h-8 gap-1.5"
                            >
                              <ListFilter className="h-3.5 w-3.5" />
                              View All {tasks.length} Tasks
                            </Button>
                          </div>

                          <Button
                            size="sm"
                            onClick={() => navigate(`/task-management/create?date=${selectedDateStr}&from=calendar`)}
                            className="mt-1 text-xs font-semibold rounded-xl h-8 gap-1.5 text-white"
                            style={{ backgroundColor: primaryColor }}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Task on this Date
                          </Button>
                        </div>
                      ) : (
                        selectedTasks.map((task, idx) => renderTaskCard(task, idx, false))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* View 2: Tasks for Current Month */}
              {panelTab === 'month' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">
                        {format(currentDate, 'MMMM yyyy')}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        All tasks scheduled in this month
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5 shrink-0 font-bold">
                      {tasksInCurrentMonth.length} {tasksInCurrentMonth.length === 1 ? 'task' : 'tasks'}
                    </Badge>
                  </div>

                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    <AnimatePresence mode="popLayout">
                      {tasksInCurrentMonth.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground text-xs flex flex-col items-center justify-center gap-3">
                          <CalendarIcon className="h-9 w-9 opacity-25" />
                          <div className="space-y-1">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              No tasks in {format(currentDate, 'MMMM yyyy')}.
                            </span>
                            {suggestedMonth && (
                              <p className="text-[11px] text-muted-foreground">
                                Active tasks exist in {suggestedMonth.name} ({suggestedMonth.count}).
                              </p>
                            )}
                          </div>
                          {suggestedMonth && (
                            <Button
                              size="sm"
                              onClick={() => jumpToMonth(suggestedMonth.date)}
                              className="text-xs font-semibold rounded-xl h-8 gap-1.5 text-white"
                              style={{ backgroundColor: primaryColor }}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Jump to {suggestedMonth.name}
                            </Button>
                          )}
                        </div>
                      ) : (
                        tasksInCurrentMonth.map((task, idx) => renderTaskCard(task, idx, true))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* View 3: All API Tasks */}
              {panelTab === 'all' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1">
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">
                        All Loaded Tasks
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Click 'Go to Date' to view on calendar
                      </p>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs px-2.5 py-0.5 shrink-0 font-bold">
                      {tasks.length} total
                    </Badge>
                  </div>

                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    <AnimatePresence mode="popLayout">
                      {tasks.length === 0 ? (
                        <div className="text-center py-10 text-muted-foreground text-xs flex flex-col items-center justify-center gap-2">
                          <CalendarIcon className="h-9 w-9 opacity-25" />
                          <span>No tasks found for this filter.</span>
                        </div>
                      ) : (
                        tasks.map((task, idx) => renderTaskCard(task, idx, true))
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
