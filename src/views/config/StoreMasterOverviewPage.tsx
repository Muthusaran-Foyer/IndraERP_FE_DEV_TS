import { useMemo } from 'react';
import { ChevronLeft, Building, Users, Activity, Package, Pencil, Plus, Download, Info } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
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

  const storeName = storeData.sm_name || storeData.name || 'Store Details';
  const storeCode = storeData.sm_code || 'N/A';
  const storeUser =
    typeof storeData.sm_store_user === 'object' && storeData.sm_store_user !== null
      ? (storeData.sm_store_user.username || storeData.sm_store_user.name || 'admin')
      : (storeData.sm_store_user || 'admin');
  const createdOn = storeData.sm_entered_date
    ? new Date(storeData.sm_entered_date).toLocaleDateString()
    : 'N/A';
  const stateLabel = storeData.sm_state
    ? (State.getStateByCodeAndCountry(storeData.sm_state, storeData.sm_country || '')?.name || storeData.sm_state)
    : '-';
  const countryLabel = storeData.sm_country
    ? (Country.getCountryByCode(storeData.sm_country)?.name || storeData.sm_country)
    : '-';

  const escapeHtml = (val: any) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handleExportExcel = () => {
    try {
      const fullAddress = [
        storeData.sm_addressline1,
        storeData.sm_addressline2,
        storeData.sm_city,
        stateLabel !== '-' ? stateLabel : '',
        storeData.sm_zipcode,
        countryLabel !== '-' ? countryLabel : '',
      ]
        .filter(Boolean)
        .join(', ');

      const itemRowsHtml = items
        .map(
          (item, index) => `
          <tr>
            <td style="text-align:center;">${index + 1}</td>
            <td>${escapeHtml(item.articleCode || '')}</td>
            <td>${escapeHtml(item.articleName)}</td>
            <td>${escapeHtml(item.description)}</td>
            <td style="text-align:center;">${escapeHtml(item.uom)}</td>
            <td style="text-align:right;mso-number-format:'#,##0.##';">${item.openingStock}</td>
            <td style="text-align:right;mso-number-format:'#,##0.##';">${item.currentStock}</td>
            <td style="text-align:right;mso-number-format:'#,##0.##';">${item.closingStock}</td>
            <td style="text-align:right;mso-number-format:'#,##0.00';">${item.openingRate.toFixed(2)}</td>
            <td style="text-align:right;mso-number-format:'#,##0.00';">${item.totalValue.toFixed(2)}</td>
          </tr>`
        )
        .join('');

      const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <style>
            body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; }
            table { border-collapse: collapse; width: 100%; margin-bottom: 14px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; }
            th { background-color: #f1f5f9; font-weight: bold; }
            .title { font-size: 16px; font-weight: bold; background: #0f172a; color: #ffffff; border: none; padding: 10px 12px; }
            .meta-label { background: #f8fafc; font-weight: bold; width: 18%; }
            .totals td { background: #e2e8f0; font-weight: bold; }
          </style>
        </head>
        <body>
          <table>
            <tr><td colspan="10" class="title">${escapeHtml(storeName)} — Store Overview</td></tr>
            <tr>
              <td class="meta-label">Store Code</td><td colspan="2">${escapeHtml(storeCode)}</td>
              <td class="meta-label">Status</td><td colspan="2">${isActive ? 'ACTIVE' : 'INACTIVE'}</td>
              <td class="meta-label">Created On</td><td colspan="3">${escapeHtml(createdOn)}</td>
            </tr>
            <tr>
              <td class="meta-label">Store User</td><td colspan="2">${escapeHtml(storeUser)}</td>
              <td class="meta-label">Address</td><td colspan="6">${escapeHtml(fullAddress || '-')}</td>
            </tr>
          </table>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Article Code</th>
                <th>Article / Product</th>
                <th>Description</th>
                <th>UOM</th>
                <th>Opening Stock</th>
                <th>Current Stock</th>
                <th>Closing Stock</th>
                <th>Opening Rate</th>
                <th>Total Value</th>
              </tr>
            </thead>
            <tbody>
              ${itemRowsHtml || '<tr><td colspan="10" style="text-align:center;">No items registered to this store.</td></tr>'}
            </tbody>
            <tfoot>
              <tr class="totals">
                <td colspan="5" style="text-align:right;">Totals (${items.length} items)</td>
                <td style="text-align:right;mso-number-format:'#,##0.##';">${totalOpeningStock}</td>
                <td style="text-align:right;mso-number-format:'#,##0.##';">${totalCurrentStock}</td>
                <td style="text-align:right;mso-number-format:'#,##0.##';">${totalClosingStock}</td>
                <td></td>
                <td style="text-align:right;mso-number-format:'#,##0.00';">${totalValue.toFixed(2)}</td>
              </tr>
            </tfoot>
          </table>
        </body>
        </html>
      `;

      const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeFileCode = String(storeCode !== 'N/A' ? storeCode : id).replace(/[^a-zA-Z0-9_-]/g, '_');
      link.href = url;
      link.download = `Store_${safeFileCode}_Overview.xls`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Store overview exported to Excel!');
    } catch (err) {
      console.error('Export failed', err);
      toast.error('Failed to export store overview.');
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-[1600px] mx-auto p-2 space-y-6 text-left store-overview-print">
      <Breadcrumb className="print:hidden">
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

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full lg:w-auto print:hidden">
            <button
              type="button"
              onClick={handleExportExcel}
              className="gap-1.5 h-9 px-4 shrink-0 shadow-sm border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center flex-1 sm:flex-initial transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Excel
            </button>
            <Link
              to={`/config/store-master/edit/${id}`}
              className="gap-1.5 h-9 px-4 shrink-0 shadow-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg uppercase tracking-wider flex items-center justify-center flex-1 sm:flex-initial transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-slate-500" /> Edit Store
            </Link>
            <Link
              to="/config/store-master"
              className="gap-1.5 h-9 px-4 shrink-0 shadow-md transition-all active:scale-95 text-white text-xs font-bold rounded-lg uppercase tracking-wider flex items-center flex-1 sm:flex-initial justify-center"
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
              <Popover>
                <PopoverTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Stock definitions"
                      title="About Opening, Current, and Closing Stock"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                    />
                  }
                >
                  <Info className="w-3.5 h-3.5" />
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80 sm:w-96 p-4 text-left normal-case tracking-normal space-y-3 shadow-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl">
                  <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                      Stock Definitions
                    </span>
                  </div>
                  <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <div>
                      <p className="font-bold text-blue-700 dark:text-blue-400">Opening Stock</p>
                      <p>Updated once yearly. Represents the baseline inventory quantity at the start of the year (used with Opening Rate to calculate Total Value).</p>
                    </div>
                    <div>
                      <p className="font-bold text-indigo-700 dark:text-indigo-400">Current Stock</p>
                      <p>Updated based on transactions. Reflects the live available quantity in the store after each inward/outward movement, transfer, or adjustment.</p>
                    </div>
                    <div>
                      <p className="font-bold text-emerald-700 dark:text-emerald-400">Closing Stock</p>
                      <p>Updated once monthly. Represents the ending stock balance recorded for the month.</p>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Articles and opening inventory registered to this store
            </p>
          </div>

          <div className="flex items-center gap-2 print:hidden">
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
                <TableRow className="bg-slate-100/80 dark:bg-slate-800/80 text-xs font-bold border-t-2 border-slate-200 dark:border-slate-700">
                  <TableCell colSpan={4} className="text-right text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    Totals ({items.length} items)
                  </TableCell>
                  <TableCell className="text-right font-mono text-slate-900 dark:text-slate-100">
                    {totalOpeningStock.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-mono text-indigo-700 dark:text-indigo-300">
                    {totalCurrentStock.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-mono text-teal-700 dark:text-teal-300">
                    {totalClosingStock.toLocaleString()}
                  </TableCell>
                  <TableCell />
                  <TableCell className="text-right font-mono text-emerald-700 dark:text-emerald-300">
                    {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </TableCell>
                </TableRow>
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

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .store-overview-print, .store-overview-print * { visibility: visible; }
          .store-overview-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
            color: black !important;
          }
          .store-overview-print .print\\:hidden { display: none !important; }
          @page { size: A4 landscape; margin: 10mm; }
        }
      `}</style>

    </motion.div>
  );
}
