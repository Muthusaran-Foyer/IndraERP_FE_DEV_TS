import { useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { 
  Plus, 
  ArrowRight, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileEdit, 
  ShieldCheck,
  Eye,
  SlidersHorizontal,
  Search
} from 'lucide-react';
import { useInspectionStore, InspectionRecord } from '@/store/useInspectionStore';
import { useStore } from '@/store/useStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

export default function InspectionDashboardPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { inspections, getKpis, fetchInspectionsFromApi } = useInspectionStore();

  useEffect(() => {
    fetchInspectionsFromApi();
  }, [fetchInspectionsFromApi]);

  const kpis = getKpis();

  // Take recent 6 inspections
  const recentInspections = inspections.slice(0, 6);

  const renderStatusBadge = (record: InspectionRecord) => {
    if (record.status === 'Draft') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800/40">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Draft
        </span>
      );
    }
    if (record.status === 'Approved' || record.result === 'Pass') {
      const label = record.ptsPer100m2 ? `Pass - ${record.ptsPer100m2}` : 'Approved';
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800/40">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {label}
        </span>
      );
    }
    if (record.status === 'Awaiting Review') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/30 dark:border-blue-800/40">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          Awaiting Review
        </span>
      );
    }
    if (record.result === 'Fail' || record.status === 'Rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/40">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        {record.status}
      </span>
    );
  };

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto min-h-screen">
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/dashboard">Home</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Inspection Dashboard</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header section matching Screenshot 1 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Overview of inspection activity</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Online
          </span>
          <Button
            onClick={() => navigate('/inspection/create')}
            className="gap-2 shadow-sm font-semibold"
            style={{ backgroundColor: primaryColor }}
          >
            <Plus className="h-4 w-4" />
            New Inspection
          </Button>
        </div>
      </div>

      {/* 5 KPI Stat Cards matching screenshot 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Stat 1: Inspections */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Inspections</div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {kpis.finalised}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Finalised reports
          </div>
        </div>

        {/* Stat 2: Passed */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Passed</div>
          <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">
            {kpis.passed}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {kpis.passRatePercent}% pass rate
          </div>
        </div>

        {/* Stat 3: Failed */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Failed</div>
          <div className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-2">
            {kpis.failed}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Above threshold
          </div>
        </div>

        {/* Stat 4: Awaiting review */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Awaiting review</div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {kpis.awaitingReview}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Submitted, not signed off
          </div>
        </div>

        {/* Stat 5: Drafts */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-md transition-shadow">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Drafts</div>
          <div className="text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {kpis.drafts}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Not yet submitted
          </div>
        </div>
      </div>

      {/* Recent Inspections Table Card matching screenshot 1 */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recent inspections</h2>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inspection/list')}
            className="text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            View all
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3.5 px-6">Date</th>
                <th className="py-3.5 px-6">Container</th>
                <th className="py-3.5 px-6 text-center">Rolls</th>
                <th className="py-3.5 px-6">Inspector</th>
                <th className="py-3.5 px-6">Status</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
              {recentInspections.map((item) => (
                <tr 
                  key={item.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  onClick={() => navigate(`/inspection/overview/${item.id}`)}
                >
                  <td className="py-4 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {item.date}
                  </td>
                  <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                    {item.containerNo}
                  </td>
                  <td className="py-4 px-6 text-center">
                    {item.rollsCount}
                  </td>
                  <td className="py-4 px-6 text-slate-700 dark:text-slate-300">
                    {item.inspector}
                  </td>
                  <td className="py-4 px-6">
                    {renderStatusBadge(item)}
                  </td>
                  <td className="py-4 px-6 text-right" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => navigate(`/inspection/overview/${item.id}`)}
                      className="h-8 w-8 p-0 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}

              {recentInspections.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No inspections recorded yet.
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
