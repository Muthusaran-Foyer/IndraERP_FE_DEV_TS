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
  FileText,
  User,
  Scale
} from 'lucide-react';
import { TradingSupplierComparisonModal } from '@/components/trading/offer/TradingSupplierComparisonModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { getCurrencySymbol } from '@/utils/currencyUtils';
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
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { dropdownService } from '@/services/dropdownService';
import { tradingCustomerOfferService } from '@/services/trading/tradingCustomerOfferService';

const requiredString = (fieldName: string) =>
  z.preprocess(
    (val) => (val === null || val === undefined ? '' : String(val).trim()),
    z.string({ message: `${fieldName} is required` }).min(1, `${fieldName} is required`)
  ) as unknown as z.ZodType<string>;

const offerSchema = z.object({
  offerCode: z.string().optional(),
  type: z.string().optional(),
  catalogSelection: requiredString('Catalog Selection'),
  offerDate: z.preprocess(
    (val) => (val ? (val instanceof Date ? val : new Date(val as any)) : undefined),
    z.date({
      message: "Offer Date is required"
    })
  ) as unknown as z.ZodType<Date>,
  customerName: requiredString('Customer Name'),
  enquiryNo: z.string().optional(),
  salesPerson: requiredString('Sales Person'),
  currency: requiredString('Currency'),
  deliveryTerms: requiredString('Delivery Terms'),
  paymentTerms: requiredString('Payment Terms'),
  validityDays: z.preprocess(
    (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
    z.number({ message: 'Validity Days is required' }).min(1, 'Validity must be at least 1 day. Negative values are not allowed.')
  ) as unknown as z.ZodType<number>,
  totalValue: z.number().optional(),
  freightCost: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val))) return undefined;
      const num = Number(val);
      return Number.isNaN(num) ? undefined : num;
    },
    z.number().min(0, 'Negative values are not allowed. Freight cost must be 0 or greater.').optional()
  ) as unknown as z.ZodType<number | undefined>,
  enclosures: z.string().optional(),
  quoteDescription: z.string().optional(),
  specialDescription: z.string().optional(),
  items: z.array(z.object({
    articleNo: requiredString('Article No'),
    uom: z.string().optional(),
    description: z.string().optional(),
    quantity: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
      z.number({ message: 'Quantity is required' }).min(1, 'Min quantity is 1')
    ) as unknown as z.ZodType<number>,
    unitPrice: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? undefined : Number(val)),
      z.number({ message: 'Unit Price is required' }).min(0, 'Price must be ≥ 0')
    ) as unknown as z.ZodType<number>,
    discountPercentage: z.preprocess(
      (val) => (val === '' || val === null || val === undefined || Number.isNaN(Number(val)) ? 0 : Number(val)),
      z.number().min(0, 'Discount percentage cannot be negative.').max(100, 'Discount percentage cannot exceed 100.')
    ) as unknown as z.ZodType<number>,
    totalAmount: z.number().optional(),
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof offerSchema>;

export default function TradingCustomerOfferEditPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  // Fetch selected record for editing
  const { data: offerData, isLoading: loadingOffer } = useQuery({
    queryKey: ['tradingCustomerOffer', id],
    queryFn: () => tradingCustomerOfferService.getOfferById(id!),
    enabled: !!id,
  });

  // Dropdowns fetching
  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getCustomers()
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

  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const salesPersons = useMemo(() => {
    const data = Array.isArray(spData) ? spData : spData?.data || [];
    return data.map((item: any) => ({
      label: item.label || item.display_name || item.username || item.name || item.first_name || item.contact_person_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [spData]);

  const customers = useMemo(() => {
    const data = Array.isArray(compData) ? compData : compData?.data || [];
    return data.map((item: any) => ({
      label: item.name || item.com_name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [compData]);

  const fullProducts = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  const products = useMemo(() => {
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
      label: item.currency_name || item.currency_code || item.name || item.label || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [curData]);

  const uoms = useMemo(() => {
    const data = Array.isArray(uomData) ? uomData : uomData?.data || [];
    return data.map((item: any) => ({
      label: item.uom_name || item.name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [uomData]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(offerSchema) as any,
    defaultValues: {
      offerCode: '',
      offerDate: new Date(),
      type: 'Trading',
      currency: 'USD',
      validityDays: '' as any,
      totalValue: 0,
      freightCost: '' as any,
      items: [{ articleNo: '', uom: '', description: '', quantity: '' as any, unitPrice: '' as any, discountPercentage: '' as any, totalAmount: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchedItems = useWatch({
    control,
    name: 'items'
  }) || [];
  const watchedFreightCost = useWatch({
    control,
    name: 'freightCost'
  }) || 0;
  const selectedDate = watch('offerDate');

  const canAddRow = useMemo(() => {
    if (!watchedItems || watchedItems.length === 0) return true;
    return watchedItems.every((item: any) => {
      const hasArticle = Boolean(item?.articleNo && String(item.articleNo).trim() !== '');
      const qVal = item?.quantity;
      const isQtyBlank = qVal === undefined || qVal === null || String(qVal).trim() === '';
      const hasValidQty = !isQtyBlank && !isNaN(Number(qVal)) && Number(qVal) > 0;
      const pVal = item?.unitPrice;
      const isPriceBlank = pVal === undefined || pVal === null || String(pVal).trim() === '';
      const hasValidPrice = !isPriceBlank && !isNaN(Number(pVal)) && Number(pVal) >= 0;

      return hasArticle && hasValidQty && hasValidPrice;
    });
  }, [watchedItems]);

  const handleAddRow = async () => {
    if (!canAddRow) {
      if (watchedItems && watchedItems.length > 0) {
        for (let i = 0; i < watchedItems.length; i++) {
          const item = watchedItems[i];
          const hasArticle = Boolean(item?.articleNo && String(item.articleNo).trim() !== '');
          const qVal = item?.quantity;
          const isQtyBlank = qVal === undefined || qVal === null || String(qVal).trim() === '';
          const hasValidQty = !isQtyBlank && !isNaN(Number(qVal)) && Number(qVal) > 0;
          const pVal = item?.unitPrice;
          const isPriceBlank = pVal === undefined || pVal === null || String(pVal).trim() === '';
          const hasValidPrice = !isPriceBlank && !isNaN(Number(pVal)) && Number(pVal) >= 0;

          if (!hasArticle) {
            await trigger(`items.${i}.articleNo` as any);
            toast.error(`Please select Article No for row ${i + 1} before adding a new row`);
            return;
          }

          if (!hasValidQty) {
            await trigger(`items.${i}.quantity` as any);
            toast.error(`Please enter valid Quantity for row ${i + 1} before adding a new row`);
            return;
          }

          if (!hasValidPrice) {
            await trigger(`items.${i}.unitPrice` as any);
            toast.error(`Please enter Unit Price for row ${i + 1} before adding a new row`);
            return;
          }
        }
      }
      return;
    }

    append({
      articleNo: '',
      uom: '',
      description: '',
      quantity: '' as any,
      unitPrice: '' as any,
      discountPercentage: '' as any,
      totalAmount: 0
    });
  };

  const calculatedTotalValue = useMemo(() => {
    let grandTotal = 0;
    (watchedItems || []).forEach((item: any) => {
      const qty = Number(item?.quantity) || 0;
      const price = Number(item?.unitPrice) || 0;
      const disc = Number(item?.discountPercentage) || 0;
      const lineTotal = qty * price;
      const finalLineTotal = Math.max(0, lineTotal - (lineTotal * (disc / 100)));
      grandTotal += finalLineTotal;
    });
    return grandTotal + (Number(watchedFreightCost) || 0);
  }, [watchedItems, watchedFreightCost]);

  // Handle Loading Data for Edit mode
  const initialValuesRef = useRef<any>(null);

  // Handle Loading Data for Edit mode
  useEffect(() => {
    if (offerData) {
      const rawData = offerData?.data?.results || offerData?.results || offerData?.data || offerData;
      const data = Array.isArray(rawData) ? rawData[0] : rawData;
      if (data) {
        const offCode = data.q_code || '';
        const offDate = data.q_date ? new Date(data.q_date) : new Date();
        const offType = String(data.q_type || 'Trading');
        const custName = String(data.q_customer_id?.id || data.q_customer_id || '');
        const enqNo = String(data.q_enquiry_id?.e_code || data.q_enquiry_id?.enquiryCode || data.q_enquiry_id?.id || data.q_enquiry_id || data.q_enquiry_no || '');
        const salesP = String(data.q_sales_person?.id || data.q_sales_person || '');
        const curr = data.q_currency_code || 'USD';
        const delTerms = data.q_delivery_terms || '';
        const payTerms = String(data.q_payment_terms?.id || data.q_payment_terms || '');
        const valDays = data.q_validity_days ? parseInt(data.q_validity_days) : ('' as any);
        const freightC = parseFloat(data.q_freight_cost || '0') || 0;
        const encl = data.q_enclosures || '';
        const quoteDesc = data.q_quotedescription || '';
        const specDesc = data.q_specialdescription || '';
        const catSel = String(data.q_catalog_id?.id || data.q_catalog_id || '');

        setValue('offerCode', offCode);
        if (data.q_date) setValue('offerDate', offDate);
        setValue('type', offType);
        setValue('customerName', custName);
        setValue('enquiryNo', enqNo);
        setValue('salesPerson', salesP);
        setValue('currency', curr);
        setValue('deliveryTerms', delTerms);
        setValue('paymentTerms', payTerms);
        setValue('validityDays', valDays);
        setValue('freightCost', freightC);
        setValue('enclosures', encl);
        setValue('quoteDescription', quoteDesc);
        setValue('specialDescription', specDesc);
        setValue('catalogSelection', catSel);

        let mappedItems: any[] = [];
        const offerItems =
          data.TblQuotationheaderinQuotationdetailsTrading ||
          data.tblquotationheaderinquotationdetailstrading ||
          data.TblQuotationdetailsTrading ||
          data.tblquotationdetailstrading ||
          data.details ||
          data.items ||
          data.quotation_details ||
          [];

        if (offerItems.length > 0) {
          mappedItems = offerItems.map((item: any) => {
            const isObj = typeof item.qd_product_id === 'object' && item.qd_product_id !== null;
            const productId = isObj ? item.qd_product_id.id : item.qd_product_id;
            const selectedProd = fullProducts.find((p: any) => String(p.id) === String(productId));

            const uomLabel = item.qd_uom || (isObj
              ? (item.qd_product_id.p_uom?.uom_name || item.qd_product_id.p_uom?.name || '')
              : (selectedProd?.p_uom?.uom_name || selectedProd?.p_uom?.name || selectedProd?.uom_name || ''));

            const descriptionLabel = item.qd_description || (isObj ? item.qd_product_id.p_description || item.qd_product_id.p_name : (selectedProd?.p_description || selectedProd?.p_name || selectedProd?.name || ''));

            return {
              id: item.id,
              articleNo: String(productId || ''),
              uom: uomLabel || '',
              description: descriptionLabel || '',
              quantity: parseFloat(item.qd_quantity || '0') || 1,
              unitPrice: parseFloat(item.qd_unit_price || '0') || 0,
              discountPercentage: parseFloat(item.qd_discount_percentage || '0') || 0,
              totalAmount: parseFloat(item.qd_amount || '0')
            };
          });
          setValue('items', mappedItems);
        }

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            offerCode: offCode,
            offerDate: offDate,
            type: offType,
            customerName: custName,
            enquiryNo: enqNo,
            salesPerson: salesP,
            currency: curr,
            deliveryTerms: delTerms,
            paymentTerms: payTerms,
            validityDays: valDays,
            freightCost: freightC,
            enclosures: encl,
            quoteDescription: quoteDesc,
            specialDescription: specDesc,
            catalogSelection: catSel,
            items: mappedItems
          };
        }
      }
    }
  }, [offerData, fullProducts, setValue]);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const initial = initialValuesRef.current;
      const payload: any = {};
      const updatedFields: string[] = [];

      const currentFormattedItems = (data.items || [])
        .filter((item: any) => item.articleNo)
        .map((item: any) => {
          const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
          const disc = lineTotal * ((Number(item.discountPercentage) || 0) / 100);
          const finalLineTotal = lineTotal - disc;

          return {
            ...(item.id ? { id: item.id } : {}),
            qd_product_id: Number(item.articleNo) || item.articleNo,
            qd_uom: item.uom || "PCS",
            qd_unit_price: Number(item.unitPrice || 0),
            qd_quantity: Number(item.quantity || 0),
            qd_discount_percentage: Number(item.discountPercentage || 0),
            qd_amount: finalLineTotal,
            qd_description: item.description || "",
            qd_catalog_price_type: 0
          };
        });

      if (!initial) {
        if (data.offerCode) payload.q_code = data.offerCode;
        payload.q_type = 2;
        if (data.offerDate) payload.q_date = format(data.offerDate, 'yyyy-MM-dd');
        if (data.customerName) payload.q_customer_id = Number(data.customerName);
        if (data.enquiryNo) payload.q_enquiry_id = Number(data.enquiryNo);
        if (data.currency) payload.q_currency_code = data.currency;
        if (data.paymentTerms) payload.q_payment_terms = Number(data.paymentTerms);
        if (data.deliveryTerms != null) payload.q_delivery_terms = data.deliveryTerms;
        if (data.validityDays != null) payload.q_validity_days = Number(data.validityDays);
        if (data.freightCost != null) payload.q_freight_cost = Number(data.freightCost || 0);
        if (data.enclosures != null) payload.q_enclosures = data.enclosures || "";
        payload.q_total_value = Number(calculatedTotalValue);
        if (data.salesPerson) payload.q_sales_person = Number(data.salesPerson);
        if (data.quoteDescription != null) payload.q_quotedescription = data.quoteDescription || "";
        if (data.specialDescription != null) payload.q_specialdescription = data.specialDescription || "";
        payload.q_approved_status = offerData?.q_approved_status ?? 0;
        payload.q_approver = 1;
        payload.q_price_type = 0;
        payload.com_key = 1;
        if (data.catalogSelection) payload.q_catalog_id = Number(data.catalogSelection);

        payload.TblQuotationheaderinQuotationdetailsTrading = currentFormattedItems;
      } else {
        if (data.offerCode !== initial.offerCode) {
          payload.q_code = data.offerCode;
          payload.qh_code = data.offerCode;
          updatedFields.push('q_code');
        }

        const curDateStr = data.offerDate ? format(data.offerDate, 'yyyy-MM-dd') : '';
        const initDateStr = initial.offerDate ? format(new Date(initial.offerDate), 'yyyy-MM-dd') : '';
        if (curDateStr !== initDateStr) {
          payload.q_date = curDateStr;
          payload.qh_date = curDateStr;
          updatedFields.push('q_date');
        }

        if (String(data.customerName) !== String(initial.customerName)) {
          const custId = Number(data.customerName) || data.customerName;
          payload.q_customer_id = custId;
          payload.qh_customer_id = custId;
          payload.qh_customer = custId;
          payload.customer_id = custId;
          updatedFields.push('q_customer_id');
        }

        if (String(data.enquiryNo || '') !== String(initial.enquiryNo || '')) {
          const enqId = data.enquiryNo ? (Number(data.enquiryNo) || data.enquiryNo) : null;
          payload.q_enquiry_id = enqId;
          payload.qh_enquiry_id = enqId;
          payload.qh_enquiry = enqId;
          updatedFields.push('q_enquiry_id');
        }

        if (String(data.currency) !== String(initial.currency)) {
          payload.q_currency_code = data.currency;
          payload.qh_currency = data.currency;
          payload.qh_currency_code = data.currency;
          updatedFields.push('q_currency_code');
        }

        if (String(data.paymentTerms) !== String(initial.paymentTerms)) {
          const payId = Number(data.paymentTerms) || data.paymentTerms;
          payload.q_payment_terms = payId;
          payload.qh_payment_terms = payId;
          payload.qh_payment_terms_id = payId;
          updatedFields.push('q_payment_terms');
        }

        if ((data.deliveryTerms || '') !== (initial.deliveryTerms || '')) {
          payload.q_delivery_terms = data.deliveryTerms;
          payload.qh_delivery_terms = data.deliveryTerms;
          updatedFields.push('q_delivery_terms');
        }

        if (Number(data.validityDays || 0) !== Number(initial.validityDays || 0)) {
          payload.q_validity_days = Number(data.validityDays);
          payload.qh_validity_days = Number(data.validityDays);
          updatedFields.push('q_validity_days');
        }

        if (Number(data.freightCost || 0) !== Number(initial.freightCost || 0)) {
          payload.q_freight_cost = Number(data.freightCost || 0);
          payload.qh_freight_cost = Number(data.freightCost || 0);
          updatedFields.push('q_freight_cost');
        }

        if ((data.enclosures || '') !== (initial.enclosures || '')) {
          payload.q_enclosures = data.enclosures || "";
          payload.qh_enclosures = data.enclosures || "";
          updatedFields.push('q_enclosures');
        }

        payload.q_total_value = Number(calculatedTotalValue);
        payload.qh_total_value = Number(calculatedTotalValue);
        updatedFields.push('q_total_value');

        if (String(data.salesPerson) !== String(initial.salesPerson)) {
          const salesId = Number(data.salesPerson) || data.salesPerson;
          payload.q_sales_person = salesId;
          payload.qh_sales_person = salesId;
          payload.qh_sales_person_id = salesId;
          updatedFields.push('q_sales_person');
        }

        if ((data.quoteDescription || '') !== (initial.quoteDescription || '')) {
          payload.q_quotedescription = data.quoteDescription || "";
          payload.qh_quotedescription = data.quoteDescription || "";
          updatedFields.push('q_quotedescription');
        }

        if ((data.specialDescription || '') !== (initial.specialDescription || '')) {
          payload.q_specialdescription = data.specialDescription || "";
          payload.qh_specialdescription = data.specialDescription || "";
          updatedFields.push('q_specialdescription');
        }

        if (String(data.catalogSelection) !== String(initial.catalogSelection)) {
          const catId = Number(data.catalogSelection) || data.catalogSelection;
          payload.q_catalog_id = catId;
          payload.qh_catalog_id = catId;
          payload.qh_catalog = catId;
          payload.catalog_id = catId;
          updatedFields.push('q_catalog_id');
        }

        payload.TblQuotationheaderinQuotationdetailsTrading = currentFormattedItems;
        updatedFields.push('TblQuotationheaderinQuotationdetailsTrading');
      }


      await tradingCustomerOfferService.updateOffer(id!, payload);
      toast.success('Trading customer offer updated successfully!');
      navigate('/trading/customer-offer');
    } catch (error) {
      console.error('Error updating offer:', error);
      toast.error('Failed to update offer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = (fieldErrors: any) => {
    console.error('Customer offer validation errors:', fieldErrors);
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

  if (loadingOffer) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Offer Details...</span>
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
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/customer-offer">Customer Offer</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Edit Offer</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <FileText className="h-6 w-6 text-indigo-600" /> Edit Trading Customer Offer
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/trading/customer-offer')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsCompareModalOpen(true)}
            className="gap-2 h-9 border-indigo-200 text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100/70 text-sm px-4 shadow-sm font-semibold"
          >
            <Scale className="h-4 w-4 text-indigo-600" /> Compare Supplier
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
            Save Changes
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
        {/* Top Cards Grid: Offer Info & Customer Details */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Offer Information Card */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card lg:col-span-2">
            <CardHeader className="py-2.5 border-b border-slate-100 px-4">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <FileText className="h-5 w-5 text-indigo-600" /> Offer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-4">
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Offer Code <span className="text-red-500">*</span></Label>
                  <Input {...register('offerCode')} disabled readOnly className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400" />
                  {errors.offerCode && <p className="text-[11px] text-red-500 mt-1">{errors.offerCode.message as string}</p>}
                </div>

                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Catalog Selection <span className="text-red-500">*</span></Label>
                  <CustomSearchSelect
                    options={catalogs}
                    value={watch('catalogSelection')}
                    onChange={(val) => setValue('catalogSelection' as any, val)}
                    placeholder="Select Catalog"
                  />
                  {errors.catalogSelection && <p className="text-[11px] text-red-500 mt-1">{errors.catalogSelection.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Sales Person <span className="text-red-500">*</span></Label>
                  <CustomSearchSelect
                    options={salesPersons}
                    value={watch('salesPerson')}
                    onChange={(val) => setValue('salesPerson' as any, val)}
                    placeholder="Select Sales Person"
                  />
                  {errors.salesPerson && <p className="text-[11px] text-red-500 mt-1">{errors.salesPerson.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Offer Date <span className="text-red-500">*</span></Label>
                  <Popover>
                    <PopoverTrigger
                      render={
                        <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-sm shadow-none" />
                      }
                    >
                      {selectedDate ? format(selectedDate, "dd/MM/yyyy") : "Pick date"}
                      <CalendarIcon className="h-4 w-4 opacity-50" />
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={selectedDate} onSelect={(d) => d && setValue('offerDate' as any, d)} />
                    </PopoverContent>
                  </Popover>
                  {errors.offerDate && <p className="text-[11px] text-red-500 mt-1">{errors.offerDate.message as string}</p>}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Customer Details Card */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card lg:col-span-1">
            <CardHeader className="py-2.5 border-b border-slate-100 px-4">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <User className="h-5 w-5 text-indigo-600" /> Customer Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-3">
              <div className="grid grid-cols-1 gap-y-4">
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                  <CustomSearchSelect
                    options={customers}
                    value={watch('customerName')}
                    onChange={(val) => setValue('customerName' as any, val)}
                    placeholder="Select Customer"
                  />
                  {errors.customerName && <p className="text-[11px] text-red-500 mt-1">{errors.customerName.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Enquiry ID</Label>
                  <Input {...register('enquiryNo')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter Enquiry ID" />
                  {errors.enquiryNo && <p className="text-[11px] text-red-500 mt-1">{errors.enquiryNo.message as string}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5 text-indigo-600" /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4 mb-3">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Currency <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={currencies}
                  value={watch('currency')}
                  onChange={(val) => setValue('currency' as any, val)}
                  placeholder="Select Currency"
                />
                {errors.currency && <p className="text-[11px] text-red-500 mt-1">{errors.currency.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Delivery Terms <span className="text-red-500">*</span></Label>
                <Input {...register('deliveryTerms')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter Delivery Terms" />
                {errors.deliveryTerms && <p className="text-[11px] text-red-500 mt-1">{errors.deliveryTerms.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Payment Terms <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={paymentTermsList}
                  value={watch('paymentTerms')}
                  onChange={(val) => setValue('paymentTerms' as any, val)}
                  placeholder="Select Payment Terms"
                />
                {errors.paymentTerms && <p className="text-[11px] text-red-500 mt-1">{errors.paymentTerms.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Validity Days <span className="text-red-500">*</span></Label>
                <Input
                  type="number"
                  min="1"
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  {...register('validityDays', { valueAsNumber: true })}
                  className="h-9 bg-white border-slate-200 text-sm shadow-none"
                  placeholder="Enter days"
                />
                {errors.validityDays && <p className="text-[11px] text-red-500 mt-1">{errors.validityDays.message as string}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4 mb-3">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Freight Cost</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  {...register('freightCost', { valueAsNumber: true })}
                  className="h-9 bg-white border-slate-200 text-sm shadow-none"
                  placeholder="Enter freight cost"
                />
                {errors.freightCost && <p className="text-[11px] text-red-500 mt-1">{errors.freightCost.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left md:col-span-3">
                <Label className="text-[13px] font-semibold text-slate-700">Enclosures</Label>
                <Input {...register('enclosures')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter Enclosures" />
                {errors.enclosures && <p className="text-[11px] text-red-500 mt-1">{errors.enclosures.message as string}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Quote Description</Label>
                <Textarea {...register('quoteDescription')} rows={3} className="bg-white border-slate-200 text-sm shadow-none resize-y" placeholder="Enter description" />
                {errors.quoteDescription && <p className="text-[11px] text-red-500 mt-1">{errors.quoteDescription.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Special Description</Label>
                <Textarea {...register('specialDescription')} rows={3} className="bg-white border-slate-200 text-sm shadow-none resize-y" placeholder="Enter special description" />
                {errors.specialDescription && <p className="text-[11px] text-red-500 mt-1">{errors.specialDescription.message as string}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Offer Items Table */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5 text-indigo-600" /> Customer Offer Details
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canAddRow}
              className={cn(
                "gap-1.5 h-8 px-3 shadow-sm text-xs font-semibold rounded-md transition-all",
                !canAddRow
                  ? "bg-slate-200 text-slate-400 border-slate-300 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700 cursor-not-allowed"
                  : "bg-primary hover:bg-primary/90 text-white border-primary cursor-pointer"
              )}
              onClick={handleAddRow}
              title={!canAddRow ? "Please fill Article No, Quantity, and Unit Price before adding more rows" : "Add Article"}
            >
              <Plus className="h-3.5 w-3.5" /> Add Article
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.map((field, index) => {
                const currentItem = watchedItems[index] || field;
                const hasProduct = Boolean(currentItem?.articleNo);
                const rawPrice = (currentItem as any)?.unitPrice;
                const hasPrice = rawPrice !== undefined && rawPrice !== null && rawPrice !== '' && !Number.isNaN(Number(rawPrice));
                const qty = Number(currentItem.quantity || 0);
                const price = Number(rawPrice || 0);
                const disc = Number(currentItem.discountPercentage || 0);
                const lineTotal = qty * price;
                const finalTotal = (!hasProduct || !hasPrice) ? null : Math.max(0, lineTotal - (lineTotal * (disc / 100)));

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
                        {finalTotal !== null && (
                          <span className="text-xs font-bold text-primary font-mono">
                            Total: {finalTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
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

                    {/* Article No */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Article No <span className="text-red-500">*</span>
                      </label>
                      <CustomSearchSelect
                        options={products}
                        value={watch(`items.${index}.articleNo`) ?? ""}
                        onChange={(val) => {
                          setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                          const selectedProd = fullProducts.find(p => String(p.id) === val);
                          if (selectedProd) {
                            const uomLabel = selectedProd.p_uom?.uom_name || selectedProd.uom_name || '';
                            setValue(`items.${index}.uom` as any, uomLabel);
                            setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '');
                          }
                        }}
                        placeholder="Select Article"
                      />
                      {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message as string}</p>}
                    </div>

                    {/* UOM & Description */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1 col-span-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none"
                          placeholder="UOM"
                          readOnly
                        />
                      </div>
                      <div className="space-y-1 col-span-2">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                        <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter description" />
                      </div>
                    </div>

                    {/* Qty, Unit Price, Disc (%) */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          Qty <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="number"
                          min="1"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2", errors.items?.[index]?.quantity && "border-red-500")}
                          placeholder="Qty"
                        />
                        {errors.items?.[index]?.quantity && (
                          <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">
                            {errors.items[index]?.quantity?.message as string}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          Price <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.unitPrice`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2", errors.items?.[index]?.unitPrice && "border-red-500")}
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.unitPrice && (
                          <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">
                            {errors.items[index]?.unitPrice?.message as string}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Disc (%)</label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.discountPercentage`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2", errors.items?.[index]?.discountPercentage && "border-red-500")}
                          placeholder="0"
                        />
                        {errors.items?.[index]?.discountPercentage && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.discountPercentage?.message as string}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1000px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                    <TableHead className="w-[300px] px-4 py-3 text-xs font-semibold text-slate-600">Article No <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600 text-center">UOM</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                    <TableHead className="w-36 min-w-[140px] text-right px-4 py-3 text-xs font-semibold text-slate-600">Quantity <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-36 min-w-[140px] text-right px-4 py-3 text-xs font-semibold text-slate-600">Unit Price <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-24 text-right px-4 py-3 text-xs font-semibold text-slate-600">Disc (%)</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-6">Total Amount</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50 w-16 align-top">
                        {index + 1}
                      </TableCell>
                      <TableCell className="p-3 align-top">
                        <CustomSearchSelect
                          options={products}
                          value={watch(`items.${index}.articleNo`) ?? ""}
                          onChange={(val) => {
                            setValue(`items.${index}.articleNo` as any, val, { shouldValidate: true });
                            const selectedProd = fullProducts.find(p => String(p.id) === val);
                            if (selectedProd) {
                              const uomLabel = selectedProd.p_uom?.uom_name || selectedProd.uom_name || '';

                              setValue(`items.${index}.uom` as any, uomLabel);
                              setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '');
                            }
                          }}
                          placeholder="Select Article"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message as string}</p>}
                      </TableCell>
                      <TableCell className="p-3 align-top">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50/80 border-slate-200 text-slate-600 text-center text-sm shadow-none"
                          placeholder="UOM"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3 align-top">
                        <Input {...register(`items.${index}.description`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Enter description" />
                      </TableCell>
                      <TableCell className="p-3 w-36 min-w-[140px] align-top">
                        <Input
                          type="number"
                          min="1"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", errors.items?.[index]?.quantity && "border-red-500")}
                          placeholder="Qty"
                        />
                        {errors.items?.[index]?.quantity && (
                          <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">
                            {errors.items[index]?.quantity?.message as string}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="p-3 w-36 min-w-[140px] align-top">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.unitPrice`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", errors.items?.[index]?.unitPrice && "border-red-500")}
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.unitPrice && (
                          <p className="text-[10px] text-red-500 mt-1 text-left break-words leading-tight">
                            {errors.items[index]?.unitPrice?.message as string}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="p-3 align-top">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          {...register(`items.${index}.discountPercentage`, { valueAsNumber: true })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", errors.items?.[index]?.discountPercentage && "border-red-500")}
                          placeholder="0"
                        />
                        {errors.items?.[index]?.discountPercentage && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.discountPercentage?.message as string}</p>}
                      </TableCell>
                      <TableCell className="text-right font-medium text-slate-900 pr-6 p-3 align-top">
                        {(() => {
                          const currentItem = watchedItems[index] || field;
                          const hasProduct = Boolean(currentItem?.articleNo);
                          const rawPrice = (currentItem as any)?.unitPrice;
                          const hasPrice = rawPrice !== undefined && rawPrice !== null && rawPrice !== '' && !Number.isNaN(Number(rawPrice));

                          if (!hasProduct || !hasPrice) {
                            return <span className="text-slate-400 font-normal select-none">—</span>;
                          }

                          const qty = Number(currentItem.quantity || 0);
                          const price = Number(rawPrice || 0);
                          const disc = Number(currentItem.discountPercentage || 0);
                          const lineTotal = qty * price;
                          const finalTotal = Math.max(0, lineTotal - (lineTotal * (disc / 100)));
                          return finalTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                        })()}
                      </TableCell>
                      <TableCell className="text-center p-3 align-top">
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
                  ))}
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
                  Total Items: {watchedItems?.length || 0}
                </div>
                <div className="text-[13px] font-bold text-slate-800 flex items-center gap-3">
                  Estimated Total Value:
                  <span className="text-lg font-black text-indigo-700">
                    {calculatedTotalValue && calculatedTotalValue > 0 ? (
                      `${getCurrencySymbol(watch('currency'), currencies)} ${calculatedTotalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    ) : (
                      <span className="text-slate-400 font-normal text-base select-none">—</span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>

      <TradingSupplierComparisonModal
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
      />
    </div>
  );
}
