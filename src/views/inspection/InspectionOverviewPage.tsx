import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Printer, 
  Share2, 
  Download, 
  FileText,
  MapPin,
  Calendar,
  User,
  Building2,
  Package,
  Layers,
  Award,
  ShieldCheck,
  Edit
} from 'lucide-react';
import { useInspectionStore } from '@/store/useInspectionStore';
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
import { toast } from 'sonner';

export default function InspectionOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { inspections, updateInspection } = useInspectionStore();

  const inspection = inspections.find((i) => i.id === id);

  if (!inspection) {
    return (
      <div className="p-12 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Inspection Report Not Found</h2>
        <p className="text-sm text-slate-500">The requested inspection report does not exist or has been removed.</p>
        <Button onClick={() => navigate('/inspection/list')} style={{ backgroundColor: primaryColor }}>
          Back to Inspections List
        </Button>
      </div>
    );
  }

  const handleApprove = () => {
    updateInspection(inspection.id, {
      status: 'Approved',
      result: 'Pass',
    });
    toast.success('Inspection report approved successfully');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="p-6 space-y-6 max-w-[1500px] mx-auto min-h-screen">
      {/* Breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/dashboard">Home</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/inspection/dashboard">Inspection</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/inspection/list">Inspections List</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{inspection.containerNo}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate('/inspection/list')}
            className="h-9 w-9 p-0 rounded-xl"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {inspection.containerNo}
              </h1>
              {inspection.status === 'Approved' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Approved
                </span>
              )}
              {inspection.status === 'Draft' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Draft
                </span>
              )}
              {inspection.status === 'Awaiting Review' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                  Awaiting Review
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Recorded by {inspection.inspector} • {inspection.date}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => navigate(`/inspection/edit/${inspection.id}`)}
            className="h-10 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800 gap-2 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30"
          >
            <Edit className="h-4 w-4" />
            Edit Report
          </Button>
          {inspection.status === 'Awaiting Review' && (
            <Button
              onClick={handleApprove}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl h-10 px-4"
            >
              Approve Report
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handlePrint}
            className="h-10 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800 gap-2"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </Button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Buyer</div>
          <div className="text-base font-bold text-slate-900 dark:text-white mt-1">{inspection.buyer}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Supplier / Mill</div>
          <div className="text-base font-bold text-slate-900 dark:text-white mt-1">{inspection.supplier}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Fabric Quality</div>
          <div className="text-base font-bold text-slate-900 dark:text-white mt-1">{inspection.fabricQuality}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Points / 100 m² Score</div>
          <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
            {inspection.ptsPer100m2} (Limit: {inspection.acceptanceLimit})
          </div>
        </div>
      </div>

      {/* Full details card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-6">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
          Inspection Metadata
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-xs font-medium text-slate-400">VGN</div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{inspection.vgn}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">Order No.</div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{inspection.orderNo}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">Inspection Site</div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{inspection.inspectionSite}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">Total Inspected Rolls</div>
            <div className="font-semibold text-slate-800 dark:text-slate-200 mt-1">{inspection.rollsCount} rolls</div>
          </div>
        </div>
      </div>
    </div>
  );
}
