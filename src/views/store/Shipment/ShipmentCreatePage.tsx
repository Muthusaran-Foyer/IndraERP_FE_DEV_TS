import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { useAuthStore, getLoggedInUserId, resolveCreatedBy } from '@/store/useAuthStore';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
  Info,
  Truck,
  CheckCircle2,
  AlertCircle,
  Settings
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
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
import { storeShipmentService, storeScheduleService, storeSupplierScheduleService, storeOrderService } from '@/services/store/storeServices';
import { storeMasterService } from '@/services/config/storeMasterService';
import { dropdownService } from '@/services/dropdownService';
import { lookupService } from '@/services/lookupService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { apiClient } from '@/lib/api-client';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

const resolveSalesPerson = (rawSp: any): { id: string; name: string } | null => {
  if (!rawSp) return null;
  if (typeof rawSp === 'object') {
    const id = rawSp.id ?? rawSp.user_id ?? rawSp.sp_id ?? rawSp.value ?? rawSp.pk;
    const name = rawSp.display_name || rawSp.username || rawSp.name || rawSp.label || rawSp.first_name || '';
    if (id !== undefined && id !== null && String(id) !== '[object Object]') {
      return { id: String(id), name: String(name || '') };
    }
    if (name) {
      return { id: '', name: String(name) };
    }
    return null;
  }
  if (typeof rawSp === 'string' || typeof rawSp === 'number') {
    const str = String(rawSp).trim();
    if (str && str !== '[object Object]' && str !== 'null' && str !== 'undefined') {
      return { id: str, name: '' };
    }
  }
  return null;
};

const shipmentSchema = z.object({
  shipmentCode: z.string().optional(),
  shipmentDate: z.date({ message: "Date is required." }),
  customerName: z.string().min(1, 'Customer is required'),
  d_store_id: z.string().optional(),
  storeName: z.string().optional(),
  orderCode: z.string().optional(),
  scheduleCode: z.union([z.string(), z.array(z.string())]).optional(),
  salesPerson: z.string().optional(),
  modeOfTransport: z.string().min(1, 'Mode of transport is required'),
  vehicleNo: z.string().optional(),
  transporterName: z.string().optional(),
  deliveryFrom: z.string().optional(),
  deliveryTo: z.string().optional(),
  motherVessel: z.string().optional(),
  remarks: z.string().optional(),
  comments: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    orderDetailId: z.number().optional(),
    orderCode: z.string().optional(),
    articleNo: z.string().min(1, 'Product/Article is required'),
    productName: z.string().optional(),
    productCode: z.string().optional(),
    uom: z.string().optional(),
    orderQuantity: z.number().min(0),
    pendingQuantity: z.number().min(0),
    storePhysicalStock: z.number().optional(),
    availableStock: z.number().optional(),
    available_stock: z.number().optional(),
    canShip: z.boolean().optional(),
    shipmentQuantity: z.number().min(0, 'Shipment Qty cannot be negative'),
    specification: z.array(z.object({
      name: z.string().min(1, 'Parameter name is required'),
      customerSpec: z.string().optional(),
      supplierSpec: z.string().optional()
    })).optional()
  })).min(1, 'At least one item is required'),
}).refine((data) => !!(data.d_store_id || data.storeName), {
  message: 'Store / Warehouse is required',
  path: ['d_store_id'],
});

const parseOrderSpecs = (rawDet: any): any[] => {
  if (!rawDet) return [];
  let parsedSpecs: any[] = [];
  if (rawDet.qs_standard) {
    const rawQs = rawDet.qs_standard.qs_standard !== undefined ? rawDet.qs_standard.qs_standard : rawDet.qs_standard;
    if (typeof rawQs === 'string') {
      try { parsedSpecs = JSON.parse(rawQs); } catch (e) { }
    } else if (Array.isArray(rawQs)) {
      parsedSpecs = rawQs;
    }
  } else if (Array.isArray(rawDet.specification)) {
    parsedSpecs = rawDet.specification;
  }
  if (Array.isArray(parsedSpecs) && parsedSpecs.length > 0) {
    return parsedSpecs.map((s: any) => ({
      name: s.name || s.parameter || s.parameter_name || '',
      customerSpec: s.customerSpec || s.customer_spec || s.order || s.standard || s.value || '',
      supplierSpec: s.supplierSpec || s.supplier_spec || ''
    })).filter((s: any) => s.name.trim() !== '');
  }
  return [];
};

type FormValues = z.infer<typeof shipmentSchema>;

