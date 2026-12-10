import { useMemo } from 'react';
import { ChevronLeft, Building, Users, Activity, Package, Pencil, Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useParams } from 'react-router-dom';
import { storeMasterService } from '@/services/config/storeMasterService';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Country, State } from 'country-state-city';
import { motion } from 'motion/react';
import { useStore } from '@/store/useStore';

export default function StoreMasterOverviewPage() {
  const { id } = useParams();
  const { primaryColor } = useStore();

  const { data: response, isLoading: loading } = useQuery({
    queryKey: ['store', id],
    queryFn: () => storeMasterService.getStoreById(id!),
    enabled: !!id,
  });

  const storeData = response?.data?.data || response?.data || response?.results?.[0] || response;

  // Fetch Store Items with fallback logic
  const { data: storeItemsRes, isLoading: loadingItems } = useQuery({
    queryKey: ['storeItems', id],
    queryFn: async () => {
      // Priority 1: configapp tblstoredetails by sd_sm_id
      try {
        const res1 = await apiClient.get<any>('/api/configapp/tblstoredetails/', { params: { sd_sm_id: id } });
        const list1 = res1?.data?.results || res1?.results || res1?.data || (Array.isArray(res1) ? res1 : []);
        if (Array.isArray(list1) && list1.length > 0) return list1;
      } catch (e) {}

      // Priority 2: dedicated getStoreItems dropdown endpoint
      try {
        const res = await storeMasterService.getStoreItems(id!);
        const list = res?.data || res?.results || (Array.isArray(res) ? res : []);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (e) {
        // continue to fallbacks
      }

      // Priority 3: configapp tblstoredetails by store_id
      try {
        const res3 = await apiClient.get<any>('/api/configapp/tblstoredetails/', { params: { store_id: id } });
        const list3 = res3?.data?.results || res3?.results || res3?.data || (Array.isArray(res3) ? res3 : []);
        if (Array.isArray(list3) && list3.length > 0) return list3;
      } catch (e) {}

      return [];
    },
    enabled: !!id,
  });

  // Query articles / products for human-readable product names and codes
  const { data: productsRes } = useQuery({
    queryKey: ['articleDropdown'],
    queryFn: () => dropdownService.getProducts()
  });

  // Query UOM dropdown for unit name resolution
  const { data: uomRes } = useQuery({
    queryKey: ['uomDropdown'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const productMap = useMemo(() => {
    const list = productsRes?.results || productsRes?.data || (Array.isArray(productsRes) ? productsRes : []);
    const map = new Map<string, { name: string; code: string }>();
    if (Array.isArray(list)) {
      list.forEach((p: any) => {
        const pId = String(p.id);
        const name = p.p_name || p.item_name || p.product_name || p.name || `Product #${pId}`;
        const code = p.p_code || p.p_article_no || p.code || '';
        map.set(pId, { name, code });
      });
    }
    return map;
  }, [productsRes]);

  const uomMap = useMemo(() => {
    const list = uomRes?.results || uomRes?.data || (Array.isArray(uomRes) ? uomRes : []);
    const map = new Map<string, string>();
    if (Array.isArray(list)) {
      list.forEach((u: any) => {
        const uId = String(u.id);
        const name = u.uom_name || u.product_uom || u.uom || u.name || String(uId);
        map.set(uId, name);
      });
    }
    return map;
  }, [uomRes]);

  const items = useMemo(() => {
    const rawList = 
      storeData?.SD_SM_IDinTblStoredetails ||
      storeData?.sd_sm_id_in_tbl_storedetails ||
      storeData?.Tblstoredetails_inTblstoremaster ||
      storeData?.store_details ||
      storeData?.storedetails ||
      storeData?.tblstoredetails ||
      storeData?.details ||
      (Array.isArray(storeItemsRes) && storeItemsRes.length > 0 ? storeItemsRes : null) ||
      storeData?.items ||
      [];

    if (!Array.isArray(rawList)) return [];

    return rawList.map((item: any, idx: number) => {
      const rawArticleId = String(item.sd_itemcode?.id || item.sd_itemcode || item.itemcode || item.product_id || item.article || '');
      const matchedProd = productMap.get(rawArticleId);
      const articleName = 
        item.sd_itemcode?.p_name || 
        item.sd_itemcode?.name || 
        item.product_name ||
        item.product?.p_name ||
        matchedProd?.name || 
        item.sd_item_description || 
        item.item_description || 
        (rawArticleId ? `Article #${rawArticleId}` : '-');

      const articleCode = 
        item.sd_itemcode?.p_code || 
        item.sd_itemcode?.code || 
        item.product_code ||
        item.product?.p_code ||
        matchedProd?.code || 
        item.item_code || 
        rawArticleId;

      const rawUomId = String(item.sd_uom?.id || item.uom_details?.id || item.sd_uom || item.uom || '');
      const uomName = item.sd_uom?.name || item.sd_uom?.uom_name || item.uom_details?.name || uomMap.get(rawUomId) || rawUomId || 'PCS';

      const openingStock = Number(item.sd_opening_stock ?? item.opening_stock ?? item.stock ?? 0);
      const currentStock = Number(item.sd_current_stock ?? item.current_stock ?? item.sd_opening_stock ?? item.opening_stock ?? 0);
      const closingStock = Number(
        item.sd_closing_stock ??
        item.closing_stock ??
        item.sd_closingstock ??
        item.closing_stock_qty ??
        item.closingStock ??
        item.sd_current_stock ??
        item.current_stock ??
        item.sd_opening_stock ??
        item.opening_stock ??
        0
      );
      const openingRate = Number(item.sd_opening_rate ?? item.opening_rate ?? item.rate ?? 0);
      const totalValue = openingStock * openingRate;

      return {
        id: item.id || idx + 1,
        articleId: rawArticleId,
        articleCode,
        articleName,
        description: item.sd_item_description || item.item_description || item.description || '-',
        uom: uomName,
        openingStock,
        currentStock,
        closingStock,
        openingRate,
        totalValue
      };
    });
  }, [storeItemsRes, storeData, productMap, uomMap]);

  const totalOpeningStock = useMemo(() => {
    return items.reduce((acc, curr) => acc + curr.openingStock, 0);
  }, [items]);

  const totalCurrentStock = useMemo(() => {
    return items.reduce((acc, curr) => acc + curr.currentStock, 0);
  }, [items]);

  const totalClosingStock = useMemo(() => {
    return items.reduce((acc, curr) => acc + curr.closingStock, 0);
  }, [items]);

  const totalValue = useMemo(() => {
    return items.reduce((acc, curr) => acc + curr.totalValue, 0);
  }, [items]);

  if (loading || !storeData) {
    return (
      <div className="flex h-[80vh] items-center justify-center dark:bg-slate-950">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600 dark:border-slate-800 dark:border-t-indigo-500"></div>
          <p className="text-slate-500 dark:text-slate-400 font-medium animate-pulse">Loading store details...</p>
        </div>
      </div>
    );
  }

  const isActive = storeData.sm_activeflag !== false;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-6 text-left">
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400">
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/store-master">Config</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/config/store-master">Store Master</NavLink>} /></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbPage className="dark:text-slate-300">Overview</BreadcrumbPage>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {storeData.sm_name || storeData.name || 'Store Details'}
            </h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500">
                Code: {storeData.sm_code || 'N/A'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">•</span>
              <span
                className="text-[10px] font-bold tracking-widest uppercase"
                style={{ color: isActive ? primaryColor : '#94a3b8' }}
              >
                {isActive ? 'ACTIVE STORE' : 'INACTIVE STORE'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full lg:w-auto">
            <Link
              to={`/config/store-master/edit/${id}`}
              className="gap-1.5 h-9 px-4 shrink-0 shadow-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center w-full sm:w-auto transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-500" /> Edit Store
            </Link>
            <Link
              to="/config/store-master"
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
            <Activity className="w-4 h-4" /> Operational Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Store Users</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-400" />
                {typeof storeData.sm_store_user === 'object' && storeData.sm_store_user !== null
                  ? (storeData.sm_store_user.username || storeData.sm_store_user.name || 'admin')
                  : (storeData.sm_store_user || 'admin')}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Created On</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_entered_date ? new Date(storeData.sm_entered_date).toLocaleDateString() : 'N/A'}
              </p>
            </div>
          </div>
        </div>

        {/* Section: Location */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Building className="w-4 h-4" /> Location Information
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="space-y-1 md:col-span-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                Address Line 1
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_addressline1 || '-'}
              </p>
            </div>
            <div className="space-y-1 md:col-span-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                Address Line 2
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_addressline2 || '-'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                City
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_city || '-'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                Zipcode
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono">
                {storeData.sm_zipcode || '-'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                State
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_state ? (State.getStateByCodeAndCountry(storeData.sm_state, storeData.sm_country || '')?.name || storeData.sm_state) : '-'}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                Country
              </p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                {storeData.sm_country ? (Country.getCountryByCode(storeData.sm_country)?.name || storeData.sm_country) : '-'}
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Item Details Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 uppercase tracking-widest flex items-center gap-2">
              <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Item Details ({items.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Articles and opening inventory registered to this store
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/config/store-master/edit/${id}`}
              className="gap-1.5 h-8 px-3 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg flex items-center text-slate-700 dark:text-slate-300 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-500" />
              Manage Items
            </Link>
          </div>
        </div>

        {/* Summary Metric Pills */}
        {items.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Items</span>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 font-mono mt-0.5">{items.length}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Opening Stock</span>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400 font-mono mt-0.5">{totalOpeningStock.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Current Stock</span>
              <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 font-mono mt-0.5">{totalCurrentStock.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Closing Stock</span>
              <p className="text-lg font-bold text-teal-600 dark:text-teal-400 font-mono mt-0.5">{totalClosingStock.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Opening Value</span>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">{totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
          </div>
        )}

        {/* Table or Empty State */}
        {loadingItems ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-3">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-emerald-600"></div>
            <p className="text-xs text-slate-400 animate-pulse font-medium">Loading store items...</p>
          </div>
        ) : items.length > 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-50 dark:bg-slate-800/60">
                <TableRow>
                  <TableHead className="w-12 text-center text-xs font-bold">#</TableHead>
                  <TableHead className="text-xs font-bold">Article / Product</TableHead>
                  <TableHead className="text-xs font-bold">Description</TableHead>
                  <TableHead className="w-24 text-center text-xs font-bold">UOM</TableHead>
                  <TableHead className="w-28 text-right text-xs font-bold">Opening Stock</TableHead>
                  <TableHead className="w-28 text-right text-xs font-bold">Current Stock</TableHead>
                  <TableHead className="w-28 text-right text-xs font-bold">Closing Stock</TableHead>
                  <TableHead className="w-28 text-right text-xs font-bold">Opening Rate</TableHead>
                  <TableHead className="w-32 text-right text-xs font-bold">Total Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, index) => (
                  <TableRow key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 text-xs">
                    <TableCell className="text-center font-bold text-slate-400">{index + 1}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{item.articleName}</span>
                        {item.articleCode && (
                          <span className="text-[10px] font-mono text-slate-400">{item.articleCode}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-slate-600 dark:text-slate-400">{item.description}</TableCell>
                    <TableCell className="text-center font-semibold text-slate-600 dark:text-slate-300">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                        {item.uom}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {item.openingStock.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {item.currentStock.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-teal-600 dark:text-teal-400">
                      {item.closingStock.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-slate-700 dark:text-slate-300">
                      {item.openingRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {item.totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 space-y-3">
            <Building className="w-10 h-10 text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">No items found for this store.</p>
            <Link
              to={`/config/store-master/edit/${id}`}
              className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add items in Edit Store
            </Link>
          </div>
        )}
      </div>

    </motion.div>
  );
}
