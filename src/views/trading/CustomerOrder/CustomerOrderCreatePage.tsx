import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { apiClient } from '@/lib/api-client';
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
  User,
  Truck,
  CreditCard,
  FileText,
  Settings,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { dropdownService } from '@/services/dropdownService';
import { productCatalogService } from '@/services/config/productCatalogService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';

const requiredString = (fieldName: string) =>
  z.preprocess(
    (val) => (val === null || val === undefined ? '' : String(val).trim()),
    z.string({ message: `${fieldName} is required` }).min(1, `${fieldName} is required`)
  ) as unknown as z.ZodType<string>;

const orderSchema = z.object({
  salesCode: z.string().optional(),
  tradeType: requiredString('Order Type'),
  catalogSelection: requiredString('Catalog Selection'),
  salesPerson: requiredString('Sales Person'),
  salesGroup: z.string().optional(),
  orderDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({ message: 'Order Date is required' })
  ) as unknown as z.ZodType<Date>,

  customerName: requiredString('Customer Name'),
  customerPoNo: requiredString('Customer PO No'),
  customerPoDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({ message: 'Customer PO Date is required' })
  ) as unknown as z.ZodType<Date>,
  taxApplicable: z.boolean().optional().default(false),
  taxRemarks: z.string().optional(),

  supplierName: requiredString('Supplier Name'),

  quotationNo: z.string().optional(),
  currency: requiredString('Currency'),
  deliveryTerms: requiredString('Delivery Terms'),
  paymentTerms: requiredString('Payment Terms'),
  remarks: z.string().optional(),
  discountPercentage: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val)) ? 0 : Number(val)),
    z.number({ message: 'Discount must be a number' })
      .min(0, 'Discount percentage cannot be negative')
      .max(100, 'Discount percentage cannot exceed 100%')
  ).optional().nullable(),
  packingListType: z.string().optional(),
  netAmount: z.number().optional().default(0),

  items: z.array(z.object({
    articleNo: requiredString('Product Short Name'),
    uom: z.string().optional(),
    packingUom: z.string().optional(),
    price: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
      z.number({ message: 'Price is required' }).min(0, 'Price cannot be negative')
    ) as unknown as z.ZodType<number>,
    quantity: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
      z.number({ message: 'Quantity is required' })
        .min(0, 'Quantity cannot be negative')
        .refine((val) => val > 0, 'Quantity must be greater than 0')
    ) as unknown as z.ZodType<number>,
    discountPercentage: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val)) ? 0 : Number(val)),
      z.number({ message: 'Discount must be a number' })
        .min(0, 'Discount percentage cannot be negative')
        .max(100, 'Discount percentage cannot exceed 100%')
    ).optional(),
    description: z.string().optional(),
    remarks: z.string().optional(),
    design: z.string().optional(),
    total: z.number().optional().default(0),
    specification: z.array(z.object({
      name: z.string(),
      customerSpec: z.string().optional(),
      supplierSpec: z.string().optional()
    })).optional()
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof orderSchema>;

