import { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bell, Save, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { reminderService } from '@/services/config/reminderService';
import { dropdownService } from '@/services/dropdownService';
import { menuItems } from '@/components/layout/Navigation';

const formSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  scheduled_at: z.string().min(1, 'Scheduled date and time are required'),
  target_user_id: z.string().min(1, 'Target user is required'),
  module_name: z.string().min(1, 'Module name is required'),
  delivery_channel: z.string().min(1, 'Delivery channel is required'),
  action_url: z
    .string()
    .optional()
    .refine((val) => !val || val.trim() === '' || val.startsWith('/') || /^https?:\/\//i.test(val), {
      message: 'Action URL must start with "/" for internal routes (e.g. /store/tbl/ypestore/) or "https://" for external URLs',
    }),
});

type FormValues = z.infer<typeof formSchema>;

export default function RemindersFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      delivery_channel: 'ALL',
      module_name: '',
      target_user_id: '',
      action_url: ''
    }
  });

  const { data: usersResponse } = useQuery({
    queryKey: ['usersDropdown'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const users = Array.isArray(usersResponse?.data) ? usersResponse.data : (Array.isArray(usersResponse) ? usersResponse : []);
  const userOptions = users.map((u: any) => ({
    value: String(u.id),
    label: u.display_name || u.username || u.name || String(u.id)
  }));

  const moduleOptions = useMemo(() => {
    return menuItems.map(item => ({
      value: item.label.toLowerCase().replace(/\s+/g, '-'),
      label: item.label
    }));
  }, []);

  const channelOptions = [
    { value: 'IN_APP', label: 'In-App Notification' },
    { value: 'EMAIL', label: 'Email' },
    { value: 'ALL', label: 'All Channels' }
  ];

  const { data: reminderData } = useQuery({
    queryKey: ['reminder', id],
    queryFn: () => reminderService.getReminderById(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit && reminderData) {
      const channel = reminderData.delivery_channel === 'SYSTEM' ? 'IN_APP' : (reminderData.delivery_channel || 'ALL');
      reset({
        title: reminderData.title || '',
        description: reminderData.description || '',
        scheduled_at: reminderData.scheduled_at ? new Date(reminderData.scheduled_at).toISOString().slice(0, 16) : '',
        target_user_id: String(reminderData.target_user || reminderData.target_user_id || ''),
        module_name: reminderData.module_name || '',
        delivery_channel: channel,
        action_url: reminderData.extra_data?.action_url || '',
      });
    }
  }, [reminderData, isEdit, reset]);

  const createMutation = useMutation({
    mutationFn: (data: any) => reminderService.createReminder(data),
    onSuccess: () => {
      toast.success('Reminder created successfully');
      navigate('/config/reminders');
    },
    onError: (error: any) => {
      console.error('Submit error:', error);
      toast.error('Failed to create reminder');
      setIsSubmitting(false);
    }
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => reminderService.updateReminder(id!, data),
    onSuccess: () => {
      toast.success('Reminder updated successfully');
      navigate('/config/reminders');
    },
    onError: (error: any) => {
      console.error('Update error:', error);
      toast.error('Failed to update reminder');
      setIsSubmitting(false);
    }
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const payload = {
        title: data.title,
        description: data.description,
        scheduled_at: new Date(data.scheduled_at).toISOString(),
        target_user_id: Number(data.target_user_id),
        module_name: data.module_name,
        delivery_channel: data.delivery_channel,
        extra_data: {
          action_url: data.action_url || ''
        }
      };

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('An unexpected error occurred');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config">Config</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/reminders">Reminders</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Reminder' : 'Create Reminder'}</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
              <Bell className="h-7 w-7" style={{ color: primaryColor }} /> {isEdit ? 'Edit Reminder' : 'Create Reminder'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isEdit ? 'Update an existing system reminder or notification.' : 'Schedule a new system reminder or notification.'}
            </p>
          </div>

          <div className="flex items-center gap-3 mt-4 md:mt-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(-1)}
              className="bg-white dark:bg-slate-900 border-slate-200 shadow-sm"
            >
              <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {isEdit ? 'Save Changes' : 'Create Reminder'}
            </Button>
          </div>
        </div>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm bg-white/60 dark:bg-slate-950/40 backdrop-blur-xl">
          <CardHeader className="border-b border-slate-100 dark:border-slate-800/60 pb-4 bg-white/40 dark:bg-slate-900/20">
            <CardTitle className="text-base font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              General Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
              
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Reminder Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...register('title')}
                  placeholder="e.g. Verify Year-End Processing"
                  className={`bg-white dark:bg-slate-900 h-9 text-xs ${errors.title ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`}
                />
                {errors.title && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.title.message}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Target User <span className="text-red-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={userOptions}
                  value={watch('target_user_id')}
                  onChange={(val) => {
                    setValue('target_user_id', val, { shouldValidate: true });
                  }}
                  placeholder="Select a user..."
                />
                {errors.target_user_id && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.target_user_id.message}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Scheduled Date & Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="datetime-local"
                  {...register('scheduled_at')}
                  className={`bg-white dark:bg-slate-900 h-9 text-xs ${errors.scheduled_at ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`}
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Format: Select date and time in 12-hour format with AM/PM (e.g., DD/MM/YYYY hh:mm AM/PM).
                </p>
                {errors.scheduled_at && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.scheduled_at.message}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Module Name <span className="text-red-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={moduleOptions}
                  value={watch('module_name')}
                  onChange={(val) => {
                    setValue('module_name', val, { shouldValidate: true });
                  }}
                  placeholder="Select a module..."
                />
                {errors.module_name && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.module_name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Delivery Channel <span className="text-red-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={channelOptions}
                  value={watch('delivery_channel')}
                  onChange={(val) => {
                    setValue('delivery_channel', val, { shouldValidate: true });
                  }}
                  placeholder="Select channel..."
                />
                {errors.delivery_channel && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.delivery_channel.message}</p>}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Action URL <span className="text-slate-400 font-normal">(Optional)</span>
                </Label>
                <Input
                  {...register('action_url')}
                  placeholder="e.g. /store/tbl/ypestore/"
                  className={`bg-white dark:bg-slate-900 h-9 text-xs ${errors.action_url ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`}
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Validation rule: Must start with <code className="font-mono text-slate-700 dark:text-slate-300 font-semibold">/</code> for internal paths (e.g. <span className="font-mono">/store/tbl/ypestore/</span>) or <code className="font-mono text-slate-700 dark:text-slate-300 font-semibold">https://</code> for external links.
                </p>
                {errors.action_url && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.action_url.message}</p>}
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">
                  Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  {...register('description')}
                  placeholder="Detailed description or message for the reminder..."
                  className={`bg-white dark:bg-slate-900 text-xs min-h-[100px] resize-y ${errors.description ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`}
                />
                {errors.description && <p className="text-[10px] text-red-500 font-medium mt-1">{errors.description.message}</p>}
              </div>

            </div>
          </CardContent>
          <CardFooter className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50/80 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/60 rounded-b-xl">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/config/reminders')}
              className="bg-white dark:bg-slate-900 border-slate-200 shadow-sm text-xs h-9"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-2" /> Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="shadow-sm text-xs h-9 px-4 font-semibold"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
              ) : (
                <Save className="h-3.5 w-3.5 mr-2" />
              )}
              {isEdit ? 'Save Changes' : 'Create Reminder'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </motion.div>
  );
}
