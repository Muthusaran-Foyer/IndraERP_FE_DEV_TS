import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, NavLink, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
  Info,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { dropdownService } from '@/services/dropdownService';
import { apiClient } from '@/lib/api-client';
import { storeSupplierScheduleService, storePurchaseOrderService, storeOrderService } from '@/services/store/storeServices';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import { useSupplierScheduleStore } from '@/store/useSupplierScheduleStore';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

const parseDateRobust = (raw: any): Date | null => {
  if (!raw) return null;
  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? null : raw;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'invalid date') return null;

    // Check if DD-MM-YYYY or DD/MM/YYYY
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (ddmmyyyy) {
      const day = parseInt(ddmmyyyy[1], 10);
      const month = parseInt(ddmmyyyy[2], 10) - 1;
      const year = parseInt(ddmmyyyy[3], 10);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) return d;
    }

    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) return d;
  }
  if (typeof raw === 'number') {
    const d = new Date(raw);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
};

const extractPoDate = (poObj: any): Date | null => {
  if (!poObj) return null;
  const rawDate =
    poObj.po_date ||
    poObj.pd_date ||
    poObj.po_sc_date ||
    poObj.po_schdate ||
    poObj.order_date ||
    poObj.created_date ||
    poObj.created_at ||
    poObj.date ||
    poObj.poDate;
  return parseDateRobust(rawDate);
};

