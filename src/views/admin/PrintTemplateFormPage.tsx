import { useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Save, Printer } from 'lucide-react';
import { useParams, NavLink, useNavigate } from 'react-router-dom';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbLink } from '@/components/ui/breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { printTemplateService, PrintTemplate } from '@/services/admin/printTemplateService';
import { lookupService } from '@/services/lookupService';
import { toast } from 'sonner';

const formSchema = z.object({
  templateCode: z.string().optional(),
  templateName: z.string().min(1, 'Template Name is required'),
  menuItem: z.string().min(1, 'Menu Item is required'),
  language: z.string().min(1, 'Language is required'),
  description: z.string().min(1, 'Description is required'),
  headerTemplate: z.string().optional(),
  footerTemplate: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

const languageOptions = [
  { value: 'English', label: 'English' },
  { value: 'German', label: 'German' },
  { value: 'Spanish', label: 'Spanish' },
  { value: 'French', label: 'French' },
];

export default function PrintTemplateFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      templateCode: '',
      templateName: '',
      menuItem: '',
      language: '',
      description: '',
      headerTemplate: '',
      footerTemplate: '',
    }
  });

  // Fetch lookup groups for template menu types
  const { data: lookupGroupsResponse } = useQuery({
    queryKey: ['templateMenuTypesLookup'],
    queryFn: () => lookupService.getGroups({ page: 1 }),
  });

  const menuOptions = useMemo(() => {
    const rawData = lookupGroupsResponse?.data?.data || lookupGroupsResponse?.data || lookupGroupsResponse || {};
    const results = Array.isArray(rawData) ? rawData : (rawData.results || []);
    
    const templateGroup = results.find((g: any) => 
      String(g.name).toLowerCase() === 'templates menu types' || 
      String(g.code).toLowerCase() === 'templates menu types'
    );

    if (templateGroup && Array.isArray(templateGroup.values) && templateGroup.values.length > 0) {
      return templateGroup.values
        .filter((val: any) => val.is_active !== false)
        .map((val: any) => ({
          value: val.value_display || val.code,
          label: val.value_display || val.code,
        }));
    }

    return [
      { value: 'Trading Customer Order', label: 'Trading Customer Order' },
      { value: 'Trading Supplier PO', label: 'Trading Supplier PO' },
      { value: 'Trading Shipment', label: 'Trading Shipment' },
      { value: 'Trading One-One Invoice', label: 'Trading One-One Invoice' },
      { value: 'Store Order', label: 'Store Order' },
      { value: 'Store PO', label: 'Store PO' },
      { value: 'Store One-Many Invoice', label: 'Store One-Many Invoice' },
    ];
  }, [lookupGroupsResponse]);

  // Fetch template data in edit mode
  const { data: templateDetails } = useQuery({
    queryKey: ['printTemplateDetails', id],
    queryFn: () => printTemplateService.getPrintTemplateById(id!),
    enabled: isEdit && !!id,
  });

  useEffect(() => {
    if (templateDetails) {
      reset({
        templateCode: templateDetails.template_code || '',
        templateName: templateDetails.template_name || '',
        menuItem: templateDetails.menu_type || '',
        language: templateDetails.language || '',
        description: templateDetails.description || '',
        headerTemplate: templateDetails.header_template || '',
        footerTemplate: templateDetails.footer_template || '',
      });
    }
  }, [templateDetails, reset]);

  const saveMutation = useMutation({
    mutationFn: (payload: PrintTemplate) => printTemplateService.savePrintTemplate(payload),
    onSuccess: () => {
      toast.success(isEdit ? 'Print template updated successfully' : 'Print template created successfully');
      queryClient.invalidateQueries({ queryKey: ['printTemplates'] });
      navigate('/admin/print-template');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to save print template');
    }
  });

  const onSubmit = (data: FormValues) => {
    const nowIso = new Date().toISOString();
    const storedUserId = localStorage.getItem('userId') || localStorage.getItem('user_id');
    const currentUserId = storedUserId ? parseInt(storedUserId, 10) : 1;

    const payload: PrintTemplate = {
      ...(isEdit ? { id: Number(id) } : {}),
      template_code: isEdit ? (data.templateCode || '') : '',
      template_name: data.templateName,
      menu_type: data.menuItem,
      language: data.language,
      description: data.description,
      header_template: data.headerTemplate || '',
      footer_template: data.footerTemplate || '',
      machine_name: 'WEB',
      ipaddress: '127.0.0.1',
      created_date: nowIso,
      last_updated_date: nowIso,
      deleted_date: null,
      deleted: false,
      com_key: '41127746108.',
      created_by: currentUserId,
      last_updated_by: currentUserId,
      deleted_by: null,
    };

    saveMutation.mutate(payload);
  };

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-20 p-2 bg-slate-50/30 dark:bg-slate-950 min-h-screen">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between mb-2">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/admin/print-template">Admin</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage className="dark:text-slate-300">{isEdit ? 'Edit' : 'Create'} Print Template</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-white flex items-center gap-2 mt-2">
            <Printer className="h-6 w-6 text-indigo-600 dark:text-indigo-400" /> {isEdit ? 'Edit' : 'Create'} Print Template
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/admin/print-template')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:bg-slate-900 dark:hover:bg-slate-800 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Templates
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={saveMutation.isPending}
            className="gap-2 h-9 bg-primary hover:bg-primary/90 text-primary-foreground text-sm px-5 shadow-sm"
          >
            <Save className="h-4 w-4" /> {saveMutation.isPending ? 'Saving...' : 'Save Template'}
          </Button>
        </div>
      </div>

      <form className="space-y-4 mt-2 text-left" onSubmit={handleSubmit(onSubmit)}>
        {/* Template Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-slate-900">
          <CardHeader className="py-3.5 border-b border-slate-100 dark:border-slate-800 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-white">
              <Printer className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Template Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
              {isEdit && (
                <div className="space-y-1.5 text-left">
                  <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Template Code</Label>
                  <Input {...register('templateCode')} placeholder="Template Code" disabled className="h-9 bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-sm shadow-none dark:text-white cursor-not-allowed" />
                </div>
              )}
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Template Name <span className="text-red-500">*</span></Label>
                <Input {...register('templateName')} placeholder="Enter Template Name" className="h-9 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none dark:text-white" />
                {errors.templateName && <p className="text-[11px] text-red-500 mt-1">{errors.templateName.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Choose Menu Item <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={menuOptions}
                  value={watch('menuItem') || ""}
                  onChange={(val) => setValue('menuItem', val)}
                  placeholder="Select Menu Item"
                />
                {errors.menuItem && <p className="text-[11px] text-red-500 mt-1">{errors.menuItem.message as string}</p>}
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Choose Language <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={languageOptions}
                  value={watch('language') || ""}
                  onChange={(val) => setValue('language', val)}
                  placeholder="Select Language"
                />
                {errors.language && <p className="text-[11px] text-red-500 mt-1">{errors.language.message as string}</p>}
              </div>
              <div className="col-span-1 md:col-span-2 space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Description <span className="text-red-500">*</span></Label>
                <Textarea {...register('description')} placeholder="Enter Description" className="bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none min-h-[80px] dark:text-white" />
                {errors.description && <p className="text-[11px] text-red-500 mt-1">{errors.description.message as string}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Template Content Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-slate-900 mt-4">
          <CardHeader className="py-3.5 border-b border-slate-100 dark:border-slate-800 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-white">
              <Printer className="h-5 w-5 text-indigo-600 dark:text-indigo-400" /> Template Content
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <div className="grid grid-cols-1 gap-6">
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Template Header</Label>
                <Textarea {...register('headerTemplate')} placeholder="Enter Header Template Code/HTML..." className="min-h-[120px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none dark:text-white font-mono" />
              </div>
              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Template Footer</Label>
                <Textarea {...register('footerTemplate')} placeholder="Enter Footer Template Code/HTML..." className="min-h-[120px] bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none dark:text-white font-mono" />
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
