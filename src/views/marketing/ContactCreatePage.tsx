import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  ArrowLeft,
  Phone,
  Mail,
  Save,
  Briefcase,
  Printer,
  Smartphone,
  FileText,
  Info,
  UserCheck,
  Layers,
  RotateCcw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { companyMasterService } from '@/services/config/companyMasterService';
import { dropdownService } from '@/services/dropdownService';

const contactFormSchema = z.object({
  title: z.string().default('Mr.'),
  first_name: z.string().min(1, 'First Name is required'),
  last_name: z.string().min(1, 'Last Name is required'),
  job_title: z.string().min(1, 'Job Title is required'),
  company: z.string().min(1, 'Company / Account is required'),
  email: z.string().email('Invalid email address').min(1, 'Email Address is required'),
  phone: z.string().optional(),
  mobile: z.string().optional(),
  fax: z.string().optional(),
  remarks: z.string().optional(),
});

type FormValues = z.infer<typeof contactFormSchema>;

export default function ContactCreatePage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();

  const isEditMode = !!id;
  const [loading, setLoading] = useState(false);
  const [companiesList, setCompaniesList] = useState<any[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    resolver: zodResolver(contactFormSchema) as any,
    defaultValues: {
      title: 'Mr.',
      first_name: '',
      last_name: '',
      job_title: '',
      company: '',
      email: '',
      phone: '',
      mobile: '',
      fax: '',
      remarks: '',
    }
  });

  const watchedTitle = watch('title');
  const watchedCompany = watch('company');

  // Optimized concurrent data loading with AbortController & Promise.all
  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const loadFormData = async () => {
      setLoading(true);
      try {
        const fetchTasks: Promise<any>[] = [
          dropdownService.getCompanies()
        ];

        if (isEditMode && id) {
          fetchTasks.push(companyMasterService.getContactById(id, controller.signal));
        }

        const [companiesRes, contactRes] = await Promise.all(fetchTasks);

        if (!isMounted) return;

        // Populate companies list
        const list = Array.isArray(companiesRes)
          ? companiesRes
          : (Array.isArray(companiesRes?.data)
            ? companiesRes.data
            : (companiesRes?.results || []));
        setCompaniesList(list);

        // Populate contact form fields if in Edit mode
        if (isEditMode && contactRes) {
          const rawData = contactRes?.data?.id
            ? contactRes.data
            : (contactRes?.id
              ? contactRes
              : (Array.isArray(contactRes) ? contactRes[0] : (contactRes?.results?.[0] || contactRes?.data || contactRes)));

          if (rawData) {
            let titleVal = rawData.title || 'Mr.';
            if (titleVal === '0') titleVal = 'Mr.';
            else if (titleVal === '1') titleVal = 'Ms.';
            else if (titleVal === '2') titleVal = 'Mrs.';
            else if (titleVal === '3') titleVal = 'Dr.';

            const compId = String(
              typeof rawData.com === 'object' && rawData.com !== null
                ? rawData.com.id
                : (rawData.com || rawData.company_id || '')
            );

            reset({
              title: titleVal,
              first_name: rawData.first_name || '',
              last_name: rawData.last_name || '',
              job_title: rawData.job_title || '',
              company: compId,
              email: rawData.email || '',
              phone: rawData.phone || '',
              mobile: rawData.mobile || '',
              fax: rawData.fax || '',
              remarks: rawData.remarks || '',
            });
          }
        }
      } catch (err: any) {
        if (!isMounted || err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load contact form data:', err);
        toast.error('Failed to load contact information');
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadFormData();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [isEditMode, id, reset]);

  // Format companies for CustomSearchSelect
  const companyOptions = useMemo(() => {
    return companiesList.map((comp) => {
      const name = comp.com_displayname || comp.com_name || `Company #${comp.id}`;
      return {
        label: name,
        value: String(comp.id),
      };
    });
  }, [companiesList]);

  // Form Reset
  const handleResetForm = () => {
    reset({
      title: 'Mr.',
      first_name: '',
      last_name: '',
      job_title: '',
      company: '',
      email: '',
      phone: '',
      mobile: '',
      fax: '',
      remarks: '',
    });
    toast.info('Form reset to default values');
  };

  // Form Submit Handler integrated with TblMasterCompanycontacts
  const onSubmit = async (data: FormValues) => {
    const payload = {
      ...(isEditMode && id ? { id: Number(id) } : {}),
      title: data.title || 'Mr.',
      first_name: data.first_name.trim(),
      last_name: data.last_name.trim(),
      job_title: data.job_title.trim(),
      phone: data.phone?.trim() || '',
      mobile: data.mobile?.trim() || '',
      fax: data.fax?.trim() || '',
      email: data.email.trim(),
      remarks: data.remarks?.trim() || '',
      deleted: false,
      com: Number(data.company),
    };

    try {
      if (isEditMode) {
        await companyMasterService.updateContact(payload);
        toast.success('Contact updated successfully!');
      } else {
        await companyMasterService.createContact(payload);
        toast.success('Contact created successfully!');
      }
      navigate('/marketing/contacts');
    } catch (err) {
      console.error('Failed to save contact:', err);
      toast.error('Failed to save contact information.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-[1600px] mx-auto p-3 lg:p-5 space-y-4 text-left pb-20"
    >
      {/* Breadcrumb Navigation - Agency Enquiry Style */}
      <Breadcrumb>
        <BreadcrumbList className="dark:text-slate-400 text-xs">
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/marketing/contacts">Marketing</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<NavLink to="/marketing/contacts">Contacts</NavLink>} />
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="dark:text-slate-300 font-medium">
              {isEditMode ? `Edit Contact #${id}` : 'Create Contact'}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      {/* Top Header Card - Agency Enquiry Style */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {isEditMode ? 'Edit Contact Details' : 'Create Contact'}
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  {isEditMode ? `Contact #${id}` : 'Master Directory'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isEditMode
                  ? 'Update contact details, job title, and company affiliations.'
                  : 'Record new business contact and link with master company account.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/marketing/contacts')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold rounded-lg uppercase tracking-wider px-3.5 shadow-sm transition-all active:scale-95"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>

            {!isEditMode && (
              <Button
                type="button"
                variant="outline"
                onClick={handleResetForm}
                className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold rounded-lg uppercase tracking-wider px-3 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
            )}

            <Button
              type="button"
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="gap-2 h-9 px-5 shrink-0 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {isSubmitting ? 'Saving...' : isEditMode ? 'Update Contact' : 'Save Contact'}
            </Button>
          </div>
        </div>
      </div>

      {/* Main Form Content */}
      {loading ? (
        <Card className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl p-16 text-center shadow-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="h-7 w-7 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
            <span className="text-sm font-semibold text-slate-500">Loading contact details...</span>
          </div>
        </Card>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 text-left">
          {/* Main Card with Agency Enquiry Design Language */}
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
              {/* Sub-section 1: Identity & Organization Link */}
              <div>
                <div className="flex items-center gap-2 mb-3.5">
                  <Layers className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Identity & Company Details
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  {/* Title */}
                  <div className="space-y-1.5 sm:col-span-1">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Title <span className="text-rose-500">*</span>
                    </Label>
                    <Select
                      value={watchedTitle || 'Mr.'}
                      onValueChange={(val) => setValue('title', val || 'Mr.')}
                    >
                      <SelectTrigger className="h-[38px] bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs font-semibold rounded-lg shadow-none">
                        <SelectValue placeholder="Title" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Mr.">Mr.</SelectItem>
                        <SelectItem value="Ms.">Ms.</SelectItem>
                        <SelectItem value="Mrs.">Mrs.</SelectItem>
                        <SelectItem value="Dr.">Dr.</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* First Name */}
                  <div className="space-y-1.5 sm:col-span-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      First Name <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      {...register('first_name')}
                      placeholder="e.g. John"
                      className={`h-[38px] bg-white dark:bg-slate-800 text-xs rounded-lg shadow-none ${errors.first_name ? 'border-rose-500' : 'border-slate-300 dark:border-slate-700'}`}
                    />
                    {errors.first_name && (
                      <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.first_name.message}</p>
                    )}
                  </div>

                  {/* Last Name */}
                  <div className="space-y-1.5 sm:col-span-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Last Name <span className="text-rose-500">*</span>
                    </Label>
                    <Input
                      {...register('last_name')}
                      placeholder="e.g. Smith"
                      className={`h-[38px] bg-white dark:bg-slate-800 text-xs rounded-lg shadow-none ${errors.last_name ? 'border-rose-500' : 'border-slate-300 dark:border-slate-700'}`}
                    />
                    {errors.last_name && (
                      <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.last_name.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {/* Job Title */}
                  <div className="space-y-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Job Title <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        {...register('job_title')}
                        placeholder="e.g. Procurement Director"
                        className={`h-[38px] pl-9 bg-white dark:bg-slate-800 text-xs rounded-lg shadow-none ${errors.job_title ? 'border-rose-500' : 'border-slate-300 dark:border-slate-700'}`}
                      />
                    </div>
                    {errors.job_title && (
                      <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.job_title.message}</p>
                    )}
                  </div>

                  {/* Company / Account via Dropdown API */}
                  <div className="space-y-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Company / Account <span className="text-rose-500">*</span>
                    </Label>
                    <CustomSearchSelect
                      options={companyOptions}
                      value={watchedCompany}
                      onChange={(val) => setValue('company', val, { shouldValidate: true })}
                      placeholder="Search or Select Company..."
                      className={errors.company ? 'border-rose-500' : ''}
                    />
                    {errors.company && (
                      <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.company.message}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Sub-section 2: Communication Directory */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 mb-3.5 mt-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Communication Directory
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Email */}
                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Email Address <span className="text-rose-500">*</span>
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        {...register('email')}
                        type="email"
                        placeholder="john.smith@company.com"
                        className={`h-[38px] pl-9 bg-white dark:bg-slate-800 text-xs rounded-lg shadow-none ${errors.email ? 'border-rose-500' : 'border-slate-300 dark:border-slate-700'}`}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-[10px] text-rose-500 font-bold mt-1">{errors.email.message}</p>
                    )}
                  </div>

                  {/* Mobile */}
                  <div className="space-y-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Mobile Number
                    </Label>
                    <div className="relative">
                      <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        {...register('mobile')}
                        placeholder="+31 6 1234 5678"
                        className="h-[38px] pl-9 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs rounded-lg shadow-none font-mono"
                      />
                    </div>
                  </div>

                  {/* Office Phone */}
                  <div className="space-y-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Direct Landline / Phone
                    </Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        {...register('phone')}
                        placeholder="+31 20 555 1234"
                        className="h-[38px] pl-9 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs rounded-lg shadow-none font-mono"
                      />
                    </div>
                  </div>

                  {/* Fax */}
                  <div className="space-y-1.5">
                    <Label className="text-[12px] font-bold text-slate-700 dark:text-slate-300">
                      Fax Number
                    </Label>
                    <div className="relative">
                      <Printer className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        {...register('fax')}
                        placeholder="Enter fax number"
                        className="h-[38px] pl-9 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs rounded-lg shadow-none font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Sub-section 3: Remarks & Notes */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 mb-3 mt-2">
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Additional Notes & Remarks
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Textarea
                    {...register('remarks')}
                    placeholder="Enter any additional contact notes, special communication preferences, or background remarks..."
                    rows={3}
                    className="bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-xs rounded-lg shadow-none resize-none"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bottom Action Footer */}
          <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/marketing/contacts')}
              className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg uppercase tracking-wider px-4"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Cancel
            </Button>

            <div className="flex items-center gap-2.5">
              {!isEditMode && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetForm}
                  className="gap-1.5 h-9 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold rounded-lg uppercase tracking-wider px-4"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Form
                </Button>
              )}

              <Button
                type="submit"
                disabled={isSubmitting}
                className="gap-2 h-9 px-6 text-white text-xs font-bold rounded-lg uppercase tracking-wider shadow-sm transition-all active:scale-95 flex items-center"
                style={{ backgroundColor: primaryColor }}
              >
                {isSubmitting ? (
                  <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {isSubmitting ? 'Saving...' : isEditMode ? 'Update Contact' : 'Save Contact'}
              </Button>
            </div>
          </div>
        </form>
      )}
    </motion.div>
  );
}
