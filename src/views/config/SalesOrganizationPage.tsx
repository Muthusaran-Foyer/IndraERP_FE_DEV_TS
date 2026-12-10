import { useState, useMemo } from 'react';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Input } from '@/components/ui/input';
import { Pencil, Trash2, Plus, Search, MoreVertical } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { motion } from 'motion/react';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { useSalesOrgQuery } from '@/hooks/useSalesOrgQuery';
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { salesOrgService } from '@/services/config/salesOrgService';
import { dropdownService } from '@/services/dropdownService';
import { clearApiMemoryCache } from '@/lib/api-client';

export default function SalesOrganizationPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [orgToDelete, setOrgToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();

  const { data: response, isLoading: loading } = useSalesOrgQuery(
    currentPage,
    searchQuery,
    'All',
    entriesPerPage
  );

  const { data: usersResponse } = useQuery({
    queryKey: ['dropdownSalesPersons'],
    queryFn: () => dropdownService.getSalesPersons().catch(() => null),
  });

  const usersList = useMemo(() => {
    const list = Array.isArray(usersResponse?.data)
      ? usersResponse.data
      : usersResponse?.data?.results || usersResponse?.results || (Array.isArray(usersResponse) ? usersResponse : []);
    return Array.isArray(list) ? list : [];
  }, [usersResponse]);

  const getOrgHeadDisplay = (item: any): string => {
    if (!item) return '-';

    // 1. If backend returns an expanded org_head object
    if (item.org_head && typeof item.org_head === 'object') {
      return item.org_head.display_name || item.org_head.name || item.org_head.username || item.org_head.first_name || String(item.org_head.id || '-');
    }

    const headId = item.org_head_id !== undefined && item.org_head_id !== null ? String(item.org_head_id) : '';

    // 2. If head ID matches created_by user object
    if (item.created_by && typeof item.created_by === 'object') {
      if (headId && String(item.created_by.id) === headId) {
        return item.created_by.display_name || item.created_by.first_name || item.created_by.username || `User #${headId}`;
      }
    }

    // 3. Match against dropdown users list
    if (headId && usersList.length > 0) {
      const found = usersList.find((u: any) =>
        String(u.id) === headId ||
        String(u.value) === headId ||
        String(u.user_code) === headId
      );
      if (found) {
        return found.display_name || found.name || found.username || found.first_name || found.label || `User #${headId}`;
      }
    }

    // 4. If created_by is provided and headId is not set or requested as fallback
    if (item.created_by && typeof item.created_by === 'object') {
      const creatorName = item.created_by.display_name || item.created_by.first_name || item.created_by.username;
      if (creatorName && (!headId || headId === '0')) return creatorName;
    }

    return headId || '-';
  };

  const paginatedOrgs = response?.results || [];
  const totalRecords = response?.count || 0;

  const deleteMutation = useMutation({
    mutationFn: (id: string | number) => salesOrgService.deleteSalesOrg(id),
    onSuccess: (_, deletedId) => {
      clearApiMemoryCache('/api/configapp/tblsalesorganization');
      toast.success(`Successfully deleted organization ${deletedId}`);
      queryClient.invalidateQueries({ queryKey: ["salesOrgs"] });
      queryClient.refetchQueries({ queryKey: ["salesOrgs"] });
      if (paginatedOrgs.length === 1 && currentPage > 1) {
        setCurrentPage(currentPage - 1);
      }
    },
    onError: (error, deletedId) => {
      console.error(error);
      toast.error(`Failed to delete organization ${deletedId}`);
    },
    onSettled: () => {
      setOrgToDelete(null);
    }
  });

  const handleDelete = (code: string) => {
    setOrgToDelete(code);
  };

  const executeDelete = () => {
    if (!orgToDelete) return;
    deleteMutation.mutate(orgToDelete);
  };

  const columns: ColumnConfig<any>[] = useMemo(() => [
    {
      key: 'org_code',
      header: 'Org Code',
      className: "w-28",
      render: (item: any) => (
        <Link
          to={`/config/sales-org/overview/${item.id}`}
          className="text-xs font-bold font-mono tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
        >
          {item.org_code || '-'}
        </Link>
      )
    },
    {
      key: 'org_name',
      header: 'Org Name',
      className: "w-56",
      render: (item: any) => <span className="text-sm text-slate-900 dark:text-white font-bold uppercase tracking-tight">{item.org_name || '-'}</span>
    },
    {
      key: 'created_date',
      header: 'Created Date',
      className: "w-32",
      render: (item: any) => {
        let d = item.created_date || '-';
        if (d && d !== '-' && d.includes('T')) d = new Date(d).toLocaleDateString();
        return <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{d}</span>
      }
    },
    {
      key: 'org_head_id',
      header: 'Org Head',
      render: (item: any) => {
        const headName = getOrgHeadDisplay(item);
        const headId = item.org_head_id ? String(item.org_head_id) : '';
        const isResolved = headName !== '-' && headName !== headId;
        return (
          <div className="flex flex-col">
            <span className="text-xs text-slate-900 dark:text-slate-100 font-bold">
              {headName}
            </span>
            {headId && isResolved && (
              <span className="text-[10px] text-slate-400 font-mono">
                ID: {headId}
              </span>
            )}
          </div>
        );
      }
    },
    {
      key: 'created_by',
      header: 'Created By',
      className: "w-36",
      render: (item: any) => {
        const creator = item.created_by;
        const name = creator?.display_name || creator?.first_name || creator?.username || '-';
        return (
          <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
            {name}
          </span>
        );
      }
    },
    {
      key: 'org_type',
      header: 'Type',
      className: "w-28",
      render: (item: any) => {
        const typeStr = (item.org_parent_id && item.org_parent_id !== '0') ? 'Child' : 'Parent';
        return (
          <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
            typeStr.toLowerCase() === 'parent'
              ? "bg-violet-50 text-violet-700 dark:bg-violet-950/20 dark:text-violet-400"
              : "bg-sky-50 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400")}>
            {typeStr}
          </span>
        )
      }
    },
    {
      key: 'org_parent_id',
      header: 'Parent Org',
      render: (item: any) => <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{item.org_parent_id === '0' ? '—' : item.org_parent_id || '—'}</span>
    }
  ], []);

  const actions = (item: any) => {
    const code = item.id;
    return (
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40 border-slate-200 dark:border-slate-700 shadow-sm rounded-xl">
            <DropdownMenuItem asChild className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
              <Link to={`/config/sales-org/edit/${code}`} className="flex items-center gap-2">
                <Pencil className="h-4 w-4 text-green-500" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleDelete(code)}
              className="cursor-pointer font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 focus:text-rose-700 focus:bg-rose-50 dark:focus:bg-rose-950/20"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto p-2 space-y-3 text-left"
    >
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
          <BreadcrumbPage className="dark:text-slate-300">Sales Organization</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header bar controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Sales Organization</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} ORGANIZATIONS CONFIGURED
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Container */}
      <div className="bg-background/50 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-2 lg:p-6 shadow-sm space-y-4 bg-white dark:bg-slate-900">

        {/* Upper table toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-sm text-slate-500 mb-4 min-w-0">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-4">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full md:w-auto flex-1 md:justify-end min-w-0">

            {/* Live Search */}
            <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[320px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
              <Input
                placeholder="Search by code, name or head..."
                className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            {/* Create Trigger */}
            <Link
              to="/config/sales-org/create"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md shadow-rose-500/10 transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus className="h-4 w-4" /> Create
            </Link>
          </div>
        </div>

        <div className="relative">
          <ReusableTable
            columns={columns}
            data={paginatedOrgs}
            actions={actions}
            page={currentPage}
            pageSize={entriesPerPage}
            totalRecords={totalRecords}
            loading={loading}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setEntriesPerPage(s);
              setCurrentPage(1);
            }}
            showRowsPerPage={false}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={!!orgToDelete}
        onClose={() => setOrgToDelete(null)}
        onConfirm={executeDelete}
        isDeleting={isDeleting}
      />
    </motion.div>
  );
}
