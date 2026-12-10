import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, NavLink, useParams, useLocation, useSearchParams } from 'react-router-dom';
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
  Truck,
  Building2,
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
import { useAuthStore } from '@/store/useAuthStore';
import { useStoreSupplierOfferStore } from '@/store/useStoreSupplierOfferStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { storeSupplierOfferService, storeRFQService, storeEnquiryService } from '@/services/store/storeServices';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import { dropdownService } from '@/services/dropdownService';


const FIELD_LABEL_MAP: Record<string, string> = {
  supplierName: 'Supplier',
  offerNo: 'Offer No',
  offerDate: 'Offer Date',
  paymentTerms: 'Payment Terms',
  currency: 'Currency',
  articleNo: 'Product / Article',
  price: 'Price',
  minQuantity: 'Min Quantity',
};

const getCleanErrorMessage = (fieldName: string, rawMessage?: any): string => {
  const str = typeof rawMessage === 'string' ? rawMessage : (rawMessage?.message || '');
  if (!str || str.toLowerCase().includes('invalid input') || str.toLowerCase().includes('expected string') || str.toLowerCase().includes('expected date')) {
    const label = FIELD_LABEL_MAP[fieldName] || fieldName;
    return `${label} is required`;
  }
  return str;
};

const offerSchema = z.object({
  offerCode: z.string().optional(),
  supplierName: z.string({ message: 'Supplier is required' }).min(1, 'Supplier is required'),
  contactPerson: z.string().optional(),
  rfq: z.string().optional(),
  enquiry: z.string().optional(),
  offerNo: z.string({ message: 'Offer No is required' }).min(1, 'Offer No is required'),
  offerDate: z.date({
    message: "Offer Date is required"
  }),
  placeOfOrigin: z.string().optional(),
  placeOfDestination: z.string().optional(),
  paymentDetails: z.string().optional(),
  paymentTerms: z.string({ message: 'Payment Terms is required' }).min(1, 'Payment Terms is required'),
  shipmentTerms: z.string().optional(),
  validUpTo: z.date().optional().nullable(),
  specificCustomer: z.boolean().optional(),
  customerId: z.string().optional(),
  description: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string({ message: 'Product / Article is required' }).min(1, 'Product / Article is required'),
    productShortName: z.string().optional(),
    category: z.string().optional(),
    productName: z.string().optional(),
    uom: z.string().optional(),
    currency: z.string({ message: 'Currency is required' }).min(1, 'Currency is required'),
    price: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? 0 : Number(val)),
      z.number().min(0, 'Price is required')
    ),
    minQuantity: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? 0 : Number(val)),
      z.number().min(0, 'Min Quantity is required')
    ),
  }), { message: 'At least one item is required' }).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof offerSchema>;

