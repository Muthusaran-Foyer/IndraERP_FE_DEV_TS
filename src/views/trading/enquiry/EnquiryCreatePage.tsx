import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  UserCheck,
  Hash,
  Layers,
  RotateCcw
} from 'lucide-react';
import { motion } from 'motion/react';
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
import { tradingEnquiryService } from '@/services/trading/tradingEnquiryService';
import { dropdownService } from '@/services/dropdownService';
import { useStore } from '@/store/useStore';

const enquirySchema = z.object({
  enquiryCode: z.string().optional(),
  type: z.string({ message: 'Trade type is required' }).trim().min(1, 'Trade type is required'),
  customerName: z.string({ message: 'Customer name is required' }).trim().min(1, 'Customer name is required'),
  contactPerson: z.string({ message: 'Contact person is required' }).trim().min(1, 'Contact person is required'),
  salesPerson: z.string({ message: 'Sales person is required' }).trim().min(1, 'Sales person is required'),
  enquiryDate: z.date({
    message: "Enquiry date is required",
  }).refine((date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d >= today;
  }, {
    message: "Previous dates are not allowed. Please select today or a future date.",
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
  }), { message: 'At least one item is required' })
    .min(1, 'At least one item is required'),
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

export default function TradingEnquiryCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const [salesPersons, setSalesPersons] = useState<{ label: string; value: string }[]>([]);
  const [customers, setCustomers] = useState<{ label: string; value: string }[]>([]);
  const [products, setProducts] = useState<{ label: string; value: string }[]>([]);
  const [fullProducts, setFullProducts] = useState<any[]>([]);
  const [contacts, setContacts] = useState<{ label: string; value: string }[]>([]);

  useEffect(() => {
    async function fetchDropdowns() {
      // 1. Sales Persons
      try {
        const spRes = await dropdownService.getSalesPersons();
        const spData = extractArray(spRes);
        const formattedSalesPersons = spData.map((item: any, idx: number) => ({
          label:
            item.display_name ||
            item.username ||
            item.first_name ||
            item.name ||
            item.contact_person_name ||
            item.label ||
            `User ${item.id || idx}`,
          value: String(item.id !== undefined && item.id !== null ? item.id : (item.value || idx)),
        }));
        setSalesPersons(formattedSalesPersons);
      } catch (err) {
        console.error("[TradingEnquiryCreatePage] Error fetching Sales Persons dropdown", err);
      }

      // 2. Customers
      try {
        let custRes: any = null;
        try {
          custRes = await dropdownService.getCustomerDropdown();
        } catch (e) {
          console.warn("Failed primary customer dropdown fetch", e);
        }

        let compData = extractArray(custRes);
        if (compData.length === 0) {
          try {
            const fallbackRes = await dropdownService.getCustomers();
            compData = extractArray(fallbackRes);
          } catch (e2) {
            console.warn("Failed fallback customer dropdown fetch", e2);
          }
        }

        const formattedCustomers = compData.map((item: any, idx: number) => ({
          label:
            item.display_name ||
            item.c_name ||
            item.customer_name ||
            item.c_company_name ||
            item.com_name ||
            item.company_name ||
            item.name ||
            item.label ||
            `Customer ${item.id || idx}`,
          value: String(item.id !== undefined && item.id !== null ? item.id : (item.c_id || item.value || idx)),
        }));
        setCustomers(formattedCustomers);
      } catch (err) {
        console.error("[TradingEnquiryCreatePage] Error fetching Customers dropdown", err);
      }

      // 3. Products
      try {
        const prodRes = await dropdownService.getProducts();
        const prodData = extractArray(prodRes);
        setFullProducts(prodData);

        const formattedProducts = prodData.map((item: any, idx: number) => {
          const pName = item.p_name || item.name || item.label || `Product ${item.id || idx}`;
          const articleNo = item.p_article_no || item.article_no || '';
          return {
            label: articleNo ? `${articleNo} - ${pName}` : pName,
            value: String(item.id !== undefined && item.id !== null ? item.id : (item.value || idx)),
          };
        });
        setProducts(formattedProducts);
      } catch (err) {
        console.error("[TradingEnquiryCreatePage] Error fetching Products dropdown", err);
      }
    }

    fetchDropdowns();
  }, []);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(enquirySchema) as any,
    defaultValues: {
      enquiryCode: '',
      type: '2',
      customerName: '',
      contactPerson: '',
      salesPerson: '',
      enquiryDate: new Date(),
      items: [{ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '' as any }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchCustomerName = watch('customerName');
  const watchItems = useWatch({
    control,
    name: 'items',
    defaultValue: [{ articleNo: '', uom: '', package: '', description: '', quantity: '' as any }]
  }) || [];

  // Validate that all existing rows have Product/Article and a valid Quantity (> 0)
  const canAddNewRow = useMemo(() => {
    if (!watchItems || watchItems.length === 0) return true;
    return watchItems.every((item: any) => {
      const hasProduct = Boolean(item?.articleNo && String(item.articleNo).trim() !== '');
      const qVal = item?.quantity;
      const isBlank = qVal === undefined || qVal === null || String(qVal).trim() === '';
      const num = Number(qVal);
      const hasValidQty = !isBlank && !isNaN(num) && num > 0;
      return hasProduct && hasValidQty;
    });
  }, [watchItems]);

  const handleAddItem = () => {
    if (!canAddNewRow) {
      toast.error('Please select Product / Article and enter Quantity (> 0) before adding a new row.');
      return;
    }
    append({ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '' as any });
  };

  // Live total quantity
  const totalQuantity = (Array.isArray(watchItems) ? watchItems : []).reduce((acc, curr) => {
    const q = Number(curr?.quantity);
    return acc + (isNaN(q) ? 0 : q);
  }, 0);

  // 4. Contacts
  useEffect(() => {
    async function fetchContacts() {
      if (!watchCustomerName) {
        setContacts([]);
        return;
      }
      try {
        const contRes = await dropdownService.getContactsByCompany(watchCustomerName as string);
        const contData = extractArray(contRes);
        const formattedContacts = contData.map((item: any, idx: number) => {
          const fullName = `${item.first_name || ''} ${item.last_name || ''}`.trim();
          return {
            label: item.display_name || item.name || item.contact_name || item.contact_person_name || fullName || `Contact ${item.id || idx}`,
            value: String(item.id !== undefined && item.id !== null ? item.id : (item.value || idx)),
          };
        });
        setContacts(formattedContacts);

        if (formattedContacts.length > 0 && !watch('contactPerson')) {
          setValue('contactPerson', formattedContacts[0].value);
        }
      } catch (err) {
        console.error("[TradingEnquiryCreatePage] Error fetching Contacts dropdown", err);
      }
    }
    fetchContacts();
  }, [watchCustomerName, setValue, watch]);

  const createMutation = useMutation({
    mutationFn: (payload: any) => tradingEnquiryService.createTradingEnquiry(payload),
    onSuccess: () => {
      toast.success('Trading enquiry created successfully!');
      queryClient.invalidateQueries({ queryKey: ['tradingEnquiries'] });
      navigate('/trading/enquiry');
    },
    onError: () => {
      toast.error('Failed to create trading enquiry');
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
      const payload: Record<string, any> = {
        TblEnquiryheaderindetailsTrading: data.items.map(item => ({
          ed_product_type: item.productType || 'regular',
          ed_product_id: item.productType === 'non_product' ? null : parseInt(item.articleNo || '0', 10),
          ed_product_name: item.productType === 'non_product' ? (item.productName || '').trim() : '',
          ed_uom: item.uom || '',
          ed_package: item.package || '',
          ed_quantity: item.quantity.toString(),
          ed_description: item.description || "",
        })),
        e_date: data.enquiryDate.toISOString(),
        e_type: 2,
        created_date: new Date().toISOString(),
        last_updated_date: null,
        deleted_date: null,
        deleted: false,
        com_key: "1",
        e_customer_id: parseInt(data.customerName),
        e_contact_id: parseInt(data.contactPerson),
        e_sales_person: parseInt(data.salesPerson),
        ...(currentUserId && !isNaN(currentUserId) && currentUserId > 0 ? {
          created_by: currentUserId,
          last_updated_by: currentUserId,
        } : {}),
        deleted_by: null
      };

      createMutation.mutate(payload);
    } catch (error) {
      setIsSubmitting(false);
      console.error(error);
    }
  };

  const onInvalid = (formErrors: any) => {
    console.warn("Validation errors:", formErrors);
    if ((formErrors?.items as any)?.root?.message || (formErrors?.items as any)?.message) {
      toast.error((formErrors?.items as any)?.root?.message || (formErrors?.items as any)?.message);
    } else if (formErrors?.items && !Array.isArray(formErrors?.items)) {
      toast.error('At least one enquiry item is required');
    } else {
      toast.error('Please fill in all required fields correctly');
    }
  };

  const handleResetForm = () => {
    reset({
      enquiryCode: '',
      type: '2',
      enquiryDate: new Date(),
      customerName: '',
      contactPerson: '',
      salesPerson: '',
      items: [{ productType: 'regular', articleNo: '', productName: '', uom: '', package: '', description: '', quantity: '' as any }]
    });
    toast.info('Form reset to default values');
  };

  const selectedDate = watch('enquiryDate');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-[1600px] mx-auto p-3 lg:p-5 space-y-4 text-left pb-20"
    >
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400 text-xs">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/trading">Trading</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/trading/enquiry">Enquiry</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-medium">Create Enquiry</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Top Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Create Trading Enquiry
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                  Trading Division
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Record new trading enquiry specifications and requested articles.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/trading/enquiry')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>
            <Button
              type="button"
              onClick={handleSubmit(onSubmit, onInvalid)}
              disabled={isSubmitting}
              className="gap-2 h-9 px-5 shrink-0 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isSubmitting ? 'Saving...' : 'Save Enquiry'}
            </Button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4 text-left">
        {/* Enquiry Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="py-3.5 px-5 lg:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-row items-center justify-between">
            <CardTitle className="text-[14px] font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
              <Info className="h-4 w-4" style={{ color: primaryColor }} /> General Information
            </CardTitle>
            <span className="text-[11px] text-slate-400 font-medium">
              Fields marked with <span className="text-rose-500 font-bold">*</span> are required
            </span>
          </CardHeader>
          <CardContent className="p-5 lg:p-6 space-y-6">
            {/* Section 1: Basic Specifications (3 columns on lg) */}
            <div>
              <div className="flex items-center gap-2 mb-3.5">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Enquiry Specifications
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* Enquiry Code */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Enquiry Code
                    </Label>
                    <span className="text-[10px] font-medium text-slate-400">System generated</span>
                  </div>
                  <div className="relative">
                    <Input
                      {...register('enquiryCode')}
                      className="h-[38px] bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-xs shadow-none text-slate-400 dark:text-slate-500 font-mono pl-8 cursor-not-allowed"
                      placeholder="Auto-generated"
                      disabled
                      readOnly
                    />
                    <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>

                {/* Trade Type */}
                <div className="space-y-1.5 text-left">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Trade Type <span className="text-rose-500">*</span>
                  </Label>
                  <CustomSearchSelect
                    options={[{ label: 'Trading', value: '2' }]}
                    value={watch('type')}
                    onChange={(val) => setValue('type' as any, val)}
                    placeholder="Trading"
                    disabled
                  />
                  {errors.type && <p className="text-[11px] text-rose-500 mt-1">{errors.type.message}</p>}
                </div>

                {/* Enquiry Date */}
                <div className="space-y-1.5 text-left">
                  <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                    Enquiry Date <span className="text-rose-500">*</span>
                  </Label>
                  <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                    <PopoverTrigger
                      render={
                        <Button
                          variant="outline"
                          type="button"
                          className={cn(
                            "w-full !h-[38px] justify-between text-left font-normal bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors",
                            !selectedDate && "text-slate-400"
                          )}
                        />
                      }
                    >
                      <span className="flex items-center gap-2 truncate text-slate-800 dark:text-slate-200">
                        <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        {selectedDate ? format(selectedDate, "dd MMM yyyy") : "Pick date"}
                      </span>
                      <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Change</span>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 border border-slate-200 dark:border-slate-800 shadow-xl" align="start">
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        disabled={(date) => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const d = new Date(date);
                          d.setHours(0, 0, 0, 0);
                          return d < today;
                        }}
                        onSelect={(date) => {
                          if (date) {
                            setValue('enquiryDate', date, { shouldValidate: true });
                            setIsCalendarOpen(false);
                          }
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  {errors.enquiryDate && <p className="text-[11px] text-rose-500 mt-1">{errors.enquiryDate.message || 'A date is required'}</p>}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800" />

            {/* Section 2: Customer & Assignment (3 columns on lg) */}
            <div>
              <div className="flex items-center gap-2 mb-3.5">
                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Customer & Sales Assignment
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* Customer Name */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Customer Name <span className="text-rose-500">*</span>
                    </Label>
                    <span className="text-[10px] text-slate-400 font-medium">Select account</span>
                  </div>
                  <CustomSearchSelect
                    options={customers}
                    value={watch('customerName')}
                    onChange={(val) => {
                      setValue('customerName' as any, val, { shouldValidate: true });
                      setValue('contactPerson' as any, '', { shouldValidate: true });
                    }}
                    placeholder="Search & select customer..."
                  />
                  {errors.customerName && <p className="text-[11px] text-rose-500 mt-1">{errors.customerName.message}</p>}
                </div>

                {/* Contact Person */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Contact Person <span className="text-rose-500">*</span>
                    </Label>
                    {!watchCustomerName && (
                      <span className="text-[10px] text-amber-500 dark:text-amber-400 font-medium">Customer first</span>
                    )}
                  </div>
                  <CustomSearchSelect
                    options={contacts}
                    value={watch('contactPerson')}
                    onChange={(val) => setValue('contactPerson' as any, val, { shouldValidate: true })}
                    placeholder={watchCustomerName ? (contacts.length > 0 ? "Select contact..." : "No contacts available") : "Select customer first..."}
                    disabled={!watchCustomerName || contacts.length === 0}
                  />
                  {errors.contactPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.contactPerson.message}</p>}
                </div>

                {/* Sales Person */}
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Sales Person <span className="text-rose-500">*</span>
                    </Label>
                    <span className="text-[10px] text-slate-400 font-medium">Representative</span>
                  </div>
                  <CustomSearchSelect
                    options={salesPersons}
                    value={watch('salesPerson')}
                    onChange={(val) => setValue('salesPerson' as any, val, { shouldValidate: true })}
                    placeholder="Assign sales person..."
                  />
                  {errors.salesPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.salesPerson.message}</p>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Enquiry Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl bg-white dark:bg-slate-900 overflow-hidden">
          <CardHeader className="py-3.5 px-5 lg:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Package className="h-4 w-4" style={{ color: primaryColor }} />
              <CardTitle className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                Enquiry Line Items
              </CardTitle>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {fields.length} {fields.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={!canAddNewRow}
              className={cn(
                "gap-1.5 h-8 text-white px-3 shadow-sm text-xs font-bold rounded-lg uppercase tracking-wider transition-all active:scale-95",
                !canAddNewRow ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              )}
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
              title={!canAddNewRow ? "Please enter Product/Article and Quantity (> 0) before adding a new row" : "Add Item"}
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
                          : "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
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
                      className="h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                    >
                      <option value="regular">Regular Product</option>
                      <option value="non_product">Non-Product</option>
                    </select>
                  </div>

                  {/* Product */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Product / Article <span className="text-rose-500">*</span>
                    </label>
                    {(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? (
                      <>
                        <Input
                          {...register(`items.${index}.productName`)}
                          className="h-9 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg"
                          placeholder="Type product / article name..."
                        />
                        {errors.items?.[index]?.productName && (
                          <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.productName?.message}</p>
                        )}
                      </>
                    ) : (
                      <>
                        <CustomSearchSelect
                          options={products.filter(p => {
                            const currentVal = watch(`items.${index}.articleNo`);
                            if (p.value === currentVal) return true;
                            return !watchItems.some((it, i) => i !== index && (it?.productType || 'regular') === 'regular' && String(it?.articleNo) === String(p.value));
                          })}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            const isDuplicate = watchItems.some((it, i) => i !== index && (it?.productType || 'regular') === 'regular' && String(it?.articleNo) === String(val));
                            if (isDuplicate) {
                              toast.error('This product has already been added to the enquiry items.');
                              return;
                            }
                            const article = fullProducts.find(a => String(a.id) === val);
                            if (article) {
                              const pkgVal =
                                article.p_packing_quantity !== undefined && article.p_packing_quantity !== null
                                  ? String(article.p_packing_quantity)
                                  : article.p_packing_type?.name
                                  || (typeof article.p_packing_type === 'string' ? article.p_packing_type : '')
                                  || article.p_packing_quantity_uom
                                  || article.package
                                  || article.p_package
                                  || '';
                              setValue(`items.${index}.articleNo` as any, String(article.id), { shouldValidate: true });
                              setValue(`items.${index}.uom` as any, article.p_uom?.uom_name || article.p_uom?.name || (typeof article.p_uom === 'string' ? article.p_uom : '') || article.p_packing_quantity_uom || '');
                              setValue(`items.${index}.package` as any, pkgVal);
                              setValue(`items.${index}.description` as any, article.p_description || article.p_name || '');
                            }
                          }}
                          placeholder="Search product / article..."
                        />
                        {errors.items?.[index]?.articleNo && (
                          <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>
                        )}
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
                          "h-9 border-slate-200 dark:border-slate-700 text-center text-xs font-semibold shadow-none rounded-lg",
                          (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                            ? "bg-white dark:bg-slate-800 border-slate-300 text-slate-800 dark:text-slate-200"
                            : "bg-slate-50/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                        )}
                        placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter UOM" : "Auto"}
                        readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Package</label>
                      <Input
                        {...register(`items.${index}.package`)}
                        className={cn(
                          "h-9 border-slate-200 dark:border-slate-700 text-center text-xs font-semibold shadow-none rounded-lg",
                          (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                            ? "bg-white dark:bg-slate-800 border-slate-300 text-slate-800 dark:text-slate-200"
                            : "bg-slate-50/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                        )}
                        placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter Package" : "Auto"}
                        readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                      />
                    </div>
                  </div>

                  {/* Quantity & Description */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Quantity <span className="text-rose-500">*</span>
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
                      className={cn(
                        "h-9 text-right bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs font-mono font-bold shadow-none rounded-lg pr-3",
                        errors.items?.[index]?.quantity && "border-rose-500 focus-visible:ring-rose-500"
                      )}
                      placeholder="0.00"
                    />
                    {errors.items?.[index]?.quantity && (
                      <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description / Specs</label>
                    <Input
                      {...register(`items.${index}.description`)}
                      className="h-9 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg text-slate-800 dark:text-slate-200"
                      placeholder="Optional specifications..."
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                    <TableHead className="w-12 px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">
                      #
                    </TableHead>
                    <TableHead className="w-40 px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Product Type
                    </TableHead>
                    <TableHead className="min-w-[260px] px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Product / Article <span className="text-rose-500">*</span>
                    </TableHead>
                    <TableHead className="w-28 px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">
                      UOM
                    </TableHead>
                    <TableHead className="w-32 px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Package
                    </TableHead>
                    <TableHead className="min-w-[220px] px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Description / Specs
                    </TableHead>
                    <TableHead className="w-32 text-right px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pr-4">
                      Quantity <span className="text-rose-500">*</span>
                    </TableHead>
                    <TableHead className="w-14 text-center px-3 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow
                      key={field.id}
                      className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 last:border-0 transition-colors"
                    >
                      <TableCell className="px-3 py-2 text-xs text-slate-400 font-mono text-center">
                        {index + 1}
                      </TableCell>
                      <TableCell className="px-3 py-2">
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
                          className="h-[38px] w-full min-w-[140px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        >
                          <option value="regular">Regular Product</option>
                          <option value="non_product">Non-Product</option>
                        </select>
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        {(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? (
                          <>
                            <Input
                              {...register(`items.${index}.productName`)}
                              className="h-[38px] bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg text-slate-800 dark:text-slate-200"
                              placeholder="Type product / article name..."
                            />
                            {errors.items?.[index]?.productName && (
                              <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.productName?.message}</p>
                            )}
                          </>
                        ) : (
                          <>
                            <CustomSearchSelect
                              options={products.filter(p => {
                                const currentVal = watch(`items.${index}.articleNo`);
                                if (p.value === currentVal) return true;
                                return !watchItems.some((it, i) => i !== index && (it?.productType || 'regular') === 'regular' && String(it?.articleNo) === String(p.value));
                              })}
                              value={watch(`items.${index}.articleNo`)}
                              onChange={(val) => {
                                const isDuplicate = watchItems.some((it, i) => i !== index && (it?.productType || 'regular') === 'regular' && String(it?.articleNo) === String(val));
                                if (isDuplicate) {
                                  toast.error('This product has already been added to the enquiry items.');
                                  return;
                                }
                                const article = fullProducts.find(a => String(a.id) === val);
                                if (article) {
                                  const pkgVal =
                                    article.p_packing_quantity !== undefined && article.p_packing_quantity !== null
                                      ? String(article.p_packing_quantity)
                                      : article.p_packing_type?.name
                                      || (typeof article.p_packing_type === 'string' ? article.p_packing_type : '')
                                      || article.p_packing_quantity_uom
                                      || article.package
                                      || article.p_package
                                      || '';
                                  setValue(`items.${index}.articleNo` as any, String(article.id), { shouldValidate: true });
                                  setValue(`items.${index}.uom` as any, article.p_uom?.uom_name || article.p_uom?.name || (typeof article.p_uom === 'string' ? article.p_uom : '') || article.p_packing_quantity_uom || '');
                                  setValue(`items.${index}.package` as any, pkgVal);
                                  setValue(`items.${index}.description` as any, article.p_description || article.p_name || '');
                                }
                              }}
                              placeholder="Search product / article..."
                            />
                            {errors.items?.[index]?.articleNo && (
                              <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>
                            )}
                          </>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className={cn(
                            "h-[38px] text-center text-xs font-semibold shadow-none rounded-lg",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                              : "bg-slate-50/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                          )}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter UOM" : "Auto"}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                        />
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <Input
                          {...register(`items.${index}.package`)}
                          className={cn(
                            "h-[38px] text-center text-xs font-semibold shadow-none rounded-lg",
                            (watch(`items.${index}.productType`) || 'regular') === 'non_product'
                              ? "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                              : "bg-slate-50/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-not-allowed"
                          )}
                          placeholder={(watch(`items.${index}.productType`) || 'regular') === 'non_product' ? "Enter Package" : "Auto"}
                          readOnly={(watch(`items.${index}.productType`) || 'regular') !== 'non_product'}
                        />
                      </TableCell>
                      <TableCell className="px-3 py-2">
                        <Input
                          {...register(`items.${index}.description`)}
                          className="h-[38px] bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs shadow-none rounded-lg text-slate-800 dark:text-slate-200"
                          placeholder="Optional specifications..."
                        />
                      </TableCell>
                      <TableCell className="px-3 py-2">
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
                          className={cn(
                            "h-[38px] text-right bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs font-mono font-bold shadow-none rounded-lg pr-3",
                            errors.items?.[index]?.quantity && "border-rose-500 focus-visible:ring-rose-500"
                          )}
                          placeholder="0.00"
                        />
                        {errors.items?.[index]?.quantity && (
                          <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-center px-3 py-2">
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
                              : "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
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

            {/* Empty Items Fallback */}
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-12 text-slate-400 bg-slate-50/50 dark:bg-slate-800/30">
                <Package className="h-10 w-10 mb-3 text-slate-300 dark:text-slate-600" />
                <p className="font-semibold text-sm text-slate-700 dark:text-slate-300">No line items added</p>
                <p className="text-xs text-slate-400 mt-1 mb-4">Click below to add requested articles.</p>
                <Button
                  type="button"
                  size="sm"
                  className="gap-1.5 h-8 text-white px-4 text-xs font-bold rounded-lg uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: primaryColor }}
                  onClick={handleAddItem}
                >
                  <Plus className="h-3.5 w-3.5" /> Add First Item
                </Button>
              </div>
            )}

            {/* Table Footer with Summary & Inline Add */}
            {((errors.items as any)?.root?.message || (errors.items as any)?.message) && (
              <div className="px-4 py-2.5 bg-rose-50 dark:bg-rose-950/40 border-t border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <span>{(errors.items as any)?.root?.message || (errors.items as any)?.message}</span>
              </div>
            )}
            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canAddNewRow}
                onClick={handleAddItem}
                className={cn(
                  "gap-1.5 h-8 border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 w-full sm:w-auto",
                  !canAddNewRow
                    ? "opacity-50 cursor-not-allowed"
                    : "hover:border-slate-400 dark:hover:border-slate-600 cursor-pointer"
                )}
                title={!canAddNewRow ? "Please enter Product/Article and Quantity (> 0) before adding a new row" : "Add Another Item"}
              >
                <Plus className="h-3.5 w-3.5" /> Add Another Item
              </Button>

              <div className="flex items-center gap-4 justify-between sm:justify-end text-xs font-semibold">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span>Line items:</span>
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-800 dark:text-slate-200">
                    {fields.length}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-bold">Total Quantity:</span>
                  <span
                    className="px-2.5 py-0.5 rounded-md text-white font-mono font-bold shadow-sm"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {totalQuantity.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bottom Page Actions Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={handleResetForm}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Form
            </Button>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/trading/enquiry')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-4 shadow-sm transition-all active:scale-95"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSubmit(onSubmit, onInvalid)}
              disabled={isSubmitting}
              className="gap-2 h-9 px-6 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isSubmitting ? 'Saving...' : 'Save Enquiry'}
            </Button>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