const resolveUomString = (uomSource: any, productSource?: any): string => {
  if (uomSource && typeof uomSource === 'object') {
    const val = uomSource.uom_name || uomSource.name || uomSource.uom_code || uomSource.label;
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

const toShortTransport = (val: any): string => {
  if (!val) return 'Road';
  const str = String(val).trim();
  const lower = str.toLowerCase();
  if (lower.includes('road')) return 'Road';
  if (lower.includes('air')) return 'Air';
  if (lower.includes('sea') || lower.includes('ocean')) return 'Sea';
  if (lower.includes('rail') || lower.includes('train')) return 'Rail';
  return str.length > 10 ? str.slice(0, 10) : str;
};

const extractItemsFromSchedule = (schObj: any, fullProducts: any[]): any[] => {
  if (!schObj) return [];

  // 1. Check all possible nested detail arrays
  const rawDetails =
    schObj.products ||
    schObj.TblSchedulestoreinTblSchedulestoredetails ||
    schObj.TblSchedulestoreinTblScheduledetailsstore ||
    schObj.TblSchedulestoredetails ||
    schObj.TblMasterProductinTblSchedulestoredetails ||
    schObj.TblMasterProductinTblScheduledetailsStore ||
    schObj.TblSupplierscheduleheaderinTblSupplierscheduledetails ||
    schObj.TblMasterProductinTblDespatchdetailsStore ||
    schObj.schedule_details ||
    schObj.sh_details ||
    schObj.items ||
    schObj.details ||
    [];

  if (Array.isArray(rawDetails) && rawDetails.length > 0) {
    return rawDetails.map((det: any, idx: number) => {
      const prodRef =
        det.product_code ||
        det.product_id ||
        det.sh_product_id ||
        det.shd_product_id ||
        det.mod_product_id ||
        det.dd_product_id ||
        det.product ||
        det.articleNo ||
        det.article_no ||
        '';

      const prodId = typeof prodRef === 'object' && prodRef !== null
        ? String(prodRef.id || prodRef.product_id || prodRef.p_code || '')
        : String(prodRef);

      const matchedProd = fullProducts.find((p: any) =>
        String(p.id) === prodId ||
        p.p_code === prodId ||
        p.p_article_no === prodId
      );

      const schedQty = parseFloat(det.sh_sheduled_quantity ?? det.scheduled_qty ?? det.schedule_qty ?? det.quantity ?? det.shd_quantity ?? det.dd_despatch_quantity ?? 0) || 0;
      const ordQty = parseFloat(det.sh_order_quantity ?? det.orderQuantity ?? det.order_qty ?? det.orderedQuantity ?? schedQty) || schedQty;
      const pndQty = det.pending_quantity !== undefined && det.pending_quantity !== null
        ? (parseFloat(det.pending_quantity) || 0)
        : (det.available_qty !== undefined && det.available_qty !== null ? parseFloat(det.available_qty) : schedQty);

      const stock = Number(
        det.availableStock ||
        det.available_stock ||
        matchedProd?.p_current_stock ||
        matchedProd?.current_stock ||
        matchedProd?.stock ||
        0
      );

      const cleanUom = resolveUomString(det.uom || det.sh_uom || det.shd_uom || det.dd_uom, matchedProd);

      const ordCode = det.orderCode || det.order_code || det.shd_order_code || schObj.orderNo || schObj.order_code || '';

      return {
        id: det.id,
        orderDetailId: Number(det.sh_order_detail_id || det.orderDetailId || det.order_detail_id || det.id || idx + 1),
        orderCode: ordCode,
        articleNo: matchedProd ? String(matchedProd.id) : (prodId || (fullProducts[0] ? String(fullProducts[0].id) : '1')),
        productName: det.productName || det.description || det.sh_remarks || det.shd_description || matchedProd?.p_description || matchedProd?.p_name || '',
        uom: cleanUom,
        orderQuantity: ordQty,
        pendingQuantity: pndQty,
        availableStock: stock,
        shipmentQuantity: schedQty,
        specification: parseOrderSpecs(det)
      };
    });
  }

  // 2. Check if schedule header has single product (e.g. sh_product_id)
  if (schObj.sh_product_id) {
    const prodRef = schObj.sh_product_id;
    const prodId = typeof prodRef === 'object' && prodRef !== null
      ? String(prodRef.id || prodRef.product_id || prodRef.p_code || '')
      : String(prodRef);

    const matchedProd = fullProducts.find((p: any) =>
      String(p.id) === prodId ||
      p.p_code === prodId ||
      p.p_article_no === prodId
    );

    const schedQty = parseFloat(schObj.sh_sheduled_quantity ?? schObj.sh_order_quantity ?? 0) || 0;
    const ordQty = parseFloat(schObj.sh_order_quantity ?? schedQty) || schedQty;
    const stock = Number(matchedProd?.p_current_stock || matchedProd?.current_stock || matchedProd?.stock || 0);

    const cleanUom = resolveUomString(schObj.sh_uom || schObj.uom, matchedProd);

    return [{
      id: schObj.id,
      orderDetailId: Number(schObj.sh_order_detail_id || schObj.id || 1),
      orderCode: schObj.orderNo || schObj.order_code || '',
      articleNo: matchedProd ? String(matchedProd.id) : (prodId || (fullProducts[0] ? String(fullProducts[0].id) : '1')),
      productName: schObj.sh_remarks || matchedProd?.p_description || matchedProd?.p_name || '',
      uom: cleanUom,
      orderQuantity: ordQty,
      pendingQuantity: schedQty,
      availableStock: stock,
      shipmentQuantity: schedQty,
      specification: parseOrderSpecs(schObj)
    }];
  }

  return [];
};

export default function StoreShipmentCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const scheduleIdParam = searchParams.get('scheduleId');
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState<boolean>(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
  const [initialData, setInitialData] = useState<any>(null);
  const { data: dropdownsData } = useDropdownsQuery();

  // 1. Fetch Store Master Dropdown from api/configapp/tblstoremaster/dropdown/
  const { data: storeMasterData } = useQuery({
    queryKey: ['storeMasterDropdown'],
    queryFn: async () => {
      try {
        const response: any = await apiClient.get('/api/configapp/tblstoremaster/dropdown/');
        const list = Array.isArray(response) ? response : (response?.data?.results || response?.data || response?.results || []);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (err) {
        console.error("Failed to fetch store master dropdown from /api/configapp/tblstoremaster/dropdown/", err);
      }
      try {
        const fb: any = await dropdownService.getStores();
        return Array.isArray(fb) ? fb : (fb?.data?.results || fb?.data || fb?.results || []);
      } catch {
        return [];
      }
    }
  });

  const stores = React.useMemo(() => {
    const raw = storeMasterData;
    return Array.isArray(raw) ? raw : (raw?.results || raw?.data?.results || raw?.data || []);
  }, [storeMasterData]);

  const { data: agencyCustomerDropdown } = useQuery({
    queryKey: ['agencyCustomerDropdown'],
    queryFn: async () => {
      return await apiClient.get('/api/configapp/company/customer-dropdown/');
    }
  });

  const { data: agencySupplierDropdown } = useQuery({
    queryKey: ['agencySupplierDropdown'],
    queryFn: async () => {
      return await apiClient.get('/api/configapp/company/supplier-dropdown/');
    }
  });

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const companies = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData;
  }, [dropdownsData?.compRes]);

  const salesPersons = React.useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : spRes?.data || [];
    return spData;
  }, [dropdownsData?.spRes]);

  const customerOptions = React.useMemo(() => {
    const rawRes: any = agencyCustomerDropdown;
    const customList = Array.isArray(rawRes)
      ? rawRes
      : (Array.isArray(rawRes?.results)
        ? rawRes.results
        : (Array.isArray(rawRes?.data?.results)
          ? rawRes.data.results
          : (Array.isArray(rawRes?.data)
            ? rawRes.data
            : [])));

    const sourceList = customList.length > 0 ? customList : companies;

    const list = sourceList
      .map((c: any, idx: number) => {
        if (!c) return null;
        const rawId = c.id !== undefined && c.id !== null
          ? c.id
          : (c.c_id !== undefined && c.c_id !== null
            ? c.c_id
            : (c.com_id !== undefined && c.com_id !== null
              ? c.com_id
              : (c.company_id !== undefined && c.company_id !== null
                ? c.company_id
                : (c.value !== undefined && c.value !== null ? c.value : null))));

        const labelStr = c.com_name || c.display_name || c.c_company_name || c.c_name || c.customer_name || c.company_name || c.name || c.label || (rawId ? `Company #${rawId}` : null);

        if (rawId === null || rawId === undefined || String(rawId) === 'undefined' || String(rawId) === 'null') {
          return null;
        }
        if (!labelStr || labelStr === 'undefined' || labelStr === 'null') {
          return null;
        }

        return {
          label: String(labelStr),
          value: String(rawId)
        };
      })
      .filter(Boolean) as { label: string; value: string }[];

    if (initialData) {
      const custVal = typeof initialData.d_customer_id === 'object'
        ? (initialData.d_customer_id?.id || initialData.d_customer_id?.c_id)
        : (initialData.d_customer_id || initialData.customerName);
      const custLabel = typeof initialData.d_customer_id === 'object'
        ? (initialData.d_customer_id?.com_name || initialData.d_customer_id?.name || initialData.d_customer_id?.display_name)
        : (initialData.customer_name || initialData.customer || (custVal ? `Customer #${custVal}` : ''));
      if (custVal && !list.some(item => item.value === String(custVal))) {
        list.unshift({
          label: String(custLabel || `Customer #${custVal}`),
          value: String(custVal)
        });
      }
    }

    return list;
  }, [agencyCustomerDropdown, companies, initialData]);

  const supplierOptions = React.useMemo(() => {
    const rawRes: any = agencySupplierDropdown;
    const customList = Array.isArray(rawRes)
      ? rawRes
      : (Array.isArray(rawRes?.results)
        ? rawRes.results
        : (Array.isArray(rawRes?.data?.results)
          ? rawRes.data.results
          : (Array.isArray(rawRes?.data)
            ? rawRes.data
            : [])));

    const sourceList = customList.length > 0 ? customList : companies;

    return sourceList
      .map((c: any, idx: number) => {
        if (!c) return null;
        const rawId = c.id !== undefined && c.id !== null
          ? c.id
          : (c.c_id !== undefined && c.c_id !== null
            ? c.c_id
            : (c.com_id !== undefined && c.com_id !== null
              ? c.com_id
              : (c.company_id !== undefined && c.company_id !== null
                ? c.company_id
                : (c.value !== undefined && c.value !== null ? c.value : null))));

        const labelStr = c.com_name || c.display_name || c.c_company_name || c.c_name || c.customer_name || c.company_name || c.name || c.label || (rawId ? `Supplier #${rawId}` : null);

        if (rawId === null || rawId === undefined || String(rawId) === 'undefined' || String(rawId) === 'null') {
          return null;
        }
        if (!labelStr || labelStr === 'undefined' || labelStr === 'null') {
          return null;
        }

        return {
          label: String(labelStr),
          value: String(rawId)
        };
      })
      .filter(Boolean) as { label: string; value: string }[];
  }, [agencySupplierDropdown, companies]);

  const companyOptions = customerOptions;



  const storeOptions = React.useMemo(() => {
    const list = stores.map((s: any) => {
      const numId = Number(s.id || s.sm_id || s.store_id || 0);
      const rawId = numId || s.id || s.sm_id || s.value;
      const name = s.sm_name || s.name || s.store_name || s.sm_storename || s.label || (rawId ? `Store #${rawId}` : 'Store');
      const code = s.sm_code || s.code || s.store_code || s.sm_storecode || '';
      const labelStr = name && code && name !== code ? `${name} (${code})` : (name || code || String(rawId));
      return {
        label: labelStr,
        value: String(rawId),
        raw: s
      };
    });

    if (initialData) {
      const storeVal = typeof initialData.d_store_id === 'object'
        ? (initialData.d_store_id?.id || initialData.d_store_id?.sm_id)
        : (initialData.d_store_id || initialData.storeName || initialData.store_id);
      const storeLabel = typeof initialData.d_store_id === 'object'
        ? (initialData.d_store_id?.sm_name || initialData.d_store_id?.name)
        : (initialData.store_name || initialData.store || (storeVal ? `Store #${storeVal}` : ''));
      if (storeVal && !list.some(item => item.value === String(storeVal))) {
        list.unshift({
          label: String(storeLabel || `Store #${storeVal}`),
          value: String(storeVal),
          raw: initialData.d_store_id
        });
      }
    }

    return list;
  }, [stores, initialData]);


  const scheduleOptions = React.useMemo(() => {
    const list = schedules.map((sch: any) => {
      const code = sch.sh_code || sch.schedule_code || sch.shipmentCode || sch.code || (sch.id ? `SCH-${sch.id}` : 'Schedule');
      const rawDate = sch.sh_date || sch.pd_date || sch.po_schdate || sch.scheduleDate || sch.date;
      const dateStr = rawDate ? new Date(rawDate).toLocaleDateString('en-GB') : '';

      const labelStr = dateStr && dateStr !== 'Invalid Date' ? `${code} (${dateStr})` : String(code);

      return {
        label: labelStr,
        value: String(sch.id),
        raw: sch
      };
    });

    if (initialData) {
      const schVal = typeof initialData.d_supplier_schedule_id === 'object'
        ? (initialData.d_supplier_schedule_id?.id || initialData.d_supplier_schedule_id?.sh_id)
        : (initialData.d_supplier_schedule_id || initialData.scheduleCode);
      const schLabel = typeof initialData.d_supplier_schedule_id === 'object'
        ? (initialData.d_supplier_schedule_id?.sh_code || initialData.d_supplier_schedule_id?.code)
        : (initialData.schedule_code || (schVal ? `Schedule #${schVal}` : ''));
      if (schVal && !list.some(item => item.value === String(schVal))) {
        list.unshift({
          label: String(schLabel || `Schedule #${schVal}`),
          value: String(schVal),
          raw: initialData.d_supplier_schedule_id
        });
      }
    }

    return list;
  }, [schedules, initialData]);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: `${item.p_code || item.p_article_no || ''} - ${item.p_name || item.name || String(item.id)}`.replace(/^- /, ''),
      value: String(item.id)
    }));
  }, [fullProducts]);

  const productOptions = products;

  const form = useForm<FormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      shipmentCode: 'Auto-Generated',
      shipmentDate: new Date(),
      customerName: '',
      d_store_id: '',
      storeName: '',
      orderCode: '',
      scheduleCode: '',
      salesPerson: '',
      modeOfTransport: '',
      motherVessel: '',
      items: []
    }
  });

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove, replace } = useFieldArray({ control, name: "items" });

  const { data: transportModesRaw } = useQuery({
    queryKey: ['lookupValues', 'MODE_OF_TRANSPORT'],
    queryFn: () => lookupService.getLookupValuesByGroup('MODE_OF_TRANSPORT'),
    staleTime: 1000 * 60 * 5,
  });

  const transportModeOptions = React.useMemo(() => {
    const raw = (transportModesRaw as any)?.data?.results
      || (transportModesRaw as any)?.results
      || (transportModesRaw as any)?.data
      || transportModesRaw;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item: any) => {
        const val = item?.id ?? item?.value ?? item?.code ?? item?.lookup_value ?? item?.display_value ?? item?.name;
        const lbl = item?.display_value || item?.label || item?.name || item?.lookup_value || item?.code || String(val || '');
        return {
          label: String(lbl),
          value: String(val ?? ''),
        };
      })
      .filter((o) => o.value && o.value !== 'undefined' && o.value !== 'null');
  }, [transportModesRaw]);

  const [selectedMotherVesselObj, setSelectedMotherVesselObj] = useState<any>(null);

  const { data: motherVesselValuesData, isLoading: isLoadingMotherVessels } = useQuery({
    queryKey: ['motherVesselDropdown'],
    queryFn: () => dropdownService.getMotherVesselDropdown(),
  });

  const motherVesselOptions = React.useMemo(() => {
    const list = Array.isArray(motherVesselValuesData) ? motherVesselValuesData : [];
    return list
      .filter((item: any) => item.status !== false)
      .map((item: any) => ({
        label: `${item.forwarder_name}${item.forwarder_code ? ` (${item.forwarder_code})` : ''}`,
        value: item.forwarder_name,
        id: item.id,
        tracking_url: item.tracking_url,
      }));
  }, [motherVesselValuesData]);

  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [activeSpecIndex, setActiveSpecIndex] = useState<number | null>(null);

  const addParameter = () => {
    if (activeSpecIndex === null) return;
    const currentSpecs = watch(`items.${activeSpecIndex}.specification`) || [];
    setValue(`items.${activeSpecIndex}.specification` as any, [
      ...currentSpecs,
      { name: '', customerSpec: '', supplierSpec: '' }
    ], { shouldValidate: true, shouldDirty: true });
  };

  const removeParameter = (pIndex: number) => {
    if (activeSpecIndex === null) return;
    const currentSpecs = watch(`items.${activeSpecIndex}.specification`) || [];
    const updated = currentSpecs.filter((_, idx) => idx !== pIndex);
    setValue(`items.${activeSpecIndex}.specification` as any, updated, { shouldValidate: true, shouldDirty: true });
  };

  const getSpecsButton = (index: number) => {
    const itemSpecs = watch(`items.${index}.specification`) || [];
    const totalCount = itemSpecs.length;
    const filledCount = itemSpecs.filter((s: any) => String(s.supplierSpec || '').trim() !== '').length;
    const isComplete = totalCount > 0 && filledCount === totalCount;
    const hasProd = !!watch(`items.${index}.articleNo`);

    if (!hasProd) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          className="h-8 px-2 text-xs text-slate-400 border-slate-200 bg-slate-50 cursor-not-allowed w-full justify-center"
        >
          <Settings className="h-3.5 w-3.5 mr-1 text-slate-400" />
          Specs
        </Button>
      );
    }

    if (totalCount === 0) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 text-xs font-semibold text-slate-600 border-slate-200 hover:bg-slate-50 w-full justify-center"
          onClick={() => {
            setActiveSpecIndex(index);
            setSpecModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Specs
        </Button>
      );
    }

    if (isComplete) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 text-xs font-semibold text-emerald-700 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 w-full justify-center"
          onClick={() => {
            setActiveSpecIndex(index);
            setSpecModalOpen(true);
          }}
        >
          <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
          Specs ({filledCount})
        </Button>
      );
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 px-2 text-xs font-semibold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 w-full justify-center"
        onClick={() => {
          setActiveSpecIndex(index);
          setSpecModalOpen(true);
        }}
      >
        <AlertCircle className="h-3.5 w-3.5 mr-1 text-amber-600" />
        Specs * ({filledCount}/{totalCount})
      </Button>
    );
  };

  const watchedSalesPerson = watch('salesPerson');
  const salesPersonOptions = React.useMemo(() => {
    const list = salesPersons.map((sp: any) => ({
      label: sp.display_name || sp.username || sp.name || sp.label || String(sp.id ?? sp.value),
      value: String(sp.id ?? sp.value)
    }));

    if (watchedSalesPerson && watchedSalesPerson !== '[object Object]' && !list.some((item: any) => item.value === watchedSalesPerson)) {
      list.unshift({
        label: `Sales Rep #${watchedSalesPerson}`,
        value: String(watchedSalesPerson)
      });
    }

    return list;
  }, [salesPersons, watchedSalesPerson]);

  const [loadingStock, setLoadingStock] = useState<boolean>(false);
  const [availableStockList, setAvailableStockList] = useState<any[]>([]);
  const watchedCustomer = watch('customerName');
  const watchedOrderCode = watch('orderCode');
  const watchedScheduleCode = watch('scheduleCode');
  const watchedStoreId = watch('d_store_id') || watch('storeName');
  const watchedItems = watch('items') || [];

  const fetchOrderSchedules = React.useCallback(async (orderId: string | number) => {
    if (!orderId) {
      setSchedules([]);
      return;
    }
    try {
      setIsLoadingSchedules(true);
      const res = await storeScheduleService.getByOrderId(orderId);
      const data = res?.data !== undefined ? res.data : res;
      const list = Array.isArray(data)
        ? data
        : (Array.isArray(data?.results)
          ? data.results
          : (Array.isArray(data?.data)
            ? data.data
            : (Array.isArray(data?.data?.results) ? data.data.results : [])));
      setSchedules(list);
    } catch (err) {
      console.error('Failed to fetch schedules for order:', err);
      setSchedules([]);
    } finally {
      setIsLoadingSchedules(false);
    }
  }, []);

  useEffect(() => {
    if (watchedOrderCode) {
      fetchOrderSchedules(watchedOrderCode);
    } else {
      setSchedules([]);
    }
  }, [watchedOrderCode, fetchOrderSchedules]);

  const orderOptions = React.useMemo(() => {
    if (!watchedCustomer || watchedCustomer === '0' || watchedCustomer === '') return [];

    const opts = orders.map((ord: any) => {
      const ordId = ord.id !== undefined && ord.id !== null ? ord.id : (ord.value !== undefined && ord.value !== null ? ord.value : ord.mo_id);
      const code = ord.order_code || ord.so_code || ord.mo_code || ord.orderCode || ord.code || (ordId ? `ORD-${ordId}` : '');

      let custName = ord.customerName || ord.customer || '';
      if (!custName || custName === 'N/A' || custName === 'Unknown Customer') {
        const custId = ord.mo_customer_id?.id || ord.mo_customer_id || ord.customer_id;
        const matchedComp = companies.find((c: any) => String(c.id) === String(custId));
        if (matchedComp) {
          custName = matchedComp.com_name || matchedComp.name || matchedComp.company_name || '';
        }
      }

      const rawDate = ord.mo_date || ord.orderDate || ord.date;
      const dateStr = rawDate ? new Date(rawDate).toLocaleDateString('en-GB') : '';

      let label = ord.label;
      if (!label || typeof label !== 'string') {
        const labelParts = [code];
        if (custName && custName !== 'N/A') labelParts.push(custName);
        if (dateStr && dateStr !== 'Invalid Date') labelParts.push(dateStr);
        label = labelParts.filter(Boolean).join(' - ');
      }

      return {
        label: label || `Order #${ordId}`,
        value: String(ordId ?? code)
      };
    }).filter((opt: any) => Boolean(opt.value));

    const targetOrderVal = watchedOrderCode || (initialData ? (typeof initialData.d_order_id === 'object' ? initialData.d_order_id?.id : initialData.d_order_id) : null);
    if (targetOrderVal && !opts.some((o: any) => o.value === String(targetOrderVal))) {
      let initialOrderLabel = `Order #${targetOrderVal}`;
      if (initialData) {
        const directCode = initialData.d_order_code || initialData.order_code || (typeof initialData.d_order_id === 'object' ? (initialData.d_order_id?.order_code || initialData.d_order_id?.code) : '');
        const childCode = Array.isArray(initialData.TblMasterProductinTblDespatchdetailsStore) && initialData.TblMasterProductinTblDespatchdetailsStore[0]?.dd_order_code;
        if (directCode) {
          initialOrderLabel = directCode;
        } else if (childCode) {
          initialOrderLabel = childCode;
        } else {
          initialOrderLabel = `ORD-${targetOrderVal}`;
        }
      }
      opts.unshift({
        label: initialOrderLabel,
        value: String(targetOrderVal)
      });
    }

    return opts;
  }, [orders, companies, watchedCustomer, watchedOrderCode, initialData]);

  useEffect(() => {
    if (watchedOrderCode && watchedStoreId) {
      fetchAvailableStock(watchedOrderCode, watchedStoreId, true);
    } else if (!watchedOrderCode || !watchedStoreId) {
      setAvailableStockList([]);
    }
  }, [watchedOrderCode, watchedStoreId]);

  const getRowError = (row: any) => {
    if (!row) return null;
    const qty = Number(row?.shipmentQuantity);
    if (isNaN(qty) || qty < 0) {
      return 'Quantity cannot be negative';
    }
    return null;
  };

  const hasStockErrors = watchedItems.length === 0 || watchedItems.some((row: any) => !!getRowError(row));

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

  useEffect(() => {
    const fetchCustomerOrders = async () => {
      if (!watchedCustomer || watchedCustomer === '0' || watchedCustomer === '') {
        setOrders([]);
        return;
      }
      try {
        setIsLoadingOrders(true);
        // Direct call to customer orders dropdown endpoint requested by user:
        // /api/storeapp/dropdown/customer-orders/{customerId}/
        const res: any = await apiClient.get(`/api/storeapp/dropdown/customer-orders/${watchedCustomer}/`);
        const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
        if (Array.isArray(list) && list.length > 0) {
          setOrders(list);
          return;
        }
        // Fallback to storeOrderService if needed
        const fallbackRes = await storeOrderService.getCustomerOrdersDropdown(watchedCustomer);
        const fallbackList = Array.isArray(fallbackRes) ? fallbackRes : (fallbackRes?.data || fallbackRes?.results || []);
        setOrders(Array.isArray(fallbackList) ? fallbackList : []);
      } catch (err) {
        console.error(`Failed to fetch orders for customer ${watchedCustomer}`, err);
        try {
          const fallbackRes = await storeOrderService.getCustomerOrdersDropdown(watchedCustomer);
          const fallbackList = Array.isArray(fallbackRes) ? fallbackRes : (fallbackRes?.data || fallbackRes?.results || []);
          setOrders(Array.isArray(fallbackList) ? fallbackList : []);
        } catch {
          setOrders([]);
        }
      } finally {
        setIsLoadingOrders(false);
      }
    };
    fetchCustomerOrders();
  }, [watchedCustomer]);

  const handleCustomerChange = (val: string) => {
    setValue('customerName', val);
    setValue('orderCode', '');
    setValue('scheduleCode', '');
    replace([]);
    setValue('items', []);
    setSchedules([]);
  };

  const fallbackToOrderDetails = async (orderId: string | number) => {
    let selectedOrd = orders.find((o: any) => String(o.id) === String(orderId) || String(o.value) === String(orderId));
    let rawDetails = selectedOrd?.TblMasterProductinTblMasterorderdetailsStore || selectedOrd?.TblQuotationheaderinQuotationdetailsStore || selectedOrd?.items || selectedOrd?.details || [];
    if (rawDetails.length === 0 && orderId) {
      try {
        const fullRes = await storeOrderService.getById(String(orderId));
        const fullOrd = fullRes?.data || fullRes;
        const targetOrd = Array.isArray(fullOrd) ? fullOrd[0] : (fullOrd?.results ? fullOrd.results[0] : fullOrd);
        if (targetOrd) {
          selectedOrd = targetOrd;
          rawDetails = targetOrd.TblMasterProductinTblMasterorderdetailsStore || targetOrd.TblQuotationheaderinQuotationdetailsStore || targetOrd.items || targetOrd.details || [];
        }
      } catch { }
    }
    if (selectedOrd) {
      const ordCodeStr = selectedOrd.mo_code || selectedOrd.order_code || selectedOrd.orderCode || selectedOrd.so_code || '';
      if (rawDetails.length > 0) {
        const mappedItems = rawDetails.map((det: any, idx: number) => {
          const prodId = String(det.mod_product_id?.id || det.mod_product_id || det.product_id?.id || det.product_id || det.qd_product_id?.id || det.qd_product_id || det.articleNo || '');
          const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
          const qty = Number(det.mod_quantity || det.quantity || det.qd_quantity || 0);
          const stock = Number(det.available_stock || det.availableStock || matchedProd?.p_current_stock || matchedProd?.current_stock || matchedProd?.stock || 0);
          const cleanUom = resolveUomString(det.mod_uom || det.uom || det.qd_uom, matchedProd);

          return {
            id: det.id,
            orderDetailId: Number(det.id || idx + 1),
            orderCode: det.orderCode || det.order_code || ordCodeStr || '',
            articleNo: matchedProd ? String(matchedProd.id) : (prodId || (fullProducts[0] ? String(fullProducts[0].id) : '1')),
            productName: det.mod_description || det.description || matchedProd?.p_description || matchedProd?.p_name || '',
            productCode: matchedProd?.p_code || matchedProd?.p_article_no || '',
            uom: cleanUom,
            orderQuantity: qty,
            pendingQuantity: qty,
            storePhysicalStock: stock,
            availableStock: stock,
            shipmentQuantity: stock > 0 ? 1 : 0,
            specification: parseOrderSpecs(det)
          };
        });
        replace(mappedItems);
        setValue('items', mappedItems);
      }
    }
  };

  const fetchAvailableStock = async (orderId: string | number, storeId?: string | number, keepUserInputs: boolean = false) => {
    if (!orderId) {
      if (!keepUserInputs) {
        replace([]);
        setValue('items', []);
      }
      return;
    }

    try {
      setLoadingStock(true);
      const resData = await storeShipmentService.getAvailableStock(orderId, storeId);

      const responseData = resData?.data?.data || resData?.data || resData || {};
      const productsList: any[] =
        responseData?.products ||
        resData?.products ||
        resData?.data?.products ||
        (Array.isArray(responseData) ? responseData : (Array.isArray(resData) ? resData : []));

      setAvailableStockList(productsList);

      const matchedOrd = orders.find((o: any) => String(o.id) === String(orderId) || String(o.value) === String(orderId));
      const ordCodeFromSelected = matchedOrd?.order_code || matchedOrd?.so_code || matchedOrd?.mo_code || matchedOrd?.orderCode || matchedOrd?.code;
      const orderCodeStr: string =
        responseData?.order_code ||
        resData?.order_code ||
        resData?.data?.order_code ||
        ordCodeFromSelected ||
        (orderId ? `ORD-${orderId}` : '');

      if (resData && Array.isArray(productsList) && productsList.length > 0) {
        // Sync customer from response if customer is not selected or to match
        const resCust = responseData.customer || resData.customer || resData.data?.customer;
        if (resCust?.id && !watch('customerName')) {
          const matchedCust = customerOptions.find(c => String(c.value) === String(resCust.id));
          if (matchedCust) {
            setValue('customerName', String(matchedCust.value));
          } else {
            setValue('customerName', String(resCust.id));
          }
        }

        // Sync store from response if store is not selected
        const resStore = responseData.store || resData.store || resData.data?.store;
        if (resStore?.id && !watch('d_store_id') && !watch('storeName')) {
          setValue('d_store_id', String(resStore.id), { shouldValidate: true });
          setValue('storeName', String(resStore.id), { shouldValidate: true });
        }

        const currentItems = watch('items') || [];

        // If items already exist, update them with the fetched stock
        if (currentItems.length > 0 && keepUserInputs) {
          const updatedItems = currentItems.map((ci: any) => {
            const stockItem = productsList.find((s: any) =>
              (ci.orderDetailId && Number(s.order_detail_id) === Number(ci.orderDetailId)) ||
              (ci.id && Number(s.order_detail_id) === Number(ci.id)) ||
              (ci.articleNo && (String(s.product_id) === String(ci.articleNo) || (s.product_code && String(s.product_code).toLowerCase() === String(ci.articleNo).toLowerCase()))) ||
              (ci.product_id && String(s.product_id) === String(ci.product_id)) ||
              (ci.productCode && s.product_code && String(s.product_code).toLowerCase() === String(ci.productCode).toLowerCase())
            );
            if (!stockItem) {
              return {
                ...ci,
                availableStock: 0,
                available_stock: 0,
                storePhysicalStock: 0,
                canShip: true,
              };
            }
            const avail = Number(
              stockItem.available_stock !== undefined && stockItem.available_stock !== null
                ? stockItem.available_stock
                : (stockItem.available_to_ship !== undefined && stockItem.available_to_ship !== null ? stockItem.available_to_ship : 0)
            );
            return {
              ...ci,
              orderCode: ci.orderCode || orderCodeStr,
              availableStock: avail,
              available_stock: avail,
              storePhysicalStock: Number(stockItem.store_physical_current_stock ?? 0),
              canShip: true,
            };
          });
          replace(updatedItems);
          setValue('items', updatedItems, { shouldValidate: true });
          return;
        }

        // Filter products that have pending balance or display available products
        const validProducts = productsList.filter((item: any) => {
          const pnd = Number(item.order_pending_quantity !== undefined ? item.order_pending_quantity : (item.pending_quantity || 1));
          return pnd > 0;
        });

        const targetList = validProducts.length > 0 ? validProducts : productsList;

        const selectedOrd = orders.find((o: any) => String(o.id) === String(orderId));
        const rawDetails = selectedOrd?.TblMasterProductinTblMasterorderdetailsStore || selectedOrd?.agen_trad_po_idFROMTblMasterOrderStore || selectedOrd?.items || [];

        const mappedRows = targetList.map((item: any, idx: number) => {
          const prodId = String(item.product_id ?? item.id ?? '');
          const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
          const maxAvail = Number(
            item.available_stock !== undefined && item.available_stock !== null
              ? item.available_stock
              : (item.available_to_ship !== undefined && item.available_to_ship !== null ? item.available_to_ship : 0)
          );
          const physicalStock = Number(
            item.store_physical_current_stock !== undefined
              ? item.store_physical_current_stock
              : (matchedProd?.p_current_stock || 0)
          );
          const ordQty = Number(item.order_quantity || 0);
          const pndQty = Number(item.order_pending_quantity !== undefined ? item.order_pending_quantity : (item.pending_quantity || ordQty));

          const cleanUom = resolveUomString(item.uom, matchedProd) || item.uom || 'PCS';

          let shipQty = 0;
          if (item.shipment_quantity !== undefined && item.shipment_quantity !== null) {
            shipQty = Number(item.shipment_quantity);
          } else if (item.despatch_quantity !== undefined && item.despatch_quantity !== null) {
            shipQty = Number(item.despatch_quantity);
          } else if (item.scheduled_quantity !== undefined && item.scheduled_quantity !== null) {
            shipQty = Number(item.scheduled_quantity);
          } else if (pndQty > 0) {
            shipQty = pndQty;
          }

          if (keepUserInputs) {
            const existingRow = currentItems.find((ci: any) =>
              (item.order_detail_id && Number(ci.orderDetailId) === Number(item.order_detail_id)) ||
              (ci.articleNo && (String(ci.articleNo) === prodId || (item.product_code && String(ci.articleNo).toLowerCase() === String(item.product_code).toLowerCase()))) ||
              (ci.productCode && item.product_code && String(ci.productCode).toLowerCase() === String(item.product_code).toLowerCase())
            );
            if (existingRow && existingRow.shipmentQuantity !== undefined && existingRow.shipmentQuantity !== null) {
              shipQty = Number(existingRow.shipmentQuantity);
            }
          }

          const matchedDetail = Array.isArray(rawDetails) ? rawDetails.find((d: any) =>
            (item.order_detail_id && Number(d.id) === Number(item.order_detail_id)) ||
            String(d.product_id?.id || d.product_id || d.mod_product_id?.id || d.mod_product_id || '') === prodId
          ) : null;
          const specs = parseOrderSpecs(item.qs_standard ? item : (matchedDetail || item));

          return {
            id: item.id,
            orderDetailId: Number(item.order_detail_id || item.id || idx + 1),
            orderCode: item.order_code || item.orderCode || orderCodeStr,
            articleNo: prodId || (matchedProd ? String(matchedProd.id) : String(idx + 1)),
            productName: item.product_name || item.name || matchedProd?.p_description || matchedProd?.p_name || '',
            productCode: item.product_code || item.code || matchedProd?.p_code || matchedProd?.p_article_no || '',
            uom: cleanUom,
            orderQuantity: ordQty,
            pendingQuantity: pndQty,
            storePhysicalStock: physicalStock,
            availableStock: maxAvail,
            available_stock: maxAvail,
            shipmentQuantity: shipQty,
            specification: specs
          };
        });

        replace(mappedRows);
        setValue('items', mappedRows, { shouldValidate: true });
      } else {
        fallbackToOrderDetails(orderId);
      }
    } catch (err: any) {
      console.error('Failed to fetch available stock:', err);
      const errorMsg = err?.data?.Error || err?.data?.message || err?.message || 'Failed to fetch available stock';
      toast.error(errorMsg);
      fallbackToOrderDetails(orderId);
    } finally {
      setLoadingStock(false);
    }
  };

  const handleOrderChange = async (val: string) => {
    setValue('orderCode', val);
    setValue('scheduleCode', '');

    const selectedOrd = orders.find((o: any) => String(o.id) === String(val));
    if (selectedOrd) {
      // Sync customer from order if not set
      const custId = selectedOrd.mo_customer_id?.id ?? selectedOrd.mo_customer_id ?? selectedOrd.c_customer_id?.id ?? selectedOrd.c_customer_id;
      if (custId && !watch('customerName')) {
        const matchedCust = customerOptions.find(c => String(c.value) === String(custId));
        if (matchedCust) setValue('customerName', String(matchedCust.value));
      }

      // Pre-populate sales person from the order cleanly without [object Object]
      const rawSp = selectedOrd.so_sales_person_id || selectedOrd.sales_person_id || selectedOrd.so_sales_person || selectedOrd.sales_person;
      const resolvedSp = resolveSalesPerson(rawSp);
      if (resolvedSp) {
        const matchedSp = salesPersons.find((sp: any) => {
          const spId = String(sp.id ?? sp.value ?? '');
          const spName = (sp.display_name || sp.username || sp.name || sp.label || '').toLowerCase();
          if (resolvedSp.id && spId === resolvedSp.id) return true;
          if (resolvedSp.name && spName && spName === resolvedSp.name.toLowerCase()) return true;
          return false;
        });
        if (matchedSp) {
          setValue('salesPerson', String(matchedSp.id ?? matchedSp.value));
        } else if (resolvedSp.id) {
          setValue('salesPerson', resolvedSp.id);
        }
      }
    }

    const currentStoreId = watch('d_store_id') || watch('storeName');
    await fetchAvailableStock(val, currentStoreId, false);
    await fetchOrderSchedules(val);
  };

  const applyScheduleToForm = React.useCallback(async (sch: any) => {
    if (!sch) return;
    setValue('scheduleCode', String(sch.id));

    let fullSch = sch;
    const initialItems = extractItemsFromSchedule(sch, fullProducts);
    if (initialItems.length === 0 && sch.id) {
      try {
        const res = await storeScheduleService.getById(String(sch.id));
        const fetched = res?.data || res;
        fullSch = Array.isArray(fetched) ? fetched[0] : (fetched?.results ? fetched.results[0] : (fetched || sch));
      } catch {
        try {
          const sRes = await storeSupplierScheduleService.getById(String(sch.id));
          const sFetched = sRes?.data || sRes;
          fullSch = Array.isArray(sFetched) ? sFetched[0] : (sFetched?.results ? sFetched.results[0] : (sFetched || sch));
        } catch { }
      }
    }

    const rawCust =
      fullSch.sh_customer_id?.id ||
      fullSch.sh_customer_id ||
      fullSch.sh_customer_key ||
      fullSch.customer_id ||
      fullSch.customer ||
      fullSch.supplier_key?.id ||
      fullSch.supplier_key ||
      fullSch.sh_order_id?.so_cutomer_id?.id ||
      fullSch.sh_order_id?.so_cutomer_id ||
      fullSch.sh_order_id?.customer_id;

    if (rawCust) {
      const custVal = typeof rawCust === 'object' && rawCust !== null ? (rawCust.id || rawCust.c_id || rawCust.com_id) : rawCust;
      if (custVal) {
        const matchedOpt = customerOptions.find((c: any) => String(c.value) === String(custVal));
        if (matchedOpt) {
          setValue('customerName', String(matchedOpt.value));
        } else {
          setValue('customerName', String(custVal));
        }
      }
    }

    const spRes1 = resolveSalesPerson(fullSch.sh_sales_person || fullSch.sales_person);
    if (spRes1) {
      const matchedSp1 = salesPersons.find((sp: any) => {
        const spId = String(sp.id ?? sp.value ?? '');
        const spName = (sp.display_name || sp.username || sp.name || sp.label || '').toLowerCase();
        if (spRes1.id && spId === spRes1.id) return true;
        if (spRes1.name && spName && spName === spRes1.name.toLowerCase()) return true;
        return false;
      });
      if (matchedSp1) {
        setValue('salesPerson', String(matchedSp1.id ?? matchedSp1.value));
      } else if (spRes1.id) {
        setValue('salesPerson', spRes1.id);
      }
    }

    const rawStore = fullSch.sh_store_code || fullSch.sh_store_id || fullSch.store_id || fullSch.store || fullSch.d_store_id;
    const storeId = typeof rawStore === 'object' && rawStore !== null ? (rawStore.id || rawStore.sm_id) : rawStore;
    if (storeId && !watch('d_store_id') && !watch('storeName')) {
      const match = stores.find((s: any) =>
        String(s.id || s.sm_id) === String(storeId) ||
        s.sm_code === String(storeId) ||
        s.sm_name === String(storeId)
      );
      const targetId = match ? String(match.id || match.sm_id) : String(storeId);
      setValue('d_store_id', targetId, { shouldValidate: true });
      setValue('storeName', targetId, { shouldValidate: true });
    }

    const ordRefId = fullSch.sh_order_id?.id || fullSch.sh_order_id || fullSch.order_id || fullSch.po_no?.id || fullSch.po_no;
    if (ordRefId) {
      setValue('orderCode', String(ordRefId));
    }

    let items = extractItemsFromSchedule(fullSch, fullProducts);

    if (items.length === 0 && ordRefId) {
      try {
        const ordRes = await storeOrderService.getById(String(ordRefId));
        const fullOrd = ordRes?.data || ordRes;
        const rawOrd = Array.isArray(fullOrd) ? fullOrd[0] : (fullOrd?.results ? fullOrd.results[0] : fullOrd);
        const orderDetails =
          rawOrd?.agen_trad_po_idFROMTblMasterOrderStore ||
          rawOrd?.TblMasterOrderinMasterOrderDetails ||
          rawOrd?.TblMasterProductinTblMasterorderdetailsStore ||
          rawOrd?.line_items ||
          rawOrd?.items ||
          rawOrd?.details ||
          [];

        if (Array.isArray(orderDetails) && orderDetails.length > 0) {
          items = orderDetails.map((det: any, idx: number) => {
            const prodRef = det.product_id || det.mod_product_id || det.articleNo || '';
            const prodId = typeof prodRef === 'object' && prodRef !== null ? String(prodRef.id || prodRef.p_code || '') : String(prodRef);
            const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
            const qty = parseFloat(det.quantity ?? det.order_quantity ?? det.mod_quantity ?? 0) || 0;
            const stock = Number(matchedProd?.p_current_stock || matchedProd?.current_stock || 0);
            const cleanUom = resolveUomString(det.uom || det.mod_uom, matchedProd);

            return {
              id: det.id,
              orderDetailId: Number(det.id || idx + 1),
              orderCode: rawOrd?.so_code || rawOrd?.order_code || fullSch.orderNo || fullSch.order_code || '',
              articleNo: matchedProd ? String(matchedProd.id) : (prodId || '1'),
              productName: det.order_description || det.description || det.mod_description || matchedProd?.p_description || '',
              uom: cleanUom,
              orderQuantity: qty,
              pendingQuantity: qty,
              availableStock: stock,
              available_stock: stock,
              shipmentQuantity: qty
            };
          });
        }
      } catch (e) { }
    }

    if (items.length > 0) {
      replace(items);
      setValue('items', items);
    }
  }, [setValue, fullProducts, customerOptions, salesPersons, stores]);

  const handleScheduleChange = (val: string | string[]) => {
    const singleVal = Array.isArray(val) ? (val[0] || '') : (val ? String(val) : '');
    setValue('scheduleCode', singleVal);

    if (!singleVal) return;

    const selectedSch = schedules.find((s: any) => String(s.id) === String(singleVal));
    if (selectedSch) {
      // Sync store if not set
      const rawStore = selectedSch.sh_store_code || selectedSch.sh_store_id || selectedSch.store_id || selectedSch.store || selectedSch.d_store_id;
      const storeId = typeof rawStore === 'object' && rawStore !== null ? (rawStore.id || rawStore.sm_id) : rawStore;
      if (storeId && !watch('d_store_id') && !watch('storeName')) {
        const match = stores.find((s: any) =>
          String(s.id || s.sm_id) === String(storeId) ||
          s.sm_code === String(storeId) ||
          s.sm_name === String(storeId)
        );
        const targetId = match ? String(match.id || match.sm_id) : String(storeId);
        setValue('d_store_id', targetId, { shouldValidate: true });
        setValue('storeName', targetId, { shouldValidate: true });
      }

      // Sync sales person if not set
      const rawSp = selectedSch.sh_sales_person || selectedSch.sales_person;
      const resolvedSp = resolveSalesPerson(rawSp);
      if (resolvedSp && !watch('salesPerson')) {
        const matchedSp = salesPersons.find((sp: any) => {
          const spId = String(sp.id ?? sp.value ?? '');
          const spName = (sp.display_name || sp.username || sp.name || sp.label || '').toLowerCase();
          if (resolvedSp.id && spId === resolvedSp.id) return true;
          if (resolvedSp.name && spName && spName === resolvedSp.name.toLowerCase()) return true;
          return false;
        });
        if (matchedSp) {
          setValue('salesPerson', String(matchedSp.id ?? matchedSp.value));
        } else if (resolvedSp.id) {
          setValue('salesPerson', resolvedSp.id);
        }
      }

      // If items are empty, apply schedule items and order reference
      const currentItems = watch('items') || [];
      if (currentItems.length === 0) {
        applyScheduleToForm(selectedSch);
      }
    }
  };