const parseProductSpecifications = (pQualityStandard: any): { name: string; customerSpec: string; supplierSpec: string }[] => {
  if (!pQualityStandard) return [];
  let list: any[] = [];
  if (typeof pQualityStandard === 'string') {
    try {
      const parsed = JSON.parse(pQualityStandard);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      list = pQualityStandard.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
  } else if (Array.isArray(pQualityStandard)) {
    list = pQualityStandard;
  }

  if (!Array.isArray(list) || list.length === 0) return [];

  return list.map((item: any) => {
    if (typeof item === 'string') {
      return { name: item, customerSpec: '', supplierSpec: '' };
    }
    if (typeof item === 'object' && item !== null) {
      return {
        name: item.name || item.parameter || item.parameter_name || item.title || '',
        customerSpec: item.customerSpec || item.customer_spec || item.order || item.standard || '',
        supplierSpec: item.supplierSpec || item.supplier_spec || ''
      };
    }
    return { name: String(item), customerSpec: '', supplierSpec: '' };
  }).filter(spec => spec.name.trim() !== '');
};

const getSpecsFromProduct = (prodMatch: any): { name: string; customerSpec: string; supplierSpec: string }[] => {
  if (prodMatch?.p_quality_standard) {
    const parsed = parseProductSpecifications(prodMatch.p_quality_standard);
    if (parsed.length > 0) return parsed;
  }
  return [];
};

export default function TradingCustomerOrderCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);

  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [activeSpecIndex, setActiveSpecIndex] = useState<number | null>(null);
  const [isOrderDateOpen, setIsOrderDateOpen] = useState(false);
  const [isPoDateOpen, setIsPoDateOpen] = useState(false);

  // Load existing trading order details (if editing)
  const { data: orderData, isLoading: loadingOrder } = useQuery({
    queryKey: ['tradingCustomerOrder', id],
    queryFn: () => tradingOrderService.getOrderById(id!),
    enabled: isEdit,
  });

  // Dropdowns fetching
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCustomers()
  });

  const { data: supData } = useQuery({
    queryKey: ['suppliers'],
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

  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const uomsList = useMemo(() => {
    return Array.isArray(uomData) ? uomData : (Array.isArray(uomData?.data) ? uomData.data : (uomData?.results || []));
  }, [uomData]);

  const getProductUom = (prod: any): string => {
    if (!prod) return 'PCS';
    if (prod.p_uom && typeof prod.p_uom === 'object') {
      const name = prod.p_uom.uom_name || prod.p_uom.name || prod.p_uom.label || prod.p_uom.uom_code;
      if (name) return String(name);
    }
    if (prod.p_uom !== undefined && prod.p_uom !== null && prod.p_uom !== '') {
      const pUomStr = String(prod.p_uom).trim();
      const match = uomsList.find((u: any) => String(u.id) === pUomStr || String(u.value) === pUomStr);
      if (match) return match.uom_name || match.name || match.label || match.uom_code || pUomStr;
      if (isNaN(Number(pUomStr))) return pUomStr;
    }
    if (prod.uom_name) return String(prod.uom_name);
    if (prod.uom && typeof prod.uom === 'object') {
      const name = prod.uom.uom_name || prod.uom.name || prod.uom.label;
      if (name) return String(name);
    }
    if (prod.uom && isNaN(Number(prod.uom))) return String(prod.uom);
    if (prod.p_packing_quantity_uom) return String(prod.p_packing_quantity_uom);
    return 'PCS';
  };

  const resolveUomLabel = (rawUom: any, prod?: any): string => {
    if (rawUom && typeof rawUom === 'object') {
      const name = rawUom.uom_name || rawUom.name || rawUom.label || rawUom.uom_code;
      if (name) return String(name);
    }
    const rawStr = rawUom !== undefined && rawUom !== null ? String(rawUom).trim() : '';
    if (rawStr) {
      const match = uomsList.find((u: any) => String(u.id) === rawStr || String(u.value) === rawStr);
      if (match) return match.uom_name || match.name || match.label || match.uom_code || rawStr;
      if (isNaN(Number(rawStr))) return rawStr;
    }
    return prod ? getProductUom(prod) : rawStr;
  };

  const getProductPackingUom = (prod: any): string => {
    if (!prod) return '';
    if (prod.p_packing_type && typeof prod.p_packing_type === 'object') {
      return String(prod.p_packing_type.name || prod.p_packing_type.uom_name || '');
    }
    const val =
      prod.p_packing_type ||
      prod.p_packing_quantity_uom ||
      prod.p_packing_uom ||
      prod.p_packing ||
      prod.packing ||
      prod.packing_uom ||
      '';
    return val !== undefined && val !== null ? String(val) : '';
  };

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const customers = useMemo(() => {
    return companiesList.map((item: any) => ({
      label: item.label || item.com_displayname || item.name || item.com_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [companiesList]);

  const suppliers = useMemo(() => {
    const list = Array.isArray(supData) ? supData : supData?.data || [];
    return list.map((item: any) => ({
      label: item.label || item.com_displayname || item.name || item.com_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [supData]);

  const [extraProducts, setExtraProducts] = useState<any[]>([]);

  const fullProducts = useMemo(() => {
    const base = Array.isArray(prodData) ? prodData : prodData?.data || [];
    const combined = [...base];
    extraProducts.forEach((ep) => {
      if (!combined.some(p => String(p.id) === String(ep.id))) {
        combined.push(ep);
      }
    });
    return combined;
  }, [prodData, extraProducts]);

  const productsList = useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: item.label || item.p_name || item.name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [fullProducts]);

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
      id: item.id,
      currency_code: item.currency_code,
      currency_name: item.currency_name,
      label: item.currency_code ? `${item.currency_code}${item.currency_name ? ` - ${item.currency_name}` : ''}` : (item.currency_name || item.currency_code || item.name || item.label || String(item.id)),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [curData]);

  const resolveTradingCurrencyId = (curr: any, list: any[] = currencies): number => {
    if (!curr && curr !== 0) return 1;
    const num = Number(curr);
    if (!isNaN(num) && num > 0) return num;
    const str = String(curr).trim().toUpperCase();
    if (!str) return 1;
    const matched = list.find((c: any) =>
      String(c.id) === str ||
      String(c.value) === str ||
      String(c.currency_code || '').toUpperCase() === str ||
      String(c.currency_name || '').toUpperCase() === str ||
      String(c.label || '').toUpperCase() === str ||
      String(c.label || '').toUpperCase().startsWith(str)
    );
    if (matched) {
      const mId = Number(matched.id || matched.value);
      if (!isNaN(mId) && mId > 0) return mId;
    }
    if (str.includes('INR') || str.includes('RUPEE')) return 1;
    if (str.includes('USD') || str.includes('DOLLAR')) return 2;
    if (str.includes('EUR') || str.includes('EURO')) return 3;
    if (str.includes('GBP') || str.includes('POUND')) return 4;
    return 1;
  };

  const salesPersons = useMemo(() => {
    const data = Array.isArray(spData) ? spData : spData?.data || [];
    return data.map((item: any) => ({
      label: item.label || item.display_name || item.username || item.name || item.first_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [spData]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(orderSchema) as any,
    defaultValues: {
      salesCode: 'Auto-generated',
      tradeType: '',
      catalogSelection: '',
      salesPerson: '',
      salesGroup: '',
      orderDate: new Date(),
      customerName: '',
      customerPoNo: '',
      customerPoDate: new Date(),
      taxApplicable: false,
      taxRemarks: '',
      supplierName: '',
      quotationNo: '',
      currency: '',
      deliveryTerms: '',
      paymentTerms: '',
      remarks: '',
      discountPercentage: 0,
      packingListType: '',
      netAmount: 0,
      items: [{ articleNo: '', uom: '', packingUom: '', description: '', price: '' as any, quantity: '' as any, discountPercentage: 0, remarks: '', design: '', total: 0, specification: [] }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchedItems = useWatch({ control, name: 'items' }) || [];
  const watchedDiscountPercentage = useWatch({ control, name: 'discountPercentage' }) || 0;
  const watchSalesPerson = watch('salesPerson');
  const watchCustomerName = watch('customerName');
  const watchCurrency = watch('currency');

  const currencySymbol = useMemo(() => {
    if (!watchCurrency) return '';
    const rawCurrencies = Array.isArray(curData) ? curData : curData?.data || [];
    return getCurrencySymbol(watchCurrency, rawCurrencies);
  }, [watchCurrency, curData]);

  const calculatedNetAmount = useMemo(() => {
    const rawTotal = (watchedItems || []).reduce((acc: number, item: any) => {
      const qty = Math.max(0, Number(item?.quantity) || 0);
      const price = Math.max(0, Number(item?.price) || 0);
      const disc = Math.max(0, Number(item?.discountPercentage) || 0);
      const lineTotal = qty * price;
      const lineDisc = lineTotal * (disc / 100);
      return acc + (lineTotal - lineDisc);
    }, 0);
    const overallDiscount = Math.max(0, Number(watchedDiscountPercentage) || 0);
    return rawTotal * (1 - overallDiscount / 100);
  }, [watchedItems, watchedDiscountPercentage]);

  const hasValidOrderTotal = useMemo(() => {
    if (calculatedNetAmount > 0) return true;
    const hasItems = (watchedItems || []).some(
      (item: any) =>
        item &&
        item.articleNo &&
        String(item.articleNo).trim() !== '' &&
        Number(item.quantity) > 0
    );
    if (hasItems) return true;
    const currentNet = Number(watch('netAmount')) || 0;
    if (currentNet > 0 && (watch('quotationNo') || isEdit)) return true;
    return false;
  }, [calculatedNetAmount, watchedItems, watch, isEdit]);

  const { data: customerOffersData } = useQuery({
    queryKey: ['customerOffersDropdown', watchCustomerName],
    queryFn: () => dropdownService.getCustomerOffersDropdown(watchCustomerName),
    enabled: !!watchCustomerName && watchCustomerName !== '-' && watchCustomerName !== '0',
  });

  const watchQuotationNo = watch('quotationNo');

  const quotations = useMemo(() => {
    const rawList = Array.isArray(customerOffersData) ? customerOffersData : (customerOffersData?.data || customerOffersData?.results || []);
    const list = rawList.map((item: any) => ({
      label: item.q_code || item.offer_code || String(item.id),
      value: item.q_code || item.offer_code || String(item.id),
      id: item.id,
      code: item.q_code || item.offer_code,
      totalValue: item.q_total_value !== undefined ? parseFloat(item.q_total_value) : undefined,
      raw: item
    }));

    if (watchQuotationNo && !list.some((q: any) => String(q.value) === String(watchQuotationNo) || String(q.id) === String(watchQuotationNo) || String(q.code) === String(watchQuotationNo))) {
      list.unshift({
        label: String(watchQuotationNo),
        value: String(watchQuotationNo),
        id: watchQuotationNo,
        code: String(watchQuotationNo),
        totalValue: undefined,
        raw: null
      });
    }

    return list;
  }, [customerOffersData, watchQuotationNo]);

  const handleQuotationChange = async (selectedVal: string) => {
    setValue('quotationNo', selectedVal);

    if (!selectedVal || selectedVal === '-') return;

    const matched = quotations.find((q: any) =>
      String(q.value) === String(selectedVal) ||
      String(q.id) === String(selectedVal) ||
      String(q.code) === String(selectedVal)
    );
    const quotationId = matched?.id || selectedVal;

    // 1. Immediately set Net Amount from quotation dropdown response
    const initialTotal = matched?.totalValue ?? (matched?.raw?.q_total_value !== undefined ? parseFloat(matched.raw.q_total_value) : undefined);
    if (initialTotal !== undefined && !isNaN(initialTotal)) {
      setValue('netAmount', initialTotal);
    }

    try {
      let response: any;
      try {
        response = await apiClient.get<any>(`/api/tradingapp/tblquotationheadertrading/?id=${quotationId}`);
      } catch (err) {
        response = await apiClient.get<any>(`/api/tradingapp/tblquotationheadertrading/${quotationId}/`);
      }

      const qData = response?.data?.results?.[0] || response?.results?.[0] || response?.data || response;
      if (!qData) return;

      // Update Net Amount from quotation header
      const qTotal = parseFloat(qData.q_total_value || '0');
      if (!isNaN(qTotal) && qTotal > 0) {
        setValue('netAmount', qTotal);
      }

      // Populate quotation header fields
      if (qData.q_currency_code) {
        const rawCurr = qData.q_currency_code;
        const resolvedId = resolveTradingCurrencyId(rawCurr, currencies);
        setValue('currency', String(resolvedId || rawCurr));
      }
      if (qData.q_delivery_terms) {
        setValue('deliveryTerms', qData.q_delivery_terms);
      }
      const ptId = qData.q_payment_terms?.id || qData.q_payment_terms;
      if (ptId) {
        setValue('paymentTerms', String(ptId));
      }
      const spId = qData.q_sales_person?.id || qData.q_sales_person;
      if (spId) {
        setValue('salesPerson', String(spId));
      }
      const catId = qData.q_catalog_id?.id || qData.q_catalog_id;
      if (catId) {
        setValue('catalogSelection', String(catId));
      }

      const lineItems = qData.TblQuotationheaderinQuotationdetailsTrading ||
                        qData.tblquotationheaderinquotationdetailstrading ||
                        qData.details ||
                        qData.items ||
                        qData.quotation_details ||
                        (Array.isArray(qData) ? qData : []);

      if (lineItems && lineItems.length > 0) {
        const newExtraProducts: any[] = [];
        const mappedItems = lineItems.map((item: any) => {
          const isObj = typeof item.qd_product_id === 'object' && item.qd_product_id !== null;
          const prodId = isObj ? item.qd_product_id.id : (item.qd_product_id || item.product_id?.id || item.product_id || item.product || '');
          const desc = item.qd_description || item.description || item.order_description || (isObj ? item.qd_product_id.p_name : '') || '';

          if (prodId) {
            newExtraProducts.push({
              id: prodId,
              p_name: desc || `Product #${prodId}`,
              name: desc || `Product #${prodId}`
            });
          }

          const qty = parseFloat(item.qd_quantity || item.quantity || item.qty || '0') || 1;
          const price = parseFloat(item.qd_unit_price || item.price || item.unit_price || '0') || 0;
          const amount = parseFloat(item.qd_amount || item.amount || '0') || 0;
          const gross = qty * price;

          let disc = parseFloat(item.qd_discount || item.discount || '0') || 0;
          if (disc === 0 && gross > 0 && amount > 0 && amount < gross) {
            disc = Math.round(((gross - amount) / gross) * 100);
          }
          const finalLineTotal = amount > 0 ? amount : (gross * (1 - disc / 100));

          const matchedProd = fullProducts.find(p => String(p.id) === String(prodId));
          const uom = resolveUomLabel(item.qd_uom || item.uom, matchedProd) || (isObj ? item.qd_product_id.p_uom?.uom_name : '') || 'PCS';
          const packingUom = item.qd_packing_uom || item.packing_uom || '';
          const remarks = item.qd_remarks || item.remarks || '';
          const design = item.qd_design || item.design_detail || item.design || '';
          const prodSpecs = getSpecsFromProduct(matchedProd);

          return {
            articleNo: String(prodId),
            uom: uom,
            packingUom: packingUom,
            description: desc,
            price: price,
            quantity: qty,
            discountPercentage: disc,
            remarks: remarks,
            design: design,
            total: finalLineTotal,
            specification: prodSpecs
          };
        });

        if (newExtraProducts.length > 0) {
          setExtraProducts(prev => [...prev, ...newExtraProducts]);
        }

        setValue('items', mappedItems);
        toast.success(`Loaded ${mappedItems.length} product(s) into Trading Order Content`);
      }
    } catch (error) {
      console.error('Failed to fetch products for quotation', error);
      toast.error('Failed to fetch quotation details');
    }
  };

  useEffect(() => {
    if (!uomsList || uomsList.length === 0) return;
    const currentItems = watch('items') || [];
    currentItems.forEach((it: any, idx: number) => {
      const rawStr = it?.uom !== undefined && it?.uom !== null ? String(it.uom).trim() : '';
      if (rawStr && !isNaN(Number(rawStr))) {
        const match = uomsList.find((u: any) => String(u.id) === rawStr || String(u.value) === rawStr);
        if (match) {
          const resolved = match.uom_name || match.name || match.label || match.uom_code || rawStr;
          setValue(`items.${idx}.uom` as any, resolved);
          if (initialValuesRef.current?.items?.[idx]) {
            initialValuesRef.current.items[idx].uom = resolved;
          }
        }
      }
    });
  }, [uomsList]);

  useEffect(() => {
    if (!fullProducts || fullProducts.length === 0) return;
    const currentItems = watch('items') || [];
    currentItems.forEach((it: any, idx: number) => {
      if (!it?.packingUom && it?.articleNo) {
        const matchedProd = fullProducts.find((p: any) => String(p.id) === String(it.articleNo));
        const fallbackPacking = getProductPackingUom(matchedProd);
        if (fallbackPacking) {
          setValue(`items.${idx}.packingUom` as any, fallbackPacking);
          if (initialValuesRef.current?.items?.[idx]) {
            initialValuesRef.current.items[idx].packingUom = fallbackPacking;
          }
        }
      }
    });
  }, [fullProducts]);

  useEffect(() => {
    if (watchSalesPerson) {
      const fetchSalesGroup = async () => {
        try {
          const response: any = await dropdownService.getSalesGroupDropdown(watchSalesPerson);
          const data = Array.isArray(response) ? response : (response.data || response.results || []);
          if (data && data.length > 0) {
            const orgName = data[0].org_name || data[0].label || data[0].name;
            if (orgName) {
              setValue('salesGroup', orgName);
            }
          }
        } catch (error) {
          console.error("Failed to fetch sales group", error);
        }
      };
      // Only fetch if we're not currently loading edit data, or if the value changed interactively
      fetchSalesGroup();
    }
  }, [watchSalesPerson, setValue]);

  const activeParameters = activeSpecIndex !== null ? (watch(`items.${activeSpecIndex}.specification`) || []) : [];

  const addParameter = () => {
    if (activeSpecIndex === null) return;
    setValue(`items.${activeSpecIndex}.specification`, [...activeParameters, { name: '', customerSpec: '', supplierSpec: '' }]);
  };

  const removeParameter = (idx: number) => {
    if (activeSpecIndex === null) return;
    setValue(`items.${activeSpecIndex}.specification`, activeParameters.filter((_: any, i: number) => i !== idx));
  };

  // Real-time calculation effect
  useEffect(() => {
    if (calculatedNetAmount > 0) {
      setValue('netAmount', calculatedNetAmount);
    }
  }, [calculatedNetAmount, setValue]);

  const initialValuesRef = useRef<any>(null);
  const [isAmendmentModalOpen, setIsAmendmentModalOpen] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [pendingSubmitData, setPendingSubmitData] = useState<FormValues | null>(null);

  const hasOrderDataChanged = (currentData: FormValues, initialData: any) => {
    if (!initialData) return true;
    const curItems = currentData.items || [];
    const initItems = initialData.items || [];
    if (curItems.length !== initItems.length) return true;

    for (let i = 0; i < curItems.length; i++) {
      const cur = curItems[i];
      const init = initItems[i];
      if (!init) return true;
      if (
        String(cur.articleNo || '') !== String(init.articleNo || '') ||
        Number(cur.price || 0) !== Number(init.price || 0) ||
        Number(cur.quantity || 0) !== Number(init.quantity || 0) ||
        Number(cur.discountPercentage || 0) !== Number(init.discountPercentage || 0) ||
        String(cur.uom || '') !== String(init.uom || '') ||
        String(cur.packingUom || '') !== String(init.packingUom || '') ||
        String(cur.description || '') !== String(init.description || '') ||
        String(cur.remarks || '') !== String(init.remarks || '') ||
        String(cur.design || '') !== String(init.design || '') ||
        JSON.stringify(cur.specification || []) !== JSON.stringify(init.specification || [])
      ) {
        return true;
      }
    }

    const curOrderDate = currentData.orderDate ? format(new Date(currentData.orderDate), 'yyyy-MM-dd') : '';
    const initOrderDate = initialData.orderDate ? format(new Date(initialData.orderDate), 'yyyy-MM-dd') : '';
    const curPoDate = currentData.customerPoDate ? format(new Date(currentData.customerPoDate), 'yyyy-MM-dd') : '';
    const initPoDate = initialData.customerPoDate ? format(new Date(initialData.customerPoDate), 'yyyy-MM-dd') : '';

    if (
      curOrderDate !== initOrderDate ||
      curPoDate !== initPoDate ||
      String(currentData.tradeType || '') !== String(initialData.tradeType || '') ||
      String(currentData.catalogSelection || '') !== String(initialData.catalogSelection || '') ||
      String(currentData.customerPoNo || '') !== String(initialData.customerPoNo || '') ||
      String(currentData.customerName || '') !== String(initialData.customerName || '') ||
      String(currentData.supplierName || '') !== String(initialData.supplierName || '') ||
      String(currentData.currency || '') !== String(initialData.currency || '') ||
      String(currentData.salesPerson || '') !== String(initialData.salesPerson || '') ||
      String(currentData.deliveryTerms || '') !== String(initialData.deliveryTerms || '') ||
      String(currentData.paymentTerms || '') !== String(initialData.paymentTerms || '') ||
      Number(currentData.discountPercentage || 0) !== Number(initialData.discountPercentage || 0) ||
      String(currentData.remarks || '') !== String(initialData.remarks || '')
    ) {
      return true;
    }

    return false;
  };

  // Sync edit data to form values
  useEffect(() => {
    if (isEdit && orderData) {
      const data = Array.isArray(orderData?.data || orderData) ? (orderData?.data || orderData)[0] : (orderData?.data || orderData);
      if (data) {
        setValue('salesCode', data.so_code || 'Auto-generated');
        if (data.so_order_date) {
          setValue('orderDate', new Date(data.so_order_date));
        }
        if (data.so_cus_po_date) {
          setValue('customerPoDate', new Date(data.so_cus_po_date));
        }
        if (data.so_order_type) {
          setValue('tradeType', data.so_order_type === 1 ? 'Import' : data.so_order_type === 2 ? 'Export' : data.so_order_type === 3 ? 'Local' : (data.so_order_type === 4 ? 'Trading' : ''));
        }
        const customerVal = data.so_cutomer_id?.id || data.so_cutomer_id || data.customer_id || data.customer;
        setValue('customerName', customerVal ? String(customerVal) : '');
        const supplierVal = data.so_supplier_id?.id || data.so_supplier_id || data.supplier_id || data.supplier_name || data.supplierName;
        setValue('supplierName', supplierVal ? String(supplierVal) : '');
        setValue('customerPoNo', data.so_cus_pono || '');
        setValue('currency', String(data.so_cus_currency?.id || data.so_cus_currency || ''));
        setValue('deliveryTerms', data.so_cus_delivery_terms || '');
        setValue('paymentTerms', String(data.so_cus_payment_term_id?.id || data.so_cus_payment_term_id || ''));
        setValue('discountPercentage', parseFloat(data.so_discount) || 0);
        setValue('remarks', data.so_remarks || '');
        setValue('catalogSelection', String(data.q_catalog_id?.id || data.q_catalog_id || ''));
        setValue('salesPerson', String(data.so_sales_person_id?.id || data.so_sales_person_id || ''));
        setValue('taxApplicable', data.so_tax_applicable === 1 || data.so_tax_applicable === true);
        setValue('taxRemarks', data.so_tax_remarks || '');
        setValue('salesGroup', data.so_sales_group || '');

        const rawQuotation = data.so_quotation_no || data.so_quotation_id || data.so_quotation || data.quotation_no || data.q_code || data.so_q_code || '';
        let quotationVal = '';
        if (typeof rawQuotation === 'object' && rawQuotation !== null) {
          quotationVal = rawQuotation.q_code || rawQuotation.offer_code || rawQuotation.code || rawQuotation.quotation_no || String(rawQuotation.id || '');
        } else {
          quotationVal = String(rawQuotation || '');
        }
        setValue('quotationNo', quotationVal);

        const rawPackingType = data.so_packing_list_type || data.so_packing_type || data.packing_list_type || data.packing_type || data.so_packing_list;
        let packingTypeVal = '';
        if (typeof rawPackingType === 'object' && rawPackingType !== null) {
          packingTypeVal = rawPackingType.name || rawPackingType.label || rawPackingType.value || rawPackingType.type || String(rawPackingType.id || '');
        } else if (rawPackingType !== undefined && rawPackingType !== null) {
          const str = String(rawPackingType).trim();
          if (str === '1') packingTypeVal = 'Yarn';
          else if (str === '2') packingTypeVal = 'Fabrics';
          else if (str === '3') packingTypeVal = 'Finished Items';
          else if (str.toLowerCase() === 'yarn') packingTypeVal = 'Yarn';
          else if (str.toLowerCase() === 'fabrics') packingTypeVal = 'Fabrics';
          else if (str.toLowerCase() === 'finished items' || str.toLowerCase() === 'finished_items') packingTypeVal = 'Finished Items';
          else packingTypeVal = str;
        }
        setValue('packingListType', packingTypeVal);

        let mappedItems: any[] = [];
        const orderItems = data.agen_trad_po_idFROMTblMasterOrderTrading || [];
        if (orderItems.length > 0) {
          mappedItems = orderItems.map((item: any, index: number) => {
            let parsedSpecs: any[] = [];
            if (item && item.qs_standard && typeof item.qs_standard === 'object' && !Array.isArray(item.qs_standard)) {
              if (item.qs_standard.qs_standard) {
                try {
                  parsedSpecs = JSON.parse(item.qs_standard.qs_standard);
                } catch (e) {
                  console.error('Failed to parse qs_standard', e);
                }
              }
            } else if (data.qs_standard && Array.isArray(data.qs_standard) && data.qs_standard.length > index) {
              const customerStandard = data.qs_standard[index];
              if (customerStandard && customerStandard.qs_standard) {
                try {
                  parsedSpecs = JSON.parse(customerStandard.qs_standard);
                } catch (e) {
                  console.error('Failed to parse qs_standard', e);
                }
              }
            } else if (item && Array.isArray(item.qs_standard)) {
              const customerStandard = item.qs_standard.find((qs: any) => qs.standard_type === 'Customer');
              if (customerStandard && customerStandard.qs_standard) {
                try {
                  parsedSpecs = JSON.parse(customerStandard.qs_standard);
                } catch (e) {
                  console.error('Failed to parse qs_standard', e);
                }
              }
            } else if (item && Array.isArray(item.specification)) {
              parsedSpecs = item.specification;
            }

            const prodId = String(item.product_id?.id || item.product_id || '');
            const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId);
            let finalSpecs = parsedSpecs;
            if (finalSpecs.length === 0 && matchedProd) {
              finalSpecs = getSpecsFromProduct(matchedProd);
            }

            return {
              articleNo: prodId,
              uom: resolveUomLabel(item.uom, matchedProd),
              packingUom: item.packing_uom || item.packing || getProductPackingUom(matchedProd) || '',
              description: item.order_description || item.product_id?.p_name || '',
              quantity: parseFloat(item.quantity || '0') || 1,
              price: parseFloat(item.price || '0') || 0,
              discountPercentage: parseFloat(item.discount || '0') || 0,
              remarks: item.remarks || '',
              design: item.design_detail || item.design || '',
              total: (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0) * (1 - (parseFloat(item.discount) || 0) / 100),
              specification: finalSpecs
            };
          });
          setValue('items', mappedItems);
        }

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            salesCode: data.so_code || 'Auto-generated',
            orderDate: data.so_order_date ? format(new Date(data.so_order_date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
            customerPoDate: data.so_cus_po_date ? format(new Date(data.so_cus_po_date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
            tradeType: data.so_order_type === 1 ? 'Import' : data.so_order_type === 2 ? 'Export' : data.so_order_type === 3 ? 'Local' : (data.so_order_type === 4 ? 'Trading' : ''),
            customerName: String(data.so_cutomer_id?.id || data.so_cutomer_id || ''),
            supplierName: String(data.so_supplier_id?.id || data.so_supplier_id || ''),
            customerPoNo: data.so_cus_pono || '',
            currency: String(data.so_cus_currency?.id || data.so_cus_currency || '1'),
            deliveryTerms: data.so_cus_delivery_terms || '',
            paymentTerms: String(data.so_cus_payment_term_id?.id || data.so_cus_payment_term_id || ''),
            discountPercentage: parseFloat(data.so_discount) || 0,
            remarks: data.so_remarks || '',
            catalogSelection: String(data.q_catalog_id?.id || data.q_catalog_id || ''),
            salesPerson: String(data.so_sales_person_id?.id || data.so_sales_person_id || ''),
            taxApplicable: data.so_tax_applicable === 1 || data.so_tax_applicable === true,
            taxRemarks: data.so_tax_remarks || '',
            salesGroup: data.so_sales_group || '',
            quotationNo: data.so_quotation_no || '',
            packingListType: data.so_packing_list_type || '',
            items: mappedItems
          };
        }
      }
    }
  }, [orderData, isEdit, setValue]);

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

  const onSubmit = async (data: FormValues) => {
    const hasNegativeValues = data.items?.some(item => 
      (Number(item.quantity) || 0) < 0 || (Number(item.price) || 0) < 0
    );
    if (hasNegativeValues) {
      toast.error('Price and Quantity cannot be negative values');
      return;
    }

    // Validate compulsory customer specifications
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      const prod = fullProducts.find((p: any) => String(p.id) === String(item.articleNo));
      const prodName = prod?.p_name || prod?.name || `Item #${i + 1}`;
      const specs = item.specification || [];

      if (!specs || specs.length === 0) {
        toast.error(`Customer specifications are compulsory. Please add specifications for ${prodName} (Item #${i + 1}).`);
        setActiveSpecIndex(i);
        setSpecModalOpen(true);
        return;
      }

      for (let sIdx = 0; sIdx < specs.length; sIdx++) {
        const spec = specs[sIdx];
        if (!spec.name || String(spec.name).trim() === '') {
          toast.error(`Parameter name cannot be blank in ${prodName} (Item #${i + 1}, Parameter #${sIdx + 1}).`);
          setActiveSpecIndex(i);
          setSpecModalOpen(true);
          return;
        }
        if (!spec.customerSpec || String(spec.customerSpec).trim() === '') {
          toast.error(`Customer specification is compulsory for "${spec.name}" in ${prodName} (Item #${i + 1}).`);
          setActiveSpecIndex(i);
          setSpecModalOpen(true);
          return;
        }
      }
    }

    if (!isEdit) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const orderDateObj = new Date(data.orderDate);
      orderDateObj.setHours(0, 0, 0, 0);
      if (orderDateObj < today) {
        toast.error("Order date cannot be in the past");
        return;
      }
    }

    if (isEdit && id) {
      setPendingSubmitData(data);
      setReasonError('');
      setIsAmendmentModalOpen(true);
      return;
    }

    await executeSubmit(data);
  };

  const executeSubmit = async (data: FormValues, reasonForAmendment?: string) => {
    setIsSubmitting(true);
    const currentUserId = (() => {
      try {
        const uStr = localStorage.getItem('userId') || localStorage.getItem('user_id');
        if (uStr) { const p = parseInt(uStr, 10); if (!isNaN(p) && p > 0) return p; }
        const objStr = localStorage.getItem('user');
        if (objStr) { const u = JSON.parse(objStr); const p = parseInt(u?.id || u?.user_id || u?.userId || '0', 10); if (!isNaN(p) && p > 0) return p; }
      } catch {}
      return 1;
    })();
    const nowIso = new Date().toISOString();

    try {
      const selectedQuotation = quotations.find((q: any) =>
        String(q.value) === String(data.quotationNo) ||
        String(q.code) === String(data.quotationNo) ||
        String(q.id) === String(data.quotationNo)
      );

      const quotationIdVal = selectedQuotation?.id ? Number(selectedQuotation.id) : (
        !isNaN(Number(data.quotationNo)) && Number(data.quotationNo) > 0 ? Number(data.quotationNo) : null
      );

      const resolvedTradingCurrencyId = resolveTradingCurrencyId(data.currency, currencies);
      const fullPayload: any = {
        so_code: data.salesCode !== 'Auto-generated' ? data.salesCode : undefined,
        so_order_date: format(data.orderDate, 'yyyy-MM-dd'),
        so_order_type: data.tradeType === 'Import' ? 1 : data.tradeType === 'Export' ? 2 : data.tradeType === 'Local' ? 3 : (data.tradeType === 'Trading' ? 4 : 1),
        so_cutomer_id: Number(data.customerName),
        so_supplier_id: Number(data.supplierName),
        so_cus_pono: data.customerPoNo,
        so_cus_po_date: data.customerPoDate.toISOString(),
        so_cus_currency: resolvedTradingCurrencyId,
        so_cus_payment_term_id: Number(data.paymentTerms),
        so_cus_delivery_terms: data.deliveryTerms,
        so_discount: (data.discountPercentage && !isNaN(data.discountPercentage)) ? Number(data.discountPercentage) : 0,
        so_remarks: data.remarks || "",
        so_sales_person_id: Number(data.salesPerson),
        q_catalog_id: Number(data.catalogSelection),
        so_approval: isEdit ? (orderData?.so_approval ?? 0) : 0,
        so_approver: 1,
        so_price_type: 1,
        so_tax_applicable: data.taxApplicable ? 1 : 0,
        so_tax_remarks: data.taxRemarks || "",
        so_sales_group: data.salesGroup || "",
        so_quotation_id: quotationIdVal || null,
        so_quotation_no: selectedQuotation?.code || data.quotationNo || "",
        so_packing_list_type: data.packingListType || "",
        so_product_type: 1,
        com_key: 1,
        last_updated_by: currentUserId,
        last_updated_date: nowIso,
        agen_trad_po_idFROMTblMasterOrderTrading: data.items.map((item: any) => {
          const selectedProductObj = fullProducts.find(p => String(p.id) === String(item.articleNo));
          const prodPackingFallback = selectedProductObj ? (
            typeof selectedProductObj.p_packing_type === 'object' && selectedProductObj.p_packing_type !== null
              ? (selectedProductObj.p_packing_type.name || selectedProductObj.p_packing_type.uom_name)
              : (selectedProductObj.p_packing_type || selectedProductObj.p_packing_quantity_uom || selectedProductObj.p_packing_uom || selectedProductObj.p_packing || selectedProductObj.packing || selectedProductObj.packing_uom)
          ) : '';

          const dynamicUom = (item.uom && item.uom.toUpperCase() !== 'PCS') ? item.uom : (getProductUom(selectedProductObj) || item.uom || '');
          const itemPacking = item.packingUom || item.packing || prodPackingFallback || data.packingListType || dynamicUom || '';

          return {
            product_id: Number(item.articleNo),
            uom: dynamicUom,
            packing: itemPacking,
            packing_uom: itemPacking,
            quantity: String(item.quantity),
            price: String(item.price),
            discount: String(item.discountPercentage || 0),
            currency_id: resolvedTradingCurrencyId,
            order_description: item.description || "",
            remarks: item.remarks || "",
            design_detail: item.design || "",
            design: item.design || "",
            agen_trad_po: (data.salesCode && data.salesCode !== 'Auto-generated') ? data.salesCode : (data.customerPoNo || "PO"),
            qs_standard: {
              qs_standard: JSON.stringify(item.specification || []),
              standard_type: "Customer"
            },
            last_updated_by: currentUserId,
            last_updated_date: nowIso
          };
        })
      };

      if (reasonForAmendment) {
        fullPayload.amendment_reason = reasonForAmendment;
        fullPayload.is_amend = true;
      }
      
      if (isEdit && id) {
        await tradingOrderService.updateOrder(id, fullPayload);
        toast.success(reasonForAmendment ? 'Trading customer order amended successfully!' : 'Trading customer order updated successfully!');
      } else {
        const createdRes: any = await tradingOrderService.createOrder(fullPayload);
        const createdId = createdRes?.id ?? createdRes?.data?.id ?? createdRes?.data?.data?.id;
        if (createdId && pendingAttachments.length > 0) {
          await mediaService.uploadPendingAttachments('trading_customer_order', createdId, pendingAttachments);
        }
        toast.success('Trading customer order created successfully!');
      }

      dropdownService.getProducts(true).catch(() => {});
      navigate('/trading/customer-order');
    } catch (error) {
      console.error('Error submitting trading order:', error);
      toast.error(isEdit ? 'Failed to update order' : 'Failed to create order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = (fieldErrors: any) => {
    console.error('Customer order validation errors:', fieldErrors);
    const getFirstErrorMessage = (err: any): string | null => {
      if (!err) return null;
      if (typeof err.message === 'string' && err.message) return err.message;
      if (Array.isArray(err)) {
        for (const item of err) {
          const msg = getFirstErrorMessage(item);
          if (msg) return msg;
        }
      } else if (typeof err === 'object') {
        for (const key of Object.keys(err)) {
          const msg = getFirstErrorMessage(err[key]);
          if (msg) return msg;
        }
      }
      return null;
    };

    const firstMsg = getFirstErrorMessage(fieldErrors);
    if (firstMsg) {
      toast.error(firstMsg);
    } else {
      toast.error('Please fill in all required fields');
    }
  };

  const orderDate = watch('orderDate');
  const poDate = watch('customerPoDate');
  const netAmount = watch('netAmount');

  if (isEdit && loadingOrder) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Order Details...</span>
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
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/customer-order">Customer Order</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Order' : 'Create Order'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <FileText className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Trading Customer Order' : 'Create Trading Customer Order'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/trading/customer-order')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Save Changes' : 'Save Order'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4 text-left">
      {/* Create Trading Order */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
        <CardContent className="p-3 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-4">
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Sales Code</Label>
              <Input {...register('salesCode')} readOnly placeholder="Auto-generated" className="h-9 bg-slate-100 border-slate-200 text-sm shadow-none text-slate-500" />
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Catalog Selection <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={catalogs}
                value={watch('catalogSelection')}
                onChange={(val) => setValue('catalogSelection' as any, val, { shouldValidate: true })}
                placeholder="Select Catalog"
              />
              {errors.catalogSelection && <p className="text-[11px] text-red-500 mt-1">{errors.catalogSelection.message}</p>}
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Sales Person <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={salesPersons}
                value={watch('salesPerson')}
                onChange={(val) => setValue('salesPerson' as any, val, { shouldValidate: true })}
                placeholder="Select Sales Person"
              />
              {errors.salesPerson && <p className="text-[11px] text-red-500 mt-1">{errors.salesPerson.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Sales Group</Label>
              <Input {...register('salesGroup')} placeholder="Enter Sales Group" className="h-9 bg-white border-slate-200 text-sm shadow-none" />
              {errors.salesGroup && <p className="text-[11px] text-red-500 mt-1">{errors.salesGroup.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Order Date <span className="text-red-500">*</span></Label>
              <Popover open={isOrderDateOpen} onOpenChange={setIsOrderDateOpen}>
                <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 text-sm shadow-none" />}>
                  {orderDate ? format(orderDate instanceof Date ? orderDate : new Date(orderDate), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy")}
                  <CalendarIcon className="h-4 w-4 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={orderDate ? (orderDate instanceof Date ? orderDate : new Date(orderDate)) : new Date()}
                    disabled={(date) => {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      const d = new Date(date);
                      d.setHours(0, 0, 0, 0);
                      return d < today;
                    }}
                    onSelect={(d) => {
                      if (d) {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const chosen = new Date(d);
                        chosen.setHours(0, 0, 0, 0);
                        if (chosen < today) {
                          toast.error("Order date cannot be in the past");
                          return;
                        }
                        setValue('orderDate', d, { shouldValidate: true });
                        setIsOrderDateOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.orderDate && <p className="text-[11px] text-red-500 mt-1">{errors.orderDate.message as string}</p>}
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Order Type <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={[
                  { label: "Trading", value: "Trading" },
                  { label: "Import", value: "Import" },
                  { label: "Export", value: "Export" },
                  { label: "Local", value: "Local" }
                ]}
                value={watch('tradeType') || ''}
                onChange={(val) => setValue('tradeType' as any, val, { shouldValidate: true })}
                placeholder="Select Order Type"
              />
              {errors.tradeType && <p className="text-[11px] text-red-500 mt-1">{errors.tradeType.message}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Customer & Supplier Details */}
      <div className="mt-6 mb-2">
        <h2 className="text-[20px] text-slate-600 font-normal">Customer & Supplier Details</h2>
      </div>
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
        <CardContent className="p-3 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-4">
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={customers}
                value={watch('customerName')}
                onChange={(val) => setValue('customerName' as any, val, { shouldValidate: true })}
                placeholder="Select Customer"
              />
              {errors.customerName && <p className="text-[11px] text-red-500 mt-1">{errors.customerName.message}</p>}
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Customer PO No <span className="text-red-500">*</span></Label>
              <Input {...register('customerPoNo')} placeholder="Enter PO No" className="h-9 bg-white border-slate-200 text-sm shadow-none" />
              {errors.customerPoNo && <p className="text-[11px] text-red-500 mt-1">{errors.customerPoNo.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Customer PO Date <span className="text-red-500">*</span></Label>
              <Popover open={isPoDateOpen} onOpenChange={setIsPoDateOpen}>
                <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 text-sm shadow-none" />}>
                  {poDate ? format(poDate instanceof Date ? poDate : new Date(poDate), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy")}
                  <CalendarIcon className="h-4 w-4 opacity-50" />
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={poDate ? (poDate instanceof Date ? poDate : new Date(poDate)) : new Date()}
                    onSelect={(d) => {
                      if (d) {
                        setValue('customerPoDate', d, { shouldValidate: true });
                        setIsPoDateOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              {errors.customerPoDate && <p className="text-[11px] text-red-500 mt-1">{errors.customerPoDate.message as string}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 text-left flex items-center pt-6">
                <div className="flex items-center space-x-2">
                  <input type="checkbox" id="taxApplicable" {...register('taxApplicable')} className="h-4 w-4 rounded border-slate-300" />
                  <Label htmlFor="taxApplicable" className="text-[13px] font-semibold text-slate-700">Tax Applicable</Label>
                </div>
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Tax Remarks</Label>
                <Input {...register('taxRemarks')} placeholder="Please Enter Remarks for Tax Applicability" className="h-9 bg-white border-slate-200 text-sm shadow-none italic text-slate-400 placeholder:italic placeholder:text-slate-300" />
              </div>
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Supplier Name <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={suppliers}
                value={watch('supplierName')}
                onChange={(val) => setValue('supplierName' as any, val, { shouldValidate: true })}
                placeholder="Select Supplier"
              />
              {errors.supplierName && <p className="text-[11px] text-red-500 mt-1">{errors.supplierName.message}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* General */}
      <div className="mt-6 mb-2">
        <h2 className="text-[20px] text-slate-600 font-normal">General</h2>
      </div>
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
        <CardContent className="p-3 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-4">
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Quotation No</Label>
              <CustomSearchSelect
                options={quotations}
                value={watch('quotationNo')}
                onChange={(val) => handleQuotationChange(val)}
                placeholder="Select Quotation No"
              />
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Currency <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={currencies}
                value={watch('currency')}
                onChange={(val) => setValue('currency' as any, val, { shouldValidate: true })}
                placeholder="Select Currency"
              />
              {errors.currency && <p className="text-[11px] text-red-500 mt-1">{errors.currency.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Delivery Terms <span className="text-red-500">*</span></Label>
              <Input {...register('deliveryTerms')} placeholder="Enter Delivery Terms" className="h-9 bg-white border-slate-200 text-sm shadow-none" />
              {errors.deliveryTerms && <p className="text-[11px] text-red-500 mt-1">{errors.deliveryTerms.message}</p>}
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Payment Terms <span className="text-red-500">*</span></Label>
              <CustomSearchSelect
                options={paymentTermsList}
                value={watch('paymentTerms')}
                onChange={(val) => setValue('paymentTerms' as any, val, { shouldValidate: true })}
                placeholder="Select Payment Terms"
              />
              {errors.paymentTerms && <p className="text-[11px] text-red-500 mt-1">{errors.paymentTerms.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Remarks</Label>
              <Input {...register('remarks')} placeholder="Enter Remarks" className="h-9 bg-white border-slate-200 text-sm shadow-none" />
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Discount(%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e') e.preventDefault();
                }}
                {...register('discountPercentage', { valueAsNumber: true })}
                placeholder="0.00"
                className={cn("h-9 bg-white border-slate-200 text-sm shadow-none", errors.discountPercentage && "border-red-500")}
              />
              {errors.discountPercentage && <p className="text-[11px] text-red-500 mt-1">{errors.discountPercentage.message}</p>}
            </div>

            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Packing list Type</Label>
              <CustomSearchSelect
                options={[
                  { label: "Yarn", value: "Yarn" },
                  { label: "Fabrics", value: "Fabrics" },
                  { label: "Finished Items", value: "Finished Items" }
                ]}
                value={watch('packingListType')}
                onChange={(val) => setValue('packingListType' as any, val)}
                placeholder="Select Packing List Type"
              />
            </div>
            <div className="space-y-1.5 text-left">
              <Label className="text-[13px] font-semibold text-slate-700">Net Amount</Label>
              <Input
                readOnly
                value={hasValidOrderTotal ? (calculatedNetAmount > 0 ? calculatedNetAmount : (watch('netAmount') || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}
                placeholder="—"
                className="h-9 bg-slate-100 border-slate-200 text-sm shadow-none text-right font-medium text-slate-700 placeholder:text-slate-400 placeholder:text-right"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Order Details Line Items Table */}
      <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
        <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5 text-indigo-600" /> Trading Order Content
            </CardTitle>
            {((errors.items as any)?.message || errors.items?.root?.message) && (
              <p className="text-[11px] text-red-500 mt-0.5 font-medium">
                {(errors.items as any)?.message || errors.items?.root?.message}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 h-8 text-white hover:text-white px-3 shadow-sm text-xs"
            onClick={() => append({ articleNo: '', uom: '', packingUom: '', description: '', price: '' as any, quantity: '' as any, discountPercentage: 0, remarks: '', design: '', total: 0, specification: [] })}
            style={{ backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' }}
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {/* Mobile View (<md) */}
          <div className="block md:hidden p-3 space-y-3">
            {fields.map((field, index) => {
              const prodVal = watch(`items.${index}.articleNo`);
              const hasProduct = !!String(prodVal || '').trim();
              const priceVal = Number(watchedItems[index]?.price) || 0;
              const qtyVal = Number(watchedItems[index]?.quantity) || 0;
              const discVal = Number(watchedItems[index]?.discountPercentage) || 0;
              const lineTotal = (priceVal * qtyVal) * (1 - discVal / 100);

              return (
                <div
                  key={field.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                        #{index + 1}
                      </span>
                      {hasProduct && (
                        <span className="text-xs font-bold text-primary font-mono">
                          {currencySymbol ? `${currencySymbol} ` : ''}{lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1 px-2 text-slate-600 border-slate-200"
                        onClick={async () => {
                          const currentSpecs = watch(`items.${index}.specification`);
                          const prodId = watch(`items.${index}.articleNo`);
                          if ((!currentSpecs || currentSpecs.length === 0) && prodId) {
                            let initialSpecs: any[] = [];
                            const prodMatch = fullProducts.find((p: any) => String(p.id) === String(prodId));
                            if (prodMatch?.p_quality_standard) {
                              initialSpecs = getSpecsFromProduct(prodMatch);
                            }
                            if (initialSpecs.length === 0) {
                              try {
                                const res = await productCatalogService.getProductById(prodId);
                                const freshProd = (res as any)?.data?.data || (res as any)?.data || res;
                                if (freshProd?.p_quality_standard) {
                                  initialSpecs = parseProductSpecifications(freshProd.p_quality_standard);
                                  if (prodMatch) {
                                    prodMatch.p_quality_standard = freshProd.p_quality_standard;
                                  }
                                }
                              } catch (e) {
                                console.warn("Could not fetch product specs from API", e);
                              }
                            }
                            if (initialSpecs.length > 0) {
                              setValue(`items.${index}.specification`, initialSpecs);
                            }
                          }
                          setActiveSpecIndex(index);
                          setSpecModalOpen(true);
                        }}
                      >
                        <Settings className="h-3 w-3 text-indigo-500" />
                        Specs
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                          fields.length === 1 && "invisible"
                        )}
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Product */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Product Short Name <span className="text-red-500">*</span>
                    </label>
                    {(() => {
                      const rowArticleNo = String(watch(`items.${index}.articleNo`) ?? watchedItems?.[index]?.articleNo ?? '');
                      const availableProducts = productsList.filter((p) => {
                        const pVal = String(p.value);
                        if (rowArticleNo && pVal === rowArticleNo) return true;
                        return !watchedItems.some(
                          (it: any, i: number) => i !== index && Boolean(it?.articleNo) && String(it.articleNo) === pVal
                        );
                      });

                      return (
                        <CustomSearchSelect
                          options={availableProducts}
                          value={watch(`items.${index}.articleNo`) ?? ""}
                          onChange={(val) => {
                            if (!val) {
                              setValue(`items.${index}.articleNo` as any, '', { shouldValidate: true });
                              setValue(`items.${index}.uom` as any, '');
                              setValue(`items.${index}.packingUom` as any, '');
                              setValue(`items.${index}.description` as any, '');
                              setValue(`items.${index}.price` as any, '' as any);
                              setValue(`items.${index}.quantity` as any, '' as any);
                              return;
                            }
                            const isDuplicate = watchedItems.some(
                              (it: any, i: number) => i !== index && Boolean(it?.articleNo) && String(it.articleNo) === String(val)
                            );
                            if (isDuplicate) {
                              toast.error('This product is already selected in another row.');
                              return;
                            }
                            setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                            const selectedProd = fullProducts.find(p => String(p.id) === val);
                            if (selectedProd) {
                              setValue(`items.${index}.uom` as any, getProductUom(selectedProd));
                              const prodPacking = typeof selectedProd.p_packing_type === 'object' && selectedProd.p_packing_type !== null
                                ? (selectedProd.p_packing_type.name || selectedProd.p_packing_type.uom_name)
                                : (selectedProd.p_packing_type || selectedProd?.p_packing_quantity_uom || selectedProd.p_packing_uom || selectedProd.p_packing || selectedProd.packing || selectedProd.packing_uom || '');
                              if (prodPacking) {
                                setValue(`items.${index}.packingUom` as any, prodPacking);
                              }
                              setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '');
                              setValue(`items.${index}.price` as any, parseFloat(selectedProd.p_base_price || selectedProd.price || '0'), { shouldValidate: true });

                              const currentQty = watch(`items.${index}.quantity`);
                              if (!currentQty || Number(currentQty) <= 0) {
                                setValue(`items.${index}.quantity` as any, 1, { shouldValidate: true });
                              }

                              const productSpecs = getSpecsFromProduct(selectedProd);
                              setValue(`items.${index}.specification`, productSpecs);
                            }
                          }}
                          placeholder="Select Product"
                        />
                      );
                    })()}
                    {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message as string}</p>}
                  </div>

                  {/* UOM & Packing UOM */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                      <Input {...register(`items.${index}.uom`)} className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none" placeholder="UOM" readOnly />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Packing UOM</label>
                      <Input
                        {...register(`items.${index}.packingUom`)}
                        className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none cursor-not-allowed"
                        placeholder="Packing UOM"
                        readOnly
                        tabIndex={-1}
                        onKeyDown={(e) => e.preventDefault()}
                        onPaste={(e) => e.preventDefault()}
                      />
                    </div>
                  </div>

                  {/* Price, Qty, Discount (%) */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Price</label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        disabled={!hasProduct}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'Subtract') e.preventDefault();
                        }}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData.getData('text');
                          if (pasteData.includes('-')) e.preventDefault();
                        }}
                        {...register(`items.${index}.price`, {
                          valueAsNumber: true,
                          min: { value: 0, message: 'Price cannot be negative' }
                        })}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-2",
                          !hasProduct ? "bg-slate-50/80 text-slate-400 cursor-not-allowed" : "bg-white",
                          errors.items?.[index]?.price && "border-red-500"
                        )}
                        placeholder="0.00"
                      />
                      {errors.items?.[index]?.price && (
                        <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">{errors.items[index]?.price?.message}</p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Qty <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="number"
                        min="0"
                        disabled={!hasProduct}
                        onKeyDown={(e) => {
                          if (e.key === '-' || e.key === 'Subtract' || e.key === 'e' || e.key === 'E') e.preventDefault();
                        }}
                        onPaste={(e) => {
                          const pasteData = e.clipboardData.getData('text');
                          if (pasteData.includes('-')) e.preventDefault();
                        }}
                        {...register(`items.${index}.quantity`, {
                          valueAsNumber: true,
                          min: { value: 0, message: 'Quantity cannot be negative' }
                        })}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-2",
                          !hasProduct ? "bg-slate-50/80 text-slate-400 cursor-not-allowed" : "bg-white",
                          errors.items?.[index]?.quantity && "border-red-500"
                        )}
                        placeholder="1"
                      />
                      {errors.items?.[index]?.quantity && (
                        <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">{errors.items[index]?.quantity?.message}</p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Disc (%)</label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        disabled={!hasProduct}
                        {...register(`items.${index}.discountPercentage`, { valueAsNumber: true })}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-2",
                          !hasProduct ? "bg-slate-50/80 text-slate-400 cursor-not-allowed" : "bg-white",
                          errors.items?.[index]?.discountPercentage && "border-red-500"
                        )}
                        placeholder="0"
                      />
                    </div>
                  </div>

                  {/* Description, Remarks, Design */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                    <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Description" />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                      <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Design</label>
                      <Input {...register(`items.${index}.design`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Design" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop View (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <Table className="table-fixed w-full min-w-[1500px]">
            <TableHeader>
              <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">S.No</TableHead>
                <TableHead className="w-[300px] px-4 py-3 text-xs font-semibold text-slate-600">Product Short Name <span className="text-red-500">*</span></TableHead>
                <TableHead className="w-24 px-4 py-3 text-xs font-semibold text-slate-600 text-center">UOM</TableHead>
                <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600 text-center">Packing UOM</TableHead>
                <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600">Price</TableHead>
                <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600">Quantity <span className="text-red-500">*</span></TableHead>
                <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600">Discount(%)</TableHead>
                <TableHead className="w-[300px] px-4 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                <TableHead className="w-[250px] px-4 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Design</TableHead>
                <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-6">Total {currencySymbol ? `(${currencySymbol.trim()})` : ''}</TableHead>
                <TableHead className="w-32 text-center px-4 py-3 text-xs font-semibold text-slate-600">Specification</TableHead>
                <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fields.map((field, index) => {
                const prodVal = watch(`items.${index}.articleNo`);
                const hasProduct = !!String(prodVal || '').trim();
                const rowArticleNo = String(prodVal ?? watchedItems?.[index]?.articleNo ?? '');
                const availableProducts = productsList.filter((p) => {
                  const pVal = String(p.value);
                  if (rowArticleNo && pVal === rowArticleNo) return true;
                  return !watchedItems.some(
                    (it: any, i: number) => i !== index && Boolean(it?.articleNo) && String(it.articleNo) === pVal
                  );
                });
                return (
                <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                  <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50 w-[250px] max-w-[250px]">
                    {index + 1}
                  </TableCell>
                  <TableCell className="p-3">
                    <CustomSearchSelect
                      options={availableProducts}
                      value={watch(`items.${index}.articleNo`) ?? ""}
                      onChange={async (val) => {
                        if (!val) {
                          setValue(`items.${index}.articleNo` as any, '', { shouldValidate: true });
                          setValue(`items.${index}.uom` as any, '');
                          setValue(`items.${index}.packingUom` as any, '');
                          setValue(`items.${index}.description` as any, '');
                          setValue(`items.${index}.price` as any, '' as any);
                          setValue(`items.${index}.quantity` as any, '' as any);
                          return;
                        }
                        const isDuplicate = watchedItems.some(
                          (it: any, i: number) => i !== index && Boolean(it?.articleNo) && String(it.articleNo) === String(val)
                        );
                        if (isDuplicate) {
                          toast.error('This product is already selected in another row.');
                          return;
                        }
                        setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                        const selectedProd = fullProducts.find(p => String(p.id) === val);
                        if (selectedProd) {
                          setValue(`items.${index}.uom` as any, getProductUom(selectedProd));
                          const prodPacking = typeof selectedProd.p_packing_type === 'object' && selectedProd.p_packing_type !== null
                            ? (selectedProd.p_packing_type.name || selectedProd.p_packing_type.uom_name)
                            : (selectedProd.p_packing_type || selectedProd?.p_packing_quantity_uom || selectedProd.p_packing_uom || selectedProd.p_packing || selectedProd.packing || selectedProd.packing_uom || '');
                          if (prodPacking) {
                            setValue(`items.${index}.packingUom` as any, prodPacking);
                          }
                          setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '');
                          setValue(`items.${index}.price` as any, parseFloat(selectedProd.p_base_price || selectedProd.price || '0'), { shouldValidate: true });
                          
                          const currentQty = watch(`items.${index}.quantity`);
                          if (!currentQty || Number(currentQty) <= 0) {
                            setValue(`items.${index}.quantity` as any, 1, { shouldValidate: true });
                          }

                          let productSpecs = getSpecsFromProduct(selectedProd);
                          if (!productSpecs || productSpecs.length === 0) {
                            try {
                              const res = await productCatalogService.getProductById(val);
                              const freshProd = (res as any)?.data?.data || (res as any)?.data || res;
                              if (freshProd?.p_quality_standard) {
                                productSpecs = parseProductSpecifications(freshProd.p_quality_standard);
                                selectedProd.p_quality_standard = freshProd.p_quality_standard;
                              }
                            } catch (e) {
                              console.warn("Could not fetch product specs from API", e);
                            }
                          }
                          setValue(`items.${index}.specification` as any, productSpecs);
                        } else {
                          setValue(`items.${index}.uom` as any, '');
                          setValue(`items.${index}.packingUom` as any, '');
                          setValue(`items.${index}.description` as any, '');
                          setValue(`items.${index}.price` as any, '' as any);
                          setValue(`items.${index}.quantity` as any, '' as any);
                        }
                      }}
                      placeholder="Select Article"
                    />
                    {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      {...register(`items.${index}.uom`)}
                      className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none"
                      readOnly
                      placeholder="UOM"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      {...register(`items.${index}.packingUom`)}
                      className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none cursor-not-allowed"
                      readOnly
                      tabIndex={-1}
                      onKeyDown={(e) => e.preventDefault()}
                      onPaste={(e) => e.preventDefault()}
                      placeholder="Packing UOM"
                    />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      step="0.0001"
                      min="0"
                      disabled={!hasProduct}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'Subtract') e.preventDefault();
                      }}
                      onPaste={(e) => {
                        const pasteData = e.clipboardData.getData('text');
                        if (pasteData.includes('-')) e.preventDefault();
                      }}
                      {...register(`items.${index}.price`, {
                        valueAsNumber: true,
                        min: { value: 0, message: 'Price cannot be negative' }
                      })}
                      placeholder={!hasProduct ? "—" : "0.00"}
                      className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", !hasProduct && "bg-slate-50 text-slate-400 cursor-not-allowed", errors.items?.[index]?.price && "border-red-500")}
                    />
                    {hasProduct && errors.items?.[index]?.price && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      min="0"
                      disabled={!hasProduct}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'Subtract' || e.key === 'e' || e.key === 'E') e.preventDefault();
                      }}
                      onPaste={(e) => {
                        const pasteData = e.clipboardData.getData('text');
                        if (pasteData.includes('-')) e.preventDefault();
                      }}
                      {...register(`items.${index}.quantity`, {
                        valueAsNumber: true,
                        min: { value: 0, message: 'Quantity cannot be negative' }
                      })}
                      placeholder={!hasProduct ? "—" : "1"}
                      className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", !hasProduct && "bg-slate-50 text-slate-400 cursor-not-allowed", errors.items?.[index]?.quantity && "border-red-500")}
                    />
                    {hasProduct && errors.items?.[index]?.quantity && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                  </TableCell>
                  <TableCell className="p-3">
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      disabled={!hasProduct}
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e') e.preventDefault();
                      }}
                      {...register(`items.${index}.discountPercentage`, { valueAsNumber: true })}
                      className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", !hasProduct && "bg-slate-50 text-slate-400 cursor-not-allowed", errors.items?.[index]?.discountPercentage && "border-red-500")}
                      placeholder="0"
                    />
                    {hasProduct && errors.items?.[index]?.discountPercentage && (
                      <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.discountPercentage?.message}</p>
                    )}
                  </TableCell>
                  <TableCell className="p-3">
                    <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Description" />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                  </TableCell>
                  <TableCell className="p-3">
                    <Input {...register(`items.${index}.design`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Design" />
                  </TableCell>
                  <TableCell className="text-right font-medium text-slate-900 pr-6 p-3 font-mono">
                    {currencySymbol ? `${currencySymbol} ` : ''}{(((Number(watchedItems[index]?.price) || 0) * (Number(watchedItems[index]?.quantity) || 0)) * (1 - (Number(watchedItems[index]?.discountPercentage) || 0) / 100)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </TableCell>
                  <TableCell className="text-center p-3">
                    {(() => {
                      const itemSpecs = watch(`items.${index}.specification`) || [];
                      const totalCount = itemSpecs.length;
                      const filledCount = itemSpecs.filter((s: any) => String(s.customerSpec || '').trim() !== '').length;
                      const isComplete = totalCount > 0 && filledCount === totalCount;
                      const hasProd = !!String(watchedItems[index]?.articleNo || '').trim();

                      if (!hasProd) {
                        return (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled
                            className="h-8 w-full text-xs gap-1.5 shadow-sm text-slate-400 border-slate-200 bg-slate-50 cursor-not-allowed"
                          >
                            <Settings className="h-3.5 w-3.5 text-slate-400" />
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
                            className="h-8 w-full text-xs gap-1.5 shadow-sm text-indigo-700 border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100"
                            onClick={() => {
                              setActiveSpecIndex(index);
                              setSpecModalOpen(true);
                            }}
                          >
                            <Plus className="h-3.5 w-3.5 text-indigo-600" />
                            Add Specs
                          </Button>
                        );
                      }
                      if (isComplete) {
                        return (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 w-full text-xs gap-1.5 shadow-sm text-emerald-700 border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100"
                            onClick={() => {
                              setActiveSpecIndex(index);
                              setSpecModalOpen(true);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Specs ({filledCount})
                          </Button>
                        );
                      }
                      return (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 w-full text-xs gap-1.5 shadow-sm text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100 font-bold animate-pulse"
                          onClick={() => {
                            setActiveSpecIndex(index);
                            setSpecModalOpen(true);
                          }}
                        >
                          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                          Specs * ({filledCount}/{totalCount})
                        </Button>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-center p-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                        fields.length === 1 && "invisible"
                      )}
                      onClick={() => remove(index)}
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

          {/* Table Footer */}
          <div className="bg-slate-50/40 py-4 px-6 border-t flex flex-col sm:flex-row items-center justify-between">
            <div className="flex items-center text-indigo-600 text-xs font-semibold">
              <Info className="h-4 w-4 mr-2" />
              Note: Fields marked with <span className="text-red-500 mx-1">*</span> are mandatory
            </div>
            <div className="flex items-center gap-10 mt-4 sm:mt-0">
              <div className="text-[13px] font-bold text-slate-800">
                Total Items: {fields?.length || 0}
              </div>
              <div className="text-[13px] font-bold text-slate-800 flex items-center gap-3">
                Order Grand Total:
                {hasValidOrderTotal ? (
                  <span className="text-lg font-black text-indigo-700 font-mono">
                    {currencySymbol ? `${currencySymbol} ` : ''}{(calculatedNetAmount > 0 ? calculatedNetAmount : (watch('netAmount') || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                ) : (
                  <span className="text-base font-bold text-slate-400 font-mono" title="Awaiting order items">
                    —
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <EntityAttachments
        entityType="trading_customer_order"
        entityId={isEdit ? id : undefined}
        pendingFiles={pendingAttachments}
        onPendingFilesChange={setPendingAttachments}
        title="Order Attachments"
      />
    </form>

    {/* Specification Dialog */}
    <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
      <DialogContent className="max-w-4xl bg-white border-0 p-0 shadow-2xl rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white text-indigo-600 rounded-lg flex items-center justify-center border border-slate-200 shadow-sm">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-800 leading-tight">
                  Customer Order Specifications
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  Compulsory *
                </span>
              </div>
              <p className="text-[13px] font-medium text-slate-500 mt-0.5">
                {activeSpecIndex !== null && (
                  watch(`items.${activeSpecIndex}.description`) ||
                  (() => {
                    const pid = watch(`items.${activeSpecIndex}.articleNo`);
                    const prod = fullProducts.find((p: any) => String(p.id) === String(pid));
                    return prod?.p_name || prod?.name || `Item #${activeSpecIndex + 1}`;
                  })()
                )}
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={addParameter}
            variant="outline"
            className="bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 shadow-sm h-9 px-4 rounded-lg text-[13px] font-semibold"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Add Parameter
          </Button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[65vh] custom-scrollbar space-y-4">
          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Customer specifications are mandatory:</span> Each specification parameter must have a customer specification value before the order can be submitted. You can add or remove parameters as needed.
            </div>
          </div>

          {activeSpecIndex !== null && (() => {
            if (activeParameters.length === 0) {
              return (
                <div className="py-10 px-6 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 flex flex-col items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-3 shadow-sm">
                    <Package className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No specifications defined for this product</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 mb-4 leading-relaxed">
                    This product has no predefined quality standards. Click below to add specification parameters and enter customer requirements.
                  </p>
                  <Button
                    type="button"
                    onClick={addParameter}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-4 rounded-lg shadow-sm"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add Specification Parameter
                  </Button>
                </div>
              );
            }

            return (
              <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="w-[240px] font-semibold text-slate-700">Parameter Name <span className="text-red-500">*</span></TableHead>
                      <TableHead className="font-semibold text-slate-700">Customer Spec (Order) <span className="text-red-500">*</span></TableHead>
                      <TableHead className="w-[200px] font-semibold text-slate-700">Supplier Spec (Optional)</TableHead>
                      <TableHead className="w-16 text-center font-semibold text-slate-700">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeParameters.map((_field: any, idx: number) => {
                      const custVal = watch(`items.${activeSpecIndex}.specification.${idx}.customerSpec`);
                      const isMissing = !custVal || String(custVal).trim() === '';
                      return (
                        <TableRow key={idx} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <TableCell className="p-3 align-top">
                            <Input
                              {...register(`items.${activeSpecIndex}.specification.${idx}.name` as const)}
                              className="h-9 font-semibold text-slate-700 border-slate-200 shadow-none focus-visible:ring-indigo-500/50"
                              placeholder="e.g. Pressure / Material"
                            />
                          </TableCell>
                          <TableCell className="p-3 align-top">
                            <div className="space-y-1">
                              <Input
                                {...register(`items.${activeSpecIndex}.specification.${idx}.customerSpec` as const)}
                                className={cn(
                                  "h-9 border-slate-200 shadow-none focus-visible:ring-indigo-500/50",
                                  isMissing && "border-amber-300 bg-amber-50/20 focus-visible:ring-amber-400"
                                )}
                                placeholder="e.g., 200 PSI (Required)"
                              />
                              {isMissing && (
                                <p className="text-[11px] text-amber-600 font-medium">Customer spec is compulsory</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="p-3 align-top">
                            <Input
                              {...register(`items.${activeSpecIndex}.specification.${idx}.supplierSpec` as const)}
                              className="h-9 border-slate-200 shadow-none focus-visible:ring-indigo-500/50 text-slate-600"
                              placeholder="Optional supplier reference"
                            />
                          </TableCell>
                          <TableCell className="p-3 align-middle text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeParameter(idx)}
                              className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Remove parameter"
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
              const filled = specs.filter((s: any) => String(s.customerSpec || '').trim() !== '').length;
              return (
                <span>
                  Completed: <strong className={filled === specs.length && specs.length > 0 ? "text-emerald-600" : "text-amber-600"}>{filled} of {specs.length}</strong> parameters
                </span>
              );
            })()}
          </div>
          <Button
            type="button"
            onClick={async () => {
              if (activeSpecIndex !== null) {
                const specs = watch(`items.${activeSpecIndex}.specification`) || [];
                const missing = specs.some((s: any) => !s.customerSpec || String(s.customerSpec).trim() === '');
                if (missing) {
                  toast.warning('Please enter customer specifications for all parameters before saving the order.');
                }

                // Automatically save newly added parameter names back to the product's quality standard
                const prodId = watch(`items.${activeSpecIndex}.articleNo`);
                if (prodId && specs.length > 0) {
                  const specNames = specs
                    .map((s: any) => String(s.name || '').trim())
                    .filter(Boolean);

                  if (specNames.length > 0) {
                    const prodMatch = fullProducts.find((p: any) => String(p.id) === String(prodId));
                    const existingSpecs: string[] = Array.isArray(prodMatch?.p_quality_standard)
                      ? prodMatch.p_quality_standard
                      : (typeof prodMatch?.p_quality_standard === 'string'
                          ? JSON.parse(prodMatch.p_quality_standard || '[]')
                          : []);

                    const existingLower = existingSpecs.map(s => s.toLowerCase());
                    const newNames = specNames.filter(name => !existingLower.includes(name.toLowerCase()));

                    if (newNames.length > 0) {
                      const merged = [...existingSpecs, ...newNames];
                      try {
                        await apiClient.patch('/api/configapp/tblproductmaster/', {
                          id: prodId,
                          p_quality_standard: merged
                        });
                        if (prodMatch) {
                          prodMatch.p_quality_standard = merged;
                        }
                        dropdownService.getProducts(true).catch(() => {});
                        toast.success('New quality parameters saved to product master');
                      } catch (err) {
                        console.warn('Could not update product quality standards in background:', err);
                      }
                    }
                  }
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
            Order or product details have been modified. These changes will be recorded in <strong>Amendment History</strong>. Please enter the reason for this customer order change.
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
            placeholder="Enter reason for customer order changes..."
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
            disabled={isSubmitting}
            className="h-9 text-xs bg-primary text-white gap-2 px-4 shadow-sm"
          >
            {isSubmitting ? 'Saving...' : 'Confirm & Save Amendment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
);
}
