import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, NavLink, useSearchParams } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Task } from '@/types/tasks';
import { useUsersDropdown } from '@/hooks/useUsersDropdown';
import { taskService } from '@/services/taskService';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  FileText,
  Layers,
  UserCheck,
  Calendar as CalendarIcon,
  Clock,
  Hash,
  ArrowLeft,
  Save,
  Info,
  Tag,
  CheckCircle2,
  Briefcase
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';
import { toast } from 'sonner';

const TYPE_OPTIONS = [
  { label: 'General Task', value: 'Task' },
  { label: 'Call', value: 'Call' },
  { label: 'Meeting', value: 'Meeting' },
  { label: 'Email', value: 'Email' },
];

const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'Low' },
  { label: 'Medium', value: 'Medium' },
  { label: 'High', value: 'High' },
  { label: 'Critical', value: 'Critical' },
];

const STATUS_OPTIONS = [
  { label: 'To Do', value: 'To Do' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Cancelled', value: 'Cancelled' },
];

const CATEGORY_OPTIONS = [
  { label: 'Development', value: 'Development' },
  { label: 'Design', value: 'Design' },
  { label: 'QA / Testing', value: 'QA / Testing' },
  { label: 'Deployment', value: 'Deployment' },
  { label: 'Security', value: 'Security' },
  { label: 'Operations', value: 'Operations' },
  { label: 'Client Meeting', value: 'Client Meeting' },
];

const RELATED_TYPE_OPTIONS = [
  { label: 'Project', value: 'Project' },
  { label: 'Customer', value: 'Customer' },
  { label: 'Supplier', value: 'Supplier' },
  { label: 'Enquiry', value: 'Enquiry' },
  { label: 'General', value: 'General' },
];

export default function TaskFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEdit = !!id;

  const fromParam = searchParams.get('from');
  const dateParam = searchParams.get('date');

  const { primaryColor } = useStore();
  const authUser = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  // Cached user dropdown query
  const { data: usersData } = useUsersDropdown();
  const users = usersData?.results || [];

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [formData, setFormData] = useState({
    title: '',
    type: 'Task' as Task['type'],
    category: 'Development',
    priority: 'Medium' as Task['priority'],
    status: 'To Do' as Task['status'],
    assignedTo: '',
    assignedToId: null as number | null,
    startDate: dateParam || todayStr,
    dueDate: dateParam || todayStr,
    estimatedHours: '',
    description: '',
    relatedTo: '',
    relatedToType: 'Project' as Task['relatedToType'],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Prefill date if supplied in query params
  useEffect(() => {
    if (!isEdit && dateParam) {
      setFormData(prev => ({
        ...prev,
        startDate: dateParam,
        dueDate: dateParam
      }));
    }
  }, [dateParam, isEdit]);

  // Load task details in edit mode
  const { data: task, isLoading: loading } = useQuery({
    queryKey: ['task', id],
    queryFn: () => taskService.getTaskById(id!),
    enabled: isEdit && !!id,
  });

  // Prefill form when task details load
  useEffect(() => {
    if (isEdit && task) {
      setFormData({
        title: task.title,
        type: task.type,
        category: task.category || 'Development',
        priority: task.priority,
        status: task.status,
        assignedTo: task.assignedTo || '',
        assignedToId: task.assignedToId || null,
        startDate: task.startDate || todayStr,
        dueDate: task.dueDate || todayStr,
        estimatedHours: task.estimatedHours || '',
        description: task.description || '',
        relatedTo: task.relatedTo || '',
        relatedToType: task.relatedToType || 'Project'
      });
    }
  }, [task, isEdit, todayStr]);

  // Map users for CustomSearchSelect matching Enquiry
  const userOptions = useMemo(() => {
    return users.map((u: any, idx: number) => {
      const displayName =
        u.display_name ||
        (u.first_name || u.last_name ? `${u.first_name || ''} ${u.last_name || ''}`.trim() : '') ||
        u.username ||
        `User ${u.id || idx}`;
      return {
        label: displayName,
        value: String(u.id),
      };
    });
  }, [users]);

  // Handle Assignee change
  const handleAssigneeChange = (userIdStr: string) => {
    const selectedUser = users.find((u: any) => String(u.id) === userIdStr);
    const displayName = selectedUser
      ? (selectedUser.display_name || `${selectedUser.first_name || ''} ${selectedUser.last_name || ''}`.trim() || selectedUser.username)
      : '';
    setFormData(prev => ({
      ...prev,
      assignedToId: Number(userIdStr) || null,
      assignedTo: displayName
    }));
    if (errors.assignedToId) {
      setErrors(prev => {
        const copy = { ...prev };
        delete copy.assignedToId;
        return copy;
      });
    }
  };

  const handleAssignToMe = () => {
    if (!authUser) return;
    const myId = authUser.id ?? authUser.user_id;
    if (!myId) return;
    handleAssigneeChange(String(myId));
    toast.info("Assigned to current user");
  };

  // Mutations
  const createTaskMutation = useMutation({
    mutationFn: (newTask: Omit<Task, 'id' | 'createdAt' | 'updatedAt'> & { assignedToId?: number }) =>
      taskService.createTask(newTask),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, updatedFields }: { taskId: string; updatedFields: Partial<Task> & { assignedToId?: number } }) =>
      taskService.updateTask(taskId, updatedFields),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['task', id] });
    },
  });

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.title.trim()) {
      errs.title = 'Task title is required';
    }
    if (!formData.assignedToId) {
      errs.assignedToId = 'Please assign a team member';
    }
    if (!formData.startDate) {
      errs.startDate = 'Start date is required';
    }
    if (!formData.dueDate) {
      errs.dueDate = 'Due date is required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validate()) {
      toast.error('Please complete all required fields');
      return;
    }

    const toastId = toast.loading(isEdit ? 'Updating operational task...' : 'Creating operational task...');
    try {
      if (isEdit && id) {
        await updateTaskMutation.mutateAsync({
          taskId: id,
          updatedFields: {
            ...formData,
            assignedToId: formData.assignedToId || undefined,
            tags: formData.category ? [formData.category] : [],
          }
        });
        toast.success('Task updated successfully', { id: toastId });
      } else {
        await createTaskMutation.mutateAsync({
          ...formData,
          assignedToId: formData.assignedToId || undefined,
          tags: formData.category ? [formData.category] : [],
          startTime: '',
          dueTime: '',
          repeat: '',
          reminderEnabled: false,
          subtasks: [],
          comments: [],
          activities: []
        });
        toast.success('Task created successfully', { id: toastId });
      }
      if (fromParam === 'calendar') {
        navigate('/task-management/calendar');
      } else {
        navigate('/task-management/list');
      }
    } catch (err: any) {
      toast.error(err.message || (isEdit ? 'Failed to update task' : 'Failed to create task'), { id: toastId });
    }
  };

  const isSaving = createTaskMutation.isPending || updateTaskMutation.isPending;

  const startDateObj = useMemo(() => {
    if (!formData.startDate) return undefined;
    const d = new Date(formData.startDate);
    return isNaN(d.getTime()) ? undefined : d;
  }, [formData.startDate]);

  const dueDateObj = useMemo(() => {
    if (!formData.dueDate) return undefined;
    const d = new Date(formData.dueDate);
    return isNaN(d.getTime()) ? undefined : d;
  }, [formData.dueDate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          <span className="text-xs text-slate-500 font-medium">Loading task details...</span>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-[1600px] mx-auto p-3 lg:p-5 space-y-4 text-left pb-20"
    >
      {/* Breadcrumb Navigation matching Agency Enquiry */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400 text-xs">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/task-management/list">Task Management</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-medium">
              {isEdit ? 'Edit Task' : 'Create Task'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Top Header Card matching Agency Enquiry */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {isEdit ? 'Edit Task' : 'Create Task'}
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-mono">
                  {isEdit && task?.taskNumber ? task.taskNumber : 'TASK MANAGEMENT'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isEdit
                  ? 'Update operational task commitments, assignee, and schedule.'
                  : 'Assign, categorize, and schedule operational work across team members.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(fromParam === 'calendar' ? '/task-management/calendar' : '/task-management/list')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>
            <Button
              type="button"
              onClick={() => handleSubmit()}
              disabled={isSaving}
              className="gap-2 h-9 px-5 shrink-0 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              {isSaving ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isSaving ? 'Saving...' : (isEdit ? 'Update Task' : 'Save Task')}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Form matching Agency Enquiry card layout */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
        <CardHeader className="py-3.5 px-5 lg:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-row items-center justify-between">
          <CardTitle className="text-[14px] font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <Info className="h-4 w-4" style={{ color: primaryColor }} /> General Information
          </CardTitle>
          <span className="text-[11px] text-slate-400 font-medium">
            Fields marked with <span className="text-rose-500 font-bold">*</span> are required
          </span>
        </CardHeader>

        <CardContent className="p-5 lg:p-6 space-y-6">
          {/* Section 1: Task Specifications (3 columns matching Enquiry) */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <Layers className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Task Specifications
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Task ID / Code */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Task Code
                  </Label>
                  <span className="text-[10px] font-medium text-slate-400">System generated</span>
                </div>
                <div className="relative">
                  <Input
                    value={isEdit && task?.taskNumber ? task.taskNumber : 'Auto-generated'}
                    className="h-[38px] bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none text-slate-400 dark:text-slate-500 font-mono pl-8 cursor-not-allowed"
                    disabled
                    readOnly
                  />
                  <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                </div>
              </div>

              {/* Task Type */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Task Type <span className="text-rose-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={TYPE_OPTIONS}
                  value={formData.type}
                  onChange={(val) => setFormData(prev => ({ ...prev, type: val as any }))}
                  placeholder="Select task type..."
                />
              </div>

              {/* Start Date matching Enquiry Date Popover */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Start Date <span className="text-rose-500">*</span>
                </Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        type="button"
                        className={cn(
                          "w-full !h-[38px] justify-between text-left font-normal bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors",
                          !startDateObj && "text-slate-400"
                        )}
                      />
                    }
                  >
                    <span className="flex items-center gap-2 truncate text-slate-800 dark:text-slate-200">
                      <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {startDateObj ? format(startDateObj, "dd MMM yyyy") : "Pick start date"}
                    </span>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Change</span>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border border-slate-200 dark:border-slate-800 shadow-xl" align="start">
                    <Calendar
                      mode="single"
                      selected={startDateObj}
                      onSelect={(date) => {
                        if (date) {
                          setFormData(prev => ({ ...prev, startDate: format(date, 'yyyy-MM-dd') }));
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.startDate && <p className="text-[11px] text-rose-500 mt-1">{errors.startDate}</p>}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 2: Customer & Team Assignment (3 columns matching Enquiry) */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Team Assignment & Priority
                </span>
              </div>
              <button
                type="button"
                onClick={handleAssignToMe}
                className="text-[11px] font-bold uppercase tracking-wider transition-colors hover:underline cursor-pointer"
                style={{ color: primaryColor }}
              >
                Assign to Me
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Assigned Team Member using CustomSearchSelect */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Assignee <span className="text-rose-500">*</span>
                  </Label>
                  <span className="text-[10px] text-slate-400 font-medium">Representative</span>
                </div>
                <CustomSearchSelect
                  options={userOptions}
                  value={String(formData.assignedToId || '')}
                  onChange={handleAssigneeChange}
                  placeholder="Search & select team member..."
                />
                {errors.assignedToId && <p className="text-[11px] text-rose-500 mt-1">{errors.assignedToId}</p>}
              </div>

              {/* Priority using CustomSearchSelect */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Priority <span className="text-rose-500">*</span>
                  </Label>
                  <span className="text-[10px] text-slate-400 font-medium">Severity level</span>
                </div>
                <CustomSearchSelect
                  options={PRIORITY_OPTIONS}
                  value={formData.priority}
                  onChange={(val) => setFormData(prev => ({ ...prev, priority: val as any }))}
                  placeholder="Select priority..."
                />
              </div>

              {/* Status using CustomSearchSelect */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Status <span className="text-rose-500">*</span>
                  </Label>
                  <span className="text-[10px] text-slate-400 font-medium">Current stage</span>
                </div>
                <CustomSearchSelect
                  options={STATUS_OPTIONS}
                  value={formData.status}
                  onChange={(val) => setFormData(prev => ({ ...prev, status: val as any }))}
                  placeholder="Select status..."
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 3: Timeline & Effort (3 columns matching Enquiry) */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Timeline & Schedule
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Due Date matching Enquiry Date Popover */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Due Date <span className="text-rose-500">*</span>
                </Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        type="button"
                        className={cn(
                          "w-full !h-[38px] justify-between text-left font-normal bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors",
                          !dueDateObj && "text-slate-400"
                        )}
                      />
                    }
                  >
                    <span className="flex items-center gap-2 truncate text-slate-800 dark:text-slate-200">
                      <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      {dueDateObj ? format(dueDateObj, "dd MMM yyyy") : "Pick due date"}
                    </span>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Change</span>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 border border-slate-200 dark:border-slate-800 shadow-xl" align="start">
                    <Calendar
                      mode="single"
                      selected={dueDateObj}
                      onSelect={(date) => {
                        if (date) {
                          setFormData(prev => ({ ...prev, dueDate: format(date, 'yyyy-MM-dd') }));
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.dueDate && <p className="text-[11px] text-rose-500 mt-1">{errors.dueDate}</p>}
              </div>

              {/* Estimated Hours */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Estimated Hours
                  </Label>
                  <span className="text-[10px] text-slate-400 font-medium">Duration</span>
                </div>
                <div className="relative">
                  <Input
                    value={formData.estimatedHours}
                    onChange={(e) => setFormData(prev => ({ ...prev, estimatedHours: e.target.value }))}
                    className="h-[38px] bg-slate-50/50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none rounded-lg pl-8"
                    placeholder="e.g., 4.5"
                  />
                  <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                </div>
              </div>

              {/* Category / Department using CustomSearchSelect */}
              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Category
                  </Label>
                  <span className="text-[10px] text-slate-400 font-medium">Domain tag</span>
                </div>
                <CustomSearchSelect
                  allowCustom
                  options={CATEGORY_OPTIONS}
                  value={formData.category}
                  onChange={(val) => setFormData(prev => ({ ...prev, category: val }))}
                  placeholder="Select or enter category..."
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 4: Task Title & Detailed Remarks */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Task Scope & Description
              </span>
            </div>
            <div className="space-y-4">
              {/* Title */}
              <div className="space-y-1.5 text-left">
                <Label htmlFor="task-title" className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Task Title <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="task-title"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData(prev => ({ ...prev, title: e.target.value }));
                    if (errors.title) {
                      setErrors(prev => {
                        const copy = { ...prev };
                        delete copy.title;
                        return copy;
                      });
                    }
                  }}
                  placeholder="e.g., Audit SQL query indexes and optimize slow joins"
                  className="h-[38px] bg-slate-50/50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none rounded-lg"
                />
                {errors.title && <p className="text-[11px] text-rose-500 mt-1">{errors.title}</p>}
              </div>

              {/* Description */}
              <div className="space-y-1.5 text-left">
                <Label htmlFor="task-desc" className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Detailed Remarks / Specifications
                </Label>
                <Textarea
                  id="task-desc"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Provide comprehensive details, instructions, acceptance criteria, or remarks..."
                  rows={3}
                  className="bg-slate-50/50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none rounded-lg resize-y min-h-[80px]"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Section 5: Context & Reference Linkage */}
          <div>
            <div className="flex items-center gap-2 mb-3.5">
              <Briefcase className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Related Context & Reference (Optional)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Related Entity Type */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Related Entity
                </Label>
                <CustomSearchSelect
                  options={RELATED_TYPE_OPTIONS}
                  value={formData.relatedToType}
                  onChange={(val) => setFormData(prev => ({ ...prev, relatedToType: val as any }))}
                  placeholder="Select related entity..."
                />
              </div>

              {/* Reference Name / Code */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                  Reference Identifier
                </Label>
                <Input
                  value={formData.relatedTo}
                  onChange={(e) => setFormData(prev => ({ ...prev, relatedTo: e.target.value }))}
                  placeholder="e.g., PRJ-2026-001 or Customer Alpha"
                  className="h-[38px] bg-slate-50/50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none rounded-lg"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