const { data: scheduleParamRes } = useQuery({
  queryKey: ['storeScheduleDetail', scheduleIdParam],
  queryFn: async () => {
    try {
      return await storeScheduleService.getById(scheduleIdParam!);
    } catch {
      return await storeSupplierScheduleService.getById(scheduleIdParam!);
    }
  },
  enabled: !isEdit && !!scheduleIdParam,
});

useEffect(() => {
  if (!isEdit && scheduleParamRes) {
    const sch = scheduleParamRes?.data || scheduleParamRes;
    const rawSch = Array.isArray(sch) ? sch[0] : (sch?.results ? sch.results[0] : sch);
    if (rawSch) {
      applyScheduleToForm(rawSch);
    }
  }
}, [scheduleParamRes, isEdit, applyScheduleToForm]);

const { data: shipmentRes } = useQuery({
  queryKey: ['storeShipment', id],
  queryFn: () => storeShipmentService.getById(id!),
  enabled: isEdit,
  staleTime: 0,
  refetchOnMount: 'always',
});

const initialValuesRef = useRef<any>(null);

useEffect(() => {
  if (isEdit && shipmentRes) {
    const shData = shipmentRes?.data || shipmentRes;
    const rawSh = Array.isArray(shData) ? shData[0] : (shData?.results ? shData.results[0] : shData);
    if (rawSh && (!initialValuesRef.current || initialValuesRef.current.id !== rawSh.id)) {
      initialValuesRef.current = rawSh;
      setInitialData(rawSh);
      setValue('shipmentCode', rawSh.d_code || rawSh.shipmentCode || '');

      const rawDate = rawSh.d_despatch_date || rawSh.shipmentDate;
      if (rawDate) setValue('shipmentDate', new Date(rawDate));

      const custVal = typeof rawSh.d_customer_id === 'object' ? (rawSh.d_customer_id?.id || rawSh.d_customer_id?.c_id) : (rawSh.d_customer_id || rawSh.customerName);
      if (custVal) setValue('customerName', String(custVal));

      const storeVal = typeof rawSh.d_store_id === 'object' ? (rawSh.d_store_id?.id || rawSh.d_store_id?.sm_id) : (rawSh.d_store_id || rawSh.storeName || rawSh.store_id);
      if (storeVal) {
        setValue('d_store_id', String(storeVal), { shouldValidate: true });
        setValue('storeName', String(storeVal), { shouldValidate: true });
      }

      const orderVal = typeof rawSh.d_order_id === 'object' ? (rawSh.d_order_id?.id || rawSh.d_order_id?.mo_id) : (rawSh.d_order_id || rawSh.orderCode);
      if (orderVal) setValue('orderCode', String(orderVal));

      const schVal = typeof rawSh.d_supplier_schedule_id === 'object' ? (rawSh.d_supplier_schedule_id?.id || rawSh.d_supplier_schedule_id?.sh_id) : (rawSh.d_supplier_schedule_id || rawSh.scheduleCode);
      if (schVal) setValue('scheduleCode', String(schVal));

      const spVal = typeof rawSh.d_sales_person === 'object' ? (rawSh.d_sales_person?.id || rawSh.d_sales_person?.sp_id) : (rawSh.d_sales_person || rawSh.salesPerson);
      if (spVal) setValue('salesPerson', String(spVal));

      const rawMode = rawSh.d_mode_of_transport ?? rawSh.modeOfTransport;
      const modeVal = typeof rawMode === 'object' && rawMode !== null
        ? String(rawMode.id ?? rawMode.value ?? rawMode.code ?? '')
        : (rawMode !== undefined && rawMode !== null ? String(rawMode) : '');
      setValue('modeOfTransport', modeVal);
      setValue('vehicleNo', rawSh.d_vechile_no || rawSh.vehicleNo || '');
      setValue('transporterName', rawSh.d_transporter_name || rawSh.transporterName || '');
      setValue('deliveryFrom', rawSh.d_delivery_from || rawSh.deliveryFrom || '');
      setValue('deliveryTo', rawSh.d_delivery_to || rawSh.deliveryTo || '');
      setValue('remarks', rawSh.d_remarks || rawSh.remarks || '');
      setValue('comments', rawSh.comments || '');

      const vesselName = rawSh.d_mother_vessel || rawSh.s_mother_vessel || (typeof rawSh.s_mother_vessel_id === 'object' ? rawSh.s_mother_vessel_id?.forwarder_name : '') || (typeof rawSh.forwarder === 'object' ? rawSh.forwarder?.forwarder_name : '') || '';
      const vesselId = rawSh.s_mother_vessel_id?.id || rawSh.s_mother_vessel_id || rawSh.forwarder?.id || rawSh.forwarder || null;
      const vesselUrl = rawSh.forwarder_url || rawSh.d_forwarder_url || rawSh.s_mother_vessel_id?.tracking_url || rawSh.forwarder?.tracking_url || null;
      if (vesselName) setValue('motherVessel', vesselName);
      if (vesselId) {
        setSelectedMotherVesselObj({ id: vesselId, forwarder_name: vesselName, tracking_url: vesselUrl });
      }

      const details = rawSh.TblMasterProductinTblDespatchdetailsStore || rawSh.despatch_details || rawSh.items || rawSh.details || [];
      if (Array.isArray(details) && details.length > 0) {
        const mappedItems = details.map((det: any, idx: number) => {
          const rawProdId = typeof det.dd_product_id === 'object' ? (det.dd_product_id?.id || det.dd_product_id?.product_id) : (det.dd_product_id || det.dd_pid || det.articleNo || det.product_id);
          const prodStr = String(rawProdId || '');
          const prodObj = fullProducts.find((p: any) => String(p.id) === prodStr || String(p.product_id) === prodStr || String(p.p_id) === prodStr || p.p_code === prodStr || p.p_name === prodStr);
          const uomVal = det.dd_uom || det.uom || resolveUomString(null, prodObj) || 'PCS';
          const ordQty = Number(det.dd_order_quantity ?? det.orderQuantity ?? 0);
          const shipQty = Number(det.dd_despatch_quantity ?? det.shipmentQuantity ?? 0);
          const availStock = Number(det.availableStock ?? prodObj?.p_current_stock ?? prodObj?.current_stock ?? shipQty);

          return {
            id: det.id ? Number(det.id) : undefined,
            orderDetailId: det.dd_order_detail_id ? Number(det.dd_order_detail_id) : (det.orderDetailId ? Number(det.orderDetailId) : idx + 1),
            orderCode: det.dd_order_code || det.orderCode || det.order_code || rawSh.order_code || '',
            articleNo: prodObj ? String(prodObj.id) : prodStr,
            productName: det.productName || det.dd_description || prodObj?.p_description || prodObj?.p_name || '',
            uom: det.dd_uom || det.uom || prodObj?.p_uom?.name || 'PCS',
            orderQuantity: Number(det.dd_order_quantity || det.orderQuantity || 0),
            pendingQuantity: Number(det.pendingQuantity || 0),
            availableStock: Number(det.availableStock || 0),
            shipmentQuantity: Number(det.dd_despatch_quantity || det.shipmentQuantity || 0),
            specification: parseOrderSpecs(det)
          };
        });
        setValue('items', mappedItems);
      }
    }
  }
}, [shipmentRes, isEdit, setValue, fullProducts]);

