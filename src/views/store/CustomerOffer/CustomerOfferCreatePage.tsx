import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, NavLink, useSearchParams, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { validateCatalogExpirationSync, validateCatalogById } from '@/utils/catalogValidation';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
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
  CheckCircle2,
  Scale
} from 'lucide-react';
import { StoreSupplierComparisonModal } from '@/components/store/offer/StoreSupplierComparisonModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import { storeCustomerOfferService, storeEnquiryService } from '@/services/store/storeServices';
import { GenerateRFQModal } from '@/components/store/GenerateRFQModal';
import { cn } from '@/lib/utils';

const offerSchema = z.object({
  offerCode: z.string().optional(),
  type: z.string().min(1, 'Type is required'),
  priceType: z.string().optional(),
  catalogSelection: z.string().min(1, 'Catalog Selection is required'),
  offerDate: z.date({
    message: "Offer Date is required"
  }),
  customerName: z.string().min(1, 'Customer Name is required'),
  enquiryNo: z.string().optional(),
  salesPerson: z.string().min(1, 'Sales Person is required'),
  currency: z.string().min(1, 'Currency is required'),
  deliveryTerms: z.string().min(1, 'Delivery Terms is required'),
  paymentTerms: z.string().min(1, 'Payment Terms is required'),
  validityDays: z.number().min(1, 'Validity must be at least 1 day'),
  totalValue: z.number().min(0, 'Total value cannot be negative'),
  freightCost: z.number().min(0, 'Freight cost cannot be negative'),
  enclosures: z.string().optional(),
  quoteDescription: z.string().optional(),
  specialDescription: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Product / Article is required'),
    uom: z.string().optional(),
    description: z.string().optional(),
    quantity: z.number().refine(val => !Number.isNaN(val) && val > 0, 'Quantity is required and must be greater than 0'),
    unitPrice: z.number().refine(val => !Number.isNaN(val) && val >= 0, 'Unit Price is required and cannot be negative'),
    discountPercentage: z.number().refine(val => !Number.isNaN(val) && val >= 0 && val <= 100, 'Discount must be between 0 and 100'),
    totalAmount: z.number(),
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof offerSchema>;

export default function StoreCustomerOfferCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const enquiryIdParam = searchParams.get('enquiryId') || searchParams.get('enquiryNo');
  const offerIdParam = searchParams.get('offerId') || searchParams.get('duplicateId');
  const returnUrl = searchParams.get('returnUrl') || (location.state as any)?.from;

  const handleBack = () => {
    if (returnUrl) {
      navigate(returnUrl);
    } else if (enquiryIdParam) {
      navigate(`/store/enquiry/overview/${enquiryIdParam}`);
    } else {
      navigate('/store/customer-offer');
    }
  };

  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const { enquiries, fetchEnquiries } = useStoreEnquiryStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rfqModalOpen, setRfqModalOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  const companies = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData.map((item: any) => ({
      label: item.name || item.com_name || item.company_name || String(item.id),
      value: String(item.id)
    }));

  }, [dropdownsData?.compRes]);

  const salesPersons = React.useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : spRes?.data || [];
    return spData.map((item: any) => ({
      label: item.display_name || item.username || item.name || String(item.id),
      value: String(item.id)
    }));

  }, [dropdownsData?.spRes]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => {
      const codePart = item.p_code || item.p_article_no ? `${item.p_code || item.p_article_no} - ` : '';
      const namePart = item.p_name || item.name || `Product #${item.id}`;
      return {
        label: `${codePart}${namePart}`,
        value: String(item.id)
      };
    });
  }, [fullProducts]);

  const catalogues = React.useMemo(() => {
    const catRes = dropdownsData?.catRes;
    const catData = Array.isArray(catRes) ? catRes : catRes?.data || [];
    return catData.map((item: any) => ({
      label: item.pc_name || item.name || String(item.id),
      value: String(item.id)
    }));

  }, [dropdownsData?.catRes]);

  const paymentTermsList = React.useMemo(() => {
    const ptRes = dropdownsData?.ptRes;
    const ptData = Array.isArray(ptRes) ? ptRes : ptRes?.data || [];
    return ptData.map((item: any) => ({
      label: item.pt_name || item.name || String(item.id),
      value: String(item.id)
    }));

  }, [dropdownsData?.ptRes]);

  const currencies = React.useMemo(() => {
    const curRes = dropdownsData?.curRes;
    const curData = Array.isArray(curRes) ? curRes : curRes?.data || [];
    return curData.map((item: any) => ({
      label: item.currency_code || item.currency_name || item.cc_name || item.code || item.name || String(item.id),
      value: String(item.id)
    }));

  }, [dropdownsData?.curRes]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(offerSchema),
    defaultValues: {
      offerCode: '',
      type: 'Store',
      priceType: 'German Price',
      offerDate: new Date(),
      customerName: '',
      enquiryNo: enquiryIdParam || '',
      salesPerson: '',
      currency: 'INR',
      deliveryTerms: '',
      paymentTerms: '',
      validityDays: 30,
      totalValue: 0,
      freightCost: 0,
      enclosures: '',
      quoteDescription: '',
      specialDescription: '',
      catalogSelection: '',
      items: [{ articleNo: '', uom: '', description: '', quantity: '' as any, unitPrice: 0, discountPercentage: 0, totalAmount: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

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
    append({ articleNo: '', uom: '', description: '', quantity: '' as any, unitPrice: 0, discountPercentage: 0, totalAmount: 0 });
  };

  const selectedCustomerId = watch('customerName');

  // Fetch enquiries for selected customer from api/storeapp/tblenquiryheaderstore/dropdown/<int:customer_id>
  const { data: customerEnquiriesRes, isLoading: isLoadingCustomerEnquiries } = useQuery({
    queryKey: ['storeCustomerEnquiriesDropdown', selectedCustomerId],
    queryFn: async () => {
      if (!selectedCustomerId || selectedCustomerId === '0' || selectedCustomerId === '') return [];
      const res = await storeEnquiryService.getEnquiryDropdownByCustomer(selectedCustomerId);
      return Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
    },
    enabled: !!selectedCustomerId && selectedCustomerId !== '0' && selectedCustomerId !== '',
    retry: 1,
  });

  const customerEnquiries = useMemo(() => {
    if (!customerEnquiriesRes) return [];
    return Array.isArray(customerEnquiriesRes) ? customerEnquiriesRes : (customerEnquiriesRes?.data?.results || customerEnquiriesRes?.data || customerEnquiriesRes?.results || []);
  }, [customerEnquiriesRes]);

  const enquiryOptions = useMemo(() => {
    if (selectedCustomerId && customerEnquiries.length > 0) {
      return customerEnquiries.map((e: any) => {
        const code = e.e_code || e.enquiry_code || e.code || e.label || String(e.id);
        const displayCustomer = e.customer_name || e.customerName || e.e_customer_id?.com_name || '';
        return {
          label: `${code}${displayCustomer ? ` (${displayCustomer})` : ''}`,
          value: String(code || e.id),
          raw: e
        };
      });
    }
    if (selectedCustomerId) {
      const filtered = enquiries.filter(e =>
        String(e.customerId) === String(selectedCustomerId) ||
        String((e as any).e_customer_id?.id || (e as any).e_customer_id) === String(selectedCustomerId)
      );
      return filtered.map(e => ({
        label: `${e.enquiryCode} ${e.customerName ? `(${e.customerName})` : ''}`,
        value: e.enquiryCode,
        raw: e
      }));
    }
    return enquiries.map(e => ({
      label: `${e.enquiryCode} ${e.customerName ? `(${e.customerName})` : ''}`,
      value: e.enquiryCode,
      raw: e
    }));
  }, [selectedCustomerId, customerEnquiries, enquiries]);

  const applyEnquiryDetails = React.useCallback((enq: any) => {
    if (!enq) return;

    if (enq.e_code || enq.enquiryCode || enq.code) {
      setValue('enquiryNo', enq.e_code || enq.enquiryCode || enq.code);
    }

    const customerId = enq.e_customer_id?.id || enq.e_customer_id || enq.customerId;
    if (customerId) {
      setValue('customerName', String(customerId));
    } else if (enq.customerName) {
      const matchedComp = companies.find(c => c.label.toLowerCase().includes(enq.customerName.toLowerCase()));
      if (matchedComp) setValue('customerName', matchedComp.value);
    }

    const spId = enq.e_sales_person?.id || enq.e_sales_person || enq.salesPerson;
    if (spId) {
      setValue('salesPerson', String(spId));
    }

    const enqCurrency = enq.e_currency?.id || enq.e_currency || enq.currency;
    if (enqCurrency) {
      setValue('currency', String(enqCurrency));
    }

    const enqDelivery = enq.e_delivery_terms || enq.delivery_terms || enq.deliveryTerms || enq.destination || enq.e_shipment || enq.shipment;
    if (enqDelivery) {
      setValue('deliveryTerms', enqDelivery);
    }

    const enqPayment = enq.e_payment_terms?.id || enq.e_payment_terms || enq.payment_terms || enq.paymentTerms;
    if (enqPayment) {
      setValue('paymentTerms', String(enqPayment));
    }

    const enqCatalog = enq.q_catalog_selection || enq.e_catalog_selection || enq.catalog_selection || enq.catalogSelection;
    if (enqCatalog) {
      setValue('catalogSelection', String(enqCatalog));
    }

    if (enq.e_validity_days || enq.validity_days) {
      setValue('validityDays', Number(enq.e_validity_days || enq.validity_days));
    }

    if (enq.e_enclosures || enq.enclosures) {
      setValue('enclosures', enq.e_enclosures || enq.enclosures);
    }

    if (enq.e_remarks || enq.remarks || enq.quoteDescription) {
      setValue('quoteDescription', enq.e_remarks || enq.remarks || enq.quoteDescription);
    }

    if (enq.e_special_instructions || enq.special_instructions || enq.specialDescription) {
      setValue('specialDescription', enq.e_special_instructions || enq.special_instructions || enq.specialDescription);
    }

    const enqItems = enq.TblEnquiryheaderindetailsStore || enq.TblenquiryheaderinEnquirydetailsStore || enq.TblEnquiryheaderindetails || enq.items || enq.details || [];
    if (Array.isArray(enqItems) && enqItems.length > 0) {
      const activeItems = enqItems.filter((item: any) => !item.deleted && !item.deleted_date && !item.is_deleted);
      if (activeItems.length > 0) {
        const mappedItems = activeItems.map((item: any) => {
          const prodIdStr = String(item.ed_product_id?.id || item.ed_product_id || item.qd_product_id || item.product_id?.id || item.product_id || item.id || '');
          const matchedProd = fullProducts.find(p => String(p.id) === prodIdStr || p.p_article_no === prodIdStr);
          const packingQty = Number(matchedProd?.p_packing_quantity || matchedProd?.packing_quantity || matchedProd?.p_moq || 0);
          const qty = Number(item.ed_quantity || item.qd_quantity || item.quantity || (packingQty > 0 ? packingQty : 1));
          const price = Number(item.ed_unit_price || item.qd_unit_price || item.unitPrice || item.price || matchedProd?.p_sale_price || matchedProd?.p_mrp || 0);
          const disc = Number(item.ed_discount || item.discount || 0);
          const lineTotal = qty * price;
          const finalLineTotal = lineTotal - (lineTotal * (disc / 100));
          return {
            articleNo: matchedProd ? String(matchedProd.id) : prodIdStr,
            uom: item.ed_uom?.name || item.ed_uom || item.qd_uom || item.uom || matchedProd?.p_uom?.uom_name || matchedProd?.p_uom?.name || 'PCS',
            description: item.ed_product_description || item.ed_description || item.qd_description || item.description || matchedProd?.p_description || matchedProd?.p_name || '',
            quantity: qty,
            unitPrice: price,
            discountPercentage: disc,
            totalAmount: finalLineTotal
          };
        });
        setValue('items', mappedItems);
      }
    }
  }, [setValue, companies, fullProducts]);

  const handleEnquiryChange = async (val: string) => {
    setValue('enquiryNo', val);
    if (!val) return;

    const optMatch = enquiryOptions.find(o => o.value === val);
    const rawMatch = optMatch?.raw || customerEnquiries.find((e: any) =>
      String(e.e_code || e.enquiry_code || e.code || e.id) === val
    ) || enquiries.find((e: any) => e.enquiryCode === val || String(e.id) === val);

    const enqIdToFetch = rawMatch?.id || rawMatch?.e_id || val;

    if (rawMatch && (rawMatch.TblEnquiryheaderindetailsStore?.length || rawMatch.items?.length)) {
      applyEnquiryDetails(rawMatch);
    }

    try {
      const detailRes = await storeEnquiryService.getById(enqIdToFetch);
      const fullEnq = detailRes?.data || detailRes;
      if (fullEnq && !Array.isArray(fullEnq)) {
        applyEnquiryDetails(fullEnq);
        toast.success(`Enquiry ${val} details loaded successfully`);
      } else if (rawMatch) {
        applyEnquiryDetails(rawMatch);
      }
    } catch (err) {
      console.error('Failed to fetch full enquiry details', err);
      if (rawMatch) {
        applyEnquiryDetails(rawMatch);
      }
    }
  };

  // Fetch Enquiry Details if navigating from Enquiry
  const { data: enquiryRes } = useQuery({
    queryKey: ['storeEnquiryDetail', enquiryIdParam],
    queryFn: () => storeEnquiryService.getById(enquiryIdParam!),
    enabled: !isEdit && !!enquiryIdParam,
  });

  useEffect(() => {
    if (!isEdit && enquiryRes) {
      const enq = enquiryRes?.data || enquiryRes;
      if (enq && !Array.isArray(enq)) {
        applyEnquiryDetails(enq);
      }
    }
  }, [enquiryRes, isEdit, applyEnquiryDetails]);

  // Pre-fill fallback if stored in Zustand
  useEffect(() => {
    if (!isEdit && enquiryIdParam && !enquiryRes && enquiries.length > 0) {
      const enq = enquiries.find(e => String(e.id) === enquiryIdParam || e.enquiryCode === enquiryIdParam);
      if (enq) {
        if (enq.enquiryCode) setValue('enquiryNo', enq.enquiryCode);
        if (enq.customerId) {
          const comp = companies.find(c => String(c.value) === String(enq.customerId) || c.label === enq.customerName);
          if (comp) setValue('customerName', String(comp.value));
        } else if (enq.customerName) {
          const comp = companies.find(c => c.label === enq.customerName);
          if (comp) setValue('customerName', String(comp.value));
        }

        if (enq.salesPerson) {
          const sp = salesPersons.find(s => s.label === enq.salesPerson || String(s.value) === String(enq.salesPerson));
          if (sp) setValue('salesPerson', String(sp.value));
        }

        if (enq.currency) {
          setValue('currency', enq.currency);
        }

        const fallbackItems = (enq as any).TblEnquiryheaderindetailsStore || (enq as any).items || (enq as any).details || [];
        if (fallbackItems.length > 0) {
          const mappedItems = fallbackItems.map((item: any) => {
            const prodIdStr = String(item.ed_product_id?.id || item.ed_product_id || item.qd_product_id || item.product_id?.id || item.product_id || '');
            const matchedProd = fullProducts.find(p => String(p.id) === prodIdStr || p.p_article_no === prodIdStr);
            const packingQty = Number(matchedProd?.p_packing_quantity || matchedProd?.packing_quantity || matchedProd?.p_moq || 0);
            const qty = Number(item.ed_quantity || item.qd_quantity || item.quantity || (packingQty > 0 ? packingQty : 1));
            const price = Number(item.ed_unit_price || item.qd_unit_price || item.unitPrice || item.price || matchedProd?.p_sale_price || matchedProd?.p_mrp || 0);
            return {
              articleNo: matchedProd ? String(matchedProd.id) : prodIdStr,
              uom: item.ed_uom || item.qd_uom || item.uom || matchedProd?.p_uom?.uom_name || matchedProd?.p_uom?.name || 'PCS',
              description: item.ed_product_description || item.ed_description || item.qd_description || item.description || matchedProd?.p_description || matchedProd?.p_name || '',
              quantity: qty,
              unitPrice: price,
              discountPercentage: 0,
              totalAmount: qty * price
            };
          });
          setValue('items', mappedItems);
        }
      }
    }
  }, [isEdit, enquiryIdParam, enquiryRes, enquiries, companies, salesPersons, fullProducts, setValue]);

  // Prefetch source offer when creating/duplicating from existing offerIdParam
  const { data: sourceOfferRes } = useQuery({
    queryKey: ['storeCustomerOfferDetail', offerIdParam],
    queryFn: () => storeCustomerOfferService.getById(offerIdParam!),
    enabled: !isEdit && !!offerIdParam,
  });

  useEffect(() => {
    if (!isEdit && sourceOfferRes) {
      const offer = sourceOfferRes?.data || sourceOfferRes;
      if (offer && !Array.isArray(offer)) {
        if (offer.q_customer_id) setValue('customerName', String(offer.q_customer_id.id || offer.q_customer_id));
        setValue('enquiryNo', offer.q_enquiry_no || '');
        if (offer.q_sales_person) setValue('salesPerson', String(offer.q_sales_person.id || offer.q_sales_person));
        if (offer.q_currency_code) setValue('currency', offer.q_currency_code);
        const delVal = offer.q_delivery_terms || offer.delivery_terms || offer.deliveryTerms || offer.destination || '';
        setValue('deliveryTerms', delVal);
        if (offer.q_payment_terms) setValue('paymentTerms', String(offer.q_payment_terms.id || offer.q_payment_terms));
        if (offer.q_validity_days) setValue('validityDays', Number(offer.q_validity_days));
        if (offer.q_freight_cost) setValue('freightCost', Number(offer.q_freight_cost));
        if (offer.q_catalog_id) setValue('catalogSelection', String(offer.q_catalog_id.id || offer.q_catalog_id));
        setValue('enclosures', offer.q_enclosures || '');
        setValue('quoteDescription', offer.q_quotedescription || '');
        setValue('specialDescription', offer.q_specialdescription || '');

        const details = offer.TblQuotationheaderinQuotationdetailsStore || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => ({
            articleNo: String(det.qd_product_id?.id || det.qd_product_id || ''),
            uom: det.qd_uom || 'PCS',
            description: det.qd_description || '',
            quantity: Number(det.qd_quantity || 1),
            unitPrice: Number(det.qd_unit_price || 0),
            discountPercentage: Number(det.qd_catalog_price_type || 0),
            totalAmount: Number(det.qd_amount || 0)
          }));
          setValue('items', mappedItems);
        }
      }
    }
  }, [sourceOfferRes, isEdit, setValue]);

  // Fetch offer details when editing
  const { data: offerRes } = useQuery({
    queryKey: ['storeCustomerOffer', id],
    queryFn: () => storeCustomerOfferService.getById(id!),
    enabled: isEdit,
  });

  const initialValuesRef = React.useRef<any>(null);

  useEffect(() => {
    if (isEdit && offerRes) {
      const offer = offerRes?.data || offerRes;
      if (offer && !Array.isArray(offer)) {
        setValue('offerCode', offer.q_code || offer.quotationCode || '');
        if (offer.q_date) setValue('offerDate', new Date(offer.q_date));
        if (offer.q_customer_id) setValue('customerName', String(offer.q_customer_id.id || offer.q_customer_id));

        let enqVal = '';
        const rawEnqId = offer.q_enquiry_id;
        if (rawEnqId) {
          if (typeof rawEnqId === 'object' && rawEnqId !== null) {
            enqVal = String(rawEnqId.e_code || rawEnqId.enquiryCode || rawEnqId.id || '');
          } else {
            const matchedEnq = enquiries.find(e => String(e.id) === String(rawEnqId) || e.enquiryCode === String(rawEnqId) || (e as any).e_code === String(rawEnqId));
            enqVal = matchedEnq ? (matchedEnq.enquiryCode || (matchedEnq as any).e_code || String(matchedEnq.id)) : String(rawEnqId);
          }
        } else if (offer.q_enquiry_no) {
          enqVal = String(offer.q_enquiry_no);
        }

        if (enqVal) {
          setValue('enquiryNo', enqVal);
        }

        if (offer.q_sales_person) setValue('salesPerson', String(offer.q_sales_person.id || offer.q_sales_person));
        if (offer.q_currency_code) setValue('currency', offer.q_currency_code);
        const delVal = offer.q_delivery_terms || offer.delivery_terms || offer.deliveryTerms || offer.destination || '';
        setValue('deliveryTerms', delVal);
        if (offer.q_payment_terms) setValue('paymentTerms', String(offer.q_payment_terms.id || offer.q_payment_terms));
        if (offer.q_validity_days) setValue('validityDays', Number(offer.q_validity_days));
        if (offer.q_freight_cost) setValue('freightCost', Number(offer.q_freight_cost));
        if (offer.q_catalog_id) setValue('catalogSelection', String(offer.q_catalog_id.id || offer.q_catalog_id));
        if (offer.q_price_type) setValue('priceType', String(offer.q_price_type));
        setValue('enclosures', offer.q_enclosures || '');
        setValue('quoteDescription', offer.q_quotedescription || '');
        setValue('specialDescription', offer.q_specialdescription || '');

        const details = offer.TblQuotationheaderinQuotationdetailsStore || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => ({
            id: det.id,
            articleNo: String(det.qd_product_id?.id || det.qd_product_id || ''),
            uom: det.qd_uom || 'PCS',
            description: det.qd_description || '',
            quantity: Number(det.qd_quantity || 0),
            unitPrice: Number(det.qd_unit_price || 0),
            discountPercentage: Number(det.qd_catalog_price_type || 0),
            totalAmount: Number(det.qd_amount || 0)
          }));
          setValue('items', mappedItems);
        }
      }
    }
  }, [offerRes, isEdit, enquiries, setValue]);

  const blockNegativeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === 'Minus' || e.key === 'e' || e.key === 'E' || e.key === '+') {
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

  const items = useWatch({ control, name: 'items' });
  const freightCost = useWatch({ control, name: 'freightCost' }) || 0;
  const selectedDate = useWatch({ control, name: 'offerDate' });
  const currencyVal = useWatch({ control, name: 'currency' });

  const selectedCurrencyLabel = useMemo(() => {
    const matchedCur = currencies.find(c => String(c.value) === String(currencyVal) || c.label === currencyVal);
    return matchedCur?.label || currencyVal || 'INR';
  }, [currencies, currencyVal]);

  const calculatedGrandTotal = useMemo(() => {
    let grandTotal = 0;
    (items || []).forEach((item) => {
      const rawQ: any = item?.quantity;
      const rawP: any = item?.unitPrice;
      const q = rawQ !== undefined && rawQ !== null && rawQ !== '' && !Number.isNaN(Number(rawQ)) ? Number(rawQ) : 0;
      const p = rawP !== undefined && rawP !== null && rawP !== '' && !Number.isNaN(Number(rawP)) ? Number(rawP) : 0;
      const d = Number(item?.discountPercentage || 0);
      const lineTotal = q * p;
      const finalLineTotal = Number.isNaN(lineTotal) ? 0 : lineTotal - (lineTotal * (d / 100));
      grandTotal += Number.isNaN(finalLineTotal) ? 0 : Math.max(0, finalLineTotal);
    });
    const safeFreight = Number.isNaN(Number(freightCost)) ? 0 : Math.max(0, Number(freightCost));
    return grandTotal + safeFreight;
  }, [items, freightCost]);

  const rowProductOptionsMap = React.useMemo(() => {
    const selectedIds = (items || []).map((it) => String(it?.articleNo || '').trim());

    return fields.map((_, index) => {
      const currentVal = selectedIds[index];
      const otherSelected = new Set<string>();
      selectedIds.forEach((id, i) => {
        if (i !== index && id && id !== 'undefined' && id !== 'null' && id !== '') {
          otherSelected.add(id);
        }
      });
      return products.filter((p) => {
        const pVal = String(p.value).trim();
        return pVal === currentVal || !otherSelected.has(pVal);
      });
    });
  }, [products, items, fields]);

  useEffect(() => {
    items?.forEach((item, index) => {
      const rawQ: any = item?.quantity;
      const rawP: any = item?.unitPrice;
      const q = rawQ !== undefined && rawQ !== null && rawQ !== '' && !Number.isNaN(Number(rawQ)) ? Number(rawQ) : 0;
      const p = rawP !== undefined && rawP !== null && rawP !== '' && !Number.isNaN(Number(rawP)) ? Number(rawP) : 0;
      const d = Number(item?.discountPercentage || 0);
      const lineTotal = q * p;
      const finalLineTotal = Number.isNaN(lineTotal) ? 0 : lineTotal - (lineTotal * (d / 100));
      const safeFinal = Number.isNaN(finalLineTotal) ? 0 : Math.max(0, finalLineTotal);

      if (Number(item?.totalAmount) !== safeFinal) {
        setValue(`items.${index}.totalAmount` as any, safeFinal);
      }
    });

    setValue('totalValue', calculatedGrandTotal);
  }, [items, freightCost, calculatedGrandTotal, setValue]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeCustomerOfferService.update(id!, payload),
    onSuccess: () => {
      toast.success('Customer offer updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeCustomerOffers'] });
      handleBack();
    },
    onError: () => {
      toast.error('Failed to update customer offer');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await storeCustomerOfferService.create(payload);
      if (payload.q_enquiry_id && payload.q_enquiry_id > 0) {
        try {
          await storeEnquiryService.patch(payload.q_enquiry_id, { id: payload.q_enquiry_id, is_offer: true });
        } catch (patchErr) {
          console.error("Failed to patch enquiry is_offer status", patchErr);
        }
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Customer offer created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeCustomerOffers'] });
      queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
      handleBack();
    },
    onError: () => {
      toast.error('Failed to create customer offer');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      if (Number(data.validityDays) <= 0) {
        toast.error('Validity days must be at least 1');
        setIsSubmitting(false);
        return;
      }
      if (data.freightCost !== undefined && Number(data.freightCost) < 0) {
        toast.error('Freight cost cannot be negative');
        setIsSubmitting(false);
        return;
      }

      const seenProdIds = new Set<string>();
      for (let i = 0; i < (data.items || []).length; i++) {
        const it = data.items[i];
        if (it.articleNo) {
          const pId = String(it.articleNo).trim();
          if (seenProdIds.has(pId)) {
            const prodObj = fullProducts.find((p: any) => String(p.id) === pId);
            const pName = prodObj?.p_name || prodObj?.name || it.description || `Product #${pId}`;
            toast.error(`Duplicate product "${pName}" selected in row ${i + 1}. Each row must have a unique product.`);
            setIsSubmitting(false);
            return;
          }
          seenProdIds.add(pId);
        }
        if (Number(it.quantity) <= 0) {
          toast.error(`Row ${i + 1}: Quantity must be greater than 0`);
          setIsSubmitting(false);
          return;
        }
        if (Number(it.unitPrice) < 0) {
          toast.error(`Row ${i + 1}: Unit price cannot be negative`);
          setIsSubmitting(false);
          return;
        }
        if (Number(it.discountPercentage) < 0) {
          toast.error(`Row ${i + 1}: Discount cannot be negative`);
          setIsSubmitting(false);
          return;
        }
      }

      let parsedEnqId = 0;

      // 1. Check fetched enquiry detail if navigating from Enquiry
      const fetchedEnq = enquiryRes?.data || enquiryRes;
      if (fetchedEnq && !Array.isArray(fetchedEnq) && (fetchedEnq.id || fetchedEnq.e_id)) {
        parsedEnqId = Number(fetchedEnq.id || fetchedEnq.e_id);
      }

      // 2. Check loaded enquiries in customer dropdown, Zustand or form field data.enquiryNo / enquiryIdParam
      if (!parsedEnqId) {
        const targetEnqStr = data.enquiryNo || enquiryIdParam || '';
        if (targetEnqStr) {
          const matchedCustEnq = customerEnquiries.find((e: any) =>
            String(e.id) === String(targetEnqStr) ||
            e.enquiry_code === targetEnqStr ||
            e.e_code === targetEnqStr ||
            e.code === targetEnqStr
          );
          if (matchedCustEnq && (matchedCustEnq.id || matchedCustEnq.e_id)) {
            parsedEnqId = Number(matchedCustEnq.id || matchedCustEnq.e_id);
          }
          const matchedEnq = enquiries.find((e: any) =>
            String(e.id) === String(targetEnqStr) ||
            e.enquiryCode === targetEnqStr ||
            e.e_code === targetEnqStr
          );
          if (matchedEnq && (matchedEnq.id || (matchedEnq as any).e_id)) {
            parsedEnqId = Number(matchedEnq.id || (matchedEnq as any).e_id);
          } else {
            const numVal = parseInt(targetEnqStr, 10);
            if (!isNaN(numVal) && numVal > 0) {
              parsedEnqId = numVal;
            }
          }
        }
      }

      // 3. Fallback lookup via API if parsedEnqId is still 0 but enquiryNo is provided
      if (!parsedEnqId && data.enquiryNo) {
        try {
          const searchRes = await storeEnquiryService.getAll(1, { searchQuery: data.enquiryNo });
          const rawList = searchRes?.results || searchRes?.data?.results || searchRes?.data || (Array.isArray(searchRes) ? searchRes : []);
          const found = rawList.find((e: any) => e.e_code === data.enquiryNo || String(e.id) === data.enquiryNo || e.enquiryCode === data.enquiryNo);
          if (found && (found.id || found.e_id)) {
            parsedEnqId = Number(found.id || found.e_id);
          } else if (rawList.length > 0 && (rawList[0].id || rawList[0].e_id)) {
            parsedEnqId = Number(rawList[0].id || rawList[0].e_id);
          }
        } catch (err) {
          console.error("Failed to resolve enquiry numeric ID from API", err);
        }
      }

      const matchedCustomer = companies.find(c => c.value === data.customerName || c.label === data.customerName || String(c.value) === data.customerName);
      const custIdNum = matchedCustomer ? parseInt(matchedCustomer.value) : (parseInt(data.customerName) || 90530);

      const matchedSp = salesPersons.find(s => s.value === data.salesPerson || s.label === data.salesPerson || String(s.value) === data.salesPerson);
      const spIdNum = matchedSp ? parseInt(matchedSp.value) : (parseInt(data.salesPerson) || 30030);

      const matchedPt = paymentTermsList.find(p => p.value === data.paymentTerms || p.label === data.paymentTerms || String(p.value) === data.paymentTerms);
      const ptIdNum = matchedPt ? parseInt(matchedPt.value) : (parseInt(data.paymentTerms) || 20030);

      const matchedCat = catalogues.find(c => c.value === data.catalogSelection || c.label === data.catalogSelection || String(c.value) === data.catalogSelection);
      const catIdNum = matchedCat ? parseInt(matchedCat.value) : (parseInt(data.catalogSelection) || 50161);

      const trimmedOfferCode = data.offerCode?.trim();
      const isAutoCode = !trimmedOfferCode || trimmedOfferCode.toLowerCase() === 'auto-generated' || trimmedOfferCode.startsWith('QTN00100');

      const payload: any = {
        q_type: isNaN(parseInt(data.type)) ? 1 : parseInt(data.type),
        type: 'Store',
        offer_type: 'Store',
        q_date: format(data.offerDate, 'yyyy-MM-dd'),
        q_customer_id: custIdNum,
        q_enquiry_id: parsedEnqId,
        q_enquiry_no: data.enquiryNo || '',
        q_currency_code: data.currency || 'INR',
        q_payment_terms: ptIdNum,
        q_delivery_terms: data.deliveryTerms?.trim() || '',
        q_validity_days: Number(data.validityDays || 30),
        q_freight_cost: String(data.freightCost || 0),
        q_enclosures: data.enclosures || '1',
        q_total_value: String(data.totalValue || 0),
        q_quotedescription: data.quoteDescription || '',
        q_specialdescription: data.specialDescription || '',
        q_sales_person: spIdNum,
        q_approved_status: 0,
        q_approver: "1",
        q_price_type: isNaN(parseInt(data.priceType || '1')) ? 1 : parseInt(data.priceType || '1'),
        q_catalog_id: catIdNum,
        com_key: "1",
        is_order: false,
        q_status: true,
        TblQuotationheaderinQuotationdetailsStore: data.items.map(item => {
          const matchedProd = fullProducts.find(p => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
          const prodIdNum = matchedProd ? parseInt(matchedProd.id) : (parseInt(item.articleNo) || 20297);
          return {
            ...(item.id ? { id: item.id } : {}),
            ...(isEdit ? { qd_pid: parseInt(id!) } : {}),
            qd_product_id: prodIdNum,
            qd_uom: item.uom || 'Mtrs',
            qd_unit_price: String(item.unitPrice || 0),
            qd_quantity: String(item.quantity || 1),
            qd_amount: String(item.totalAmount || 0),
            qd_description: item.description || matchedProd?.p_description || '',
            qd_catalog_price_type: item.discountPercentage || 0
          };
        })
      };

      if (isEdit) {
        payload.q_code = isAutoCode ? ((offerRes as any)?.q_code || (offerRes as any)?.data?.q_code || trimmedOfferCode) : trimmedOfferCode;
      } else if (!isAutoCode) {
        payload.q_code = trimmedOfferCode;
      }

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit offer');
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
          if (err?.unitPrice?.message) {
            toast.error(`Row ${i + 1}: ${err.unitPrice.message}`);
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
      className="max-w-[1600px] mx-auto space-y-5 pb-32 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      {/* Page Title Header & Navigation matching sample screenshot */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between border-b border-slate-200 pb-3">
        <div>
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/customer-offer">Customer Offer</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Offer' : 'Create Offer'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <FileText className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Store Customer Offer' : 'Create Store Customer Offer'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {isEdit && Boolean((offerRes as any)?.data?.is_rfq_generated || (offerRes as any)?.is_rfq_generated || (offerRes as any)?.data?.is_rfq || (offerRes as any)?.is_rfq || (offerRes as any)?.data?.is_rfq_generated === 'true') ? (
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
            onClick={() => setIsCompareModalOpen(true)}
            className="gap-2 h-9 border-indigo-200 text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100/70 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
          >
            <Scale className="h-4 w-4 text-indigo-600" /> Compare Supplier
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleBack}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 bg-primary text-white text-sm px-5 shadow-sm"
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

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
        {/* Top Cards Grid: Offer Info & Customer Details */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Offer Information Card */}
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card lg:col-span-2">
            <CardHeader className="py-3.5 border-b border-slate-100 px-6">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <FileText className="h-5 w-5 text-indigo-600" /> Offer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-4">
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <Label className="text-[13px] font-semibold text-slate-700">
                      Offer Code <span className="text-red-500">*</span>
                    </Label>
                    {/* <span className="text-[10px] text-slate-400 font-medium">
                      {isEdit ? 'Offer Code' : 'Auto-generated if empty'}
                    </span> */}
                  </div>
                  <Input
                    {...register('offerCode')}
                    placeholder={isEdit ? 'Offer Code' : 'Auto-generated'}
                    readOnly={isEdit}
                    className={`h-9 border-slate-200 text-sm shadow-none font-mono ${isEdit ? 'bg-slate-50 text-slate-600 cursor-not-allowed' : 'bg-white text-slate-800'}`}
                  />
                  {errors.offerCode && <p className="text-[11px] text-red-500 mt-1">{errors.offerCode.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Type <span className="text-red-500">*</span></Label>
                  <Input
                    value="Store"
                    readOnly
                    disabled
                    className="h-9 bg-slate-50 border-slate-200 text-sm font-semibold text-slate-700 cursor-not-allowed select-none shadow-none"
                  />
                  <input type="hidden" {...register('type')} value="Store" />
                  {errors.type && <p className="text-[11px] text-red-500 mt-1">{errors.type.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Catalog Selection <span className="text-red-500">*</span></Label>
                  <CustomSearchSelect
                    options={catalogues}
                    value={watch('catalogSelection')}
                    onChange={(val) => {
                      setValue('catalogSelection' as any, val);
                      if (val) {
                        const selectedCat = catalogues.find(c => String(c.value) === String(val) || c.label === val);
                        validateCatalogExpirationSync(selectedCat, true);
                        validateCatalogById(val, selectedCat?.label, true);
                      }
                    }}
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
            <CardHeader className="py-3.5 border-b border-slate-100 px-6">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <User className="h-5 w-5 text-indigo-600" /> Customer Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-2">
              <div className="grid grid-cols-1 gap-y-4">
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                  <CustomSearchSelect
                    options={companies}
                    value={watch('customerName')}
                    onChange={(val) => {
                      setValue('customerName' as any, val);
                      setValue('enquiryNo' as any, '');
                    }}
                    placeholder="Select Customer"
                  />
                  {errors.customerName && <p className="text-[11px] text-red-500 mt-1">{errors.customerName.message as string}</p>}
                </div>
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700">Enquiry No</Label>
                  <CustomSearchSelect
                    options={enquiryOptions.length > 0 ? enquiryOptions : []}
                    value={watch('enquiryNo')}
                    onChange={handleEnquiryChange}
                    placeholder={
                      !watch('customerName')
                        ? "Select Customer First"
                        : isLoadingCustomerEnquiries
                        ? "Loading Enquiries..."
                        : enquiryOptions.length === 0
                        ? "No Enquiries Found for Customer"
                        : "Select Enquiry No"
                    }
                    disabled={!watch('customerName')}
                  />
                  {errors.enquiryNo && <p className="text-[11px] text-red-500 mt-1">{errors.enquiryNo.message as string}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5 text-indigo-600" /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4 mb-3">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Currency <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={currencies.length > 0 ? currencies : [
                    { label: 'USD', value: 'USD' },
                    { label: 'INR', value: 'INR' },
                    { label: 'EUR', value: 'EUR' }
                  ]}
                  value={watch('currency')}
                  onChange={(val) => setValue('currency' as any, val)}
                  placeholder="Select Currency"
                />
                {errors.currency && <p className="text-[11px] text-red-500 mt-1">{errors.currency.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Delivery Terms <span className="text-red-500">*</span></Label>
                <Input
                  {...register('deliveryTerms')}
                  className="h-9 bg-white border-slate-200 text-sm shadow-none"
                  placeholder="Enter Delivery Terms"
                />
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
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  {...register('validityDays', {
                    valueAsNumber: true,
                    onChange: (e) => {
                      if (Number(e.target.value) < 1) {
                        setValue('validityDays', 1);
                      }
                    }
                  })}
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
                  onKeyDown={blockNegativeKey}
                  onPaste={handlePastePositiveOnly}
                  {...register('freightCost', {
                    valueAsNumber: true,
                    onChange: (e) => {
                      if (Number(e.target.value) < 0) {
                        setValue('freightCost', 0);
                      }
                    }
                  })}
                  className="h-9 bg-white border-slate-200 text-sm shadow-none"
                  placeholder="0.00"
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
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card overflow-hidden w-full max-w-full">
          <div className="bg-white dark:bg-card/60 py-3.5 px-4 sm:px-6 border-b flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[15px] font-bold text-slate-800">
              <Package className="h-5 w-5 text-indigo-600" /> Customer Offer Details
            </span>
            <Button
              type="button"
              size="sm"
              className="bg-primary hover:bg-primary/90 text-white h-8 gap-1.5 px-4 shadow-sm text-xs font-semibold rounded-md"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
            >
              <Plus className="h-3.5 w-3.5" /> Add Article
            </Button>
          </div>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[950px]">
                <TableHeader>
                  <TableRow className="bg-white dark:bg-card/50 border-b hover:bg-white dark:bg-card/50">
                    <TableHead className="w-12 text-center text-xs font-bold text-slate-700">#</TableHead>
                    <TableHead className="min-w-[180px] text-xs font-bold text-slate-700">Article No <span className="text-red-500">*</span></TableHead>
                    <TableHead className="min-w-[120px] text-xs font-bold text-slate-700">UOM</TableHead>
                    <TableHead className="min-w-[200px] text-xs font-bold text-slate-700">Description</TableHead>
                    <TableHead className="w-24 text-xs font-bold text-slate-700">Quantity <span className="text-red-500">*</span></TableHead>
                    <TableHead className="min-w-[150px] text-xs font-bold text-slate-700">Unit Price <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-24 text-xs font-bold text-slate-700">Disc (%)</TableHead>
                    <TableHead className="w-32 text-right text-xs font-bold text-slate-700">Total Amount</TableHead>
                    <TableHead className="w-16 text-center text-xs font-bold text-slate-700">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="border-b last:border-0 hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <TableCell className="text-center text-slate-600 font-medium text-xs align-top pt-4">{index + 1}</TableCell>
                      <TableCell className="align-top pt-2">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? products}
                          value={watch(`items.${index}.articleNo`) ?? ""}
                          onChange={(val) => {
                            setValue(`items.${index}.articleNo` as any, val);
                            const selectedProd = fullProducts.find(p => String(p.id) === val);
                            if (selectedProd) {
                              const uomLabel = selectedProd.p_uom?.uom_name || selectedProd.p_uom?.name || selectedProd.uom_name || '';

                              setValue(`items.${index}.uom` as any, uomLabel);
                              setValue(`items.${index}.description` as any, selectedProd.p_description || selectedProd.description || selectedProd.p_name || '');
                              if (selectedProd.p_sale_price || selectedProd.p_mrp) {
                                setValue(`items.${index}.unitPrice` as any, Number(selectedProd.p_sale_price || selectedProd.p_mrp));
                              }
                              const packingQty = Number(selectedProd.p_packing_quantity || selectedProd.packing_quantity || selectedProd.p_moq || 0);
                              if (packingQty > 0) {
                                setValue(`items.${index}.quantity` as any, packingQty);
                              }
                            }
                          }}
                          placeholder="Select Article"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message as string}</p>}
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 text-xs border-slate-200 shadow-none bg-slate-50 text-slate-500"
                          placeholder="UOM"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        <Input {...register(`items.${index}.description`)} className="h-9 text-xs border-slate-200 shadow-none" placeholder="Enter description" />
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        <Input
                          type="number"
                          step="any"
                          min="0.01"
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
                          className="h-9 text-xs border-slate-200 shadow-none font-mono"
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.quantity?.message as string}</p>}
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.unitPrice`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              if (Number(e.target.value) < 0) {
                                setValue(`items.${index}.unitPrice` as any, 0);
                              }
                            }
                          })}
                          className="h-9 text-xs border-slate-200 shadow-none"
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.unitPrice && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.unitPrice?.message as string}</p>}
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.discountPercentage`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              if (Number(e.target.value) < 0) {
                                setValue(`items.${index}.discountPercentage` as any, 0);
                              }
                            }
                          })}
                          className="h-9 text-xs border-slate-200 shadow-none"
                          placeholder="0"
                        />
                        {errors.items?.[index]?.discountPercentage && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.discountPercentage?.message as string}</p>}
                      </TableCell>
                      <TableCell className="align-top pt-2">
                        {(() => {
                          const currentItem = items?.[index] || field;
                          const rawQ: any = currentItem?.quantity;
                          const rawP: any = currentItem?.unitPrice;
                          const rawD: any = currentItem?.discountPercentage;

                          const hasValidQ = rawQ !== undefined && rawQ !== null && rawQ !== '' && !Number.isNaN(Number(rawQ)) && Number(rawQ) > 0;
                          const hasValidP = rawP !== undefined && rawP !== null && rawP !== '' && !Number.isNaN(Number(rawP)) && Number(rawP) >= 0;
                          const hasValidProduct = Boolean(currentItem?.articleNo);
                          const hasValidAmount = hasValidProduct && hasValidQ && hasValidP;

                          let displayValue = '-';
                          if (hasValidAmount) {
                            const q = Number(rawQ);
                            const p = Number(rawP);
                            const d = (rawD !== undefined && rawD !== null && rawD !== '' && !Number.isNaN(Number(rawD))) ? Number(rawD) : 0;
                            const lineTotal = q * p;
                            const finalTotal = Math.max(0, lineTotal - (lineTotal * (d / 100)));
                            displayValue = finalTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                          }

                          return (
                            <Input
                              type="text"
                              readOnly
                              disabled={!hasValidAmount}
                              value={displayValue}
                              className={cn(
                                "h-9 text-xs font-mono border-slate-200 shadow-none font-semibold",
                                hasValidAmount
                                  ? "text-right bg-slate-50 text-slate-800"
                                  : "text-center bg-slate-100/70 text-slate-400 cursor-not-allowed select-none"
                              )}
                              placeholder="-"
                            />
                          );
                        })()}
                      </TableCell>
                      <TableCell className="text-center align-top pt-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-600 bg-red-50/50 rounded-md"
                          onClick={() => remove(index)}
                          disabled={fields.length === 1}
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
            <div className="bg-slate-50/40 py-4 px-4 sm:px-6 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center text-indigo-600 text-xs font-semibold">
                <Info className="h-4 w-4 mr-2 shrink-0" />
                Note: Fields marked with <span className="text-red-500 mx-1">*</span> are mandatory
              </div>
              <div className="flex flex-wrap items-center gap-4 sm:gap-8 mt-2 sm:mt-0">
                <div className="text-[13px] font-bold text-slate-800">
                  Total Items: {items?.length || 0}
                </div>
                <div className="text-[13px] font-bold text-slate-800 flex items-center gap-3">
                  Estimated Total Value:
                  <span className="text-lg font-black text-indigo-700">
                    {selectedCurrencyLabel === 'INR' ? '₹' : selectedCurrencyLabel === 'EUR' ? '€' : '$'}
                    {calculatedGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>

      {isEdit && id && (
        <GenerateRFQModal
          isOpen={rfqModalOpen}
          onClose={() => setRfqModalOpen(false)}
          enquiry={{ id, quotationCode: watch('offerCode'), customerName: watch('customerName'), sourceType: 'CUSTOMER_OFFER' }}
        />
      )}

      <StoreSupplierComparisonModal
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
      />
    </motion.div>
  );
}
