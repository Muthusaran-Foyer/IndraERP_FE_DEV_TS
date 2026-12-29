import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import {
  Save,
  ArrowLeft,
  Plus,
  Trash2,
  Package,
  Calendar as CalendarIcon,
  AlertCircle
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
import { format } from "date-fns";
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';

const parseDateSafe = (val: any): Date | undefined => {
  if (!val) return undefined;
  if (val instanceof Date) return isNaN(val.getTime()) ? undefined : val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? undefined : d;
  }
  return undefined;
};

const formatDateSafe = (val: any): string | null => {
  if (!val) return null;
  try {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
      const d = new Date(trimmed);
      return isNaN(d.getTime()) ? null : format(d, 'yyyy-MM-dd');
    }
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? null : format(val, 'yyyy-MM-dd');
    }
    return null;
  } catch {
    return null;
  }
};
import { AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { dropdownService } from '@/services/dropdownService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { supplierPOService } from '@/services/trading/supplierPOService';
import { companyMasterService } from '@/services/config/companyMasterService';

const itemSchema = z.object({
  id: z.any().optional(),
  poOrderDetailId: z.number().nullable().optional(),
  articleNo: z.string({ message: 'Article is required' }).min(1, 'Article is required'),
  uom: z.string({ message: 'UOM is required' }).min(1, 'UOM is required'),
  description: z.string().optional(),
  poQty: z.preprocess(
    (val) => (val === '' || val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
    z.number({ message: 'PO Qty is required' }).min(0.0001, 'PO Qty must be greater than 0')
  ),
  price: z.preprocess(
    (val) => (val === '' || val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
    z.number({ message: 'Price is required' }).min(0, 'Price cannot be negative')
  ),
  totalAmt: z.number().optional(),
  design: z.string().optional(),
  remarks: z.string().optional(),
});

const poSchema = z.object({
  poCode: z.string({ message: 'PO Code is required' }).min(1, 'PO Code is required'),
  poDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({ message: 'PO Date is required' })
  ),
  catalogSelection: z.string({ message: 'Catalog Selection is required' }).min(1, 'Catalog Selection is required'),
  poType: z.string({ message: 'PO Type is required' }).min(1, 'PO Type is required').default('Trading'),
  orderReference: z.string({ message: 'Order Reference is required' }).min(1, 'Order Reference is required'),
  currency: z.string({ message: 'Currency is required' }).min(1, 'Currency is required'),
  paymentTerms: z.string({ message: 'Payment Terms is required' }).min(1, 'Payment Terms is required'),
  supplierName: z.string({ message: 'Supplier Name is required' }).min(1, 'Supplier Name is required'),
  supplierId: z.string().optional(),
  supplierAddress: z.string().optional(),
  scNo: z.string().optional(),
  scDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date().optional().nullable()
  ),
  shippingAddress: z.string({ message: 'Shipping Address is required' }).min(1, 'Shipping Address is required'),
  totalAmount: z.number().optional(),
  specialInstruction: z.string().optional(),
  termsConditions: z.string().optional(),
  deliveryDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({ message: 'Delivery Date is required' })
  ),
  items: z.array(itemSchema).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof poSchema>;

export default function TradingSupplierPOCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFullyShippedPO, setIsFullyShippedPO] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const [extraProducts, setExtraProducts] = useState<any[]>([]);

  // Amendment modal state
  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [pendingSubmitData, setPendingSubmitData] = useState<FormValues | null>(null);
  const initialValuesRef = useRef<any>(null);

  // Load existing PO details (if editing)
  const { data: poData, isLoading: loadingPO } = useQuery({
    queryKey: ['tradingSupplierPO', id],
    queryFn: () => supplierPOService.getPOById(id!),
    enabled: isEdit,
  });

  // Dropdowns fetching
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const { data: ptData } = useQuery({
    queryKey: ['paymentTerms'],
    queryFn: () => dropdownService.getPaymentTerms()
  });

  const { data: catData } = useQuery({
    queryKey: ['catalogues'],
    queryFn: () => dropdownService.getCatalogues()
  });

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const { data: ordsData } = useQuery({
    queryKey: ['tradingCustomerOrdersList'],
    queryFn: () => tradingOrderService.getOrders(1, { limit: 1000 })
  });

  const { data: uomData } = useQuery({
    queryKey: ['uomsList'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const fullProducts = useMemo(() => {
    const base = Array.isArray(prodData) ? prodData : prodData?.data || [];
    const all = [...base];
    extraProducts.forEach(ep => {
      if (!all.some(p => String(p.id) === String(ep.id))) {
        all.push(ep);
      }
    });
    return all;
  }, [prodData, extraProducts]);

  const productsList = useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: `${item.p_article_no || item.p_code || item.code || 'N/A'}-${item.p_name || item.name}`,
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [fullProducts]);

  const uoms = useMemo(() => {
    return Array.isArray(uomData) ? uomData : uomData?.data || [];
  }, [uomData]);

  const getResolvedUomName = (uomVal: any, productObj?: any, uomsList: any[] = uoms): string => {
    if (uomVal && typeof uomVal === 'object') {
      return uomVal.uom_name || uomVal.name || uomVal.uom_code || uomVal.label || 'PCS';
    }

    if (uomVal !== undefined && uomVal !== null && uomVal !== '') {
      const strVal = String(uomVal).trim();
      const matched = uomsList.find((u: any) => String(u.id) === strVal || String(u.value) === strVal);
      if (matched) {
        return matched.uom_name || matched.name || matched.uom_code || matched.label || strVal;
      }
      if (isNaN(Number(strVal))) {
        return strVal;
      }
    }

    if (productObj) {
      if (productObj.p_uom__uom_name) return String(productObj.p_uom__uom_name);
      if (productObj.p_uom && typeof productObj.p_uom === 'object') {
        return productObj.p_uom.uom_name || productObj.p_uom.name || productObj.p_uom.uom_code || 'PCS';
      }
      const rawPUom = productObj.p_uom ?? productObj.p_uom_id;
      if (rawPUom) {
        const matched = uomsList.find((u: any) => String(u.id) === String(rawPUom) || String(u.value) === String(rawPUom));
        if (matched) {
          return matched.uom_name || matched.name || matched.uom_code || matched.label || 'PCS';
        }
      }
      if (productObj.uom_name) return productObj.uom_name;
      if (productObj.uom) {
        if (typeof productObj.uom === 'object') {
          return productObj.uom.uom_name || productObj.uom.name || 'PCS';
        }
        const matched = uomsList.find((u: any) => String(u.id) === String(productObj.uom) || String(u.value) === String(productObj.uom));
        if (matched) return matched.uom_name || matched.name || matched.label || 'PCS';
        if (isNaN(Number(productObj.uom))) return String(productObj.uom);
      }
    }

    return 'PCS';
  };

  const paymentTermsList = useMemo(() => {
    const data = Array.isArray(ptData) ? ptData : ptData?.data || [];
    return data.map((item: any) => ({
      label: item.name || item.pt_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [ptData]);

  const catalogs = useMemo(() => {
    const data = Array.isArray(catData) ? catData : catData?.data || [];
    return data.map((item: any) => ({
      label: item.pc_name || item.catalog_name || item.name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [catData]);

  const currencies = useMemo(() => {
    const data = Array.isArray(curData) ? curData : curData?.data || [];
    return data.map((item: any) => ({
      label: item.currency_name || item.currency_code || item.name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [curData]);

  const orderRefs = useMemo(() => {
    const list = ordsData?.results || ordsData?.data?.results || [];
    return list.map((item: any) => ({
      label: item.so_code || `ORD-${item.id}`,
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [ordsData]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(poSchema) as any,
    defaultValues: {
      poCode: 'Auto-generated',
      poDate: new Date(),
      catalogSelection: '',
      poType: 'Trading',
      orderReference: '',
      currency: '1', // default USD
      paymentTerms: '',
      supplierName: '',
      supplierId: '',
      supplierAddress: '',
      scNo: '',
      scDate: undefined,
      shippingAddress: '',
      specialInstruction: '',
      termsConditions: '',
      deliveryDate: undefined,
      items: [
        { articleNo: '', uom: '', description: '', poQty: '' as any, price: '' as any, totalAmt: '' as any, design: '', remarks: '' }
      ]
    }
  });

  // Explicitly register fields that are controlled via custom selects or popovers so react-hook-form retains validation errors
  useEffect(() => {
    register('deliveryDate');
    register('catalogSelection');
    register('orderReference');
    register('currency');
    register('paymentTerms');
    register('poType');
    register('poDate');
    register('scDate');
  }, [register]);

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "items"
  });

  const watchItems = useWatch({ control, name: 'items' }) || [];
  const selectedCurrencyId = watch('currency');

  // Reconcile any numeric UOM IDs to their display names once UOM dropdown or products finish loading
  useEffect(() => {
    if (uoms.length === 0) return;
    const currentItems = watch('items');
    if (!Array.isArray(currentItems) || currentItems.length === 0) return;

    let hasChanges = false;
    const updatedItems = currentItems.map((item) => {
      if (item.uom && !isNaN(Number(item.uom))) {
        const prod = fullProducts.find(p => String(p.id) === String(item.articleNo));
        const resolved = getResolvedUomName(item.uom, prod, uoms);
        if (resolved && resolved !== item.uom && isNaN(Number(resolved))) {
          hasChanges = true;
          return { ...item, uom: resolved };
        }
      }
      return item;
    });

    if (hasChanges) {
      setValue('items', updatedItems);
    }
  }, [uoms, fullProducts, watch, setValue]);

  const selectedCurrencySymbol = useMemo(() => {
    const data = Array.isArray(curData) ? curData : curData?.data || [];
    const curObj = data.find((c: any) => String(c.id || c.value) === String(selectedCurrencyId));
    if (curObj) {
      const code = (curObj.currency_code || curObj.code || curObj.name || curObj.label || curObj.currency_name || '').toUpperCase();
      const symbol = curObj.currency_symbol || curObj.symbol;
      if (symbol) return symbol.trim();
      if (code.includes('EUR') || code.includes('EURO')) return '€';
      if (code.includes('INR') || code.includes('RUPEE')) return '₹';
      if (code.includes('GBP') || code.includes('POUND')) return '£';
      if (code.includes('USD') || code.includes('DOLLAR')) return '$';
      return code;
    }
    if (String(selectedCurrencyId) === '2') return '€';
    if (String(selectedCurrencyId) === '3') return '₹';
    return '$';
  }, [curData, selectedCurrencyId]);

  const hasItemsEntered = useMemo(() => {
    if (!Array.isArray(watchItems) || watchItems.length === 0) return false;
    return watchItems.some((item) => {
      const hasArticle = !!(item?.articleNo && String(item.articleNo).trim());
      const q = Number(item?.poQty);
      return hasArticle && !isNaN(q) && q > 0;
    });
  }, [watchItems]);

  const canAddRow = useMemo(() => {
    if (!Array.isArray(watchItems) || watchItems.length === 0) return false;
    return watchItems.every((item: any) => {
      const hasArticle = Boolean(item?.articleNo && String(item.articleNo).trim() !== '');
      const qVal = item?.poQty;
      const isQtyBlank = qVal === undefined || qVal === null || String(qVal).trim() === '';
      const hasValidQty = !isQtyBlank && !isNaN(Number(qVal)) && Number(qVal) > 0;

      const pVal = item?.price;
      const isPriceBlank = pVal === undefined || pVal === null || String(pVal).trim() === '';
      const hasValidPrice = !isPriceBlank && !isNaN(Number(pVal)) && Number(pVal) >= 0;

      return hasArticle && hasValidQty && hasValidPrice;
    });
  }, [watchItems]);

  const isMaxProductsReached = false;

  const canAddRowComputed = canAddRow;

  const handleAddLine = () => {
    if (!canAddRow) {
      toast.error("Please fill Article, PO Qty and Price in the current row(s) before adding a new row.");
      return;
    }
    append({ articleNo: '', uom: '', description: '', poQty: '' as any, price: '' as any, totalAmt: '' as any, design: '', remarks: '' });
  };

  const getAvailableProducts = (_rowIndex: number) => {
    return productsList;
  };

  const calculateTotal = useMemo(() => {
    if (!Array.isArray(watchItems)) return 0;
    return watchItems.reduce((sum, item) => {
      const hasArticle = !!(item?.articleNo && String(item.articleNo).trim());
      if (!hasArticle) return sum;
      const q = Number(item?.poQty);
      const p = Number(item?.price);
      const safeQ = isNaN(q) || q < 0 ? 0 : q;
      const safeP = isNaN(p) || p < 0 ? 0 : p;
      return sum + (safeQ * safeP);
    }, 0);
  }, [watchItems]);



  // Sync edit data to form values
  useEffect(() => {
    if (isEdit && poData) {
      const data = Array.isArray(poData?.data || poData) ? (poData?.data || poData)[0] : (poData?.data || poData);
      if (data?.is_fully_shipped) {
        setIsFullyShippedPO(true);
      }
      if (data) {
        setValue('poCode', data.po_code || 'Auto-generated');
        if (data.po_date) {
          setValue('poDate', new Date(data.po_date));
        }
        setValue('poType', data.po_type === 1 || String(data.po_type) === '1' ? 'Trading' : 'Service');
        setValue('catalogSelection', String(data.q_catalog_id?.id || data.q_catalog_id || ''));
        setValue('orderReference', String(data.po_order_reference?.id || data.po_order_reference || ''));
        setValue('currency', String(data.po_currency_key?.id || data.po_currency_key || '1'));
        setValue('paymentTerms', String(data.po_payment_terms?.id || data.po_payment_terms || ''));

        const supObj = data.po_supplierkey;
        const supId = supObj?.id || supObj;
        setValue('supplierId', String(supId || ''));
        if (supId) {
          const comp = companiesList.find((c: any) => String(c.id) === String(supId));
          let resolvedName = String(supId);
          if (comp) {
            resolvedName = comp.com_displayname || comp.com_name || String(supId);
          } else if (supObj && typeof supObj === 'object') {
            resolvedName = supObj.com_displayname || supObj.com_name || supObj.name || String(supId);
          }
          setValue('supplierName', resolvedName);
        } else {
          setValue('supplierName', '');
        }

        setValue('supplierAddress', data.po_supplier_address || '');
        const initialScNo = data.po_sc_no || data.po_scno || data.sc_no || data.so_sc_no || '';
        setValue('scNo', initialScNo);
        const rawScDate = data.po_sc_date || data.po_scdate || data.sc_date || data.so_sc_date;
        if (rawScDate) {
          setValue('scDate', parseDateSafe(rawScDate));
        }
        setValue('shippingAddress', data.po_shipping_address || '');
        setValue('specialInstruction', data.po_special_instruction || '');
        setValue('termsConditions', data.po_termsand_conditions || '');
        if (data.po_delivery_date) {
          setValue('deliveryDate', new Date(data.po_delivery_date));
        }

        const rawPoItems = data.PD_PIDinTblPurchaseorderdetailsTrading || [];
        const poItems = [...rawPoItems].sort((a: any, b: any) => {
          const aOd = a?.po_order_detail_id ? Number(a.po_order_detail_id) : 0;
          const bOd = b?.po_order_detail_id ? Number(b.po_order_detail_id) : 0;
          if (aOd > 0 && bOd > 0 && aOd !== bOd) return aOd - bOd;
          if (aOd > 0 && bOd <= 0) return -1;
          if (bOd > 0 && aOd <= 0) return 1;
          return (Number(a?.id) || 0) - (Number(b?.id) || 0);
        });
        if (poItems.length > 0) {
          const mappedItems = poItems.map((item: any) => {
            const rawProduct = item.pd_product_id;
            const productId = typeof rawProduct === 'object' ? rawProduct?.id : rawProduct;
            const product = typeof rawProduct === 'object' ? rawProduct : fullProducts.find((p: any) => String(p.id) === String(productId));

            const resolvedUom = getResolvedUomName(item.pd_uom, product, uoms);
            const rawOdId = item.po_order_detail_id !== undefined && item.po_order_detail_id !== null && item.po_order_detail_id !== ''
              ? Number(item.po_order_detail_id)
              : null;

            return {
              id: item.id,
              poOrderDetailId: rawOdId && !isNaN(rawOdId) && rawOdId > 0 ? rawOdId : null,
              articleNo: String(productId || ''),
              uom: resolvedUom,
              description: String(item.pd_product_id?.p_description || product?.p_description || item.pd_product_id?.p_name || product?.p_name || item.supplier_des || ''),
              poQty: parseFloat(item.pd_quantity) || 1,
              price: parseFloat(item.pd_unit_price) || 0,
              totalAmt: (parseFloat(item.pd_quantity) || 0) * (parseFloat(item.pd_unit_price) || 0),
              design: String(item.design_detail || ''),
              remarks: String(item.supplier_des || item.remarks || item.order_description || '')
            };
          });
          replace(mappedItems);
        }

        initialValuesRef.current = {
          ...data,
          items: poItems.map((item: any) => ({
            id: item.id,
            articleNo: String(typeof item.pd_product_id === 'object' ? item.pd_product_id?.id : item.pd_product_id || ''),
            poQty: parseFloat(item.pd_quantity) || 0,
            price: parseFloat(item.pd_unit_price) || 0
          }))
        };
      }
    }
  }, [poData, isEdit, setValue, replace, companiesList, fullProducts, uoms]);

  const selectedOrderRef = watch('orderReference');
  const lastProcessedOrderRef = useRef<string | null>(null);
  const cusPoRef = useRef<string>('');

  useEffect(() => {
    if (isEdit || !selectedOrderRef) {
      lastProcessedOrderRef.current = null;
      return;
    }

    if (lastProcessedOrderRef.current === selectedOrderRef) {
      return;
    }

    const orderList = ordsData?.results || ordsData?.data?.results || [];
    const selectedOrder = orderList.find((o: any) => String(o.id) === selectedOrderRef);

    if (!selectedOrder) return;

    // Mark order reference as processed to prevent redundant API calls on re-renders
    lastProcessedOrderRef.current = selectedOrderRef;

    // Immediate fallback values from order list item
    const initialSupObj = selectedOrder.so_supplier_id;
    const initialSupId = typeof initialSupObj === 'object' ? initialSupObj?.id : initialSupObj;
    if (initialSupId) {
      setValue('supplierId', String(initialSupId));
      const initialSupName = typeof initialSupObj === 'object' ? (initialSupObj?.com_displayname || initialSupObj?.com_name || initialSupObj?.name) : '';
      if (initialSupName) {
        setValue('supplierName', initialSupName);
      }
    }
    const initialPtObj = selectedOrder.so_cus_payment_term_id || selectedOrder.so_payment_terms;
    const initialPtId = typeof initialPtObj === 'object' ? initialPtObj?.id : initialPtObj;
    if (initialPtId) {
      setValue('paymentTerms', String(initialPtId));
    }
    const initialCurObj = selectedOrder.so_cus_currency || selectedOrder.so_currency;
    const initialCurId = typeof initialCurObj === 'object' ? initialCurObj?.id : initialCurObj;
    if (initialCurId) {
      setValue('currency', String(initialCurId));
    }

    // Fetch full order details from /api/tradingapp/tblmasterordertrading/?id=${selectedOrderRef}
    tradingOrderService.getOrderById(selectedOrderRef).then(res => {
      const responseData = res?.data || res;
      const fullOrderList = responseData?.results || responseData;
      const fullOrder = Array.isArray(fullOrderList) ? fullOrderList[0] : fullOrderList;

      if (fullOrder) {
        const extractedCusPo = fullOrder.so_cus_pono || fullOrder.customer_po || fullOrder.po_cus_pono || selectedOrder.so_cus_pono || '';
        if (extractedCusPo) {
          cusPoRef.current = String(extractedCusPo);
        }

        // 1. Resolve Supplier & fetch company master details
        const supObj = fullOrder.so_supplier_id || selectedOrder.so_supplier_id;
        const supId = typeof supObj === 'object' ? supObj?.id : supObj;
        let supName = typeof supObj === 'object' ? (supObj?.com_displayname || supObj?.com_name || supObj?.name) : '';

        if (supId) {
          setValue('supplierId', String(supId));
          if (supName) {
            setValue('supplierName', supName);
          } else {
            const comp = companiesList.find((c: any) => String(c.id) === String(supId));
            if (comp) {
              supName = comp.com_displayname || comp.com_name || String(supId);
              setValue('supplierName', supName);
            }
          }

          // Fetch full supplier company details from /api/configapp/tblmastercompanydetails/?id=${supId}
          companyMasterService.getCompanyById(supId).then(cRes => {
            const fullCompRes = cRes?.data || cRes;
            const compObj = Array.isArray(fullCompRes) ? fullCompRes[0] : fullCompRes;
            if (compObj) {
              const compName = compObj.com_displayname || compObj.com_name || compObj.name;
              if (compName) {
                setValue('supplierName', compName);
              }
              const address = [compObj.com_street, compObj.com_city, compObj.com_state, compObj.com_zip]
                .filter(Boolean)
                .join(', ') || compObj.com_address || '';
              if (address) {
                setValue('supplierAddress', address);
              }
            }
          }).catch(err => {
            console.error("Failed to fetch full supplier company details", err);
          });
        }

        // 2. Autofill Payment Terms
        const ptObj = fullOrder.so_cus_payment_term_id || fullOrder.so_payment_terms || fullOrder.po_payment_terms || selectedOrder.so_cus_payment_term_id;
        const ptId = typeof ptObj === 'object' ? ptObj?.id : ptObj;
        if (ptId) {
          setValue('paymentTerms', String(ptId));
        }

        // 3. Autofill Currency
        const curObj = fullOrder.so_cus_currency || fullOrder.so_currency || fullOrder.po_currency_key || selectedOrder.so_cus_currency;
        const curId = typeof curObj === 'object' ? curObj?.id : curObj;
        if (curId) {
          setValue('currency', String(curId));
        }

        // 4. Autofill Catalog Selection
        const catObj = fullOrder.q_catalog_id || fullOrder.catalog_id || selectedOrder.q_catalog_id;
        const catId = typeof catObj === 'object' ? catObj?.id : catObj;
        if (catId) {
          setValue('catalogSelection', String(catId));
        }

        // 5. Autofill SC No and SC Date
        const scNo = fullOrder.so_sup_scno || fullOrder.so_sc_no || fullOrder.po_sc_no || selectedOrder.so_sup_scno || selectedOrder.so_sc_no || selectedOrder.po_sc_no;
        if (scNo) {
          setValue('scNo', String(scNo));
        }

        const scDate = fullOrder.so_sup_sc_date || fullOrder.so_sc_date || fullOrder.po_sc_date || selectedOrder.so_sup_sc_date || selectedOrder.so_sc_date || selectedOrder.po_sc_date;
        if (scDate) {
          setValue('scDate', parseDateSafe(scDate));
        }

        // 6. Autofill Shipping Address if present
        if (fullOrder.so_shipping_address) {
          setValue('shippingAddress', fullOrder.so_shipping_address);
        }

        // 7. Autofill Special Instruction if present
        if (fullOrder.so_special_instruction || fullOrder.so_remarks) {
          setValue('specialInstruction', fullOrder.so_special_instruction || fullOrder.so_remarks);
        }

        // 8. Map Items (preserve exact Customer Order line-item sequence)
        const rawOrderItems = fullOrder.agen_trad_po_idFROMTblMasterOrderTrading || fullOrder.items;
        if (rawOrderItems && Array.isArray(rawOrderItems) && rawOrderItems.length > 0) {
          const orderItems = [...rawOrderItems].sort((a: any, b: any) => {
            const aId = Number(a?.id) || 0;
            const bId = Number(b?.id) || 0;
            if (aId > 0 && bId > 0) return aId - bId;
            return 0;
          });
          const newExtras: any[] = [];
          const mappedItems = orderItems.map((item: any) => {
            const rawProduct = item.product_id;
            const productId = typeof rawProduct === 'object' ? rawProduct?.id : rawProduct;
            const product = typeof rawProduct === 'object' ? rawProduct : fullProducts.find((p: any) => String(p.id) === String(productId));

            if (typeof rawProduct === 'object' && rawProduct && rawProduct.id) {
              newExtras.push(rawProduct);
            }

            const qty = Number(item.quantity) || 1;
            const prc = Number(item.price) || Number(item.selling_price) || 0;

            const resolvedUom = getResolvedUomName(item.uom, product, uoms);
            const odId = item.id !== undefined && item.id !== null && !isNaN(Number(item.id)) && Number(item.id) > 0
              ? Number(item.id)
              : null;

            return {
              poOrderDetailId: odId,
              articleNo: productId ? String(productId) : '',
              uom: resolvedUom,
              description: product?.p_name || product?.p_description || product?.description || '',
              poQty: qty,
              price: prc,
              totalAmt: qty * prc,
              design: item.design_detail || '',
              remarks: item.order_description || item.remarks || ''
            };
          });

          if (newExtras.length > 0) {
            setExtraProducts(prev => {
              const merged = [...prev];
              newExtras.forEach(nx => {
                if (!merged.some(p => String(p.id) === String(nx.id))) {
                  merged.push(nx);
                }
              });
              return merged;
            });
          }

          replace(mappedItems);
        }
      }
    }).catch(err => {
      console.error("Failed to fetch detailed order items", err);
    });
  }, [selectedOrderRef, ordsData, companiesList, fullProducts, uoms, setValue, isEdit, replace]);

  const hasOrderDataChanged = (data: FormValues) => {
    if (!initialValuesRef.current) return true;
    const initial = initialValuesRef.current;

    const initialSupId = initial.po_supplierkey?.id || initial.po_supplierkey;
    if (String(data.supplierId || data.supplierName) !== String(initialSupId || '')) return true;

    const initialPtId = initial.po_payment_terms?.id || initial.po_payment_terms;
    if (String(data.paymentTerms) !== String(initialPtId || '')) return true;

    if (String(data.shippingAddress || '').trim() !== String(initial.po_shipping_address || '').trim()) return true;
    if (String(data.specialInstruction || '').trim() !== String(initial.po_special_instruction || '').trim()) return true;
    if (String(data.termsConditions || '').trim() !== String(initial.po_termsand_conditions || '').trim()) return true;

    if (Math.abs(Number(calculateTotal) - Number(initial.po_total_amount || 0)) > 0.001) return true;

    const initialItems = initial.items || [];
    if (data.items.length !== initialItems.length) return true;

    for (let i = 0; i < data.items.length; i++) {
      const cur = data.items[i];
      const orig = initialItems[i];
      if (!orig) return true;
      if (String(cur.articleNo) !== String(orig.articleNo)) return true;
      if (Math.abs(Number(cur.poQty) - Number(orig.poQty)) > 0.0001) return true;
      if (Math.abs(Number(cur.price) - Number(orig.price)) > 0.0001) return true;
    }

    return false;
  };

  const onSubmit = async (data: FormValues) => {
    if (isEdit && isFullyShippedPO) {
      toast.error("All items in this Purchase Order are fully shipped. Further modifications are restricted.");
      return;
    }
    if (!data.items || data.items.length === 0) {
      toast.error("At least one PO item is required.");
      return;
    }

    // Validate each item row
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      if (!item.articleNo || !String(item.articleNo).trim()) {
        toast.error(`Please select Article for item row #${i + 1}`);
        return;
      }
      const qtyNum = Number(item.poQty);
      if (item.poQty === undefined || item.poQty === null || isNaN(qtyNum) || qtyNum <= 0) {
        toast.error(`Please enter valid PO Qty (> 0) for item row #${i + 1}`);
        return;
      }
      const priceNum = Number(item.price);
      if (item.price === undefined || item.price === null || isNaN(priceNum) || priceNum < 0) {
        toast.error(`Please enter valid Price (>= 0) for item row #${i + 1}`);
        return;
      }
    }

    if (isEdit) {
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

  const executeSubmit = async (data: FormValues, reasonForAmendment?: string) => {
    setIsSubmitting(true);
    try {
      const initial = initialValuesRef.current;
      const payload = {
        code: data.poCode !== 'Auto-generated' ? data.poCode : undefined,
        po_date: data.poDate.toISOString(),
        po_type: data.poType === 'Trading' ? 1 : 2,
        po_order_reference: Number(data.orderReference),
        po_currency_key: Number(data.currency),
        po_supplierkey: Number(data.supplierId || data.supplierName),
        po_delivery_shedule: true,
        po_payment_terms: Number(data.paymentTerms),
        po_delivery_date: data.deliveryDate ? data.deliveryDate.toISOString() : null,
        po_total_amount: String(calculateTotal),
        po_shipping_address: data.shippingAddress,
        po_approval_status: isEdit ? (initial?.po_approval_status ?? 0) : 0,
        po_supplier_address: data.supplierAddress || "",
        po_special_instruction: data.specialInstruction || "",
        po_termsand_conditions: data.termsConditions || "",
        po_sc_no: data.scNo && String(data.scNo).trim() ? String(data.scNo).trim() : null,
        po_sc_date: data.scDate ? formatDateSafe(data.scDate) : null,
        so_sc_no: data.scNo && String(data.scNo).trim() ? String(data.scNo).trim() : null,
        so_sc_date: data.scDate ? formatDateSafe(data.scDate) : null,
        so_cus_pono: cusPoRef.current || initial?.so_cus_pono || initial?.po_cus_pono || undefined,
        po_cus_pono: cusPoRef.current || initial?.po_cus_pono || initial?.so_cus_pono || undefined,
        po_approver: isEdit ? (initial?.po_approver ?? null) : null,
        com_key: Number(localStorage.getItem('com_key') || localStorage.getItem('company_id')) || 1,
        po_status: true,
        q_catalog_id: Number(data.catalogSelection),
        amendment_no: isEdit ? (initial?.amendment_no || 0) : 0,
        is_amended: Boolean(reasonForAmendment) || (isEdit && Boolean(initial?.is_amended)),
        amendment_reason: reasonForAmendment || (isEdit ? (initial?.amendment_reason || '') : ''),
        PD_PIDinTblPurchaseorderdetailsTrading: data.items.map((item: any) => {
          const selectedProd = fullProducts.find(p => String(p.id) === item.articleNo);
          let resolvedUomId = selectedProd?.p_uom?.id || (typeof selectedProd?.p_uom === 'number' ? selectedProd.p_uom : undefined);

          if (!resolvedUomId && item.uom) {
            const matchedUom = uoms.find((u: any) =>
              String(u.id) === String(item.uom) ||
              String(u.value) === String(item.uom) ||
              (u.uom_name && u.uom_name.toLowerCase() === String(item.uom).toLowerCase()) ||
              (u.name && u.name.toLowerCase() === String(item.uom).toLowerCase()) ||
              (u.label && u.label.toLowerCase() === String(item.uom).toLowerCase()) ||
              (u.uom_code && u.uom_code.toLowerCase() === String(item.uom).toLowerCase())
            );
            if (matchedUom) {
              resolvedUomId = matchedUom.id || matchedUom.value;
            }
          }

          if (!resolvedUomId) {
            resolvedUomId = uoms.length > 0 ? (uoms[0].id || 1) : 1;
          }

          return {
            ...(item.id ? { id: item.id } : {}),
            ...(item.poOrderDetailId ? { po_order_detail_id: Number(item.poOrderDetailId) } : {}),
            pd_product_id: Number(item.articleNo),
            pd_article_no: selectedProd?.p_article_no || selectedProd?.p_code || "ART",
            pd_uom: Number(resolvedUomId),
            pd_quantity: Number(item.poQty),
            pd_unit_price: String(item.price),
            pd_total_amount: String(item.poQty * item.price),
            pd_delivery_date: data.deliveryDate ? data.deliveryDate.toISOString() : new Date().toISOString(),
            supplier_des: item.remarks || item.description || "",
            design_detail: item.design || ""
          };
        })
      };

      if (isEdit) {
        await supplierPOService.updatePO(id!, payload);
        toast.success(reasonForAmendment ? 'Purchase order amended successfully!' : 'Purchase order updated successfully!');
      } else {
        const createdRes: any = await supplierPOService.createPO(payload);
        const createdId = createdRes?.id ?? createdRes?.data?.id ?? createdRes?.data?.data?.id;
        if (createdId && pendingAttachments.length > 0) {
          await mediaService.uploadPendingAttachments('trading_supplier_po', createdId, pendingAttachments);
        }
        toast.success('Purchase order created successfully!');
      }

      // Invalidate relevant caches to force a refresh on the list page
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOs'] });
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOsList'] });
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPO', id] });
      queryClient.invalidateQueries({ queryKey: ['tradingSupplierPOAmendHistory', id] });

      navigate('/trading/supplier-po');
    } catch (error) {
      console.error('Error submitting purchase order:', error);
      toast.error(isEdit ? 'Failed to update PO' : 'Failed to create PO');
    } finally {
      setIsSubmitting(false);
    }
  };

const fieldLabelClass = "text-[10px] font-bold uppercase text-slate-500 tracking-wider mb-1.5 block";
const inputClass = "h-10 border-slate-200 focus:border-primary/30 bg-white shadow-sm transition-all focus:ring-0";

const poDate = watch('poDate');
const scDate = watch('scDate');
const deliveryDate = watch('deliveryDate');

if (isEdit && loadingPO) {
  return (
    <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
      <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
      <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading PO Details...</span>
    </div>
  );
}

return (
  <div className="max-w-[1600px] mx-auto space-y-4 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen">
    {/* Header & Actions */}
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      <div className="space-y-1">
        <Breadcrumb>
          <BreadcrumbList className="text-xs">
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Indra</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/trading">Trading</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/trading/supplier-po">Purchase Order</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{isEdit ? 'Edit Purchase Order' : 'Create Purchase Order'}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
          <Save className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Purchase Order' : 'Create Purchase Order'}
        </h1>
      </div>
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          onClick={() => navigate('/trading/supplier-po')}
          className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
        >
          <ArrowLeft className="h-4 w-4" /> Back to list
        </Button>
        <Button
          type="button"
          onClick={handleSubmit(onSubmit, (err) => { console.error("FORM VALIDATION ERRORS:", err); toast.error("Please fill all required fields correctly."); })}
          disabled={isSubmitting || (isEdit && isFullyShippedPO)}
          className="gap-2 h-9 text-white text-sm px-5 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: 'var(--primary)' }}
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

    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {isEdit && isFullyShippedPO && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          All items in this Purchase Order have been fully shipped. Further modifications are restricted.
        </div>
      )}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
        <CardHeader className="py-2.5 border-b border-slate-100 px-4">
          <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
            <Package className="h-5 w-5 text-indigo-600" /> General Info
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-4">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">PO Code</Label>
              <Input {...register('poCode')} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400" readOnly disabled />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">PO Date <span className="text-red-500">*</span></Label>
              <Popover>
                <PopoverTrigger render={<Button variant="outline" className={cn("w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none", errors.poDate && "border-red-500")} />}>
                  {poDate ? format(poDate, "dd/MM/yyyy") : <span>Pick a date</span>}
                  <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={poDate} onSelect={(d) => d && setValue('poDate', d, { shouldValidate: true })} />
                </PopoverContent>
              </Popover>
              {errors.poDate && <p className="text-[11px] text-red-500 mt-1">{errors.poDate.message as string}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Catalog Selection <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={catalogs}
                value={watch('catalogSelection')}
                onChange={(val) => setValue('catalogSelection', val, { shouldValidate: true })}
                placeholder="Select Catalog"
              />
              {errors.catalogSelection && <p className="text-[11px] text-red-500 mt-1">{errors.catalogSelection.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Order Reference <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={orderRefs}
                value={watch('orderReference')}
                onChange={(val) => setValue('orderReference', val, { shouldValidate: true })}
                placeholder="Select Sales Order Reference"
              />
              {errors.orderReference && <p className="text-[11px] text-red-500 mt-1">{errors.orderReference.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Currency <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={currencies}
                value={watch('currency')}
                onChange={(val) => setValue('currency', val, { shouldValidate: true })}
                placeholder="Select Currency"
              />
              {errors.currency && <p className="text-[11px] text-red-500 mt-1">{errors.currency.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Payment Terms <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={paymentTermsList}
                value={watch('paymentTerms')}
                onChange={(val) => setValue('paymentTerms', val, { shouldValidate: true })}
                placeholder="Select Payment Terms"
              />
              {errors.paymentTerms && <p className="text-[11px] text-red-500 mt-1">{errors.paymentTerms.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">PO Type <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={[
                  { label: 'Trading', value: 'Trading' },
                  { label: 'Agency', value: 'Agency' }
                ]}
                value={watch('poType')}
                onChange={(val) => setValue('poType', val, { shouldValidate: true })}
                placeholder="Select Type"
                disabled
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Supplier Name <span className="text-red-500">*</span></Label>
              <Input {...register('supplierName')} className="h-9 bg-slate-50/50 border-slate-200 text-sm shadow-none text-slate-500" readOnly placeholder="Auto-filled from Order" />
              {errors.supplierName && <p className="text-[11px] text-red-500 mt-1">{errors.supplierName.message}</p>}
            </div>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-2">
              <Label className="text-[13px] font-semibold text-slate-700">Supplier Address</Label>
              <Textarea {...register('supplierAddress')} className="min-h-[40px] bg-slate-50/50 border-slate-200 text-sm shadow-none resize-none text-slate-500" readOnly placeholder="Auto-filled from Supplier" />
            </div>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-2">
              <Label className="text-[13px] font-semibold text-slate-700">Shipping Address <span className="text-red-500">*</span></Label>
              <Textarea {...register('shippingAddress')} className="min-h-[40px] bg-white border-slate-200 text-sm shadow-none resize-none" placeholder="Full Shipping Destination" />
              {errors.shippingAddress && <p className="text-[11px] text-red-500 mt-1">{errors.shippingAddress.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">SC NO</Label>
              <Input {...register('scNo')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter Sales Contract" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[13px] font-semibold text-slate-700">SC Date</Label>
                {scDate && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setValue('scDate', undefined, { shouldDirty: true });
                    }}
                    className="text-[10px] text-slate-400 hover:text-slate-600 underline cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <Popover>
                <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none" />}>
                  {scDate && parseDateSafe(scDate) ? format(parseDateSafe(scDate)!, "dd/MM/yyyy") : <span>Select Date</span>}
                  <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={scDate ? parseDateSafe(scDate) : undefined}
                    onSelect={(d) => setValue('scDate', d, { shouldDirty: true })}
                  />
                </PopoverContent>
              </Popover>
            </div>


            <div className="space-y-1.5">
              <Label className="text-[13px] font-semibold text-slate-700">Delivery Date <span className="text-red-500">*</span></Label>
              <input type="hidden" {...register('deliveryDate')} />
              <Popover>
                <PopoverTrigger render={<Button variant="outline" className={cn("w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none", errors.deliveryDate && "border-red-500 focus-visible:ring-red-500")} />}>
                  {deliveryDate ? format(deliveryDate, "dd/MM/yyyy") : <span>Expected Date</span>}
                  <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={deliveryDate || undefined} onSelect={(d) => setValue('deliveryDate', d as any, { shouldValidate: true })} />
                </PopoverContent>
              </Popover>
              {errors.deliveryDate && <p className="text-[11px] text-red-500 mt-1">{errors.deliveryDate.message as string}</p>}
            </div>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-2">
              <Label className="text-[13px] font-semibold text-slate-700">Special Instruction</Label>
              <Textarea {...register('specialInstruction')} className="min-h-[80px] bg-white border-slate-200 text-sm shadow-none" />
            </div>

            <div className="space-y-1.5 md:col-span-2 lg:col-span-2">
              <Label className="text-[13px] font-semibold text-slate-700">Terms & Conditions</Label>
              <Textarea {...register('termsConditions')} className="min-h-[80px] bg-white border-slate-200 text-sm shadow-none" placeholder="Default terms will be applied" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* PO Items Table */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
        <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
          <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
            <Package className="h-5 w-5 text-indigo-600" /> PO Item Details
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canAddRowComputed}
            className={cn(
              "gap-1.5 h-8 text-white px-3 shadow-sm text-xs",
              !canAddRowComputed
                ? "opacity-50 cursor-not-allowed bg-slate-400 border-slate-400 hover:bg-slate-400 hover:text-white"
                : "hover:text-white cursor-pointer"
            )}
            onClick={handleAddLine}
            style={canAddRowComputed ? { backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' } : undefined}
            title={
              !canAddRow
                ? "Please fill Article, PO Qty (>0) and Price before adding the next row"
                : isMaxProductsReached
                ? "All available products have already been added"
                : "Add a new PO item row"
            }
          >
            <Plus className="h-3.5 w-3.5" /> Add Line
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile View (<md) */}
          <div className="block md:hidden p-3 space-y-3">
            {fields.map((field, index) => {
              const articleVal = watch(`items.${index}.articleNo`) ?? field.articleNo ?? "";
              const hasArticle = !!(articleVal && String(articleVal).trim());
              const curQty = watch(`items.${index}.poQty`);
              const curPrice = watch(`items.${index}.price`);
              const item = watchItems?.[index];
              const q = Number(item?.poQty);
              const p = Number(item?.price);
              const hasValidTotal = hasArticle && !isNaN(q) && !isNaN(p) && !(q === 0 && p === 0);
              const rowTotal = hasValidTotal ? ((isNaN(q) || q < 0 ? 0 : q) * (isNaN(p) || p < 0 ? 0 : p)) : null;

              return (
                <div
                  key={field.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                        Sl. {index + 1}
                      </span>
                      {rowTotal !== null && (
                        <span className="text-xs font-bold text-primary font-mono" style={{ color: primaryColor }}>
                          Total: {selectedCurrencySymbol} {rowTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      className={cn(
                        "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                        fields.length <= 1 && "invisible"
                      )}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Article */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Article <span className="text-red-500">*</span>
                    </label>
                    <CustomSearchSelect
                      key={`${field.id}-${productsList.length}`}
                      options={getAvailableProducts(index)}
                      value={articleVal}
                      onChange={(val) => {
                        setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true, shouldDirty: true });
                        if (val) {
                          const selectedProd = fullProducts.find(p => String(p.id) === val);
                          if (selectedProd) {
                            const resolvedUom = getResolvedUomName(selectedProd.p_uom || selectedProd.uom, selectedProd, uoms);
                            setValue(`items.${index}.uom` as any, resolvedUom, { shouldValidate: true, shouldDirty: true });
                            setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '', { shouldDirty: true });
                            
                            const currentQty = watch(`items.${index}.poQty`);
                            if (currentQty === undefined || currentQty === null || (currentQty as any) === '' || Number(currentQty) === 0) {
                              setValue(`items.${index}.poQty` as any, 1, { shouldValidate: true, shouldDirty: true });
                            }
                            const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                            if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice))) {
                              setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true, shouldDirty: true });
                            } else {
                              const cPrice = watch(`items.${index}.price`);
                              if (cPrice === undefined || cPrice === null || (cPrice as any) === '') {
                                setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          }
                        } else {
                          setValue(`items.${index}.uom` as any, '', { shouldValidate: true, shouldDirty: true });
                          setValue(`items.${index}.description` as any, '', { shouldDirty: true });
                          setValue(`items.${index}.poQty` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                          setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                          setValue(`items.${index}.totalAmt` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                        }
                      }}
                      placeholder="Select Article"
                    />
                    {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                  </div>

                  {/* UOM & Description */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1 col-span-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                      <Input {...register(`items.${index}.uom`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none text-slate-500 pointer-events-none" readOnly />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                      <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Item description" />
                    </div>
                  </div>

                  {/* PO Qty & Price */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">PO Qty</label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        disabled={!hasArticle}
                        value={
                          !hasArticle
                            ? ''
                            : (curQty !== undefined && curQty !== null && (curQty as any) !== '' && !isNaN(Number(curQty)) ? curQty : '')
                        }
                        placeholder={hasArticle ? "1" : "—"}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                            e.preventDefault();
                          }
                        }}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData.getData('text');
                          if (pasteData.includes('-')) {
                            e.preventDefault();
                          }
                        }}
                        {...register(`items.${index}.poQty`, {
                          valueAsNumber: true,
                          min: { value: 0, message: 'PO Qty cannot be negative' }
                        })}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setValue(`items.${index}.poQty` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            setValue(`items.${index}.totalAmt` as any, 0, { shouldValidate: true, shouldDirty: true });
                            return;
                          }
                          const val = parseFloat(raw);
                          const safeVal = isNaN(val) || val < 0 ? 0 : val;
                          const currentPrice = Number(watch(`items.${index}.price`)) || 0;
                          setValue(`items.${index}.poQty` as any, safeVal, { shouldValidate: true, shouldDirty: true });
                          setValue(`items.${index}.totalAmt` as any, safeVal * currentPrice, { shouldValidate: true, shouldDirty: true });
                        }}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-2",
                          !hasArticle ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                          errors.items?.[index]?.poQty && "border-red-500 focus-visible:ring-red-500"
                        )}
                      />
                      {errors.items?.[index]?.poQty && <p className="text-[10px] text-red-500 mt-1 text-right">{errors.items[index]?.poQty?.message}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Price</label>
                      <Input
                        type="number"
                        step="0.0001"
                        min="0"
                        disabled={!hasArticle}
                        value={
                          !hasArticle
                            ? ''
                            : (curPrice !== undefined && curPrice !== null && (curPrice as any) !== '' && !isNaN(Number(curPrice)) ? curPrice : '')
                        }
                        placeholder={hasArticle ? "0.0000" : "—"}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                            e.preventDefault();
                          }
                        }}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData.getData('text');
                          if (pasteData.includes('-')) {
                            e.preventDefault();
                          }
                        }}
                        {...register(`items.${index}.price`, {
                          valueAsNumber: true,
                          min: { value: 0, message: 'Price cannot be negative' }
                        })}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            setValue(`items.${index}.totalAmt` as any, 0, { shouldValidate: true, shouldDirty: true });
                            return;
                          }
                          const val = parseFloat(raw);
                          const safeVal = isNaN(val) || val < 0 ? 0 : val;
                          const currentQty = Number(watch(`items.${index}.poQty`)) || 0;
                          setValue(`items.${index}.price` as any, safeVal, { shouldValidate: true, shouldDirty: true });
                          setValue(`items.${index}.totalAmt` as any, currentQty * safeVal, { shouldValidate: true, shouldDirty: true });
                        }}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-2",
                          !hasArticle ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                          errors.items?.[index]?.price && "border-red-500 focus-visible:ring-red-500"
                        )}
                      />
                      {errors.items?.[index]?.price && <p className="text-[10px] text-red-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                    </div>
                  </div>

                  {/* Design & Remarks */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Design</label>
                      <Input {...register(`items.${index}.design`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Design Ref" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                      <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop View (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <Table className="table-fixed w-full min-w-[1444px]">
              <TableHeader>
                <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                  <TableHead className="w-[52px] px-2 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                  <TableHead className="px-3 py-3 text-xs font-semibold text-slate-600 w-[320px]">Article <span className="text-red-500">*</span></TableHead>
                  <TableHead className="w-[88px] px-2 py-3 text-xs font-semibold text-slate-600 text-center">UOM</TableHead>
                  <TableHead className="w-[240px] px-3 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                  <TableHead className="w-[120px] text-right px-3 py-3 text-xs font-semibold text-slate-600">PO Qty</TableHead>
                  <TableHead className="w-[115px] text-right px-3 py-3 text-xs font-semibold text-slate-600">Price</TableHead>
                  <TableHead className="w-[130px] text-right px-3 py-3 text-xs font-semibold text-slate-600">Total Amt</TableHead>
                  <TableHead className="w-[165px] px-3 py-3 text-xs font-semibold text-slate-600">Design</TableHead>
                  <TableHead className="w-[150px] px-3 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                  <TableHead className="w-[64px] text-center px-2 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence initial={false}>
                  {fields.map((field, index) => {
                    const articleVal = watch(`items.${index}.articleNo`) ?? field.articleNo ?? "";
                    const hasArticle = !!(articleVal && String(articleVal).trim());
                    const curQty = watch(`items.${index}.poQty`);
                    const curPrice = watch(`items.${index}.price`);

                    return (
                      <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                        <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50">
                          {index + 1}
                        </TableCell>
                        <TableCell className="p-3">
                          <input type="hidden" {...register(`items.${index}.articleNo`)} />
                          <CustomSearchSelect
                            key={`${field.id}-${productsList.length}`}
                            options={getAvailableProducts(index)}
                            value={articleVal}
                            onChange={(val) => {
                              setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true, shouldDirty: true });
                              if (val) {
                                const selectedProd = fullProducts.find(p => String(p.id) === val);
                                if (selectedProd) {
                                  const resolvedUom = getResolvedUomName(selectedProd.p_uom || selectedProd.p_uom_id || selectedProd.uom, selectedProd, uoms);
                                  setValue(`items.${index}.uom` as any, resolvedUom, { shouldValidate: true, shouldDirty: true });
                                  setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '', { shouldDirty: true });
                                  
                                  const currentQty = watch(`items.${index}.poQty`);
                                  if (currentQty === undefined || currentQty === null || (currentQty as any) === '' || Number(currentQty) === 0) {
                                    setValue(`items.${index}.poQty` as any, 1, { shouldValidate: true, shouldDirty: true });
                                  }
                                  const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                                  if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice))) {
                                    setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true, shouldDirty: true });
                                  } else {
                                    const cPrice = watch(`items.${index}.price`);
                                    if (cPrice === undefined || cPrice === null || (cPrice as any) === '') {
                                      setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                                    }
                                  }
                                }
                              } else {
                                setValue(`items.${index}.uom` as any, '', { shouldValidate: true, shouldDirty: true });
                                setValue(`items.${index}.description` as any, '', { shouldDirty: true });
                                setValue(`items.${index}.poQty` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                                setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                                setValue(`items.${index}.totalAmt` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                              }
                            }}
                            placeholder="Select Article"
                          />
                          {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input {...register(`items.${index}.uom`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none text-slate-500 pointer-events-none" readOnly />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Item description" />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            min="0"
                            step="any"
                            disabled={!hasArticle}
                            value={
                              !hasArticle
                                ? ''
                                : (curQty !== undefined && curQty !== null && (curQty as any) !== '' && !isNaN(Number(curQty)) ? curQty : '')
                            }
                            placeholder={hasArticle ? "1" : "—"}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                                e.preventDefault();
                              }
                            }}
                            onPaste={(e) => {
                              const pasteData = e.clipboardData.getData('text');
                              if (pasteData.includes('-')) {
                                e.preventDefault();
                              }
                            }}
                            {...register(`items.${index}.poQty`, {
                              valueAsNumber: true,
                              min: { value: 0, message: 'PO Qty cannot be negative' }
                            })}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setValue(`items.${index}.poQty` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                                setValue(`items.${index}.totalAmt` as any, 0, { shouldValidate: true, shouldDirty: true });
                                return;
                              }
                              const val = parseFloat(raw);
                              const safeVal = isNaN(val) || val < 0 ? 0 : val;
                              const currentPrice = Number(watch(`items.${index}.price`)) || 0;
                              setValue(`items.${index}.poQty` as any, safeVal, { shouldValidate: true, shouldDirty: true });
                              setValue(`items.${index}.totalAmt` as any, safeVal * currentPrice, { shouldValidate: true, shouldDirty: true });
                            }}
                            className={cn(
                              "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-3",
                              !hasArticle ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                              errors.items?.[index]?.poQty && "border-red-500 focus-visible:ring-red-500"
                            )}
                          />
                          {errors.items?.[index]?.poQty && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.poQty?.message}</p>}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="0.0001"
                            min="0"
                            disabled={!hasArticle}
                            value={
                              !hasArticle
                                ? ''
                                : (curPrice !== undefined && curPrice !== null && (curPrice as any) !== '' && !isNaN(Number(curPrice)) ? curPrice : '')
                            }
                            placeholder={hasArticle ? "0.0000" : "—"}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                                e.preventDefault();
                              }
                            }}
                            onPaste={(e) => {
                              const pasteData = e.clipboardData.getData('text');
                              if (pasteData.includes('-')) {
                                e.preventDefault();
                              }
                            }}
                            {...register(`items.${index}.price`, {
                              valueAsNumber: true,
                              min: { value: 0, message: 'Price cannot be negative' }
                            })}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                                setValue(`items.${index}.totalAmt` as any, 0, { shouldValidate: true, shouldDirty: true });
                                return;
                              }
                              const val = parseFloat(raw);
                              const safeVal = isNaN(val) || val < 0 ? 0 : val;
                              const currentQty = Number(watch(`items.${index}.poQty`)) || 0;
                              setValue(`items.${index}.price` as any, safeVal, { shouldValidate: true, shouldDirty: true });
                              setValue(`items.${index}.totalAmt` as any, currentQty * safeVal, { shouldValidate: true, shouldDirty: true });
                            }}
                            className={cn(
                              "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-3",
                              !hasArticle ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                              errors.items?.[index]?.price && "border-red-500 focus-visible:ring-red-500"
                            )}
                          />
                          {errors.items?.[index]?.price && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                        </TableCell>
                        <TableCell className="text-right font-medium pr-4 text-slate-900 bg-slate-50/30 group-hover:bg-slate-50/50">
                          {(() => {
                            const item = watchItems?.[index];
                            const rowHasArticle = !!(item?.articleNo && String(item.articleNo).trim());
                            const q = Number(item?.poQty);
                            const p = Number(item?.price);
                            if (!rowHasArticle || isNaN(q) || isNaN(p) || (q === 0 && p === 0)) {
                              return <span className="text-slate-400">—</span>;
                            }
                            const safeQ = isNaN(q) || q < 0 ? 0 : q;
                            const safeP = isNaN(p) || p < 0 ? 0 : p;
                            return `${selectedCurrencySymbol} ${(safeQ * safeP).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                          })()}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input {...register(`items.${index}.design`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Design Ref" />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                        </TableCell>
                        <TableCell className="text-center p-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(index)}
                            disabled={fields.length === 1}
                            className={cn(
                              "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                              fields.length <= 1 && "invisible"
                            )}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </AnimatePresence>
              </TableBody>
            </Table>
          </div>
          <div className="bg-slate-50/50 p-4 border-t border-slate-200 flex justify-end">
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-slate-500">Total Amount</span>
              <span className="text-xl font-bold text-slate-900">
                {hasItemsEntered ? `${selectedCurrencySymbol} ${calculateTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : <span className="text-slate-400">—</span>}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <EntityAttachments
        entityType="trading_supplier_po"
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
            Supplier purchase order details have been modified. These changes will be recorded as an <strong>Amendment</strong>. Please enter the reason for this change.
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
            placeholder="Enter reason for supplier purchase order changes..."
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
  </div>
);
}