const updateMutation = useMutation({
  mutationFn: (payload: any) => storeShipmentService.update(id!, payload),
  onSuccess: () => {
    toast.success('Shipment updated successfully!');
    queryClient.invalidateQueries({ queryKey: ['storeShipments'] });
    navigate('/store/shipment');
  },
  onError: () => toast.error('Failed to update shipment'),
  onSettled: () => setIsSubmitting(false)
});

const createMutation = useMutation({
  mutationFn: async (payload: any) => {
    const { _targetScheduleId, ...despatchPayload } = payload;
    const res: any = await storeShipmentService.create(despatchPayload);
    const createdObj = res?.data !== undefined ? res.data : res;
    const createdId = createdObj?.id || createdObj?.d_id || res?.id;
    if (createdId && pendingAttachments.length > 0) {
      await mediaService.uploadPendingAttachments('store_shipment', createdId, pendingAttachments);
    }
    return res;
  },
  onSuccess: (res: any) => {
    toast.success('Shipment created successfully!');
    queryClient.invalidateQueries({ queryKey: ['storeShipments'] });
    queryClient.invalidateQueries({ queryKey: ['storeSchedules'] });
    const createdObj = res?.data !== undefined ? res.data : res;
    const createdId = createdObj?.id || createdObj?.d_id || res?.id;
    if (createdId) {
      navigate(`/store/shipment/overview/${createdId}`);
    } else if (scheduleIdParam) {
      navigate('/store/schedule');
    } else {
      navigate('/store/shipment');
    }
  },
  onError: () => toast.error('Failed to create shipment'),
  onSettled: () => setIsSubmitting(false)
});

