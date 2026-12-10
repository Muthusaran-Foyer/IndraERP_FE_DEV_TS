import { ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { salesTargetService } from '@/services/config/salesTargetService';

export default function SalesTargetOverviewPage() {
  const { id } = useParams();

  const { data: targetData, isLoading } = useQuery({
    queryKey: ['salesTarget', id],
    queryFn: () => salesTargetService.getSalesTargetById(id as string),
    enabled: !!id,
  });

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[60vh] text-slate-500">Loading sales target details...</div>;
  }

  if (!targetData) {
    return (
      <div className="p-8 text-center text-slate-500 space-y-4">
        <p>Sales Target not found.</p>
        <Link to="/config/sales-target" className={buttonVariants({ variant: 'outline' })}>
          Back to Sales Targets
        </Link>
      </div>
    );
  }

  return (
    <div className="p-2 space-y-6 dark:bg-slate-950 min-h-screen max-w-6xl mx-auto">
      <div className='flex justify-between items-center'>
        <div>
          <h1 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Sales Target Overview</h1>
          <p className="text-sm text-slate-500 mt-1">Detailed view of the selected sales target.</p>
        </div>
        <Link to="/config/sales-target" className={cn(buttonVariants({ variant: 'outline' }), 'bg-white text-slate-700 hover:bg-slate-50 shadow-sm border-slate-200 dark:bg-slate-800 dark:text-white dark:border-slate-700 dark:hover:bg-slate-700')}>
          <ChevronLeft className='mr-2 h-4 w-4' />Back to Sales Targets
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="shadow-sm border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="text-lg font-bold text-slate-800 dark:text-white">Target Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Target ID</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.id || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Org ID</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.org_id || targetData.org || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Employee ID</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.st_emp_id || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Product Group</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.st_product_group_name || targetData.st_product_group || 'N/A'}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200 dark:border-slate-800 dark:bg-slate-900">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <CardTitle className="text-lg font-bold text-slate-800 dark:text-white">Financial Info</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Financial Year</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.financial_year || targetData.fy || 'N/A'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Target Amount (₹)</p>
              <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">{targetData.sales_target || targetData.target_amount || targetData.target || 0}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Achieved Amount (₹)</p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">{targetData.achieved_amount || targetData.achieved || 0}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Status</p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400">
                Active
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
