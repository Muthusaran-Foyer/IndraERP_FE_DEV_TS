import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
  Info,
  Truck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { getCurrencySymbol } from '@/utils/currencyUtils';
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
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from 'sonner';
import { dropdownService } from '@/services/dropdownService';
import { tradingSupplierOfferService } from '@/services/trading/tradingSupplierOfferService';
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';

const requiredString = (fieldName: string) =>
  z.preprocess(
    (val) => (val === null || val === undefined ? '' : String(val).trim()),
    z.string({ message: `${fieldName} is required` }).min(1, `${fieldName} is required`)
  ) as unknown as z.ZodType<string>;

const supplierOfferSchema = z.object({
  offerCode: z.string().optional().default('Auto-generated'),
  supplierName: requiredString('Supplier'),
  contactPerson: z.string().optional(),
  customerName: z.string().optional(),
  enquiry: z.string().optional(),
  offerDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({ message: 'Offer Date is required' })
  ) as unknown as z.ZodType<Date>,
  validUptoDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date().optional()
  ) as unknown as z.ZodType<Date | undefined>,
  deliveryTerms: z.string().optional(),
  origin: requiredString('Place of Origin'),
  destination: requiredString('Place of Destination'),
  paymentTerms: requiredString('Payment Terms'),
  paymentDetails: z.string().optional(),
  currency: requiredString('Currency'),
  description: z.string().optional(),
  items: z.array(z.object({
    articleNo: requiredString('SKU / Article No'),
    quantity: z.preprocess(
      (val) => (val === '' || val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
      z.number({ message: 'Quantity is required' })
        .min(0, 'Quantity cannot be negative')
    ) as unknown as z.ZodType<number | string>,
    price: z.preprocess(
      (val) => (val === '' || val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
      z.number({ message: 'Unit cost is required' })
        .min(0, 'Unit cost cannot be negative')
    ) as unknown as z.ZodType<number | string>,
    currency: z.string().optional(),
    uom: z.string().optional(),
    category: z.string().optional(),
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof supplierOfferSchema>;

export default function TradingSupplierOfferCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [enquiryCode, setEnquiryCode] = useState<string>('');

  // Load existing supplier offer details (if editing)
  const { data: offerData, isLoading: loadingOffer } = useQuery({
    queryKey: ['tradingSupplierOffer', id],
    queryFn: () => tradingSupplierOfferService.getOfferById(id!),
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

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const suppliers = useMemo(() => {
    const data = Array.isArray(compData) ? compData : compData?.data || [];
    const list = data.map((item: any) => {
      const suppId = item.id || item.com_id || item.value;
      const suppName = item.com_displayname || item.com_name || item.company_name || item.name || item.label || String(suppId);
      return {
        label: suppName,
        value: String(suppId)
      };
    });

    if (offerData) {
      let rawOffer = offerData.data !== undefined ? offerData.data : offerData;
      if (Array.isArray(rawOffer?.results)) rawOffer = rawOffer.results[0];
      else if (Array.isArray(rawOffer)) rawOffer = rawOffer[0];

      if (rawOffer && rawOffer.com_id) {
        const compObj = rawOffer.com_id;
        const suppId = typeof compObj === 'object' && compObj !== null ? (compObj.id || compObj.com_id || compObj.value) : compObj;
        const suppName = typeof compObj === 'object' && compObj !== null ? (compObj.com_displayname || compObj.com_name || compObj.name || String(suppId)) : String(suppId);
        const suppValStr = String(suppId || '');

        if (suppValStr && !list.some((s: any) => String(s.value) === suppValStr)) {
          list.unshift({ label: suppName, value: suppValStr });
        }
      }
    }

    return list;
  }, [compData, offerData]);

  const [extraProducts, setExtraProducts] = useState<any[]>([]);

  const fullProducts = useMemo(() => {
    const list = Array.isArray(prodData) ? [...prodData] : [...(prodData?.data || [])];
    extraProducts.forEach((ep) => {
      if (ep && ep.id && !list.some((p) => String(p.id) === String(ep.id))) {
        list.push(ep);
      }
    });
    return list;
  }, [prodData, extraProducts]);

  const productsList = useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: item.label || item.p_name || item.name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [fullProducts]);

  const paymentTermsList = useMemo(() => {
    const data = Array.isArray(ptData) ? ptData : ptData?.data || [];
    const list = data.map((item: any) => ({
      label: item.pt_name || item.name || item.pt_details || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));

    if (offerData) {
      let rawOffer = offerData.data !== undefined ? offerData.data : offerData;
      if (Array.isArray(rawOffer?.results)) rawOffer = rawOffer.results[0];
      else if (Array.isArray(rawOffer)) rawOffer = rawOffer[0];

      if (rawOffer && rawOffer.payment_terms) {
        const ptObj = rawOffer.payment_terms;
        const ptId = typeof ptObj === 'object' && ptObj !== null ? (ptObj.id || ptObj.value) : ptObj;
        const ptName = typeof ptObj === 'object' && ptObj !== null ? (ptObj.pt_name || ptObj.name || String(ptId)) : String(ptId);
        const ptValStr = String(ptId || '');

        if (ptValStr && !list.some((pt: any) => String(pt.value) === ptValStr)) {
          list.unshift({ label: ptName, value: ptValStr });
        }
      }
    }

    return list;
  }, [ptData, offerData]);

  const currencies = useMemo(() => {
    const data = Array.isArray(curData) ? curData : curData?.data || [];
    return data.map((item: any) => ({
      label: item.currency_name || item.currency_code || item.name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [curData]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(supplierOfferSchema) as any,
    defaultValues: {
      offerCode: 'Auto-generated',
      supplierName: '',
      contactPerson: '',
      customerName: '',
      enquiry: '',
      offerDate: new Date(),
      deliveryTerms: '',
      origin: '',
      destination: '',
      paymentTerms: '',
      paymentDetails: '',
      currency: '',
      description: '',
      items: [{ articleNo: '', quantity: '' as any, price: '' as any, currency: '', uom: '', category: '' }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const offerDate = watch('offerDate');
  const validUptoDate = watch('validUptoDate');
  const items = useWatch({
    control,
    name: "items"
  }) || [];
  const supplierId = watch('supplierName');

  const { data: contactData } = useQuery({
    queryKey: ['contacts', supplierId],
    queryFn: () => dropdownService.getContactsByCompany(supplierId),
    enabled: !!supplierId
  });

  const { data: customersData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const customersList = useMemo(() => {
    const data = Array.isArray(customersData) ? customersData : customersData?.data || [];
    const list = data.map((item: any) => ({
      label: item.com_displayname || item.com_name || item.company_name || item.name || item.label || String(item.id || item.com_id),
      value: item.value !== undefined ? String(item.value) : String(item.id || item.com_id)
    }));

    if (offerData) {
      let rawOffer = offerData.data !== undefined ? offerData.data : offerData;
      if (Array.isArray(rawOffer?.results)) rawOffer = rawOffer.results[0];
      else if (Array.isArray(rawOffer)) rawOffer = rawOffer[0];

      if (rawOffer && rawOffer.cust_id) {
        const custObj = rawOffer.cust_id;
        const custId = typeof custObj === 'object' && custObj !== null ? (custObj.id || custObj.com_id || custObj.value) : custObj;
        const custName = typeof custObj === 'object' && custObj !== null ? (custObj.com_displayname || custObj.com_name || custObj.name || String(custId)) : String(custId);
        const custValStr = String(custId || '');

        if (custValStr && !list.some((c: any) => String(c.value) === custValStr)) {
          list.unshift({ label: custName, value: custValStr });
        }
      }
    }

    return list;
  }, [customersData, offerData]);

  const contactsList = useMemo(() => {
    const data = Array.isArray(contactData) ? contactData : contactData?.data || [];
    const list = data.map((item: any) => ({
      label: item.first_name || item.name || item.contact_person || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));

    if (offerData) {
      let rawOffer = offerData.data !== undefined ? offerData.data : offerData;
      if (Array.isArray(rawOffer?.results)) rawOffer = rawOffer.results[0];
      else if (Array.isArray(rawOffer)) rawOffer = rawOffer[0];

      if (rawOffer && rawOffer.contact_person) {
        const ctObj = rawOffer.contact_person;
        const ctId = typeof ctObj === 'object' && ctObj !== null ? (ctObj.id || ctObj.value) : ctObj;
        const ctName = typeof ctObj === 'object' && ctObj !== null ? (`${ctObj.first_name || ''} ${ctObj.last_name || ''}`.trim() || ctObj.display_name || ctObj.name || String(ctId)) : String(ctId);
        const ctValStr = String(ctId || '');

        if (ctValStr && !list.some((ct: any) => String(ct.value) === ctValStr)) {
          list.unshift({ label: ctName, value: ctValStr });
        }
      }
    }

    return list;
  }, [contactData, offerData]);

  const selectedCustomer = watch('customerName');

  const { data: rfqData } = useQuery({
    queryKey: ['tradingRfqs', supplierId],
    queryFn: () => dropdownService.getTradingRfqsDropdown(supplierId),
    enabled: !!supplierId,
  });

  const rfqsList = useMemo(() => {
    return Array.isArray(rfqData) ? rfqData : [];
  }, [rfqData]);

  const { data: enqData } = useQuery({
    queryKey: ['tradingEnquiriesDropdown', selectedCustomer],
    queryFn: () => dropdownService.getTradingEnquiriesDropdown(selectedCustomer || undefined),
  });

  const enquiriesList = useMemo(() => {
    const data = Array.isArray(enqData) ? enqData : (enqData?.results || (enqData as any)?.data || []);
    const list = data.map((item: any) => ({
      label: item.label || item.e_code || item.code || String(item.id || item.value),
      value: String(item.value !== undefined ? item.value : item.id),
      raw: item.raw || item
    }));

    if (offerData) {
      let rawOffer = offerData.data !== undefined ? offerData.data : offerData;
      if (Array.isArray(rawOffer?.results)) rawOffer = rawOffer.results[0];
      else if (Array.isArray(rawOffer)) rawOffer = rawOffer[0];

      if (rawOffer && (rawOffer.enquiry || rawOffer.enquiry_id || rawOffer.e_id)) {
        const enqObj = rawOffer.enquiry || rawOffer.enquiry_id || rawOffer.e_id;
        const enqId = typeof enqObj === 'object' && enqObj !== null ? (enqObj.id || enqObj.value) : enqObj;
        const enqCode = typeof enqObj === 'object' && enqObj !== null ? (enqObj.e_code || enqObj.code || enqObj.label || `ENQ-${enqId}`) : `ENQ-${enqId}`;
        const enqValStr = String(enqId || '');

        if (enqValStr && !list.some((e: any) => String(e.value) === enqValStr)) {
          list.unshift({ label: enqCode, value: enqValStr, raw: enqObj });
        }
      }
    }

    return list;
  }, [enqData, offerData]);

  const handleRfqChange = async (val: string) => {
    setValue('rfq' as any, val);
    if (!val) {
      setValue('enquiry' as any, '');
      setEnquiryCode('');
      return;
    }

    const selectedRfq = rfqsList.find((r: any) => String(r.value) === String(val));
    const rfqRaw = selectedRfq?.raw;
    const enqObj = rfqRaw?.enquiry_id;
    const enqId = typeof enqObj === 'object' && enqObj !== null ? enqObj.id : (enqObj || rfqRaw?.enquiry);
    const code = (typeof enqObj === 'object' && enqObj !== null ? enqObj.e_code : rfqRaw?.enquiry_code) || (enqId ? `ENQ-${enqId}` : '');

    if (enqId) {
      const enqIdStr = String(enqId);
      setValue('enquiry' as any, enqIdStr);
      setEnquiryCode(code || enqIdStr);
      await handleEnquiryChange(enqIdStr);
    } else if (Array.isArray(rfqRaw?.products_data) && rfqRaw.products_data.length > 0) {
      setEnquiryCode(code || '');
      const mapped = rfqRaw.products_data.map((item: any) => {
        const prodId = item.product_id || item.id;
        const selectedProd = fullProducts.find(p => String(p.id) === String(prodId) || p.p_code === item.article_no);
        return {
          articleNo: String(prodId || selectedProd?.id || ''),
          quantity: parseFloat(item.quantity || item.qty || '0') || 1,
          price: parseFloat(item.price || item.unit_price || '0') || 0,
          currency: String(item.currency_id || item.currency || watch('currency') || ''),
          uom: item.uom || selectedProd?.p_uom?.uom_name || selectedProd?.uom || 'PCS',
          category: item.category || selectedProd?.p_category?.cat_name || selectedProd?.category || 'Product'
        };
      });
      setValue('items', mapped);
      toast.success(`Loaded ${mapped.length} product(s) from RFQ ${rfqRaw.rfq_code || ''}`);
    }
  };

  const handleEnquiryChange = async (val: string) => {
    setValue('enquiry' as any, val);
    if (!val) return;

    try {
      // 1. Check if the matched enquiry raw data already has details
      const matched = enquiriesList.find((e: any) => String(e.value) === String(val))?.raw;
      let data: any = matched || null;

      // 2. Fetch full enquiry details by ID
      const existingDetails = data?.details || data?.TblEnquiryheaderindetailsTrading || data?.TblEnquiryheaderindetails || data?.tbl_enquiry_details;
      if (!data || !existingDetails || existingDetails.length === 0) {
        try {
          const res = await tradingEnquiryService.getTradingEnquiryById(val);
          const fetched = res?.results?.[0] || res?.data?.results?.[0] || (Array.isArray(res?.data) ? res.data[0] : res?.data) || (Array.isArray(res) ? res[0] : res);
          if (fetched) {
            data = { ...data, ...fetched };
          }
        } catch (err) {
          console.error("Failed to fetch trading enquiry details", err);
        }
      }

      if (!data) return;

      // 3. Update customer if not already set
      const custId = data.e_customer_id?.id || data.e_customer_id || data.com_id?.id || data.com_id || data.customer_id;
      if (custId && !watch('customerName')) {
        setValue('customerName', String(custId));
      }

      // 4. Update currency if available
      const enqCurrency = data.e_currency_code || data.e_currency?.currency_code || data.currency || data.e_currency;
      if (enqCurrency && currencies.length > 0) {
        const match = currencies.find(c =>
          String(c.value).toUpperCase() === String(enqCurrency).toUpperCase() ||
          String(c.label).toUpperCase() === String(enqCurrency).toUpperCase() ||
          String(c.id) === String(enqCurrency)
        );
        if (match) {
          setValue('currency' as any, match.value);
        }
      }

      // 5. Map enquiry items to Supplier Quotation Items
      const details = data.TblEnquiryheaderindetailsTrading || data.details || data.TblEnquiryheaderindetails || data.tbl_enquiry_details || [];
      if (details.length > 0) {
        const newExtraProducts: any[] = [];
        const currentCurrency = watch('currency') || data.e_currency || '';

        const mappedItems = details.map((item: any) => {
          const isObj = typeof item.ed_product_id === 'object' && item.ed_product_id !== null;
          const productId = isObj ? item.ed_product_id.id : (item.ed_product_id || item.product_id || item.product);

          if (isObj && item.ed_product_id.id) {
            newExtraProducts.push(item.ed_product_id);
          }

          const selectedProd = fullProducts.find((p: any) => String(p.id) === String(productId)) || (isObj ? item.ed_product_id : null);

          const uomLabel = (isObj ? (item.ed_product_id.p_uom?.uom_name || item.ed_product_id.p_uom?.name || item.ed_product_id.uom) : null) ||
            selectedProd?.p_uom?.uom_name || selectedProd?.p_uom?.name || selectedProd?.uom?.uom_name || selectedProd?.uom || item.ed_uom || item.uom || 'PCS';

          let catName = '';
          const catObj = (isObj ? item.ed_product_id.p_category : null) || selectedProd?.p_category || selectedProd?.category;
          if (typeof catObj === 'object' && catObj !== null) {
            catName = catObj.category_name || catObj.cat_name || catObj.name || catObj.label || '';
          } else {
            catName = catObj || selectedProd?.category_name || selectedProd?.cat_name || '';
          }

          const qty = parseFloat(item.ed_quantity || item.quantity || '0') || 1;
          const price = parseFloat(item.ed_price || item.ed_target_price || item.target_price || item.price || '0') || 0;

          return {
            articleNo: String(productId || ''),
            quantity: qty,
            price: price,
            currency: String(currentCurrency),
            uom: uomLabel,
            category: catName
          };
        });

        if (newExtraProducts.length > 0) {
          setExtraProducts(prev => [...prev, ...newExtraProducts]);
        }

        setValue('items', mappedItems);
        toast.success(`Loaded ${mappedItems.length} product(s) from enquiry.`);
      }
    } catch (error) {
      console.error("Error applying enquiry details:", error);
    }
  };

  const hasValidQuotationItems = useMemo(() => {
    return (items || []).some(
      (item: any) =>
        item &&
        item.articleNo &&
        String(item.articleNo).trim() !== '' &&
        item.quantity !== '' &&
        item.quantity !== undefined &&
        item.quantity !== null &&
        Number(item.quantity) > 0 &&
        item.price !== '' &&
        item.price !== undefined &&
        item.price !== null &&
        Number(item.price) >= 0
    );
  }, [items]);

  const totalAmount = useMemo(() => {
    return (items || []).reduce((acc: number, item: any) => {
      const p = parseFloat(item?.price);
      const q = parseFloat(item?.quantity);
      if (!isNaN(p) && !isNaN(q) && p >= 0 && q >= 0) {
        return acc + (p * q);
      }
      return acc;
    }, 0);
  }, [items]);

  const initialValuesRef = useRef<any>(null);

  // Sync edit data to form values
  useEffect(() => {
    if (isEdit && offerData) {
      let data = offerData.data !== undefined ? offerData.data : offerData;
      if (data && typeof data === 'object' && Array.isArray(data.results)) {
        data = data.results[0];
      } else if (Array.isArray(data)) {
        data = data[0];
      }

      if (data) {
        const offerCodeVal = data.offer_code || data.offer_no || data.code || 'Auto-generated';
        const offerDateVal = data.offer_date ? new Date(data.offer_date) : new Date();
        const supplierId = typeof data.com_id === 'object' && data.com_id !== null ? (data.com_id.id || data.com_id.com_id || data.com_id.value) : data.com_id;
        const supVal = String(supplierId || '');
        const contactId = typeof data.contact_person === 'object' && data.contact_person !== null ? (data.contact_person.id || data.contact_person.value) : data.contact_person;
        const contactVal = String(contactId || '');
        const custId = typeof data.cust_id === 'object' && data.cust_id !== null ? (data.cust_id.id || data.cust_id.com_id || data.cust_id.value) : data.cust_id;
        const custVal = String(custId || '');
        const delVal = data.shipment || data.delivery_terms || '';
        const origVal = data.origin || data.place_origin || data.place_dest || '';
        const destVal = data.destination || data.place_dest || data.place_origin || '';
        const payVal = String(data.payment_terms?.id || data.payment_terms || '');
        let payDetVal = data.payment_details || data.payment_detail || data.payment_info || data.payment_terms_details || data.payment_remarks || '';

        if (!payDetVal && payVal && ptData) {
          const rawPtList = Array.isArray(ptData) ? ptData : (ptData?.data || []);
          const matchedPt = rawPtList.find((pt: any) => String(pt.id || pt.value) === String(payVal));
          if (matchedPt) {
            payDetVal = matchedPt.pt_details || matchedPt.pt_name || matchedPt.details || matchedPt.name || '';
          }
        }

        const descVal = data.description || '';
        const valDateVal = data.validity_date ? new Date(data.validity_date) : undefined;

        setValue('offerCode', offerCodeVal);
        setValue('offerDate', offerDateVal);
        setValue('supplierName', supVal);
        setValue('contactPerson', contactVal);
        setValue('customerName', custVal);
        const enqId = typeof data.enquiry === 'object' && data.enquiry !== null
          ? (data.enquiry.id || data.enquiry.value)
          : (data.enquiry || data.enquiry_id || data.e_id);
        const enqVal = String(enqId || '');
        if (enqVal) {
          setValue('enquiry', enqVal);
          const enqCode = data.enquiry?.e_code || data.enquiry_code || (data.enquiry?.id ? `ENQ-${data.enquiry.id}` : `ENQ-${enqVal}`);
          setEnquiryCode(enqCode);
        }
        setValue('deliveryTerms', delVal);
        setValue('origin', origVal);
        setValue('destination', destVal);
        setValue('paymentTerms', payVal);
        setValue('paymentDetails', payDetVal);
        setValue('description', descVal);
        if (valDateVal) setValue('validUptoDate', valDateVal);

        let mappedItems: any[] = [];
        const offerItems = data.OFFER_ID_inTblOffersMasterTrading || data.items || data.details || [];
        if (offerItems.length > 0) {
          mappedItems = offerItems.map((item: any) => {
            const articleNo = String(item.product_id?.id || item.product_id || item.articleNo || '');
            const selectedProd = fullProducts.find(p => String(p.id) === articleNo);

            let uom = typeof item.uom === 'object' && item.uom !== null ? (item.uom.uom_name || item.uom.name) : (item.uom || item.uom_name || '');
            if (!uom && selectedProd) {
              uom = selectedProd.p_uom?.uom_name || selectedProd.p_packing_quantity_uom || selectedProd.uom?.uom_name || selectedProd.uom || '';
            }

            let catName = item.category_name || '';
            if (!catName && selectedProd) {
              if (typeof selectedProd.p_category === 'object' && selectedProd.p_category !== null) {
                catName = selectedProd.p_category.category_name || selectedProd.p_category.name || selectedProd.p_category.cat_name || selectedProd.p_category.label || '';
              } else if (typeof selectedProd.category === 'object' && selectedProd.category !== null) {
                catName = selectedProd.category.category_name || selectedProd.category.name || selectedProd.category.cat_name || selectedProd.category.label || '';
              } else {
                catName = selectedProd.p_category || selectedProd.category_name || selectedProd.category || selectedProd.cat_name || selectedProd.pc_product_category || selectedProd.product_category || selectedProd.p_category_name || '';
              }
            }

            return {
              articleNo: articleNo,
              quantity: parseFloat(item.quantity || '0') || 1,
              price: parseFloat(item.price || '0') || 0,
              currency: String(item.currency_id?.id || item.currency_id || item.currency || ''),
              uom: uom,
              category: catName
            };
          });
          setValue('items', mappedItems);
        }

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            offerCode: offerCodeVal,
            offerDate: offerDateVal.toISOString().split('T')[0],
            supplierName: supVal,
            contactPerson: contactVal,
            customerName: custVal,
            enquiry: enqVal,
            deliveryTerms: delVal,
            origin: origVal,
            destination: destVal,
            paymentTerms: payVal,
            paymentDetails: payDetVal,
            description: descVal,
            validUptoDate: valDateVal?.toISOString().split('T')[0],
            items: mappedItems
          };
        }
      }
    }
  }, [offerData, isEdit, setValue, fullProducts, ptData]);

  // Auto-fill payment details when payment terms are loaded/selected
  const watchPaymentTerms = watch('paymentTerms');
  const watchPaymentDetails = watch('paymentDetails');

  useEffect(() => {
    if (watchPaymentTerms && (!watchPaymentDetails || watchPaymentDetails === '') && ptData) {
      const rawPtList = Array.isArray(ptData) ? ptData : (ptData?.data || []);
      const matchedPt = rawPtList.find((pt: any) => String(pt.id || pt.value) === String(watchPaymentTerms));
      if (matchedPt) {
        const ptDetails = matchedPt.pt_details || matchedPt.pt_name || matchedPt.details || matchedPt.name || '';
        if (ptDetails) {
          setValue('paymentDetails', ptDetails);
        }
      }
    }
  }, [ptData, watchPaymentTerms, watchPaymentDetails, setValue]);

  const onInvalid = (errors: any) => {
    console.error('Supplier offer validation errors:', errors);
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

    const firstMsg = getFirstErrorMessage(errors);
    if (firstMsg) {
      toast.error(firstMsg);
    } else {
      toast.error('Please fill in all required fields');
    }
  };

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    try {
      // Validate that each quotation item has valid, non-negative quantity and unit cost
      for (let i = 0; i < (data.items || []).length; i++) {
        const item = data.items[i];
        if (!item.articleNo) {
          toast.error(`Item #${i + 1}: Please select an SKU / Article No`);
          setIsSubmitting(false);
          return;
        }
        const q = Number(item.quantity);
        if (item.quantity === '' || item.quantity === undefined || item.quantity === null || isNaN(q)) {
          toast.error(`Item #${i + 1}: Quantity is required`);
          setIsSubmitting(false);
          return;
        }
        if (q < 0) {
          toast.error(`Item #${i + 1}: Quantity cannot be negative`);
          setIsSubmitting(false);
          return;
        }
        const p = Number(item.price);
        if (item.price === '' || item.price === undefined || item.price === null || isNaN(p)) {
          toast.error(`Item #${i + 1}: Unit cost is required`);
          setIsSubmitting(false);
          return;
        }
        if (p < 0) {
          toast.error(`Item #${i + 1}: Unit cost cannot be negative`);
          setIsSubmitting(false);
          return;
        }
      }

      const parsedOfferDate = data.offerDate instanceof Date ? data.offerDate : new Date(data.offerDate || Date.now());
      const offerDateObj = isNaN(parsedOfferDate.getTime()) ? new Date() : parsedOfferDate;

      const parsedValidUpto = data.validUptoDate
        ? (data.validUptoDate instanceof Date ? data.validUptoDate : new Date(data.validUptoDate))
        : undefined;
      const validUptoDateObj = (parsedValidUpto && !isNaN(parsedValidUpto.getTime())) ? parsedValidUpto : undefined;

      const validityDate = validUptoDateObj || new Date(offerDateObj.getTime() + 30 * 24 * 60 * 60 * 1000);
      const validityDays = validUptoDateObj
        ? String(Math.max(1, Math.ceil((validUptoDateObj.getTime() - offerDateObj.getTime()) / (1000 * 60 * 60 * 24))))
        : "30";

      if (isEdit) {
        const initial = initialValuesRef.current;
        const patchPayload: any = {};

        if (!initial) {
          if (data.offerCode && data.offerCode !== 'Auto-generated') patchPayload.offer_no = data.offerCode;
          patchPayload.offer_date = offerDateObj.toISOString();
          patchPayload.description = data.description || "";
          patchPayload.place_dest = data.destination || "";
          patchPayload.destination = data.destination || "";
          patchPayload.place_origin = data.origin || "";
          patchPayload.origin = data.origin || "";
          patchPayload.payment = data.currency || data.items[0]?.currency || "";
          patchPayload.payment_details = data.paymentDetails || "";
          patchPayload.shipment = data.deliveryTerms || "";
          patchPayload.validity_days = validityDays;
          patchPayload.validity_date = validityDate.toISOString();
          patchPayload.com_id = Number(data.supplierName);
          patchPayload.cust_id = data.customerName ? Number(data.customerName) : null;
          patchPayload.enquiry = data.enquiry ? Number(data.enquiry) : null;
          patchPayload.payment_terms = data.paymentTerms ? Number(data.paymentTerms) : null;
          patchPayload.contact_person = data.contactPerson && !isNaN(Number(data.contactPerson)) ? Number(data.contactPerson) : null;
          patchPayload.OFFER_ID_inTblOffersMasterTrading = data.items.map((item: any) => {
            const selectedProductObj = fullProducts.find(p => String(p.id) === String(item.articleNo));
            return {
              category_name: item.category || selectedProductObj?.p_name || selectedProductObj?.name || "Product",
              currency_id: Number(data.currency || item.currency) || null,
              quantity: String(item.quantity ?? 0),
              price: String(item.price ?? 0),
              uom: item.uom || selectedProductObj?.p_uom?.uom_name || selectedProductObj?.uom_name || "PCS",
              category_id: null,
              product_id: Number(item.articleNo)
            };
          });
        } else {
          if (data.offerCode && data.offerCode !== 'Auto-generated' && data.offerCode !== initial.offerCode) patchPayload.offer_no = data.offerCode;
          const newDateStr = offerDateObj.toISOString().split('T')[0];
          if (newDateStr !== initial.offerDate) patchPayload.offer_date = offerDateObj.toISOString();
          if ((data.description || '') !== (initial.description || '')) patchPayload.description = data.description || "";
          if ((data.origin || '') !== (initial.origin || '')) {
            patchPayload.origin = data.origin;
            patchPayload.place_origin = data.origin;
          }
          if ((data.destination || '') !== (initial.destination || '')) {
            patchPayload.destination = data.destination;
            patchPayload.place_dest = data.destination;
          }
          if ((data.paymentDetails || '') !== (initial.paymentDetails || '')) patchPayload.payment_details = data.paymentDetails || "";
          if ((data.deliveryTerms || '') !== (initial.deliveryTerms || '')) patchPayload.shipment = data.deliveryTerms || "";
          if (String(data.supplierName) !== String(initial.supplierName)) patchPayload.com_id = Number(data.supplierName);
          if (String(data.customerName || '') !== String(initial.customerName || '')) patchPayload.cust_id = data.customerName ? Number(data.customerName) : null;
          if (String(data.enquiry || '') !== String(initial.enquiry || '')) patchPayload.enquiry = data.enquiry ? Number(data.enquiry) : null;
          if (String(data.paymentTerms || '') !== String(initial.paymentTerms || '')) patchPayload.payment_terms = data.paymentTerms ? Number(data.paymentTerms) : null;
          if (String(data.contactPerson || '') !== String(initial.contactPerson || '')) patchPayload.contact_person = data.contactPerson && !isNaN(Number(data.contactPerson)) ? Number(data.contactPerson) : null;
          if (String(data.currency || '') !== String(initial.currency || '')) patchPayload.payment = data.currency || "";

          const newValDateStr = validUptoDateObj ? validUptoDateObj.toISOString().split('T')[0] : undefined;
          if (newValDateStr !== initial.validUptoDate) {
            patchPayload.validity_date = validityDate.toISOString();
            patchPayload.validity_days = validityDays;
          }

          const itemsChanged = JSON.stringify(data.items) !== JSON.stringify(initial.items) || String(data.currency || '') !== String(initial.currency || '');
          if (itemsChanged) {
            patchPayload.OFFER_ID_inTblOffersMasterTrading = data.items.map((item: any) => {
              const selectedProductObj = fullProducts.find(p => String(p.id) === String(item.articleNo));
              return {
                category_name: item.category || selectedProductObj?.p_name || selectedProductObj?.name || "Product",
                currency_id: Number(data.currency || item.currency) || null,
                quantity: String(item.quantity ?? 0),
                price: String(item.price ?? 0),
                uom: item.uom || selectedProductObj?.p_uom?.uom_name || selectedProductObj?.uom_name || "PCS",
                category_id: null,
                product_id: Number(item.articleNo)
              };
            });
          }
        }

        await tradingSupplierOfferService.updateOffer(id!, patchPayload);
        toast.success('Trading supplier offer updated successfully!');
      } else {
        const payload = {
          is_specific: false,
          offer_no: data.offerCode && data.offerCode !== 'Auto-generated' ? data.offerCode : "",
          offer_date: offerDateObj.toISOString(),
          description: data.description || "",
          place_dest: data.destination || "",
          destination: data.destination || "",
          place_origin: data.origin || "",
          origin: data.origin || "",
          payment: data.currency || data.items[0]?.currency || "",
          payment_details: data.paymentDetails || "",
          shipment: data.deliveryTerms || "",
          validity_days: validityDays,
          validity_date: validityDate.toISOString(),
          cust_supp: "1",
          is_order: false,
          agency_trading: 2,
          com_key: "1",
          com_id: Number(data.supplierName),
          cust_id: data.customerName ? Number(data.customerName) : null,
          enquiry: data.enquiry ? Number(data.enquiry) : null,
          created_by: user?.id || user?.user_id || 1,
          created_date: new Date().toISOString(),
          cus_id: user?.cus_id || user?.company_id || null,
          payment_terms: data.paymentTerms ? Number(data.paymentTerms) : null,
          contact_person: data.contactPerson && !isNaN(Number(data.contactPerson)) ? Number(data.contactPerson) : null,
          OFFER_ID_inTblOffersMasterTrading: data.items.map((item: any) => {
            const selectedProductObj = fullProducts.find(p => String(p.id) === String(item.articleNo));

            return {
              category_name: item.category || selectedProductObj?.p_name || selectedProductObj?.name || "Product",
              currency_id: Number(data.currency || item.currency) || null,
              quantity: String(item.quantity ?? 0),
              price: String(item.price ?? 0),
              uom: item.uom || selectedProductObj?.p_uom?.uom_name || selectedProductObj?.uom_name || "PCS",
              category_id: null,
              product_id: Number(item.articleNo)
            };
          })
        };
        await tradingSupplierOfferService.createOffer(payload);
        toast.success('Trading supplier offer recorded successfully!');
      }

      navigate('/trading/supplier-offer');
    } catch (error: any) {
      console.error('Error submitting supplier offer:', error);
      const apiMsg = error?.data?.message || error?.data?.detail || error?.data?.error || (typeof error?.data === 'string' ? error.data : null) || error?.message;
      toast.error(apiMsg ? `${isEdit ? 'Failed to update offer' : 'Failed to save offer'}: ${apiMsg}` : (isEdit ? 'Failed to update supplier offer' : 'Failed to save supplier offer'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEdit && loadingOffer) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-6 w-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium">Loading supplier offer details...</span>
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
              <BreadcrumbItem><BreadcrumbLink href="/">Indra</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/trading">Trading</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/trading/supplier-offer">Supplier Offer</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Supplier Offer' : 'Record Supplier Offer'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Truck className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Supplier Offer' : 'Record Supplier Offer'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/trading/supplier-offer')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit as any, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Save Changes' : 'Create Offer'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit as any, onInvalid)} className="space-y-4 text-left">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Truck className="h-5 w-5 text-indigo-600" />
              Supplier Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-4">
              {/* Row 1: Offer Code | Supplier | RFQ | Enquiry */}
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Offer Code</Label>
                <Input {...register('offerCode')} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400 cursor-not-allowed font-medium" readOnly disabled placeholder="Automatic" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Supplier <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={suppliers}
                  value={watch('supplierName')}
                  onChange={(val) => setValue('supplierName' as any, val, { shouldValidate: true })}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-red-500 mt-1">{errors.supplierName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">RFQ</Label>
                <CustomSearchSelect
                  options={rfqsList}
                  value={(watch as any)('rfq') || ''}
                  onChange={handleRfqChange}
                  placeholder={supplierId ? "Select RFQ..." : "Select Supplier first"}
                  disabled={!supplierId}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Enquiry</Label>
                <Input
                  value={enquiryCode}
                  readOnly
                  disabled
                  placeholder={!supplierId ? "Select Supplier first" : !(watch as any)('rfq') ? "Select RFQ first" : "Auto-populated from RFQ"}
                  className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-700 cursor-not-allowed font-medium placeholder:text-slate-400 placeholder:font-normal disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-slate-100/80"
                />
              </div>

              {/* Row 2: Offer Date | Valid Until | Contact Person | Customer */}
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Offer Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className={cn("w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none", errors.offerDate && "border-red-500")} />}>
                    {offerDate ? format(offerDate, "dd/MM/yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={offerDate} onSelect={(d) => d && setValue('offerDate', d, { shouldValidate: true })} /></PopoverContent>
                </Popover>
                {errors.offerDate && <p className="text-[11px] text-red-500 mt-1">{errors.offerDate.message as string}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Valid Until</Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none" />}>
                    {validUptoDate ? format(validUptoDate, "dd/MM/yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={validUptoDate || undefined} onSelect={(d) => d && setValue('validUptoDate', d)} /></PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Contact Person</Label>
                <CustomSearchSelect
                  options={contactsList}
                  value={watch('contactPerson')}
                  onChange={(val) => setValue('contactPerson' as any, val)}
                  placeholder="Select Contact"
                  disabled={!supplierId || contactsList.length === 0}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Customer</Label>
                <CustomSearchSelect
                  options={customersList}
                  value={watch('customerName')}
                  onChange={(val) => {
                    setValue('customerName' as any, val);
                    setValue('enquiry' as any, '');
                  }}
                  placeholder="Select Customer"
                />
              </div>

              {/* Row 3: Place of Origin | Place of Destination | Delivery Terms | Payment Terms */}
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Place of Origin <span className="text-red-500">*</span></Label>
                <Input {...register('origin')} className={cn("h-9 bg-white border-slate-200 text-sm shadow-none uppercase", errors.origin && "border-red-500")} placeholder="e.g. MUMBAI" />
                {errors.origin && <p className="text-[11px] text-red-500 mt-1">{errors.origin.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Place of Destination <span className="text-red-500">*</span></Label>
                <Input {...register('destination')} className={cn("h-9 bg-white border-slate-200 text-sm shadow-none uppercase", errors.destination && "border-red-500")} placeholder="e.g. DUBAI" />
                {errors.destination && <p className="text-[11px] text-red-500 mt-1">{errors.destination.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Delivery Terms</Label>
                <Input {...register('deliveryTerms')} className="h-9 bg-white border-slate-200 text-sm shadow-none uppercase" placeholder="FOB, CIF, etc." />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Payment Terms <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={paymentTermsList}
                  value={watch('paymentTerms')}
                  onChange={(val) => {
                    setValue('paymentTerms' as any, val, { shouldValidate: true });
                    const rawPtList = Array.isArray(ptData) ? ptData : (ptData?.data || []);
                    const matchedPt = rawPtList.find((pt: any) => String(pt.id || pt.value) === String(val));
                    if (matchedPt) {
                      const ptDetails = matchedPt.pt_details || matchedPt.pt_name || matchedPt.details || matchedPt.name || '';
                      if (ptDetails) {
                        setValue('paymentDetails', ptDetails);
                      }
                    }
                  }}
                  placeholder="Select Payment Terms"
                />
                {errors.paymentTerms && <p className="text-[11px] text-red-500 mt-1">{errors.paymentTerms.message}</p>}
              </div>

              {/* Row 4: Payment Details | Description / Remarks | Currency */}
              <div className="space-y-1.5 lg:col-span-2">
                <Label className="text-[13px] font-semibold text-slate-700">Payment Details</Label>
                <Input {...register('paymentDetails')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Bank info, LC details, etc." />
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <Label className="text-[13px] font-semibold text-slate-700">Description / Remarks</Label>
                <Input {...register('description')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Any additional notes..." />
              </div>
              <div className="space-y-1.5 lg:col-span-1">
                <Label className="text-[13px] font-semibold text-slate-700">Currency <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={currencies}
                  value={watch('currency') || ''}
                  onChange={(val) => {
                    setValue('currency', val, { shouldValidate: true });
                    const currentItems = watch('items') || [];
                    setValue('items', currentItems.map(item => ({ ...item, currency: val })));
                  }}
                  placeholder="Select Currency"
                />
                {errors.currency && <p className="text-[11px] text-red-500 mt-1">{errors.currency.message}</p>}
              </div>
            </div></CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <Package className="h-5 w-5 text-indigo-600" /> Supplier Quotation Items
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
              onClick={() => append({ articleNo: '', quantity: '' as any, price: '' as any, currency: watch('currency') || '', uom: '', category: '' })}
              style={{ backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Line
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.map((field, index) => {
                const hasProduct = Boolean(watch(`items.${index}.articleNo`));
                const priceVal = Number(watch(`items.${index}.price`));
                const qtyVal = Number(watch(`items.${index}.quantity`));
                const hasPrice = (watch(`items.${index}.price`) as any) !== '' && watch(`items.${index}.price`) !== undefined && !isNaN(priceVal) && priceVal >= 0;
                const hasQty = (watch(`items.${index}.quantity`) as any) !== '' && watch(`items.${index}.quantity`) !== undefined && !isNaN(qtyVal) && qtyVal > 0;
                const lineTotal = (hasProduct && hasPrice && hasQty) ? (priceVal * qtyVal) : null;
                const cur = watch('currency') || watch(`items.${index}.currency`);
                const curSym = cur ? getCurrencySymbol(cur, curData) : '';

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
                        {lineTotal !== null && (
                          <span className="text-xs font-bold text-primary" style={{ color: primaryColor }}>
                            Total: {curSym} {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (fields.length > 1) {
                            remove(index);
                          }
                        }}
                        disabled={fields.length === 1}
                        title={fields.length === 1 ? "At least one item is required" : "Delete item"}
                        className={cn(
                          "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                          fields.length === 1 && "opacity-40 cursor-not-allowed hover:text-slate-400 hover:bg-transparent"
                        )}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* SKU / Article No */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        SKU / Article No <span className="text-red-500">*</span>
                      </label>
                      <CustomSearchSelect
                        options={productsList}
                        value={watch(`items.${index}.articleNo`) ?? ""}
                        onChange={(val) => {
                          setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                          const selectedProd = fullProducts.find(p => String(p.id) === val);
                          if (selectedProd) {
                            setValue(`items.${index}.uom` as any, selectedProd.p_uom?.uom_name || selectedProd.p_packing_quantity_uom || selectedProd.uom?.uom_name || selectedProd.uom || '');

                            let catName = '';
                            if (typeof selectedProd.p_category === 'object' && selectedProd.p_category !== null) {
                              catName = selectedProd.p_category.category_name || selectedProd.p_category.name || selectedProd.p_category.cat_name || selectedProd.p_category.label || '';
                            } else if (typeof selectedProd.category === 'object' && selectedProd.category !== null) {
                              catName = selectedProd.category.category_name || selectedProd.category.name || selectedProd.category.cat_name || selectedProd.category.label || '';
                            } else {
                              catName = selectedProd.p_category || selectedProd.category_name || selectedProd.category || selectedProd.cat_name || selectedProd.pc_product_category || selectedProd.product_category || selectedProd.p_category_name || '';
                            }

                            setValue(`items.${index}.category` as any, catName);

                            const curQty = watch(`items.${index}.quantity`);
                            if (curQty === undefined || curQty === null || (curQty as any) === '' || Number(curQty) <= 0) {
                              setValue(`items.${index}.quantity` as any, 1, { shouldValidate: true });
                            }

                            const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                            if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice)) && Number(prodPrice) > 0) {
                              setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true });
                            }
                          } else if (!val) {
                            setValue(`items.${index}.uom` as any, '');
                            setValue(`items.${index}.category` as any, '');
                            setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true });
                            setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true });
                          }
                        }}
                        placeholder="Select Article"
                      />
                      {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                    </div>

                    {/* Category & UOM */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Category</label>
                        <Input {...register(`items.${index}.category`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none" readOnly placeholder="Auto-filled" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                        <Input {...register(`items.${index}.uom`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none" readOnly placeholder="Auto-filled" />
                      </div>
                    </div>

                    {/* Qty, Currency, Unit Cost */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Qty</label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          {...register(`items.${index}.quantity`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "Quantity cannot be negative" }
                          })}
                          value={
                            watch(`items.${index}.quantity`) !== undefined &&
                              watch(`items.${index}.quantity`) !== null &&
                              (watch(`items.${index}.quantity`) as any) !== '' &&
                              !isNaN(Number(watch(`items.${index}.quantity`)))
                              ? watch(`items.${index}.quantity`)
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            } else {
                              const num = parseFloat(val);
                              if (num < 0) {
                                setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true, shouldDirty: true });
                              } else {
                                setValue(`items.${index}.quantity` as any, num, { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                          placeholder="—"
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[10px] text-red-500 mt-1">{errors.items[index]?.quantity?.message}</p>}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Currency</label>
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 px-2 py-2 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 block text-center truncate">
                          {curSym || '—'}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Unit Cost</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          {...register(`items.${index}.price`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "Unit cost cannot be negative" }
                          })}
                          value={
                            watch(`items.${index}.price`) !== undefined &&
                              watch(`items.${index}.price`) !== null &&
                              (watch(`items.${index}.price`) as any) !== '' &&
                              !isNaN(Number(watch(`items.${index}.price`)))
                              ? watch(`items.${index}.price`)
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            } else {
                              const num = parseFloat(val);
                              if (num < 0) {
                                setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                              } else {
                                setValue(`items.${index}.price` as any, num, { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                          placeholder="—"
                        />
                        {errors.items?.[index]?.price && <p className="text-[10px] text-red-500 mt-1">{errors.items[index]?.price?.message}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1320px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                    <TableHead className="w-[200px] min-w-[200px] max-w-[250px] px-4 py-3 text-xs font-semibold text-slate-600">SKU / Article No <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-48 px-4 py-3 text-xs font-semibold text-slate-600">Category</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">UOM</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600">Qty</TableHead>
                    <TableHead className="w-40 px-4 py-3 text-xs font-semibold text-slate-600">Currency</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600">Unit Cost</TableHead>
                    <TableHead className="w-36 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-6">Total Cost</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50 w-[250px] max-w-[250px]">
                        {index + 1}</TableCell>
                      <TableCell className="p-3 w-[250px] max-w-[250px]">
                        <CustomSearchSelect
                          options={productsList}
                          value={watch(`items.${index}.articleNo`) ?? ""}
                          onChange={(val) => {
                            setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                            const selectedProd = fullProducts.find(p => String(p.id) === val);
                            if (selectedProd) {
                              setValue(`items.${index}.uom` as any, selectedProd.p_uom?.uom_name || selectedProd.p_packing_quantity_uom || selectedProd.uom?.uom_name || selectedProd.uom || '');

                              let catName = '';
                              if (typeof selectedProd.p_category === 'object' && selectedProd.p_category !== null) {
                                catName = selectedProd.p_category.category_name || selectedProd.p_category.name || selectedProd.p_category.cat_name || selectedProd.p_category.label || '';
                              } else if (typeof selectedProd.category === 'object' && selectedProd.category !== null) {
                                catName = selectedProd.category.category_name || selectedProd.category.name || selectedProd.category.cat_name || selectedProd.category.label || '';
                              } else {
                                catName = selectedProd.p_category || selectedProd.category_name || selectedProd.category || selectedProd.cat_name || selectedProd.pc_product_category || selectedProd.product_category || selectedProd.p_category_name || '';
                              }

                              setValue(`items.${index}.category` as any, catName);

                              // Default quantity to 1 upon article selection if not yet entered
                              const curQty = watch(`items.${index}.quantity`);
                              if (curQty === undefined || curQty === null || (curQty as any) === '' || Number(curQty) <= 0) {
                                setValue(`items.${index}.quantity` as any, 1, { shouldValidate: true });
                              }

                              // Default price to product base price if available
                              const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                              if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice)) && Number(prodPrice) > 0) {
                                setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true });
                              }
                            } else if (!val) {
                              setValue(`items.${index}.uom` as any, '');
                              setValue(`items.${index}.category` as any, '');
                              setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true });
                              setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true });
                            }
                          }}
                          placeholder="Select Article"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </TableCell>
                      <TableCell className="p-3"><Input {...register(`items.${index}.category`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none" readOnly placeholder="Auto-filled" /></TableCell>
                      <TableCell className="p-3"><Input {...register(`items.${index}.uom`)} className="h-9 bg-slate-50 border-slate-200 text-sm shadow-none" readOnly placeholder="Auto-filled" /></TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          {...register(`items.${index}.quantity`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "Quantity cannot be negative" }
                          })}
                          value={
                            watch(`items.${index}.quantity`) !== undefined &&
                              watch(`items.${index}.quantity`) !== null &&
                              (watch(`items.${index}.quantity`) as any) !== '' &&
                              !isNaN(Number(watch(`items.${index}.quantity`)))
                              ? watch(`items.${index}.quantity`)
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            } else {
                              const num = parseFloat(val);
                              if (num < 0) {
                                setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true, shouldDirty: true });
                              } else {
                                setValue(`items.${index}.quantity` as any, num, { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          placeholder="—"
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.quantity?.message}</p>}
                      </TableCell>
                      <TableCell className="p-3">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 block text-center">
                          {(() => {
                            const cur = watch('currency') || watch(`items.${index}.currency`);
                            return cur ? getCurrencySymbol(cur, curData) : '—';
                          })()}
                        </span>
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          {...register(`items.${index}.price`, {
                            valueAsNumber: true,
                            min: { value: 0, message: "Unit cost cannot be negative" }
                          })}
                          value={
                            watch(`items.${index}.price`) !== undefined &&
                              watch(`items.${index}.price`) !== null &&
                              (watch(`items.${index}.price`) as any) !== '' &&
                              !isNaN(Number(watch(`items.${index}.price`)))
                              ? watch(`items.${index}.price`)
                              : ''
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                            } else {
                              const num = parseFloat(val);
                              if (num < 0) {
                                setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                              } else {
                                setValue(`items.${index}.price` as any, num, { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          placeholder="—"
                        />
                        {errors.items?.[index]?.price && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.price?.message}</p>}
                      </TableCell>
                      <TableCell className="text-right font-medium pr-6 text-slate-900 bg-slate-50/30 group-hover:bg-slate-50/50">
                        {watch(`items.${index}.articleNo`) &&
                          (watch(`items.${index}.price`) as any) !== '' &&
                          watch(`items.${index}.price`) !== undefined &&
                          (watch(`items.${index}.quantity`) as any) !== '' &&
                          watch(`items.${index}.quantity`) !== undefined &&
                          Number(watch(`items.${index}.quantity`)) > 0 &&
                          Number(watch(`items.${index}.price`)) >= 0 ? (
                          `${watch('currency') ? getCurrencySymbol(watch('currency'), curData) + ' ' : ''}${((Number(watch(`items.${index}.price`)) || 0) * (Number(watch(`items.${index}.quantity`)) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        ) : (
                          <span className="text-slate-400 font-mono">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (fields.length > 1) {
                              remove(index);
                            }
                          }}
                          disabled={fields.length === 1}
                          title={fields.length === 1 ? "At least one item is required" : "Delete item"}
                          className={cn(
                            "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                            fields.length === 1 && "opacity-40 cursor-not-allowed hover:text-slate-400 hover:bg-transparent"
                          )}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="bg-slate-50/50 p-4 border-t border-slate-200 flex justify-end">
              <div className="flex items-center gap-4">
                <span className="text-sm font-semibold text-slate-500">Offer Total (Excl. Tax)</span>
                {hasValidQuotationItems ? (
                  <span className="text-xl font-bold text-slate-900 font-mono">
                    {watch('currency') ? `${getCurrencySymbol(watch('currency'), curData)} ` : ''}{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                ) : (
                  <span className="text-base font-bold text-slate-400 font-mono" title="Awaiting quotation items">
                    —
                  </span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