const scheduleSchema = z.object({
  scheduleCode: z.string().optional(),
  poNo: z.string().min(1, 'PO No is required'),
  supplierName: z.string().min(1, 'Supplier is required'),
  poDate: z.union([z.date(), z.string()]).nullable().refine((val) => {
    if (!val) return false;
    const d = val instanceof Date ? val : new Date(val);
    return !isNaN(d.getTime());
  }, { message: "PO Date is required." }),
  poScheduleDate: z.union([z.date(), z.string()]).nullable().refine((val) => {
    if (!val) return false;
    const d = val instanceof Date ? val : new Date(val);
    return !isNaN(d.getTime());
  }, { message: "Schedule Date is required." }),
  carrierName: z.string().optional(),
  loadingPort: z.string().optional(),
  dischargePort: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Article is required'),
    productName: z.string().optional(),
    poQuantity: z.coerce.number().min(0),
    availableQty: z.coerce.number().min(0),
    scheduleQty: z.coerce.number().min(0, 'Schedule Qty must be at least 0'),
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof scheduleSchema>;

export default function SupplierScheduleCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [storeOrders, setStoreOrders] = useState<any[]>([]);
  const [analyticsProducts, setAnalyticsProducts] = useState<any[]>([]);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);
  const lastAnalyticsOrderRef = useRef<string>('');
  const { data: dropdownsData } = useDropdownsQuery();

  const poIdParam = searchParams.get('poId') || (location.state as any)?.poId;
  const poNoParam = searchParams.get('poNo') || (location.state as any)?.poNo;

  // 1. Fetch Supplier dropdown directly from /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['agencySupplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  const companies = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData;
  }, [dropdownsData?.compRes]);

  const supplierOptions = React.useMemo(() => {
    const rawData = supplierDropdownRes?.data?.results || supplierDropdownRes?.data || supplierDropdownRes?.results || supplierDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];

    // Fallback if needed
    if (list.length === 0 && companies.length > 0) {
      return companies.map((item: any) => ({
        label: item.name || item.com_displayname || item.com_name || item.company_name || String(item.id),
        value: String(item.id),
        raw: item
      }));
    }

    return list.map((item: any) => {
      const supId = item.value !== undefined && item.value !== null ? item.value : (item.id || item.supplier_id || item.com_id || item.com_key);
      const labelName = item.label || item.com_name || item.com_displayname || item.name || item.company_name || item.com_legalname || (supId ? `Supplier #${supId}` : '');
      return {
        label: String(labelName && labelName !== 'undefined' ? labelName : `Supplier #${supId}`),
        value: String(supId),
        raw: item
      };
    }).filter((s: any) => Boolean(s.value) && s.value !== 'undefined' && s.value !== 'null');
  }, [supplierDropdownRes, companies]);

  const companyOptions = supplierOptions;

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const form = useForm<FormValues>({
    resolver: zodResolver(scheduleSchema) as any,
    defaultValues: {
      scheduleCode: '',
      poDate: null,
      poScheduleDate: null,
      supplierName: '',
      poNo: poIdParam ? String(poIdParam) : '',
      items: [{ articleNo: '', productName: '', poQuantity: 0, availableQty: '0.0' as any, scheduleQty: '0.0' as any }]
    }
  });

  const { register, control, handleSubmit, setValue, watch, reset, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (!item?.articleNo || String(item.articleNo).trim() === '') {
          toast.error(`Please select a product for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    append({ articleNo: '', productName: '', poQuantity: 0, availableQty: '0.0' as any, scheduleQty: '0.0' as any });
  };

  const watchedItems = watch('items') || [];
  const productOptions = React.useMemo(() => {
    const list = fullProducts.map((item: any) => ({
      label: `${item.p_code || item.p_article_no || ''} - ${item.p_name || item.name || String(item.id)}`.replace(/^- /, ''),
      value: String(item.id)
    }));
    watchedItems.forEach((it: any) => {
      if (it?.articleNo && !list.some(p => String(p.value) === String(it.articleNo))) {
        list.push({
          label: it.productName ? `${it.articleNo} - ${it.productName}` : String(it.articleNo),
          value: String(it.articleNo)
        });
      }
    });
    analyticsProducts.forEach((ap: any) => {
      const apId = String(ap.product_id || ap.article_no || '');
      if (apId && !list.some(p => String(p.value) === apId)) {
        list.push({
          label: ap.product_code ? `${ap.product_code} - ${ap.product_name || apId}` : (ap.product_name || apId),
          value: apId
        });
      }
    });
    return list;
  }, [fullProducts, watchedItems, analyticsProducts]);

  const rowProductOptionsMap = React.useMemo(() => {
    return fields.map((_, index) => {
      const currentItem = watchedItems[index];
      const currentVal = String(currentItem?.articleNo || '').trim().toLowerCase();
      const otherSelectedIds = new Set<string>();

      watchedItems.forEach((it: any, i: number) => {
        if (i !== index) {
          const itVal = String(it?.articleNo || '').trim().toLowerCase();
          if (itVal && itVal !== 'undefined' && itVal !== 'null') {
            otherSelectedIds.add(itVal);
          }
        }
      });

      return productOptions.filter((p: any) => {
        const pVal = String(p.value).trim().toLowerCase();
        if (pVal === currentVal) return true;
        return !otherSelectedIds.has(pVal);
      });
    });
  }, [productOptions, watchedItems, fields]);

  const selectedSupplierId = watch('supplierName');

  useEffect(() => {
    storePurchaseOrderService.getAll(1, { pageSize: 1000 }).then(res => {
      const list = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      setPurchaseOrders(list);
    }).catch(console.error);
    storeOrderService.getAll(1, { pageSize: 1000 }).then(res => {
      const list = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      setStoreOrders(list);
    }).catch(console.error);
  }, []);

  // Fetch Supplier POs using dropdown/supplier-purchase-orders/?supplier_id=<id>
  const { data: supplierPoRes, isError: poQueryError } = useQuery({
    queryKey: ['supplierPurchaseOrders', selectedSupplierId],
    queryFn: async () => {
      try {
        return await dropdownService.getSupplierPurchaseOrders(selectedSupplierId);
      } catch (err) {
        console.warn('Supplier purchase orders API error:', err);
        return [];
      }
    },
    enabled: !!selectedSupplierId && selectedSupplierId !== '0' && selectedSupplierId !== '',
    retry: false
  });

  const purchaseOrderOptions = React.useMemo(() => {
    if (!selectedSupplierId) return [];

    let rawList: any[] = [];
    if (Array.isArray(supplierPoRes)) {
      rawList = supplierPoRes;
    } else if (supplierPoRes?.data || supplierPoRes?.results) {
      rawList = supplierPoRes.data || supplierPoRes.results || [];
    }

    // If dropdown API returned empty or errored, check in-memory purchaseOrders matching supplier
    if (rawList.length === 0 && purchaseOrders.length > 0) {
      const matching = purchaseOrders.filter((p: any) => {
        const sKey = p.po_supplierkey?.id ?? p.po_supplierkey ?? p.po_supplier_id?.id ?? p.po_supplier_id ?? p.supplier_id ?? p.supplier ?? p.supplier_key;
        return String(sKey) === String(selectedSupplierId);
      });
      if (matching.length > 0) {
        rawList = matching;
      }
    }

    if (poQueryError && rawList.length === 0) {
      return [{ label: 'No POs Found', value: '-' }];
    }

    if (supplierPoRes !== undefined && rawList.length === 0) {
      return [{ label: 'No POs Found for Supplier', value: '-' }];
    }

    const list = rawList.map((po: any) => ({
      label: po.po_code || po.po_no || po.code || po.label || String(po.id),
      value: String(po.id || po.value || po.po_code),
      raw: po
    }));

    const currentPoNo = watch('poNo');
    if (currentPoNo && currentPoNo !== '-' && !list.some((item: any) => String(item.value) === String(currentPoNo))) {
      list.unshift({
        label: String(currentPoNo),
        value: String(currentPoNo),
        raw: null
      });
    }

    return list.length > 0 ? list : [{ label: 'No POs Found for Supplier', value: '-' }];
  }, [supplierPoRes, poQueryError, selectedSupplierId, watch('poNo'), purchaseOrders]);

  const resolveCustomerOrderId = async (poObj: any): Promise<string> => {
    if (!poObj) return '';

    // 1. Direct po_order_reference object
    if (typeof poObj.po_order_reference === 'object' && poObj.po_order_reference !== null) {
      const code = poObj.po_order_reference.so_code || poObj.po_order_reference.order_code || poObj.po_order_reference.code;
      if (code) return String(code);
      if (poObj.po_order_reference.id) {
        const idStr = String(poObj.po_order_reference.id);
        const found = storeOrders.find((o: any) => String(o.id) === idStr || o.so_code === idStr);
        if (found?.so_code) return String(found.so_code);
        try {
          const ordRes = await storeOrderService.getById(idStr);
          const raw = ordRes?.data || ordRes;
          const o = Array.isArray(raw) ? raw[0] : raw;
          if (o?.so_code) return String(o.so_code);
        } catch {}
        return idStr;
      }
    }

    // 2. Direct string or number in po_order_reference
    if (poObj.po_order_reference) {
      const refStr = String(poObj.po_order_reference);
      if (refStr.startsWith('ORD') || refStr.startsWith('SO')) {
        return refStr;
      }
      const found = storeOrders.find((o: any) => String(o.id) === refStr || o.so_code === refStr);
      if (found?.so_code) return String(found.so_code);
      if (!isNaN(Number(refStr))) {
        try {
          const ordRes = await storeOrderService.getById(refStr);
          const raw = ordRes?.data || ordRes;
          const o = Array.isArray(raw) ? raw[0] : raw;
          if (o?.so_code) return String(o.so_code);
        } catch {}
      }
      return refStr;
    }

    // 3. po_order_id or customer_order_id or so_code on poObj
    if (poObj.po_order_id) {
      if (typeof poObj.po_order_id === 'object' && poObj.po_order_id !== null) {
        const code = poObj.po_order_id.so_code || poObj.po_order_id.order_code || poObj.po_order_id.code;
        if (code) return String(code);
        if (poObj.po_order_id.id) {
          const idStr = String(poObj.po_order_id.id);
          const found = storeOrders.find((o: any) => String(o.id) === idStr || o.so_code === idStr);
          if (found?.so_code) return String(found.so_code);
        }
      } else {
        const idStr = String(poObj.po_order_id);
        if (idStr.startsWith('ORD') || idStr.startsWith('SO')) return idStr;
        const found = storeOrders.find((o: any) => String(o.id) === idStr || o.so_code === idStr);
        if (found?.so_code) return String(found.so_code);
      }
    }

    if (poObj.customer_order_id) return String(poObj.customer_order_id);
    if (poObj.customer_order_code) return String(poObj.customer_order_code);
    if (poObj.so_code) return String(poObj.so_code);
    if (poObj.order_code) return String(poObj.order_code);
    if (poObj.order_no) return String(poObj.order_no);

    // 4. Fallback search params
    const paramCode = searchParams.get('customer_order_id') || searchParams.get('orderNo') || searchParams.get('so_code');
    if (paramCode) return String(paramCode);

    // 5. Fallback PO code if no customer order is attached
    if (poObj.po_code) return String(poObj.po_code);

    return '';
  };

  const fetchOrderScheduleAnalytics = async (customerOrderId: string) => {
    if (!customerOrderId) return [];
    try {
      setIsLoadingAnalytics(true);
      const res: any = await apiClient.get('/api/reports/order-schedule-analytics/', {
        params: {
          bussiness_type: 'store',
          business_type: 'store',
          customer_order_id: customerOrderId
        }
      });
      const data = res?.data || res;
      const list = 
        data?.products || 
        data?.data?.products || 
        data?.results || 
        data?.data?.results || 
        (Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));

      if (Array.isArray(list) && list.length > 0) {
        setAnalyticsProducts(list);
        return list;
      }
    } catch (err) {
      console.warn(`Failed to fetch order schedule analytics for ${customerOrderId}:`, err);
    } finally {
      setIsLoadingAnalytics(false);
    }
    return [];
  };

  const applyPoToForm = async (poObj: any) => {
    if (!poObj) return;

    if (poObj.id || poObj.po_code) {
      setValue('poNo', String(poObj.id || poObj.po_code || ''));
    }

    // Prefetch and map PO Date properly
    const parsedDate = extractPoDate(poObj);
    if (parsedDate) {
      setValue('poDate', parsedDate);
    }

    const suppId = 
      poObj.po_supplierkey?.id ||
      poObj.po_supplierkey ||
      poObj.po_supplier_id?.id ||
      poObj.po_supplier_id ||
      poObj.supplierId ||
      poObj.supplier ||
      poObj.supplier_key;

    if (suppId) {
      const suppIdStr = typeof suppId === 'object' ? String(suppId.id || suppId.com_name || '') : String(suppId);
      if (suppIdStr && !watch('supplierName')) {
        setValue('supplierName', suppIdStr);
      }
    }

    // Resolve Customer Order ID / Code
    const customerOrderId = await resolveCustomerOrderId(poObj);

    // Fetch Analytics for this customer order
    let analyticsList: any[] = [];
    if (customerOrderId) {
      analyticsList = await fetchOrderScheduleAnalytics(customerOrderId);
      // If empty and customerOrderId was different from po_code, try po_code as fallback
      if (analyticsList.length === 0 && poObj.po_code && poObj.po_code !== customerOrderId) {
        analyticsList = await fetchOrderScheduleAnalytics(poObj.po_code);
      }
      if (analyticsList.length > 0 && lastAnalyticsOrderRef.current !== customerOrderId) {
        lastAnalyticsOrderRef.current = customerOrderId;
        toast.success(`Available quantities loaded for Order ${customerOrderId}`);
      }
    }

    const poItems =
      poObj.PD_PIDinTblPurchaseorderdetailsStore ||
      poObj.TblPurchaseorderheaderinPurchaseorderdetailsStore ||
      poObj.TblPurchaseorderheaderinTblPurchaseorderdetails ||
      poObj.agen_trad_po_idFROMTblMasterOrderStore ||
      poObj.line_items ||
      poObj.items ||
      poObj.details ||
      poObj.po_details ||
      poObj.products ||
      [];

    if (Array.isArray(poItems) && poItems.length > 0) {
      const mappedItems = poItems.map((item: any) => {
        const prodObj = item.pd_product_id || item.product_id || item.pd_pid;
        const prodId = typeof prodObj === 'object' && prodObj !== null 
          ? String(prodObj.id || prodObj.p_code || '') 
          : String(prodObj || item.pd_article_no || item.articleNo || item.product_code || '');
        const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
        const qty = Number(item.pd_quantity || item.pd_no_of_pieces || item.quantity || item.po_quantity || item.ordered_qty || 0);

        // Match with analytics products
        const matchedAnalytics = analyticsList.find((p: any) => {
          if (p.order_detail_id !== undefined && p.order_detail_id !== null && item.id !== undefined && item.id !== null) {
            if (String(p.order_detail_id) === String(item.id)) return true;
          }
          if (p.product_id !== undefined && p.product_id !== null) {
            if (String(p.product_id) === String(prodId) || String(p.product_id) === String(matchedProd?.id)) return true;
          }
          if (p.product_code) {
            const pCodeStr = String(p.product_code).toLowerCase().trim();
            if (matchedProd?.p_code && String(matchedProd.p_code).toLowerCase().trim() === pCodeStr) return true;
            if (prodId && prodId.toLowerCase().trim() === pCodeStr) return true;
            if (item.product_code && String(item.product_code).toLowerCase().trim() === pCodeStr) return true;
            if (item.pd_article_no && String(item.pd_article_no).toLowerCase().trim() === pCodeStr) return true;
          }
          if (p.article_no) {
            const artStr = String(p.article_no).toLowerCase().trim();
            if (matchedProd?.p_article_no && String(matchedProd.p_article_no).toLowerCase().trim() === artStr) return true;
            if (matchedProd?.p_code && String(matchedProd.p_code).toLowerCase().trim() === artStr) return true;
            if (prodId && prodId.toLowerCase().trim() === artStr) return true;
            if (item.pd_article_no && String(item.pd_article_no).toLowerCase().trim() === artStr) return true;
            if (item.articleNo && String(item.articleNo).toLowerCase().trim() === artStr) return true;
          }
          return false;
        });

        let availQty: number;
        if (matchedAnalytics) {
          const rawAvail = matchedAnalytics.unscheduled_qty ?? matchedAnalytics.available_qty ?? matchedAnalytics.availableQuantity ?? matchedAnalytics.pending_quantity;
          availQty = rawAvail !== undefined && rawAvail !== null ? Math.max(0, parseFloat(String(rawAvail)) || 0) : 0;
        } else {
          availQty = Math.max(0, parseFloat(String(item.available_qty ?? item.unscheduled_qty ?? item.pending_quantity ?? qty)) || 0);
        }

        const schedQty = item.scheduled_qty !== undefined && item.scheduled_qty !== null
          ? (parseFloat(String(item.scheduled_qty)) || 0)
          : (item.schedule_qty !== undefined && item.schedule_qty !== null
            ? (parseFloat(String(item.schedule_qty)) || 0)
            : (availQty > 0 ? availQty : 0));

        const prodName = item.supplier_des || item.design_detail || item.pd_remarks || item.pd_description || item.order_description || item.description || item.product_name || prodObj?.p_description || prodObj?.p_name || matchedProd?.p_description || matchedProd?.p_name || (prodId ? `Product #${prodId}` : '');
        return {
          articleNo: matchedProd ? String(matchedProd.id) : (prodId || ''),
          productName: prodName,
          poQuantity: qty,
          availableQty: availQty,
          scheduleQty: schedQty
        };
      });
      setValue('items', mappedItems);
    } else if (analyticsList.length > 0) {
      // If PO items list was empty, populate from analytics items
      const mappedItems = analyticsList.map((p: any) => {
        const prodIdStr = String(p.product_id ?? '');
        const matchedProd = fullProducts.find((fp: any) =>
          String(fp.id) === prodIdStr ||
          fp.p_code === p.product_code ||
          fp.p_article_no === p.article_no
        );
        const prodLabel = p.product_name || matchedProd?.p_name || matchedProd?.p_description || p.product_code || (p.article_no ? `Article ${p.article_no}` : `Product #${prodIdStr}`);
        const ordQty = parseFloat(String(p.ordered_qty ?? p.orderedQuantity ?? 0)) || 0;
        const unschedQty = parseFloat(String(p.unscheduled_qty ?? p.available_qty ?? p.availableQuantity ?? 0)) || 0;
        const schedQty = parseFloat(String(p.scheduled_qty ?? p.schedule_qty ?? (unschedQty > 0 ? unschedQty : 0))) || 0;

        return {
          articleNo: matchedProd ? String(matchedProd.id) : prodIdStr,
          productName: prodLabel,
          poQuantity: ordQty,
          availableQty: unschedQty,
          scheduleQty: unschedQty > 0 ? unschedQty : schedQty
        };
      });
      setValue('items', mappedItems);
    }
  };

  const handleSupplierChange = async (supplierId: string) => {
    setValue('supplierName', supplierId, { shouldValidate: true });
    // Reset Order No & items so user selects the Order No based on the chosen supplier
    setValue('poNo', '', { shouldValidate: true });
    setValue('poDate', null);
    setAnalyticsProducts([]);
    lastAnalyticsOrderRef.current = '';
    setValue('items', [{ articleNo: '', productName: '', poQuantity: 0, availableQty: '0.0' as any, scheduleQty: '0.0' as any }]);
  };

  const handlePoChange = async (poVal: string) => {
    setValue('poNo', poVal, { shouldValidate: true });
    lastAnalyticsOrderRef.current = '';
    if (!poVal || poVal === '-') {
      setValue('items', [{ articleNo: '', productName: '', poQuantity: 0, availableQty: '0.0' as any, scheduleQty: '0.0' as any }]);
      return;
    }

    // Immediately extract date from raw PO if found in purchaseOrderOptions or purchaseOrders
    const matchedOpt = purchaseOrderOptions.find(o => String(o.value) === String(poVal));
    const matchedPo = (matchedOpt as any)?.raw || purchaseOrders.find((p: any) => String(p.id) === String(poVal) || p.po_code === poVal || p.poCode === poVal);

    if (matchedPo) {
      const poDate = extractPoDate(matchedPo);
      if (poDate) {
        setValue('poDate', poDate);
      }
      applyPoToForm(matchedPo);
    }

    // Also fetch full detail to ensure line items & full PO date are loaded
    const targetId = (matchedPo?.id && !isNaN(Number(matchedPo.id))) ? matchedPo.id : poVal;
    if (targetId && targetId !== '-') {
      const numId = !isNaN(Number(targetId)) ? targetId : matchedPo?.id;
      if (numId) {
        try {
          const dRes = await storePurchaseOrderService.getById(numId);
          const fullPo = Array.isArray(dRes?.data) ? dRes.data[0] : (dRes?.data?.results ? dRes.data.results[0] : (dRes?.data || dRes));
          if (fullPo) applyPoToForm(fullPo);
        } catch (err) {
          console.warn('Failed to fetch full PO detail:', err);
        }
      }
    }
  };

  const selectedPoId = watch('poNo');

  const { data: selectedPoDetails } = useQuery({
    queryKey: ['fullSupplierPoDetail', selectedPoId],
    queryFn: async () => {
      if (!selectedPoId || selectedPoId === '-' || selectedPoId === '') return null;
      let targetId = selectedPoId;
      if (isNaN(Number(targetId))) {
        const found = purchaseOrders.find((p: any) => p.po_code === targetId || p.poCode === targetId || String(p.id) === targetId);
        if (found?.id) {
          targetId = String(found.id);
        }
      }
      try {
        const res = await storePurchaseOrderService.getById(targetId);
        return Array.isArray(res?.data) ? res.data[0] : (res?.data?.results ? res.data.results[0] : (res?.data || res));
      } catch (err) {
        return null;
      }
    },
    enabled: !isEdit && !!selectedPoId && selectedPoId !== '-' && selectedPoId !== ''
  });

  useEffect(() => {
    if (!isEdit && selectedPoDetails) {
      const poObj = Array.isArray(selectedPoDetails) ? selectedPoDetails[0] : selectedPoDetails;
      if (poObj) {
        applyPoToForm(poObj);
      }
    }
  }, [selectedPoDetails, isEdit, fullProducts]);

  const { data: poRes } = useQuery({
    queryKey: ['storePoDetail', poIdParam],
    queryFn: () => storePurchaseOrderService.getById(poIdParam!),
    enabled: !isEdit && !!poIdParam,
  });

  useEffect(() => {
    if (!isEdit && poRes) {
      const po = poRes?.data || poRes;
      const poObj = Array.isArray(po) ? po[0] : po;
      if (poObj) {
        applyPoToForm(poObj);
      }
    }
  }, [poRes, isEdit, setValue, fullProducts]);

  const { data: scheduleRes } = useQuery({
    queryKey: ['storeSupplierSchedule', id],
    queryFn: () => storeSupplierScheduleService.getById(id!),
    enabled: isEdit && !!id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (isEdit && scheduleRes) {
      const schedule = scheduleRes?.data || scheduleRes;
      const rawSch = Array.isArray(schedule) ? schedule[0] : schedule;
      if (rawSch) {
        initialValuesRef.current = rawSch;
        const scheduleCode = rawSch.schedule_code || rawSch.sh_code || `SCH-${id}`;
        
        let supplierName = '';
        const rawSupp = rawSch.supplier_key || rawSch.supplierName || rawSch.supplier_id;
        if (rawSupp) {
          const suppVal = typeof rawSupp === 'object' ? (rawSupp.id || rawSupp.value) : rawSupp;
          const foundSup = supplierOptions.find((c: any) => String(c.value) === String(suppVal) || c.label === suppVal);
          const company = companies.find((c: any) => String(c.id) === String(suppVal) || c.com_name === suppVal);
          supplierName = foundSup ? String(foundSup.value) : (company ? String(company.id) : String(suppVal));
        }

        let poNo = '';
        const rawPo = rawSch.po_no || rawSch.poNo;
        if (rawPo) {
          const poVal = typeof rawPo === 'object' ? (rawPo.id || rawPo.poCode) : rawPo;
          const poObj = purchaseOrders.find((p: any) => String(p.id) === String(poVal) || p.poCode === poVal);
          poNo = poObj ? String(poObj.id) : String(poVal);
        }

        const poDate = extractPoDate(rawSch) || (rawSch.pd_date ? new Date(rawSch.pd_date) : null);
        const poScheduleDate = rawSch.po_schdate ? new Date(rawSch.po_schdate) : null;

        const details = rawSch.TblSupplierscheduleheaderinTblSupplierscheduledetails || rawSch.details || rawSch.items || [];
        let items: any[] = [];
        if (details.length > 0) {
          items = details.map((det: any) => {
            const prodId = String(det.product_id?.id || det.product_id || det.articleNo || '');
            const prodObj = fullProducts.find((p: any) => String(p.id) === prodId);
            return {
              id: det.id,
              articleNo: prodObj ? String(prodObj.id) : prodId,
              productName: det.product_id?.p_description || det.product_id?.p_name || prodObj?.p_description || prodObj?.p_name || '',
              poQuantity: Number(det.po_quantity || det.quantity || 0),
              availableQty: Number(det.available_qty || 0),
              scheduleQty: Number(det.scheduled_qty || det.schedule_qty || 0)
            };
          });
        } else {
          items = [{ articleNo: '', productName: '', poQuantity: 0, availableQty: '0.0' as any, scheduleQty: '0.0' as any }];
        }

        reset({
          scheduleCode,
          supplierName,
          poNo,
          poDate,
          poScheduleDate,
          carrierName: rawSch.carrierName || '',
          loadingPort: rawSch.loadingPort || '',
          dischargePort: rawSch.dischargePort || '',
          items
        });
      }
    }
  }, [scheduleRes, isEdit, reset, fullProducts, companies, supplierOptions, purchaseOrders, id]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeSupplierScheduleService.update(id!, payload),
    onSuccess: () => {
      toast.success('Supplier schedule updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSupplierSchedules'] });
      useSupplierScheduleStore.getState().fetchSchedules();
      navigate('/store/supplier-schedule');
    },
    onError: () => toast.error('Failed to update supplier schedule'),
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storeSupplierScheduleService.create(payload),
    onSuccess: () => {
      toast.success('Supplier schedule created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSupplierSchedules'] });
      useSupplierScheduleStore.getState().fetchSchedules();
      navigate('/store/supplier-schedule');
    },
    onError: () => toast.error('Failed to create supplier schedule'),
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      // Validate unique products and non-negative quantities
      const seenProductIds = new Set<string>();
      for (let i = 0; i < (data.items || []).length; i++) {
        const it = data.items[i];
        if (it.articleNo) {
          const pVal = String(it.articleNo).trim().toLowerCase();
          if (seenProductIds.has(pVal)) {
            const prodObj = fullProducts.find((p: any) => String(p.id).toLowerCase() === pVal || String(p.p_code || '').toLowerCase() === pVal || String(p.p_name || '').toLowerCase() === pVal);
            const pName = prodObj?.p_name || prodObj?.name || `Product #${pVal}`;
            toast.error(`Duplicate product "${pName}" selected in row ${i + 1}. Each row must have a unique product.`);
            setIsSubmitting(false);
            return;
          }
          seenProductIds.add(pVal);
        }
        if (Number(it.scheduleQty) < 0) {
          toast.error(`Row ${i + 1}: Schedule quantity cannot be negative`);
          setIsSubmitting(false);
          return;
        }
      }

      const rawUserId = localStorage.getItem('userId') || localStorage.getItem('user_id') || useAuthStore.getState().user?.id || useAuthStore.getState().user?.user_id;
      const currentUserId = rawUserId && !isNaN(parseInt(String(rawUserId), 10)) && parseInt(String(rawUserId), 10) > 0 ? parseInt(String(rawUserId), 10) : null;

      const company = (supplierOptions.find((c: any) => String(c.value) === String(data.supplierName)) as any)?.raw || companies.find((c: any) => String(c.id) === data.supplierName || c.com_name === data.supplierName);
      const po = purchaseOrders.find(p => String(p.id) === data.poNo || p.poCode === data.poNo || p.po_code === data.poNo);

      const supplierKeyNum = company ? Number(company.id || company.value || data.supplierName) : (data.supplierName ? Number(data.supplierName) : 1);
      const poNoNum = po ? Number(po.id) : (data.poNo ? Number(data.poNo) : 1);

      const poScheduleDateObj = data.poScheduleDate instanceof Date ? data.poScheduleDate : (data.poScheduleDate ? new Date(data.poScheduleDate) : new Date());
      const poDateObj = data.poDate instanceof Date ? data.poDate : (data.poDate ? new Date(data.poDate) : null);

      if (isEdit && initialValuesRef.current) {
        const initial = initialValuesRef.current;
        const patchPayload: any = { id: Number(id) || id };

        if (data.scheduleCode !== initial.schedule_code) patchPayload.schedule_code = data.scheduleCode;
        if (supplierKeyNum && supplierKeyNum !== Number(initial.supplier_key?.id || initial.supplier_key)) {
          patchPayload.supplier_key = supplierKeyNum;
        }
        if (poNoNum && poNoNum !== Number(initial.po_no?.id || initial.po_no)) {
          patchPayload.po_no = poNoNum;
        }

        const newPdDate = poDateObj ? poDateObj.toISOString() : null;
        if (newPdDate !== initial.pd_date) patchPayload.pd_date = newPdDate;

        const newSchDate = poScheduleDateObj.toISOString();
        if (newSchDate !== initial.po_schdate) patchPayload.po_schdate = newSchDate;

        const initialDetails = initial.TblSupplierscheduleheaderinTblSupplierscheduledetails || [];
        const itemsChanged = data.items.length !== initialDetails.length || data.items.some((item, index) => {
          const orig = initialDetails[index];
          if (!orig) return true;
          return (
            Number(item.articleNo) !== Number(orig.product_id?.id || orig.product_id) ||
            Number(item.availableQty) !== Number(orig.available_qty) ||
            Number(item.scheduleQty) !== Number(orig.scheduled_qty)
          );
        });

        if (itemsChanged) {
          patchPayload.TblSupplierscheduleheaderinTblSupplierscheduledetails = data.items.map(item => {
            const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || String(p.product_id) === item.articleNo || String(p.p_id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
            const rawId = prodObj?.product_id ?? prodObj?.p_id ?? prodObj?.id ?? item.articleNo;
            const prodIdNum = Number(rawId);
            return {
              ...(item.id ? { id: item.id } : {}),
              product_id: isNaN(prodIdNum) ? null : prodIdNum,
              available_qty: String(item.availableQty || 0),
              scheduled_qty: String(item.scheduleQty || 0),
              deleted: false,
              created_at: new Date().toISOString(),
              created_by: currentUserId,
              last_updated_by: currentUserId
            };  
          });
        }

        updateMutation.mutate(patchPayload);
        return;
      }

      const payload = {
        ...(isEdit && data.scheduleCode ? { schedule_code: data.scheduleCode } : {}),
        supplier_key: isNaN(supplierKeyNum!) ? null : supplierKeyNum,
        po_no: isNaN(poNoNum!) ? null : poNoNum,
        pd_date: poDateObj ? poDateObj.toISOString() : null,
        po_schdate: poScheduleDateObj.toISOString(),
        com_key: 1,
        deleted: null,
        created_at: new Date().toISOString(),
        created_by: currentUserId,
        last_updated_by: currentUserId,
        deleted_by: null,
        TblSupplierscheduleheaderinTblSupplierscheduledetails: data.items.map(item => {
          const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || String(p.product_id) === item.articleNo || String(p.p_id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
          const rawId = prodObj?.product_id ?? prodObj?.p_id ?? prodObj?.id ?? item.articleNo;
          const prodIdNum = Number(rawId);
          return {
            ...(item.id ? { id: item.id } : {}),
            product_id: isNaN(prodIdNum) ? null : prodIdNum,
            available_qty: String(item.availableQty || 0),
            scheduled_qty: String(item.scheduleQty || 0),
            deleted: null,
            created_at: new Date().toISOString(),
            created_by: currentUserId,
            last_updated_by: currentUserId,
            deleted_by: null
          };
        })
      };

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit supplier schedule');
    }
  };

  const selectedPoDate = watch('poDate');
  const selectedScheduleDate = watch('poScheduleDate');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit(onSubmit as any)} className="space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/supplier-schedule">Supplier Schedules</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Schedule</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Truck className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Supplier Schedule' : 'Create Supplier Schedule'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/supplier-schedule')}
              className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <ArrowLeft className="h-4 w-4" /> Back to List
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? 'Save Changes' : 'Save Schedule'}
            </Button>
          </div>
        </div>

        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5" style={{ color: primaryColor }} /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
              {isEdit && (
                <div className="space-y-1.5 text-left">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Schedule Code</Label>
                  <Input
                    {...register('scheduleCode')}
                    className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                    readOnly
                    disabled
                  />
                </div>
              )}

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier Name <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={supplierOptions}
                  value={watch('supplierName')}
                  onChange={handleSupplierChange}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Purchase Order No <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={purchaseOrderOptions}
                  value={watch('poNo')}
                  onChange={handlePoChange}
                  placeholder={!watch('supplierName') ? "Select Supplier First" : "Select Purchase Order"}
                  disabled={!watch('supplierName')}
                />
                {errors.poNo && <p className="text-[11px] text-rose-500 mt-1">{errors.poNo.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">PO Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold",
                          !selectedPoDate && "text-slate-400 font-normal",
                          errors.poDate && "border-rose-500 ring-1 ring-rose-500"
                        )}
                      />
                    }
                  >
                    {selectedPoDate && !isNaN(new Date(selectedPoDate).getTime()) ? (
                      format(new Date(selectedPoDate), "dd-MM-yyyy")
                    ) : (
                      "Pick date"
                    )}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedPoDate && !isNaN(new Date(selectedPoDate).getTime()) ? new Date(selectedPoDate) : undefined}
                      onSelect={(date) => date && setValue('poDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.poDate && <p className="text-[11px] text-rose-500 mt-1">{errors.poDate.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Schedule Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold",
                          !selectedScheduleDate && "text-slate-400 font-normal",
                          errors.poScheduleDate && "border-rose-500 ring-1 ring-rose-500"
                        )}
                      />
                    }
                  >
                    {selectedScheduleDate && !isNaN(new Date(selectedScheduleDate).getTime()) ? (
                      format(new Date(selectedScheduleDate), "dd-MM-yyyy")
                    ) : (
                      "Pick schedule date"
                    )}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedScheduleDate ? new Date(selectedScheduleDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          setValue('poScheduleDate', date, { shouldValidate: true });
                        }
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.poScheduleDate && (
                  <p className="text-[11px] text-rose-500 mt-1">{errors.poScheduleDate.message as string}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Schedule Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Scheduled Items
            </CardTitle>
            <Button
              type="button"
              size="sm"
              className="gap-1.5 h-9 text-white font-semibold transition-all active:scale-95 text-xs px-4 rounded-full shadow-sm hover:opacity-90 w-full sm:w-auto justify-center"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[850px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[300px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Description</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Available Qty</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Schedule Qty <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3 w-[300px] max-w-[300px]">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? productOptions}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            const prod = fullProducts.find((p: any) => String(p.id) === val);
                            const articleVal = prod ? String(prod.id) : val;
                            setValue(`items.${index}.articleNo` as any, articleVal);
                            if (prod) {
                              setValue(`items.${index}.productName` as any, prod.p_description || prod.p_name || '');
                            }
                            const matchedAnalytics = analyticsProducts.find((p: any) =>
                              String(p.product_id) === String(articleVal) ||
                              p.product_code === prod?.p_code ||
                              p.article_no === prod?.p_article_no ||
                              String(p.article_no) === String(articleVal)
                            );
                            if (matchedAnalytics) {
                              const rawAvail = matchedAnalytics.unscheduled_qty ?? matchedAnalytics.available_qty ?? matchedAnalytics.availableQuantity ?? matchedAnalytics.pending_quantity;
                              const aQty = rawAvail !== undefined && rawAvail !== null ? Math.max(0, parseFloat(String(rawAvail)) || 0) : 0;
                              setValue(`items.${index}.availableQty` as any, aQty);
                              setValue(`items.${index}.scheduleQty` as any, aQty > 0 ? aQty : 0);
                              if (matchedAnalytics.ordered_qty) {
                                setValue(`items.${index}.poQuantity` as any, Number(matchedAnalytics.ordered_qty));
                              }
                            }
                          }}
                          placeholder="Select Product"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.productName`)}
                          className="h-9 bg-white border-slate-200 text-xs font-medium"
                          placeholder="Description"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          placeholder="0.0"
                          {...register(`items.${index}.availableQty`, { valueAsNumber: true })}
                          className="h-9 text-right bg-slate-50 border-slate-200 text-slate-800 font-bold text-xs font-mono"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.scheduleQty`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              if (Number(e.target.value) < 0) {
                                setValue(`items.${index}.scheduleQty` as any, 0);
                              }
                            }
                          })}
                          className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.scheduleQty && "border-rose-500")}
                        />
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn("h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors", fields.length === 1 && "invisible")}
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding scheduled items.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