const onSubmit = async (data: FormValues) => {
  setIsSubmitting(true);
  try {
    if (!data.items || data.items.length === 0) {
      toast.error('Please add at least one line item to despatch');
      setIsSubmitting(false);
      return;
    }
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const rowErr = getRowError(item);
      if (rowErr) {
        toast.error(`Row ${i + 1} (${item.productName || 'Item'}): ${rowErr}`);
        setIsSubmitting(false);
        return;
      }
    }

    // Validate supplier specifications are compulsory
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const prodName = item.productName || `Item #${i + 1}`;
      const specs = item.specification || [];

      for (let sIdx = 0; sIdx < specs.length; sIdx++) {
        const spec = specs[sIdx];
        if (!spec.supplierSpec || String(spec.supplierSpec).trim() === '') {
          toast.error(`Item "${prodName}": Supplier specification is compulsory for "${spec.name}".`);
          setActiveSpecIndex(i);
          setSpecModalOpen(true);
          setIsSubmitting(false);
          return;
        }
      }
    }

    const currentUserId = getLoggedInUserId();
    const resolvedCreatedBy = resolveCreatedBy(isEdit ? initialValuesRef.current?.created_by : undefined, currentUserId);
    const resolvedLastUpdatedBy = currentUserId && currentUserId > 1 ? currentUserId : undefined;
    const selectedSchedule = schedules.find((s: any) => String(s.id) === String(data.scheduleCode));
    const scheduleCodeStr = selectedSchedule?.sh_code || selectedSchedule?.schedule_code || selectedSchedule?.shipmentCode || '';

    const toValidId = (val: any) => {
      if (val === null || val === undefined) return null;
      const str = String(val).trim();
      if (!str || str === 'undefined' || str === 'null' || str === '0') return null;
      const num = Number(str);
      return (!isNaN(num) && num > 0) ? num : null;
    };

    // Resolve order ID
    const orderIdVal: number | null = toValidId(data.orderCode);

    // Resolve customer ID
    let customerIdVal: number | null = toValidId(data.customerName);
    if (!customerIdVal && customerOptions.length > 0) {
      customerIdVal = toValidId(customerOptions[0].value);
    }

    // Resolve store ID — must be a valid integer for d_store_id
    const initial = initialValuesRef.current || {};
    const resolveStoreId = (val: any): number => {
      if (val === null || val === undefined) return 0;
      if (typeof val === 'object' && val !== null) {
        const objId = Number(val.id ?? val.sm_id ?? val.store_id);
        if (!isNaN(objId) && objId > 0) return objId;
      }
      const str = String(val).trim();
      if (!str || str === 'undefined' || str === 'null' || str === '0') return 0;
      const num = parseInt(str, 10);
      if (!isNaN(num) && num > 0) return num;

      const matched = stores.find((s: any) =>
        String(s.id || s.sm_id) === str ||
        s.sm_code === str ||
        s.sm_name === str ||
        s.name === str
      );
      if (matched) {
        const matchedId = Number(matched.id || matched.sm_id);
        if (!isNaN(matchedId) && matchedId > 0) return matchedId;
      }
      return 0;
    };

    let storeIdVal: number = resolveStoreId(data.d_store_id) || resolveStoreId(data.storeName) || resolveStoreId(initial.d_store_id) || resolveStoreId(initial.store_id);
    if (storeIdVal <= 0 && stores.length > 0) {
      storeIdVal = Number(stores[0].id || stores[0].sm_id) || 1;
    }
    if (storeIdVal <= 0) storeIdVal = 1;
    // storeId resolved
    // storeIdVal resolved above

    // Resolve sales person
    let salesPersonVal: number | null = toValidId(data.salesPerson);

    // Resolve schedule IDs — scheduleCode may be an array or string
    const scheduleIds = Array.isArray(data.scheduleCode)
      ? data.scheduleCode.map(s => parseInt(s, 10)).filter(n => !isNaN(n) && n > 0)
      : data.scheduleCode ? [parseInt(String(data.scheduleCode), 10)].filter(n => !isNaN(n) && n > 0) : [];
    const scheduleIdVal: number | null = scheduleIds.length > 0 ? scheduleIds[0] : null;

    // Construct child array dynamically matching exact backend specification
    const childArray = data.items.map((item) => {
      const prodObj = fullProducts.find((p: any) =>
        String(p.id) === String(item.articleNo) ||
        String(p.product_id) === String(item.articleNo) ||
        p.p_code === item.articleNo ||
        p.p_article_no === item.articleNo ||
        p.p_name === item.articleNo ||
        (item.productName && (p.p_name === item.productName || p.pm_product_name === item.productName))
      );
      const rawId = prodObj?.id ?? prodObj?.product_id ?? item.articleNo;
      const prodIdNum = Number(rawId);
      const cleanUom = resolveUomString(item.uom, prodObj) || item.uom || 'PCS';
      const orderDetailIdNum = item.orderDetailId ? Number(item.orderDetailId) : null;

      const childObj: any = {
        dd_product_id: isNaN(prodIdNum) ? 1 : prodIdNum,
        dd_order_id: orderIdVal,
        dd_order_code: item.orderCode || (orderIdVal ? `ORD-${orderIdVal}` : ''),
        dd_order_detail_id: orderDetailIdNum,
        dd_uom: cleanUom,
        dd_order_quantity: Number(item.orderQuantity || 0),
        dd_despatch_quantity: Number(item.shipmentQuantity ?? 0),
        qs_standard: null,
      };

      if (isEdit) {
        // In edit mode: preserve existing child detail ID, or null for newly added item
        childObj.id = item.id ? Number(item.id) : null;
      }

      return childObj;
    });

    if (isEdit) {
      const putPayload = {
        id: Number(id) || initial.id,
        com_key: initial.com_key ?? 1,
        d_code: initial.d_code || data.shipmentCode || '',
        d_despatch_date: format(data.shipmentDate, 'yyyy-MM-dd'),
        d_customer_id: customerIdVal,
        d_store_id: storeIdVal,
        d_order_id: orderIdVal,
        d_supplier_schedule_id: null,
        d_sales_person: salesPersonVal,
        d_mode_of_transport: data.modeOfTransport || initial.d_mode_of_transport || '',
        d_vechile_no: data.vehicleNo || initial.d_vechile_no || '',
        d_transporter_name: data.transporterName || initial.d_transporter_name || '',
        d_delivery_from: data.deliveryFrom || initial.d_delivery_from || '',
        d_delivery_to: data.deliveryTo || initial.d_delivery_to || '',
        d_remarks: data.remarks || initial.d_remarks || '',
        comments: data.comments ?? initial.comments ?? '',
        approvalflow: initial.approvalflow ?? false,
        approvalstatus: 'PENDING',
        d_status: initial.d_status ?? 1,
        is_invoice: initial.is_invoice ?? false,
        forwarder: selectedMotherVesselObj?.id || initial.forwarder || null,
        forwarder_url: selectedMotherVesselObj?.tracking_url || initial.forwarder_url || '',
        s_mother_vessel_id: selectedMotherVesselObj?.id || initial.s_mother_vessel_id || null,
        testreport: Array.isArray(initial.testreport) ? initial.testreport : [],
        shipment_document: Array.isArray(initial.shipment_document) ? initial.shipment_document : [],
        TblMasterProductinTblDespatchdetailsStore: data.items.map((item, index) => {
          const prodObj = fullProducts.find((p: any) => String(p.id) === String(item.articleNo) || String(p.product_id) === String(item.articleNo) || p.p_code === item.articleNo || p.p_article_no === item.articleNo || p.p_name === item.articleNo || (item.productName && (p.p_name === item.productName || p.pm_product_name === item.productName)));
          const rawId = prodObj?.id ?? prodObj?.product_id ?? prodObj?.p_id ?? item.articleNo;
          const prodIdNum = Number(rawId);
          let cleanUom = item.uom || prodObj?.p_uom?.name || 'PCS';
          if (!isNaN(Number(cleanUom))) {
            cleanUom = prodObj?.p_uom?.name || 'PCS';
          }
          const origDetail = Array.isArray(initial.TblMasterProductinTblDespatchdetailsStore) ? initial.TblMasterProductinTblDespatchdetailsStore[index] : null;

          return {
            ...(item.id ? { id: item.id } : (origDetail?.id ? { id: origDetail.id } : {})),
            qs_standard: item.specification && item.specification.length > 0 ? {
              qs_standard: JSON.stringify(item.specification),
              standard_type: "Supplier"
            } : (origDetail?.qs_standard || undefined),
            dd_uom: String(cleanUom),
            dd_order_quantity: String(item.orderQuantity || 0),
            dd_despatch_quantity: String(item.shipmentQuantity || 1),
            dd_order_code: item.orderCode || scheduleCodeStr || '',
            dd_order_detail_id: String(item.orderDetailId || item.id || origDetail?.dd_order_detail_id || 0),
            dd_pid: Number(id) || initial.id || 0,
            dd_product_id: isNaN(prodIdNum) ? 1 : prodIdNum,
            dd_order_id: orderIdVal || 0
          };
        })
      };

      updateMutation.mutate(putPayload);
      return;
    }

    // CREATE mode POST payload
    const postPayload = {
      com_key: 1,
      d_despatch_date: format(data.shipmentDate, 'yyyy-MM-dd'),
      d_customer_id: customerIdVal,
      d_store_id: storeIdVal,
      d_order_id: orderIdVal,
      d_supplier_schedule_id: null,
      d_sales_person: salesPersonVal,
      d_mode_of_transport: data.modeOfTransport || '',
      d_vechile_no: data.vehicleNo || '',
      d_transporter_name: data.transporterName || '',
      d_delivery_from: data.deliveryFrom || '',
      d_delivery_to: data.deliveryTo || '',
      d_remarks: data.remarks || '',
      comments: data.comments || '',
      approvalflow: false,
      approvalstatus: 'PENDING',
      d_status: 1,
      is_invoice: false,
      forwarder: selectedMotherVesselObj?.id || null,
      forwarder_url: selectedMotherVesselObj?.tracking_url || '',
      s_mother_vessel_id: selectedMotherVesselObj?.id || null,
      ...(resolvedCreatedBy ? { created_by: resolvedCreatedBy } : {}),
      ...(resolvedLastUpdatedBy ? { last_updated_by: resolvedLastUpdatedBy } : {}),
      TblMasterProductinTblDespatchdetailsStore: data.items.map(item => {
        const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || String(p.product_id) === item.articleNo || String(p.p_id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
        const rawId = prodObj?.product_id ?? prodObj?.p_id ?? prodObj?.id ?? item.articleNo;
        const prodIdNum = Number(rawId);
        let cleanUom = item.uom || prodObj?.p_uom?.name || 'PCS';
        if (!isNaN(Number(cleanUom))) {
          cleanUom = prodObj?.p_uom?.name || 'PCS';
        }
        return {
          qs_standard: item.specification && item.specification.length > 0 ? {
            qs_standard: JSON.stringify(item.specification),
            standard_type: "Supplier"
          } : undefined,
          dd_pid: 0,
          dd_uom: String(cleanUom),
          dd_order_quantity: String(item.orderQuantity || 0),
          dd_despatch_quantity: String(item.shipmentQuantity || 1),
          dd_order_code: item.orderCode || scheduleCodeStr || '',
          dd_order_detail_id: String(item.orderDetailId || item.id || 0),
          dd_product_id: isNaN(prodIdNum) ? 1 : prodIdNum,
          dd_order_id: orderIdVal || scheduleIdVal || 0
        };
      })
    };

    createMutation.mutate(postPayload);
  } catch (error) {
    setIsSubmitting(false);
    toast.error('Failed to submit shipment');
  }
};

