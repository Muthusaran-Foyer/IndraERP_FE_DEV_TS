import React, { useState, useEffect } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { useForm, useFieldArray } from 'react-hook-form';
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
  FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { toast } from 'sonner';
import { getTradingApprovalFlowState } from '@/utils/approvalStatusUtils';
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';
import { dropdownService } from '@/services/dropdownService';

const enquirySchema = z.object({
  enquiryCode: z.string().optional(),
  type: z.string({ message: 'Trade type is required' }).trim().min(1, 'Trade type is required'),
  customerName: z.string({ message: 'Customer name is required' }).trim().min(1, 'Customer name is required'),
  contactPerson: z.string({ message: 'Contact person is required' }).trim().min(1, 'Contact person is required'),
  salesPerson: z.string({ message: 'Sales person is required' }).trim().min(1, 'Sales person is required'),
  enquiryDate: z.date({
    message: "Enquiry date is required",
  }),
  items: z.array(z.object({
    productType: z.enum(['regular', 'non_product']).default('regular'),
    articleNo: z.string().optional().default(''),
    productName: z.string().optional().default(''),
    uom: z.string().optional(),
    package: z.string().optional(),
    description: z.string().optional(),
    quantity: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined || (typeof val === 'number' && Number.isNaN(val))) return undefined;
        const num = Number(val);
        return Number.isNaN(num) ? undefined : num;
      },
      z.number({ message: 'Quantity is required' })
        .positive('Quantity must be greater than 0. Negative values are not allowed.')
    ) as unknown as z.ZodType<number>,
    id: z.number().optional(),
    ed_pid: z.number().optional(),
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

export default function TradingEnquiryEditPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  const salesPersons = React.useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : spRes?.data || [];
    return spData.map((item: any) => ({
      label: item.label || item.display_name || item.username || item.name || item.first_name || item.contact_person_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [dropdownsData?.spRes]);

  const customers = React.useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
    return compData.map((item: any) => ({
      label: item.name || item.com_name || item.company_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [dropdownsData?.compRes]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: item.label || item.p_name || item.name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [fullProducts]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(enquirySchema) as any,
    defaultValues: {
      enquiryCode: '',
      type: '2',
      enquiryDate: new Date(),
      items: []
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchCustomerName = watch('customerName');

  const { data: contactsRes } = useQuery({
    queryKey: ['contacts', watchCustomerName],
    queryFn: () => dropdownService.getContactsByCompany(watchCustomerName as string),
    enabled: !!watchCustomerName,
  });

  const contacts = React.useMemo(() => {
    if (!contactsRes) return [];
    const contactData = Array.isArray(contactsRes) ? contactsRes : contactsRes?.data || [];
    return contactData.map((item: any) => {
      const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim();
      return {
        label: item.name || item.contact_name || item.contact_person_name || fullName || String(item.id),
        value: item.value !== undefined ? String(item.value) : String(item.id)
      };
    });
  }, [contactsRes]);

  const { data: enquiryRes, isLoading: isLoadingEnquiry } = useQuery({
    queryKey: ['tradingEnquiry', id],
    queryFn: () => tradingEnquiryService.getTradingEnquiryById(id!),
    enabled: !!id && fullProducts.length > 0,
  });

  const initialValuesRef = React.useRef<any>(null);

  useEffect(() => {
    if (enquiryRes) {
      const data = enquiryRes?.data || enquiryRes;
      if (data && !Array.isArray(data)) {
        const { isApproved, isPending, isEditAllowed } = getTradingApprovalFlowState(data);

        if (!isEditAllowed) {
          if (isApproved) {
            toast.error("Enquiry is approved. Editing is disabled.");
          } else if (isPending) {
            toast.error("Editing is restricted while enquiry is pending approval. Please cancel the enquiry to make edits.");
          } else {
            toast.error("Editing is not allowed.");
          }
          navigate(`/trading/enquiry/overview/${id}`);
          return;
        }

        const code = data.e_code || data.enquiryCode || `ENQ-${id}`;
        const custId = data.e_customer_id ? parseInt(String(data.e_customer_id.id || data.e_customer_id), 10) : undefined;
        const contactId = data.e_contact_id ? parseInt(String(data.e_contact_id.id || data.e_contact_id), 10) : undefined;
        const salesId = data.e_sales_person ? parseInt(String(data.e_sales_person.id || data.e_sales_person), 10) : undefined;
        const enqDate = data.e_date ? new Date(data.e_date) : new Date();

        setValue('enquiryCode', code);
        setValue('type', '2');
        if (custId) setValue('customerName', String(custId));
        if (contactId) setValue('contactPerson', String(contactId));
        if (salesId) setValue('salesPerson', String(salesId));
        setValue('enquiryDate', enqDate);

        let mappedItems: any[] = [];
        if (data.TblEnquiryheaderindetailsTrading && data.TblEnquiryheaderindetailsTrading.length > 0) {
          mappedItems = data.TblEnquiryheaderindetailsTrading.map((item: any) => {
            const isProdObj = typeof item.ed_product_id === 'object' && item.ed_product_id !== null;
            const productId = isProdObj
              ? item.ed_product_id.id?.toString()
              : item.ed_product_id?.toString();

            const article = fullProducts.find((a: any) => String(a.id) === productId);
            const prodObj = isProdObj ? item.ed_product_id : article;

            // Map UOM: p_uom?.uom_name || p_uom?.name || p_packing_quantity_uom
            const uomVal =
              prodObj?.p_uom?.uom_name ||
              prodObj?.p_uom?.name ||
              article?.p_uom?.uom_name ||
              article?.p_uom?.name ||
              prodObj?.p_packing_quantity_uom ||
              article?.p_packing_quantity_uom ||
              '';

            // Map Package: p_packing_quantity
            const pkgVal =
              prodObj?.p_packing_quantity !== undefined && prodObj?.p_packing_quantity !== null
                ? String(prodObj.p_packing_quantity)
                : (article?.p_packing_quantity !== undefined && article?.p_packing_quantity !== null
                  ? String(article.p_packing_quantity)
                  : (prodObj?.p_packing_type?.name || article?.p_packing_type?.name || prodObj?.p_packing_quantity_uom || ''));

            const productTypeVal: 'regular' | 'non_product' =
              item.ed_product_type === 'non_product' || (!productId && item.ed_product_name)
                ? 'non_product'
                : 'regular';
            return {
              productType: productTypeVal,
              articleNo: productTypeVal === 'regular' ? (productId || '') : '',
              productName: productTypeVal === 'non_product' ? (item.ed_product_name || '') : '',
              uom: item.ed_uom || uomVal,
              package: item.ed_package || pkgVal,
              description: item.ed_description || prodObj?.p_description || article?.p_description || '',
              quantity: item.ed_quantity ? parseFloat(item.ed_quantity) : 1,
              id: item.id,
              ed_pid: typeof item.ed_pid === 'object' && item.ed_pid !== null ? item.ed_pid.id : item.ed_pid
            };
          });
          setValue('items', mappedItems);
        }

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            enquiryCode: code,
            customerName: custId,
            contactPerson: contactId,
            salesPerson: salesId,
            enquiryDate: enqDate.toISOString().split('T')[0],
            items: mappedItems
          };
        }
      }
    }
  }, [enquiryRes, setValue, fullProducts, id]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => tradingEnquiryService.updateTradingEnquiry(id!, payload),
    onSuccess: () => {
      toast.success('Trading enquiry updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['tradingEnquiries'] });
      navigate('/trading/enquiry');
    },
    onError: () => {
      toast.error('Failed to update trading enquiry');
    },
    onSettled: () => {
      setIsSubmitting(false);
    }
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const rawUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
      const currentUserId = rawUserId ? parseInt(rawUserId, 10) : undefined;
      const initial = initialValuesRef.current;
      const payload: any = {
        last_updated_date: new Date().toISOString(),
        ...(currentUserId && !isNaN(currentUserId) && currentUserId > 0 ? { last_updated_by: currentUserId } : {}),
        approvalstatus: 'PENDING',
      };

      const newCustomer = parseInt(data.customerName, 10);
      const newContact = parseInt(data.contactPerson, 10);
      const newSales = parseInt(data.salesPerson, 10);
      const newDateStr = data.enquiryDate.toISOString().split('T')[0];

      if (!initial) {
        payload.e_code = data.enquiryCode;
        payload.e_date = data.enquiryDate.toISOString();
        payload.e_type = 2;
        payload.com_key = "1";
        payload.e_customer_id = newCustomer;
        payload.e_contact_id = newContact;
        payload.e_sales_person = newSales;
        payload.TblEnquiryheaderindetailsTrading = data.items.map(item => ({
          ed_product_type: item.productType || 'regular',
          ed_product_id: item.productType === 'non_product' ? null : parseInt(item.articleNo || '0', 10),
          ed_product_name: item.productType === 'non_product' ? (item.productName || '').trim() : '',
          ed_uom: item.uom || '',
          ed_package: item.package || '',
          ed_quantity: item.quantity.toString(),
          ed_description: item.description || "",
          ed_pid: item.ed_pid || parseInt(id!, 10),
          ...(item.id ? { id: item.id } : {})
        }));
      } else {
        if (data.enquiryCode !== initial.enquiryCode) payload.e_code = data.enquiryCode;
        if (newDateStr !== initial.enquiryDate) payload.e_date = data.enquiryDate.toISOString();
        if (newCustomer !== initial.customerName) payload.e_customer_id = newCustomer;
        if (newContact !== initial.contactPerson) payload.e_contact_id = newContact;
        if (newSales !== initial.salesPerson) payload.e_sales_person = newSales;

        // Check if items changed
        const itemsChanged = JSON.stringify(data.items.map(i => ({ t: i.productType, p: i.articleNo, n: i.productName, u: i.uom, pk: i.package, q: i.quantity, d: i.description }))) !==
          JSON.stringify((initial.items || []).map((i: any) => ({ t: i.productType, p: i.articleNo, n: i.productName, u: i.uom, pk: i.package, q: i.quantity, d: i.description })));

        if (itemsChanged) {
          payload.TblEnquiryheaderindetailsTrading = data.items.map(item => ({
            ed_product_type: item.productType || 'regular',
            ed_product_id: item.productType === 'non_product' ? null : parseInt(item.articleNo || '0', 10),
            ed_product_name: item.productType === 'non_product' ? (item.productName || '').trim() : '',
            ed_uom: item.uom || '',
            ed_package: item.package || '',
            ed_quantity: item.quantity.toString(),
            ed_description: item.description || "",
            ed_pid: item.ed_pid || parseInt(id!, 10),
            ...(item.id ? { id: item.id } : {})
          }));
        }
      }

      updateMutation.mutate(payload);
    } catch (error) {
      setIsSubmitting(false);
      console.error(error);
    }
  };

  const selectedDate = watch('enquiryDate');

  if (isLoadingEnquiry || (id && !enquiryRes)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50/30">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 border-4 border-rose-600/30 border-t-rose-600 rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-500">Loading enquiry details...</p>
        </div>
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
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/trading/enquiry">Enquiry</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Edit Enquiry</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <FileText className="h-6 w-6 text-rose-600" /> Edit Trading Enquiry
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/trading/enquiry')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Enquiries
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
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

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-left">
        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5 text-rose-600" /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Enquiry Code</Label>
                <Input
                  {...register('enquiryCode')}
                  className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400"
                  placeholder="Enquiry Code"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Trade Type <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={[
                    { label: 'Trading', value: '2' }
                  ]}
                  value={watch('type')}
                  onChange={(val) => setValue('type' as any, val)}
                  placeholder="Trading"
                  disabled
                />
                {errors.type && <p className="text-[11px] text-red-500 mt-1">{errors.type.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Enquiry Date <span className="text-red-500">*</span></Label>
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
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(date) => date && setValue('enquiryDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.enquiryDate && <p className="text-[11px] text-red-500 mt-1">A date is required</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Sales Person <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={salesPersons}
                  value={watch('salesPerson')}
                  onChange={(val) => setValue('salesPerson' as any, val)}
                  placeholder="Select salesperson"
                />
                {errors.salesPerson && <p className="text-[11px] text-red-500 mt-1">{errors.salesPerson.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Customer Details Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <User className="h-5 w-5 text-rose-600" /> Customer Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-4">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={customers}
                  value={watch('customerName')}
                  onChange={(val) => {
                    setValue('customerName' as any, val);
                    setValue('contactPerson' as any, ''); // Reset contact person
                  }}
                  placeholder="Select customer"
                />
                {errors.customerName && <p className="text-[11px] text-red-500 mt-1">{errors.customerName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Contact Person <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={contacts}
                  value={watch('contactPerson')}
                  onChange={(val) => setValue('contactPerson' as any, val)}
                  placeholder="Select contact"
                  disabled={!watchCustomerName || contacts.length === 0}
                />
                {errors.contactPerson && <p className="text-[11px] text-red-500 mt-1">{errors.contactPerson.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5 text-rose-600" /> Enquiry Items
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 h-8 text-white hover:text-white px-3 shadow-sm text-xs"
              onClick={() => append({ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '' as any })}
              style={{ backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                      Item #{index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={fields.length <= 1}
                      title={fields.length <= 1 ? "At least one item is required" : "Remove item"}
                      className={cn(
                        "h-7 w-7 rounded-lg transition-colors",
                        fields.length <= 1
                          ? "text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-50"
                          : "text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      )}
                      onClick={() => {
                        if (fields.length > 1) remove(index);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Product Type */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Product Type
                    </label>
                    <select
                      value={watch(`items.${index}.productType`) || 'regular'}
                      onChange={(e) => {
                        const nextType = e.target.value as 'regular' | 'non_product';
                        setValue(`items.${index}.productType` as any, nextType, { shouldValidate: true });
                        setValue(`items.${index}.articleNo` as any, '', { shouldValidate: false });
                        setValue(`items.${index}.productName` as any, '', { shouldValidate: false });
                        setValue(`items.${index}.uom` as any, '');
                        setValue(`items.${index}.package` as any, '');
                        setValue(`items.${index}.description` as any, '');
                      }}
                      className="h-9 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-sm text-slate-800 dark:text-slate-200"
                    >
                      <option value="regular">Regular Product</option>
                      <option value="non_product">Non-Product</option>
                    </select>
                  </div>

                  {/* Product */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Product / Article <span className="text-red-500">*</span>
                    </label>
                    {(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? (
                      <>
                        <Input
                          {...register(`items.${index}.productName`)}
                          className="h-9 bg-white border-slate-200 text-sm shadow-none"
                          placeholder="Type product / article name..."
                        />
                        {errors.items?.[index]?.productName && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.productName?.message}</p>}
                      </>
                    ) : (
                      <>
                        <CustomSearchSelect
                          options={products}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            const article = fullProducts.find(a => String(a.id) === val);
                            if (article) {
                              const pkgVal =
                                article.p_packing_quantity !== undefined && article.p_packing_quantity !== null
                                  ? String(article.p_packing_quantity)
                                  : article.p_packing_type?.name
                                  || (typeof article.p_packing_type === 'string' ? article.p_packing_type : '')
                                  || article.p_packing_quantity_uom
                                  || '';
                              setValue(`items.${index}.articleNo` as any, String(article.id));
                              setValue(`items.${index}.uom` as any, article.p_uom?.uom_name || article.p_uom?.name || article.p_packing_quantity_uom || '');
                              setValue(`items.${index}.package` as any, pkgVal);
                              setValue(`items.${index}.description` as any, article.p_description || '');
                            }
                          }}
                          placeholder="Select Product"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </>
                    )}
                  </div>

                  {/* UOM & Package */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                      <Input
                        {...register(`items.${index}.uom`)}
                        className={cn(
                          "h-9 border-slate-200 text-center text-sm shadow-none",
                          (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                            ? "bg-white text-slate-800"
                            : "bg-slate-50/80 text-slate-600"
                        )}
                        placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter UOM" : "UOM"}
                        readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Package</label>
                      <Input
                        {...register(`items.${index}.package`)}
                        className="h-9 bg-white border-slate-200 text-sm shadow-none"
                        placeholder="Box/Kg"
                      />
                    </div>
                  </div>

                  {/* Quantity & Description */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Quantity <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="number"
                      step="any"
                      min="0.01"
                      onKeyDown={(e) => {
                        if (e.key === '-' || e.key === 'e' || e.key === '+') {
                          e.preventDefault();
                        }
                      }}
                      {...register(`items.${index}.quantity`, {
                        setValueAs: (v) => (v === '' || v === null || v === undefined ? '' : Number(v))
                      })}
                      className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", errors.items?.[index]?.quantity && "border-red-500")}
                      placeholder="0.00"
                    />
                    {errors.items?.[index]?.quantity && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                    <Input
                      {...register(`items.${index}.description`)}
                      className="h-9 bg-white border-slate-200 text-sm shadow-none"
                      placeholder="Optional description"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                    <TableHead className="w-40 px-4 py-3 text-xs font-semibold text-slate-600">Product Type</TableHead>
                    <TableHead className="w-[260px] px-4 py-3 text-xs font-semibold text-slate-600">Product / Article <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600 text-center">UOM</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Package</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-6">Quantity <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50">
                        {index + 1}
                      </TableCell>
                      <TableCell className="p-3">
                        <select
                          value={watch(`items.${index}.productType`) || 'regular'}
                          onChange={(e) => {
                            const nextType = e.target.value as 'regular' | 'non_product';
                            setValue(`items.${index}.productType` as any, nextType, { shouldValidate: true });
                            setValue(`items.${index}.articleNo` as any, '', { shouldValidate: false });
                            setValue(`items.${index}.productName` as any, '', { shouldValidate: false });
                            setValue(`items.${index}.uom` as any, '');
                            setValue(`items.${index}.package` as any, '');
                            setValue(`items.${index}.description` as any, '');
                          }}
                          className="h-9 w-full min-w-[140px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-sm text-slate-800 dark:text-slate-200"
                        >
                          <option value="regular">Regular Product</option>
                          <option value="non_product">Non-Product</option>
                        </select>
                      </TableCell>
                      <TableCell className="p-3">
                        {(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? (
                          <>
                            <Input
                              {...register(`items.${index}.productName`)}
                              className="h-9 bg-white border-slate-200 text-sm shadow-none"
                              placeholder="Type product / article name..."
                            />
                            {errors.items?.[index]?.productName && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.productName?.message}</p>}
                          </>
                        ) : (
                          <>
                            <CustomSearchSelect
                              options={products}
                              value={watch(`items.${index}.articleNo`)}
                              onChange={(val) => {
                                const article = fullProducts.find(a => String(a.id) === val);
                                if (article) {
                                  const pkgVal =
                                    article.p_packing_quantity !== undefined && article.p_packing_quantity !== null
                                      ? String(article.p_packing_quantity)
                                      : article.p_packing_type?.name
                                      || (typeof article.p_packing_type === 'string' ? article.p_packing_type : '')
                                      || article.p_packing_quantity_uom
                                      || '';
                                  setValue(`items.${index}.articleNo` as any, String(article.id));
                                  setValue(`items.${index}.uom` as any, article.p_uom?.uom_name || article.p_uom?.name || article.p_packing_quantity_uom || '');
                                  setValue(`items.${index}.package` as any, pkgVal);
                                  setValue(`items.${index}.description` as any, article.p_description || '');
                                }
                              }}
                              placeholder="Select Product"
                            />
                            {errors.items?.[index]?.articleNo && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                          </>
                        )}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className={cn(
                            "h-9 border-slate-200 text-center text-sm shadow-none",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white text-slate-800"
                              : "bg-slate-50/80 text-slate-600"
                          )}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter UOM" : "UOM"}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.package`)}
                          className="h-9 bg-white border-slate-200 text-sm shadow-none"
                          placeholder="Box/Kg"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.description`)}
                          className="h-9 bg-white border-slate-200 text-sm shadow-none"
                          placeholder="Optional description"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0.01"
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === '+') {
                              e.preventDefault();
                            }
                          }}
                          {...register(`items.${index}.quantity`, {
                            setValueAs: (v) => (v === '' || v === null || v === undefined ? '' : Number(v))
                          })}
                          className={cn("h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4", errors.items?.[index]?.quantity && "border-red-500")}
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.quantity && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={fields.length <= 1}
                          title={fields.length <= 1 ? "At least one item is required" : "Remove item"}
                          className={cn(
                            "h-8 w-8 rounded-lg transition-colors",
                            fields.length <= 1
                              ? "text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-50 hover:bg-transparent"
                              : "text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          )}
                          onClick={() => {
                            if (fields.length > 1) {
                              remove(index);
                            }
                          }}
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
                <p className="font-medium text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding requested articles.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
