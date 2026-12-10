import { ChevronLeft, LayoutList, FileText, Tag, Calendar, ListFilter, PackageOpen, CheckCircle2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { productCatalogService } from '@/services/config/productCatalogService';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ProductCatalogOverviewPage() {
  const { id } = useParams();
  const { primaryColor } = useStore();

  const { data: catalogData, isLoading: catalogLoading } = useQuery({
    queryKey: ['catalogMaster', id],
    queryFn: () => productCatalogService.getCatalogMasterById(id!),
    enabled: !!id,
  });

  const { data: catalogItemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ['catalogItems', id],
    queryFn: () => productCatalogService.getCatalogItemsByMasterId(id!),
    enabled: !!id,
  });

  const catalog = catalogData?.data || catalogData?.results?.[0] || catalogData;
  const itemsArray = catalogItemsData?.data || catalogItemsData?.results || catalogItemsData || [];
  const items = Array.isArray(itemsArray) ? itemsArray : [];
  const loading = catalogLoading || itemsLoading;

  if (loading || !catalog) {
    return (
      <div className="flex h-[80vh] items-center justify-center dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-500"></div>
          <p className="text-slate-500 dark:text-slate-400 font-medium animate-pulse">Loading catalog details...</p>
        </div>
      </div>
    );
  }

  const isSupplier = catalog.pc_catalog_type === 1 || catalog.pc_catalog_type === '1' || catalog.pc_catalog_type?.toString().toLowerCase() === 'supplier';
  
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-6 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/product-catalog">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/product-catalog">Product Catalog</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Overview</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {catalog.pc_name || 'Catalog Details'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500">
                Code: {catalog.pc_catalogue_code || 'N/A'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span 
                className="text-[10px] font-bold tracking-widest uppercase"
                style={{ color: primaryColor }}
              >
                ACTIVE CATALOG
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-4 w-full lg:w-auto">
            <Link 
              to="/config/product-catalog" 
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
            <LayoutList className="w-4 h-4" /> Catalog Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Catalog Type</p>
              <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1">
                {isSupplier ? (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-400 border-none px-3 py-0.5 text-xs">Supplier</Badge>
                ) : (
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 border-none px-3 py-0.5 text-xs">Customer</Badge>
                )}
              </div>
            </div>
            
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Valid Until</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                {catalog.validity_date ? new Date(catalog.validity_date).toLocaleDateString() : <span className="text-slate-400 italic font-normal text-sm">Not Specified</span>}
              </p>
            </div>
          </div>
        </div>

        {/* Section: Details */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <FileText className="w-4 h-4" /> Description
          </h2>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 min-h-[80px]">
              {catalog.pc_description ? (
                <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">{catalog.pc_description}</p>
              ) : (
                <p className="text-slate-400 italic text-sm">No description provided for this catalog.</p>
              )}
          </div>
        </div>

      </div>

      {/* Catalog Items Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
          <PackageOpen className="w-4 h-4" /> Catalog Items ({items.length})
        </h2>
        
        {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700">
                <PackageOpen className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">No items found in this catalog.</p>
            </div>
        ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <Table>
                    <TableHeader className="bg-slate-50 dark:bg-slate-900/50">
                        <TableRow className="border-slate-200 dark:border-slate-800">
                            <TableHead className="font-bold text-slate-600 dark:text-slate-300">Category</TableHead>
                            <TableHead className="font-bold text-slate-600 dark:text-slate-300">Sub Category</TableHead>
                            <TableHead className="font-bold text-slate-600 dark:text-slate-300">Article</TableHead>
                            <TableHead className="font-bold text-slate-600 dark:text-slate-300">UOM</TableHead>
                            <TableHead className="font-bold text-slate-600 dark:text-slate-300">Description</TableHead>
                            <TableHead className="text-right font-bold text-slate-600 dark:text-slate-300">Summer Price</TableHead>
                            <TableHead className="text-right font-bold text-slate-600 dark:text-slate-300">Winter Price</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {items.map((item: any, idx: number) => (
                            <TableRow key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-slate-200 dark:border-slate-800 transition-colors">
                                <TableCell className="font-medium text-slate-800 dark:text-slate-200">{item.product_category_code || item.pc_product_category || '-'}</TableCell>
                                <TableCell className="text-slate-600 dark:text-slate-400">{item.product_subcategory_code || item.pc_sub_product_category || '-'}</TableCell>
                                <TableCell className="text-slate-600 dark:text-slate-400">{item.product_id || item.product_code || '-'}</TableCell>
                                <TableCell className="text-slate-600 dark:text-slate-400">{item.product_uom || '-'}</TableCell>
                                <TableCell className="max-w-[200px] truncate text-slate-600 dark:text-slate-400" title={item.product_specification || item.description || ''}>{item.product_specification || item.description || '-'}</TableCell>
                                <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200">{item.summer_price || '-'}</TableCell>
                                <TableCell className="text-right font-medium text-slate-800 dark:text-slate-200">{item.winter_price || '-'}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        )}
      </div>

    </motion.div>
  );
}
