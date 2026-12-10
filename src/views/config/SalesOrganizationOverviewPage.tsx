import { ChevronLeft, Building2, Hash, LayoutGrid, User, Users, Network, Briefcase } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { salesOrgService } from '@/services/config/salesOrgService';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { dropdownService } from '@/services/dropdownService';

export default function SalesOrganizationOverviewPage() {
  const { id } = useParams();
  const { primaryColor } = useStore();

  const { data: response, isLoading: loading } = useQuery({
    queryKey: ['salesOrg', id],
    queryFn: () => salesOrgService.getSalesOrgById(id!),
    enabled: !!id,
  });

  const { data: usersResponse } = useQuery({
    queryKey: ['dropdownSalesPersons'],
    queryFn: () => dropdownService.getSalesPersons().catch(() => null),
  });

  const orgData = response?.data || response;

  const usersList: any[] = (Array.isArray(usersResponse?.data)
    ? usersResponse.data
    : usersResponse?.data?.results || usersResponse?.results || (Array.isArray(usersResponse) ? usersResponse : [])) || [];

  const getOrgHeadName = () => {
    if (!orgData) return 'Not Assigned';
    if (orgData.org_head && typeof orgData.org_head === 'object') {
      return orgData.org_head.display_name || orgData.org_head.username || orgData.org_head.name || 'Not Assigned';
    }
    const headId = orgData.org_head_id ? String(orgData.org_head_id) : '';
    if (headId && orgData.created_by && typeof orgData.created_by === 'object' && String(orgData.created_by.id) === headId) {
      return orgData.created_by.display_name || orgData.created_by.first_name || orgData.created_by.username;
    }
    if (headId && usersList.length > 0) {
      const found = usersList.find((u: any) => String(u.id) === headId || String(u.value) === headId || String(u.user_code) === headId);
      if (found) {
        return found.display_name || found.name || found.username || found.first_name || `User #${headId}`;
      }
    }
    if (orgData.created_by && typeof orgData.created_by === 'object' && (!headId || headId === '0')) {
      return orgData.created_by.display_name || orgData.created_by.username || headId;
    }
    return headId || 'Not Assigned';
  };

  if (loading || !orgData) {
    return (
      <div className="flex h-[80vh] items-center justify-center dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600 dark:border-slate-800 dark:border-t-blue-500"></div>
          <p className="text-slate-500 dark:text-slate-400 font-medium animate-pulse">Loading organization details...</p>
        </div>
      </div>
    );
  }

  const type = orgData.org_type === '1' ? 'Parent' : orgData.org_type === '2' ? 'Child' : orgData.org_type || 'Unknown';
  
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-6 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/sales-org">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/sales-org">Sales Organization</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Overview</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {orgData.org_name || 'Organization Details'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500">
                Code: {orgData.org_code || 'N/A'}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <Link 
              to="/config/sales-org" 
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
            <LayoutGrid className="w-4 h-4" /> Organization Structure
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Type</p>
              <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                {type === 'Parent' ? (
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 border-none px-3 py-0.5 text-xs">Parent</Badge>
                ) : type === 'Child' ? (
                  <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 border-none px-3 py-0.5 text-xs">Child</Badge>
                ) : (
                  <Badge variant="outline" className="px-3 py-0.5 text-xs">{type}</Badge>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Parent Organization</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Network className="w-4 h-4 text-slate-400" />
                {orgData.org_parent_id === '0' || !orgData.org_parent_id ? (
                  <span className="text-slate-400 italic font-normal text-sm">Independent</span>
                ) : (
                  orgData.org_parent_id
                )}
              </p>
            </div>
            
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Organization Head</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <User className="w-4 h-4 text-slate-400" />
                {getOrgHeadName()}
                {orgData.org_head_id && getOrgHeadName() !== orgData.org_head_id && (
                  <span className="text-xs font-mono text-slate-400 font-normal">
                    (ID: {orgData.org_head_id})
                  </span>
                )}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Created By</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <User className="w-4 h-4 text-slate-400" />
                {orgData.created_by?.display_name || orgData.created_by?.username || orgData.created_by?.first_name || (
                  <span className="text-slate-400 italic font-normal text-sm">N/A</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Section: Additional Information */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Briefcase className="w-4 h-4" /> Additional Information
          </h2>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
             <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" /> Assigned Employees
                </p>
                {orgData.org_employee_ids ? (
                  <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">{orgData.org_employee_ids}</p>
                ) : (
                  <p className="text-slate-400 italic text-sm">No employees currently assigned to this organization.</p>
                )}
             </div>
          </div>
        </div>

      </div>

    </motion.div>
  );
}
