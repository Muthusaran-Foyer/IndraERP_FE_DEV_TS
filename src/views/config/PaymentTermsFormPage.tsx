import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ChevronLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { toast } from 'sonner';
import { paymentTermsService } from '@/services/config/paymentTermsService';
import { useAuthStore } from '@/store/useAuthStore';

export default function PaymentTermsFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    paymentCode: '',
    paymentName: '',
    details: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const { data: termData, isLoading: isFetching } = useQuery({
    queryKey: ['paymentTerm', id],
    queryFn: () => paymentTermsService.getPaymentTermById(id!),
    enabled: !!id,
  });

  useEffect(() => {
    if (termData) {
      const data = termData?.data || termData?.results?.[0] || termData;
      if (data) {
        setFormData({
          paymentCode: data.pt_code || data.code || '',
          paymentName: data.pt_name || data.name || '',
          details: data.pt_details || data.details || ''
        });
      }
    }
  }, [termData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    // Clear error when user types
    if (errors[e.target.name]) {
      setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    }
  };

  const mutation = useMutation({
    mutationFn: (payload: any) => {
      if (id) {
        return paymentTermsService.updatePaymentTerm(id, payload);
      } else {
        return paymentTermsService.createPaymentTerm(payload);
      }
    },
    onSuccess: () => {
      toast.success(`Payment term ${id ? 'updated' : 'saved'} successfully!`);
      queryClient.invalidateQueries({ queryKey: ['paymentTerms'] });
      navigate('/config/payment-terms');
    },
    onError: (error: any) => {
      toast.error(error?.data?.message || error?.message || 'Failed to save payment term');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.paymentName.trim()) {
      newErrors.paymentName = 'Payment Name is required';
    }

    if (!formData.details.trim()) {
      newErrors.details = 'Details are required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const user = useAuthStore.getState().user;
    const rawUserId = user?.id || user?.user_id || localStorage.getItem('userId') || localStorage.getItem('user_id');
    const currentUserId = rawUserId && !isNaN(parseInt(String(rawUserId), 10)) && parseInt(String(rawUserId), 10) > 0 ? parseInt(String(rawUserId), 10) : null;
    const nowIso = new Date().toISOString();

    const payload: any = {
      pt_name: formData.paymentName,
      pt_details: formData.details
    };

    if (id) {
      payload.last_updated_by = currentUserId;
      payload.last_updated_date = nowIso;
    } else {
      payload.created_by = currentUserId;
      payload.last_updated_by = currentUserId;
      payload.created_date = nowIso;
      payload.last_updated_date = nowIso;
      payload.deleted = false;
    }

    mutation.mutate(payload);
  };
  
  const loading = isFetching || mutation.isPending;

  return (
    <div className="p-4 space-y-4 dark:bg-slate-950 min-h-screen">
      <div className='flex justify-between items-center'>
        <h1 className="text-2xl font-bold text-slate-700 dark:text-white">{id ? 'Edit Payment Terms' : 'Create Payment Terms'}</h1>
        <Link to="/config/payment-terms" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white border-none hover:bg-red-600 hover:text-white')}>
          <ChevronLeft className='mr-2 h-4 w-4' />Back
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold dark:text-slate-300">Payment Code</label>
              <Input
                placeholder="Auto-generated"
                value={formData.paymentCode}
                className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none text-slate-500 dark:text-slate-400 cursor-not-allowed placeholder:text-slate-400"
                disabled
                readOnly
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold dark:text-slate-300">
                Payment Name <span className="text-red-500">*</span>
              </label>
              <Input
                name="paymentName"
                value={formData.paymentName}
                onChange={handleChange}
                placeholder="Enter Payment Name"
                className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.paymentName && "border-red-500")}
              />
              {errors.paymentName && <p className="text-xs text-red-500">{errors.paymentName}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold dark:text-slate-300">
              Details <span className="text-red-500">*</span>
            </label>
            <Textarea
              name="details"
              value={formData.details}
              onChange={handleChange}
              placeholder="Enter Details"
              rows={3}
              className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.details && "border-red-500")}
            />
            {errors.details && <p className="text-xs text-red-500">{errors.details}</p>}
          </div>

          <div className='flex justify-center gap-4 pt-4'>
            <Button type="button" variant="outline" onClick={() => navigate('/config/payment-terms')} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>{loading ? (id ? 'Updating...' : 'Saving...') : (id ? 'Update' : 'Save')}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
