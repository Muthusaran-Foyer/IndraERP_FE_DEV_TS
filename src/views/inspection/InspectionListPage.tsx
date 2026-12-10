import { useState, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Download, 
  X,
  Loader2
} from 'lucide-react';
import { motion } from 'motion/react';
import { useInspectionStore } from '@/store/useInspectionStore';
import { useStore } from '@/store/useStore';
import { inspectionService } from '@/services/inspectionService';
import { InspectionTable } from '@/components/inspection/InspectionTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { toast } from 'sonner';

export default function InspectionListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { 
    inspections, 
    totalRecords, 
    isLoading, 
    fetchInspectionsFromApi 
  } = useInspectionStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInspectionsFromApi({ search: searchTerm.trim(), page: 1 });
    }, 400);

    return () => clearTimeout(timer);
  }, [searchTerm, fetchInspectionsFromApi]);

  const handleSearchSubmit = () => {
    fetchInspectionsFromApi({ search: searchTerm.trim(), page: 1 });
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      try {
        const blob = await inspectionService.exportReports({ search: searchTerm.trim() });
        if (blob && (blob.size > 0 || blob instanceof Blob)) {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `inspections_${new Date().toISOString().slice(0, 10)}.csv`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          toast.success('Inspections exported successfully');
          return;
        }
      } catch (beErr) {
        console.warn('Backend export endpoint failed, falling back to client CSV export', beErr);
      }

      // Robust client-side CSV export
      const headers = [
        'Inspection No',
        'Date',
        'Container No',
        'Buyer',
        'Supplier',
        'Inspector',
        'Rolls Count',
        'Pts/100m²',
        'Fabric Quality',
        'Order No',
        'Inspection Site',
        'Status',
        'Result',
        'Notes'
      ];

      const rows = inspections.map((i) => [
        `"${i.inspectionNo || `INSP-${i.id}`}"`,
        `"${i.date}"`,
        `"${(i.containerNo || '').replace(/"/g, '""')}"`,
        `"${(i.buyer || '').replace(/"/g, '""')}"`,
        `"${(i.supplier || '').replace(/"/g, '""')}"`,
        `"${(i.inspector || '').replace(/"/g, '""')}"`,
        i.rollsCount,
        i.ptsPer100m2 ?? 0,
        `"${(i.fabricQuality || '').replace(/"/g, '""')}"`,
        `"${(i.orderNo || '').replace(/"/g, '""')}"`,
        `"${(i.inspectionSite || '').replace(/"/g, '""')}"`,
        `"${i.status}"`,
        `"${i.result}"`,
        `"${(i.notes || '').replace(/"/g, '""')}"`,
      ]);

      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inspections_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Inspections exported successfully');
    } catch (error) {
      console.error('Failed to export inspections CSV:', error);
      toast.error('Failed to export inspections CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const countDisplay = totalRecords || inspections.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left pb-12"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb className="pb-0">
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/inspection/dashboard">Inspection</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300">Inspection List</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header controls card matching Agency Enquiry */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Inspection Management</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {countDisplay} INSPECTIONS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <div className="flex items-center gap-4 lg:self-end">
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {isExporting ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Table Grid Card matching Agency Enquiry */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-3 lg:p-5 shadow-sm space-y-3 bg-white dark:bg-slate-900">
        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-3 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {countDisplay}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by container, order no, buyer or inspector..."
                className="w-full pl-10 pr-9 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearchSubmit();
                }}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
              <Button
                className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center"
                style={{ backgroundColor: primaryColor }}
                onClick={() => navigate('/inspection/create')}
              >
                <Plus className="h-4 w-4" /> Create Inspection
              </Button>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="relative">
          <InspectionTable loading={isLoading} />
        </div>
      </div>
    </motion.div>
  );
}
