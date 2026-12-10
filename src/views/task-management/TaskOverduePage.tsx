import React, { useEffect, useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { useTaskStore } from '@/store/useTaskStore';
import { Task } from '@/types/tasks';
import { 
  AlertTriangle, Check, Calendar, User, Clock, Tag, RefreshCw, Trash2, Edit2, Play, FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { format, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

const PRIORITY_BADGES: Record<string, string> = {
  High: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400',
  Medium: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400',
  Low: 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400',
};

const TYPE_ICONS: Record<string, React.ElementType> = {
  Task: FileText,
  Call: Clock,
  Meeting: Calendar,
  Email: Tag
};

export default function TaskOverduePage() {
  const { primaryColor } = useStore();
  const { tasks, fetchTasks, updateTask, deleteTask } = useTaskStore();

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Filter tasks that are overdue
  const overdueTasks = useMemo(() => {
    return tasks
      .filter(task => {
        if (task.status === 'Completed' || (task.status as string) === 'COMPLETED') return false;
        const due = new Date(task.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return due < today;
      })
      .map(task => {
        const due = new Date(task.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diff = differenceInDays(today, due);
        return {
          ...task,
          daysOverdue: diff > 0 ? diff : 1
        };
      });
  }, [tasks]);

  const handleComplete = async (id: string) => {
    const toastId = toast.loading('Marking task as completed...');
    try {
      await updateTask(id, { status: 'Completed' });
      toast.success('Task marked as Completed', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to complete task', { id: toastId });
    }
  };

  const handlePostpone = async (task: Task, daysToAdd: number) => {
    const currentDue = new Date(task.dueDate);
    const newDue = new Date(currentDue);
    newDue.setDate(newDue.getDate() + daysToAdd);
    
    const formattedDate = format(newDue, 'yyyy-MM-dd');
    const toastId = toast.loading(`Postponing due date by ${daysToAdd} days...`);
    try {
      await updateTask(task.id, { 
        dueDate: formattedDate,
        status: 'To Do' // reset status back to To Do
      });
      toast.success(`Postponed due date by ${daysToAdd} days (New due date: ${formattedDate})`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to postpone task', { id: toastId });
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: '#ef4444' }}>
            Overdue Tasks
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track operational tasks that missed their scheduled due dates.
          </p>
        </div>
      </div>

      {/* Warnings Panel */}
      <Card className="border-rose-200 dark:border-rose-950 bg-rose-50/20 dark:bg-rose-950/10 shadow-sm overflow-hidden">
        <CardContent className="p-5 flex items-start gap-4">
          <div className="p-3 bg-rose-100 dark:bg-rose-950 text-rose-600 rounded-xl shrink-0">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-rose-800 dark:text-rose-400 text-base">Critical Follow-up Required</h3>
            <p className="text-sm text-rose-700/80 dark:text-rose-500/80 mt-1 max-w-xl">
              There are currently <strong className="font-extrabold">{overdueTasks.length}</strong> tasks that have exceeded their completion deadlines. Please complete them or reschedule using the postpone shortcuts.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Overdue Table - Desktop View */}
      <div className="hidden md:block rounded-xl border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 dark:bg-slate-900/50">
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300 w-[120px]">Task ID</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Task Title</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300 w-[100px]">Priority</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300 w-[130px]">Days Overdue</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300">Assignee</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300 w-[120px]">Due Date</TableHead>
              <TableHead className="font-semibold text-slate-700 dark:text-slate-300 text-right w-[240px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence mode="popLayout">
              {overdueTasks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-slate-500 font-medium">
                    Excellent! You have no overdue tasks at this time.
                  </TableCell>
                </TableRow>
              ) : (
                overdueTasks.map((task) => {
                  const Icon = TYPE_ICONS[task.type] || FileText;
                  return (
                    <TableRow key={task.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                      <TableCell className="font-mono text-xs">{task.id}</TableCell>
                      <TableCell>
                        <div className="font-medium text-slate-900 dark:text-slate-100">{task.title}</div>
                        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                          <Icon className="h-3 w-3 shrink-0" />
                          {task.type}
                          <span className="h-1 w-1 rounded-full bg-slate-300" />
                          {task.category}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold border", PRIORITY_BADGES[task.priority])}>
                          {task.priority}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="destructive" className="font-extrabold text-xs px-2 py-0.5">
                          {task.daysOverdue} {task.daysOverdue === 1 ? 'day' : 'days'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-slate-600 dark:text-slate-400 text-sm font-medium">
                        <span className="flex items-center gap-1.5">
                          <span className="h-5 w-5 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-700">
                            {(task.assignedTo || 'U')[0]}
                          </span>
                          {task.assignedTo || 'Unassigned'}
                        </span>
                      </TableCell>
                      <TableCell className="text-rose-600 dark:text-rose-400 text-xs font-semibold">
                        {task.dueDate}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Postpone quick actions */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" size="sm" className="h-8 text-xs font-medium gap-1 text-slate-600 border-slate-200">
                                <RefreshCw className="h-3 w-3 shrink-0" />
                                Postpone
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handlePostpone(task, 1)}>+1 Day</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handlePostpone(task, 3)}>+3 Days</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handlePostpone(task, 7)}>+1 Week</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <Button
                            size="sm"
                            className="h-8 text-xs font-semibold gap-1.5 text-white"
                            style={{ backgroundColor: '#10b981' }}
                            onClick={() => handleComplete(task.id)}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Complete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>

      {/* Overdue Cards - Mobile View (< md) */}
      <div className="block md:hidden space-y-3">
        {overdueTasks.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
            <Check className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Overdue Tasks</h3>
            <p className="text-xs text-slate-400 mt-1">Excellent! You have no overdue tasks at this time.</p>
          </div>
        ) : (
          overdueTasks.map((task) => {
            const Icon = TYPE_ICONS[task.type] || FileText;

            return (
              <div
                key={task.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
              >
                {/* Header: ID, Priority, Days Overdue */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                        #{task.id}
                      </span>
                      <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold border", PRIORITY_BADGES[task.priority])}>
                        {task.priority}
                      </span>
                      <Badge variant="destructive" className="font-extrabold text-[10px] px-1.5 py-0">
                        {task.daysOverdue} {task.daysOverdue === 1 ? 'day' : 'days'} overdue
                      </Badge>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight truncate">
                      {task.title}
                    </h3>
                  </div>
                </div>

                {/* Details */}
                <div className="space-y-1.5 text-xs py-1">
                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400 font-medium">Type / Category:</span>
                    <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                      <Icon className="h-3 w-3 shrink-0" />
                      {task.type} • {task.category}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400 font-medium">Assignee:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {task.assignedTo || 'Unassigned'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                    <span className="text-slate-400 font-medium">Due Date:</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                      {task.dueDate}
                    </span>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-7 text-xs font-medium gap-1 text-slate-600 border-slate-200">
                        <RefreshCw className="h-3 w-3 shrink-0" />
                        Postpone
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handlePostpone(task, 1)}>+1 Day</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handlePostpone(task, 3)}>+3 Days</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handlePostpone(task, 7)}>+1 Week</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <Button
                    size="sm"
                    className="h-7 text-xs font-semibold gap-1.5 text-white"
                    style={{ backgroundColor: '#10b981' }}
                    onClick={() => handleComplete(task.id)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Complete
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