export default function StoreSupplierOfferCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isEdit = !!id;
  const returnUrl = searchParams.get('returnUrl') || (location.state as any)?.from;

  const handleBack = () => {
    if (returnUrl) {
      navigate(returnUrl);
    } else if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate('/store/supplier-offer');
    }
  };

  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validUpToOpen, setValidUpToOpen] = useState(false);
  const [enquiryCode, setEnquiryCode] = useState<string>('');
  const lastAppliedEnquiryRef = useRef<string | null>(null);
  const { data: dropdownsData } = useDropdownsQuery();

  // Load suppliers dropdown from /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['supplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
    staleTime: 1000 * 60 * 5,
  });

  // Load customer dropdown from /api/agencyapp/company/customer-dropdown/ for specific customer
  const { data: customerDropdownRes } = useQuery({
    queryKey: ['customerDropdown'],
    queryFn: () => dropdownService.getCustomerDropdown(),
    staleTime: 1000 * 60 * 5,
  });

  const suppliers = useMemo(() => {
    const rawData =
      supplierDropdownRes?.data?.results ||
      supplierDropdownRes?.data ||
      supplierDropdownRes?.results ||
      supplierDropdownRes;
    const supplierList = Array.isArray(rawData) ? rawData : [];
    return supplierList
      .map((s: any) => {
        const supId =
          s.value !== undefined && s.value !== null
            ? s.value
            : s.id || s.supplier_id || s.com_id || s.com_key;
        const labelName =
          s.label ||
          s.com_displayname ||
          s.com_name ||
          s.name ||
          s.company_name ||
          s.com_legalname ||
          (supId ? `Supplier #${supId}` : '');
        return {
          label: String(labelName && labelName !== 'undefined' ? labelName : `Supplier #${supId}`),
          value: String(supId ?? ''),
          raw: s,
        };
      })
      .filter((item: any) => item.value !== '' && item.value !== 'undefined');
  }, [supplierDropdownRes]);

  const customers = useMemo(() => {
    const rawData =
      customerDropdownRes?.data?.results ||
      customerDropdownRes?.data ||
      customerDropdownRes?.results ||
      customerDropdownRes;
    const customerList = Array.isArray(rawData) ? rawData : [];
    return customerList
      .map((c: any) => {
        const custId =
          c.value !== undefined && c.value !== null
            ? c.value
            : c.id || c.customer_id || c.com_id || c.com_key;
        const labelName =
          c.label ||
          c.com_displayname ||
          c.com_name ||
          c.name ||
          c.company_name ||
          c.com_legalname ||
          (custId ? `Customer #${custId}` : '');
        return {
          label: String(labelName && labelName !== 'undefined' ? labelName : `Customer #${custId}`),
          value: String(custId ?? ''),
        };
      })
      .filter((item: any) => item.value !== '' && item.value !== 'undefined');
  }, [customerDropdownRes]);

  const fullProducts = useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = useMemo(() => {
    return fullProducts.map((item: any) => {
      const codePart = item.p_code || item.p_article_no ? `${item.p_code || item.p_article_no}` : '';
      const namePart = item.p_name || item.name || `Product #${item.id}`;
      const shortPart = item.p_short_name || item.short_name || '';
      const label = shortPart
        ? `${shortPart} - ${namePart}`
        : (codePart ? `${codePart} - ${namePart}` : namePart);
      return {
        label,
        value: String(item.id),
        shortName: shortPart || codePart || namePart,
      };
    });
  }, [fullProducts]);

  const paymentTermsList = useMemo(() => {
    const ptRes = dropdownsData?.ptRes;
    const ptData = Array.isArray(ptRes) ? ptRes : ptRes?.data || [];
    return ptData.map((item: any) => ({
      label: item.pt_name || item.name || item.pt_details || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.ptRes]);

  const currencies = useMemo(() => {
    const curRes = dropdownsData?.curRes;
    const curData = Array.isArray(curRes) ? curRes : curRes?.data || [];
    return curData.map((item: any) => ({
      label: item.currency_code || item.currency_name || item.cc_name || item.code || item.name || String(item.id),
      value: String(item.id)
    }));
  }, [dropdownsData?.curRes]);

  const defaultCurrency = useMemo(() => {
    const eur = currencies.find(c => c.label.toUpperCase().includes('EUR'));
    if (eur) return eur.value;
    const usd = currencies.find(c => c.label.toUpperCase().includes('USD'));
    if (usd) return usd.value;
    return currencies[0]?.value || '1';
  }, [currencies]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(offerSchema) as any,
    defaultValues: {
      offerCode: '',
      supplierName: '',
      contactPerson: '',
      rfq: '',
      enquiry: '',
      offerNo: '',
      offerDate: new Date(),
      placeOfOrigin: '',
      placeOfDestination: '',
      paymentDetails: '',
      paymentTerms: '',
      shipmentTerms: '',
      validUpTo: null,
      specificCustomer: false,
      customerId: '',
      description: '',
      items: [
        {
          articleNo: '',
          productShortName: '',
          category: '',
          productName: '',
          uom: 'Mtrs',
          currency: defaultCurrency,
          price: 0,
          minQuantity: '' as any,
        }
      ]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchSupplierId = watch('supplierName');
  const watchSpecificCustomer = watch('specificCustomer');

  // Fetch contacts dynamically when supplier is selected
  const { data: contactData } = useQuery({
    queryKey: ['supplierContacts', watchSupplierId],
    queryFn: () => dropdownService.getContactsByCompany(watchSupplierId),
    enabled: !!watchSupplierId
  });

  const contactsList = useMemo(() => {
    const data = Array.isArray(contactData) ? contactData : (contactData?.data || contactData?.results || []);
    const list = data.map((item: any) => {
      const name = item.display_name || item.name || `${item.first_name || ''} ${item.last_name || ''}`.trim() || item.contact_person || String(item.id);
      return {
        label: name,
        value: String(item.id || item.value || name)
      };
    });
    return list;
  }, [contactData]);

  // RFQ dropdown from GET /api/storeapp/tblrfqstore/filter/?paginate=false&supplier_id=${supplierId}
  const { data: rfqListRes, isLoading: isLoadingRfqs } = useQuery({
    queryKey: ['storeRfqsStore', watchSupplierId],
    queryFn: () => storeRFQService.getRFQsBySupplier(watchSupplierId),
    enabled: Boolean(watchSupplierId),
    staleTime: 1000 * 60 * 2,
  });

  // Load offer for edit mode
  const { data: supplierOfferRes } = useQuery({
    queryKey: ['storeSupplierOffer', id],
    queryFn: () => storeSupplierOfferService.getById(id!),
    enabled: isEdit,
  });

  const rfqsList = useMemo(() => {
    if (!watchSupplierId) return [];
    const rawData: any = rfqListRes;
    const raw = Array.isArray(rawData)
      ? rawData
      : (rawData?.data?.results || rawData?.results || (Array.isArray(rawData?.data) ? rawData.data : []));

    const list = raw.map((item: any) => {
      const rfqId = item.id ?? item.value;
      const rfqCode = item.rfq_code || item.code || (rfqId ? `RFQ #${rfqId}` : '');
      const enqObj = item.store_enquiry_id || item.enquiry_id || item.enquiry || (item.source_type === 'ENQUIRY' ? item.source_id : null);
      const enqCode = typeof enqObj === 'object' && enqObj !== null
        ? (enqObj.e_code || enqObj.code || enqObj.enquiry_code)
        : (item.enquiry_code || (enqObj ? `ENQ #${enqObj}` : ''));

      let label = rfqCode;
      if (enqCode) {
        label = `${rfqCode} (${enqCode})`;
      }

      return {
        label: label || `RFQ #${rfqId}`,
        value: String(rfqId),
        raw: item,
      };
    }).filter((opt: any) => Boolean(opt.value && opt.value !== 'undefined'));

    if (isEdit && supplierOfferRes) {
      const off = supplierOfferRes?.data || supplierOfferRes;
      const rfqObj = off?.rfq || off?.rfq_id;
      const rfqId = typeof rfqObj === 'object' && rfqObj !== null ? (rfqObj.id || rfqObj.value) : rfqObj;
      if (rfqId && !list.some((r: any) => String(r.value) === String(rfqId))) {
        const rfqCode = typeof rfqObj === 'object' && rfqObj !== null ? (rfqObj.rfq_code || `RFQ #${rfqId}`) : `RFQ #${rfqId}`;
        list.unshift({ label: rfqCode, value: String(rfqId), raw: rfqObj });
      }
    }

    return list;
  }, [rfqListRes, watchSupplierId, isEdit, supplierOfferRes]);

  const watchRfq = watch('rfq');
  const watchEnquiry = watch('enquiry');
  const selectedRfq = useMemo(() => {
    return rfqsList.find((r: any) => String(r.value) === String(watchRfq));
  }, [rfqsList, watchRfq]);

  const activeEnquiryId = useMemo(() => {
    if (watchEnquiry && watchEnquiry !== 'none') return watchEnquiry;
    const rfqRaw = selectedRfq?.raw;
    const enqObj = rfqRaw?.store_enquiry_id || rfqRaw?.enquiry_id || rfqRaw?.enquiry || (rfqRaw?.source_type === 'ENQUIRY' ? rfqRaw?.source_id : null);
    const enqId = typeof enqObj === 'object' && enqObj !== null ? enqObj.id : enqObj;
    return enqId ? String(enqId) : '';
  }, [watchEnquiry, selectedRfq]);

  // Enquiry detail from Store module: GET /api/storeapp/tblenquiryheaderstore/?id=${enquiryId}
  const { data: enquiryDetailRes, isLoading: isLoadingEnquiry } = useQuery({
    queryKey: ['storeEnquiryStoreHeader', activeEnquiryId],
    queryFn: () => storeEnquiryService.getById(activeEnquiryId),
    enabled: Boolean(activeEnquiryId),
    staleTime: 1000 * 60 * 5,
  });

  const enquiriesList = useMemo(() => {
    if (!watchSupplierId) return [];
    const list: any[] = [];
    const seenEnqIds = new Set<string>();

    // If an RFQ is selected, prioritize its linked enquiry
    const rfqsToScan = selectedRfq && selectedRfq.value !== 'none'
      ? [selectedRfq]
      : rfqsList.filter((r: any) => r.value !== 'none');

    rfqsToScan.forEach((r: any) => {
      const rfqRaw = r.raw;
      if (!rfqRaw) return;
      const enqObj = rfqRaw?.store_enquiry_id || rfqRaw?.enquiry_id || rfqRaw?.enquiry || (rfqRaw?.source_type === 'ENQUIRY' ? rfqRaw?.source_id : null);
      const enqId = typeof enqObj === 'object' && enqObj !== null ? enqObj.id : enqObj;
      if (enqId && !seenEnqIds.has(String(enqId))) {
        seenEnqIds.add(String(enqId));
        let enqCode = typeof enqObj === 'object' && enqObj !== null
          ? (enqObj.e_code || enqObj.enquiry_code || enqObj.code || `ENQ #${enqId}`)
          : (rfqRaw?.enquiry_code || `ENQ #${enqId}`);
        if (enquiryDetailRes && String(enquiryDetailRes?.id || enquiryDetailRes?.data?.id) === String(enqId)) {
          const enqData = enquiryDetailRes?.data || enquiryDetailRes;
          const custName = enqData.customer_name || enqData.e_customer_id?.com_name || '';
          if (custName) enqCode = `${enqCode} - ${custName}`;
        }
        list.push({
          label: enqCode,
          value: String(enqId),
          raw: typeof enqObj === 'object' ? enqObj : rfqRaw,
        });
      }
    });

    if (isEdit && supplierOfferRes) {
      const off = supplierOfferRes?.data || supplierOfferRes;
      const enqObj = off?.enquiry || off?.enquiry_id || off?.store_enquiry_id;
      const enqId = typeof enqObj === 'object' && enqObj !== null ? (enqObj.id || enqObj.value) : enqObj;
      if (enqId && !seenEnqIds.has(String(enqId))) {
        seenEnqIds.add(String(enqId));
        const enqCode = typeof enqObj === 'object' && enqObj !== null ? (enqObj.e_code || `ENQ #${enqId}`) : `ENQ #${enqId}`;
        list.unshift({ label: enqCode, value: String(enqId), raw: enqObj });
      }
    }

    return list;
  }, [rfqsList, selectedRfq, watchSupplierId, isEdit, supplierOfferRes, enquiryDetailRes]);

  const applyEnquiryDetails = (enqData: any) => {
    if (!enqData) return;

    // 1. Customer
    const custId =
      enqData.e_customer_id?.id ||
      enqData.e_customer_id ||
      enqData.customer_id?.id ||
      enqData.customer_id ||
      enqData.cust_id ||
      enqData.com_id?.id ||
      enqData.com_id;
    if (custId && !watch('customerId')) {
      setValue('specificCustomer', true);
      setValue('customerId', String(custId));
    }

    // 2. Extract detail items from enquiry
    const enqItems =
      enqData.TblEnquiryheaderindetailsStore ||
      enqData.TblenquiryheaderinEnquirydetailsStore ||
      enqData.TblEnquiryheaderindetailsTrading ||
      enqData.TblEnquiryheaderindetails ||
      enqData.tbl_enquiry_details ||
      enqData.details ||
      enqData.items ||
      enqData.products_data ||
      [];

    let mappedItems: any[] = [];

    if (Array.isArray(enqItems) && enqItems.length > 0) {
      const activeItems = enqItems.filter(
        (item: any) => !item.deleted && !item.deleted_date && !item.is_deleted
      );

      mappedItems = activeItems.map((item: any) => {
        const rawProdId =
          item.ed_product_id?.id ||
          item.ed_product_id ||
          item.product_id?.id ||
          item.product_id ||
          item.product?.id ||
          item.product ||
          item.p_id ||
          item.id ||
          '';

        const prodId = typeof rawProdId === 'object' && rawProdId !== null ? (rawProdId.id || '') : String(rawProdId);

        const matchedProd = fullProducts.find(
          (p: any) =>
            String(p.id) === prodId ||
            (p.p_article_no && String(p.p_article_no) === prodId) ||
            (p.p_code && String(p.p_code) === prodId) ||
            (item.article_no && (p.p_article_no === item.article_no || p.p_code === item.article_no))
        );

        let catName = item.category_name || item.category || item.cat_name || '';
        if (!catName && matchedProd) {
          catName =
            matchedProd.cat_name ||
            matchedProd.category_name ||
            (typeof matchedProd.p_category === 'object' && matchedProd.p_category !== null
              ? matchedProd.p_category.cat_name || matchedProd.p_category.category_name || matchedProd.p_category.name
              : '') ||
            (typeof matchedProd.category === 'object' && matchedProd.category !== null
              ? matchedProd.category.cat_name || matchedProd.category.category_name || matchedProd.category.name
              : '') ||
            (typeof matchedProd.p_category === 'string' ? matchedProd.p_category : '') ||
            matchedProd.product_category ||
            matchedProd.category ||
            '';
        }

        const pName =
          item.product_name ||
          item.p_name ||
          item.ed_product_description ||
          item.ed_description ||
          item.description ||
          matchedProd?.p_name ||
          matchedProd?.name ||
          matchedProd?.p_description ||
          '';

        const shortName =
          matchedProd?.p_short_name ||
          matchedProd?.short_name ||
          matchedProd?.p_code ||
          matchedProd?.p_article_no ||
          item.article_no ||
          item.p_article_no ||
          pName;

        const uom =
          item.uom ||
          item.ed_uom?.name ||
          item.ed_uom?.uom_name ||
          item.ed_uom ||
          matchedProd?.p_uom?.uom_name ||
          matchedProd?.p_uom?.name ||
          'Mtrs';

        const itemCurrency =
          item.currency_id?.id ||
          item.currency_id ||
          item.currency ||
          enqData.currency_id ||
          defaultCurrency;

        const qty =
          parseFloat(String(item.quantity ?? item.ed_quantity ?? item.min_quantity ?? item.qty ?? '1')) || 1;

        const price =
          parseFloat(
            String(
              item.price ??
              item.ed_price ??
              item.ed_unit_price ??
              item.unit_price ??
              item.ed_target_price ??
              item.target_price ??
              matchedProd?.p_sale_price ??
              matchedProd?.p_mrp ??
              matchedProd?.p_base_price ??
              0
            )
          ) || 0;

        return {
          articleNo: matchedProd ? String(matchedProd.id) : prodId,
          productShortName: shortName,
          category: catName,
          productName: pName,
          uom: typeof uom === 'string' ? uom : 'Mtrs',
          currency: String(itemCurrency),
          price: price,
          minQuantity: qty,
        };
      });
    }

    // 3. Fallback to RFQ's products_data if enqItems was empty
    if (mappedItems.length === 0) {
      const rfqObj = selectedRfq?.raw || enqData;
      if (Array.isArray(rfqObj?.products_data) && rfqObj.products_data.length > 0) {
        mappedItems = rfqObj.products_data.map((item: any) => {
          const prodId = String(item.product_id || item.id || '');
          const matchedProd = fullProducts.find(
            (p: any) =>
              String(p.id) === prodId ||
              (p.p_article_no && String(p.p_article_no) === prodId) ||
              (p.p_code && String(p.p_code) === prodId)
          );
          return {
            articleNo: matchedProd ? String(matchedProd.id) : prodId,
            productShortName: matchedProd?.p_short_name || matchedProd?.short_name || matchedProd?.p_code || item.article_no || '',
            category: item.category_name || item.category || matchedProd?.cat_name || matchedProd?.category_name || '',
            productName: item.product_name || matchedProd?.p_name || matchedProd?.name || '',
            uom: item.uom || matchedProd?.p_uom?.uom_name || 'Mtrs',
            currency: String(item.currency_id || defaultCurrency),
            price: parseFloat(String(item.price || matchedProd?.p_sale_price || 0)) || 0,
            minQuantity: parseFloat(String(item.quantity || item.qty || 1)) || 1,
          };
        });
      }
    }

    if (mappedItems.length > 0) {
      setValue('items', mappedItems, { shouldValidate: true });
      const enqCode = enqData.e_code || enqData.enquiry_code || enqData.code || (enqData.id ? `ENQ #${enqData.id}` : '');
      toast.success(`Loaded ${mappedItems.length} product(s) from enquiry ${enqCode}`.trim());
    }
  };

  const fetchAndApplyEnquiry = async (enqId: string, fallbackRfqRaw?: any) => {
    if (!enqId || enqId === 'none') return;
    try {
      let enqData: any = null;
      if (enquiryDetailRes && String(enquiryDetailRes?.id || enquiryDetailRes?.data?.id) === String(enqId)) {
        enqData = enquiryDetailRes?.data || enquiryDetailRes;
      } else {
        const res = await storeEnquiryService.getById(enqId);
        enqData = res?.data || res;
      }

      const items =
        enqData?.TblEnquiryheaderindetailsStore ||
        enqData?.TblenquiryheaderinEnquirydetailsStore ||
        enqData?.TblEnquiryheaderindetails ||
        enqData?.tbl_enquiry_details ||
        enqData?.details ||
        enqData?.items ||
        enqData?.products_data;

      if (Array.isArray(items) && items.length > 0) {
        lastAppliedEnquiryRef.current = String(enqId);
        applyEnquiryDetails(enqData);
        return;
      }

      // Fallback: check fallbackRfqRaw or selectedRfq products_data
      const rfqToUse = fallbackRfqRaw || selectedRfq?.raw;
      if (Array.isArray(rfqToUse?.products_data) && rfqToUse.products_data.length > 0) {
        lastAppliedEnquiryRef.current = String(enqId);
        applyEnquiryDetails(rfqToUse);
        return;
      }

      if (enqData) {
        lastAppliedEnquiryRef.current = String(enqId);
        applyEnquiryDetails(enqData);
      }
    } catch (err) {
      console.error('Failed to load enquiry products', err);
      const rfqToUse = fallbackRfqRaw || selectedRfq?.raw;
      if (Array.isArray(rfqToUse?.products_data) && rfqToUse.products_data.length > 0) {
        applyEnquiryDetails(rfqToUse);
      }
    }
  };

  useEffect(() => {
    if (!isEdit && enquiryDetailRes && activeEnquiryId) {
      if (lastAppliedEnquiryRef.current !== String(activeEnquiryId)) {
        const enq = enquiryDetailRes?.data || enquiryDetailRes;
        const items =
          enq?.TblEnquiryheaderindetailsStore ||
          enq?.TblenquiryheaderinEnquirydetailsStore ||
          enq?.TblEnquiryheaderindetails ||
          enq?.tbl_enquiry_details ||
          enq?.details ||
          enq?.items ||
          enq?.products_data;
        if (Array.isArray(items) && items.length > 0) {
          lastAppliedEnquiryRef.current = String(activeEnquiryId);
          applyEnquiryDetails(enq);
        }
      }
    }
  }, [enquiryDetailRes, activeEnquiryId, isEdit]);

  const handleRfqChange = async (val: string) => {
    if (!val || val === 'none') {
      setValue('rfq', '');
      setValue('enquiry', '');
      return;
    }
    setValue('rfq', val);
    const matchedRfq = rfqsList.find((r: any) => String(r.value) === String(val));
    const rfqRaw = matchedRfq?.raw;
    const enqObj = rfqRaw?.store_enquiry_id || rfqRaw?.enquiry_id || rfqRaw?.enquiry || (rfqRaw?.source_type === 'ENQUIRY' ? rfqRaw?.source_id : null);
    const enqId = typeof enqObj === 'object' && enqObj !== null ? enqObj.id : enqObj;
    if (enqId) {
      const enqIdStr = String(enqId);
      setValue('enquiry', enqIdStr);
      await fetchAndApplyEnquiry(enqIdStr, rfqRaw);
    } else if (Array.isArray(rfqRaw?.products_data) && rfqRaw.products_data.length > 0) {
      setValue('enquiry', '');
      applyEnquiryDetails(rfqRaw);
    } else {
      setValue('enquiry', '');
    }
  };

  const handleEnquiryChange = async (val: string) => {
    if (!val || val === 'none') {
      setValue('enquiry', '');
      return;
    }
    setValue('enquiry', val);
    await fetchAndApplyEnquiry(val);
  };

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (!item?.articleNo || String(item.articleNo).trim() === '') {
          toast.error(`Please select a product for row ${i + 1} before adding a new item`);
          return;
        }
        const qtyNum = parseFloat(String(item?.minQuantity ?? '0'));
        if (isNaN(qtyNum) || qtyNum <= 0) {
          toast.error(`Please enter a valid quantity for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }

    const selectedIds = new Set((currentItems || []).map((it: any) => String(it?.articleNo || '').trim()));
    const selectedShorts = new Set((currentItems || []).map((it: any) => String(it?.productShortName || '').trim().toLowerCase()));
    const remainingProducts = products.filter((p: any) => {
      const pVal = String(p.value).trim();
      const pShort = String(p.shortName || '').trim().toLowerCase();
      if (selectedIds.has(pVal)) return false;
      if (pShort && selectedShorts.has(pShort)) return false;
      return true;
    });

    if (products.length > 0 && remainingProducts.length === 0) {
      toast.error('All available products have already been added');
      return;
    }

    append({
      articleNo: '',
      productShortName: '',
      category: '',
      productName: '',
      uom: 'Mtrs',
      currency: defaultCurrency,
      price: 0,
      minQuantity: '' as any,
    });
  };

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (isEdit && supplierOfferRes) {
      const offer = supplierOfferRes?.data || supplierOfferRes;
      if (offer && !Array.isArray(offer)) {
        const offCode = offer.offer_code || offer.offerCode || '';
        const offNo = offer.offer_no || offer.offerNo || '';
        const offDate = offer.offer_date ? new Date(offer.offer_date) : new Date();
        const valDateRaw = offer.validity_date || offer.valid_upto || offer.validUntil;
        const valDate = valDateRaw ? new Date(valDateRaw) : null;

        setValue('offerCode', offCode);
        setValue('offerNo', offNo);
        setValue('offerDate', offDate);
        if (valDate && !isNaN(valDate.getTime())) {
          setValue('validUpTo', valDate);
        } else {
          setValue('validUpTo', null);
        }

        // Supplier
        const rawSuppData =
          supplierDropdownRes?.data?.results ||
          supplierDropdownRes?.data ||
          supplierDropdownRes?.results ||
          supplierDropdownRes;
        const suppData = Array.isArray(rawSuppData) ? rawSuppData : [];
        let supplierVal = '';
        if (offer.com_id) {
          supplierVal = String(offer.com_id.id || offer.com_id);
          if (isNaN(Number(supplierVal))) {
            const matchedComp = suppData.find((c: any) => {
              const name = c.label || c.com_name || c.com_displayname || c.name || c.company_name;
              return name === supplierVal;
            });
            if (matchedComp) {
              const matchedId = matchedComp.value ?? matchedComp.id ?? matchedComp.supplier_id ?? matchedComp.com_id;
              if (matchedId) supplierVal = String(matchedId);
            }
          }
        }
        setValue('supplierName', supplierVal);

        // Contact Person
        if (offer.contact_person) {
          const cp = offer.contact_person;
          setValue('contactPerson', String(cp.id || cp.value || cp));
        }

        // RFQ
        if (offer.rfq !== undefined && offer.rfq !== null) {
          const rfqVal = typeof offer.rfq === 'object' ? (offer.rfq.id || offer.rfq.value) : offer.rfq;
          if (rfqVal) setValue('rfq', String(rfqVal));
        } else if (offer.rfq_id) {
          const rfqVal = typeof offer.rfq_id === 'object' ? (offer.rfq_id.id || offer.rfq_id.value) : offer.rfq_id;
          if (rfqVal) setValue('rfq', String(rfqVal));
        }

        // Enquiry
        if (offer.enquiry !== undefined && offer.enquiry !== null) {
          const enqVal = typeof offer.enquiry === 'object' ? (offer.enquiry.id || offer.enquiry.value) : offer.enquiry;
          if (enqVal) setValue('enquiry', String(enqVal));
        } else if (offer.enquiry_id || offer.store_enquiry_id) {
          const enqObj = offer.enquiry_id || offer.store_enquiry_id;
          const enqVal = typeof enqObj === 'object' ? (enqObj.id || enqObj.value) : enqObj;
          if (enqVal) setValue('enquiry', String(enqVal));
        }

        // Origin and Destination
        setValue('placeOfOrigin', offer.place_dest || offer.place_of_origin || offer.placeOfOrigin || offer.origin || '');
        setValue('placeOfDestination', offer.destination || offer.place_of_destination || offer.placeOfDestination || '');

        // Payment Details & Terms
        setValue('paymentDetails', offer.payment || offer.payment_details || offer.paymentDetails || '');
        let ptVal = '';
        if (offer.payment_terms) {
          ptVal = String(offer.payment_terms.id || offer.payment_terms);
        }
        setValue('paymentTerms', ptVal);

        // Shipment Terms
        setValue('shipmentTerms', offer.shipment || offer.shipment_terms || offer.delivery_terms || offer.deliveryTerms || '');

        // Specific Customer
        const isSpecCust = Boolean(offer.is_specific || offer.specific_customer || offer.is_specific_customer);
        setValue('specificCustomer', isSpecCust);
        if (offer.cust_id || offer.customer_id) {
          const cid = offer.cust_id || offer.customer_id;
          setValue('customerId', String(cid.id || cid));
        }

        // Description
        setValue('description', offer.description || '');

        // Items
        const details = offer.OFFER_ID_inTblOffersMasterStore || offer.TblSupplierQuotationheaderinSupplierQuotationdetailsStore || offer.items || offer.details || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.product_id?.id || det.product_id || det.sqd_product_id?.id || det.sqd_product_id || '');
            const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId);

            let catName = det.cat_name || det.category_name || '';
            if (!catName && matchedProd) {
              catName = matchedProd.cat_name
                || matchedProd.category_name
                || (typeof matchedProd.p_category === 'object' && matchedProd.p_category !== null ? (matchedProd.p_category.cat_name || matchedProd.p_category.category_name || matchedProd.p_category.name) : '')
                || (typeof matchedProd.category === 'object' && matchedProd.category !== null ? (matchedProd.category.cat_name || matchedProd.category.category_name || matchedProd.category.name) : '')
                || (typeof matchedProd.p_category === 'string' ? matchedProd.p_category : '')
                || matchedProd.product_category
                || matchedProd.category
                || '';
            }

            const pName = det.product_name || matchedProd?.p_name || matchedProd?.name || matchedProd?.p_description || '';
            const shortName = matchedProd?.p_short_name || matchedProd?.short_name || matchedProd?.p_code || matchedProd?.p_article_no || pName;

            return {
              id: det.id,
              articleNo: prodId,
              productShortName: shortName,
              category: catName,
              productName: pName,
              uom: det.uom || matchedProd?.p_uom?.uom_name || matchedProd?.p_uom?.name || 'Mtrs',
              currency: String(det.currency_id?.id || det.currency_id || det.currency || defaultCurrency),
              price: Number(det.price || det.sqd_unit_price || 0),
              minQuantity: Number(det.quantity || det.min_quantity || det.sqd_quantity || 1),
            };
          });
          setValue('items', mappedItems);
        }

        initialValuesRef.current = {
          offerCode: offCode,
          offerNo: offNo,
          offerDate: offDate,
          validUpTo: valDate && !isNaN(valDate.getTime()) ? valDate : null,
          supplierName: supplierVal,
          contactPerson: offer.contact_person ? String(offer.contact_person.id || offer.contact_person) : '',
          rfq: offer.rfq ? String(typeof offer.rfq === 'object' ? (offer.rfq.id || offer.rfq.value) : offer.rfq) : '',
          enquiry: offer.enquiry ? String(typeof offer.enquiry === 'object' ? (offer.enquiry.id || offer.enquiry.value) : offer.enquiry) : '',
          placeOfOrigin: offer.place_dest || offer.place_of_origin || offer.origin || '',
          placeOfDestination: offer.destination || offer.place_of_destination || '',
          paymentDetails: offer.payment_details || '',
          paymentTerms: ptVal,
          shipmentTerms: offer.shipment_terms || offer.delivery_terms || '',
          specificCustomer: isSpecCust,
          customerId: offer.cust_id ? String(offer.cust_id.id || offer.cust_id) : '',
          description: offer.description || '',
        };

        if (offer.enquiry || offer.enquiry_id || offer.store_enquiry_id) {
          const enqObj = offer.enquiry || offer.enquiry_id || offer.store_enquiry_id;
          const enqId = typeof enqObj === 'object' && enqObj !== null ? (enqObj.id || enqObj.value) : enqObj;
          if (enqId) lastAppliedEnquiryRef.current = String(enqId);
        }
      }
    }
  }, [supplierOfferRes, isEdit, setValue, dropdownsData, supplierDropdownRes, fullProducts, defaultCurrency]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeSupplierOfferService.update(id!, payload),
    onSuccess: async () => {
      try {
        toast.success('Supplier offer updated successfully!');
        await queryClient.invalidateQueries({ queryKey: ['storeSupplierOffers'] });
        await queryClient.invalidateQueries({ queryKey: ['storeSupplierOffer', id] });
        await queryClient.invalidateQueries({ queryKey: ['storeSupplierOfferDetail'] });
        try {
          useStoreSupplierOfferStore.getState().fetchOffers();
        } catch (e) {
          console.error('Failed to refresh offer store:', e);
        }

        if (returnUrl) {
          navigate(returnUrl);
        } else if (id) {
          navigate(`/store/supplier-offer/overview/${id}`);
        } else {
          navigate('/store/supplier-offer');
        }
      } catch (err) {
        console.error('Error in update onSuccess:', err);
      }
    },
    onError: (error: any) => {
      console.error('Failed to update supplier offer:', error);
      const msg = error?.data?.message || error?.message || 'Failed to update supplier offer';
      toast.error(msg);
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storeSupplierOfferService.create(payload),
    onSuccess: async () => {
      try {
        toast.success('Supplier offer created successfully!');
        await queryClient.invalidateQueries({ queryKey: ['storeSupplierOffers'] });
        await queryClient.invalidateQueries({ queryKey: ['storeSupplierOffer'] });
        try {
          useStoreSupplierOfferStore.getState().fetchOffers();
        } catch (e) {
          console.error('Failed to refresh offer store:', e);
        }
        if (returnUrl) {
          navigate(returnUrl);
        } else {
          navigate('/store/supplier-offer');
        }
      } catch (err) {
        console.error('Error in create onSuccess:', err);
      }
    },
    onError: (error: any) => {
      console.error('Failed to create supplier offer:', error);
      const msg = error?.data?.message || error?.message || 'Failed to create supplier offer';
      toast.error(msg);
    },
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const authUser = useAuthStore.getState()?.user;
      const currentUserId =
        parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '', 10) ||
        parseInt(authUser?.id || authUser?.user_id || authUser?.userId || '0', 10) ||
        1;
      const nowIso = new Date().toISOString();

      let validityDays = 30;
      if (data.offerDate && data.validUpTo) {
        const diffTime = new Date(data.validUpTo).getTime() - new Date(data.offerDate).getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 0) validityDays = diffDays;
      }

      const validItems = data.items.filter(item => item.articleNo && String(item.articleNo).trim() !== '');

      // Prevent duplicate product selection across all rows
      const seenIds = new Set<string>();
      const seenShorts = new Set<string>();
      for (let i = 0; i < validItems.length; i++) {
        const item = validItems[i];
        const idVal = String(item.articleNo || '').trim();
        const shortVal = String(item.productShortName || '').trim().toLowerCase();
        if (idVal && seenIds.has(idVal)) {
          toast.error(`Duplicate product selected in row ${i + 1}. Each row must have a unique product.`);
          setIsSubmitting(false);
          return;
        }
        if (shortVal && seenShorts.has(shortVal)) {
          toast.error(`Duplicate product "${item.productShortName}" selected in row ${i + 1}. Each row must have a unique product.`);
          setIsSubmitting(false);
          return;
        }
        if (idVal) seenIds.add(idVal);
        if (shortVal) seenShorts.add(shortVal);
      }

      const formattedItems = validItems.map(item => {
        const matchedProd = fullProducts.find((p: any) => String(p.id) === String(item.articleNo));
        const rawCatId = matchedProd?.p_category?.id ?? matchedProd?.category_id ?? (typeof matchedProd?.p_category === 'number' ? matchedProd?.p_category : 0);

        return {
          ...(item.id ? { id: item.id } : {}),
          ...(isEdit && id ? { offer_id: parseInt(id, 10) } : {}),
          product_id: parseInt(item.articleNo, 10) || 0,
          category_id: parseInt(rawCatId, 10) || 0,
          category_name: item.category || '',
          currency_id: parseInt(item.currency || '1', 10) || 1,
          quantity: parseFloat(String(item.minQuantity || 1)) || 0,
          price: parseFloat(String(item.price || 0)) || 0,
          com_key: 1,
          last_updated_by: currentUserId,
          last_updated_date: nowIso,
          ...(!item.id ? { created_by: currentUserId, created_date: nowIso } : {}),
        };
      });

      const basePayload: any = {
        ...(isEdit && id ? { id: parseInt(id, 10) } : {}),
        offer_no: data.offerNo,
        offer_date: data.offerDate ? data.offerDate.toISOString() : nowIso,
        validity_date: data.validUpTo ? data.validUpTo.toISOString() : nowIso,
        validity_days: validityDays,
        description: data.description || '',
        destination: data.placeOfDestination || '',
        place_dest: data.placeOfOrigin || '',
        place_of_origin: data.placeOfOrigin || '',
        place_of_destination: data.placeOfDestination || '',
        payment: data.paymentDetails || '',
        payment_details: data.paymentDetails || '',
        shipment: data.shipmentTerms || '',
        shipment_terms: data.shipmentTerms || '',
        is_specific: Boolean(data.specificCustomer),
        specific_customer: Boolean(data.specificCustomer),
        cust_supp: 'SUPPLIER',
        is_order: false,
        agency_trading: 1,
        com_key: 1,
        approvalflow: isEdit ? (supplierOfferRes?.data?.approvalflow ?? supplierOfferRes?.approvalflow ?? false) : false,
        approvalstatus: isEdit ? (supplierOfferRes?.data?.approvalstatus ?? supplierOfferRes?.approvalstatus ?? 'PENDING') : 'PENDING',
        com_id: parseInt(data.supplierName, 10) || null,
        contact_person: data.contactPerson ? (parseInt(data.contactPerson, 10) || null) : null,
        rfq: data.rfq && data.rfq !== 'none' ? (parseInt(data.rfq, 10) || null) : null,
        enquiry: data.enquiry && data.enquiry !== 'none' ? (parseInt(data.enquiry, 10) || null) : null,
        cust_id: data.customerId ? (parseInt(data.customerId, 10) || null) : null,
        payment_terms: data.paymentTerms ? (parseInt(data.paymentTerms, 10) || null) : null,
        last_updated_by: currentUserId,
        last_updated_date: nowIso,
        ...(!isEdit ? { created_by: currentUserId, created_date: nowIso } : {}),
        OFFER_ID_inTblOffersMasterStore: formattedItems,
      };

      if (data.offerCode) basePayload.offer_code = data.offerCode;

      if (isEdit) {
        updateMutation.mutate(basePayload);
      } else {
        createMutation.mutate(basePayload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit offer');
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
          if (err?.currency) {
            toast.error(`Row ${i + 1}: ${getCleanErrorMessage('currency', err.currency?.message)}`);
            return;
          }
          if (err?.price) {
            toast.error(`Row ${i + 1}: ${getCleanErrorMessage('price', err.price?.message)}`);
            return;
          }
          if (err?.minQuantity) {
            toast.error(`Row ${i + 1}: ${getCleanErrorMessage('minQuantity', err.minQuantity?.message)}`);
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

  const offerDate = watch('offerDate');
  const validUpTo = watch('validUpTo');
  const watchedItems = useWatch({ control, name: 'items' }) || [];

  const rowProductOptionsMap = useMemo(() => {
    return fields.map((_, index) => {
      const currentItem = watchedItems[index];
      const currentVal = String(currentItem?.articleNo || '').trim();

      // Collect IDs and short names selected in all other rows
      const otherSelectedIds = new Set<string>();
      const otherSelectedShortNames = new Set<string>();

      watchedItems.forEach((it: any, i: number) => {
        if (i !== index) {
          const itId = String(it?.articleNo || '').trim();
          if (itId && itId !== 'undefined' && itId !== 'null') {
            otherSelectedIds.add(itId);
          }
          const itShort = String(it?.productShortName || '').trim().toLowerCase();
          if (itShort && itShort !== 'undefined' && itShort !== 'null') {
            otherSelectedShortNames.add(itShort);
          }
        }
      });

      return products.filter((p: any) => {
        const pVal = String(p.value).trim();
        // Always include the currently selected product for this row
        if (pVal === currentVal) return true;

        // Exclude if already selected in another row by ID
        if (otherSelectedIds.has(pVal)) return false;

        // Exclude if already selected in another row by Short Name
        const pShort = String(p.shortName || '').trim().toLowerCase();
        if (pShort && otherSelectedShortNames.has(pShort)) return false;

        return true;
      });
    });
  }, [products, watchedItems, fields]);
  const summary = useMemo(() => {
    const list = watchedItems || [];
    const valid = list.filter((item: any) =>
      item && (
        (item.articleNo && String(item.articleNo).trim() !== '') ||
        (parseFloat(String(item.minQuantity ?? '0')) > 0) ||
        (parseFloat(String(item.price ?? '0')) > 0)
      )
    );

    const totalLineItems = valid.length;
    const totalMinQty = valid.reduce((acc: number, it: any) => {
      const q = parseFloat(String(it?.minQuantity ?? '0'));
      return acc + (isNaN(q) ? 0 : q);
    }, 0);
    const totalEstimatedValue = valid.reduce((acc: number, it: any) => {
      const q = parseFloat(String(it?.minQuantity ?? '0'));
      const p = parseFloat(String(it?.price ?? '0'));
      return acc + ((isNaN(q) ? 0 : q) * (isNaN(p) ? 0 : p));
    }, 0);

    return {
      valid,
      totalLineItems,
      totalMinQty,
      totalEstimatedValue,
    };
  }, [watchedItems]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-32 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      {/* Top Header Bar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/supplier-offer">Supplier Offer</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Store Supplier Offer</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
            <Truck className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Store Supplier Offer' : 'Create Store Supplier Offer'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Offers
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
            {isEdit ? 'Save Changes' : 'Save Offer'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6 text-left">
        {/* Card 1: General Information */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5" style={{ color: primaryColor }} /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Offer Code</Label>
                <Input
                  {...register('offerCode')}
                  className="h-9 bg-slate-50 border-slate-200 text-xs font-mono font-bold"
                  placeholder="Auto-generated"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Offer No <span className="text-rose-500">*</span>
                </Label>
                <Input
                  {...register('offerNo')}
                  className={cn("h-9 bg-white border-slate-200 text-xs font-medium", errors.offerNo && "border-rose-500")}
                  placeholder="Enter Offer No."
                />
                {errors.offerNo && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('offerNo', errors.offerNo.message)}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Offer Date <span className="text-rose-500">*</span>
                </Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold",
                          errors.offerDate && "border-rose-500"
                        )}
                      />
                    }
                  >
                    {offerDate ? format(offerDate, "dd-MM-yyyy") : <span className="text-slate-400">Pick date</span>}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={offerDate}
                      onSelect={(date) => date && setValue('offerDate', date, { shouldValidate: true })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.offerDate && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('offerDate', errors.offerDate.message)}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Valid Up To
                </Label>
                <Popover open={validUpToOpen} onOpenChange={setValidUpToOpen}>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-medium cursor-pointer"
                      />
                    }
                  >
                    {validUpTo ? (
                      format(validUpTo, "dd-MM-yyyy")
                    ) : (
                      <span className="text-slate-400">Pick a date</span>
                    )}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={validUpTo || undefined}
                      onSelect={(date) => {
                        setValue('validUpTo', date || null);
                        setValidUpToOpen(false);
                      }}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Supplier & Commercial Details */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Building2 className="h-5 w-5" style={{ color: primaryColor }} /> Supplier & Commercial Terms
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
              {/* Supplier */}
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-1">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Supplier <span className="text-rose-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={suppliers}
                  value={watch('supplierName')}
                  onChange={(val) => {
                    setValue('supplierName', val, { shouldValidate: true });
                    setValue('contactPerson', '');
                    setValue('rfq', '');
                    setValue('enquiry', '');
                  }}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('supplierName', errors.supplierName.message)}</p>}
              </div>

              {/* Contact Person */}
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-1">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Contact Person
                </Label>
                <CustomSearchSelect
                  options={contactsList}
                  value={watch('contactPerson')}
                  onChange={(val) => setValue('contactPerson', val)}
                  placeholder={
                    !watchSupplierId
                      ? "Select supplier first"
                      : contactsList.length === 0
                        ? "No contacts found"
                        : "Select contact person"
                  }
                  disabled={!watchSupplierId || contactsList.length === 0}
                />
                {errors.contactPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.contactPerson.message}</p>}
              </div>

              {/* RFQ */}
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-1">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>RFQ</span>
                  <span className="text-[10px] text-slate-400 font-normal lowercase">(optional)</span>
                </Label>
                <CustomSearchSelect
                  options={rfqsList}
                  value={watch('rfq') || ''}
                  onChange={handleRfqChange}
                  placeholder={
                    !watchSupplierId
                      ? "Select supplier first"
                      : isLoadingRfqs
                        ? "Loading RFQs..."
                        : rfqsList.length === 0
                          ? "No RFQs found"
                          : "Select RFQ"
                  }
                  disabled={!watchSupplierId}
                />
              </div>

              {/* Enquiry */}
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-1">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Enquiry</span>
                  <span className="text-[10px] text-slate-400 font-normal lowercase">(optional)</span>
                </Label>
                <CustomSearchSelect
                  options={enquiriesList}
                  value={watch('enquiry') || ''}
                  onChange={handleEnquiryChange}
                  placeholder={
                    !watch('rfq')
                      ? "Select RFQ first"
                      : isLoadingEnquiry
                        ? "Loading enquiry..."
                        : enquiriesList.length === 0
                          ? "No enquiry found"
                          : "Select Enquiry"
                  }
                  disabled={!watch('rfq')}
                />
              </div>

              {/* Place of Origin */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Place of Origin
                </Label>
                <Input
                  {...register('placeOfOrigin')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter place of origin"
                />
              </div>

              {/* Place of Destination */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Place of Destination
                </Label>
                <Input
                  {...register('placeOfDestination')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter place of destination"
                />
              </div>

              {/* Payment Terms */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Payment Terms <span className="text-rose-500">*</span>
                </Label>
                <CustomSearchSelect
                  options={paymentTermsList}
                  value={watch('paymentTerms')}
                  onChange={(val) => {
                    setValue('paymentTerms', val, { shouldValidate: true });
                    const ptData = Array.isArray(dropdownsData?.ptRes) ? dropdownsData?.ptRes : dropdownsData?.ptRes?.data || [];
                    const matchedPt = ptData.find((p: any) => String(p.id) === String(val));
                    if (matchedPt?.pt_details || matchedPt?.pt_name) {
                      setValue('paymentDetails', matchedPt.pt_details || matchedPt.pt_name);
                    }
                  }}
                  placeholder="Select payment terms"
                />
                {errors.paymentTerms && <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('paymentTerms', errors.paymentTerms.message)}</p>}
              </div>

              {/* Payment Details */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Payment Details
                </Label>
                <Input
                  {...register('paymentDetails')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Payment details"
                />
              </div>

              {/* Shipment Terms */}
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Shipment Terms
                </Label>
                <Input
                  {...register('shipmentTerms')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Shipment terms"
                />
              </div>

              {/* Specific Customer Toggle */}
              <div className="space-y-1.5 text-left md:col-span-1 lg:col-span-3">
                <div className="flex items-center space-x-2 pt-2">
                  <input
                    type="checkbox"
                    id="specificCustomer"
                    {...register('specificCustomer')}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <Label htmlFor="specificCustomer" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider cursor-pointer">
                    Specific Customer Requirement
                  </Label>
                </div>
                {watchSpecificCustomer && (
                  <div className="pt-2 max-w-md">
                    <CustomSearchSelect
                      options={customers.length > 0 ? customers : suppliers}
                      value={watch('customerId')}
                      onChange={(val) => setValue('customerId', val)}
                      placeholder="Select Specific Customer"
                    />
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="space-y-1.5 text-left md:col-span-2 lg:col-span-4">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Description / Remarks
                </Label>
                <Textarea
                  {...register('description')}
                  rows={3}
                  className="bg-white border-slate-200 text-xs font-medium resize-y"
                  placeholder="Enter remarks or description..."
                />
              </div>
            </div>

            {/* Selected Supplier Info Strip */}
            {watchSupplierId && (
              <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Selected Supplier:</span>
                  <span className="font-bold text-slate-800">
                    {suppliers.find(s => s.value === watchSupplierId)?.label || `Supplier #${watchSupplierId}`}
                  </span>
                </div>
                <div className="h-3 w-px bg-slate-200" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Contacts:</span>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-bold",
                    contactsList.length > 0
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-500"
                  )}>
                    {contactsList.length > 0 ? `${contactsList.length} available` : 'No contacts found'}
                  </span>
                </div>
                {watch('contactPerson') && (
                  <>
                    <div className="h-3 w-px bg-slate-200" />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Selected Contact:</span>
                      <span className="font-semibold text-slate-800">
                        {contactsList.find(ct => ct.value === watch('contactPerson'))?.label || `Contact #${watch('contactPerson')}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Card 3: Offer Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card rounded-lg w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Offer Items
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
              <Table className="min-w-[1100px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[280px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-36 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Category</TableHead>
                    <TableHead className="min-w-[180px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product Name</TableHead>
                    <TableHead className="w-24 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="w-28 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Currency <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Price <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Min Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3 w-[280px]">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? products}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            if (val) {
                              const article = fullProducts.find((a: any) => String(a.id) === String(val));
                              const shortName = article?.p_short_name || article?.short_name || article?.p_code || article?.p_article_no || article?.p_name || '';

                              // Prevent selecting a product that is already chosen in another row
                              const isAlreadySelected = watchedItems.some((it: any, i: number) => {
                                if (i === index) return false;
                                const itId = String(it?.articleNo || '').trim();
                                const itShort = String(it?.productShortName || '').trim().toLowerCase();
                                if (itId && itId === String(val).trim()) return true;
                                if (itShort && shortName && itShort === shortName.trim().toLowerCase()) return true;
                                return false;
                              });

                              if (isAlreadySelected) {
                                toast.error(`Product "${shortName || val}" is already selected in another row.`);
                                return;
                              }

                              if (article) {
                                setValue(`items.${index}.articleNo` as any, String(article.id), { shouldValidate: true });
                                setValue(`items.${index}.productShortName` as any, shortName);

                                const catName = article.cat_name
                                  || article.category_name
                                  || (typeof article.p_category === 'object' && article.p_category !== null ? (article.p_category.cat_name || article.p_category.category_name || article.p_category.name) : '')
                                  || (typeof article.category === 'object' && article.category !== null ? (article.category.cat_name || article.category.category_name || article.category.name) : '')
                                  || (typeof article.p_category === 'string' ? article.p_category : '')
                                  || article.product_category
                                  || article.category
                                  || '';
                                setValue(`items.${index}.category` as any, catName);

                                const pName = article.p_name || article.name || article.p_description || '';
                                setValue(`items.${index}.productName` as any, pName);

                                const uomLabel = article.p_uom?.uom_name || article.p_uom?.name || article.uom_name || article.p_packing_quantity_uom || article.uom || 'Mtrs';
                                setValue(`items.${index}.uom` as any, uomLabel);

                                const prodPrice = Number(article.p_sale_price || article.p_mrp || article.p_base_price || article.price || 0);
                                if (prodPrice > 0) {
                                  setValue(`items.${index}.price` as any, prodPrice);
                                }

                                const minQty = Number(article.p_moq || article.p_packing_quantity || article.packing_quantity || 1);
                                setValue(`items.${index}.minQuantity` as any, minQty);
                              }
                            } else {
                              setValue(`items.${index}.articleNo` as any, '');
                              setValue(`items.${index}.productShortName` as any, '');
                              setValue(`items.${index}.category` as any, '');
                              setValue(`items.${index}.productName` as any, '');
                              setValue(`items.${index}.uom` as any, '');
                              setValue(`items.${index}.price` as any, 0);
                              setValue(`items.${index}.minQuantity` as any, '' as any);
                            }
                          }}
                          placeholder="Select Product"
                        />
                        {errors.items?.[index]?.articleNo && (
                          <p className="text-[11px] text-rose-500 mt-1">{getCleanErrorMessage('articleNo', errors.items[index]?.articleNo?.message)}</p>
                        )}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.category`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold"
                          placeholder="Category"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.productName`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold"
                          placeholder="Product Name"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold font-mono text-center"
                          placeholder="UOM"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <CustomSearchSelect
                          options={currencies}
                          value={watch(`items.${index}.currency`)}
                          onChange={(val) => setValue(`items.${index}.currency` as any, val, { shouldValidate: true })}
                          placeholder="Currency"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0.00"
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
                          className={cn(
                            "h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono",
                            errors.items?.[index]?.price && "border-rose-500"
                          )}
                        />
                        {errors.items?.[index]?.price && (
                          <p className="text-[11px] text-rose-500 mt-1 text-right">{getCleanErrorMessage('price', errors.items[index]?.price?.message)}</p>
                        )}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          placeholder="0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.minQuantity`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              if (Number(e.target.value) < 0) {
                                setValue(`items.${index}.minQuantity` as any, 0);
                              }
                            }
                          })}
                          className={cn(
                            "h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono",
                            errors.items?.[index]?.minQuantity && "border-rose-500"
                          )}
                        />
                        {errors.items?.[index]?.minQuantity && (
                          <p className="text-[11px] text-rose-500 mt-1 text-right">{getCleanErrorMessage('minQuantity', errors.items[index]?.minQuantity?.message)}</p>
                        )}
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
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding offer items.</p>
              </div>
            )}

            {/* Table Footer Summary Strip */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-500 font-medium">
                Total Line Items: <span className="font-bold text-slate-800">{summary.totalLineItems}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div className="text-xs text-slate-500">
                  Total Min Qty: <span className="font-bold text-slate-800">
                    {summary.totalMinQty.toLocaleString(undefined, { maximumFractionDigits: 3 })}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  Total Estimated Value: <span className="font-bold text-slate-900 font-mono">
                    {summary.totalEstimatedValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
