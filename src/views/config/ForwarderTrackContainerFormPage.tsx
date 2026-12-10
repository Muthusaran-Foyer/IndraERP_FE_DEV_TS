import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ChevronLeft, Ship, Save, Globe } from 'lucide-react';
import { Link, useNavigate, useParams, NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { forwarderTrackContainerService } from '@/services/config/forwarderTrackContainerService';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbLink,
} from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';

export default function ForwarderTrackContainerFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const isEditMode = Boolean(id);

  const [formData, setFormData] = useState({
    forwarder_code: '',
    forwarder_name: '',
    tracking_url: '',
    description: '',
    status: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Query forwarder details when editing
  const { data: forwarderData, isLoading: isFetching } = useQuery({
    queryKey: ['forwarderTrackContainer', id],
    queryFn: () => forwarderTrackContainerService.getForwarderById(id!),
    enabled: isEditMode,
  });

  useEffect(() => {
    if (forwarderData) {
      setFormData({
        forwarder_code: forwarderData.forwarder_code || '',
        forwarder_name: forwarderData.forwarder_name || '',
        tracking_url: forwarderData.tracking_url || '',
        description: forwarderData.description || '',
        status: forwarderData.status !== false,
      });
    }
  }, [forwarderData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    let finalValue: any = value;

    if (type === 'checkbox') {
      finalValue = (e.target as HTMLInputElement).checked;
    } else if (name === 'status') {
      finalValue = value === 'true';
    }

    setFormData((prev) => ({ ...prev, [name]: finalValue }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const mutation = useMutation({
    mutationFn: (payload: any) => {
      if (isEditMode) {
        return forwarderTrackContainerService.updateForwarder(id!, payload);
      } else {
        return forwarderTrackContainerService.createForwarder(payload);
      }
    },
    onSuccess: async () => {
      toast.success(`Forwarder tracker ${isEditMode ? 'updated' : 'created'} successfully!`);
      await queryClient.invalidateQueries({ queryKey: ['forwarderTrackContainers'] });
      await queryClient.invalidateQueries({ queryKey: ['forwarderKPIs'] });
      if (id) {
        await queryClient.invalidateQueries({ queryKey: ['forwarderTrackContainer', id] });
      }
      await queryClient.refetchQueries({ queryKey: ['forwarderTrackContainers'] });
      await queryClient.refetchQueries({ queryKey: ['forwarderKPIs'] });
      navigate('/config/forwarder-track-container');
    },
    onError: (error: any) => {
      const errorMsg =
        error?.data?.Error ||
        error?.data?.forwarder_name?.[0] ||
        error?.message ||
        'Failed to save forwarder tracker';
      toast.error(errorMsg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.forwarder_name.trim()) {
      newErrors.forwarder_name = 'Forwarder Name is required';
    }

    if (formData.tracking_url && !formData.tracking_url.startsWith('http')) {
      newErrors.tracking_url = 'Tracking URL should start with http:// or https://';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const payload: any = {
      forwarder_name: formData.forwarder_name.trim(),
      tracking_url: formData.tracking_url.trim() || null,
      description: formData.description.trim() || null,
      status: formData.status,
    };

    if (formData.forwarder_code.trim()) {
      payload.forwarder_code = formData.forwarder_code.trim();
    }

    mutation.mutate(payload);
  };

  if (isFetching) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center space-y-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-500" />
          <p className="text-slate-500 dark:text-slate-400 font-medium text-sm animate-pulse">
            Loading forwarder details...
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1200px] mx-auto p-2 space-y-4 text-left"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/sales-org">Config</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/config/forwarder-track-container">Forwarder Tracker</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">
            {isEditMode ? 'Edit Forwarder' : 'Create Forwarder'}
          </BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Ship className="h-5 w-5 text-indigo-500" />
            {isEditMode ? 'Edit Forwarder Tracker' : 'Create Forwarder Tracker'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isEditMode
              ? `Update details for carrier code ${formData.forwarder_code || `#${id}`}`
              : 'Add a new carrier tracker for container tracking URLs and integration.'}
          </p>
        </div>

        <Link
          to="/config/forwarder-track-container"
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'h-9 px-3 gap-1.5 text-xs font-semibold rounded-lg'
          )}
        >
          <ChevronLeft className="h-4 w-4" /> Back to List
        </Link>
      </div>

      {/* Main Form Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Forwarder Name */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1">
                Forwarder Name <span className="text-rose-500">*</span>
              </label>
              <Input
                name="forwarder_name"
                placeholder="e.g., Maersk Line, Hapag-Lloyd, MSC Logistics"
                value={formData.forwarder_name}
                onChange={handleChange}
                className={`h-10 text-sm ${errors.forwarder_name
                  ? 'border-rose-500 focus-visible:ring-rose-500'
                  : ''
                  }`}
              />
              {errors.forwarder_name && (
                <p className="text-xs text-rose-500">{errors.forwarder_name}</p>
              )}
            </div>

            {/* Forwarder Code */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Forwarder Code
              </label>
              <Input
                name="forwarder_code"
                placeholder={isEditMode ? 'Forwarder code' : 'Leave empty to auto-assign'}
                value={formData.forwarder_code}
                onChange={handleChange}
                className="h-10 text-sm font-mono"
              />
              <p className="text-[11px] text-slate-400">
                {isEditMode
                  ? 'Unique code identifying this forwarder.'
                  : 'Optional. System will automatically generate a code if left blank.'}
              </p>
            </div>

            {/* Status */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Status
              </label>
              <select
                name="status"
                value={String(formData.status)}
                onChange={handleChange}
                className="w-full h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="true">Active (Available for tracking)</option>
                <option value="false">Inactive (Archived)</option>
              </select>
              <p className="text-[11px] text-slate-400">
                Determines if this carrier can be selected in shipment operations.
              </p>
            </div>

            {/* Tracking URL */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-indigo-500" />
                Container Tracking URL
              </label>
              <Input
                name="tracking_url"
                type="url"
                placeholder="https://www.maersk.com/tracking/{container}"
                value={formData.tracking_url}
                onChange={handleChange}
                className={`h-10 text-sm font-mono ${errors.tracking_url
                  ? 'border-rose-500 focus-visible:ring-rose-500'
                  : ''
                  }`}
              />
              {errors.tracking_url && (
                <p className="text-xs text-rose-500">{errors.tracking_url}</p>
              )}
              <p className="text-[11px] text-slate-400">
                Direct carrier tracking link. You can include placeholders like{' '}
                <code className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 font-mono">
                  {'{container}'}
                </code>{' '}
                which will be substituted during shipment container tracking.
              </p>
            </div>

            {/* Description */}
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Description / Remarks
              </label>
              <Textarea
                name="description"
                rows={4}
                placeholder="Add any specific tracking notes, contact info, or API integration details..."
                value={formData.description}
                onChange={handleChange}
                className="text-sm"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/config/forwarder-track-container')}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending}
              className="gap-2 px-5 text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Save className="h-4 w-4" />
              {mutation.isPending
                ? 'Saving...'
                : isEditMode
                  ? 'Update Forwarder'
                  : 'Create Forwarder'}
            </Button>
          </div>
        </form>
      </div>
    </motion.div>
  );
}
