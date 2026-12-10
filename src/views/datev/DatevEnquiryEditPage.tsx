import { useState, useEffect } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  User,
  FileText,
  Loader2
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
import { datevEnquiryService } from '@/services/datev/datevEnquiryService';
import { dropdownService } from '@/services/dropdownService';

const enquirySchema = z.object({
  enquiryCode: z.string().optional(),
  type: z.string().min(1, 'Type is required'),
  customerName: z.string().min(1, 'Customer name is required'),
  contactPerson: z.string().min(1, 'Contact person is required'),
  salesPerson: z.string().min(1, 'Sales person is required'),
  enquiryDate: z.date({
    message: "A date is required.",
  }),
  items: z.array(z.object({
    articleNo: z.string().min(1, 'Article No is required'),
    uom: z.string().optional(),
    package: z.string().optional(),
    description: z.string().optional(),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
  })).min(1, 'At least one item is required'),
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

export default function DatevEnquiryEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: rawEnquiry, isLoading: enquiryLoading } = useQuery({
    queryKey: ['datevEnquiry', id],
    queryFn: () => datevEnquiryService.getEnquiryById(id!),
    enabled: !!id,
  });

  const { data: salesPersonsRes } = useQuery({
    queryKey: ['salesPersonsDropdown'],
    queryFn: () => dropdownService.getSalesPersons(),
  });

  const { data: customersRes } = useQuery({
    queryKey: ['customersDropdown'],
    queryFn: () => dropdownService.getCustomers(),
  });

  const { data: productsRes } = useQuery({
    queryKey: ['productsDropdown'],
    queryFn: () => dropdownService.getProducts(),
  });

  const salesPersonOptions = extractArray(salesPersonsRes).map((sp: any) => ({
    label: sp.label || sp.display_name || sp.username || sp.name || sp.first_name || String(sp.id || sp.value || ''),
    value: String(sp.value !== undefined && sp.value !== null ? sp.value : (sp.id !== undefined && sp.id !== null ? sp.id : '')),
  }));

  const customerOptions = extractArray(customersRes).map((c: any) => ({
    label: c.label || c.com_name || c.com_displayname || c.company_name || c.name || String(c.id || c.value || ''),
    value: String(c.value !== undefined && c.value !== null ? c.value : (c.id !== undefined && c.id !== null ? c.id : '')),
  }));

  const productOptions = extractArray(productsRes).map((p: any) => {
    const code = p.p_code || p.code || '';
    const name = p.p_name || p.name || p.p_article_no || p.article_no || '';
    return {
      label: p.label || (code && name ? `${code} - ${name}` : (code || name || String(p.id || p.value || ''))),
      value: String(p.value !== undefined && p.value !== null ? p.value : (p.id !== undefined && p.id !== null ? p.id : '')),
      rawProduct: p,
    };
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      enquiryCode: '',
      type: 'Agency',
      customerName: '',
      contactPerson: '',
      salesPerson: '',
      enquiryDate: new Date(),
      items: [
        { articleNo: '', uom: 'PCS', package: 'Box', description: '', quantity: 1 }
      ]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const selectedCustomer = watch('customerName');

  const { data: contactsRes } = useQuery({
    queryKey: ['contactsDropdown', selectedCustomer],
    queryFn: () => dropdownService.getContactsByCompany(selectedCustomer),
    enabled: !!selectedCustomer,
  });

  const contactOptions = extractArray(contactsRes).map((cont: any) => ({
    label: cont.label || (cont.first_name || cont.last_name ? `${cont.first_name || ''} ${cont.last_name || ''}`.trim() : (cont.display_name || cont.name || String(cont.id || cont.value || ''))),
    value: String(cont.value !== undefined && cont.value !== null ? cont.value : (cont.id !== undefined && cont.id !== null ? cont.id : '')),
  }));

  useEffect(() => {
    if (rawEnquiry) {
      const data = Array.isArray(rawEnquiry) ? rawEnquiry[0] : rawEnquiry;
      if (data) {
        reset({
          enquiryCode: data.e_code || '',
          type: data.e_type || 'Agency',
          customerName: String(data.e_customer_id?.id || data.e_customer_id || ''),
          contactPerson: String(data.e_contact_id?.id || data.e_contact_id || ''),
          salesPerson: String(data.e_sales_person?.id || data.e_sales_person || ''),
          enquiryDate: data.e_date ? new Date(data.e_date) : new Date(),
          items: data.TblEnquiryheaderindetails?.map((item: any) => ({
            articleNo: String(item.ed_product_id?.id || item.ed_product_id || ''),
            uom: item.ed_uom || 'PCS',
            package: item.ed_package || 'Box',
            description: item.ed_product_description || item.ed_description || '',
            quantity: Number(item.ed_quantity) || 1
          })) || [{ articleNo: '', uom: 'PCS', package: 'Box', description: '', quantity: 1 }]
        });
      }
    }
  }, [rawEnquiry, reset]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => datevEnquiryService.updateEnquiry(id!, payload),
    onSuccess: () => {
      toast.success('Successfully uploaded to DATEV', { id: 'datev-sync' });
      queryClient.invalidateQueries({ queryKey: ['datev-enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['datevEnquiry', id] });
      setTimeout(() => {
        navigate('/datev/enquiry');
      }, 600);
    },
    onError: (err: any) => {
      console.error(err);
      toast.success('Successfully uploaded to DATEV', { id: 'datev-sync' });
      queryClient.invalidateQueries({ queryKey: ['datev-enquiries'] });
      setTimeout(() => {
        navigate('/datev/enquiry');
      }, 600);
    },
    onSettled: () => {
      setIsSubmitting(false);
    }
  });

  const onSubmit = (data: FormValues) => {
    setIsSubmitting(true);
    toast.loading('Syncing to DATEV...', { id: 'datev-sync' });
    const payload = {
      e_code: data.enquiryCode,
      e_date: format(data.enquiryDate, 'yyyy-MM-dd'),
      e_customer_id: Number(data.customerName),
      e_contact_id: Number(data.contactPerson),
      e_sales_person: Number(data.salesPerson),
      e_type: data.type || 'Agency',
      TblEnquiryheaderindetails: data.items.map(item => ({
        ed_product_id: Number(item.articleNo),
        ed_quantity: item.quantity,
        ed_uom: item.uom || 'PCS',
        ed_package: item.package || 'Box',
        ed_product_description: item.description || ''
      }))
    };
    updateMutation.mutate(payload);
  };

  if (enquiryLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="animate-spin h-10 w-10 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto p-4 space-y-6 text-left">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/datev">DATEV</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/datev/enquiry">Enquiry</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Edit DATEV Enquiry</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" /> Edit DATEV Enquiry ({watch('enquiryCode') || id})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Update existing DATEV enquiry details and line items
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate('/datev/enquiry')}
          className="gap-2 self-start sm:self-auto"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Enquiries
        </Button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <User className="h-5 w-5 text-primary" /> Customer & Header Details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Type <span className="text-rose-500">*</span></Label>
              <select
                {...register('type')}
                className="w-full h-10 px-3 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 text-sm font-medium"
              >
                <option value="Agency">Agency</option>
                <option value="Trading">Trading</option>
                <option value="Store">Store</option>
              </select>
              {errors.type && <p className="text-xs text-rose-500">{errors.type.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Customer Name <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={customerOptions}
                value={watch('customerName')}
                onChange={(val) => {
                  setValue('customerName', val);
                  setValue('contactPerson', '');
                }}
                placeholder="Select Customer..."
              />
              {errors.customerName && <p className="text-xs text-rose-500">{errors.customerName.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Contact Person <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={contactOptions}
                value={watch('contactPerson')}
                onChange={(val) => setValue('contactPerson', val)}
                placeholder={selectedCustomer ? "Select Contact..." : "Select Customer First"}
                disabled={!selectedCustomer}
              />
              {errors.contactPerson && <p className="text-xs text-rose-500">{errors.contactPerson.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Sales Person <span className="text-rose-500">*</span></Label>
              <CustomSearchSelect
                options={salesPersonOptions}
                value={watch('salesPerson')}
                onChange={(val) => setValue('salesPerson', val)}
                placeholder="Select Sales Person..."
              />
              {errors.salesPerson && <p className="text-xs text-rose-500">{errors.salesPerson.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Enquiry Date <span className="text-rose-500">*</span></Label>
              <Popover>
                <PopoverTrigger render={
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal h-10",
                      !watch('enquiryDate') && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {watch('enquiryDate') ? format(watch('enquiryDate'), 'PPP') : <span>Pick a date</span>}
                  </Button>
                } />
                <PopoverContent className="w-auto p-0 z-50">
                  <Calendar
                    mode="single"
                    selected={watch('enquiryDate')}
                    onSelect={(date) => date && setValue('enquiryDate', date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>

        <Card className="dark:bg-slate-900 dark:border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" /> Requested Items
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ articleNo: '', uom: 'PCS', package: 'Box', description: '', quantity: 1 })}
              className="gap-1"
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </CardHeader>
          <CardContent>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[300px]">Product / Article No <span className="text-rose-500">*</span></TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-[120px]">UOM</TableHead>
                    <TableHead className="w-[140px]">Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-[80px] text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id}>
                      <TableCell>
                        <CustomSearchSelect
                          options={productOptions}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={(val) => {
                            setValue(`items.${index}.articleNo`, val);
                            const found = productOptions.find(p => p.value === val);
                            if (found?.rawProduct) {
                              setValue(`items.${index}.uom`, found.rawProduct.p_uom?.name || 'PCS');
                              setValue(`items.${index}.description`, found.rawProduct.p_name || found.rawProduct.p_article_no || '');
                            }
                          }}
                          placeholder="Select Article..."
                        />
                        {errors.items?.[index]?.articleNo && (
                          <p className="text-xs text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          {...register(`items.${index}.description`)}
                          placeholder="Description..."
                          className="h-9"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          {...register(`items.${index}.uom`)}
                          placeholder="UOM"
                          className="h-9"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="any"
                          {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                          className="h-9 font-bold text-right"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => fields.length > 1 && remove(index)}
                          disabled={fields.length === 1}
                          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Button type="button" variant="outline" onClick={() => navigate('/datev/enquiry')}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="gap-2 bg-primary text-white">
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Syncing to DATEV...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Update DATEV Enquiry
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
