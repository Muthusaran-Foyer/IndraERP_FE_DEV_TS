import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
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
  FileText,
  Building2,
  AlertCircle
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { validateCatalogExpirationSync, validateCatalogById } from "@/utils/catalogValidation";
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
import { storePurchaseOrderService, storeOrderService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { companyMasterService } from '@/services/config/companyMasterService';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

const orderSchema = z.object({
  poCode: z.string().optional(),
  poDate: z.date({ message: "PO Date is required" }),
  catalogSelection: z.string().min(1, 'Catalog Selection is required'),
  poType: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  paymentTerms: z.string().min(1, 'Payment Terms is required'),
  supplierName: z.string().min(1, 'Supplier is required'),
  supplierAddress: z.string().optional(),
  scNo: z.string().optional(),
  scDate: z.date().optional().nullable(),
  storeName: z.string().min(1, 'Store is required'),
  specialInstruction: z.string().optional(),
  termsAndConditions: z.string().optional(),
  deliveryDate: z.date({ message: "Delivery Date is required" }),

  // Extra existing fields (retained as requested)
  orderReference: z.string().optional(),
  deliveryTerms: z.string().optional(),
  remarks: z.string().optional(),

  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Product / Article is required'),
    uom: z.string().optional(),
    description: z.string().optional(),
    quantity: z.number({ message: 'Quantity is required and must be at least 1' }).min(1, 'Quantity is required and must be at least 1'),
    price: z.number().min(0, 'Price is required'),
    designDetail: z.string().optional(),
    orderDetailId: z.any().optional()
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof orderSchema>;

export default function StorePurchaseOrderCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFullyShippedPO, setIsFullyShippedPO] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const { data: dropdownsData } = useDropdownsQuery();
  const [storeOrders, setStoreOrders] = useState<any[]>([]);

  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [pendingSubmitData, setPendingSubmitData] = useState<FormValues | null>(null);

  // 1. Catalogues Dropdown (api/agencyapp/dropdown/product-catalogue/)
  const { data: directCatRes } = useQuery({
    queryKey: ['productCatalogueDropdown'],
    queryFn: () => dropdownService.getCatalogues(),
    enabled: !dropdownsData?.catRes,
  });

  const catalogues = useMemo(() => {
    const catRes = dropdownsData?.catRes || directCatRes;
    const catData = Array.isArray(catRes) ? catRes : (catRes?.data || catRes?.results || []);
    return catData.map((item: any) => ({
      label: item.pc_name || item.catalog_name || item.name || item.label || String(item.id),
      value: String(item.id),
      raw: item
    }));
  }, [dropdownsData?.catRes, directCatRes]);

  // 2. Stores Dropdown (api/configapp/tblstoremaster/dropdown/)
  const { data: storeMasterData } = useQuery({
    queryKey: ['storeMasterDropdown'],
    queryFn: () => dropdownService.getStores(),
  });

  const storeOptions = useMemo(() => {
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

  // 3. Suppliers dropdown from /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['agencySupplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  const companies = useMemo(() => {
    const rawData =
      supplierDropdownRes?.data?.results ||
      supplierDropdownRes?.data ||
      supplierDropdownRes?.results ||
      supplierDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];

    if (list.length === 0) {
      const compRes = dropdownsData?.compRes;
      const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
      return compData.map((item: any) => ({
        label: item.com_name || item.name || item.company_name || String(item.id),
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
  }, [supplierDropdownRes, dropdownsData?.compRes]);

  // 4. Products & UOMs
  const fullProducts = useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: `${item.p_article_no || item.p_code || ''}-${item.p_name || item.name || String(item.id)}`.replace(/^-/, ''),
      value: String(item.id)
    }));
  }, [fullProducts]);

  const uoms = useMemo(() => {
    const uomRes = dropdownsData?.uomRes;
    return Array.isArray(uomRes) ? uomRes : (uomRes?.data || uomRes?.results || []);
  }, [dropdownsData?.uomRes]);

  const resolveUomName = useCallback((uomVal: any, prodObj?: any): string => {
    if (!uomVal && !prodObj) return '';
    if (typeof uomVal === 'object' && uomVal !== null) {
      const name = uomVal.uom_name || uomVal.name || uomVal.label || uomVal.code;
      if (name) return String(name);
      if (uomVal.id) {
        const found = uoms.find((u: any) => String(u.id) === String(uomVal.id));
        if (found) return String(found.uom_name || found.name || found.code || '');
      }
    }
    if (typeof uomVal === 'string' && uomVal.trim() !== '') {
      const foundById = uoms.find((u: any) => String(u.id) === uomVal.trim());
      if (foundById) return String(foundById.uom_name || foundById.name || foundById.code || '');
      const foundByName = uoms.find((u: any) => String(u.uom_name || u.name || u.code || '').toLowerCase() === uomVal.trim().toLowerCase());
      if (foundByName) return String(foundByName.uom_name || foundByName.name || foundByName.code || '');
      if (isNaN(Number(uomVal))) return uomVal;
    }
    if (typeof uomVal === 'number' && uomVal > 0) {
      const found = uoms.find((u: any) => Number(u.id) === uomVal);
      if (found) return String(found.uom_name || found.name || found.code || '');
    }
    if (prodObj) {
      if (prodObj.p_uom__uom_name) return String(prodObj.p_uom__uom_name);
      const rawPUom = prodObj.p_uom ?? prodObj.p_uom_id;
      if (rawPUom) {
        if (typeof rawPUom === 'object') {
          const name = rawPUom.uom_name || rawPUom.name || rawPUom.code;
          if (name) return String(name);
          if (rawPUom.id) {
            const found = uoms.find((u: any) => String(u.id) === String(rawPUom.id));
            if (found) return String(found.uom_name || found.name || found.code || '');
          }
        } else {
          const found = uoms.find((u: any) => String(u.id) === String(rawPUom));
          if (found) return String(found.uom_name || found.name || found.code || '');
          if (isNaN(Number(rawPUom))) return String(rawPUom);
        }
      }
      if (prodObj.p_packing_quantity_uom) {
        if (typeof prodObj.p_packing_quantity_uom === 'object') {
          return String(prodObj.p_packing_quantity_uom.uom_name || prodObj.p_packing_quantity_uom.name || '');
        }
        return String(prodObj.p_packing_quantity_uom);
      }
    }
    return '';
  }, [uoms]);

  // 5. Payment Terms
  const paymentTermsList = useMemo(() => {
    const ptRes = dropdownsData?.ptRes;
    const ptData = Array.isArray(ptRes) ? ptRes : ptRes?.data || [];
    return ptData.map((item: any) => ({
      label: item.pt_name || item.name || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.ptRes]);

  // 6. Currencies
  const currencies = useMemo(() => {
    const curRes = dropdownsData?.curRes;
    const curData = Array.isArray(curRes) ? curRes : curRes?.data || [];
    return curData.map((item: any) => ({
      label: item.currency_code || item.currency_name || item.cc_name || item.code || item.name || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.curRes]);

  // 7. Store Orders for Order Reference
  useEffect(() => {
    storeOrderService.getAll(1, { pageSize: 1000 }).then(res => {
      const results = res?.results || res?.data?.results || (Array.isArray(res) ? res : []);
      setStoreOrders(results);
    }).catch(console.error);
  }, []);

  const storeOrderOptions = useMemo(() => {
    return storeOrders.map((ord: any) => ({
      label: ord.so_code || String(ord.id),
      value: String(ord.id)
    }));
  }, [storeOrders]);

  const form = useForm<FormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      poCode: 'Auto-generated',
      poDate: new Date(),
      catalogSelection: '',
      poType: 'Store',
      currency: '',
      paymentTerms: '',
      supplierName: '',
      supplierAddress: '',
      scNo: '',
      scDate: null,
      storeName: '',
      specialInstruction: '',
      termsAndConditions: '',
      deliveryDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      orderReference: '',
      deliveryTerms: '',
      remarks: '',
      items: [{ articleNo: '', uom: '', description: '', quantity: '' as any, price: 0 }]
    }
  });

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (!item?.articleNo || String(item.articleNo).trim() === '') {
          toast.error(`Please select an article for row ${i + 1} before adding a new item`);
          return;
        }
        const qtyNum = parseFloat(String(item?.quantity ?? '0'));
        if (isNaN(qtyNum) || qtyNum <= 0) {
          toast.error(`Please enter a valid quantity for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    append({ articleNo: '', uom: '', description: '', quantity: '' as any, price: 0, designDetail: '', orderDetailId: null });
  };

  const watchedItems = useWatch({ control, name: 'items' }) || [];
  const watchedCurrency = useWatch({ control, name: 'currency' });

  const rowProductOptionsMap = useMemo(() => {
    return fields.map((_, index) => {
      const currentVal = String(watchedItems[index]?.articleNo || '').trim().toLowerCase();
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
  const selectedPoDate = watch('poDate');
  const selectedScDate = watch('scDate');
  const selectedDeliveryDate = watch('deliveryDate');

  const currencySymbol = useMemo(() => {
    if (!watchedCurrency) return '$';
    const found = currencies.find(c => String(c.value) === String(watchedCurrency) || String(c.label).toUpperCase() === String(watchedCurrency).toUpperCase());
    const code = (found ? found.label : String(watchedCurrency)).trim().toUpperCase();
    if (code === 'INR' || code === '₹' || code === '3') return '₹';
    if (code === 'EUR' || code === '€' || code === '2') return '€';
    if (code === 'GBP' || code === '£') return '£';
    if (code === 'USD' || code === '$' || code === '1') return '$';
    return found ? found.label : (code.length <= 4 ? code : '$');
  }, [watchedCurrency, currencies]);

  const validItems = useMemo(() => {
    return (watchedItems || []).filter((item: any) => item?.articleNo && String(item.articleNo).trim() !== '');
  }, [watchedItems]);

  const totalItemsCount = validItems.length;

  const totalQuantity = useMemo(() => {
    return validItems.reduce((sum: number, item: any) => {
      return sum + (Number(item?.quantity) || 0);
    }, 0);
  }, [validItems]);

  const grandTotal = useMemo(() => {
    return validItems.reduce((sum: number, item: any) => {
      const q = Number(item?.quantity) || 0;
      const p = Number(item?.price) || 0;
      return sum + (q * p);
    }, 0);
  }, [validItems]);

  // Set default currency when currencies are loaded
  useEffect(() => {
    if (!isEdit && currencies.length > 0 && !watch('currency')) {
      setValue('currency', currencies[0].value);
    }
  }, [currencies, isEdit, setValue, watch]);

  // Helper to fetch and populate Supplier Address
  const fetchAndSetSupplierAddress = async (supplierId: string | number) => {
    if (!supplierId) {
      setValue('supplierAddress', '');
      return;
    }
    try {
      // Check cached company list first
      const rawComp = (dropdownsData?.compRes || []).find((c: any) => String(c.id) === String(supplierId));
      if (rawComp) {
        const addr = [rawComp.com_street, rawComp.com_city, rawComp.com_state, rawComp.com_zip].filter(Boolean).join(', ') || rawComp.com_address || rawComp.address || '';
        if (addr) setValue('supplierAddress', addr);
      }

      // Fetch detailed company record
      const res = await companyMasterService.getCompanyById(supplierId);
      const data = res?.data || res;
      const compObj = Array.isArray(data) ? data[0] : (data?.results?.[0] || data);
      if (compObj) {
        const fullAddr = [compObj.com_street, compObj.com_city, compObj.com_state, compObj.com_zip].filter(Boolean).join(', ') || compObj.com_address || compObj.address || '';
        if (fullAddr) setValue('supplierAddress', fullAddr);
      }
    } catch (err) {
      console.warn("Failed to fetch supplier address", err);
    }
  };

  // Helper when Order Reference changes -> Prefetch supplier name and supplier address
  const handleOrderReferenceChange = async (val: string) => {
    setValue('orderReference', val);
    if (!val) return;

    try {
      let order = storeOrders.find((o: any) => String(o.id) === String(val) || o.so_code === val);
      if (!order || !order.agen_trad_po_idFROMTblMasterOrderStore) {
        const res = await storeOrderService.getById(val);
        order = res?.data || res;
      }

      if (order && !Array.isArray(order)) {
        // 1. Prefetch Supplier Name & Supplier Address
        const supVal = order.so_supplier_id?.id || order.so_supplier_id || order.supplier_id || order.so_supplier?.id || order.so_supplier;
        if (supVal) {
          setValue('supplierName', String(supVal), { shouldValidate: true });
          await fetchAndSetSupplierAddress(supVal);
        }

        // 2. Prefetch Catalog Selection if present
        const catVal = order.q_catalog_id?.id || order.q_catalog_id || order.so_catalog_id?.id || order.so_catalog_id;
        if (catVal) {
          setValue('catalogSelection', String(catVal), { shouldValidate: true });
        }

        // 3. Prefetch Currency if present
        const curVal = order.so_cus_currency?.id || order.so_cus_currency;
        if (curVal) {
          setValue('currency', String(curVal), { shouldValidate: true });
        }

        // 4. Prefetch Payment Terms if present
        const ptVal = order.so_cus_payment_term_id?.id || order.so_cus_payment_term_id;
        if (ptVal) {
          setValue('paymentTerms', String(ptVal), { shouldValidate: true });
        }

        // 5. Prefetch Delivery Terms if present
        if (order.so_cus_delivery_terms) {
          setValue('deliveryTerms', order.so_cus_delivery_terms);
        }

        // 6. Prefetch Items from Store Order (preserve exact Customer Order line-item sequence)
        const rawOrderItems = order.agen_trad_po_idFROMTblMasterOrderStore || order.items || [];
        const orderItems = [...rawOrderItems].sort((a: any, b: any) => {
          const aId = Number(a?.id) || 0;
          const bId = Number(b?.id) || 0;
          if (aId > 0 && bId > 0) return aId - bId;
          return 0;
        });
        if (orderItems.length > 0) {
          const mappedItems = orderItems.map((item: any) => {
            const prodId = String(item.product_id?.id || item.product_id || item.productShortName || '');
            const prodObj = fullProducts.find((p: any) => String(p.id) === prodId);
            const rawQty = item.quantity !== undefined && item.quantity !== null && item.quantity !== ''
              ? Number(item.quantity)
              : (item.od_quantity !== undefined && item.od_quantity !== null && item.od_quantity !== ''
                ? Number(item.od_quantity)
                : (item.qty !== undefined && item.qty !== null && item.qty !== '' ? Number(item.qty) : ('' as any)));
            return {
              articleNo: prodId,
              uom: resolveUomName(item.uom || item.pd_uom || item.uom_id, prodObj),
              description: item.order_description || item.description || prodObj?.p_description || '',
              quantity: rawQty,
              price: Number(item.price || item.selling_price || 0),
              designDetail: item.design_detail || item.design || '',
              orderDetailId: item.id || null
            };
          });
          setValue('items', mappedItems);
          toast.success(`Prefetched supplier and ${mappedItems.length} product(s) from Order ${order.so_code || val}`);
        } else {
          toast.success(`Prefetched supplier details from Order ${order.so_code || val}`);
        }
      }
    } catch (err) {
      console.error("Failed to prefetch from store order", err);
    }
  };

  // Query purchase order by ID when editing
  const { data: poRes, isLoading: isLoadingPO } = useQuery({
    queryKey: ['storePurchaseOrder', id],
    queryFn: () => storePurchaseOrderService.getById(id!),
    enabled: isEdit && fullProducts.length > 0,
  });

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (isEdit && poRes && !initialValuesRef.current) {
      const po = poRes?.data || poRes;
      const rawPo = Array.isArray(po) ? po[0] : po;
      if (rawPo) {
        initialValuesRef.current = rawPo;
        if (rawPo?.is_fully_shipped) {
          setIsFullyShippedPO(true);
        }
        setValue('poCode', rawPo.po_code || (rawPo.id ? `PO${String(rawPo.id).padStart(6, '0')}` : 'PO000001'));
        if (rawPo.po_date) setValue('poDate', new Date(rawPo.po_date));

        const catId = rawPo.q_catalog_id?.id || rawPo.q_catalog_id;
        if (catId) setValue('catalogSelection', String(catId));

        const supId = rawPo.po_supplierkey?.id || rawPo.po_supplierkey;
        if (supId) {
          setValue('supplierName', String(supId));
          if (rawPo.po_supplier_address) {
            setValue('supplierAddress', rawPo.po_supplier_address);
          } else {
            fetchAndSetSupplierAddress(supId);
          }
        }

        if (rawPo.po_currency_key) setValue('currency', String(rawPo.po_currency_key?.id || rawPo.po_currency_key || 'USD'));
        setValue('deliveryTerms', rawPo.po_delivery_terms || rawPo.po_shipping_address || '');
        if (rawPo.po_payment_terms) setValue('paymentTerms', String(rawPo.po_payment_terms?.id || rawPo.po_payment_terms));
        setValue('remarks', rawPo.po_remarks || '');
        setValue('specialInstruction', rawPo.po_special_instruction || rawPo.po_remarks || '');
        setValue('termsAndConditions', rawPo.po_termsand_conditions || '');
        setValue('scNo', rawPo.po_sc_no || '');
        if (rawPo.po_sc_date) setValue('scDate', new Date(rawPo.po_sc_date));
        if (rawPo.po_delivery_date) setValue('deliveryDate', new Date(rawPo.po_delivery_date));

        const smId = rawPo.po_sm_id?.id || rawPo.po_sm_id || rawPo.sm_id;
        if (smId) setValue('storeName', String(smId));

        if (rawPo.po_order_reference) setValue('orderReference', String(rawPo.po_order_reference?.id || rawPo.po_order_reference));

        const rawDetails = rawPo.PD_PIDinTblPurchaseorderdetailsStore || [];
        const details = [...rawDetails].sort((a: any, b: any) => {
          const aOd = a?.po_order_detail_id ? Number(a.po_order_detail_id) : 0;
          const bOd = b?.po_order_detail_id ? Number(b.po_order_detail_id) : 0;
          if (aOd > 0 && bOd > 0 && aOd !== bOd) return aOd - bOd;
          if (aOd > 0 && bOd <= 0) return -1;
          if (bOd > 0 && aOd <= 0) return 1;
          return (Number(a?.id) || 0) - (Number(b?.id) || 0);
        });
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.pd_product_id?.id || det.pd_product_id || '');
            const prodObj = fullProducts.find((p: any) => String(p.id) === prodId);
            const rawQty = det.pd_quantity !== undefined && det.pd_quantity !== null && det.pd_quantity !== ''
              ? Number(det.pd_quantity)
              : (det.quantity !== undefined && det.quantity !== null && det.quantity !== ''
                ? Number(det.quantity)
                : ('' as any));
            return {
              id: det.id,
              articleNo: prodId,
              uom: resolveUomName(det.pd_uom || det.uom || det.pd_uom_id, prodObj),
              description: det.supplier_des || det.pd_article_no || prodObj?.p_description || '',
              quantity: rawQty,
              price: Number(det.pd_unit_price || 0),
              designDetail: det.design_detail || '',
              orderDetailId: det.po_order_detail_id || null
            };
          });
          setValue('items', mappedItems);
        }
      }
    }
  }, [poRes, isEdit, setValue, fullProducts, resolveUomName]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storePurchaseOrderService.update(id!, payload),
    onSuccess: () => {
      toast.success('Store Purchase Order updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storePurchaseOrders'] });
      navigate('/store/purchase-order');
    },
    onError: () => {
      toast.error('Failed to update purchase order');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res: any = await storePurchaseOrderService.create(payload);
      const createdId = res?.id ?? res?.data?.id ?? res?.data?.data?.id;
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('store_supplier_po', createdId, pendingAttachments);
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Store Purchase Order created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storePurchaseOrders'] });
      navigate('/store/purchase-order');
    },
    onError: () => {
      toast.error('Failed to create purchase order');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const executeSubmit = async (data: FormValues, reasonForAmendment?: string) => {
    setIsSubmitting(true);
    try {
      const validItemsList = data.items.filter(item => item.articleNo && String(item.articleNo).trim() !== '');
      if (validItemsList.length === 0) {
        toast.error('Please select at least one product/article before submitting');
        setIsSubmitting(false);
        return;
      }
      const totalAmount = validItemsList.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.price || 0)), 0);

      const supplierId = data.supplierName ? (Number(data.supplierName) || (companies.find(c => String(c.value) === String(data.supplierName) || c.label === data.supplierName)?.value ? Number(companies.find(c => String(c.value) === String(data.supplierName) || c.label === data.supplierName)!.value) : null)) : null;
      const currencyId = data.currency ? (Number(data.currency) || (currencies.find(c => String(c.value) === String(data.currency) || c.label === data.currency)?.value ? Number(currencies.find(c => String(c.value) === String(data.currency) || c.label === data.currency)!.value) : 1)) : 1;
      const paymentTermId = data.paymentTerms ? (Number(data.paymentTerms) || (paymentTermsList.find(p => String(p.value) === String(data.paymentTerms) || p.label === data.paymentTerms)?.value ? Number(paymentTermsList.find(p => String(p.value) === String(data.paymentTerms) || p.label === data.paymentTerms)!.value) : null)) : null;
      const orderRefId = data.orderReference ? (Number(data.orderReference) || (storeOrders.find(o => String(o.id) === String(data.orderReference) || o.so_code === data.orderReference)?.id ? Number(storeOrders.find(o => String(o.id) === String(data.orderReference) || o.so_code === data.orderReference)!.id) : null)) : null;
      const storeIdNum = data.storeName ? (Number(data.storeName) || (storeOptions.find(s => String(s.value) === String(data.storeName) || s.label === data.storeName)?.value ? Number(storeOptions.find(s => String(s.value) === String(data.storeName) || s.label === data.storeName)!.value) : null)) : null;
      const catalogIdNum = data.catalogSelection ? (Number(data.catalogSelection) || (catalogues.find(c => String(c.value) === String(data.catalogSelection) || c.label === data.catalogSelection)?.value ? Number(catalogues.find(c => String(c.value) === String(data.catalogSelection) || c.label === data.catalogSelection)!.value) : null)) : null;

      // Extract logged in user ID for created_by and last_updated_by
      const currentUserId = getLoggedInUserId();
      const createdByValue = resolveCreatedBy(isEdit ? initialValuesRef.current?.created_by : undefined, currentUserId);
      const lastUpdatedByValue = currentUserId && currentUserId > 1 ? currentUserId : undefined;

      const nowIso = new Date().toISOString();

      const deliveryDateIso = data.deliveryDate ? (data.deliveryDate instanceof Date ? data.deliveryDate.toISOString() : new Date(data.deliveryDate).toISOString()) : nowIso;
      const poDateIso = data.poDate ? (data.poDate instanceof Date ? data.poDate.toISOString() : new Date(data.poDate).toISOString()) : nowIso;
      const scDateIso = data.scDate ? (data.scDate instanceof Date ? data.scDate.toISOString() : new Date(data.scDate).toISOString()) : null;

      const payload: any = {
        ...(isEdit ? { id: Number(id) || id } : {}),
        po_code: data.poCode && data.poCode !== 'Auto-generated' ? data.poCode : (isEdit ? initialValuesRef.current?.po_code : ''),
        po_date: poDateIso,
        po_type: "3", // Store PO Type as "3"
        po_delivery_shedule: true,
        po_delivery_date: deliveryDateIso,
        po_total_amount: String(totalAmount),
        po_shipping_address: data.deliveryTerms || '',
        po_approval_status: isEdit ? (initialValuesRef.current?.po_approval_status ?? 0) : 0,
        po_supplier_address: data.supplierAddress || '',
        po_special_instruction: data.specialInstruction || data.remarks || '',
        po_termsand_conditions: data.termsAndConditions || '',
        ...(createdByValue ? { created_by: createdByValue } : {}),
        created_date: isEdit ? (initialValuesRef.current?.created_date || nowIso) : nowIso,
        ...(lastUpdatedByValue ? { last_updated_by: lastUpdatedByValue } : {}),
        last_updated_date: nowIso,
        deleted_by: null,
        deleted_date: null,
        deleted: false,
        com_key: 1,
        approvalflow: true,
        approvalstatus: isEdit ? (initialValuesRef.current?.approvalstatus || 'PENDING') : 'PENDING',
        po_approver: 1,
        po_sc_no: data.scNo || '',
        po_sc_date: scDateIso,
        po_status: true,
        is_goodsinward: true,
        amendment_no: isEdit ? (initialValuesRef.current?.amendment_no || 0) : 0,
        is_amended: Boolean(reasonForAmendment),
        amendment_reason: reasonForAmendment || (isEdit ? (initialValuesRef.current?.amendment_reason || '') : ''),
        po_order_reference: orderRefId,
        po_currency_key: currencyId,
        po_supplierkey: supplierId,
        po_payment_terms: paymentTermId,
        po_sm_id: storeIdNum,
        q_catalog_id: catalogIdNum,
        PD_PIDinTblPurchaseorderdetailsStore: validItemsList.map((item, index) => {
          const prod = fullProducts.find((p: any) => String(p.id) === String(item.articleNo) || p.p_article_no === item.articleNo || p.p_code === item.articleNo);
          const rawUom = prod?.p_uom?.id ?? prod?.p_uom_id ?? prod?.uom_id ?? (uoms.find((u: any) => u.name === item.uom || u.uom_name === item.uom)?.id);
          const uomId = rawUom ? Number(rawUom) : (Number(item.uom) || null);

          return {
            ...(item.id ? { id: Number(item.id) } : {}),
            pd_article_no: prod ? (prod.p_article_no || prod.p_code || '') : (item.articleNo || ''),
            pd_quantity: String(item.quantity || 0),
            pd_unit_price: String(item.price || 0),
            pd_total_amount: String(Number(item.quantity || 0) * Number(item.price || 0)),
            pd_delivery_date: deliveryDateIso,
            supplier_des: item.description || '',
            design_detail: item.designDetail || '',
            po_order_detail_id: item.orderDetailId !== undefined && item.orderDetailId !== null ? String(item.orderDetailId) : String(index),
            ...(isEdit && id ? { pd_pid: Number(id) } : {}),
            pd_product_id: prod ? Number(prod.id) : (Number(item.articleNo) || null),
            pd_uom: uomId
          };
        })
      };

      console.log("[StorePurchaseOrderCreatePage] Submitting payload:", payload);

      if (isEdit) {
        await updateMutation.mutateAsync(payload);
      } else {
        await createMutation.mutateAsync(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit purchase order');
    }
  };

  const onSubmit = async (data: FormValues) => {
    if (isEdit && isFullyShippedPO) {
      toast.error("All items in this Purchase Order are fully shipped. Further modifications are restricted.");
      return;
    }
    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      if (Number(it.quantity || 0) < 0 || Number(it.price || 0) < 0) {
        toast.error(`Row ${i + 1}: Quantity and price cannot be negative.`);
        return;
      }
    }

    if (isEdit && initialValuesRef.current) {
      const initial = initialValuesRef.current;
      const totalAmount = data.items.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.price || 0)), 0);
      let isChanged = false;

      if (data.poCode !== initial.po_code) isChanged = true;
      const newDate = data.poDate.toISOString().split('T')[0];
      const oldDate = initial.po_date ? initial.po_date.split('T')[0] : '';
      if (newDate !== oldDate) isChanged = true;
      if (data.catalogSelection && Number(data.catalogSelection) !== Number(initial.q_catalog_id?.id || initial.q_catalog_id)) isChanged = true;
      if (data.supplierName && Number(data.supplierName) !== Number(initial.po_supplierkey?.id || initial.po_supplierkey)) isChanged = true;
      if (data.currency && Number(data.currency) !== Number(initial.po_currency_key?.id || initial.po_currency_key)) isChanged = true;
      if ((data.supplierAddress || '') !== (initial.po_supplier_address || '')) isChanged = true;
      if (data.paymentTerms && Number(data.paymentTerms) !== Number(initial.po_payment_terms?.id || initial.po_payment_terms)) isChanged = true;
      if (data.storeName && Number(data.storeName) !== Number(initial.po_sm_id?.id || initial.po_sm_id)) isChanged = true;
      if ((data.scNo || '') !== (initial.po_sc_no || '')) isChanged = true;
      if ((data.specialInstruction || '') !== (initial.po_special_instruction || '')) isChanged = true;
      if ((data.termsAndConditions || '') !== (initial.po_termsand_conditions || '')) isChanged = true;
      if (data.orderReference && Number(data.orderReference) !== Number(initial.po_order_reference?.id || initial.po_order_reference)) isChanged = true;
      if (Number(totalAmount) !== Number(initial.po_total_amount || 0)) isChanged = true;

      const initialDetails = initial.PD_PIDinTblPurchaseorderdetailsStore || [];
      if (data.items.length !== initialDetails.length) {
        isChanged = true;
      } else {
        isChanged = isChanged || data.items.some((item, index) => {
          const orig = initialDetails[index];
          if (!orig) return true;
          return (
            Number(item.articleNo) !== Number(orig.pd_product_id?.id || orig.pd_product_id) ||
            Number(item.quantity) !== Number(orig.pd_quantity) ||
            Number(item.price) !== Number(orig.pd_unit_price)
          );
        });
      }

      setPendingSubmitData(data);
      setReasonError('');
      setIsAmendmentModalOpen(true);
      return;
    }

    await executeSubmit(data);
  };

  const handleConfirmAmendment = async () => {
    const trimmedReason = amendmentReason.trim();
    if (!trimmedReason) {
      setReasonError('Please enter a reason for the amendment.');
      return;
    }
    setReasonError('');
    setIsAmendmentModalOpen(false);
    if (pendingSubmitData) {
      await executeSubmit(pendingSubmitData, trimmedReason);
      setPendingSubmitData(null);
    }
  };

  const onInvalid = (formErrors: any) => {
    // 1. Check top-level form errors based on label validation
    for (const key of Object.keys(formErrors)) {
      if (key !== 'items' && formErrors[key]?.message) {
        toast.error(formErrors[key].message);
        return;
      }
    }
    // 2. Check items array errors
    if (formErrors?.items) {
      if (typeof formErrors.items?.message === 'string') {
        toast.error(formErrors.items.message);
        return;
      }
      const itemErrors = formErrors.items;
      if (Array.isArray(itemErrors)) {
        for (let i = 0; i < itemErrors.length; i++) {
          const err = itemErrors[i];
          if (err?.articleNo?.message) {
            toast.error(`Row ${i + 1}: ${err.articleNo.message}`);
            return;
          }
          if (err?.quantity?.message) {
            toast.error(`Row ${i + 1}: ${err.quantity.message}`);
            return;
          }
          if (err?.price?.message) {
            toast.error(`Row ${i + 1}: ${err.price.message}`);
            return;
          }
          for (const itemKey of Object.keys(err || {})) {
            if (err[itemKey]?.message) {
              toast.error(`Row ${i + 1}: ${err[itemKey].message}`);
              return;
            }
          }
        }
      }
    }
    toast.error('Please fill in all required fields');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/purchase-order">Purchase Orders</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Purchase Order</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Store Purchase Order' : 'Create Store Purchase Order'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/purchase-order')}
              className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <ArrowLeft className="h-4 w-4" /> Back to List
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (isEdit && isFullyShippedPO)}
              className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? 'Save Changes' : 'Save Purchase Order'}
            </Button>
          </div>
        </div>

        {/* PO Form Fields Card (Matching sample layout with 2 columns) */}
        {isEdit && isFullyShippedPO && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
            All items in this Purchase Order have been fully shipped. Further modifications are restricted.
          </div>
        )}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-xl bg-white dark:bg-card overflow-hidden">
          <CardHeader className="bg-slate-50/70 border-b border-slate-100 py-3.5 px-6">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Info className="h-4 w-4" style={{ color: primaryColor }} /> Purchase Order Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              
              {/* Row 1: PO Code | PO date* */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">PO Code</Label>
                <Input
                  {...register('poCode')}
                  readOnly
                  disabled
                  placeholder="Auto-generated"
                  className="h-9 bg-slate-100 border-slate-200 text-xs font-semibold text-slate-500 font-mono shadow-none cursor-not-allowed"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">PO date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs">
                      {selectedPoDate ? format(selectedPoDate, "yyyy-MM-dd") : "Pick PO date"}
                      <CalendarIcon className="h-4 w-4 opacity-50 ml-2" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedPoDate}
                      onSelect={(date) => date && setValue('poDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.poDate && <p className="text-[11px] text-rose-500 mt-1">{errors.poDate.message}</p>}
              </div>

              {/* Row 2: Catalog Selection* | PO Type* (Static Store) */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Catalog Selection <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={catalogues}
                  value={watch('catalogSelection')}
                  onChange={(val) => {
                    setValue('catalogSelection', val, { shouldValidate: true });
                    if (val) {
                      const selectedCat = catalogues.find(c => String(c.value) === String(val) || c.label === val);
                      validateCatalogExpirationSync(selectedCat, true);
                      validateCatalogById(val, selectedCat?.label, true);
                    }
                  }}
                  placeholder="Select Catalog"
                />
                {errors.catalogSelection && <p className="text-[11px] text-rose-500 mt-1">{errors.catalogSelection.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">PO Type <span className="text-rose-500">*</span></Label>
                <Input
                  value="Store"
                  readOnly
                  disabled
                  className="h-9 bg-slate-100 border-slate-200 text-xs font-semibold text-slate-500 cursor-not-allowed"
                />
              </div>

              {/* Row 3: Currency* | Payment Terms* */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Currency <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={currencies}
                  value={watch('currency')}
                  onChange={(val) => setValue('currency', val, { shouldValidate: true })}
                  placeholder="Select Currency"
                />
                {errors.currency && <p className="text-[11px] text-rose-500 mt-1">{errors.currency.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Payment Terms <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={paymentTermsList}
                  value={watch('paymentTerms')}
                  onChange={(val) => setValue('paymentTerms', val, { shouldValidate: true })}
                  placeholder="Select Payment Terms"
                />
                {errors.paymentTerms && <p className="text-[11px] text-rose-500 mt-1">{errors.paymentTerms.message}</p>}
              </div>

              {/* Row 4: Supplier Name* | Supplier Address */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Supplier Name <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={companies}
                  value={watch('supplierName')}
                  onChange={(val) => {
                    setValue('supplierName', val, { shouldValidate: true });
                    fetchAndSetSupplierAddress(val);
                  }}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Supplier Address</Label>
                <Input
                  {...register('supplierAddress')}
                  placeholder="Auto-filled from Supplier"
                  className="h-9 bg-slate-50 border-slate-200 text-xs text-slate-700"
                />
              </div>

              {/* Row 5: SC NO | SC date */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">SC NO</Label>
                <Input
                  {...register('scNo')}
                  placeholder="Enter SC NO"
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">SC date</Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs">
                      {selectedScDate ? format(selectedScDate, "yyyy-MM-dd") : "Pick SC date"}
                      <CalendarIcon className="h-4 w-4 opacity-50 ml-2" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedScDate || undefined}
                      onSelect={(date) => setValue('scDate', date || null)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Row 6: Store Name* | Total Amount */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Store Name <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('storeName')}
                  onChange={(val) => setValue('storeName', val, { shouldValidate: true })}
                  placeholder="Select Store"
                />
                {errors.storeName && <p className="text-[11px] text-rose-500 mt-1">{errors.storeName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Total Amount</Label>
                <Input
                  readOnly
                  disabled
                  value={grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  className="h-9 bg-slate-100 border-slate-200 text-xs font-bold font-mono text-slate-800 cursor-not-allowed"
                />
              </div>

              {/* Row 7: Special Instruction | Terms & Conditions */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Special Instruction</Label>
                <Input
                  {...register('specialInstruction')}
                  placeholder="Enter special instructions"
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Terms & Conditions</Label>
                <Input
                  {...register('termsAndConditions')}
                  placeholder="Enter terms and conditions"
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                />
              </div>

              {/* Row 8: Delivery Date* | Store Order Reference */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Delivery Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs">
                      {selectedDeliveryDate ? format(selectedDeliveryDate, "yyyy-MM-dd") : "Pick delivery date"}
                      <CalendarIcon className="h-4 w-4 opacity-50 ml-2" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDeliveryDate}
                      onSelect={(date) => date && setValue('deliveryDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.deliveryDate && <p className="text-[11px] text-rose-500 mt-1">{errors.deliveryDate.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Store Order Reference</Label>
                <CustomSearchSelect
                  options={storeOrderOptions}
                  value={watch('orderReference')}
                  onChange={handleOrderReferenceChange}
                  placeholder="Select Order Reference"
                />
              </div>

              {/* Row 9 (Extra fields preserved): Delivery Terms | Remarks */}
              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Delivery Terms</Label>
                <Input
                  {...register('deliveryTerms')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="E.g. FOB, Door Delivery"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-xs font-semibold text-slate-700">Remarks</Label>
                <Input
                  {...register('remarks')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter remarks"
                />
              </div>

            </div>
          </CardContent>
        </Card>

        {/* PO Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card rounded-xl w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-50/70">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Package className="h-4 w-4" style={{ color: primaryColor }} /> Purchase Order Items
            </CardTitle>
            <Button
              type="button"
              size="sm"
              className="gap-1.5 h-8 text-white font-bold transition-all text-xs px-4 rounded-lg shadow-sm hover:opacity-90 uppercase tracking-wider"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="w-full text-xs text-left min-w-[1200px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                    <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r">S.NO</TableHead>
                    <TableHead className="w-[300px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Description</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">PO Qty <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Price <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-36 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Total Amt</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => {
                    const currentItem = watchedItems[index];
                    const currentQty = Number(currentItem?.quantity) || 0;
                    const currentPrice = Number(currentItem?.price) || 0;
                    const lineTotal = currentQty * currentPrice;

                    return (
                      <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                        <TableCell className="px-4 py-3 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                        <TableCell className="p-2.5 w-[300px] max-w-[300px]">
                          <CustomSearchSelect
                            options={products}
                            value={watch(`items.${index}.articleNo`)}
                            onChange={(val) => {
                              const article = fullProducts.find(a => String(a.id) === val);
                              if (article) {
                                setValue(`items.${index}.articleNo` as any, String(article.id), { shouldValidate: true });
                                setValue(`items.${index}.uom` as any, resolveUomName(article.p_uom || article.p_uom_id, article));
                                setValue(`items.${index}.description` as any, article.p_description || article.p_name || '');
                                if (article.p_base_price) {
                                  setValue(`items.${index}.price` as any, Number(article.p_base_price));
                                }
                              }
                            }}
                            placeholder="Select Article"
                          />
                          {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2.5">
                          <Input
                            {...register(`items.${index}.uom`)}
                            className="h-9 bg-slate-50 border-slate-200 text-slate-500 text-xs font-bold font-mono text-center"
                            readOnly
                          />
                        </TableCell>
                        <TableCell className="p-2.5">
                          <Input
                            {...register(`items.${index}.description`)}
                            className="h-9 bg-white border-slate-200 text-xs font-medium"
                            placeholder="Description"
                          />
                        </TableCell>
                        <TableCell className="p-2.5">
                          <Input
                            type="number"
                            step="any"
                            min="1"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            placeholder="0"
                            {...register(`items.${index}.quantity`, {
                              onChange: (e) => {
                                const valStr = e.target.value;
                                if (valStr === '' || valStr === undefined) {
                                  setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true });
                                } else {
                                  const val = Math.max(0, parseFloat(valStr) || 0);
                                  setValue(`items.${index}.quantity` as any, val, { shouldValidate: true });
                                }
                              }
                            })}
                            className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.quantity && "border-rose-500")}
                          />
                          {errors.items?.[index]?.quantity && <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2.5">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.price`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.price`, val);
                              }
                            })}
                            className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.price && "border-rose-500")}
                          />
                        </TableCell>
                        <TableCell className="p-2.5 text-right text-xs font-mono font-bold text-slate-800">
                          {lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-center p-2.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn("h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors", fields.length === 1 && !watchedItems[index]?.articleNo && "opacity-30 cursor-not-allowed")}
                            disabled={fields.length === 1 && !watchedItems[index]?.articleNo}
                            onClick={() => {
                              if (fields.length > 1) {
                                remove(index);
                              } else {
                                setValue(`items.${index}.articleNo` as any, '');
                                setValue(`items.${index}.uom` as any, '');
                                setValue(`items.${index}.description` as any, '');
                                setValue(`items.${index}.quantity` as any, '' as any);
                                setValue(`items.${index}.price` as any, 0);
                              }
                            }}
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
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding PO items.</p>
              </div>
            )}

            {/* Table Footer Summary */}
            <div className="bg-slate-50/80 py-3.5 px-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center text-slate-500 text-xs font-semibold">
                <Info className="h-4 w-4 text-indigo-500 mr-2 shrink-0" />
                Note: Fields marked with <span className="text-rose-500 mx-1 font-bold">*</span> are required.
              </div>
              <div className="flex items-center gap-6">
                <div className="text-xs font-bold text-slate-700">
                  Total Items: <span className="font-mono text-slate-900 font-extrabold text-sm">{totalItemsCount}</span>
                </div>
                <div className="text-xs font-bold text-slate-700">
                  Total Quantity: <span className="font-mono text-slate-900 font-extrabold text-sm">{totalQuantity.toLocaleString()}</span>
                </div>
                <div className="text-xs font-bold text-slate-700">
                  Grand Total: <span className="font-mono text-indigo-600 font-black text-base ml-1">
                    {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <EntityAttachments
          entityType="store_supplier_po"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Supplier PO Attachments"
        />
      </form>

      {/* Amendment Confirmation Dialog Modal */}
      <Dialog
        open={isAmendmentModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsAmendmentModalOpen(false);
            setPendingSubmitData(null);
            setReasonError('');
          }
        }}
      >
        <DialogContent className="sm:max-w-[500px] bg-white p-6 rounded-xl shadow-xl">
          <DialogHeader className="space-y-2">
            <DialogTitle className="flex items-center gap-2 text-slate-800 text-lg font-bold">
              <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
              Amendment Confirmation
            </DialogTitle>
            <DialogDescription className="text-slate-600 text-xs leading-relaxed">
              Store purchase order details have been modified. These changes will be recorded as an <strong>Amendment</strong>. Please enter the reason for this change.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-3">
            <Label htmlFor="amendmentReason" className="text-xs font-semibold text-slate-700">
              Amendment Reason <span className="text-red-500">*</span>
            </Label>
            <Textarea
              id="amendmentReason"
              value={amendmentReason}
              onChange={(e) => {
                setAmendmentReason(e.target.value);
                if (e.target.value.trim()) setReasonError('');
              }}
              placeholder="Enter reason for store purchase order changes..."
              className="min-h-[90px] border-slate-200 focus-visible:ring-indigo-500 text-xs bg-white resize-y"
            />
            {reasonError && (
              <p className="text-[11px] text-red-500 font-medium mt-1">{reasonError}</p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-slate-100 flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAmendmentModalOpen(false);
                setPendingSubmitData(null);
                setReasonError('');
              }}
              className="h-9 text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirmAmendment}
              disabled={isSubmitting || (isEdit && isFullyShippedPO)}
              className="h-9 text-xs bg-primary text-white gap-2 px-4 shadow-sm"
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Confirm & Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
