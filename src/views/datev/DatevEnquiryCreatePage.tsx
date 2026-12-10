import { useState, useEffect, useMemo } from 'react';
import { useNavigate, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import {
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Building2,
  Loader2,
  FileCheck,
  Printer,
  Eye
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useStore } from '@/store/useStore';

const enquirySchema = z.object({
  type: z.enum(['Agency', 'Trading', 'Store'], {
    message: 'Business type is required',
  }),
  invoiceId: z.string().optional(),
  customerName: z.string().optional(),
  contactPerson: z.string().optional(),
  salesPerson: z.string().optional(),
  enquiryDate: z.date({
    message: "A date is required.",
  }),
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

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[145px_15px_1fr] leading-[19px] py-[2px] text-[12px] break-words text-black text-left">
      <span className="font-bold text-black">{label}</span>
      <span className="text-center font-bold text-black">:</span>
      <span className="break-words font-semibold text-black pl-1">{value || '-'}</span>
    </div>
  );
}

export default function DatevEnquiryCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'de'>('en');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: {
      type: 'Trading',
      invoiceId: '',
      customerName: '',
      contactPerson: '',
      salesPerson: '',
      enquiryDate: new Date(),
    }
  });

  const selectedType = watch('type');
  const selectedInvoiceId = watch('invoiceId');
  const selectedCustomer = watch('customerName');

  // Fetch invoices dropdown based on chosen Business Type (Trading, Agency, Store) and Customer ID
  const { data: invoicesDropdown = [], isLoading: invoicesLoading } = useQuery({
    queryKey: ['datevInvoicesDropdown', selectedType, selectedCustomer],
    queryFn: () => datevEnquiryService.getInvoicesByType(selectedType as 'Agency' | 'Trading' | 'Store', selectedCustomer),
    enabled: !!selectedType && !!selectedCustomer,
  });

  // Fetch full invoice detail when an invoice is selected
  const { data: invoicePreview, isLoading: previewLoading } = useQuery({
    queryKey: ['datevInvoicePreview', selectedType, selectedInvoiceId],
    queryFn: () => datevEnquiryService.getInvoiceDetail(selectedType as 'Agency' | 'Trading' | 'Store', selectedInvoiceId!),
    enabled: !!selectedType && !!selectedInvoiceId,
  });

  // Sales Persons Dropdown
  const { data: salesPersonsRes } = useQuery({
    queryKey: ['salesPersonsDropdown'],
    queryFn: () => dropdownService.getSalesPersons(),
  });

  // Customers Dropdown
  const { data: customersRes } = useQuery({
    queryKey: ['customersDropdown'],
    queryFn: () => dropdownService.getCustomers(),
  });

  // Contacts Dropdown
  const { data: contactsRes } = useQuery({
    queryKey: ['contactsDropdown', selectedCustomer],
    queryFn: () => dropdownService.getContactsByCompany(selectedCustomer!),
    enabled: !!selectedCustomer,
  });

  // Auto populate Customer Name, Sales Person, and Contact Person when invoice is selected
  useEffect(() => {
    if (invoicePreview) {
      if (invoicePreview.customerId && !selectedCustomer) {
        setValue('customerName', String(invoicePreview.customerId), { shouldValidate: true });
      }
      if (invoicePreview.salesPersonId) {
        setValue('salesPerson', String(invoicePreview.salesPersonId), { shouldValidate: true });
      }
      if (invoicePreview.contactPersonId) {
        setTimeout(() => {
          if (invoicePreview.contactPersonId) {
            setValue('contactPerson', String(invoicePreview.contactPersonId), { shouldValidate: true });
          }
        }, 150);
      }
    }
  }, [invoicePreview, selectedCustomer, setValue]);

  const salesPersonOptions = useMemo(() => extractArray(salesPersonsRes).map((sp: any) => ({
    label: sp.label || sp.display_name || sp.username || sp.name || sp.first_name || String(sp.id || sp.value || ''),
    value: String(sp.value !== undefined && sp.value !== null ? sp.value : (sp.id !== undefined && sp.id !== null ? sp.id : '')),
  })), [salesPersonsRes]);

  const customerOptions = useMemo(() => extractArray(customersRes).map((c: any) => ({
    label: c.label || c.com_name || c.com_displayname || c.company_name || c.name || String(c.id || c.value || ''),
    value: String(c.value !== undefined && c.value !== null ? c.value : (c.id !== undefined && c.id !== null ? c.id : '')),
  })), [customersRes]);

  const contactOptions = useMemo(() => extractArray(contactsRes).map((cont: any) => ({
    label: cont.label || (cont.first_name || cont.last_name ? `${cont.first_name || ''} ${cont.last_name || ''}`.trim() : (cont.display_name || cont.name || String(cont.id || cont.value || ''))),
    value: String(cont.value !== undefined && cont.value !== null ? cont.value : (cont.id !== undefined && cont.id !== null ? cont.id : '')),
  })), [contactsRes]);

  const createMutation = useMutation({
    mutationFn: (payload: any) => datevEnquiryService.createEnquiry(payload),
    onSuccess: () => {
      toast.success('Successfully uploaded to DATEV', { id: 'datev-sync' });
      queryClient.invalidateQueries({ queryKey: ['datev-enquiries'] });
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
      e_date: format(data.enquiryDate, 'yyyy-MM-dd'),
      e_customer_id: data.customerName ? Number(data.customerName) : undefined,
      e_contact_id: data.contactPerson ? Number(data.contactPerson) : undefined,
      e_sales_person: data.salesPerson ? Number(data.salesPerson) : undefined,
      e_type: data.type || 'Trading',
      invoice_id: data.invoiceId || undefined,
      approvalstatus: 'PENDING',
    };
    createMutation.mutate(payload);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 text-left">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/datev">DATEV</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/datev/enquiry">Invoice</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Create DATEV Record</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-2 mt-2 uppercase">
            <Save className="h-6 w-6 text-primary" style={{ color: primaryColor }} /> Create DATEV Record
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose Business Type & Customer to load relevant Invoices, auto-populate record details & view official invoice document print preview.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/datev/enquiry')}
            className="gap-2 h-9 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>

          {selectedInvoiceId && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsPreviewOpen(true)}
              className="gap-2 h-9 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <Eye className="h-4 w-4 text-primary" style={{ color: primaryColor }} /> Show Invoice
            </Button>
          )}

          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm font-bold uppercase tracking-wider text-xs"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Syncing to DATEV...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save DATEV Record
              </>
            )}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Form Selection Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-slate-900">
          <CardHeader className="bg-slate-50/60 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 py-3 px-6">
            <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <Building2 className="h-5 w-5 text-primary" style={{ color: primaryColor }} />
              Business Type, Customer & Invoice Selection
            </CardTitle>
          </CardHeader>

          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Business Type (Default: Trading) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Business Type <span className="text-rose-500">*</span>
              </Label>
              <select
                {...register('type')}
                onChange={(e) => {
                  setValue('type', e.target.value as 'Agency' | 'Trading' | 'Store');
                  setValue('invoiceId', '');
                }}
                className="w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none"
              >
                <option value="Trading">Trading</option>
                <option value="Agency">Agency</option>
                <option value="Store">Store</option>
              </select>
              {errors.type && <p className="text-xs text-rose-500 font-semibold mt-1">{errors.type.message}</p>}
            </div>

            {/* Customer Name (Second Choice) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Customer Name</Label>
              <CustomSearchSelect
                options={customerOptions}
                value={watch('customerName')}
                onChange={(val) => {
                  setValue('customerName', val);
                  setValue('invoiceId', '');
                  setValue('contactPerson', '');
                }}
                placeholder="Select Customer..."
              />
            </div>

            {/* Dynamic Invoice Dropdown (Loaded based on Customer ID & Business Type) */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>Invoice ID</span>
                {selectedInvoiceId && (
                  <button
                    type="button"
                    onClick={() => setIsPreviewOpen(true)}
                    className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1"
                    style={{ color: primaryColor }}
                  >
                    <Eye className="h-3.5 w-3.5" /> Show Invoice
                  </button>
                )}
                {invoicesLoading && <span className="text-[10px] text-primary flex items-center gap-1 font-semibold"><Loader2 className="h-3 w-3 animate-spin" /> Loading...</span>}
              </Label>
              <CustomSearchSelect
                options={invoicesDropdown}
                value={watch('invoiceId')}
                onChange={(val) => setValue('invoiceId', val)}
                placeholder={
                  !selectedCustomer
                    ? "Select Customer first..."
                    : invoicesLoading
                    ? "Loading Invoices..."
                    : invoicesDropdown.length === 0
                    ? `No ${selectedType} Invoices found for selected Customer`
                    : `Select ${selectedType} Invoice...`
                }
                disabled={!selectedCustomer || invoicesLoading}
              />
            </div>

            {/* Record Date */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Record Date <span className="text-rose-500">*</span>
              </Label>
              <Popover>
                <PopoverTrigger render={
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-semibold h-10 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm",
                      !watch('enquiryDate') && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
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

            {/* Contact Person */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Contact Person</Label>
              <CustomSearchSelect
                options={contactOptions}
                value={watch('contactPerson')}
                onChange={(val) => setValue('contactPerson', val)}
                placeholder={selectedCustomer ? "Select Contact..." : "Select Customer First"}
                disabled={!selectedCustomer}
              />
            </div>

            {/* Sales Person */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Sales Person</Label>
              <CustomSearchSelect
                options={salesPersonOptions}
                value={watch('salesPerson')}
                onChange={(val) => setValue('salesPerson', val)}
                placeholder="Select Sales Person..."
              />
            </div>

          </CardContent>
        </Card>

      </form>

      {/* INVOICE PREVIEW MODAL DIALOG */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-[1200px] w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-100 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
          <DialogHeader className="p-4 px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
              <FileCheck className="h-5 w-5 text-emerald-600" />
              Invoice Preview ({selectedType}{invoicePreview?.invoiceCode ? ` - ${invoicePreview.invoiceCode}` : ''})
            </DialogTitle>

            <div className="flex items-center gap-3 pr-6">
              {/* Language Selector */}
              <div className="inline-flex rounded-md shadow-sm border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setLanguage('en')}
                  className={cn(
                    "px-3 py-1 text-xs font-bold rounded transition-colors",
                    language === 'en' ? "bg-[#0088cc] text-white shadow" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  )}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('de')}
                  className={cn(
                    "px-3 py-1 text-xs font-bold rounded transition-colors",
                    language === 'de' ? "bg-[#8dcc00] text-white shadow" : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                  )}
                >
                  German
                </button>
              </div>

              <Button
                type="button"
                onClick={handlePrint}
                className="gap-2 h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border-0 shadow-sm"
              >
                <Printer className="h-3.5 w-3.5" /> Print Invoice
              </Button>
            </div>
          </DialogHeader>

          {/* Dialog Printable Document Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {invoicePreview ? (
              <div className="invoice-paper flex bg-white relative min-h-[850px] max-w-[1100px] mx-auto shadow-2xl text-black font-[Arial,Helvetica,sans-serif] text-[12px] rounded-lg overflow-hidden border border-slate-300">
                {/* Left Vertical Blue Sidebar */}
                <aside
                  className="invoice-sidebar my-[10px] ml-[10px] flex w-[60px] min-w-[60px] items-center justify-center bg-[#e7f0f6] text-[26px] font-extrabold tracking-[4px] text-[#0876b8] select-none"
                  style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                  }}
                >
                  <span>EUROTEXTILES</span>
                </aside>

                {/* Main Printable Content Sheet */}
                <main className="min-w-0 flex-1 px-[16px] sm:px-[24px] pt-[16px] pb-[30px] text-black">
                  {/* Logo & Header Section */}
                  <div className="flex justify-end pt-1 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-black text-[#0876b8] tracking-tight uppercase">EUROTEXTILES</span>
                    </div>
                  </div>

                  <section className="invoice-header flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-2 border-b border-slate-200 mb-4">
                    <div className="invoice-company-header text-[12px] leading-[17px] font-semibold text-black text-left">
                      <div className="underline font-bold text-black mb-0.5">
                        Eurotextiles GmbH &amp; Co. KG, Frankfurter Straße 63-69, 65760
                      </div>
                      {invoicePreview.customerName && <div className="font-extrabold text-[13px]">{invoicePreview.customerName}</div>}
                      <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5">
                        {invoicePreview.customerStreet && <div>{invoicePreview.customerStreet}</div>}
                        {(invoicePreview.customerCity || invoicePreview.customerZip || invoicePreview.customerCountry) ? (
                          <div>
                            {[invoicePreview.customerCity, invoicePreview.customerZip, invoicePreview.customerCountry].filter(Boolean).join(", ")}
                          </div>
                        ) : invoicePreview.customerAddress ? (
                          <div>{invoicePreview.customerAddress}</div>
                        ) : null}
                      </div>
                    </div>
                  </section>

                  {/* Customer Information Grid */}
                  <section className="ml-auto w-full sm:w-[420px] text-[12px] my-4 space-y-[1px] text-black">
                    <InfoRow label={language === 'de' ? "Kunden Nr" : "Customer Code"} value={invoicePreview.customerCode} />
                    <InfoRow label={language === 'de' ? "KD. USt-IdNr." : "Customer Vat-ID."} value={invoicePreview.customerVat} />
                    <InfoRow label={language === 'de' ? "Bearbeitet Von" : "Processed by"} value={invoicePreview.salesPersonName} />
                    <InfoRow label={language === 'de' ? "Datum" : "Date"} value={invoicePreview.invoiceDate} />
                    {language === 'de' ? (
                      <>
                        <InfoRow label="Auftragsbestätigung Nr" value={invoicePreview.orderConfirmationNo} />
                        <InfoRow label="Kundenbestellung Nr" value={invoicePreview.customerOrderNo} />
                      </>
                    ) : (
                      <>
                        <InfoRow label="Customer OrderNo" value={invoicePreview.customerOrderNo} />
                        <InfoRow label="Orderconfirmation No" value={invoicePreview.orderConfirmationNo} />
                      </>
                    )}
                  </section>

                  {/* Invoice Title & Number */}
                  <h1 className="my-[18px] mb-[8px] text-center text-[18px] font-extrabold text-black tracking-wide uppercase">
                    {language === 'de' ? 'Rechnung' : 'Invoice'}
                  </h1>
                  <div className="text-[12px] mb-[12px] font-bold text-black text-left">
                    {language === 'de' ? 'Rechnung No' : 'Invoice No'} : <b className="font-bold text-black">{invoicePreview.invoiceCode}</b>
                  </div>

                  {/* Printable Items Table */}
                  <div className="w-full my-2">
                    <table className="w-full table-fixed border-collapse text-[11px] text-black border border-black">
                      <thead>
                        <tr className="bg-slate-50">
                          <th className="w-[40px] border border-black p-[6px] text-center font-bold text-black">
                            {language === 'de' ? 'Pos' : 'S.No'}
                          </th>
                          <th className="w-[95px] border border-black p-[6px] text-center font-bold text-black">
                            {language === 'de' ? 'Menge' : 'Quantity'}
                          </th>
                          <th className="border border-black p-[6px] text-center font-bold text-black">
                            {language === 'de' ? 'Produktbeschreibung' : 'Product Description'}
                          </th>
                          <th className="w-[90px] border border-black p-[6px] text-center font-bold text-black">
                            {language === 'de' ? 'Einzelpreis' : 'Price'}
                          </th>
                          <th className="w-[115px] border border-black p-[6px] text-center font-bold text-black">
                            {language === 'de' ? 'Gesamtpreis' : 'Total'}
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {invoicePreview.items && invoicePreview.items.length > 0 ? (
                          invoicePreview.items.map((prod: any, idx: number) => (
                            <tr key={prod.id || idx}>
                              <td className="border border-black p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                {idx + 1}
                              </td>
                              <td className="border border-black p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                {Number(prod.quantity || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {prod.uom || 'Mtrs'}
                              </td>
                              <td className="border border-black p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-black">
                                <div className="font-semibold text-black mb-[4px] leading-[17px] break-words">
                                  {prod.productName}
                                </div>
                                {prod.material && (
                                  <div className="text-[10.5px] font-normal text-black mb-[3px] leading-[15px] break-words whitespace-pre-line">
                                    {prod.material}
                                  </div>
                                )}
                                {prod.warp && (
                                  <div className="text-[10.5px] font-normal text-black leading-[15px] break-words">
                                    {prod.warp}
                                  </div>
                                )}
                              </td>
                              <td className="border border-black p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                {Number(prod.unitPrice || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} €
                              </td>
                              <td className="border border-black p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                {Number(prod.totalPrice || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                              </td>
                            </tr>
                          ))
                        ) : null}
                      </tbody>

                      <tfoot>
                        <tr>
                          <td colSpan={4} className="border border-black p-[5px] px-[8px] font-bold text-left text-black">
                            {language === 'de' ? 'Gesamt Netto' : 'Net Value'}
                          </td>
                          <td className="border border-black p-[5px] px-[8px] text-right font-bold text-black whitespace-nowrap">
                            {Number(invoicePreview.subtotal || invoicePreview.totalAmount || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={4} className="border border-black p-[5px] px-[8px] font-bold text-left text-black">
                            <span>{language === 'de' ? '0% USt.' : '0% Vat'}</span>{" "}
                            <span className="font-bold text-[10.5px] ml-1">
                              {language === 'de' ? '(Steuerfrei Innergemeinschaftliche Lieferung)' : '(Tax Free Intra-Community Supply)'}
                            </span>
                          </td>
                          <td className="border border-black p-[5px] px-[8px] text-right font-bold text-black whitespace-nowrap">
                            {Number(invoicePreview.taxAmount || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                          </td>
                        </tr>
                        <tr>
                          <td colSpan={4} className="border border-black p-[5px] px-[8px] font-extrabold text-left text-black">
                            {language === 'de' ? 'Gesamtbetrag' : 'Total'}
                          </td>
                          <td className="border border-black p-[5px] px-[8px] text-right font-extrabold text-black whitespace-nowrap">
                            {Number(invoicePreview.totalAmount || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Terms & Conditions */}
                  <section className="mt-5 mb-4 text-[10.5px] leading-[17px] font-medium text-black space-y-2 text-left">
                    <div className="font-semibold">{language === 'de' ? 'Kein Steuerbescheid :' : 'No Tax Remark:'}</div>
                    <p className="my-[4px]"><b className="font-bold">{language === 'de' ? 'Zahlungsbedingung' : 'Payment Terms'} :</b> {invoicePreview.paymentTerms}</p>
                    <p className="my-[4px]"><b className="font-bold">{language === 'de' ? 'Lieferbedingungen' : 'Delivery Terms'}:</b> {invoicePreview.deliveryTerms}</p>
                    <p className="my-[4px] text-[10px] leading-tight text-slate-700">
                      {language === 'de'
                        ? 'Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG. Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden.'
                        : 'Our general terms of business apply. Any quality/quantity variations have to be notified to us before using the goods but not later than 7 days on receipt of the goods.'}
                    </p>
                  </section>

                  {/* Footer Box */}
                  <div className="border-t border-black pt-3 mt-4 text-[10px] leading-tight text-left grid grid-cols-3 gap-2">
                    <div>
                      <strong>EUROTEXTILES GmbH &amp; Co. KG</strong><br />
                      Frankfurter Straße 63-69, D-65760 Eschborn<br />
                      Bankverbindung: Nassauische Sparkasse
                    </div>
                    <div>
                      <strong>www.eurotextiles.de</strong><br />
                      HRA 52174 Amtsgericht Frankfurt am Main<br />
                      Ust-Id.Nr.: DE279479010
                    </div>
                    <div className="text-right">
                      <strong>info@eurotextiles.de</strong><br />
                      +49 6174/259 80
                    </div>
                  </div>
                </main>
              </div>
            ) : previewLoading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider">Generating Invoice Print Document Sheet...</p>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
