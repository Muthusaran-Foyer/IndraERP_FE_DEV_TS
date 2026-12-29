import React, { useState, useEffect } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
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
  User,
  FileText,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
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
import { useStoreEnquiryStore } from '@/store/useStoreEnquiryStore';
import { toast } from 'sonner';
import { getStoreApprovalFlowState } from '@/utils/approvalStatusUtils';
import { productCatalogService } from '@/services/config/productCatalogService';
import { motion } from 'motion/react';
import { storeEnquiryService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

const FIELD_LABEL_MAP: Record<string, string> = {
  customerName: 'Requester / Vendor',
  contactPerson: 'Contact Person',
  salesPerson: 'Store Supervisor',
  enquiryDate: 'Enquiry Date',
  type: 'Type',
  articleNo: 'Product / Article',
  quantity: 'Quantity',
};

const getCleanErrorMessage = (fieldName: string, rawMessage?: any): string => {
  const str = typeof rawMessage === 'string' ? rawMessage : (rawMessage?.message || '');
  if (!str || str.toLowerCase().includes('invalid input') || str.toLowerCase().includes('expected string') || str.toLowerCase().includes('expected date')) {
    const label = FIELD_LABEL_MAP[fieldName] || fieldName;
    if (fieldName === 'quantity') {
      return 'Quantity is required and must be greater than 0';
    }
    return `${label} is required`;
  }
  return str;
};

const enquirySchema = z.object({
  enquiryCode: z.string().optional(),
  type: z.string({ message: 'Type is required' }).min(1, 'Type is required'),
  customerName: z.string({ message: 'Requester / Vendor is required' }).min(1, 'Requester / Vendor is required'),
  contactPerson: z.string({ message: 'Contact Person is required' }).min(1, 'Contact Person is required'),
  salesPerson: z.string({ message: 'Store Supervisor is required' }).min(1, 'Store Supervisor is required'),
  enquiryDate: z.date({
    message: "Enquiry Date is required",
  }),
  items: z.array(z.object({
    id: z.number().optional(),
    productType: z.enum(['regular', 'non_product']).default('regular'),
    articleNo: z.string().optional().default(''),
    productName: z.string().optional().default(''),
    uom: z.string().optional(),
    package: z.string().optional(),
    description: z.string().optional(),
    quantity: z.union([z.number(), z.string()], { message: 'Quantity is required and must be greater than 0' })
      .refine(val => {
        const num = Number(val);
        return !Number.isNaN(num) && num > 0;
      }, {
        message: 'Quantity is required and must be greater than 0',
      }),
  }).superRefine((item, ctx) => {
    if (item.productType === 'non_product') {
      if (!item.productName || !item.productName.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Product name is required',
          path: ['productName'],
        });
      }
    } else if (!item.articleNo || !item.articleNo.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Product / Article is required',
        path: ['articleNo'],
      });
    }
  }), { message: 'At least one item is required' }).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof enquirySchema>;

const extractArray = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.results)) return res.results;
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (Array.isArray(res.data?.results)) return res.data.results;
  if (Array.isArray(res.payload)) return res.payload;
  if (Array.isArray(res.items)) return res.items;
  return [];
};

