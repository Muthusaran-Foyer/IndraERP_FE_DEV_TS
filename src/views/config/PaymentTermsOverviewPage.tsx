import { ChevronLeft, Receipt, Info, Hash } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { toast } from 'sonner';
import { paymentTermsService } from '@/services/config/paymentTermsService';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';

export default function PaymentTermsOverviewPage() {
  const { id } = useParams();
  const { primaryColor } = useStore();

  const { data, isLoading: loading } = useQuery({
    queryKey: ['paymentTerm', id],
    queryFn: () => paymentTermsService.getPaymentTermById(id!),
    enabled: !!id,
  });

  const termData = data?.data || data?.results?.[0] || data;

  if (loading || !termData) {
    return (
      <div className="flex h-[80vh] items-center justify-center dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-500"></div>
          <p className="text-slate-500 dark:text-slate-400 font-medium animate-pulse">Loading payment term details...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-6 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/payment-terms">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/payment-terms">Payment Terms</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Overview</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {termData.pt_name || termData.name || 'Payment Term Details'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500">
                Code: {termData.pt_code || termData.code || 'N/A'}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <Link 
              to="/config/payment-terms" 
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <ChevronLeft className="w-4 h-4" /> Back to List
            </Link>
          </div>
        </div>
      </div>

      {/* Main Details Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-8">
        
        {/* Section: Operational */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Receipt className="w-4 h-4" /> Payment Term Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Payment Name</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {termData.pt_name || termData.name || '-'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Payment Code</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono">
                {termData.pt_code || termData.code || '-'}
              </p>
            </div>
          </div>
        </div>

        {/* Section: Details */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Info className="w-4 h-4" /> Payment Details
          </h2>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 min-h-[100px]">
             {termData.pt_details || termData.details ? (
                <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">{termData.pt_details || termData.details}</p>
              ) : (
                <p className="text-slate-400 italic text-sm">No details provided for this payment term.</p>
              )}
          </div>
        </div>

      </div>
    </motion.div>
  );
}