const selectedDate = watch('shipmentDate');

return (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
  >
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/shipment">Shipments</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Shipment</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
            <Truck className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Shipment' : 'Create Shipment'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/store/shipment')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || loadingStock || hasStockErrors}
            className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider disabled:opacity-50"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting || loadingStock ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {loadingStock ? 'Checking Stock...' : (isEdit ? 'Save Changes' : 'Save Shipment')}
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
            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Shipment Code <span className="text-rose-500">*</span></Label>
              <Input
                {...register('shipmentCode')}
                className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                readOnly
                disabled
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Shipment Date <span className="text-rose-500">*</span></Label>
              <Popover>
                <PopoverTrigger
                  render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                  }
                >
                  {selectedDate ? format(selectedDate, "dd-MM-yyyy") : "Pick date"}
                  <CalendarIcon className="h-4 w-4 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => date && setValue('shipmentDate', date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer Name <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={companyOptions}
                value={watch('customerName')}
                onChange={(val) => handleCustomerChange(val)}
                placeholder="Select Customer"
              />
              {errors.customerName && <p className="text-[11px] text-rose-500 mt-1">{errors.customerName.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Store / Warehouse <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={storeOptions}
                value={String(watch('d_store_id') || watch('storeName') || '')}
                onChange={(val) => {
                  setValue('d_store_id', String(val), { shouldValidate: true });
                  setValue('storeName', String(val), { shouldValidate: true });
                  const selectedStore = stores.find((s: any) => String(s.id || s.sm_id) === String(val));
                  if (selectedStore && !watch('deliveryFrom')) {
                    const origin = selectedStore.sm_city || selectedStore.sm_name || selectedStore.sm_addressline1 || selectedStore.name || '';
                    if (origin) setValue('deliveryFrom', String(origin));
                  }
                  const currentOrderId = watch('orderCode');
                  if (currentOrderId) {
                    fetchAvailableStock(currentOrderId, String(val), true);
                  }
                }}
                placeholder="Select Store / Warehouse"
              />
              {(errors.d_store_id || errors.storeName) && (
                <p className="text-[11px] text-rose-500 mt-1">
                  {errors.d_store_id?.message || errors.storeName?.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-left">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Order Reference</Label>
                {isLoadingOrders && (
                  <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading orders...</span>
                )}
              </div>
              <CustomSearchSelect
                options={orderOptions}
                value={watch('orderCode')}
                onChange={(val) => handleOrderChange(val)}
                placeholder={
                  !watchedCustomer
                    ? "Select customer first"
                    : isLoadingOrders
                      ? "Loading customer orders..."
                      : orderOptions.length === 0
                        ? "No orders found for customer"
                        : "Select Order Reference"
                }
                disabled={!watchedCustomer || isLoadingOrders}
              />
              {errors.orderCode && <p className="text-[11px] text-rose-500 mt-1">{errors.orderCode.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Schedule Reference</Label>
                {isLoadingSchedules && (
                  <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading schedules...</span>
                )}
              </div>
              <CustomSearchSelect
                options={scheduleOptions}
                value={Array.isArray(watchedScheduleCode) ? (watchedScheduleCode[0] || '') : String(watchedScheduleCode || '')}
                onChange={(val) => handleScheduleChange(val)}
                placeholder={
                  !watchedOrderCode
                    ? "Select order first"
                    : isLoadingSchedules
                      ? "Loading schedules..."
                      : scheduleOptions.length === 0
                        ? "No schedules found for order"
                        : "Select Schedule Reference"
                }
                disabled={!watchedOrderCode || isLoadingSchedules}
              />
              {errors.scheduleCode && <p className="text-[11px] text-rose-500 mt-1">{errors.scheduleCode.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Sales Person <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={salesPersonOptions}
                value={watch('salesPerson')}
                onChange={(val) => setValue('salesPerson' as any, val)}
                placeholder="Select Sales Representative"
              />
              {errors.salesPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.salesPerson.message}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transport & Logistics Card */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
        <CardHeader className="py-3.5 border-b border-slate-100 px-6">
          <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
            <Truck className="h-5 w-5" style={{ color: primaryColor }} /> Transport & Logistics Details
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Mode of Transport <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={transportModeOptions}
                value={String(watch('modeOfTransport') || '')}
                onChange={(val) => setValue('modeOfTransport' as any, val)}
                placeholder="Select Transport Mode"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Vehicle / Flight No</Label>
              <Input
                {...register('vehicleNo')}
                className="h-9 bg-white border-slate-200 text-xs font-medium"
                placeholder="E.g. MH-12-AB-1234"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Transporter Name</Label>
              <Input
                {...register('transporterName')}
                className="h-9 bg-white border-slate-200 text-xs font-medium"
                placeholder="Carrier / Transporter agency"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Mother Vessel / Carrier</Label>
              <CustomSearchSelect
                options={motherVesselOptions}
                value={watch('motherVessel') || ''}
                onChange={(val) => {
                  setValue('motherVessel' as any, val);
                  const match = motherVesselOptions.find((o: any) => o.value === val || String(o.id) === String(val));
                  setSelectedMotherVesselObj(match || null);
                  if (match && !watch('transporterName')) {
                    setValue('transporterName', match.label);
                  }
                }}
                placeholder={isLoadingMotherVessels ? "Loading vessels..." : "Select Mother Vessel..."}
                allowCustom={true}
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Delivery From</Label>
              <Input
                {...register('deliveryFrom')}
                className="h-9 bg-white border-slate-200 text-xs font-medium"
                placeholder="Origin location"
              />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Delivery To</Label>
              <Input
                {...register('deliveryTo')}
                className="h-9 bg-white border-slate-200 text-xs font-medium"
                placeholder="Destination location"
              />
            </div>

            <div className="space-y-1.5 text-left lg:col-span-3">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Remarks</Label>
              <Input
                {...register('remarks')}
                className="h-9 bg-white border-slate-200 text-xs font-medium"
                placeholder="Enter remarks or dispatch instructions"
              />
            </div>

            <div className="space-y-1.5 text-left lg:col-span-3">
              <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Comments</Label>
              <textarea
                {...register('comments')}
                rows={2}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium shadow-none focus:outline-none focus:ring-2 focus:ring-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                placeholder="Enter comments to show on shipment documents..."
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Shipment Details Table Card */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
        <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Shipment Details
            </CardTitle>
            {loadingStock && (
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full animate-pulse">
                <div className="h-3.5 w-3.5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                Fetching physical available stock...
              </div>
            )}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const ordId = watch('orderCode');
              const ordCodeStr = ordId ? (orderOptions.find(o => o.value === String(ordId))?.label || `ORD-${ordId}`) : '';
              append({
                id: undefined,
                orderDetailId: undefined,
                orderCode: ordCodeStr,
                articleNo: '',
                productName: '',
                productCode: '',
                uom: 'PCS',
                orderQuantity: 0,
                pendingQuantity: 0,
                availableStock: 0,
                available_stock: 0,
                shipmentQuantity: 1,
              });
            }}
            className="h-8 gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto w-full">
            <Table className="min-w-[1100px]">
              <TableHeader>
                <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                  <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                  <TableHead className="w-36 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Order Code</TableHead>
                  <TableHead className="w-[300px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                  <TableHead className="w-20 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                  <TableHead className="w-28 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Order Qty</TableHead>
                  <TableHead className="w-28 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Pending Qty</TableHead>
                  <TableHead className="w-28 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Available Stock</TableHead>
                  <TableHead className="w-28 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Specs</TableHead>
                  <TableHead className="w-36 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Shipment Qty <span className="text-rose-500">*</span></TableHead>
                  <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingStock && fields.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-slate-500 bg-slate-50/40">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-6 w-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-semibold text-slate-600">Loading available physical stock for selected order & warehouse...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {!loadingStock && fields.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-slate-400 bg-slate-50/20">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <Package className="h-7 w-7 text-slate-300" />
                        <p className="text-xs font-semibold text-slate-500">No shipment items</p>
                        <p className="text-[11px] text-slate-400">Select an Order Reference or Schedule Reference to populate items.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
                {fields.map((field, index) => {
                  const rowItem = watchedItems[index] || field;
                  const availStock = Number(
                    rowItem.available_stock !== undefined && rowItem.available_stock !== null
                      ? rowItem.available_stock
                      : (rowItem.availableStock ?? 0)
                  );
                  const rowError = getRowError(rowItem);

                  return (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.orderCode`)}
                          value={rowItem.orderCode || ''}
                          className="h-9 bg-slate-50 border-slate-200 text-xs font-mono font-bold text-slate-700"
                          placeholder="—"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3 w-[300px] max-w-[300px]">
                        <input type="hidden" {...register(`items.${index}.articleNo`)} />
                        <input type="hidden" {...register(`items.${index}.productName`)} />
                        <input type="hidden" {...register(`items.${index}.productCode`)} />
                        <input type="hidden" {...register(`items.${index}.orderDetailId`)} />
                        {rowItem.productName || rowItem.articleNo ? (
                          <div className="flex flex-col text-left py-1">
                            <span className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate" title={rowItem.productName}>
                              {rowItem.productName || 'Product'}
                            </span>
                            {rowItem.productCode && (
                              <span className="font-mono text-[10px] text-slate-500 font-semibold">
                                {rowItem.productCode}
                              </span>
                            )}
                          </div>
                        ) : (
                          <CustomSearchSelect
                            options={productOptions}
                            value={watch(`items.${index}.articleNo`)}
                            onChange={(val) => {
                              const prod = fullProducts.find((p: any) => String(p.id) === val);
                              if (prod) {
                                setValue(`items.${index}.articleNo` as any, String(prod.id));
                                setValue(`items.${index}.productName` as any, prod.p_description || prod.p_name || '');
                                setValue(`items.${index}.productCode` as any, prod.p_code || prod.p_article_no || '');
                                setValue(`items.${index}.uom` as any, resolveUomString(null, prod));
                                const stockItem = availableStockList.find((s: any) =>
                                  s.product_id && Number(s.product_id) === Number(prod.id)
                                );
                                const stock = stockItem
                                  ? Number(
                                    stockItem.available_stock !== undefined && stockItem.available_stock !== null
                                      ? stockItem.available_stock
                                      : (stockItem.available_to_ship ?? 0)
                                  )
                                  : Number(prod.p_current_stock || prod.current_stock || prod.stock || 0);
                                setValue(`items.${index}.availableStock` as any, stock);
                                setValue(`items.${index}.available_stock` as any, stock);
                                setValue(`items.${index}.canShip` as any, true);
                                const currentOrdQty = watch(`items.${index}.orderQuantity`);
                                if (!currentOrdQty || currentOrdQty === 0) {
                                  setValue(`items.${index}.orderQuantity` as any, 0);
                                  setValue(`items.${index}.pendingQuantity` as any, 0);
                                  setValue(`items.${index}.shipmentQuantity` as any, 0);
                                }
                              }
                            }}
                            placeholder="Select Product"
                          />
                        )}
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold font-mono text-center"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          readOnly
                          {...register(`items.${index}.orderQuantity`, { valueAsNumber: true })}
                          className="h-9 text-right bg-slate-50 border-slate-200 font-bold text-xs font-mono text-slate-700"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          readOnly
                          {...register(`items.${index}.pendingQuantity`, { valueAsNumber: true })}
                          className="h-9 text-right bg-slate-50 border-slate-200 font-bold text-xs font-mono text-indigo-700"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          readOnly
                          {...register(`items.${index}.availableStock`, { valueAsNumber: true })}
                          className={cn(
                            "h-9 text-right border-slate-200 font-bold text-xs font-mono",
                            availStock <= 0 ? "bg-rose-50 text-rose-600 border-rose-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          )}
                        />
                      </TableCell>
                      <TableCell className="text-center p-3">
                        {getSpecsButton(index)}
                      </TableCell>
                      <TableCell className="p-3">
                        <div className="space-y-1">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.shipmentQuantity`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Number(e.target.value);
                                if (val < 0) {
                                  setValue(`items.${index}.shipmentQuantity` as any, 0);
                                }
                              }
                            })}
                            className={cn(
                              "h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono",
                              rowError && "border-rose-500 focus-visible:ring-rose-500 text-rose-600"
                            )}
                          />
                          {rowError && (
                            <p className="text-[10px] font-semibold text-rose-500 text-right leading-tight">
                              {rowError}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors"
                          onClick={() => remove(index)}
                          title="Exclude item from shipment"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <EntityAttachments
        entityType="store_shipment"
        entityId={isEdit ? id : undefined}
        pendingFiles={pendingAttachments}
        onPendingFilesChange={setPendingAttachments}
        title="Shipment Attachments"
      />
    </form>

    {/* Supplier Specifications Dialog */}
    <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-xl border border-slate-200 shadow-2xl bg-white">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-800">Supplier Specifications</h3>
                <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Compulsory *
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeSpecIndex !== null && (() => {
                  const rowItem = watchedItems[activeSpecIndex];
                  return rowItem?.productName || rowItem?.productCode || 'Product Item';
                })()}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addParameter}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium h-8 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 mr-1 text-slate-500" />
            Add Parameter
          </Button>
        </div>

        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
          <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-lg text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-900">Supplier specifications are compulsory at shipment stage.</p>
              <p className="text-amber-700 mt-0.5">Customer specifications from the order are shown for reference. Enter the actual supplier specification for every parameter before saving the shipment.</p>
            </div>
          </div>

          {activeSpecIndex !== null && (() => {
            const currentSpecs = watch(`items.${activeSpecIndex}.specification`) || [];

            if (currentSpecs.length === 0) {
              return (
                <div className="py-12 px-4 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Settings className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No specifications defined for this product</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 mb-4 leading-relaxed">
                    Click below to add a specification parameter and provide the required supplier specifications.
                  </p>
                  <Button
                    type="button"
                    onClick={addParameter}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-4 rounded-lg shadow-sm"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add Parameter
                  </Button>
                </div>
              );
            }

            return (
              <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="w-[220px] font-semibold text-slate-700">Parameter Name</TableHead>
                      <TableHead className="w-[260px] font-semibold text-slate-700">Customer Spec (Order Reference)</TableHead>
                      <TableHead className="font-semibold text-slate-700">Supplier Spec (Actual) <span className="text-red-500">*</span></TableHead>
                      <TableHead className="w-16 text-center font-semibold text-slate-700">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {currentSpecs.map((field: any, idx: number) => {
                      const suppVal = watch(`items.${activeSpecIndex}.specification.${idx}.supplierSpec`);
                      const isMissing = !suppVal || String(suppVal).trim() === '';
                      return (
                        <TableRow key={idx} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <TableCell className="p-3 align-top font-semibold text-slate-700">
                            <Input
                              {...register(`items.${activeSpecIndex}.specification.${idx}.name` as const)}
                              className="h-9 font-semibold text-slate-700 border-slate-200 shadow-none focus-visible:ring-indigo-500/50"
                              placeholder="Parameter Name"
                            />
                          </TableCell>
                          <TableCell className="p-3 align-top">
                            <Input
                              {...register(`items.${activeSpecIndex}.specification.${idx}.customerSpec` as const)}
                              readOnly
                              className="h-9 bg-slate-50 border-slate-200 text-slate-600 shadow-none cursor-default font-medium"
                              placeholder="Customer Spec"
                            />
                          </TableCell>
                          <TableCell className="p-3 align-top">
                            <div className="space-y-1">
                              <Input
                                {...register(`items.${activeSpecIndex}.specification.${idx}.supplierSpec` as const)}
                                className={cn(
                                  "h-9 border-slate-200 shadow-none focus-visible:ring-indigo-500/50",
                                  isMissing && "border-amber-400 bg-amber-50/20 focus-visible:ring-amber-500"
                                )}
                                placeholder="Enter actual supplier spec (Required)"
                              />
                              {isMissing && (
                                <p className="text-[11px] text-amber-600 font-medium">Supplier spec is compulsory</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="p-3 align-middle text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeParameter(idx)}
                              className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            );
          })()}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            {activeSpecIndex !== null && (() => {
              const specs = watch(`items.${activeSpecIndex}.specification`) || [];
              const filled = specs.filter((s: any) => String(s.supplierSpec || '').trim() !== '').length;
              return (
                <span>
                  Supplier Specs Completed: <strong className={filled === specs.length && specs.length > 0 ? "text-emerald-600" : "text-amber-600"}>{filled} of {specs.length}</strong> parameters
                </span>
              );
            })()}
          </div>
          <Button
            type="button"
            onClick={() => {
              if (activeSpecIndex !== null) {
                const specs = watch(`items.${activeSpecIndex}.specification`) || [];
                const missing = specs.some((s: any) => !s.supplierSpec || String(s.supplierSpec).trim() === '');
                if (missing) {
                  toast.warning('Supplier specifications are compulsory for all parameters before saving shipment.');
                }
              }
              setSpecModalOpen(false);
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm px-5 h-9 text-xs font-semibold"
          >
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  </motion.div>
);
}
