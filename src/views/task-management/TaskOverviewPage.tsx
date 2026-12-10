import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { taskService } from '@/services/taskService';
import { Task, TaskComment } from '@/types/tasks';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ArrowLeft, Edit3, MessageSquare, ClipboardList, History, 
  Calendar, User, Tag, Briefcase, FileText, ChevronRight, CheckCircle2,
  Clock, Plus, MessageCircle, AlertTriangle, Check
} from 'lucide-react';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

const STATUS_STYLES: Record<string, string> = {
  'To Do': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200',
  'In Progress': 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 border-blue-200',
  'Completed': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 border-emerald-200',
  'Cancelled': 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 border-rose-200',
  'TO_DO': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200',
  'IN_PROGRESS': 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 border-blue-200',
  'COMPLETED': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 border-emerald-200',
  'CANCELLED': 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300 border-rose-200',
};

const PRIORITY_STYLES: Record<string, string> = {
  High: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400',
  Medium: 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400',
  Low: 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400',
};

export default function TaskOverviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SUBTASKS' | 'COMMENTS' | 'HISTORY'>('OVERVIEW');
  const [newComment, setNewComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Fetch task details
  const { data: task, isLoading: loading } = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskService.getTaskById(id!),
    enabled: !!id,
  });

  const addCommentMutation = useMutation({
    mutationFn: ({ taskId, content }: { taskId: string; content: string }) =>
      taskService.addComment(taskId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (newStatus: Task['status']) =>
      taskService.updateTask(task!.id, { status: newStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const handleStatusChange = async (newStatus: Task['status']) => {
    if (!task || task.status === newStatus) return;
    const toastId = toast.loading(`Updating status to ${newStatus}...`);
    try {
      await updateStatusMutation.mutateAsync(newStatus);
      toast.success(`Task status updated to ${newStatus}`, { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to update task status', { id: toastId });
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !task) return;

    setSubmittingComment(true);
    const toastId = toast.loading('Posting comment...');
    try {
      await addCommentMutation.mutateAsync({ taskId: task.id, content: newComment.trim() });
      setNewComment('');
      toast.success('Comment posted successfully', { id: toastId });
    } catch (err: any) {
      toast.error(err.message || 'Failed to post comment', { id: toastId });
    } finally {
      setSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-slate-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-slate-500 font-medium">Loading task...</span>
        </div>
      </div>
    );
  }

  if (!task) return null;

  return (
    <div className="p-6 space-y-6 w-full animate-in fade-in duration-300">
      {/* Breadcrumb & Navigation matching Agency Enquiry */}
      <div className="flex items-center justify-between">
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
              <BreadcrumbPage className="dark:text-slate-300 font-semibold font-mono">
                {task.taskNumber || `#${task.id}`}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <Button
          variant="outline"
          onClick={() => navigate(-1)}
          className="inline-flex items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ArrowLeft className="mr-2 h-3.5 w-3.5" />
          Back
        </Button>
      </div>

      {/* Main Details Card */}
      <Card className="overflow-hidden bg-card border-slate-200/80 dark:border-slate-850 shadow-lg rounded-2xl">
        <div className="p-8 border-b border-slate-100 dark:border-slate-850 bg-gradient-to-r from-slate-50/20 via-transparent to-slate-50/10 dark:from-slate-900/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="text-left space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {task.taskNumber || `#${task.id}`}
                </span>
                <Badge variant="outline" className="text-xs uppercase tracking-wider font-semibold">
                  {task.type}
                </Badge>
                <span className="text-xs text-slate-400 font-medium">Created: {new Date(task.createdAt).toLocaleDateString()}</span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {task.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <User className="h-4 w-4" /> Assignee: <span className="font-semibold text-slate-700 dark:text-slate-300">{task.assignedTo || 'Unassigned'}</span>
                </span>
                {task.assignedBy && (
                  <span className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-800 pl-4">
                    Assigned By: <span className="font-semibold text-slate-700 dark:text-slate-300">{task.assignedBy}</span>
                  </span>
                )}
                {task.category && (
                  <span className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-800 pl-4">
                    <Tag className="h-4 w-4" /> Category: <span className="font-semibold text-slate-700 dark:text-slate-300">{task.category}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Badges & Actions */}
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-end gap-1.5">
                <Select
                  value={task.status}
                  onValueChange={(val: any) => handleStatusChange(val)}
                >
                  <SelectTrigger className={cn("h-7 text-xs font-bold rounded-full px-3 border shadow-xs bg-background cursor-pointer", STATUS_STYLES[task.status])}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="To Do">To Do</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>

                <span className={cn("px-2.5 py-0.5 rounded text-[11px] font-bold border uppercase tracking-wider", PRIORITY_STYLES[task.priority])}>
                  {task.priority} Priority
                </span>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/task-management/edit/${task.id}`)}
                className="gap-2 border-slate-200 dark:border-slate-800 font-bold uppercase text-xs h-9 px-4 rounded-xl cursor-pointer"
              >
                <Edit3 className="h-4 w-4" style={{ color: primaryColor }} />
                Edit Task
              </Button>
            </div>
          </div>

          {/* Overdue alert banner if applicable */}
          {task.dueDate && task.status !== 'Completed' && task.status !== 'Cancelled' && new Date(task.dueDate) < new Date() && (
            <div className="mt-5 flex items-center gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-400 text-xs font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>This task was due on {task.dueDate} and is currently overdue. Please review or adjust its stage.</span>
            </div>
          )}

          {/* Tabs Navigation */}
          <div className="flex gap-6 mt-8 border-t border-slate-100 dark:border-slate-850 pt-6">
            {[
              { id: 'OVERVIEW', label: 'Overview', icon: FileText },
              { id: 'SUBTASKS', label: `Subtasks (${task.subtasks?.length || 0})`, icon: ClipboardList },
              { id: 'COMMENTS', label: `Comments (${task.comments?.length || 0})`, icon: MessageSquare },
              { id: 'HISTORY', label: 'Activities', icon: History }
            ].map((t) => {
              const isActive = activeTab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={cn(
                    "pb-2 text-sm font-bold tracking-wider relative transition-colors duration-200 cursor-pointer flex items-center gap-2",
                    isActive ? "text-primary border-b-2" : "text-slate-400 hover:text-slate-850 dark:hover:text-slate-200"
                  )}
                  style={isActive ? { color: primaryColor, borderBottomColor: primaryColor } : {}}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Contents */}
        <div className="p-8 text-left min-h-[300px]">
          {activeTab === 'OVERVIEW' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Meta details */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Scheduling Details</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="border border-slate-100 dark:border-slate-850 p-4 rounded-xl space-y-1">
                      <span className="text-xs text-slate-400 block font-semibold">Start Date</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-sm">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {task.startDate || 'Not set'}
                      </span>
                    </div>
                    <div className="border border-slate-100 dark:border-slate-850 p-4 rounded-xl space-y-1">
                      <span className="text-xs text-slate-400 block font-semibold">Due Date</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-sm">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        {task.dueDate || 'Not set'}
                      </span>
                    </div>
                    <div className="border border-slate-100 dark:border-slate-850 p-4 rounded-xl space-y-1">
                      <span className="text-xs text-slate-400 block font-semibold">Estimated Hours</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-sm">
                        <Clock className="h-4 w-4 text-slate-400" />
                        {task.estimatedHours ? `${task.estimatedHours} hrs` : 'Not specified'}
                      </span>
                    </div>
                    <div className="border border-slate-100 dark:border-slate-850 p-4 rounded-xl space-y-1">
                      <span className="text-xs text-slate-400 block font-semibold">Assigned Date</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-sm">
                        <User className="h-4 w-4 text-slate-400" />
                        {task.assignedDate ? new Date(task.assignedDate).toLocaleDateString() : 'Not assigned'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* References */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Relations</h3>
                  <div className="border border-slate-100 dark:border-slate-850 p-4 rounded-xl flex items-center gap-4">
                    <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                      <Briefcase className="h-5 w-5 text-indigo-500" />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-xs text-slate-400 block font-semibold">{task.relatedToType || 'Related Reference'}</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                        {task.relatedTo || 'None'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-850">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Description</h3>
                <div className="p-6 bg-slate-50/50 dark:bg-slate-900/30 border rounded-2xl text-slate-650 dark:text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">
                  {task.description || 'No description provided for this task.'}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'SUBTASKS' && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-2">Checklist Items</h3>
              {task.subtasks && task.subtasks.length > 0 ? (
                <div className="space-y-2 w-full">
                  {task.subtasks.map((sub) => (
                    <div key={sub.id} className="flex items-center gap-3 p-3 border rounded-xl bg-slate-50/30 dark:bg-slate-900/20">
                      <input 
                        type="checkbox" 
                        checked={sub.completed} 
                        readOnly 
                        className="rounded border-slate-300 text-primary focus:ring-primary h-4 w-4"
                      />
                      <span className={cn("text-sm font-medium text-slate-700 dark:text-slate-300", sub.completed && "line-through text-slate-400")}>
                        {sub.title}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-450 border border-dashed rounded-2xl">
                  <ClipboardList className="h-10 w-10 text-slate-300 mb-2" />
                  <p className="text-sm font-medium">No checklist subtasks declared for this task.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'COMMENTS' && (
            <div className="space-y-6 w-full">
              {/* Comment submission form */}
              <form onSubmit={handleAddComment} className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Add Comment</h3>
                <Textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Post operational update, notes, or query..."
                  rows={3}
                  className="bg-slate-50/50 dark:bg-slate-900/30"
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={submittingComment || !newComment.trim()}
                    style={{ backgroundColor: primaryColor, color: '#fff' }}
                    className="font-bold gap-2 text-xs uppercase"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Post Comment
                  </Button>
                </div>
              </form>

              {/* Comments list */}
              <div className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-850">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Comments History</h3>
                {task.comments && task.comments.length > 0 ? (
                  <div className="space-y-4">
                    {task.comments.map((comm) => (
                      <div key={comm.id} className="flex gap-4 p-4 border rounded-2xl bg-slate-50/30 dark:bg-slate-900/10">
                        <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 flex-shrink-0">
                          {comm.user.split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase()}
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{comm.user}</span>
                            <span className="text-[11px] text-slate-400 font-semibold">{new Date(comm.createdAt).toLocaleString()}</span>
                          </div>
                          <p className="text-slate-650 dark:text-slate-350 text-sm whitespace-pre-wrap leading-relaxed pt-1">
                            {comm.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-slate-450">
                    <MessageSquare className="h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-sm font-medium">No comments posted yet.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'HISTORY' && (
            <div className="space-y-6 w-full">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-2">Audit Activities</h3>
              {task.activities && task.activities.length > 0 ? (
                <div className="relative border-l border-slate-200 dark:border-slate-800 pl-6 ml-3 space-y-6">
                  {task.activities.map((act) => (
                    <div key={act.id} className="relative space-y-1">
                      {/* Timeline dot */}
                      <span className="absolute -left-[31px] top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border bg-card shadow-sm" style={{ borderColor: primaryColor }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: primaryColor }}></span>
                      </span>
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200">{act.type}</span>
                        <span className="text-xs text-slate-400 font-semibold">{act.date}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-450 leading-relaxed">
                        {act.details} by <span className="font-semibold text-slate-600 dark:text-slate-300">{act.user}</span>
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-slate-450">
                  <History className="h-8 w-8 text-slate-300 mb-2" />
                  <p className="text-sm font-medium">No operational history logs recorded.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
