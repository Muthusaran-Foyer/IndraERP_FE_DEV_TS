import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Download,
  Edit,
  Trash2,
  MoreHorizontal,
  FileText,
  CheckCircle2,
  Users,
  TrendingUp,
  Tag,
  Layers
} from 'lucide-react';
import { format } from 'date-fns';
import { SupplierPriceListFilterPopover, SupplierPriceListFilters } from './SupplierPriceListFilterPopover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { handleDeleteResponseToast } from '@/utils/approvalStatusUtils';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import { supplierPriceListService } from '@/services/trading/supplierPriceListService';
import { dropdownService } from '@/services/dropdownService';
import { useKPICards } from '@/hooks/useKPICards';
import { KPICardGrid } from '@/components/common/KPICardGrid';

export default function TradingSupplierPriceListPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const thClass = 'px-3 py-3 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider whitespace-nowrap';

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [filters, setFilters] = useState<SupplierPriceListFilters>({});

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [priceListToDelete, setPriceListToDelete] = useState<string | null>(null);

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      setActiveSearch(searchQuery);
      setCurrentPage(1);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Fetch companies for lookup
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const { cards: kpiCards, isLoading: isLoadingKpi } = useKPICards('supplier-pricelist', {
    business_type: 'trading',
    from_date: filters.startDate,
    to_date: filters.endDate,
  });

  // Main React Query for Supplier Price Lists
  const { data, isLoading } = useQuery({
    queryKey: ['tradingSupplierPriceLists', currentPage, activeSearch, filters, companiesList],
    queryFn: async () => {
      let res;
      if (activeSearch) {
        res = await supplierPriceListService.searchPriceLists(currentPage, activeSearch);
      } else {
        const payload: any = {
          page: currentPage,
          paginate: true,
        };

        const fromVal = filters.from || filters.startDate;
        if (fromVal && String(fromVal).trim()) {
          const trimmed = String(fromVal).trim();
          payload.from = trimmed.includes(':') ? trimmed : `${trimmed} 00:00:00`;
        }

        const toVal = filters.to || filters.endDate;
        if (toVal && String(toVal).trim()) {
          const trimmed = String(toVal).trim();
          payload.to = trimmed.includes(':') ? trimmed : `${trimmed} 23:59:59`;
        }

        const supplierVal = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
        if (supplierVal !== undefined && supplierVal !== null && supplierVal !== '') {
          const num = Number(supplierVal);
          if (!isNaN(num) && num > 0) {
            payload.supplier = num;
          }
        }

        if (filters.status && String(filters.status).trim()) {
          payload.status = String(filters.status).trim();
        }

        const codeVal = filters.code || filters.priceListCode;
        if (codeVal && String(codeVal).trim()) {
          payload.code = String(codeVal).trim();
        }

        const selectedFilterKeys = Object.keys(payload).filter(k => k !== 'page' && k !== 'paginate');
        if (selectedFilterKeys.length > 0) {
          res = await supplierPriceListService.filterPriceLists(payload);
        } else {
          res = await supplierPriceListService.getPriceLists(currentPage);
        }
      }

      const rawData = res?.results || res?.data?.results || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

      const mappedPriceLists = rawData.map((item: any) => {
        const detailsRaw = item.sld_idinTblSupplierpricelistTrading || item.details || item.items || [];
        const detail = Array.isArray(detailsRaw) ? detailsRaw[0] : detailsRaw;

        // Resolve Supplier Name
        let supplierName = '';
        const supObj = item.spl_supplier_key;
        if (supObj && typeof supObj === 'object') {
          supplierName = supObj.com_displayname || supObj.com_name || supObj.name || String(supObj.id);
        } else if (supObj) {
          const match = companiesList.find((c: any) => String(c.id) === String(supObj) || String(c.com_id) === String(supObj));
          if (match) supplierName = match.com_displayname || match.com_name || match.name || match.label;
        }
        if (!supplierName) {
          supplierName = `Supplier #${supObj || 'N/A'}`;
        }

        return {
          id: String(item.id),
          priceListCode: item.spl_code || `SPL-${item.id}`,
          supplierName: supplierName,
          createdAt: item.created_date ? new Date(item.created_date) : new Date(),
          articleNo: detail?.sld_article_no || 'N/A',
          price: parseFloat(detail?.sld_unit_price || detail?.price || '0') || 0,
          currencySymbol: getCurrencySymbol(detail?.currency_id || detail?.currency || item.currency_id || item.currency),
          uom: detail?.sld_uom || detail?.uom || 'N/A',
          status: item.spl_status || (detail?.sld_status !== false ? 'Active' : 'Inactive')
        };
      });

      const totalCount = res?.count || res?.total || mappedPriceLists.length;
      return { priceLists: mappedPriceLists, totalRecords: totalCount };
    }
  });

  const priceLists = data?.priceLists || [];
  const totalRecords = data?.totalRecords || 0;
  const totalPages = Math.ceil(totalRecords / pageSize);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => supplierPriceListService.deletePriceList(id),
    onSuccess: (res) => {
      handleDeleteResponseToast(res, 'Supplier price list deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPriceLists'] });
      setDeleteModalOpen(false);
      setPriceListToDelete(null);
    },
    onError: (error) => {
      console.error('Error deleting supplier price list:', error);
      toast.error('Failed to delete supplier price list');
    }
  });

  const confirmDelete = () => {
    if (priceListToDelete) {
      deleteMutation.mutate(priceListToDelete);
    }
  };

  const exportMutation = useMutation({
    mutationFn: (exportFilters: any) => supplierPriceListService.exportPriceLists(exportFilters),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `supplier_price_lists_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Supplier price lists exported successfully');
    },
    onError: (error) => {
      console.error('Failed to export:', error);
      toast.error('Failed to export supplier price lists');
    }
  });

  const handleExport = () => {
    let exportFilters: any = {};
    if (activeSearch) {
      exportFilters = { search: activeSearch };
    } else {
      if (filters.from) exportFilters.from = filters.from;
      if (filters.to) exportFilters.to = filters.to;
      const sup = filters.supplier !== undefined ? filters.supplier : filters.supplierId;
      if (sup) exportFilters.supplier = sup;
      if (filters.status) exportFilters.status = filters.status;
      const c = filters.code || filters.priceListCode;
      if (c) exportFilters.code = c;
    }
    exportMutation.mutate(exportFilters);
  };

  const columns: ColumnConfig<any>[] = React.useMemo(() => [
    {
      key: 'sl',
      header: 'Sl.',
      width: 60,
      render: (item: any, index: number) => (
        <span className="text-xs text-slate-400 font-semibold ">
          {(currentPage - 1) * pageSize + index + 1}
        </span>
      )
    },
    {
      key: 'priceListCode',
      header: 'Price list code',
      width: 150,
      render: (pl: any) => (
        <span
          className="text-xs font-bold tracking-tight hover:underline cursor-pointer"
          style={{ color: primaryColor }}
          onClick={() => navigate(`/trading/price-list/overview/${pl.id}`)}
        >
          {pl.priceListCode}
        </span>
      )
    },
    {
      key: 'supplierName',
      header: 'Supplier name',
      width: 250,
      render: (pl: any) => (
        <span className="text-xs font-bold text-slate-900 dark:text-white tracking-tight uppercase">
          {pl.supplierName}
        </span>
      )
    },
    {
      key: 'createdAt',
      header: 'Date created',
      width: 120,
      render: (pl: any) => (
        <span className="text-xs text-slate-650 dark:text-slate-300 font-semibold border-r dark:border-slate-800 bg-slate-50/10 dark:bg-transparent px-3 py-2 block w-full">
          {pl.createdAt ? format(pl.createdAt, 'dd-MM-yyyy') : ''}
        </span>
      )
    },
    {
      key: 'price',
      header: 'Price',
      width: 120,
      className: 'text-right',
      render: (pl: any) => (
        <span className="text-right font-bold text-slate-900 dark:text-white pr-6 text-xs block w-full">
          {pl.currencySymbol || '$'}{pl.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
        </span>
      )
    },
    {
      key: 'uom',
      header: 'UOM',
      width: 100,
      className: 'text-center',
      render: (pl: any) => (
        <span className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 block w-full">
          {pl.uom}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      width: 120,
      className: 'text-center',
      render: (pl: any) => (
        <Badge variant="outline" className={cn(
          "text-[10px] px-3 py-0.5 rounded-full font-semibold capitalize",
          pl.status === 'Active'
            ? "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
            : "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/30 dark:text-slate-450 dark:border-slate-800"
        )}>
          {pl.status}
        </Badge>
      )
    }
  ], [navigate, primaryColor, currentPage, pageSize]);

  const actions = (pl: any) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52 text-left dark:bg-slate-800 dark:border-slate-700">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Price list actions</DropdownMenuLabel>
            <DropdownMenuSeparator className="dark:bg-slate-700" />
            <DropdownMenuItem className="gap-2 cursor-pointer dark:text-slate-300 dark:hover:bg-slate-700" onClick={() => navigate(`/trading/price-list/edit/${pl.id}`)}>
              <Edit className="h-4 w-4" /> Edit details
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator className="dark:bg-slate-700" />
          <DropdownMenuGroup>
            <DropdownMenuItem
              className="gap-2 text-rose-600 focus:text-rose-600 cursor-pointer dark:hover:bg-slate-700"
              onClick={() => {
                setPriceListToDelete(pl.id);
                setDeleteModalOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" /> Delete record
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const handlePrint = () => window.print();

  const hasActiveFilter = Boolean(searchQuery || activeSearch || Object.keys(filters).length > 0);
  const hasDataOrFilter = Boolean(totalRecords > 0 || priceLists.length > 0 || hasActiveFilter);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-2"
    >
      {/* Breadcrumbs */}
      <div className="text-left">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Supplier Price List</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header controls card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm mb-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[20px] font-extrabold text-slate-900 dark:text-white tracking-tight">Trading Supplier Price List Details</h2>
            <div className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: primaryColor }}>
              {totalRecords} PRICE LISTS REGISTERED
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 w-full lg:w-auto">
            <div className="flex items-center gap-2 lg:self-end">
              {hasDataOrFilter && (
                <SupplierPriceListFilterPopover
                  onApply={(f) => {
                    setFilters(f);
                    setCurrentPage(1);
                  }}
                  onReset={() => {
                    setFilters({});
                    setCurrentPage(1);
                  }}
                  initialFilters={filters}
                  primaryColor={primaryColor}
                />
              )}

              <button
                onClick={handleExport}
                disabled={exportMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md text-[11px] font-semibold transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" /> {exportMutation.isPending ? 'Exporting...' : 'Export'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <KPICardGrid cards={kpiCards} isLoading={isLoadingKpi} className="mb-2" />

      {/* Main Table Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col mb-2">
        {/* Upper table toolbar */}
        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center gap-2 justify-between">
          <div className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 flex items-center gap-3">
            Total records: {totalRecords}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto flex-1 md:justify-end min-w-0">
            {hasDataOrFilter && (
              <div className="relative w-full shrink min-w-[150px] max-w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 z-10" />
                <Input
                  placeholder="Search by code or supplier..."
                  className="w-full pl-10 h-9 bg-slate-50 dark:bg-slate-800/50 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 dark:focus-visible:ring-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400/80"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (typeof setCurrentPage !== 'undefined') setCurrentPage(1);
                  }}
                />
              </div>
            )}
            <Button
              className="gap-2 h-10 px-5 shrink-0 text-white text-sm font-semibold rounded-lg transition-all flex items-center"
              style={{ backgroundColor: primaryColor }}
              onClick={() => navigate('/trading/price-list/create')}
            >
              <Plus className="h-4 w-4" /> Create Price List
            </Button>
          </div>
        </div>

        {/* Table wrapper */}
        <div className="relative">
          <ReusableTable
            columns={columns}
            data={priceLists}
            actions={actions}
            page={currentPage}
            pageSize={pageSize}
            totalRecords={totalRecords}
            loading={isLoading}
            showRowsPerPage={false}
            onChangePage={(p) => setCurrentPage(p)}
            onChangePageSize={(s) => {
              setPageSize(s);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <ConfirmationDeleteBox
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        isDeleting={deleteMutation.isPending}
        title="Delete Supplier Price List"
        description="Are you sure you want to delete this price list? This action cannot be undone."
      />
    </motion.div>
  );
}
