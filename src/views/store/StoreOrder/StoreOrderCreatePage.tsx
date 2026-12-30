import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, NavLink, useLocation, useSearchParams } from 'react-router-dom';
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
  User,
  Building2,
  FileText,
  Settings,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { storeOrderService, storeSupplierOfferService, storeCustomerOfferService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { lookupService } from '@/services/lookupService';
import { apiClient } from '@/lib/api-client';
import { productCatalogService } from '@/services/config/productCatalogService';
import { validateCatalogExpirationSync, validateCatalogById } from '@/utils/catalogValidation';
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

const orderSchema = z.object({
  salesCode: z.string().optional(),
  priceType: z.string().optional(),
  catalogSelection: z.string().optional(),
  salesPerson: z.string().min(1, 'Sales Person is required'),
  salesGroup: z.string().optional(),
  orderDate: z.date({ message: 'Order Date is required' }),
  orderType: z.string().optional(),

  customerName: z.string().min(1, 'Customer Name is required'),
  customerPoNo: z.string().min(1, 'Customer PO No is required'),
  customerPoDate: z.date({ message: 'Customer PO Date is required' }),
  taxApplicable: z.boolean().optional(),
  taxRemarks: z.string().optional(),
  supplierName: z.string().optional(),

  quotationNo: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  deliveryTerms: z.string().optional(),
  paymentTerms: z.string().optional(),
  remarks: z.string().optional(),
  discount: z.number().min(0, 'Discount cannot be negative').max(100, 'Discount cannot exceed 100%').optional(),
  packingListType: z.string().optional(),

  items: z.array(z.object({
    id: z.number().optional(),
    productShortName: z.string().min(1, 'Product / Article is required'),
    uom: z.string().optional(),
    packingUom: z.string().optional(),
    price: z.number({ message: 'Price is required' }).min(0, 'Price cannot be negative'),
    quantity: z.number({ message: 'Quantity is required' }).min(0.01, 'Quantity is required and must be greater than 0'),
    discount: z.number().min(0, 'Discount cannot be negative').max(100, 'Discount cannot exceed 100%').optional(),
    description: z.string().optional(),
    remarks: z.string().optional(),
    design: z.string().optional(),
    specification: z.array(z.object({
      name: z.string(),
      customerSpec: z.string().optional(),
      supplierSpec: z.string().optional()
    })).optional()
  })).min(1, 'At least one item is required'),
});

const DEFAULT_DELIVERY_TERMS = [
  { label: 'Door Delivery', value: 'Door Delivery' },
  { label: 'Ex-Works (EXW)', value: 'Ex-Works' },
  { label: 'FOB (Free on Board)', value: 'FOB' },
  { label: 'CIF (Cost, Insurance & Freight)', value: 'CIF' },
  { label: 'CFR (Cost and Freight)', value: 'CFR' },
  { label: 'DAP (Delivered at Place)', value: 'DAP' },
  { label: 'DDP (Delivered Duty Paid)', value: 'DDP' },
  { label: 'FCA (Free Carrier)', value: 'FCA' },
  { label: 'By Road / Transport', value: 'By Road' },
  { label: 'By Air', value: 'By Air' },
  { label: 'By Courier', value: 'By Courier' },
  { label: 'Immediate Delivery', value: 'Immediate Delivery' },
  { label: 'Within 7-10 Days', value: 'Within 7-10 Days' },
  { label: 'Within 15-30 Days', value: 'Within 15-30 Days' },
];

type FormValues = z.infer<typeof orderSchema>;

export default function StoreOrderCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const duplicateIdParam = searchParams.get('duplicateId');
  const supplierOfferIdParam = searchParams.get('supplierOfferId');
  const customerOfferIdParam = searchParams.get('customerOfferId') || searchParams.get('offerId');
  const isEdit = !!id;
  const returnUrl = searchParams.get('returnUrl') || (location.state as any)?.from;

  const handleBack = () => {
    if (returnUrl) {
      navigate(returnUrl);
    } else if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/store/order');
    }
  };

  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const { data: dropdownsData } = useDropdownsQuery();

  const blockNegativeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === 'Minus' || e.key === '+' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
    }
  };

  const handlePastePositiveOnly = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedData = e.clipboardData.getData('text');
    if (pastedData.includes('-') || (pastedData.trim() !== '' && !isNaN(Number(pastedData)) && Number(pastedData) < 0)) {
      e.preventDefault();
      toast.error('Negative numbers are not allowed');
    }
  };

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

  const companies = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    return Array.isArray(compRes) ? compRes : compRes?.data || [];
  }, [dropdownsData?.compRes]);

  const salesPersons = React.useMemo(() => {
    const spRes = dropdownsData?.spRes;
    return Array.isArray(spRes) ? spRes : spRes?.data || [];
  }, [dropdownsData?.spRes]);

  const products = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown(),
    staleTime: 1000 * 60 * 5,
  });

  const uomsList = React.useMemo(() => {
    return Array.isArray(uomData) ? uomData : (Array.isArray((uomData as any)?.data) ? (uomData as any).data : ((uomData as any)?.results || []));
  }, [uomData]);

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
    if (prod?.p_uom && typeof prod.p_uom === 'object') {
      return String(prod.p_uom.uom_name || prod.p_uom.name || prod.p_uom.label || '');
    }
    if (prod?.p_uom !== undefined && prod?.p_uom !== null && prod?.p_uom !== '') {
      const pStr = String(prod.p_uom).trim();
      const match = uomsList.find((u: any) => String(u.id) === pStr || String(u.value) === pStr);
      if (match) return match.uom_name || match.name || match.label || match.uom_code || pStr;
      if (isNaN(Number(pStr))) return pStr;
    }
    return rawStr || prod?.p_packing_quantity_uom || '';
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

  const paymentTermsList = React.useMemo(() => {
    const ptRes = dropdownsData?.ptRes;
    return Array.isArray(ptRes) ? ptRes : ptRes?.data || [];
  }, [dropdownsData?.ptRes]);

  const currencies = React.useMemo(() => {
    const curRes = dropdownsData?.curRes;
    return Array.isArray(curRes) ? curRes : curRes?.data || [];
  }, [dropdownsData?.curRes]);

  const companyOptions = React.useMemo(() => {
    return companies.map(c => ({
      label: c.com_name || c.name || String(c.id),
      value: String(c.id)
    }));
  }, [companies]);

  const { data: customerDropdownRes, isLoading: isLoadingCustomers } = useQuery<any>({
    queryKey: ['agencyCustomerDropdown'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/configapp/company/customer-dropdown/');
        return res?.data || res;
      } catch (err) {
        console.error('Failed to fetch /api/configapp/company/customer-dropdown/, falling back to dropdownService', err);
        return await dropdownService.getCustomerDropdown();
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const customers = React.useMemo(() => {
    const resData: any = customerDropdownRes;
    const raw = Array.isArray(resData)
      ? resData
      : (resData?.data?.results || resData?.results || resData?.data || []);
    return Array.isArray(raw) ? raw : [];
  }, [customerDropdownRes]);

  const salesPersonOptions = React.useMemo(() => {
    return salesPersons.map(sp => ({
      label: sp.display_name || sp.username || sp.name || String(sp.id),
      value: String(sp.id)
    }));
  }, [salesPersons]);

  const productOptions = React.useMemo(() => {
    return products.map(p => ({
      label: `${p.p_article_no || p.p_code || ''} - ${p.p_name || p.name || String(p.id)}`.replace(/^- /, ''),
      value: String(p.id)
    }));
  }, [products]);

  const paymentTermOptions = React.useMemo(() => {
    return paymentTermsList.map(pt => ({
      label: pt.pt_name || pt.name || String(pt.id),
      value: String(pt.id)
    }));
  }, [paymentTermsList]);

  const currencyOptions = React.useMemo(() => {
    return currencies.map(c => ({
      label: c.currency_code || c.currency_name || c.cc_name || c.code || c.name || String(c.id),
      value: String(c.id)
    }));
  }, [currencies]);

  const { data: directCatRes } = useQuery({
    queryKey: ['productCatalogueDropdown'],
    queryFn: () => dropdownService.getCatalogues(),
    enabled: !dropdownsData?.catRes,
  });

  const catalogues = React.useMemo(() => {
    const catRes = dropdownsData?.catRes || directCatRes;
    const catData = Array.isArray(catRes) ? catRes : (catRes?.data || catRes?.results || []);
    return catData.map((item: any) => ({
      label: item.pc_name || item.catalog_name || item.name || item.label || String(item.id),
      value: String(item.id),
      raw: item
    }));
  }, [dropdownsData?.catRes, directCatRes]);

  const form = useForm<FormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: {
      salesCode: 'Auto-generated',
      priceType: '',
      catalogSelection: '',
      salesPerson: '',
      salesGroup: '',
      orderDate: new Date(),
      orderType: 'Store',
      customerName: '',
      customerPoNo: '',
      customerPoDate: new Date(),
      taxApplicable: true,
      taxRemarks: '',
      supplierName: '',
      quotationNo: '',
      currency: currencies[0] ? String(currencies[0].id) : 'USD',
      deliveryTerms: '',
      paymentTerms: '',
      remarks: '',
      discount: 0,
      packingListType: 'Finished Items',
      items: [{ productShortName: '', uom: 'PCS', packingUom: 'Pcs', price: 0, quantity: '0.0' as any, discount: 0, description: '', remarks: '', design: '', specification: [] }]
    }
  });

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (!item?.productShortName || String(item.productShortName).trim() === '') {
          toast.error(`Please select a product for row ${i + 1} before adding a new item`);
          return;
        }
        const qtyNum = parseFloat(String(item?.quantity ?? '0'));
        if (isNaN(qtyNum) || qtyNum <= 0) {
          toast.error(`Please enter a valid quantity for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    append({ productShortName: '', uom: 'PCS', packingUom: 'Pcs', price: 0, quantity: '0.0' as any, discount: 0, description: '', remarks: '', design: '', specification: [] });
  };

  const watchedItems = useWatch({ control, name: 'items' }) || [];
  const watchedDiscount = useWatch({ control, name: 'discount' }) || 0;
  const selectedOrderDate = watch('orderDate');
  const selectedPoDate = watch('customerPoDate');
  const watchedCustomerName = watch('customerName');
  const watchedCatalogSelection = watch('catalogSelection');
  const watchedDeliveryTerms = watch('deliveryTerms');

  const selectedCatalogId = React.useMemo(() => {
    const raw = String(watchedCatalogSelection || '').trim();
    if (!raw || raw === 'undefined' || raw === 'null') return '';
    const matched = catalogues.find((c: any) => String(c.value) === raw || String(c.label) === raw || String(c.raw?.pc_catalogue_code || '') === raw);
    return matched ? String(matched.value) : raw;
  }, [watchedCatalogSelection, catalogues]);

  const { data: catalogProductsData, isFetching: isLoadingCatalogProducts } = useQuery<any[]>({
    queryKey: ['productsByCatalog', selectedCatalogId],
    queryFn: async () => {
      const res: any = await apiClient.get<any>('/api/configapp/dropdown/products/', {
        params: { catalog_id: selectedCatalogId },
      });
      const data = res?.data ?? res;
      if (Array.isArray(data)) return data;
      return Array.isArray(data?.results) ? data.results : [];
    },
    enabled: !!selectedCatalogId,
    staleTime: 2 * 60 * 1000,
  });

  const activeCatalogProducts = React.useMemo(() => {
    if (!selectedCatalogId) return products;
    return Array.isArray(catalogProductsData) ? catalogProductsData : [];
  }, [selectedCatalogId, catalogProductsData, products]);

  const effectiveProductOptions = React.useMemo(() => {
    if (!selectedCatalogId) return productOptions;
    if (isLoadingCatalogProducts && !catalogProductsData) return [];
    return activeCatalogProducts.map((p: any) => ({
      label: `${p.p_article_no || p.p_code || ''} - ${p.p_name || p.name || String(p.id)}`.replace(/^- /, ''),
      value: String(p.id),
    }));
  }, [selectedCatalogId, productOptions, activeCatalogProducts, isLoadingCatalogProducts, catalogProductsData]);

  // Delivery Terms from Lookup (DELIVERY_TERMS group) + Quick Add state
  const [deliveryTermOptions, setDeliveryTermOptions] = useState<{ label: string; value: string }[]>(DEFAULT_DELIVERY_TERMS);
  const [deliveryTermsGroupId, setDeliveryTermsGroupId] = useState<number | string | null>(null);
  const [isAddDeliveryTermOpen, setIsAddDeliveryTermOpen] = useState(false);
  const [newDeliveryTermLabel, setNewDeliveryTermLabel] = useState('');
  const [isSavingDeliveryTerm, setIsSavingDeliveryTerm] = useState(false);

  const fetchDeliveryTermsLookup = React.useCallback(async (forceRefresh = false) => {
    try {
      const res: any = await lookupService.getByGroup('DELIVERY_TERMS', forceRefresh);
      const groupObj = res?.group || res?.data?.group;
      if (groupObj?.id) setDeliveryTermsGroupId(groupObj.id);
      const valList = res?.values || res?.data?.values || (Array.isArray(res) ? res : []);
      if (Array.isArray(valList) && valList.length > 0) {
        const mapped = valList
          .filter((item: any) => item && item.is_active !== false)
          .map((item: any) => ({
            label: String(item.value_display || item.code || ''),
            value: String(item.value_extra || item.value_display || item.code || ''),
          }))
          .filter((opt) => opt.label && opt.value);
        if (mapped.length > 0) setDeliveryTermOptions(mapped);
      }
    } catch (err) {
      console.error('Failed to load DELIVERY_TERMS lookup:', err);
    }
  }, []);

  useEffect(() => {
    fetchDeliveryTermsLookup(false);
  }, [fetchDeliveryTermsLookup]);

  const deliveryTermSelectOptions = React.useMemo(() => {
    const opts = [...deliveryTermOptions];
    if (watchedDeliveryTerms && !opts.some((o) => o.value === watchedDeliveryTerms || o.label === watchedDeliveryTerms)) {
      opts.unshift({ label: watchedDeliveryTerms, value: watchedDeliveryTerms });
    }
    return opts;
  }, [deliveryTermOptions, watchedDeliveryTerms]);

  const handleAddDeliveryTerm = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const label = newDeliveryTermLabel.trim();
    if (!label) {
      toast.error('Please enter a delivery term');
      return;
    }

    setIsSavingDeliveryTerm(true);
    try {
      let groupId = deliveryTermsGroupId;
      if (!groupId) {
        const groupData: any = await lookupService.getByGroup('DELIVERY_TERMS', true);
        groupId = groupData?.group?.id || groupData?.data?.group?.id || null;
        if (groupId) setDeliveryTermsGroupId(groupId);
      }
      if (!groupId) {
        toast.error('DELIVERY_TERMS lookup group not found');
        return;
      }

      const code = label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
      await lookupService.createValue({
        group: groupId,
        code: code || `TERM_${Date.now()}`,
        value_display: label,
        value_extra: label,
        sort_order: deliveryTermOptions.length + 1,
        is_active: true,
      });

      toast.success(`"${label}" added to Delivery Terms lookup`);
      await fetchDeliveryTermsLookup(true);
      setValue('deliveryTerms', label, { shouldDirty: true });
      setNewDeliveryTermLabel('');
      setIsAddDeliveryTermOpen(false);
    } catch (err: any) {
      console.error('Failed to add delivery term lookup:', err);
      toast.error(err?.response?.data?.detail || err?.response?.data?.message || 'Failed to add delivery term');
    } finally {
      setIsSavingDeliveryTerm(false);
    }
  };

  const customerOptions = React.useMemo(() => {
    const opts = customers.map((item: any) => {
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
        value: String(rawVal)
      };
    }).filter((item): item is { label: string; value: string } => Boolean(item));

    if (watchedCustomerName && !opts.some((o: any) => o.value === String(watchedCustomerName))) {
      opts.unshift({
        label: `Customer #${watchedCustomerName}`,
        value: String(watchedCustomerName)
      });
    }

    return opts;
  }, [customers, watchedCustomerName]);

  useEffect(() => {
    if (watchedCustomerName && customers.length > 0) {
      const matchedCust = customers.find((c: any) =>
        String(c.id ?? c.value ?? c.c_id) === String(watchedCustomerName) ||
        (c.com_name || c.name || c.com_displayname || c.company_name || c.label || '').toLowerCase() === String(watchedCustomerName).toLowerCase()
      );
      if (matchedCust) {
        const canonicalId = String(matchedCust.id ?? matchedCust.value ?? matchedCust.c_id);
        if (canonicalId !== watchedCustomerName) {
          setValue('customerName', canonicalId);
        }
      }
    }
  }, [customers, watchedCustomerName, setValue]);

  const rowProductOptionsMap = React.useMemo(() => {
    const allKnownProducts = selectedCatalogId ? [...activeCatalogProducts, ...products] : products;
    return fields.map((_, index) => {
      const currentItem = watchedItems[index];
      const currentVal = String(currentItem?.productShortName || '').trim().toLowerCase();
      const otherSelectedIds = new Set<string>();

      watchedItems.forEach((it: any, i: number) => {
        if (i !== index) {
          const itVal = String(it?.productShortName || '').trim().toLowerCase();
          if (itVal && itVal !== 'undefined' && itVal !== 'null') {
            otherSelectedIds.add(itVal);
            const matchedP = allKnownProducts.find(p => String(p.id).toLowerCase() === itVal || String(p.p_article_no || '').toLowerCase() === itVal || String(p.p_name || '').toLowerCase() === itVal || String(p.p_code || '').toLowerCase() === itVal);
            if (matchedP) {
              otherSelectedIds.add(String(matchedP.id).toLowerCase());
              if (matchedP.p_article_no) otherSelectedIds.add(String(matchedP.p_article_no).toLowerCase());
              if (matchedP.p_code) otherSelectedIds.add(String(matchedP.p_code).toLowerCase());
              if (matchedP.p_name) otherSelectedIds.add(String(matchedP.p_name).toLowerCase());
            }
          }
        }
      });

      const filtered = effectiveProductOptions.filter((p: any) => {
        const pVal = String(p.value).trim().toLowerCase();
        if (pVal === currentVal) return true;
        const matchedProd = allKnownProducts.find(prod => String(prod.id).toLowerCase() === pVal);
        if (matchedProd) {
          if (matchedProd.p_article_no && matchedProd.p_article_no.toLowerCase() === currentVal) return true;
          if (matchedProd.p_name && matchedProd.p_name.toLowerCase() === currentVal) return true;
        }
        return !otherSelectedIds.has(pVal);
      });

      // Keep the row's already-selected article visible when editing an existing order
      if (currentVal && currentVal !== 'undefined' && currentVal !== 'null') {
        const alreadyPresent = filtered.some((opt: any) => String(opt.value).trim().toLowerCase() === currentVal);
        if (!alreadyPresent) {
          const existingOpt = productOptions.find((opt: any) => String(opt.value).trim().toLowerCase() === currentVal);
          if (existingOpt) {
            return [existingOpt, ...filtered];
          }
        }
      }

      return filtered;
    });
  }, [selectedCatalogId, activeCatalogProducts, effectiveProductOptions, productOptions, products, watchedItems, fields]);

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
        String(cur.productShortName || '') !== String(init.productShortName || '') ||
        Number(cur.price || 0) !== Number(init.price || 0) ||
        Number(cur.quantity || 0) !== Number(init.quantity || 0) ||
        Number(cur.discount || 0) !== Number(init.discount || 0) ||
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
      String(currentData.priceType || '') !== String(initialData.priceType || '') ||
      String(currentData.catalogSelection || '') !== String(initialData.catalogSelection || '') ||
      String(currentData.customerPoNo || '') !== String(initialData.customerPoNo || '') ||
      String(currentData.customerName || '') !== String(initialData.customerName || '') ||
      String(currentData.supplierName || '') !== String(initialData.supplierName || '') ||
      String(currentData.currency || '') !== String(initialData.currency || '') ||
      String(currentData.salesPerson || '') !== String(initialData.salesPerson || '') ||
      String(currentData.deliveryTerms || '') !== String(initialData.deliveryTerms || '') ||
      String(currentData.paymentTerms || '') !== String(initialData.paymentTerms || '') ||
      Number(currentData.discount || 0) !== Number(initialData.discount || 0) ||
      String(currentData.remarks || '') !== String(initialData.remarks || '')
    ) {
      return true;
    }

    return false;
  };

  // Query order by ID when editing
  const { data: orderRes, isLoading: isLoadingOrder } = useQuery({
    queryKey: ['storeOrder', id],
    queryFn: () => storeOrderService.getById(id!),
    enabled: isEdit && products.length > 0,
  });

  useEffect(() => {
    if (isEdit && orderRes) {
      const ord = orderRes?.data || orderRes;
      if (ord && !Array.isArray(ord)) {
        setValue('salesCode', ord.so_code || '');
        if (ord.so_order_date) setValue('orderDate', new Date(ord.so_order_date));

        const customerVal = ord.so_cutomer_id?.id || ord.so_cutomer_id || ord.customer_id || ord.customer || ord.customer_name;
        if (customerVal) {
          const matchedCust = customers.find(c =>
            String(c.id ?? c.value ?? c.c_id) === String(customerVal) ||
            (c.com_name || c.name || c.com_displayname || c.company_name || c.label || '').toLowerCase() === String(customerVal).toLowerCase()
          );
          const comp = companies.find(c => String(c.id) === String(customerVal) || (c.com_name || c.name || '').toLowerCase() === String(customerVal).toLowerCase());
          setValue('customerName', matchedCust ? String(matchedCust.id ?? matchedCust.value ?? matchedCust.c_id) : (comp ? String(comp.id) : String(customerVal)));
        }

        const supplierVal = ord.so_supplier_id?.id || ord.so_supplier_id || ord.supplier_id || ord.so_supplier?.id || ord.so_supplier || ord.supplier_name || ord.supplierName;
        if (supplierVal) {
          const comp = companies.find(c => String(c.id) === String(supplierVal) || (c.com_name || c.name || '').toLowerCase() === String(supplierVal).toLowerCase());
          setValue('supplierName', comp ? String(comp.id) : String(supplierVal));
        }

        setValue('customerPoNo', ord.so_cus_pono || '');
        if (ord.so_cus_po_date) setValue('customerPoDate', new Date(ord.so_cus_po_date));

        const spId = ord.so_sales_person_id?.id || ord.so_sales_person_id;
        if (spId) setValue('salesPerson', String(spId));

        if (ord.so_cus_currency) setValue('currency', String(ord.so_cus_currency?.id || ord.so_cus_currency));
        setValue('deliveryTerms', ord.so_cus_delivery_terms || '');

        const ptId = ord.so_cus_payment_term_id?.id || ord.so_cus_payment_term_id;
        if (ptId) setValue('paymentTerms', String(ptId));

        setValue('remarks', ord.so_remarks || '');
        setValue('discount', Number(ord.so_discount || 0));
        setValue('taxApplicable', ord.so_tax_applicable ?? true);
        setValue('taxRemarks', ord.so_tax_remarks || '');
        if (ord.so_quotation_no || ord.quotationNo || ord.quotation_no) setValue('quotationNo', ord.so_quotation_no || ord.quotationNo || ord.quotation_no);
        if (ord.so_sales_group || ord.salesGroup) setValue('salesGroup', ord.so_sales_group || ord.salesGroup);
        if (ord.so_packing_list_type || ord.packingListType) setValue('packingListType', ord.so_packing_list_type || ord.packingListType);

        const catId = ord.q_catalog_id?.id || ord.q_catalog_id || ord.so_catalog_id?.id || ord.so_catalog_id || ord.catalogSelection;
        if (catId) setValue('catalogSelection', String(catId));

        const pType = ord.so_price_type ?? ord.price_type ?? ord.priceType;
        if (pType !== undefined && pType !== null) setValue('priceType', String(pType));

        const items = ord.agen_trad_po_idFROMTblMasterOrderStore || ord.items || [];
        if (items.length > 0) {
          const mappedItems = items.map((item: any) => {
            let parsedSpecs: any[] = [];
            if (item && item.qs_standard && typeof item.qs_standard === 'object') {
              if (item.qs_standard.qs_standard) {
                try { parsedSpecs = JSON.parse(item.qs_standard.qs_standard); } catch (e) { }
              }
            } else if (item && Array.isArray(item.specification)) {
              parsedSpecs = item.specification;
            }
            const prodId = String(item.product_id?.id || item.product_id || item.productShortName || '');
            const matchedProd = products.find(p => String(p.id) === prodId || p.p_article_no === prodId || p.p_name === prodId);
            let finalSpecs = parsedSpecs;
            if (finalSpecs.length === 0 && matchedProd) {
              finalSpecs = getSpecsFromProduct(matchedProd);
            }
            return {
              id: item.id,
              productShortName: prodId,
              uom: resolveUomLabel(item.uom, matchedProd) || 'PCS',
              packingUom: item.packing_uom || item.packing || getProductPackingUom(matchedProd) || 'Pcs',
              price: Number(item.price || item.selling_price || 0),
              quantity: Number(item.quantity || 1),
              discount: Number(item.discount_per || item.discount || 0),
              description: item.order_description || item.description || '',
              remarks: item.customer_des || item.remarks || '',
              design: item.design_detail || item.design || '',
              specification: finalSpecs
            };
          });
          setValue('items', mappedItems);
        }

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            salesCode: ord.so_code || '',
            orderDate: ord.so_order_date ? format(new Date(ord.so_order_date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
            customerPoDate: ord.so_cus_po_date ? format(new Date(ord.so_cus_po_date), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
            priceType: String(pType ?? ''),
            catalogSelection: String(catId ?? ''),
            customerName: String(customerVal ?? ''),
            supplierName: String(supplierVal ?? ''),
            customerPoNo: ord.so_cus_pono || '',
            currency: String(ord.so_cus_currency?.id || ord.so_cus_currency || '1'),
            salesPerson: String(spId ?? ''),
            deliveryTerms: ord.so_cus_delivery_terms || '',
            paymentTerms: String(ptId ?? ''),
            discount: Number(ord.so_discount || 0),
            remarks: ord.so_remarks || '',
            items: items.map((item: any) => {
              const pId = String(item.product_id?.id || item.product_id || item.productShortName || '');
              const mProd = products.find(p => String(p.id) === pId || p.p_article_no === pId || p.p_name === pId);
              return {
                id: item.id,
                productShortName: pId,
                uom: resolveUomLabel(item.uom, mProd) || 'PCS',
                packingUom: item.packing_uom || item.packing || getProductPackingUom(mProd) || 'Pcs',
                price: Number(item.price || item.selling_price || 0),
                quantity: Number(item.quantity || 1),
                discount: Number(item.discount_per || item.discount || 0),
                description: item.order_description || item.description || '',
                remarks: item.customer_des || item.remarks || '',
                design: item.design_detail || item.design || '',
                specification: item.qs_standard && typeof item.qs_standard === 'object' && item.qs_standard.qs_standard ? (() => { try { return JSON.parse(item.qs_standard.qs_standard); } catch { return []; } })() : (item.specification || [])
              };
            })
          };
        }
      }
    }
  }, [orderRes, isEdit, setValue, companies, salesPersons, products]);

  React.useEffect(() => {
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

  React.useEffect(() => {
    if (!products || products.length === 0) return;
    const currentItems = watch('items') || [];
    currentItems.forEach((it: any, idx: number) => {
      if ((!it?.packingUom || it.packingUom === 'Pcs') && it?.productShortName) {
        const matchedProd = products.find(p => String(p.id) === String(it.productShortName) || p.p_article_no === it.productShortName || p.p_name === it.productShortName);
        const fallbackPacking = getProductPackingUom(matchedProd);
        if (fallbackPacking) {
          setValue(`items.${idx}.packingUom` as any, fallbackPacking);
          if (initialValuesRef.current?.items?.[idx]) {
            initialValuesRef.current.items[idx].packingUom = fallbackPacking;
          }
        }
      }
    });
  }, [products]);

  // Pre-fill when navigating from Customer Offer
  const { data: custOfferRes } = useQuery({
    queryKey: ['customerOfferDetail', customerOfferIdParam],
    queryFn: () => storeCustomerOfferService.getById(customerOfferIdParam!),
    enabled: !isEdit && !!customerOfferIdParam,
  });

  useEffect(() => {
    if (!isEdit && custOfferRes) {
      const offer = custOfferRes?.data || custOfferRes;
      if (offer && !Array.isArray(offer)) {
        if (offer.q_customer_id) {
          const offerCustVal = offer.q_customer_id?.id || offer.q_customer_id;
          const matchedCust = customers.find(c =>
            String(c.id ?? c.value ?? c.c_id) === String(offerCustVal) ||
            (c.com_name || c.name || c.com_displayname || c.company_name || c.label || '').toLowerCase() === String(offerCustVal).toLowerCase()
          );
          setValue('customerName', matchedCust ? String(matchedCust.id ?? matchedCust.value ?? matchedCust.c_id) : String(offerCustVal));
        }
        if (offer.q_sales_person) setValue('salesPerson', String(offer.q_sales_person.id || offer.q_sales_person));
        if (offer.q_currency_code) setValue('currency', offer.q_currency_code);
        setValue('deliveryTerms', offer.q_delivery_terms || '');
        if (offer.q_payment_terms) setValue('paymentTerms', String(offer.q_payment_terms.id || offer.q_payment_terms));
        if (offer.q_code || offer.quotationCode) setValue('quotationNo', offer.q_code || offer.quotationCode);
        const catId = offer.q_catalog_id?.id || offer.q_catalog_id || offer.so_catalog_id?.id || offer.so_catalog_id || offer.catalogSelection;
        if (catId) setValue('catalogSelection', String(catId));
        const pType = offer.q_price_type ?? offer.price_type ?? offer.priceType;
        if (pType !== undefined && pType !== null) setValue('priceType', String(pType));

        const details = offer.TblQuotationheaderinQuotationdetailsStore || offer.items || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.qd_product_id?.id || det.qd_product_id || det.articleNo || '');
            const matchedProd = products.find(p => String(p.id) === prodId || p.p_article_no === prodId || p.p_name === prodId);
            return {
              productShortName: prodId,
              uom: det.qd_uom || det.uom || 'PCS',
              packingUom: 'Pcs',
              price: Number(det.qd_unit_price || det.price || 0),
              quantity: Number(det.qd_quantity || det.quantity || 1),
              discount: Number(det.qd_catalog_price_type || 0),
              description: det.qd_description || det.description || '',
              remarks: '',
              design: '',
              specification: getSpecsFromProduct(matchedProd)
            };
          });
          setValue('items', mappedItems);
        }
      }
    }
  }, [custOfferRes, isEdit, setValue, products]);

  // Pre-fill when navigating from Supplier Offer
  const { data: suppOfferRes } = useQuery({
    queryKey: ['supplierOfferDetail', supplierOfferIdParam],
    queryFn: () => storeSupplierOfferService.getById(supplierOfferIdParam!),
    enabled: !isEdit && !!supplierOfferIdParam,
  });

  useEffect(() => {
    if (!isEdit && suppOfferRes) {
      const offer = suppOfferRes?.data || suppOfferRes;
      if (offer && !Array.isArray(offer)) {
        if (offer.supplier_name || offer.supplierName) {
          const comp = companies.find(c => (c.com_name || c.name || '').toLowerCase() === String(offer.supplier_name || offer.supplierName).toLowerCase());
          if (comp) setValue('customerName', String(comp.id));
        }
        if (offer.currency) setValue('currency', offer.currency);
        const details = offer.TblSupplierQuotationheaderinSupplierQuotationdetailsStore || offer.items || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.qd_product_id || det.articleNo || '');
            const matchedProd = products.find(p => String(p.id) === prodId || p.p_article_no === prodId || p.p_name === prodId);
            return {
              productShortName: prodId,
              uom: det.qd_uom || det.uom || 'PCS',
              packingUom: 'Pcs',
              price: Number(det.qd_unit_price || det.price || 0),
              quantity: Number(det.qd_quantity || det.quantity || 1),
              discount: 0,
              description: det.qd_description || det.description || '',
              remarks: '',
              design: '',
              specification: getSpecsFromProduct(matchedProd)
            };
          });
          setValue('items', mappedItems);
        }
      }
    }
  }, [suppOfferRes, isEdit, setValue, companies, products]);

  // Sales Person & Sales Group Integration
  const watchSalesPerson = watch('salesPerson');
  const [isLoadingSalesGroup, setIsLoadingSalesGroup] = useState(false);
  const [salesOrgId, setSalesOrgId] = useState<string | number>('');

  // Auto-fetch Sales Group based on Sales Person
  useEffect(() => {
    if (watchSalesPerson) {
      const fetchSalesGroup = async () => {
        try {
          setIsLoadingSalesGroup(true);
          const matchedUser = salesPersons.find(
            (u: any) => String(u.id) === String(watchSalesPerson) || u.username === watchSalesPerson || u.display_name === watchSalesPerson
          );
          const userIdToUse = matchedUser?.id || watchSalesPerson;

          const response: any = await dropdownService.getSalesGroupDropdown(userIdToUse, 'store');
          const rawData = response?.data?.results || response?.results || response?.data || (Array.isArray(response) ? response : []);
          const list = Array.isArray(rawData) ? rawData : (rawData ? [rawData] : []);
          if (list.length > 0) {
            const item = list[0];
            const orgName = item.sales_group_name || item.sales_group || item.org_name || item.sales_org_name || item.so_sales_group || item.name || item.label || '';
            if (orgName) {
              setValue('salesGroup', String(orgName));
            }
            if (item.id || item.org_id || item.value) {
              setSalesOrgId(item.id || item.org_id || item.value);
            }
          }
        } catch (error) {
          console.error("Failed to fetch sales group for sales person:", error);
        } finally {
          setIsLoadingSalesGroup(false);
        }
      };

      fetchSalesGroup();
    }
  }, [watchSalesPerson, salesPersons, setValue]);

  // Set default sales person to current logged-in user if available on initial creation
  useEffect(() => {
    if (!isEdit && !watch('salesPerson') && salesPersons.length > 0) {
      const storedUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
      if (storedUserId) {
        const matched = salesPersons.find((sp: any) => String(sp.id) === String(storedUserId));
        if (matched) {
          setValue('salesPerson', String(matched.id));
        }
      }
    }
  }, [salesPersons, isEdit, setValue]);

  // Customer-based Quotations Integration
  const watchCustomerName = watch('customerName');
  const watchQuotationNo = watch('quotationNo');

  const { data: customerOffersData, isLoading: isLoadingCustomerOffers } = useQuery({
    queryKey: ['storeCustomerOffersDropdown', watchCustomerName],
    queryFn: () => dropdownService.getStoreCustomerOffersDropdown(watchCustomerName),
    enabled: !!watchCustomerName && watchCustomerName !== '0' && watchCustomerName !== '',
  });

  const quotationOptions = useMemo(() => {
    const rawList = Array.isArray(customerOffersData)
      ? customerOffersData
      : (customerOffersData?.data?.results || customerOffersData?.data || customerOffersData?.results || []);

    const list = rawList.map((item: any) => {
      const rawCode = item.q_code || item.offer_code || item.label || item.quotation_code || item.quotationNo || item.code || String(item.id || item.value || '');
      const rawVal = item.value !== undefined && item.value !== null ? item.value : (item.id || rawCode);
      const totalVal = item.q_total_value || item.total_value || item.q_total_amount || item.total_amount;
      const cur = item.q_currency_code || item.currency || '';
      const valSuffix = totalVal ? ` (${cur ? cur + ' ' : ''}${Number(totalVal).toLocaleString()})` : '';

      return {
        label: `${rawCode}${valSuffix}`,
        value: String(rawCode),
        id: item.id || item.value || rawVal,
        code: String(rawCode),
        raw: item
      };
    }).filter((item: any) => Boolean(item.value));

    if (watchQuotationNo && !list.some((q: any) => q.value === String(watchQuotationNo) || String(q.id) === String(watchQuotationNo) || q.code === String(watchQuotationNo))) {
      list.unshift({
        label: String(watchQuotationNo),
        value: String(watchQuotationNo),
        id: watchQuotationNo,
        code: String(watchQuotationNo),
        raw: null
      });
    }

    return list;
  }, [customerOffersData, watchQuotationNo]);

  const handleQuotationChange = async (selectedVal: string) => {
    setValue('quotationNo', selectedVal);

    if (!selectedVal || selectedVal === '-' || selectedVal === '') return;

    const matched = quotationOptions.find((q: any) =>
      String(q.value) === String(selectedVal) ||
      String(q.id) === String(selectedVal) ||
      String(q.code) === String(selectedVal)
    );
    const offerId = matched?.id || selectedVal;

    try {
      let offer: any = matched?.raw;
      if (!offer || !offer.TblQuotationheaderinQuotationdetailsStore) {
        try {
          const res = await storeCustomerOfferService.getById(String(offerId));
          offer = res?.data || res;
        } catch (fetchErr) {
          console.warn("Could not fetch offer by ID, checking raw offer:", fetchErr);
        }
      }

      if (offer && !Array.isArray(offer)) {
        if (offer.q_sales_person) {
          const spId = offer.q_sales_person?.id || offer.q_sales_person;
          setValue('salesPerson', String(spId));
        }

        const curVal = offer.q_currency_code || offer.currency || offer.q_currency?.currency_code || offer.q_currency;
        if (curVal) {
          const matchedCur = currencies.find(c => String(c.id) === String(curVal) || c.currency_code === curVal || c.code === curVal);
          setValue('currency', matchedCur ? String(matchedCur.id) : String(curVal));
        }

        if (offer.q_delivery_terms || offer.deliveryTerms) {
          setValue('deliveryTerms', offer.q_delivery_terms || offer.deliveryTerms);
        }

        if (offer.q_payment_terms) {
          const ptId = offer.q_payment_terms?.id || offer.q_payment_terms;
          setValue('paymentTerms', String(ptId));
        }

        if (offer.q_quotedescription || offer.quoteDescription || offer.remarks) {
          setValue('remarks', offer.q_quotedescription || offer.quoteDescription || offer.remarks);
        }

        const catId = offer.q_catalog_id?.id || offer.q_catalog_id || offer.so_catalog_id?.id || offer.so_catalog_id || offer.catalogSelection;
        if (catId) setValue('catalogSelection', String(catId));

        const pType = offer.q_price_type ?? offer.price_type ?? offer.priceType;
        if (pType !== undefined && pType !== null) {
          setValue('priceType', String(pType));
        }

        const details = offer.TblQuotationheaderinQuotationdetailsStore ||
          offer.TblquotationheaderinQuotationdetailsStore ||
          offer.items ||
          offer.details ||
          [];

        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.qd_product_id?.id || det.qd_product_id || det.articleNo || det.product_id?.id || det.product_id || '');
            const matchedProd = products.find(p => String(p.id) === prodId || p.p_article_no === prodId || p.p_code === prodId);
            const qty = Number(det.qd_quantity ?? det.quantity ?? 1);
            const price = Number(det.qd_unit_price ?? det.unit_price ?? det.price ?? matchedProd?.p_sale_price ?? 0);
            const disc = Number(det.qd_catalog_price_type ?? det.qd_discount ?? det.discount ?? 0);

            return {
              productShortName: String(matchedProd ? matchedProd.id : prodId),
              uom: det.qd_uom || det.uom || matchedProd?.p_uom?.name || matchedProd?.p_uom?.uom_name || 'PCS',
              packingUom: 'Pcs',
              price: price,
              quantity: qty,
              discount: disc,
              description: det.qd_description || det.description || matchedProd?.p_description || '',
              remarks: '',
              design: '',
              specification: getSpecsFromProduct(matchedProd)
            };
          });

          setValue('items', mappedItems);
          toast.success(`Loaded ${mappedItems.length} product(s) from Offer ${matched?.code || selectedVal}`);
        }
      }
    } catch (error) {
      console.error("Failed to load offer details:", error);
      toast.error("Failed to load offer product items");
    }
  };

  // Calculate Net Amount with immediate reactivity
  const netAmount = useMemo(() => {
    const rawTotal = (watchedItems || []).reduce((acc: number, item: any) => {
      const price = Number(item?.price) || 0;
      const quantity = Number(item?.quantity) || 0;
      const discount = Number(item?.discount) || 0;
      const lineTotal = price * quantity;
      const lineDiscount = lineTotal * (discount / 100);
      return acc + (lineTotal - lineDiscount);
    }, 0);
    const overallDiscount = Number(watchedDiscount) || 0;
    return rawTotal * (1 - overallDiscount / 100);
  }, [watchedItems, watchedDiscount]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeOrderService.update(id!, payload),
    onSuccess: () => {
      toast.success('Store order updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeOrders'] });
      dropdownService.getProducts(true).catch(() => { });
      handleBack();
    },
    onError: () => {
      toast.error('Failed to update store order');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await storeOrderService.create(payload);
      const createdId = (res as any)?.id ?? (res as any)?.data?.id ?? (res as any)?.data?.data?.id;
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('store_customer_order', createdId, pendingAttachments);
      }
      if (supplierOfferIdParam && Number(supplierOfferIdParam) > 0) {
        try {
          await storeSupplierOfferService.patch(Number(supplierOfferIdParam), {
            id: Number(supplierOfferIdParam),
            is_order: true
          });
        } catch (patchErr) {
          console.error("Failed to patch supplier offer is_order status", patchErr);
        }
      }
      if (customerOfferIdParam && Number(customerOfferIdParam) > 0) {
        try {
          await storeCustomerOfferService.patch(Number(customerOfferIdParam), {
            id: Number(customerOfferIdParam),
            is_order: true
          });
        } catch (patchErr) {
          console.error("Failed to patch customer offer is_order status", patchErr);
        }
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Store order created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeOrders'] });
      queryClient.invalidateQueries({ queryKey: ['storeSupplierOffers'] });
      queryClient.invalidateQueries({ queryKey: ['storeCustomerOffers'] });
      dropdownService.getProducts(true).catch(() => { });
      handleBack();
    },
    onError: () => {
      toast.error('Failed to create store order');
    },
    onSettled: () => setIsSubmitting(false)
  });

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
    try {
      // Validate all numeric fields to prevent negative values
      if (data.discount !== undefined && Number(data.discount) < 0) {
        toast.error('Overall discount cannot be negative');
        return;
      }

      for (let i = 0; i < (data.items || []).length; i++) {
        const it = data.items[i];
        if (Number(it.price) < 0) {
          toast.error(`Row ${i + 1}: Price cannot be negative`);
          return;
        }
        if (Number(it.quantity) <= 0) {
          toast.error(`Row ${i + 1}: Quantity must be greater than 0`);
          return;
        }
        if (it.discount !== undefined && Number(it.discount) < 0) {
          toast.error(`Row ${i + 1}: Discount cannot be negative`);
          return;
        }

        // Validate compulsory customer specifications
        const prodObj = products.find(p => String(p.id) === it.productShortName || p.p_code === it.productShortName || p.p_name === it.productShortName || p.p_article_no === it.productShortName);
        const prodName = prodObj?.p_name || prodObj?.name || `Item #${i + 1}`;
        const specs = it.specification || [];

        if (!specs || specs.length === 0) {
          toast.error(`Customer specifications are compulsory. Please add specifications for ${prodName} (Row ${i + 1}).`);
          setActiveSpecIndex(i);
          setSpecModalOpen(true);
          return;
        }

        for (let sIdx = 0; sIdx < specs.length; sIdx++) {
          const spec = specs[sIdx];
          if (!spec.name || String(spec.name).trim() === '') {
            toast.error(`Parameter name cannot be blank in ${prodName} (Row ${i + 1}, Parameter #${sIdx + 1}).`);
            setActiveSpecIndex(i);
            setSpecModalOpen(true);
            return;
          }
          if (!spec.customerSpec || String(spec.customerSpec).trim() === '') {
            toast.error(`Customer specification is compulsory for "${spec.name}" in ${prodName} (Row ${i + 1}).`);
            setActiveSpecIndex(i);
            setSpecModalOpen(true);
            return;
          }
        }
      }

      if (isEdit && id) {
        setPendingSubmitData(data);
        setReasonError('');
        setIsAmendmentModalOpen(true);
        return;
      }

      await executeSubmit(data);
    } catch (error) {
      toast.error('An unexpected error occurred');
    }
  };

  const executeSubmit = async (data: FormValues, reasonForAmendment?: string) => {
    setIsSubmitting(true);
    try {
      const currentUserId = getLoggedInUserId();
      const rawOrd = orderRes?.data || orderRes;
      const initialOrd = Array.isArray(rawOrd) ? rawOrd[0] : (rawOrd?.results ? rawOrd.results[0] : rawOrd);
      const resolvedCreatedBy = resolveCreatedBy(isEdit ? initialOrd?.created_by : undefined, currentUserId);
      const resolvedLastUpdatedBy = currentUserId && currentUserId > 1 ? currentUserId : undefined;
      const customer = customers.find((c: any) =>
        String(c.id ?? c.value ?? c.c_id) === String(data.customerName) ||
        (c.com_name || c.name || c.com_displayname || c.company_name || c.label || '').toLowerCase() === String(data.customerName).toLowerCase()
      );
      const company = customer || companies.find(c => String(c.id) === data.customerName || c.com_name === data.customerName || c.name === data.customerName);
      const supplierComp = data.supplierName ? companies.find(c => String(c.id) === data.supplierName || c.com_name === data.supplierName || c.name === data.supplierName) : null;
      const user = salesPersons.find(u => String(u.id) === data.salesPerson || u.username === data.salesPerson || u.display_name === data.salesPerson);
      const pt = paymentTermsList.find(p => String(p.id) === data.paymentTerms || p.pt_name === data.paymentTerms || p.name === data.paymentTerms);
      const currencyObj = currencies.find(c => String(c.id) === data.currency || c.currency_code === data.currency || c.code === data.currency);

      const custIdNum = customer
        ? Number(customer.id ?? customer.value ?? customer.c_id)
        : (company ? Number(company.id) : (Number(data.customerName) || (customers[0] ? Number(customers[0].id ?? customers[0].value ?? customers[0].c_id) : (companies[0] ? Number(companies[0].id) : 4))));
      const suppIdNum = supplierComp ? Number(supplierComp.id) : null;
      const spIdNum = user ? Number(user.id) : (salesPersons.some(s => String(s.id) === String(data.salesPerson)) ? Number(data.salesPerson) : (currentUserId || (salesPersons[0] ? Number(salesPersons[0].id) : 1)));
      const ptIdNum = pt ? Number(pt.id) : (Number(data.paymentTerms) || (paymentTermsList[0] ? Number(paymentTermsList[0].id) : 1));
      const curIdNum = currencyObj ? Number(currencyObj.id) : (Number(data.currency) || (currencies[0] ? Number(currencies[0].id) : 1));

      const matchedQuotation = quotationOptions.find((q: any) =>
        String(q.value) === String(data.quotationNo) ||
        String(q.id) === String(data.quotationNo) ||
        String(q.code) === String(data.quotationNo)
      );
      const quotIdNum = matchedQuotation?.id ? Number(matchedQuotation.id) : (Number(data.quotationNo) || null);
      const quotCodeStr = matchedQuotation?.code || data.quotationNo || '';

      const matchedCat = catalogues.find(c => String(c.value) === String(data.catalogSelection) || c.label === data.catalogSelection);
      const catIdNum = matchedCat ? Number(matchedCat.value) : (Number(data.catalogSelection) || null);
      const parsedPriceType = !isNaN(Number(data.priceType)) && String(data.priceType).trim() !== '' ? Number(data.priceType) : 1;

      const payload: any = {
        ...(isEdit ? { id: Number(id) } : {}),
        ...(data.salesCode && data.salesCode !== 'Auto-generated' ? { so_code: data.salesCode } : {}),
        so_order_date: format(data.orderDate, 'yyyy-MM-dd'),
        so_orgid: salesOrgId ? String(salesOrgId) : '',
        so_sales_group: data.salesGroup || '',
        so_order_type: 1,
        so_cutomer_id: isNaN(custIdNum) ? 4 : custIdNum,
        so_supplier_id: suppIdNum,
        so_cus_pono: data.customerPoNo || 'PO-CUST-9901',
        so_cus_po_date: data.customerPoDate ? data.customerPoDate.toISOString() : new Date().toISOString(),
        so_sup_scno: `SC-SUP-${Math.floor(1000 + Math.random() * 9000)}`,
        so_sup_sc_date: new Date().toISOString(),
        so_sales_person_id: isNaN(spIdNum) ? 1 : spIdNum,
        so_cus_currency: String(isNaN(curIdNum) ? 1 : curIdNum),
        so_cus_delivery_terms: data.deliveryTerms || '',
        so_cus_payment_term_id: isNaN(ptIdNum) ? 1 : ptIdNum,
        so_quotation_id: !isNaN(Number(quotIdNum)) && Number(quotIdNum) > 0 ? Number(quotIdNum) : null,
        so_quotation_no: quotCodeStr || '',
        so_commision: '0',
        so_approval: 1,
        so_approver: 1,
        so_remarks: data.remarks || '',
        so_discount: String(data.discount || '0.000'),
        com_key: 1,
        so_tax_applicable: data.taxApplicable ?? false,
        so_tax_remarks: data.taxRemarks || '',
        so_product_type: 1,
        so_price_type: parsedPriceType,
        price_type: data.priceType || '',
        created_date: new Date().toISOString(),
        last_updated_date: new Date().toISOString(),
        deleted_date: null,
        deleted: false,
        ...(resolvedCreatedBy ? { created_by: resolvedCreatedBy } : {}),
        ...(resolvedLastUpdatedBy ? { last_updated_by: resolvedLastUpdatedBy } : {}),
        deleted_by: null,
        q_catalog_id: catIdNum,
        so_catalog_id: catIdNum,
        agen_trad_po_idFROMTblMasterOrderStore: data.items.map((item, idx) => {
          const prodObj = products.find(p => String(p.id) === item.productShortName || p.p_code === item.productShortName || p.p_name === item.productShortName || p.p_article_no === item.productShortName);
          const parsedProdId = prodObj ? Number(prodObj.id) : (!isNaN(Number(item.productShortName)) && Number(item.productShortName) > 0 ? Number(item.productShortName) : (products[0] ? Number(products[0].id) : 10));
          const rawCatId = prodObj?.p_category?.id
            ?? prodObj?.p_category_id
            ?? prodObj?.category_id
            ?? (typeof prodObj?.p_category === 'number' ? prodObj.p_category : null)
            ?? (prodObj?.category && typeof prodObj.category === 'object' ? prodObj.category.id : null);
          const parsedCatId = !isNaN(Number(rawCatId)) && Number(rawCatId) > 0 ? Number(rawCatId) : null;

          const numPrice = Number(item.price) || 0;
          const numQty = Number(item.quantity) || 0;
          return {
            ...(item.id ? { id: item.id } : {}),
            agen_trad_po: `PO-ITEM-0${idx + 1}`,
            uom: item.uom || 'Mtrs',
            quantity: numQty,
            pending_quantity: numQty,
            ship_issued_quantity: 0.00,
            return_quantity: 0.00,
            close_quantity: 0.00,
            currency_id: String(isNaN(curIdNum) ? 1 : curIdNum),
            price: numPrice,
            selling_price: numPrice,
            packing: item.packingUom || 'Rolls',
            supplieroffer_id: null,
            is_supplieroffer: false,
            customeroffer_id: null,
            is_customeroffer: false,
            order_description: item.description || prodObj?.p_name || '',
            customer_des: item.remarks || '',
            design_detail: item.design || '',
            discount_per: String(item.discount || 0),
            pc_catalogue_code: matchedCat?.raw?.pc_code || matchedCat?.label || '',
            agen_trad_po_id: null,
            category_id: parsedCatId,
            product_id: parsedProdId,
            qs_standard: item.specification && item.specification.length > 0 ? {
              qs_standard: JSON.stringify(item.specification),
              standard_type: "Customer"
            } : undefined
          };
        })
      };

      if (reasonForAmendment) {
        payload.amendment_reason = reasonForAmendment;
        payload.is_amend = true;
      }

      console.log("Final Payload:", payload);

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('An unexpected error occurred');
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
          if (err?.productShortName?.message) {
            toast.error(`Row ${i + 1}: ${err.productShortName.message}`);
            return;
          }
          if (err?.quantity?.message) {
            toast.error(`Row ${i + 1}: ${err.quantity.message}`);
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
      className="space-y-6 max-w-[1600px] mx-auto pb-12"
    >
      {/* Top Navigation & Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 text-left">
        <div>
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <NavLink to="/" className="hover:text-slate-900 dark:hover:text-slate-100">Indra</NavLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <NavLink to="/store" className="hover:text-slate-900 dark:hover:text-slate-100">Store</NavLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <NavLink to="/store/order" className="hover:text-slate-900 dark:hover:text-slate-100">Store Order</NavLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{isEdit ? 'Edit Order' : 'Create Order'}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 mt-1 uppercase">
            <Package className="h-6 w-6 text-indigo-600" />
            <span>{isEdit ? 'Edit' : 'Create'} Store Order</span>
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="gap-2 h-9 px-4 rounded-xl border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" /> Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 px-6 rounded-xl text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-indigo-500/20"
            style={{ backgroundColor: primaryColor }}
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

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6 text-left">

        {/* Card 1: Order Meta & Header */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 py-3 px-6">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-600" /> Order Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Sales Code</Label>
                <Input
                  {...register('salesCode')}
                  readOnly
                  placeholder="Auto-generated"
                  className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Catalog Selection</Label>
                <CustomSearchSelect
                  options={catalogues}
                  value={watch('catalogSelection')}
                  onChange={(val) => {
                    setValue('catalogSelection', val);
                    if (val) {
                      const selectedCat = catalogues.find(c => String(c.value) === String(val) || c.label === val);
                      validateCatalogExpirationSync(selectedCat, true);
                      validateCatalogById(val, selectedCat?.label, true);
                    }
                  }}
                  placeholder="Select Catalog"
                />
                {errors.catalogSelection && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.catalogSelection.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Sales Person <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={salesPersonOptions}
                  value={watch('salesPerson')}
                  onChange={(val) => setValue('salesPerson', val)}
                  placeholder="Select Sales Person"
                />
                {errors.salesPerson && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.salesPerson.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Sales Group</Label>
                <div className="relative">
                  <Input
                    {...register('salesGroup')}
                    placeholder={isLoadingSalesGroup ? "Fetching Sales Group..." : "Enter Sales Group"}
                    className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium pr-8"
                  />
                  {isLoadingSalesGroup && (
                    <div className="absolute right-2.5 top-2.5 text-indigo-500 animate-spin">
                      <Loader2 className="h-4 w-4" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Order Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs">
                      {selectedOrderDate ? format(selectedOrderDate, "dd/MM/yyyy") : "Select Order Date"}
                      <CalendarIcon className="h-4 w-4 opacity-50 ml-2" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={selectedOrderDate} onSelect={(d) => d && setValue('orderDate', d)} initialFocus />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Order Type</Label>
                <Input
                  value={watch('orderType') || "Store"}
                  readOnly
                  disabled
                  className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Customer & Supplier Details */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 py-3 px-6">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <User className="h-4 w-4 text-indigo-600" /> Customer & Supplier Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Customer Name <span className="text-rose-500">*</span></Label>
                  {isLoadingCustomers && (
                    <span className="text-[10px] text-indigo-500 font-medium animate-pulse">Loading customers...</span>
                  )}
                </div>
                <CustomSearchSelect
                  options={customerOptions}
                  value={watch('customerName')}
                  onChange={(val) => {
                    setValue('customerName', val);
                    setValue('quotationNo', '');
                  }}
                  placeholder={isLoadingCustomers ? "Loading customers..." : "Select Customer"}
                  disabled={isLoadingCustomers}
                />
                {errors.customerName && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.customerName.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Customer PO No <span className="text-rose-500">*</span></Label>
                <Input
                  {...register('customerPoNo')}
                  placeholder="Enter PO No"
                  className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                />
                {errors.customerPoNo && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.customerPoNo.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Customer PO Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs">
                      {selectedPoDate ? format(selectedPoDate, "dd/MM/yyyy") : "Select PO Date"}
                      <CalendarIcon className="h-4 w-4 opacity-50 ml-2" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={selectedPoDate} onSelect={(d) => d && setValue('customerPoDate', d)} initialFocus />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <div className="flex items-center space-x-2 pt-6">
                <input
                  type="checkbox"
                  id="taxApplicable"
                  {...register('taxApplicable')}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <Label htmlFor="taxApplicable" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  Tax Applicable
                </Label>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Tax Remarks</Label>
                <Input
                  {...register('taxRemarks')}
                  placeholder="Remarks for Tax Applicability"
                  className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Supplier Name</Label>
                <CustomSearchSelect
                  options={companyOptions}
                  value={watch('supplierName')}
                  onChange={(val) => setValue('supplierName', val)}
                  placeholder="Select Supplier (Optional)"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: General Commercial Terms */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 py-3 px-6">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-indigo-600" /> Commercial Terms & General Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Quotation No</Label>
                <CustomSearchSelect
                  options={quotationOptions}
                  value={watch('quotationNo')}
                  onChange={handleQuotationChange}
                  placeholder={
                    !watchCustomerName
                      ? "Select Customer first"
                      : isLoadingCustomerOffers
                        ? "Loading Quotations..."
                        : quotationOptions.length === 0
                          ? "No quotations found for customer"
                          : "Select Quotation No"
                  }
                  disabled={!watchCustomerName || isLoadingCustomerOffers}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Currency <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={currencyOptions}
                  value={watch('currency')}
                  onChange={(val) => setValue('currency', val)}
                  placeholder="Select Currency"
                />
                {errors.currency && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.currency.message}</p>}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Delivery Terms</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDeliveryTermLabel('');
                      setIsAddDeliveryTermOpen(true);
                    }}
                    title="Add new Delivery Term to Lookup"
                    className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-600 hover:bg-indigo-50 hover:border-indigo-300 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  </button>
                </div>
                <CustomSearchSelect
                  options={deliveryTermSelectOptions}
                  value={watchedDeliveryTerms}
                  onChange={(val) => setValue('deliveryTerms', val)}
                  placeholder="Select Delivery Terms"
                  allowCustom
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Payment Terms</Label>
                <CustomSearchSelect
                  options={paymentTermOptions}
                  value={watch('paymentTerms')}
                  onChange={(val) => setValue('paymentTerms', val)}
                  placeholder="Select Payment Terms"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Remarks</Label>
                <Input
                  {...register('remarks')}
                  placeholder="Enter Order Remarks"
                  className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Discount(%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  {...register('discount', {
                    valueAsNumber: true,
                    onChange: (e) => {
                      if (Number(e.target.value) < 0) {
                        setValue('discount', 0);
                      }
                    }
                  })}
                  placeholder="0.00"
                  className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-mono font-bold"
                />
                {errors.discount && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.discount.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Packing List Type</Label>
                <CustomSearchSelect
                  options={[
                    { label: "Yarn", value: "Yarn" },
                    { label: "Fabrics", value: "Fabrics" },
                    { label: "Finished Items", value: "Finished Items" }
                  ]}
                  value={watch('packingListType')}
                  onChange={(val) => setValue('packingListType', val)}
                  placeholder="Select Packing List Type"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 dark:text-slate-300">Net Order Amount</Label>
                <Input
                  readOnly
                  value={netAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 text-right font-mono"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Store Order Items Content */}
        <Card className="border-slate-200/80 dark:border-slate-800 shadow-sm rounded-xl bg-white dark:bg-slate-900 overflow-hidden w-full max-w-full">
          <CardHeader className="py-3 px-4 sm:px-6 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex flex-wrap items-center gap-2">
              <Package className="h-5 w-5 text-indigo-600" /> Store Order Content & Product Items
              {selectedCatalogId && (
                <span className="text-[10px] font-semibold normal-case tracking-normal px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800">
                  {isLoadingCatalogProducts
                    ? 'Loading catalog articles...'
                    : `${activeCatalogProducts.length} article${activeCatalogProducts.length === 1 ? '' : 's'} in selected catalog`}
                </span>
              )}
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 h-8 text-white hover:text-white px-4 shadow-sm text-xs font-bold uppercase tracking-wider rounded-lg"
              onClick={handleAddItem}
              style={{ backgroundColor: primaryColor, borderColor: primaryColor }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </Button>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="w-full text-xs text-left min-w-[1400px]">
                <TableHeader>
                  <TableRow className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                    <TableHead className="w-12 px-3 py-3 text-center">S.No</TableHead>
                    <TableHead className="w-[280px] max-w-[280px] px-3 py-3">Product Name / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 px-3 py-3 text-center">UOM</TableHead>
                    <TableHead className="w-28 px-3 py-3 text-center">Packing UOM</TableHead>
                    <TableHead className="w-28 text-right px-3 py-3">Price</TableHead>
                    <TableHead className="w-28 text-right px-3 py-3">Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 text-right px-3 py-3">Discount(%)</TableHead>
                    <TableHead className="min-w-[180px] px-3 py-3">Description</TableHead>
                    <TableHead className="min-w-[160px] px-3 py-3">Remarks</TableHead>
                    <TableHead className="w-28 px-3 py-3">Design</TableHead>
                    <TableHead className="w-32 text-right px-3 py-3 pr-4">Total</TableHead>
                    <TableHead className="w-28 text-center px-3 py-3">Specs</TableHead>
                    <TableHead className="w-16 text-center px-3 py-3">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {fields.map((field, index) => {
                    const currentItem = watchedItems[index];
                    const itemPrice = Number(currentItem?.price) || 0;
                    const itemQty = Number(currentItem?.quantity) || 0;
                    const itemDisc = Number(currentItem?.discount) || 0;
                    const itemTotal = itemPrice * itemQty * (1 - itemDisc / 100);

                    return (
                      <TableRow key={field.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 dark:hover:bg-slate-800/40 transition-colors">
                        <TableCell className="px-3 py-2 text-center font-mono font-semibold text-slate-400">
                          {index + 1}
                        </TableCell>
                        <TableCell className="p-2 w-[280px] max-w-[280px]">
                          <CustomSearchSelect
                            options={rowProductOptionsMap[index] ?? effectiveProductOptions}
                            value={watch(`items.${index}.productShortName`)}
                            onChange={async (val) => {
                              setValue(`items.${index}.productShortName`, val);
                              const prod =
                                activeCatalogProducts.find((p: any) => String(p.id) === val || p.p_article_no === val || p.p_name === val) ||
                                products.find((p: any) => String(p.id) === val || p.p_article_no === val || p.p_name === val);
                              if (prod) {
                                const catalogUom = (prod as any).catalog_uom;
                                setValue(`items.${index}.uom`, catalogUom || resolveUomLabel(prod.p_uom, prod) || 'PCS');
                                const prodPack = getProductPackingUom(prod);
                                if (prodPack) setValue(`items.${index}.packingUom`, prodPack);
                                setValue(
                                  `items.${index}.description`,
                                  (prod as any).catalog_specification || prod.p_description || prod.p_name || ''
                                );
                                // Resolve catalog price first (summer/winter/unit_price1..4), then product base price
                                const currentPriceType = String(watch('priceType') || '').toLowerCase();
                                const sPrice = Number((prod as any).summer_price) || 0;
                                const wPrice = Number((prod as any).winter_price) || 0;
                                const cPrice = Number((prod as any).catalog_price) || 0;
                                const uPrice =
                                  Number((prod as any).unit_price1) ||
                                  Number((prod as any).unit_price2) ||
                                  Number((prod as any).unit_price3) ||
                                  Number((prod as any).unit_price4) ||
                                  0;
                                let resolvedPrice = 0;
                                if (currentPriceType.includes('winter') && wPrice > 0) {
                                  resolvedPrice = wPrice;
                                } else if (currentPriceType.includes('summer') && sPrice > 0) {
                                  resolvedPrice = sPrice;
                                } else if (cPrice > 0) {
                                  resolvedPrice = cPrice;
                                } else if (sPrice > 0) {
                                  resolvedPrice = sPrice;
                                } else if (wPrice > 0) {
                                  resolvedPrice = wPrice;
                                } else if (uPrice > 0) {
                                  resolvedPrice = uPrice;
                                } else if (Number(prod.p_base_price) > 0) {
                                  resolvedPrice = Number(prod.p_base_price);
                                }
                                if (resolvedPrice > 0) {
                                  setValue(`items.${index}.price`, resolvedPrice, { shouldDirty: true, shouldValidate: true });
                                }
                                let productSpecs = getSpecsFromProduct(prod);
                                if (!productSpecs || productSpecs.length === 0) {
                                  try {
                                    const res = await productCatalogService.getProductById(val);
                                    const freshProd = (res as any)?.data?.data || (res as any)?.data || res;
                                    if (freshProd?.p_quality_standard) {
                                      productSpecs = parseProductSpecifications(freshProd.p_quality_standard);
                                      prod.p_quality_standard = freshProd.p_quality_standard;
                                    }
                                  } catch (e) {
                                    console.warn("Could not fetch product specs from API", e);
                                  }
                                }
                                setValue(`items.${index}.specification`, productSpecs);
                              }
                            }}
                            placeholder={
                              isLoadingCatalogProducts
                                ? 'Loading catalog articles...'
                                : selectedCatalogId && effectiveProductOptions.length === 0
                                  ? 'No articles in selected catalog'
                                  : 'Select Product Option'
                            }
                          />
                          {errors.items?.[index]?.productShortName && <p className="text-[11px] font-semibold text-rose-500 mt-1">{errors.items[index]?.productShortName?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            {...register(`items.${index}.uom`)}
                            readOnly
                            className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 text-center"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            {...register(`items.${index}.packingUom`)}
                            className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium text-center"
                            placeholder="e.g. Box"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.price`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                if (Number(e.target.value) < 0) {
                                  setValue(`items.${index}.price` as any, 0);
                                }
                              }
                            })}
                            className="h-9 text-right bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-mono font-bold"
                          />
                          {errors.items?.[index]?.price && <p className="text-[10px] font-semibold text-rose-500 mt-1">{errors.items[index]?.price?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            min="0.01"
                            step="any"
                            placeholder="0.0"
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
                            className="h-9 text-right bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-mono font-bold"
                          />
                          {errors.items?.[index]?.quantity && <p className="text-[10px] font-semibold text-rose-500 mt-1">{errors.items[index]?.quantity?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.discount`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                if (Number(e.target.value) < 0) {
                                  setValue(`items.${index}.discount` as any, 0);
                                }
                              }
                            })}
                            className="h-9 text-right bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-mono font-bold"
                            placeholder="0"
                          />
                          {errors.items?.[index]?.discount && <p className="text-[10px] font-semibold text-rose-500 mt-1">{errors.items[index]?.discount?.message}</p>}
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            {...register(`items.${index}.description`)}
                            className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                            placeholder="Description"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            {...register(`items.${index}.remarks`)}
                            className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                            placeholder="Remarks"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input
                            {...register(`items.${index}.design`)}
                            className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-medium"
                            placeholder="Design"
                          />
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-slate-100 pr-4 p-2">
                          {itemTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-center p-2">
                          {(() => {
                            const itemSpecs = watch(`items.${index}.specification`) || [];
                            const totalCount = itemSpecs.length;
                            const filledCount = itemSpecs.filter((s: any) => String(s.customerSpec || '').trim() !== '').length;
                            const isComplete = totalCount > 0 && filledCount === totalCount;
                            const hasProd = !!String(watchedItems[index]?.productShortName || '').trim();

                            if (!hasProd) {
                              return (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled
                                  className="h-8 px-2 text-xs gap-1 font-bold text-slate-400 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-not-allowed"
                                >
                                  <Settings className="h-3.5 w-3.5 text-slate-400" /> Specs
                                </Button>
                              );
                            }

                            if (totalCount === 0) {
                              return (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 px-2 text-xs gap-1 font-bold text-indigo-700 dark:text-indigo-400 border-indigo-200 bg-indigo-50/60 hover:bg-indigo-100"
                                  onClick={() => {
                                    setActiveSpecIndex(index);
                                    setSpecModalOpen(true);
                                  }}
                                >
                                  <Plus className="h-3.5 w-3.5 text-indigo-600" /> Add Specs
                                </Button>
                              );
                            }

                            if (isComplete) {
                              return (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 px-2 text-xs gap-1 font-bold text-emerald-700 dark:text-emerald-400 border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100"
                                  onClick={() => {
                                    setActiveSpecIndex(index);
                                    setSpecModalOpen(true);
                                  }}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Specs ({filledCount})
                                </Button>
                              );
                            }

                            return (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 px-2 text-xs gap-1 font-bold text-amber-800 border-amber-300 bg-amber-50 hover:bg-amber-100 animate-pulse"
                                onClick={() => {
                                  setActiveSpecIndex(index);
                                  setSpecModalOpen(true);
                                }}
                              >
                                <AlertCircle className="h-3.5 w-3.5 text-amber-600" /> Specs * ({filledCount}/{totalCount})
                              </Button>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-center p-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={fields.length === 1}
                            className={cn(
                              "h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors",
                              fields.length === 1 && "opacity-30 cursor-not-allowed"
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

            {/* Footer summary bar */}
            <div className="bg-slate-50/80 dark:bg-slate-800/40 py-4 px-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center text-slate-500 text-xs font-semibold">
                <Info className="h-4 w-4 text-indigo-500 mr-2 shrink-0" />
                Note: Fields marked with <span className="text-rose-500 mx-1 font-bold">*</span> are mandatory for saving the order.
              </div>
              <div className="flex items-center gap-6">
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Total Items: <span className="font-mono text-slate-900 dark:text-white font-extrabold">{watchedItems.filter((i: any) => i?.productShortName && String(i.productShortName).trim() !== '').length}</span>
                </div>
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Grand Total: <span className="font-mono text-indigo-600 dark:text-indigo-400 font-black text-base ml-1">
                    {netAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <EntityAttachments
          entityType="store_customer_order"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Order Attachments"
        />
      </form>

      {/* Specifications Modal */}
      <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
        <DialogContent showCloseButton={false} className="max-w-3xl bg-white dark:bg-slate-900 p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl">
          <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">
                <Settings className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold uppercase text-sm tracking-wider">Item Specifications</h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950">
                    Compulsory *
                  </span>
                </div>
                <p className="text-xs text-white/80 mt-0.5">
                  {activeSpecIndex !== null && (
                    watch(`items.${activeSpecIndex}.description`) ||
                    (() => {
                      const pid = watch(`items.${activeSpecIndex}.productShortName`);
                      const prod = products.find(p => String(p.id) === pid || p.p_code === pid || p.p_name === pid);
                      return prod?.p_name || `Item #${activeSpecIndex + 1}`;
                    })()
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                onClick={addParameter}
                size="sm"
                className="bg-white/20 hover:bg-white/30 text-white border-0 text-xs font-semibold h-8 px-3"
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Parameter
              </Button>
              <button onClick={() => setSpecModalOpen(false)} className="text-white/80 hover:text-white p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div className="p-6 space-y-4 text-left max-h-[70vh] overflow-y-auto">
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Customer specifications are mandatory:</span> Each specification parameter must have a customer requirement value before the order can be submitted. You can add or remove parameters as needed.
              </div>
            </div>

            {activeSpecIndex !== null && (() => {
              const currentSpecs = watch(`items.${activeSpecIndex}.specification`) || [];
              if (currentSpecs.length === 0) {
                return (
                  <div className="py-10 px-6 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50 flex flex-col items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3 shadow-sm">
                      <Settings className="w-6 h-6" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No specifications defined for this product</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5 mb-4 leading-relaxed">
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
                <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden shadow-sm">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800 font-bold border-b border-slate-200 dark:border-slate-700">
                        <th className="p-2.5 w-[220px]">Parameter Name <span className="text-rose-500">*</span></th>
                        <th className="p-2.5">Customer Requirement <span className="text-rose-500">*</span></th>
                        <th className="p-2.5 w-[180px]">Supplier Specification</th>
                        <th className="p-2.5 w-14 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {currentSpecs.map((_spec: any, sIdx: number) => {
                        const custVal = watch(`items.${activeSpecIndex}.specification.${sIdx}.customerSpec`);
                        const isMissing = !custVal || String(custVal).trim() === '';
                        return (
                          <tr key={sIdx}>
                            <td className="p-2 align-top">
                              <Input
                                value={watch(`items.${activeSpecIndex}.specification.${sIdx}.name`) || ''}
                                onChange={(e) => setValue(`items.${activeSpecIndex}.specification.${sIdx}.name` as any, e.target.value)}
                                placeholder="Parameter Name"
                                className="h-8 text-xs font-bold bg-white dark:bg-slate-800"
                              />
                            </td>
                            <td className="p-2 align-top">
                              <div className="space-y-1">
                                <Input
                                  value={watch(`items.${activeSpecIndex}.specification.${sIdx}.customerSpec`) || ''}
                                  onChange={(e) => setValue(`items.${activeSpecIndex}.specification.${sIdx}.customerSpec` as any, e.target.value)}
                                  placeholder="e.g. Spec requirement (Required)"
                                  className={cn("h-8 text-xs bg-white dark:bg-slate-800", isMissing && "border-amber-400 bg-amber-50/20")}
                                />
                                {isMissing && (
                                  <p className="text-[10px] text-amber-600 font-medium">Customer requirement is compulsory</p>
                                )}
                              </div>
                            </td>
                            <td className="p-2 align-top">
                              <Input
                                value={watch(`items.${activeSpecIndex}.specification.${sIdx}.supplierSpec`) || ''}
                                onChange={(e) => setValue(`items.${activeSpecIndex}.specification.${sIdx}.supplierSpec` as any, e.target.value)}
                                placeholder="Supplier detail (Optional)"
                                className="h-8 text-xs bg-white dark:bg-slate-800"
                              />
                            </td>
                            <td className="p-2 align-middle text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeParameter(sIdx)}
                                className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
          <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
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
                  const prodVal = watch(`items.${activeSpecIndex}.productShortName`);
                  if (prodVal && specs.length > 0) {
                    const prod = products.find(p => String(p.id) === prodVal || p.p_article_no === prodVal || p.p_name === prodVal);
                    const prodId = prod?.id || prodVal;
                    const specNames = specs
                      .map((s: any) => String(s.name || '').trim())
                      .filter(Boolean);

                    if (specNames.length > 0) {
                      const existingSpecs: string[] = Array.isArray(prod?.p_quality_standard)
                        ? prod.p_quality_standard
                        : (typeof prod?.p_quality_standard === 'string'
                          ? JSON.parse(prod.p_quality_standard || '[]')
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
                          if (prod) {
                            prod.p_quality_standard = merged;
                          }
                          dropdownService.getProducts(true).catch(() => { });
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
              className="h-9 px-6 font-bold text-xs uppercase bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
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
              Order or product details have been modified. These changes will be recorded in <strong>Amendment History</strong>. Please enter the reason for this store customer order change.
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

      {/* Quick Add Delivery Term Lookup Modal */}
      <Dialog
        open={isAddDeliveryTermOpen}
        onOpenChange={(open) => {
          setIsAddDeliveryTermOpen(open);
          if (!open) setNewDeliveryTermLabel('');
        }}
      >
        <DialogContent className="sm:max-w-[420px] bg-white dark:bg-slate-900 p-6 rounded-xl shadow-xl">
          <DialogHeader className="space-y-1.5">
            <DialogTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
              Add Delivery Term
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Adds a new option to the <strong>Delivery Terms</strong> lookup and selects it for this order.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddDeliveryTerm} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="newDeliveryTerm" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Delivery Term <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="newDeliveryTerm"
                value={newDeliveryTermLabel}
                onChange={(e) => setNewDeliveryTermLabel(e.target.value)}
                placeholder="e.g. CIF Hamburg, Ex-Factory..."
                className="h-9 text-xs bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                autoFocus
              />
            </div>
            <DialogFooter className="gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsAddDeliveryTermOpen(false);
                  setNewDeliveryTermLabel('');
                }}
                className="h-9 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSavingDeliveryTerm || !newDeliveryTermLabel.trim()}
                className="h-9 text-xs bg-primary text-white gap-1.5 px-4"
              >
                {isSavingDeliveryTerm ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Add Term
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
