import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

import { Filter, CheckCircle2, Package, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { reportsService } from '@/services/reportsService';

export default function StockAdjustmentReportPage() {
  const { primaryColor } = useStore();
  
  const [fromDate, setFromDate] = React.useState('2026-01-01');
  const [toDate, setToDate] = React.useState('2026-12-12');

  const [activeFromDate, setActiveFromDate] = React.useState('2026-01-01');
  const [activeToDate, setActiveToDate] = React.useState('2026-12-12');
  const [hasApplied, setHasApplied] = React.useState(false);

  const { data: reportResponse, isLoading, isError } = useQuery({
    queryKey: ['stock-adjustment', activeFromDate, activeToDate],
    queryFn: () => reportsService.getStockAdjustmentReport({
      from_date: activeFromDate,
      to_date: activeToDate
    }),
    enabled: hasApplied,
  });

  const handleApplyFilters = () => {
    setActiveFromDate(fromDate);
    setActiveToDate(toDate);
    setHasApplied(true);
    toast.success('Filters applied');
  };

  const tableData = reportResponse?.data?.data || [];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-5 shadow-xs h-full flex flex-col relative overflow-hidden">
      
      {/* Header section */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-3">
          <div 
            className="h-10 w-10 rounded-xl flex items-center justify-center text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Stock Adjustment Report</h1>
            <p className="text-xs text-slate-500 font-medium">Review inventory adjustments and corrections</p>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 border border-slate-200 dark:border-slate-700 rounded-lg p-1 bg-slate-50/50 dark:bg-slate-800/50">
            <div className="flex items-center gap-1.5 px-2">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[10px] font-semibold text-slate-500 uppercase">From</span>
            </div>
            <Input 
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-7 text-xs border-0 bg-transparent w-[120px] focus-visible:ring-0 p-0"
            />
            <div className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-1"></div>
            <div className="flex items-center gap-1.5 px-2">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[10px] font-semibold text-slate-500 uppercase">To</span>
            </div>
            <Input 
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-7 text-xs border-0 bg-transparent w-[120px] focus-visible:ring-0 p-0"
            />
          </div>
          <Button onClick={handleApplyFilters} size="sm" className="h-9 gap-1.5 text-xs font-semibold text-white" style={{ backgroundColor: primaryColor }}>
            <Filter className="h-3.5 w-3.5" />
            <span>Apply</span>
          </Button>
        </div>
      </div>

      {/* Table section */}
      <div className="flex-1 mt-5 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 flex flex-col relative z-10">
        <div className="overflow-auto flex-1 reports-scrollbar">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-max">
            <thead className="sticky top-0 z-20">
              <tr className="bg-slate-50/90 dark:bg-slate-800/90 backdrop-blur-md">
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Date</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Item Code</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Item Name</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Type</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 text-right">Quantity</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 text-right">Balance</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Reason</th>
                <th className="px-4 py-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">Adjusted By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {!hasApplied ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center text-xs text-slate-400 font-semibold">
                    Select filters and click "Apply" to view report.
                  </td>
                </tr>
              ) : isLoading ? (
                <>
                  {Array.from({ length: 6 }).map((_, rIdx) => (
                    <tr key={rIdx} className="border-b border-slate-100 dark:border-slate-800">
                      {Array.from({ length: 8 }).map((_, cIdx) => (
                        <td key={cIdx} className="px-4 py-3">
                          <Skeleton className="h-4 w-full rounded bg-slate-200/70 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </>
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-xs text-rose-500 font-semibold">
                    Error loading stock adjustments
                  </td>
                </tr>
              ) : tableData.length > 0 ? (
                tableData.map((row: any) => (
                  <tr 
                    key={row.adjustment_id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{row.adjustment_date}</td>
                    <td className="px-4 py-3 text-xs font-mono font-medium text-slate-700 dark:text-slate-300">{row.item_code}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-xs truncate" title={row.product_name}>{row.product_name}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className={cn(
                        "px-2 py-0.5 rounded-full font-medium text-[10px]",
                        row.adjustment_type === 'Increase' || row.adjustment_type?.includes('Increase') ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : 
                        row.adjustment_type === 'Decrease' || row.adjustment_type?.includes('Decrease') ? "bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400" :
                        "bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"
                      )}>
                        {row.adjustment_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 text-right">
                      <span className={row.after_adjustment > 0 ? "text-emerald-600 dark:text-emerald-400" : row.after_adjustment < 0 ? "text-rose-600 dark:text-rose-400" : ""}>
                        {row.after_adjustment > 0 ? `+${row.after_adjustment}` : row.after_adjustment} {row.uom}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-700 dark:text-slate-300 text-right">{row.after_quantity}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-[200px] truncate" title={row.reason}>{row.reason || row.remarks || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">{row.approver_name || row.created_name || '-'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-xs text-slate-400 font-semibold space-y-2">
                    <CheckCircle2 className="h-10 w-10 text-slate-200 dark:text-slate-800 mx-auto" />
                    <p>No records found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