export default function StoreEnquiryCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;

  const handleBack = () => {
    navigate('/store/enquiry');
  };

  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);

  // Customers Dropdown (/api/agencyapp/company/customer-dropdown/)
  const { data: custRes, isLoading: isLoadingCustomers } = useQuery({
    queryKey: ['customerDropdown'],
    queryFn: () => dropdownService.getCustomers(),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
  });

  const companies = React.useMemo(() => {
    const raw = extractArray(custRes);
    return raw.map((item: any) => {
      if (!item) return null;
      const rawVal = item.value !== undefined && item.value !== null
        ? item.value
        : (item.id !== undefined && item.id !== null ? item.id : item.c_id);

      const rawLabel = item.label ||
        item.com_name ||
        item.com_displayname ||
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
  }, [custRes]);

  const { data: spRes } = useQuery({
    queryKey: ['salesPersonsDropdown'],
    queryFn: () => dropdownService.getSalesPersons(),
    staleTime: 1000 * 60 * 10,
    gcTime: 1000 * 60 * 30,
  });

  const salesPersons = React.useMemo(() => {
    const raw = extractArray(spRes);
    return raw.map((item: any) => {
      if (!item) return null;
      const rawVal = item.value !== undefined && item.value !== null ? item.value : item.id;
      const rawLabel = item.label || item.display_name || item.username || item.name;
      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }
      return {
        label: String(rawLabel && rawLabel !== 'undefined' ? rawLabel : `Supervisor #${rawVal}`),
        value: String(rawVal),
      };
    }).filter((item): item is { label: string; value: string } => Boolean(item));
  }, [spRes]);

  const { data: dropdownsData } = useDropdownsQuery();

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const uomLookup = React.useMemo(() => {
    const rawList = dropdownsData?.uomRes;
    const list = Array.isArray(rawList)
      ? rawList
      : (rawList?.data || rawList?.results || []);
    const map = new Map<string, string>();
    list.forEach((u: any) => {
      const id = String(u.id ?? u.value ?? u.uom_id ?? '').trim();
      const name = String(u.uom_name || u.name || u.uom_code || u.code || u.label || '').trim();
      if (id && name) {
        map.set(id, name);
      }
    });
    return map;
  }, [dropdownsData?.uomRes]);

  const resolveUomValue = React.useCallback((rawVal: any): string => {
    if (rawVal === undefined || rawVal === null || rawVal === '') return '';
    if (typeof rawVal === 'object') {
      const name = rawVal.uom_name || rawVal.name || rawVal.uom_code || rawVal.code || rawVal.label;
      if (name) return String(name).trim();
      if (rawVal.id !== undefined && rawVal.id !== null) {
        return uomLookup.get(String(rawVal.id).trim()) || '';
      }
      return '';
    }
    const str = String(rawVal).trim();
    if (!str) return '';
    const mapped = uomLookup.get(str);
    if (mapped) return mapped;
    return isNaN(Number(str)) ? str : '';
  }, [uomLookup]);

  const resolveProductUom = React.useCallback((prod: any, fallbackProd?: any): string => {
    const candidates = [
      prod?.p_uom,
      prod?.uom,
      prod?.p_uom_id,
      prod?.uom_id,
      prod?.uom_name,
      fallbackProd?.p_uom,
      fallbackProd?.uom,
      fallbackProd?.p_uom_id,
      fallbackProd?.uom_id,
      fallbackProd?.uom_name,
      prod?.p_packing_quantity_uom,
      fallbackProd?.p_packing_quantity_uom,
    ];
    for (const candidate of candidates) {
      const resolved = resolveUomValue(candidate);
      if (resolved) return resolved;
    }
    return '';
  }, [resolveUomValue]);

  const resolveProductPackage = React.useCallback((prod: any, fallbackProd?: any): string => {
    const extractPkg = (source: any): string => {
      if (!source) return '';
      const qtyVal = source.p_packing_quantity ?? source.packing_quantity ?? source.p_packing_qty ?? source.packingQuantity;
      if (qtyVal !== undefined && qtyVal !== null && String(qtyVal).trim() !== '') {
        return String(qtyVal).trim();
      }
      if (typeof source.p_packing_type === 'object' && source.p_packing_type !== null) {
        const typeName = source.p_packing_type.name || source.p_packing_type.label;
        if (typeName) return String(typeName).trim();
      } else if (typeof source.p_packing_type === 'string' && source.p_packing_type.trim() !== '') {
        return source.p_packing_type.trim();
      }
      const uomOrPkg = source.p_packing_quantity_uom ?? source.p_packing_qty_uom ?? source.packingQuantityUom ?? source.package ?? source.p_package;
      if (uomOrPkg !== undefined && uomOrPkg !== null && String(uomOrPkg).trim() !== '') {
        return String(uomOrPkg).trim();
      }
      return '';
    };
    return extractPkg(prod) || extractPkg(fallbackProd) || '';
  }, []);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => {
      const code = item.p_article_no || item.p_code || item.article_no || '';
      const name = item.p_name || item.name || item.label || String(item.id);
      return {
        label: code ? `${code} - ${name}` : name,
        value: String(item.id)
      };
    });
  }, [fullProducts]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      enquiryCode: '',
      type: 'Store',
      customerName: '',
      contactPerson: '',
      salesPerson: '',
      enquiryDate: new Date(),
      items: [{ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '0.0' as any }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchedItems = useWatch({
    control,
    name: "items"
  }) || [];

  const rowProductOptionsMap = React.useMemo(() => {
    const selectedIds = (watchedItems || []).map((it) =>
      (it?.productType || 'regular') === 'regular' ? String(it?.articleNo || '').trim() : ''
    );

    return fields.map((_, index) => {
      const currentVal = selectedIds[index];
      const otherSelected = new Set<string>();
      selectedIds.forEach((id, i) => {
        if (i !== index && id && id !== 'undefined' && id !== 'null') {
          otherSelected.add(id);
        }
      });
      return products.filter((p) => {
        const pVal = String(p.value).trim();
        return pVal === currentVal || !otherSelected.has(pVal);
      });
    });
  }, [products, watchedItems, fields]);

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        const isNonProd = item?.productType === 'non_product';
        if (isNonProd) {
          if (!item?.productName || String(item.productName).trim() === '') {
            toast.error(`Please enter a product name for row ${i + 1} before adding a new item`);
            return;
          }
        } else if (!item?.articleNo || String(item.articleNo).trim() === '') {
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
    append({ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '0.0' as any });
  };

  const watchCustomerName = watch('customerName');

  // Contacts Dropdown (/api/configapp/dropdown/contacts/?company_id=)
  const { data: contactsRes, isLoading: isLoadingContacts } = useQuery({
    queryKey: ['contacts', watchCustomerName],
    queryFn: () => dropdownService.getContactsByCompany(watchCustomerName as string),
    enabled: !!watchCustomerName && watchCustomerName !== 'undefined' && watchCustomerName !== 'null',
  });

  const contacts = React.useMemo(() => {
    if (!contactsRes) return [];
    const contactData = extractArray(contactsRes);
    return contactData.map((item: any) => {
      if (!item) return null;
      const rawVal = item.value !== undefined && item.value !== null ? item.value : item.id;
      const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim();
      const rawLabel = item.label ||
        item.name ||
        item.contact_name ||
        item.contact_person_name ||
        fullName ||
        (rawVal ? `Contact #${rawVal}` : '');

      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }

      return {
        label: String(rawLabel && rawLabel !== 'undefined' && rawLabel !== 'null' ? rawLabel : `Contact #${rawVal}`),
        value: String(rawVal),
      };
    }).filter((item): item is { label: string; value: string } => Boolean(item));
  }, [contactsRes]);

  // Auto-select contact person if only 1 contact exists and none is chosen yet
  useEffect(() => {
    if (contacts.length === 1 && !watch('contactPerson')) {
      setValue('contactPerson', contacts[0].value, { shouldValidate: true });
    }
  }, [contacts, setValue, watch]);

  // Query store enquiry details when editing
  const { data: enquiryRes, isLoading: isLoadingEnquiry } = useQuery({
    queryKey: ['storeEnquiry', id],
    queryFn: () => storeEnquiryService.getById(id!),
    enabled: isEdit,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (isEdit && enquiryRes) {
      const enq = Array.isArray(enquiryRes)
        ? enquiryRes[0]
        : (enquiryRes?.data?.results?.[0] || enquiryRes?.results?.[0] || enquiryRes?.data || enquiryRes);

      if (enq && typeof enq === 'object') {
        const { isEditAllowed, isPending } = getStoreApprovalFlowState(enq);

        if (!isEditAllowed) {
          if (isPending) {
            toast.error("Editing is restricted while enquiry is pending approval. Please cancel the enquiry to make edits.");
          } else {
            toast.error("Enquiry is approved. Editing is disabled.");
          }
          navigate(`/store/enquiry/overview/${id}`);
          return;
        }

        setValue('enquiryCode', enq.e_code || enq.enquiry_code || enq.enquiryCode || '');
        setValue('type', 'Store');
        if (enq.e_customer_id) setValue('customerName', String(enq.e_customer_id?.id || enq.e_customer_id));
        if (enq.e_contact_id) setValue('contactPerson', String(enq.e_contact_id?.id || enq.e_contact_id));
        if (enq.e_sales_person) setValue('salesPerson', String(enq.e_sales_person?.id || enq.e_sales_person));
        if (enq.e_date) setValue('enquiryDate', new Date(enq.e_date));

        const details = enq.TblEnquiryheaderindetailsStore || enq.TblEnquiryheaderindetailsTrading || enq.items || enq.details || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.ed_product_id?.id || det.ed_product_id || '');
            const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId);
            const prodObj = typeof det.ed_product_id === 'object' && det.ed_product_id !== null ? det.ed_product_id : matchedProd;
            const uomName =
              resolveProductUom(prodObj, matchedProd) ||
              resolveUomValue(det.ed_uom || det.uom);
            const pkgVal =
              resolveProductPackage(prodObj, matchedProd) ||
              (det.ed_packaging || det.package ? String(det.ed_packaging || det.package) : '');
            const productTypeVal: 'regular' | 'non_product' =
              det.ed_product_type === 'non_product' || (!prodId && det.ed_product_name)
                ? 'non_product'
                : 'regular';
            return {
              id: det.id,
              productType: productTypeVal,
              articleNo: productTypeVal === 'regular' ? prodId : '',
              productName: productTypeVal === 'non_product' ? (det.ed_product_name || '') : '',
              uom: det.ed_uom || uomName,
              package: det.ed_package || pkgVal,
              description: det.ed_description || det.description || prodObj?.p_description || prodObj?.description || matchedProd?.p_description || matchedProd?.description || '',
              quantity: det.ed_quantity != null ? String(det.ed_quantity) : '0.0'
            };
          });
          setValue('items', mappedItems);

          // Fetch full product details for any item still missing UOM or Package
          mappedItems.forEach((mappedItem: any, idx: number) => {
            if (mappedItem.articleNo && (!mappedItem.uom || !mappedItem.package)) {
              productCatalogService.getProductById(mappedItem.articleNo)
                .then((res: any) => {
                  const raw = res?.data?.results?.[0] || res?.data?.[0] || res?.data || res;
                  const fetchedProd = Array.isArray(raw) ? raw[0] : raw;
                  if (!fetchedProd) return;
                  if (!mappedItem.uom) {
                    const fetchedUom = resolveProductUom(fetchedProd);
                    if (fetchedUom) setValue(`items.${idx}.uom` as any, fetchedUom);
                  }
                  if (!mappedItem.package) {
                    const fetchedPkg = resolveProductPackage(fetchedProd);
                    if (fetchedPkg) setValue(`items.${idx}.package` as any, fetchedPkg);
                  }
                })
                .catch(() => {});
            }
          });
        }
      }
    }
  }, [enquiryRes, isEdit, setValue, fullProducts, id, navigate, resolveProductUom, resolveProductPackage, resolveUomValue]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeEnquiryService.update(id!, payload),
    onSuccess: async () => {
      toast.success('Store enquiry updated successfully!');
      useStoreEnquiryStore.getState().invalidateCache();
      await useStoreEnquiryStore.getState().fetchEnquiries(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] }),
        queryClient.invalidateQueries({ queryKey: ['storeEnquiry', id] }),
        queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail', id] }),
        queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail'] }),
        queryClient.invalidateQueries({ queryKey: ['storeEnquiryKPI'] }),
        queryClient.invalidateQueries({ queryKey: ['storeEnquiryTransactionWorkflow', id] }),
      ]);
      queryClient.removeQueries({ queryKey: ['storeEnquiryDetail', id] });
      queryClient.removeQueries({ queryKey: ['storeEnquiry', id] });

      navigate('/store/enquiry');
    },
    onError: (err: any) => {
      console.error('Failed to update store enquiry:', err);
      toast.error(err?.message || 'Failed to update store enquiry');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storeEnquiryService.create(payload),
    onSuccess: async () => {
      toast.success('Store enquiry created successfully!');
      useStoreEnquiryStore.getState().invalidateCache();
      await useStoreEnquiryStore.getState().fetchEnquiries(true);
      queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiryKPI'] });
      navigate('/store/enquiry');
    },
    onError: (err: any) => {
      console.error('Failed to create store enquiry:', err);
      toast.error(err?.message || 'Failed to create store enquiry');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        const qtyNum = Number(item.quantity);
        if (Number.isNaN(qtyNum) || qtyNum <= 0) {
          setIsSubmitting(false);
          toast.error(`Row ${i + 1}: Quantity must be greater than 0 and cannot be negative.`);
          return;
        }
      }

      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      const enq = Array.isArray(enquiryRes)
        ? enquiryRes[0]
        : (enquiryRes?.data?.results?.[0] || enquiryRes?.results?.[0] || enquiryRes?.data || enquiryRes);

      const targetId = enq?.id || id;
      const rawFlow = enq?.approvalflow ?? enq?.approval_flow ?? enq?.e_approvalflow;
      const isApprovalFlow = rawFlow === true || rawFlow === 'true' || rawFlow === 1 || rawFlow === '1';

      const payload = {
        id: targetId ? parseInt(String(targetId)) : parseInt(id!),
        e_code: data.enquiryCode || undefined,
        e_date: data.enquiryDate.toISOString(),
        e_type: isEdit && enq?.e_type ? enq.e_type : 3, // Store entry type default is 3
        e_customer_id: parseInt(data.customerName),
        e_contact_id: parseInt(data.contactPerson),
        e_sales_person: parseInt(data.salesPerson),
        com_key: 1,
        created_by: currentUserId || null,
        last_updated_by: currentUserId || null,
        ...(isEdit ? {
          approvalflow: isApprovalFlow,
          approvalstatus: isApprovalFlow ? 'PENDING' : null,
        } : {}),
        TblEnquiryheaderindetailsStore: data.items.map(item => ({
          ...(item.id ? { id: item.id } : {}),
          ed_pid: targetId ? parseInt(String(targetId)) : parseInt(id!),
          ed_product_type: item.productType || 'regular',
          ed_product_id: item.productType === 'non_product' ? null : parseInt(item.articleNo || '0', 10),
          ed_product_name: item.productType === 'non_product' ? (item.productName || '').trim() : '',
          ed_uom: item.uom || '',
          ed_package: item.package || '',
          ed_quantity: String(item.quantity),
          ed_description: item.description || ''
        }))
      };

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit enquiry');
    }
  };

  const onInvalid = (formErrors: any) => {
    // 1. Check top-level form errors based on label validation
    for (const key of Object.keys(formErrors)) {
      if (key !== 'items' && formErrors[key]) {
        toast.error(getCleanErrorMessage(key, formErrors[key]?.message));
        return;
      }
    }
    // 2. Check items array errors
    if (formErrors?.items) {
      if (typeof formErrors.items?.message === 'string') {
        toast.error(getCleanErrorMessage('items', formErrors.items.message));
        return;
      }
      const itemErrors = formErrors.items;
      if (Array.isArray(itemErrors)) {
        for (let i = 0; i < itemErrors.length; i++) {
          const err = itemErrors[i];
          if (err?.articleNo) {
            toast.error(`Row ${i + 1}: ${getCleanErrorMessage('articleNo', err.articleNo?.message)}`);
            return;
          }
          if (err?.quantity) {
            toast.error(`Row ${i + 1}: ${getCleanErrorMessage('quantity', err.quantity?.message)}`);
            return;
          }
          for (const itemKey of Object.keys(err || {})) {
            if (err[itemKey]) {
              toast.error(`Row ${i + 1}: ${getCleanErrorMessage(itemKey, err[itemKey]?.message)}`);
              return;
            }
          }
        }
      }
    }
    toast.error('Please fill in all required fields');
  };

  const selectedDate = watch('enquiryDate');

  if (isEdit && isLoadingEnquiry && !enquiryRes) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: primaryColor }} />
        <p className="text-sm font-semibold text-slate-500">Loading store enquiry for editing...</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/enquiry">Enquiry</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Store Enquiry</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
            <FileText className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Store Enquiry' : 'Create Store Enquiry'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {isEdit && Boolean((enquiryRes as any)?.data?.is_rfq_generated || (enquiryRes as any)?.is_rfq_generated || (enquiryRes as any)?.data?.is_rfq || (enquiryRes as any)?.is_rfq || (enquiryRes as any)?.data?.is_rfq_generated === 'true') ? (
            <Button
              type="button"
              variant="outline"
              disabled
              className="gap-2 h-9 border-slate-200 opacity-60 cursor-not-allowed text-emerald-600 bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> RFQ Created
            </Button>
          ) : isEdit && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setRfqModalOpen(true)}
              className="gap-2 h-9 border-rose-200 text-rose-600 bg-rose-50/50 hover:bg-rose-100 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <FileText className="h-4 w-4 text-rose-600" /> Generate RFQ
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Enquiries
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Save Changes' : 'Save Enquiry'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6 text-left">
        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5" style={{ color: primaryColor }} /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-6 gap-y-5">
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Enquiry Code</Label>
                <Input
                  {...register('enquiryCode')}
                  className="h-9 bg-slate-50 border-slate-200 text-xs font-mono font-bold"
                  placeholder="Auto-generated"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Type</Label>
                <Input
                  value="Store"
                  readOnly
                  disabled
                  className="h-9 bg-slate-50 border-slate-200 text-xs font-bold text-slate-700 cursor-not-allowed select-none"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Enquiry Date <span className="text-rose-500">*</span></Label>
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
                      onSelect={(date) => date && setValue('enquiryDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.enquiryDate && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('enquiryDate', errors.enquiryDate.message)}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Store Supervisor <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={salesPersons}
                  value={watch('salesPerson')}
                  onChange={(val) => setValue('salesPerson' as any, val)}
                  placeholder="Select supervisor"
                />
                {errors.salesPerson && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('salesPerson', errors.salesPerson.message)}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Customer Details Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <User className="h-5 w-5" style={{ color: primaryColor }} /> Customer / Requester Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-2">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Requester / Vendor <span className="text-rose-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={companies}
                  value={watch('customerName')}
                  onChange={(val) => {
                    setValue('customerName' as any, val, { shouldValidate: true });
                    setValue('contactPerson' as any, ''); // Reset contact person on company change
                  }}
                  placeholder={isLoadingCustomers ? "Loading customers..." : "Select customer / requester"}
                  disabled={isLoadingCustomers}
                />
                {errors.customerName && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('customerName', errors.customerName.message)}</p>}
              </div>

              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-2">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Contact Person <span className="text-rose-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={contacts}
                  value={watch('contactPerson')}
                  onChange={(val) => setValue('contactPerson' as any, val, { shouldValidate: true })}
                  placeholder={
                    !watchCustomerName
                      ? "Select requester/vendor first"
                      : isLoadingContacts
                        ? "Loading contacts..."
                        : contacts.length === 0
                          ? "No contacts found"
                          : "Select contact person"
                  }
                  disabled={!watchCustomerName || isLoadingContacts || contacts.length === 0}
                />
                {errors.contactPerson && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('contactPerson', errors.contactPerson.message)}</p>}
              </div>
            </div>

            {/* Selected Requester / Vendor Info strip */}
            {watchCustomerName && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Selected Party:</span>
                  <span className="font-bold text-slate-800">
                    {companies.find(c => c.value === watchCustomerName)?.label || `Customer #${watchCustomerName}`}
                  </span>
                </div>
                <div className="h-3 w-px bg-slate-200" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Contacts:</span>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-bold",
                    contacts.length > 0
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-500"
                  )}>
                    {isLoadingContacts ? "Loading contacts..." : `${contacts.length} available`}
                  </span>
                </div>
                {watch('contactPerson') && (
                  <>
                    <div className="h-3 w-px bg-slate-200" />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Selected Contact:</span>
                      <span className="font-semibold text-slate-800">
                        {contacts.find(ct => ct.value === watch('contactPerson'))?.label || `Contact #${watch('contactPerson')}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Inventory Requirements Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Inventory Requirements
            </CardTitle>
            <Button
              type="button"
              size="sm"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
              className="gap-1.5 h-9 text-xs font-semibold text-white px-4 rounded-full shadow-sm hover:opacity-90 transition-all active:scale-95"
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
                    <TableHead className="w-40 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product Type</TableHead>
                    <TableHead className="w-[260px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Package</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Specifications</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3 w-40">
                        <select
                          value={watch(`items.${index}.productType`) || 'regular'}
                          onChange={(e) => {
                            const nextType = e.target.value as 'regular' | 'non_product';
                            setValue(`items.${index}.productType` as any, nextType, { shouldValidate: true, shouldDirty: true });
                            setValue(`items.${index}.articleNo` as any, '', { shouldValidate: false, shouldDirty: true });
                            setValue(`items.${index}.productName` as any, '', { shouldValidate: false, shouldDirty: true });
                            setValue(`items.${index}.uom` as any, '', { shouldDirty: true });
                            setValue(`items.${index}.package` as any, '', { shouldDirty: true });
                            setValue(`items.${index}.description` as any, '', { shouldDirty: true });
                          }}
                          className="h-9 w-full min-w-[136px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-medium text-slate-800 dark:text-slate-200"
                        >
                          <option value="regular">Regular Product</option>
                          <option value="non_product">Non-Product</option>
                        </select>
                      </TableCell>
                      <TableCell className="p-3 w-[260px] max-w-[260px]">
                        {(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? (
                          <>
                            <Input
                              {...register(`items.${index}.productName`)}
                              className="h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs shadow-none"
                              placeholder="Type product / article name..."
                            />
                            {errors.items?.[index]?.productName && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.productName?.message}</p>}
                          </>
                        ) : (
                          <>
                            <CustomSearchSelect
                              options={rowProductOptionsMap[index] ?? products}
                              value={watch(`items.${index}.articleNo`)}
                              onChange={(val) => {
                                if (!val) {
                                  setValue(`items.${index}.articleNo` as any, '', { shouldValidate: true, shouldDirty: true });
                                  setValue(`items.${index}.uom` as any, '', { shouldValidate: true, shouldDirty: true });
                                  setValue(`items.${index}.package` as any, '', { shouldValidate: true, shouldDirty: true });
                                  setValue(`items.${index}.description` as any, '', { shouldValidate: true, shouldDirty: true });
                                  setValue(`items.${index}.quantity` as any, '0.0', { shouldValidate: true, shouldDirty: true });
                                  return;
                                }
                                const article = fullProducts.find(a => String(a.id) === String(val));
                                if (article) {
                                  const selectedId = String(article.id);
                                  setValue(`items.${index}.articleNo` as any, selectedId, { shouldValidate: true, shouldDirty: true, shouldTouch: true });

                                  const uomName = resolveProductUom(article);
                                  setValue(`items.${index}.uom` as any, uomName, { shouldValidate: true, shouldDirty: true });

                                  const pkgVal = resolveProductPackage(article);
                                  setValue(`items.${index}.package` as any, pkgVal, { shouldValidate: true, shouldDirty: true });

                                  const specVal = article.p_description || article.description || '';
                                  setValue(`items.${index}.description` as any, specVal, { shouldValidate: true, shouldDirty: true });

                                  // If dropdown product payload lacks UOM, Package, or Specifications, fetch full product record
                                  if (!uomName || !pkgVal || !specVal) {
                                    productCatalogService.getProductById(article.id)
                                      .then((res: any) => {
                                        if (String(watch(`items.${index}.articleNo`)) !== selectedId) return;
                                        const raw = res?.data?.results?.[0] || res?.data?.[0] || res?.data || res;
                                        const fetchedProd = Array.isArray(raw) ? raw[0] : raw;
                                        if (!fetchedProd) return;

                                        if (!uomName) {
                                          const resolvedUom = resolveProductUom(fetchedProd, article);
                                          if (resolvedUom) {
                                            setValue(`items.${index}.uom` as any, resolvedUom, { shouldValidate: true, shouldDirty: true });
                                          }
                                        }
                                        if (!pkgVal) {
                                          const resolvedPkg = resolveProductPackage(fetchedProd, article);
                                          if (resolvedPkg) {
                                            setValue(`items.${index}.package` as any, resolvedPkg, { shouldValidate: true, shouldDirty: true });
                                          }
                                        }
                                        if (!specVal) {
                                          const resolvedSpec = fetchedProd.p_description || fetchedProd.description || '';
                                          if (resolvedSpec) {
                                            setValue(`items.${index}.description` as any, resolvedSpec, { shouldValidate: true, shouldDirty: true });
                                          }
                                        }
                                      })
                                      .catch((err) => {
                                        console.error('Failed to fetch full product details', err);
                                      });
                                  }

                                  // In the first the quantity is 0.0, keep existing user entered quantity if already set
                                  const currentQty = watch(`items.${index}.quantity`);
                                  if (!currentQty || currentQty === '0.0' || currentQty === 0 || currentQty === '0') {
                                    setValue(`items.${index}.quantity` as any, '0.0', { shouldValidate: false, shouldDirty: false });
                                  }
                                }
                              }}
                              placeholder="Select Product"
                            />
                            {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('articleNo', errors.items[index]?.articleNo?.message)}</p>}
                          </>
                        )}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className={cn(
                            "h-9 text-xs font-bold font-mono text-center shadow-none",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                          )}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                          tabIndex={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? 0 : -1}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter UOM" : "Auto"}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.package`)}
                          className={cn(
                            "h-9 text-xs font-medium shadow-none",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                          )}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                          tabIndex={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? 0 : -1}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter Package" : "Auto"}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.description`)}
                          className={cn(
                            "h-9 text-xs font-medium shadow-none",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                              : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                          )}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                          tabIndex={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? 0 : -1}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter Specifications..." : "Auto"}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0.01"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          onFocus={(e) => {
                            if (e.target.value === '0.0' || e.target.value === '0') {
                              e.target.select();
                            }
                          }}
                          {...register(`items.${index}.quantity`, {
                            onChange: (e) => {
                              const val = Number(e.target.value);
                              if (val < 0) {
                                setValue(`items.${index}.quantity` as any, '0.0', { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          })}
                          placeholder="0.0"
                          className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.quantity && "border-rose-500")}
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[11px] text-rose-500 mt-1 text-right">{getCleanErrorMessage('quantity', errors.items[index]?.quantity?.message)}</p>}
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={fields.length === 1}
                          className={cn(
                            "h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors",
                            "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-400 disabled:hover:bg-transparent"
                          )}
                          onClick={() => remove(index)}
                          title={fields.length === 1 ? "At least one item is required" : "Delete row"}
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
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding requested articles.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>

      {isEdit && id && (
        <GenerateRFQModal
          isOpen={rfqModalOpen}
          onClose={() => setRfqModalOpen(false)}
          enquiry={{ id, enquiryCode: watch('enquiryCode'), customerName: watch('customerName') }}
        />
      )}
    </motion.div>
  );
}
