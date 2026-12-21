import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, NavLink, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { useAuthStore, getLoggedInUserId, resolveCreatedBy } from '@/store/useAuthStore';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import {
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
  Info,
  Truck,
  Building2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { storeScheduleService, storeOrderService } from '@/services/store/storeServices';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import { apiClient } from '@/lib/api-client';
import { dropdownService } from '@/services/dropdownService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';

const scheduleSchema = z.object({
  shipmentCode: z.string().optional(),
  orderNo: z.string().min(1, 'Order reference is required'),
  customer: z.string().min(1, 'Customer is required'),
  orderDate: z.date().optional().nullable(),
  salesPerson: z.string().optional(),
  salesPersonId: z.any().optional(),
  customerScheduleDate: z.date({ message: "Customer schedule date is required." }),
  supplierScheduleDate: z.date({ message: "Supplier schedule date is required." }),
  store: z.string().min(1, 'Store is required'),
  scheduleDate: z.date().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    orderDetailId: z.number().optional(),
    articleNo: z.string().min(1, 'Product/Article is required'),
    description: z.string().optional(),
    orderedQuantity: z.coerce.number().optional(),
    availableQuantity: z.coerce.number().optional(),
    pendingQuantity: z.coerce.number().optional(),
    shipIssuedQuantity: z.coerce.number().optional(),
    returnQuantity: z.coerce.number().optional(),
    closeQuantity: z.coerce.number().optional(),
    quantity: z.coerce.number().min(0, 'Quantity must be at least 0'),
    uom: z.string().optional()
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof scheduleSchema>;

const resolveUomString = (uomSource: any, productSource?: any): string => {
  if (uomSource && typeof uomSource === 'object') {
    const val = uomSource.uom_name || uomSource.name || uomSource.uom_code;
    if (val) return String(val);
  }
  if (typeof uomSource === 'string' && uomSource.trim() !== '' && isNaN(Number(uomSource))) {
    return uomSource.trim();
  }
  if (productSource) {
    if (typeof productSource.p_uom === 'object' && productSource.p_uom !== null) {
      const val = productSource.p_uom.uom_name || productSource.p_uom.name || productSource.p_uom.uom_code;
      if (val) return String(val);
    }
    if (typeof productSource.p_uom === 'string' && productSource.p_uom.trim() !== '' && isNaN(Number(productSource.p_uom))) {
      return productSource.p_uom.trim();
    }
    if (productSource.uom_name) return String(productSource.uom_name);
    if (productSource.p_packing_quantity_uom) return String(productSource.p_packing_quantity_uom);
    if (typeof productSource.uom === 'string' && productSource.uom.trim() !== '') return productSource.uom.trim();
  }
  return '';
};

export default function StoreScheduleCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const { data: dropdownsData } = useDropdownsQuery();
  const [storeOrders, setStoreOrders] = useState<any[]>([]);
  const [resolvedOrderId, setResolvedOrderId] = useState<number | null>(null);
  const [extraProductOptions, setExtraProductOptions] = useState<{ label: string; value: string }[]>([]);
  const [extraCustomerOptions, setExtraCustomerOptions] = useState<{ label: string; value: string }[]>([]);
  const [extraOrderOptions, setExtraOrderOptions] = useState<{ label: string; value: string; raw?: any }[]>([]);
  const rawSchRef = useRef<any>(null);

  const orderIdParam = searchParams.get('orderId') || (location.state as any)?.orderId;
  const orderNoParam = searchParams.get('orderNo') || (location.state as any)?.orderNo;

  // 1. Fetch Store Master dropdown for Store selection
  const { data: storeMasterData } = useQuery({
    queryKey: ['storeMasterDropdown'],
    queryFn: () => dropdownService.getStores(),
  });

  const storeOptions = React.useMemo(() => {
    const raw = storeMasterData;
    const list = Array.isArray(raw) ? raw : (raw?.results || raw?.data?.results || raw?.data || []);
    return list.map((s: any) => {
      const numId = Number(s.id || s.sm_id || s.store_id || 0);
      const nameVal = s.sm_name || s.name || s.store_name || s.sm_storename || (numId ? `Store #${numId}` : 'Store');
      const codeVal = s.sm_code || s.code || s.store_code || s.sm_storecode || '';
      const labelStr = nameVal && codeVal && nameVal !== codeVal ? `${nameVal} (${codeVal})` : (nameVal || codeVal || String(numId));
      return {
        label: labelStr,
        value: String(numId || s.id),
        raw: s
      };
    });
  }, [storeMasterData]);

  // 2. Fetch Sales Persons dropdown
  const { data: salesPersonsData } = useQuery({
    queryKey: ['salesPersonsDropdown'],
    queryFn: () => dropdownService.getSalesPersons(),
    staleTime: 1000 * 60 * 5,
  });

  const salesPersons = React.useMemo(() => {
    const raw = Array.isArray(salesPersonsData)
      ? salesPersonsData
      : (salesPersonsData?.data || salesPersonsData?.results || []);
    return raw.map((sp: any) => {
      const id = String(sp.id ?? sp.value ?? sp.user_id ?? '');
      const label = sp.display_name || sp.username || sp.name || sp.label || `User #${id}`;
      return { label, value: id, raw: sp };
    }).filter((sp: any) => Boolean(sp.value));
  }, [salesPersonsData]);

  // Fetch Customer / Consignee dropdown via /api/configapp/company/customer-dropdown/
  const { data: customerDropdownRes } = useQuery<any>({
    queryKey: ['agencyCustomerDropdown'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/configapp/company/customer-dropdown/');
        return res?.data || res;
      } catch (err) {
        console.error('Failed to fetch customer dropdown via apiClient, trying dropdownService', err);
        return await dropdownService.getCustomerDropdown();
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const companies = React.useMemo(() => {
    const resData: any = customerDropdownRes;
    const raw = Array.isArray(resData)
      ? resData
      : (resData?.data || resData?.results || []);

    const list = raw.map((item: any) => {
      if (!item) return null;
      const rawVal = item.value !== undefined && item.value !== null
        ? item.value
        : (item.id !== undefined && item.id !== null ? item.id : item.c_id);

      const rawLabel = item.label ||
        item.com_displayname ||
        item.com_name ||
        item.company_name ||
        item.c_name ||
        item.customer_name ||
        item.c_company_name ||
        item.display_name ||
        item.name;

      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }

      return {
        label: String(rawLabel && rawLabel !== 'undefined' && rawLabel !== 'null' ? rawLabel : `Customer #${rawVal}`),
        value: String(rawVal),
      };
    }).filter((item): item is { label: string; value: string } => Boolean(item));

    extraCustomerOptions.forEach(opt => {
      if (!list.some((c: any) => String(c.value) === String(opt.value))) {
        list.push(opt);
      }
    });

    return list;
  }, [customerDropdownRes, extraCustomerOptions]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = React.useMemo(() => {
    const list = fullProducts.map((item: any) => ({
      label: `${item.p_code || item.p_article_no || ''} - ${item.p_name || item.name || String(item.id)}`.replace(/^- /, ''),
      value: String(item.id)
    }));
    extraProductOptions.forEach(opt => {
      if (!list.some((p: any) => p.value === opt.value)) {
        list.push(opt);
      }
    });
    return list;
  }, [fullProducts, extraProductOptions]);

  useEffect(() => {
    storeOrderService.getAll(1, { pageSize: 1000 }).then(res => {
      const results = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      setStoreOrders(results);
    }).catch(console.error);
  }, []);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(scheduleSchema) as any,
    defaultValues: {
      shipmentCode: '',
      customer: '',
      orderNo: orderNoParam || '',
      orderDate: null,
      salesPerson: '',
      salesPersonId: null,
      customerScheduleDate: new Date(),
      supplierScheduleDate: new Date(),
      store: '',
      scheduleDate: new Date(),
      items: []
    }
  });

  const { fields, remove } = useFieldArray({
    control,
    name: "items"
  });

  const selectedCustomerId = watch('customer');
  const watchedOrderNo = watch('orderNo');
  const watchedItems = watch('items') || [];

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

      return products.filter((p: any) => {
        const pVal = String(p.value).trim().toLowerCase();
        if (pVal === currentVal) return true;
        return !otherSelectedIds.has(pVal);
      });
    });
  }, [products, watchedItems, fields]);

  // Fetch store customer orders filtered by customer_id via /api/storeapp/dropdown/customer-orders/<int:customer_id>/
  const { data: customerOrdersData, isLoading: isLoadingCustomerOrders } = useQuery({
    queryKey: ['storeCustomerOrders', selectedCustomerId],
    queryFn: async () => {
      if (!selectedCustomerId || selectedCustomerId === '0' || selectedCustomerId === '') {
        return [];
      }
      return await dropdownService.getStoreCustomerOrdersDropdown(selectedCustomerId);
    },
    enabled: !!selectedCustomerId && selectedCustomerId !== '0' && selectedCustomerId !== '',
    staleTime: 30000,
  });

  const customerOrders = React.useMemo(() => {
    if (!selectedCustomerId) return [];
    const list = Array.isArray(customerOrdersData)
      ? customerOrdersData
      : (customerOrdersData?.data || customerOrdersData?.results || []);
    return list;
  }, [customerOrdersData, selectedCustomerId]);

  const storeOrderOptions = React.useMemo(() => {
    if (!selectedCustomerId) return [];
    const opts: { label: string; value: string; raw?: any }[] = customerOrders.map((ord: any) => ({
      label: ord.label || ord.so_code || ord.order_code || ord.orderCode || `Order #${ord.id}`,
      value: ord.so_code || ord.order_code || ord.orderCode || String(ord.id),
      raw: ord
    }));

    extraOrderOptions.forEach(opt => {
      const alreadyHas = opts.some(o =>
        o.value === opt.value ||
        (opt.raw?.id && o.raw?.id && String(o.raw.id) === String(opt.raw.id)) ||
        (opt.raw?.so_code && o.value === opt.raw.so_code)
      );
      if (!alreadyHas) {
        opts.unshift(opt);
      }
    });

    if (watchedOrderNo && !opts.some(o => o.value === watchedOrderNo || String(o.raw?.id) === String(watchedOrderNo))) {
      opts.unshift({
        label: watchedOrderNo,
        value: watchedOrderNo
      });
    }
    return opts;
  }, [customerOrders, selectedCustomerId, watchedOrderNo, extraOrderOptions]);

  const applyOrderToForm = async (incomingOrderObj: any) => {
    if (!incomingOrderObj) return;
    let orderObj = incomingOrderObj;
    if (incomingOrderObj.id && (!incomingOrderObj.so_order_date || (!incomingOrderObj.sales_person_name && !incomingOrderObj.so_sales_person_id))) {
      try {
        const fullOrdRes = await storeOrderService.getById(String(incomingOrderObj.id));
        const fullData = fullOrdRes?.data || fullOrdRes;
        const unwrapped = Array.isArray(fullData) ? fullData[0] : (fullData?.results ? fullData.results[0] : fullData);
        if (unwrapped) {
          orderObj = { ...incomingOrderObj, ...unwrapped };
        }
      } catch (err) {
        console.warn('Failed to fetch full order for prefetching:', err);
      }
    }

    const orderCode = orderObj.so_code || orderObj.orderCode || orderObj.order_code || (orderObj.id ? String(orderObj.id) : '');
    if (orderCode) {
      setValue('orderNo', orderCode);
    }
    if (orderObj.id) {
      setResolvedOrderId(Number(orderObj.id));
      setExtraOrderOptions(prev => {
        if (!prev.some(o => o.value === orderCode || String(o.raw?.id) === String(orderObj.id))) {
          return [{ label: orderCode || `Order #${orderObj.id}`, value: orderCode, raw: orderObj }, ...prev];
        }
        return prev;
      });
    }

    const rawCust = orderObj.so_cutomer_id?.id || (typeof orderObj.so_cutomer_id === 'object' ? orderObj.so_cutomer_id?.id : orderObj.so_cutomer_id) || orderObj.customer_id || orderObj.customer;
    if (rawCust) {
      const custValStr = String(rawCust);
      const comp = companies.find(c => String(c.value) === custValStr || (isNaN(Number(custValStr)) && c.label.toLowerCase() === custValStr.toLowerCase()));
      if (comp) {
        setValue('customer', comp.value);
      } else {
        const custLabel = typeof orderObj.so_cutomer_id === 'object'
          ? (orderObj.so_cutomer_id?.com_name || orderObj.so_cutomer_id?.com_displayname || orderObj.so_cutomer_id?.name)
          : (orderObj.customer_name || `Customer #${custValStr}`);
        setExtraCustomerOptions(prev => {
          if (!prev.some(c => c.value === custValStr)) {
            return [...prev, { label: custLabel || `Customer #${custValStr}`, value: custValStr }];
          }
          return prev;
        });
        setValue('customer', custValStr);
      }
    } else if (orderObj.customer && isNaN(Number(orderObj.customer))) {
      const comp = companies.find(c => c.label.toLowerCase() === String(orderObj.customer).toLowerCase());
      if (comp) setValue('customer', comp.value);
    }

    // Prefetch Order Date (so_order_date)
    const rawOrdDate = orderObj.so_order_date || orderObj.order_date || orderObj.created_date;
    if (rawOrdDate) {
      const d = new Date(rawOrdDate);
      if (!isNaN(d.getTime())) {
        setValue('orderDate', d);
      }
    }

    // Prefetch Sales Person (sales_person_name / so_sales_person_id)
    const spRaw = orderObj.so_sales_person_id || orderObj.so_sales_person || orderObj.sales_person;
    const spNameRaw = orderObj.sales_person_name || orderObj.so_sales_person_name;
    let spId = typeof spRaw === 'object' && spRaw !== null ? (spRaw.id || spRaw.user_id) : spRaw;
    let spName = spNameRaw || (typeof spRaw === 'object' && spRaw !== null ? (spRaw.display_name || spRaw.username || spRaw.name) : '');
    if (!spName && spId && salesPersons.length > 0) {
      const matchedSp = salesPersons.find((s: any) => String(s.value) === String(spId));
      if (matchedSp) spName = matchedSp.label;
    }
    if (spId) setValue('salesPersonId', spId);
    if (spName) setValue('salesPerson', spName);
    else if (spId) setValue('salesPerson', String(spId));

    // Prefetch Store (so_store_code / sh_store_code)
    const rawStore = orderObj.so_store_code || orderObj.so_store_id || orderObj.store_id || orderObj.store;
    const storeVal = typeof rawStore === 'object' && rawStore !== null ? (rawStore.id || rawStore.sm_id) : rawStore;
    if (storeVal) {
      setValue('store', String(storeVal), { shouldValidate: true });
    }

    let isAnalyticsLoaded = false;
    if (orderCode) {
      try {
        const res: any = await apiClient.get('/api/reports/order-schedule-analytics/', {
          params: {
            bussiness_type: 'store',
            business_type: 'store',
            customer_order_id: orderCode
          }
        });
        const analyticsData = res?.data || res;
        if (analyticsData?.order_id) {
          setResolvedOrderId(Number(analyticsData.order_id));
        }
        const productsList = analyticsData?.products || (Array.isArray(analyticsData) ? analyticsData : []);

        if (Array.isArray(productsList) && productsList.length > 0) {
          const newOpts: { label: string; value: string }[] = [];

          const mappedItems = productsList.map((p: any) => {
            const prodIdStr = String(p.product_id ?? '');
            const matchedProd = fullProducts.find((fp: any) =>
              String(fp.id) === prodIdStr ||
              fp.p_code === p.product_code ||
              fp.p_article_no === p.article_no
            );

            const prodLabel = p.product_name || matchedProd?.p_name || matchedProd?.p_description || p.product_code || (p.article_no ? `Article ${p.article_no}` : `Product #${prodIdStr}`);
            newOpts.push({
              label: p.product_code ? `${p.product_code} - ${prodLabel}` : prodLabel,
              value: prodIdStr
            });

            const ordQty = parseFloat(p.ordered_qty ?? p.orderedQuantity ?? 0) || 0;
            const unschedQty = parseFloat(p.unscheduled_qty ?? p.availableQuantity ?? 0) || 0;
            const schedQty = parseFloat(p.scheduled_qty ?? 0) || 0;

            return {
              orderDetailId: p.order_detail_id ? Number(p.order_detail_id) : undefined,
              articleNo: matchedProd ? String(matchedProd.id) : prodIdStr,
              description: prodLabel,
              orderedQuantity: ordQty,
              availableQuantity: unschedQty,
              pendingQuantity: unschedQty,
              shipIssuedQuantity: schedQty,
              returnQuantity: 0,
              closeQuantity: 0,
              quantity: unschedQty > 0 ? unschedQty : 0,
              uom: resolveUomString(p.uom || p.uom_name, matchedProd) || 'PCS'
            };
          });

          if (newOpts.length > 0) {
            setExtraProductOptions(prev => {
              const merged = [...prev];
              newOpts.forEach(o => {
                if (!merged.some(m => m.value === o.value)) merged.push(o);
              });
              return merged;
            });
          }

          setValue('items', mappedItems);
          isAnalyticsLoaded = true;
          toast.success(`Loaded ${mappedItems.length} product(s) with available quantities from order schedule analytics`);
        }
      } catch (analyticsErr) {
        console.warn('Failed to fetch /api/reports/order-schedule-analytics/, falling back to order details:', analyticsErr);
      }
    }

    let orderItems: any[] = [];
    if (!isAnalyticsLoaded) {
      orderItems = orderObj.details || orderObj.agen_trad_po_idFROMTblMasterOrderStore || orderObj.TblMasterOrderinMasterOrderDetails || orderObj.items || [];
      if ((!orderItems || orderItems.length === 0) && orderObj.id) {
        try {
          const fullOrder = await storeOrderService.getById(String(orderObj.id));
          const rawFull = fullOrder?.data || fullOrder;
          orderItems = rawFull?.details || rawFull?.agen_trad_po_idFROMTblMasterOrderStore || rawFull?.TblMasterOrderinMasterOrderDetails || rawFull?.items || [];
        } catch (err) {
          console.warn('Failed to fetch full order details:', err);
        }
      }

      if (orderItems && orderItems.length > 0) {
        const mappedItems = orderItems.map((item: any) => {
          const prodRef = item.product_id?.id || item.product_id || item.product?.id || item.articleNo || '';
          const prodId = typeof prodRef === 'object' && prodRef !== null ? String(prodRef.id || prodRef.p_code || '') : String(prodRef);
          const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId || p.p_article_no === prodId || p.p_code === prodId);
          const detailId = item.id || item.order_detail_id || item.qd_id ? Number(item.id || item.order_detail_id || item.qd_id) : undefined;

          const ordQty = parseFloat(item.quantity ?? item.qd_quantity ?? item.order_quantity ?? 0) || 0;
          const pendingQty = item.pending_quantity !== null && item.pending_quantity !== undefined
            ? (parseFloat(item.pending_quantity) || 0)
            : ordQty;
          const shipIssuedQty = parseFloat(item.ship_issued_quantity ?? 0) || 0;
          const returnQty = parseFloat(item.return_quantity ?? 0) || 0;
          const closeQty = parseFloat(item.close_quantity ?? 0) || 0;

          const availQty = item.pending_quantity !== null && item.pending_quantity !== undefined
            ? pendingQty
            : Math.max(0, ordQty - shipIssuedQty - closeQty + returnQty);

          return {
            orderDetailId: detailId,
            articleNo: matchedProd ? String(matchedProd.id) : prodId,
            description: item.order_description || item.description || matchedProd?.p_description || matchedProd?.p_name || '',
            orderedQuantity: ordQty,
            availableQuantity: availQty,
            pendingQuantity: pendingQty,
            shipIssuedQuantity: shipIssuedQty,
            returnQuantity: returnQty,
            closeQuantity: closeQty,
            quantity: availQty > 0 ? availQty : (ordQty > 0 ? ordQty : 1),
            uom: resolveUomString(item.qd_uom || item.mod_uom || item.uom || item.uom_name || item.ed_uom, matchedProd) || 'PCS'
          };
        });
        setValue('items', mappedItems);
      }
    }
  };

  // Query order by orderIdParam if redirected
  const { data: orderRes } = useQuery({
    queryKey: ['storeOrderDetail', orderIdParam],
    queryFn: () => storeOrderService.getById(orderIdParam!),
    enabled: !isEdit && !!orderIdParam,
  });

  useEffect(() => {
    if (!isEdit && orderRes) {
      const ord = orderRes?.data || orderRes;
      if (ord && !Array.isArray(ord)) {
        applyOrderToForm(ord);
      }
    }
  }, [orderRes, isEdit, companies, fullProducts, setValue]);

  // Fallback matching from loaded store orders list
  useEffect(() => {
    if (!isEdit && !orderRes && (orderNoParam || orderIdParam) && storeOrders.length > 0) {
      const matched = storeOrders.find((o: any) => String(o.id) === String(orderIdParam) || o.so_code === orderNoParam || o.orderCode === orderNoParam);
      if (matched) {
        applyOrderToForm(matched);
      }
    }
  }, [isEdit, orderRes, orderNoParam, orderIdParam, storeOrders, companies, fullProducts, setValue]);

  const { data: scheduleRes } = useQuery({
    queryKey: ['storeSchedule', id],
    queryFn: () => storeScheduleService.getById(id!),
    enabled: isEdit && !!id,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (!isEdit || !scheduleRes) return;

    let isCancelled = false;

    const loadEditData = async () => {
      const s = scheduleRes?.data || scheduleRes;
      const rawSch = Array.isArray(s) ? s[0] : (s?.results ? s.results[0] : s);
      if (!rawSch) return;
      rawSchRef.current = rawSch;

      const shipmentCode = rawSch.shipmentCode || rawSch.sh_code || rawSch.schedule_code || `SCH-${id}`;

      const rawDate = rawSch.scheduleDate || rawSch.sh_date || rawSch.sup_sh_date || rawSch.po_schdate || rawSch.created_date;
      const defaultDate = rawDate ? new Date(rawDate) : new Date();
      const customerScheduleDate = rawSch.sh_date ? new Date(rawSch.sh_date) : (rawSch.scheduleDate ? new Date(rawSch.scheduleDate) : defaultDate);
      const supplierScheduleDate = rawSch.sup_sh_date ? new Date(rawSch.sup_sh_date) : (rawSch.supplierScheduleDate ? new Date(rawSch.supplierScheduleDate) : customerScheduleDate);

      // 1. Extract Order ID from schedule
      const ordId =
        (typeof rawSch.sh_order_id === 'object' && rawSch.sh_order_id !== null ? rawSch.sh_order_id.id : null) ||
        (typeof rawSch.po_no === 'object' && rawSch.po_no !== null ? rawSch.po_no.id : null) ||
        (typeof rawSch.order === 'object' && rawSch.order !== null ? rawSch.order.id : null) ||
        rawSch.sh_order_id ||
        rawSch.order_id ||
        rawSch.po_no ||
        rawSch.order;

      // 2. Fetch Order by ID directly from storeOrderService
      let fetchedOrder: any = null;
      if (ordId) {
        try {
          const ordRes = await storeOrderService.getById(String(ordId));
          const fullOrd = ordRes?.data || ordRes;
          fetchedOrder = Array.isArray(fullOrd) ? fullOrd[0] : (fullOrd?.results ? fullOrd.results[0] : fullOrd);
        } catch (err) {
          console.warn('Failed to fetch store order by ID:', ordId, err);
        }
      }

      if (!fetchedOrder && ordId && storeOrders.length > 0) {
        fetchedOrder = storeOrders.find((o: any) =>
          String(o.id) === String(ordId) ||
          o.so_code === String(ordId) ||
          o.orderCode === String(ordId)
        );
      }

      if (!fetchedOrder && typeof rawSch.sh_order_id === 'object' && rawSch.sh_order_id !== null) {
        fetchedOrder = rawSch.sh_order_id;
      }

      if (isCancelled) return;

      // 3. Resolve Order No and ID
      let orderNo = '';
      if (fetchedOrder) {
        orderNo = fetchedOrder.so_code || fetchedOrder.order_code || fetchedOrder.orderCode || String(fetchedOrder.id || '');
        setResolvedOrderId(Number(fetchedOrder.id || ordId));
        setExtraOrderOptions(prev => {
          const val = orderNo || String(fetchedOrder.id);
          if (!prev.some(o => o.value === val || (o.raw?.id && String(o.raw.id) === String(fetchedOrder.id)))) {
            return [{ label: orderNo || `Order #${fetchedOrder.id}`, value: val, raw: fetchedOrder }, ...prev];
          }
          return prev;
        });
      } else if (ordId) {
        orderNo = String(ordId);
        if (!isNaN(Number(ordId))) setResolvedOrderId(Number(ordId));
      }

      // 4. Resolve Customer directly from fetched order (or schedule's explicit customer field, NOT com_key!)
      let rawCust: any = null;
      let customerLabel = '';

      if (fetchedOrder) {
        rawCust = fetchedOrder.so_cutomer_id ?? fetchedOrder.customer_id ?? fetchedOrder.customer;
        if (fetchedOrder.customer_name) {
          customerLabel = String(fetchedOrder.customer_name);
        }
      }

      if (!rawCust) {
        rawCust =
          (rawSch.sh_customer_id && typeof rawSch.sh_customer_id === 'object' ? rawSch.sh_customer_id.id : rawSch.sh_customer_id) ||
          rawSch.customer_id ||
          rawSch.customer ||
          rawSch.sh_customer_key ||
          (rawSch.supplier_key && typeof rawSch.supplier_key === 'object' ? rawSch.supplier_key.id : rawSch.supplier_key) ||
          rawSch.d_customer_id;
      }

      let customer = '';
      if (rawCust) {
        const custVal = typeof rawCust === 'object' && rawCust !== null
          ? (rawCust.id ?? rawCust.c_id ?? rawCust.value ?? rawCust.com_name ?? '')
          : rawCust;
        const custValStr = String(custVal);

        if (!customerLabel && typeof rawCust === 'object' && rawCust !== null) {
          customerLabel = rawCust.com_name || rawCust.com_displayname || rawCust.name || rawCust.label || '';
        }

        const comp = companies.find(c =>
          String(c.value) === custValStr ||
          (isNaN(Number(custValStr)) && c.label.toLowerCase() === custValStr.toLowerCase())
        );
        if (comp) {
          customer = comp.value;
        } else {
          customer = custValStr;
          if (custValStr) {
            setExtraCustomerOptions(prev => {
              if (!prev.some(c => String(c.value) === custValStr)) {
                return [...prev, { label: customerLabel || `Customer #${custValStr}`, value: custValStr }];
              }
              return prev;
            });
          }
        }
      }

      // 5. Prefetch Order Date, Sales Person, Store
      const rawOrdDate = fetchedOrder?.so_order_date || fetchedOrder?.order_date || fetchedOrder?.created_date || rawSch.so_order_date || rawSch.order_date;
      const orderDate = rawOrdDate ? new Date(rawOrdDate) : null;

      const spRaw = rawSch.sh_sales_person || rawSch.sales_person || fetchedOrder?.so_sales_person_id || fetchedOrder?.so_sales_person || fetchedOrder?.sales_person;
      const spNameRaw = rawSch.sales_person_name || fetchedOrder?.sales_person_name || fetchedOrder?.so_sales_person_name;
      let spId = typeof spRaw === 'object' && spRaw !== null ? (spRaw.id || spRaw.user_id) : spRaw;
      let spName = spNameRaw || (typeof spRaw === 'object' && spRaw !== null ? (spRaw.display_name || spRaw.username || spRaw.name) : '');
      if (!spName && spId && salesPersons.length > 0) {
        const matchedSp = salesPersons.find((s: any) => String(s.value) === String(spId));
        if (matchedSp) spName = matchedSp.label;
      }

      const rawStore = rawSch.sh_store_code || rawSch.sh_store_id || rawSch.store_id || rawSch.store || fetchedOrder?.so_store_code || fetchedOrder?.so_store_id || fetchedOrder?.store;
      const storeVal = typeof rawStore === 'object' && rawStore !== null ? (rawStore.id || rawStore.sm_id) : rawStore;
      const store = storeVal ? String(storeVal) : '';

      // 6. Parse Scheduled Items
      const details = rawSch.products || rawSch.items || rawSch.TblSchedulestoreinTblSchedulestoredetails || rawSch.TblSupplierscheduleheaderinTblSupplierscheduledetails || rawSch.details || [];
      let items: any[] = [];
      if (Array.isArray(details) && details.length > 0) {
        items = details.map((det: any) => {
          const prodRef = det.product_code || det.articleNo || det.product_id || det.sh_product_id || det.product || '';
          const prodId = typeof prodRef === 'object' && prodRef !== null ? String(prodRef.id || prodRef.p_code || '') : String(prodRef);
          const prodObj = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);

          const ordQty = parseFloat(det.sh_order_quantity ?? det.orderedQuantity ?? det.order_quantity ?? det.quantity ?? 0) || 0;
          const pendingQty = det.pending_quantity !== null && det.pending_quantity !== undefined
            ? (parseFloat(det.pending_quantity) || 0)
            : ordQty;
          const shipIssuedQty = parseFloat(det.ship_issued_quantity ?? 0) || 0;
          const returnQty = parseFloat(det.return_quantity ?? 0) || 0;
          const closeQty = parseFloat(det.close_quantity ?? 0) || 0;

          const availQty = det.availableQuantity !== undefined && det.availableQuantity !== null
            ? parseFloat(det.availableQuantity)
            : (det.pending_quantity !== null && det.pending_quantity !== undefined
              ? pendingQty
              : Math.max(0, ordQty - shipIssuedQty - closeQty + returnQty));

          return {
            id: det.id,
            orderDetailId: det.sh_order_detail_id || det.orderDetailId || det.order_detail_id,
            articleNo: prodObj ? String(prodObj.id) : (det.product_id ? String(det.product_id) : prodId),
            description: det.description || det.order_description || det.product_id?.p_description || det.product_id?.p_name || prodObj?.p_description || prodObj?.p_name || det.product_code || '',
            orderedQuantity: ordQty,
            availableQuantity: availQty,
            pendingQuantity: pendingQty,
            shipIssuedQuantity: shipIssuedQty,
            returnQuantity: returnQty,
            closeQuantity: closeQty,
            quantity: parseFloat(det.sh_sheduled_quantity || det.quantity || det.scheduled_qty || 1) || 1,
            uom: resolveUomString(det.uom || det.sh_uom || det.product_id?.p_uom, prodObj || det.product_id) || 'PCS'
          };
        });
      } else {
        const firstProdRef = rawSch.sh_product_id || rawSch.product_id;
        if (firstProdRef) {
          const firstId = typeof firstProdRef === 'object' ? String(firstProdRef.id) : String(firstProdRef);
          const prodObj = fullProducts.find((p: any) => String(p.id) === firstId);
          const ordQty = Number(rawSch.sh_order_quantity || rawSch.sh_sheduled_quantity || 1);
          items = [{
            articleNo: prodObj ? String(prodObj.id) : firstId,
            description: prodObj?.p_description || prodObj?.p_name || '',
            orderedQuantity: ordQty,
            availableQuantity: ordQty,
            pendingQuantity: ordQty,
            shipIssuedQuantity: 0,
            returnQuantity: 0,
            closeQuantity: 0,
            quantity: Number(rawSch.sh_sheduled_quantity || rawSch.sh_order_quantity || 1),
            uom: resolveUomString(rawSch.sh_uom, prodObj) || 'PCS'
          }];
        } else {
          items = [{
            articleNo: '',
            description: '',
            orderedQuantity: 0,
            availableQuantity: 0,
            pendingQuantity: 0,
            shipIssuedQuantity: 0,
            returnQuantity: 0,
            closeQuantity: 0,
            quantity: 1,
            uom: 'PCS'
          }];
        }
      }

      if (isCancelled) return;

      reset({
        shipmentCode,
        scheduleDate: customerScheduleDate,
        customer,
        orderNo,
        orderDate,
        salesPerson: spName || (spId ? String(spId) : ''),
        salesPersonId: spId || null,
        customerScheduleDate,
        supplierScheduleDate,
        store,
        items
      });
    };

    loadEditData();

    return () => {
      isCancelled = true;
    };
  }, [scheduleRes, isEdit, reset, fullProducts, companies, storeOrders, id]);

  // Reactive sync for customer if storeOrders or companies load after initial schedule fetch (ONLY when creating or if customer not set)
  const watchOrderNo = watch('orderNo');
  const watchCustomer = watch('customer');
  useEffect(() => {
    if (!isEdit && watchOrderNo && !watchCustomer && storeOrders.length > 0) {
      const matchedOrd = storeOrders.find((o: any) =>
        String(o.id) === String(watchOrderNo) ||
        o.so_code === watchOrderNo ||
        o.orderCode === watchOrderNo
      );
      if (matchedOrd) {
        const custVal = matchedOrd.so_cutomer_id?.id || (typeof matchedOrd.so_cutomer_id === 'object' ? matchedOrd.so_cutomer_id?.id : matchedOrd.so_cutomer_id) || matchedOrd.customer_id || matchedOrd.customer;
        if (custVal) {
          const rawIdOrName = String(custVal);
          const comp = companies.find(c =>
            String(c.value) === rawIdOrName ||
            (isNaN(Number(rawIdOrName)) && c.label.toLowerCase() === rawIdOrName.toLowerCase())
          );
          if (comp) {
            setValue('customer', comp.value);
          } else {
            setValue('customer', rawIdOrName);
          }
        }
      }
    }
  }, [isEdit, storeOrders, companies, watchOrderNo, watchCustomer, setValue]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => {
      const targetId = rawSchRef.current?.id ?? id!;
      return storeScheduleService.update(targetId, payload);
    },
    onSuccess: () => {
      toast.success('Store Delivery Schedule updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSchedules'] });
      navigate('/store/schedule');
    },
    onError: () => {
      toast.error('Failed to update schedule');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      let cleanPayload: any;
      let targetOrderId: any = orderIdParam;

      if (Array.isArray(payload)) {
        targetOrderId = targetOrderId || payload[0]?._orderIdToPatch;
        cleanPayload = payload.map(({ _orderIdToPatch, ...item }: any) => item);
      } else if (payload && typeof payload === 'object') {
        const { _orderIdToPatch, ...apiPayload } = payload;
        targetOrderId = targetOrderId || _orderIdToPatch;
        cleanPayload = apiPayload;
      } else {
        cleanPayload = payload;
      }

      const res: any = await storeScheduleService.create(cleanPayload);
      const createdId = Array.isArray(res)
        ? res[0]?.id
        : (res?.id ?? res?.data?.id ?? (Array.isArray(res?.data) ? res.data[0]?.id : undefined));
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('store_schedule', createdId, pendingAttachments);
      }

      // Patch order's is_schedule flag to true
      if (targetOrderId && Number(targetOrderId) > 0) {
        try {
          await storeOrderService.patch(Number(targetOrderId), {
            id: Number(targetOrderId),
            is_schedule: true
          });
        } catch (patchErr) {
          console.error("Failed to patch order is_schedule status", patchErr);
        }
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Store Delivery Schedule created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSchedules'] });
      queryClient.invalidateQueries({ queryKey: ['storeOrders'] });
      if (orderIdParam || orderNoParam) {
        navigate('/store/order');
      } else {
        navigate('/store/schedule');
      }
    },
    onError: () => {
      toast.error('Failed to create schedule');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      // Validate non-negative quantities
      for (let i = 0; i < (data.items || []).length; i++) {
        const it = data.items[i];
        if (Number(it.quantity) < 0) {
          toast.error(`Row ${i + 1}: Scheduled quantity cannot be negative`);
          setIsSubmitting(false);
          return;
        }
      }

      const currentUserId = getLoggedInUserId();

      const allKnownOrders = [...customerOrders, ...storeOrders, ...extraOrderOptions.map(o => o.raw).filter(Boolean)];
      const matchedOrd = allKnownOrders.find((o: any) => o.so_code === data.orderNo || o.order_code === data.orderNo || o.orderCode === data.orderNo || String(o.id) === data.orderNo);
      const orderIdNum = matchedOrd?.id ? Number(matchedOrd.id) : (orderIdParam ? Number(orderIdParam) : (resolvedOrderId || null));

      let salesPersonNum: number = 30030;
      if (data.salesPersonId && !isNaN(Number(data.salesPersonId))) {
        salesPersonNum = Number(data.salesPersonId);
      } else if (data.salesPerson) {
        const matchSp = salesPersons.find((s: any) => String(s.value) === String(data.salesPerson) || s.label.toLowerCase() === String(data.salesPerson).toLowerCase());
        if (matchSp && !isNaN(Number(matchSp.value))) {
          salesPersonNum = Number(matchSp.value);
        } else if (!isNaN(Number(data.salesPerson))) {
          salesPersonNum = Number(data.salesPerson);
        }
      } else if (matchedOrd) {
        const spIdRaw = matchedOrd?.so_sales_person_id?.id || matchedOrd?.so_sales_person_id || matchedOrd?.so_sales_person;
        if (spIdRaw && !isNaN(Number(spIdRaw))) salesPersonNum = Number(spIdRaw);
      }

      let storeCodeNum: number = 1;
      if (data.store && !isNaN(Number(data.store))) {
        storeCodeNum = Number(data.store);
      } else if (data.store) {
        const matchStore = storeOptions.find((s: any) => String(s.value) === String(data.store) || s.label.toLowerCase() === String(data.store).toLowerCase());
        if (matchStore && !isNaN(Number(matchStore.value))) {
          storeCodeNum = Number(matchStore.value);
        }
      } else if (matchedOrd) {
        const storeCodeRaw = matchedOrd?.so_store_code?.id || matchedOrd?.so_store_code;
        if (storeCodeRaw && !isNaN(Number(storeCodeRaw))) storeCodeNum = Number(storeCodeRaw);
      }

      const formatPayloadDate = (d: any) => {
        if (!d) {
          const today = new Date();
          const yyyy = today.getFullYear();
          const mm = String(today.getMonth() + 1).padStart(2, '0');
          const dd = String(today.getDate()).padStart(2, '0');
          return `${yyyy}-${mm}-${dd}T00:00:00`;
        }
        const dateObj = d instanceof Date ? d : new Date(d);
        if (isNaN(dateObj.getTime())) {
          const today = new Date();
          const yyyy = today.getFullYear();
          const mm = String(today.getMonth() + 1).padStart(2, '0');
          const dd = String(today.getDate()).padStart(2, '0');
          return `${yyyy}-${mm}-${dd}T00:00:00`;
        }
        const yyyy = dateObj.getFullYear();
        const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
        const dd = String(dateObj.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}T00:00:00`;
      };

      const custSchedDateIso = formatPayloadDate(data.customerScheduleDate || data.scheduleDate);
      const supSchedDateIso = formatPayloadDate(data.supplierScheduleDate || data.customerScheduleDate || data.scheduleDate);

      const nowIso = new Date().toISOString();
      const initialCreatedDate = rawSchRef.current?.created_date;
      const createdByValue = resolveCreatedBy(isEdit ? rawSchRef.current?.created_by : undefined, currentUserId);
      const lastUpdatedByValue = currentUserId && currentUserId > 1 ? currentUserId : undefined;
      const createdDateValue = isEdit && initialCreatedDate ? initialCreatedDate : nowIso;

      if (isEdit) {
        const totalOrderQty = data.items.reduce((sum, item) => sum + (parseFloat(String(item.orderedQuantity ?? item.quantity)) || 0), 0);
        const totalSchedQty = data.items.reduce((sum, item) => sum + (parseFloat(String(item.quantity)) || 0), 0);
        const firstProdId = data.items.length > 0 ? (parseInt(data.items[0].articleNo, 10) || null) : null;
        const payload = {
          ...(data.shipmentCode ? { sh_code: data.shipmentCode } : {}),
          sh_type: 1,
          sh_order_id: orderIdNum,
          sh_product_id: firstProdId,
          sh_order_quantity: totalOrderQty,
          sh_sheduled_quantity: totalSchedQty,
          sh_date: custSchedDateIso,
          sup_sh_date: supSchedDateIso,
          sh_sales_person: salesPersonNum,
          sh_store_code: storeCodeNum,
          sh_status: true,
          sh_record_status: "Active",
          sh_remarks: (data as any).remarks || '',
          com_key: 1,
          ...(createdByValue ? { created_by: createdByValue } : {}),
          created_date: createdDateValue,
          ...(lastUpdatedByValue ? { last_updated_by: lastUpdatedByValue } : {}),
          last_updated_date: nowIso,
          deleted: false,
          deleted_by: null,
          deleted_date: null,
          _orderIdToPatch: orderIdNum
        };
        updateMutation.mutate(payload);
      } else {
        const bulkPayload = data.items.map((item, idx) => {
          const prodIdNum = parseInt(item.articleNo, 10) || null;
          const ordQty = parseFloat(String(item.orderedQuantity ?? item.quantity ?? 0)) || 0;
          const schedQty = parseFloat(String(item.quantity ?? 0)) || 0;

          const prodObj = fullProducts.find((p: any) => String(p.id) === String(item.articleNo));
          const prodLabel = prodObj?.p_name || prodObj?.p_description || item.description || (prodIdNum ? `item ${prodIdNum}` : `item ${idx + 1}`);
          const defaultRemarks = `Store schedule batch for ${prodLabel}`;

          return {
            sh_type: 1,
            sh_order_id: orderIdNum,
            sh_product_id: prodIdNum,
            sh_order_quantity: ordQty,
            sh_sheduled_quantity: schedQty,
            sh_date: custSchedDateIso,
            sup_sh_date: supSchedDateIso,
            sh_sales_person: salesPersonNum,
            sh_store_code: storeCodeNum,
            sh_status: true,
            sh_record_status: "Active",
            sh_remarks: (item as any).remarks || item.description || defaultRemarks,
            com_key: 1,
            ...(createdByValue ? { created_by: createdByValue } : {}),
            created_date: nowIso,
            ...(lastUpdatedByValue ? { last_updated_by: lastUpdatedByValue } : {}),
            last_updated_date: nowIso,
            deleted: false,
            deleted_by: null,
            deleted_date: null,
            _orderIdToPatch: orderIdNum
          };
        });

        createMutation.mutate(bulkPayload as any);
      }
    } catch (error) {
      setIsSubmitting(false);
      console.error(error);
      toast.error('Failed to submit delivery schedule');
    }
  };

  const selectedCustomerDate = watch('customerScheduleDate');
  const selectedSupplierDate = watch('supplierScheduleDate');
  const selectedOrderDate = watch('orderDate');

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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/schedule">Delivery Schedules</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Schedule</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Truck className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Delivery Schedule' : 'Create Delivery Schedule'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/schedule')}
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
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Shipment Code</Label>
                  <Input
                    {...register('shipmentCode')}
                    className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                    readOnly
                    disabled
                  />
                </div>
              )}

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer / Consignee <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={companies}
                  value={watch('customer')}
                  onChange={(val) => {
                    const prevCust = watch('customer');
                    setValue('customer' as any, val);
                    if (prevCust && prevCust !== val) {
                      setValue('orderNo' as any, '');
                      setValue('orderDate', null);
                      setValue('salesPerson', '');
                      setValue('salesPersonId', null);
                      setValue('items', []);
                    }
                  }}
                  placeholder="Select customer"
                />
                {errors.customer && <p className="text-[11px] text-rose-500 mt-1">{errors.customer.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Order Reference <span className="text-rose-500">*</span></Label>
                  {isLoadingCustomerOrders && (
                    <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading orders...</span>
                  )}
                </div>
                <CustomSearchSelect
                  options={storeOrderOptions}
                  value={watch('orderNo')}
                  onChange={(val) => {
                    setValue('orderNo' as any, val);
                    const allKnownOrders = [...customerOrders, ...storeOrders, ...extraOrderOptions.map(o => o.raw).filter(Boolean)];
                    const matched = allKnownOrders.find((o: any) => o.so_code === val || o.order_code === val || String(o.id) === val || o.orderCode === val);
                    if (matched) {
                      applyOrderToForm(matched);
                    } else if (val) {
                      applyOrderToForm({ so_code: val, order_code: val, id: val });
                    } else {
                      setValue('items', []);
                    }
                  }}
                  placeholder={
                    !selectedCustomerId
                      ? "Select customer first"
                      : isLoadingCustomerOrders
                        ? "Loading customer orders..."
                        : storeOrderOptions.length === 0
                          ? "No orders found for customer"
                          : "Select order no"
                  }
                  disabled={!selectedCustomerId || isLoadingCustomerOrders}
                />
                {errors.orderNo && <p className="text-[11px] text-rose-500 mt-1">{errors.orderNo.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Order Date</Label>
                <Input
                  value={selectedOrderDate ? format(selectedOrderDate, "dd-MM-yyyy") : ""}
                  readOnly
                  disabled
                  placeholder="Prefetched from order"
                  className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sales Person</Label>
                <Input
                  {...register('salesPerson')}
                  readOnly
                  disabled
                  placeholder="Prefetched from order"
                  className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer Schedule Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {selectedCustomerDate ? format(selectedCustomerDate, "dd-MM-yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedCustomerDate}
                      onSelect={(date) => date && setValue('customerScheduleDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.customerScheduleDate && <p className="text-[11px] text-rose-500 mt-1">{errors.customerScheduleDate.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier Schedule Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {selectedSupplierDate ? format(selectedSupplierDate, "dd-MM-yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedSupplierDate}
                      onSelect={(date) => date && setValue('supplierScheduleDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.supplierScheduleDate && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierScheduleDate.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Store <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('store')}
                  onChange={(val) => setValue('store', val, { shouldValidate: true })}
                  placeholder="Select store"
                />
                {errors.store && <p className="text-[11px] text-rose-500 mt-1">{errors.store.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Scheduled Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Scheduled Items
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[1050px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-14 px-3 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[280px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-20 px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="min-w-[180px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Specifications / Remarks</TableHead>
                    <TableHead className="w-32 text-right px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Ordered Quantity</TableHead>
                    <TableHead className="w-36 text-right px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Available Quantity</TableHead>
                    <TableHead className="w-36 text-right px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Schedule Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-14 text-center px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-3 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3 w-[280px] max-w-[280px]">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? products}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            const article = fullProducts.find(a => String(a.id) === val);
                            if (article) {
                              setValue(`items.${index}.articleNo` as any, String(article.id));
                              const dynUom = resolveUomString(null, article) || 'PCS';
                              setValue(`items.${index}.uom` as any, dynUom);
                              setValue(`items.${index}.description` as any, article.p_description || article.p_name || '');
                            } else {
                              setValue(`items.${index}.articleNo` as any, '');
                              setValue(`items.${index}.uom` as any, '');
                              setValue(`items.${index}.description` as any, '');
                            }
                          }}
                          placeholder="Select Product"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </TableCell>
                      <TableCell className="p-2 w-20">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold font-mono text-center"
                          placeholder="-"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3 min-w-[180px]">
                        <Input
                          {...register(`items.${index}.description`)}
                          className="h-9 bg-white border-slate-200 text-xs font-medium"
                          placeholder="Delivery notes"
                        />
                      </TableCell>
                      {/* Ordered Quantity Column */}
                      <TableCell className="p-3 w-32">
                        <Input
                          type="text"
                          value={Number(watch(`items.${index}.orderedQuantity`) ?? 0).toFixed(2)}
                          className="h-9 text-right bg-slate-50/80 border-slate-200 text-slate-700 text-xs font-bold font-mono pointer-events-none"
                          readOnly
                        />
                      </TableCell>
                      {/* Available Quantity Column */}
                      <TableCell className="p-3 w-36">
                        <Input
                          type="text"
                          value={Number(watch(`items.${index}.availableQuantity`) ?? 0).toFixed(2)}
                          className="h-9 text-right bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold text-xs font-mono pointer-events-none"
                          readOnly
                        />
                      </TableCell>
                      {/* Schedule Quantity Column */}
                      <TableCell className="p-3 w-36">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.00"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.quantity`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              if (Number(e.target.value) < 0) {
                                setValue(`items.${index}.quantity` as any, 0);
                              }
                            }
                          })}
                          className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.quantity && "border-rose-500 ring-1 ring-rose-500")}
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                      </TableCell>
                      <TableCell className="text-center p-2 w-14">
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
                <p className="text-xs text-slate-400 mt-1">Select an Order Reference above to load scheduled items.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <EntityAttachments
          entityType="store_schedule"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Schedule Attachments"
        />
      </form>
    </motion.div>
  );
}
