import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Phone,
  Mail,
  Building,
  Globe,
  Star,
  Plus,
  Trash2,
  Users,
  Compass,
  FileText,
  User,
  MapPin,
  Linkedin,
  Twitter,
  Printer,
  CalendarDays,
  Gauge,
  Tag,
  Paperclip,
  Save,
  CheckCircle,
  Eye,
  Info,
  ExternalLink,
  Loader2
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
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { useLeadStore } from '@/store/useLeadStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Lead } from '@/types/marketing';
import { leadService } from '@/services/marketing/leadService';
import { userService, ApiUser } from '@/services/admin/userService';
import { dropdownService } from '@/services/dropdownService';
import { lookupService } from '@/services/lookupService';
import { getCurrencySymbol } from '@/utils/currencyUtils';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/useAuthStore';

const leadFormSchema = z.object({
  LeadFirstName: z.string().min(1, 'First Name is required'),
  LeadLastName: z.string().min(1, 'Last Name is required'),
  EmailId: z.string().email('Invalid email address').min(1, 'Email is required'),
  PhoneNo: z.string().min(1, 'Phone is required'),
  CompanyName: z.string().optional(),
  Job_Title: z.string().optional(),
  WebsiteURL: z.string().optional(),
  Lead_Industry: z.string().optional(),
  Lead_Status: z.string().min(1, 'Status is required'),
  LeadCategory: z.string().min(1, 'Lead Category is required'),
  LeadSource: z.string().min(1, 'Lead Source is required'),
  LeadDescription: z.string().optional(),
  LeadNoOfEmployees: z.string().optional(),
  LeadCompanyTurnOver: z.string().optional(),
  Currency: z.string().optional(),
  Lead_Owner: z.string().min(1, 'Owner is required'),
  BuildingDoorNo: z.string().optional(),
  StreetName: z.string().optional(),
  AreaName: z.string().optional(),
  City: z.string().optional(),
  State: z.string().optional(),
  Country: z.string().optional(),
  Pincode: z.string().optional(),
  Fax: z.string().optional(),
  LinkedIn_Profile: z.string().optional(),
  Twitter_Profile: z.string().optional(),
});

type FormValues = z.infer<typeof leadFormSchema>;

export default function LeadCreatePage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();

  const isEditMode = !!id;
  const [leadToEdit, setLeadToEdit] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    resolver: zodResolver(leadFormSchema) as any,
    defaultValues: {
      LeadFirstName: '',
      LeadLastName: '',
      EmailId: '',
      PhoneNo: '',
      CompanyName: '',
      Job_Title: '',
      WebsiteURL: '',
      Lead_Industry: '',
      Lead_Status: '',
      LeadCategory: 'Customer',
      LeadSource: '',
      LeadDescription: '',
      LeadNoOfEmployees: '',
      LeadCompanyTurnOver: '',
      Currency: 'USD',
      Lead_Owner: '',
      BuildingDoorNo: '',
      StreetName: '',
      AreaName: '',
      City: '',
      State: '',
      Country: '',
      Pincode: '',
      Fax: '',
      LinkedIn_Profile: '',
      Twitter_Profile: '',
    }
  });

  // Load values in edit mode
  useEffect(() => {
    if (isEditMode && id) {
      setLoading(true);
      leadService.getLeadById(id)
        .then((data) => {
          setLeadToEdit(data);
          reset({
            LeadFirstName: data.LeadFirstName || '',
            LeadLastName: data.LeadLastName || '',
            EmailId: data.EmailId || '',
            PhoneNo: data.PhoneNo || '',
            CompanyName: data.CompanyName || '',
            Job_Title: data.Job_Title || '',
            WebsiteURL: data.WebsiteURL || '',
            Lead_Industry: data.Lead_Industry || '',
            Lead_Status: data.Lead_Status || '',
            LeadCategory: data.LeadCategory || 'Customer',
            LeadSource: data.LeadSource || '',
            LeadDescription: data.LeadDescription || '',
            LeadNoOfEmployees: data.LeadNoOfEmployees?.toString() || '',
            LeadCompanyTurnOver: data.LeadCompanyTurnOver?.toString() || '',
            Currency: data.Currency || data.Lead_Json?.currency || 'USD',
            Lead_Owner: data.Lead_Owner || '',
            BuildingDoorNo: data.BuildingDoorNo || '',
            StreetName: data.StreetName || '',
            AreaName: data.AreaName || '',
            City: data.City || '',
            State: data.State || '',
            Country: data.Country || '',
            Pincode: data.Pincode || '',
            Fax: data.Fax || '',
            LinkedIn_Profile: data.LinkedIn_Profile || '',
            Twitter_Profile: data.Twitter_Profile || '',
          });
        })
        .catch(() => {
          toast.error('Failed to load lead details');
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isEditMode, id, reset]);

  // Sync react-hook-form selects
  const watchedIndustry = watch('Lead_Industry');
  const watchedStatus = watch('Lead_Status');
  const watchedLeadCategory = watch('LeadCategory');
  const watchedLeadSource = watch('LeadSource');
  const watchedOwner = watch('Lead_Owner');
  const watchedCurrency = watch('Currency');

  // Dynamic Lookup options for Industry, Lead Status, Lead Source, Currency
  interface LookupOption {
    id: number | string;
    code: string;
    value_display: string;
  }

  const [industryOptions, setIndustryOptions] = useState<LookupOption[]>([
    { id: 1, code: 'TECHNOLOGY', value_display: 'Technology / Software' },
    { id: 2, code: 'MANUFACTURING', value_display: 'Manufacturing' },
    { id: 3, code: 'RETAIL', value_display: 'Retail & E-commerce' },
    { id: 4, code: 'HEALTHCARE', value_display: 'Healthcare & Pharmaceuticals' },
    { id: 5, code: 'FINANCE', value_display: 'Finance & Banking' },
    { id: 6, code: 'CONSTRUCTION', value_display: 'Construction & Real Estate' },
    { id: 7, code: 'LOGISTICS', value_display: 'Logistics & Supply Chain' },
    { id: 8, code: 'AUTOMOTIVE', value_display: 'Automotive' },
    { id: 9, code: 'EDUCATION', value_display: 'Education' },
    { id: 10, code: 'HOSPITALITY', value_display: 'Hospitality & Tourism' },
    { id: 11, code: 'AGRICULTURE', value_display: 'Agriculture & Food Processing' },
    { id: 12, code: 'ENERGY', value_display: 'Energy & Utilities' },
    { id: 13, code: 'TELECOM', value_display: 'Telecommunications' },
    { id: 14, code: 'OTHER', value_display: 'Other' },
  ]);

  const [statusOptions, setStatusOptions] = useState<LookupOption[]>([
    { id: 1, code: 'OPEN', value_display: 'Open' },
    { id: 2, code: 'CONTACTED', value_display: 'Contacted' },
    { id: 3, code: 'QUALIFIED', value_display: 'Qualified' },
    { id: 4, code: 'UNQUALIFIED', value_display: 'Unqualified' },
    { id: 5, code: 'PROPOSAL_SENT', value_display: 'Proposal Sent' },
    { id: 6, code: 'NEGOTIATION', value_display: 'Negotiation' },
    { id: 7, code: 'CONVERTED', value_display: 'Converted' },
    { id: 8, code: 'DISQUALIFIED', value_display: 'Disqualified' },
    { id: 9, code: 'NURTURING', value_display: 'Nurturing' },
  ]);

  const [sourceOptions, setSourceOptions] = useState<LookupOption[]>([
    { id: 1, code: 'WEBSITE', value_display: 'Website' },
    { id: 2, code: 'REFERRAL', value_display: 'Referral' },
    { id: 3, code: 'LINKEDIN', value_display: 'LinkedIn' },
    { id: 4, code: 'EMAIL_CAMPAIGN', value_display: 'Email Campaign' },
    { id: 5, code: 'COLD_CALL', value_display: 'Cold Call' },
    { id: 6, code: 'GOOGLE_ADS', value_display: 'Google Ads' },
    { id: 7, code: 'TRADE_SHOW', value_display: 'Trade Show' },
    { id: 8, code: 'DIRECT_INBOUND', value_display: 'Direct Inbound' },
    { id: 9, code: 'PARTNER', value_display: 'Partner' },
    { id: 10, code: 'OTHER', value_display: 'Other' },
  ]);

  const [currencyOptions, setCurrencyOptions] = useState<LookupOption[]>([
    { id: 1, code: 'USD', value_display: 'USD - US Dollar ($)' },
    { id: 2, code: 'EUR', value_display: 'EUR - Euro (€)' },
    { id: 3, code: 'INR', value_display: 'INR - Indian Rupee (₹)' },
    { id: 4, code: 'GBP', value_display: 'GBP - British Pound (£)' },
    { id: 5, code: 'AED', value_display: 'AED - UAE Dirham' },
    { id: 6, code: 'JPY', value_display: 'JPY - Japanese Yen (¥)' },
    { id: 7, code: 'CAD', value_display: 'CAD - Canadian Dollar (C$)' },
    { id: 8, code: 'AUD', value_display: 'AUD - Australian Dollar (A$)' },
    { id: 9, code: 'CHF', value_display: 'CHF - Swiss Franc' },
    { id: 10, code: 'SGD', value_display: 'SGD - Singapore Dollar (S$)' },
    { id: 11, code: 'CNY', value_display: 'CNY - Chinese Yuan (¥)' },
    { id: 12, code: 'SAR', value_display: 'SAR - Saudi Riyal' },
  ]);

  const [lookupsLoading, setLookupsLoading] = useState<boolean>(false);

  // Quick Add Lookup Modal state
  const [quickAddModal, setQuickAddModal] = useState<{
    isOpen: boolean;
    groupCode: string;
    groupName: string;
    targetField: 'Lead_Industry' | 'Lead_Status' | 'LeadSource' | 'Currency';
  }>({
    isOpen: false,
    groupCode: '',
    groupName: '',
    targetField: 'Lead_Industry'
  });
  const [quickAddValue, setQuickAddValue] = useState('');
  const [quickAddSubmitting, setQuickAddSubmitting] = useState(false);

  const fetchLookupValues = useCallback(async (forceRefresh = false) => {
    setLookupsLoading(true);
    try {
      const [indRes, statRes, srcRes, currRes] = await Promise.allSettled([
        lookupService.getByGroup('LEAD_INDUSTRY', forceRefresh),
        lookupService.getByGroup('LEAD_STATUS', forceRefresh),
        lookupService.getByGroup('LEAD_SOURCE', forceRefresh),
        lookupService.getByGroup('CURRENCY', forceRefresh)
      ]);

      if (indRes.status === 'fulfilled') {
        const valList = indRes.value?.values || indRes.value?.data?.values || (Array.isArray(indRes.value) ? indRes.value : []);
        if (Array.isArray(valList) && valList.length > 0) setIndustryOptions(valList);
      }
      if (statRes.status === 'fulfilled') {
        const valList = statRes.value?.values || statRes.value?.data?.values || (Array.isArray(statRes.value) ? statRes.value : []);
        if (Array.isArray(valList) && valList.length > 0) setStatusOptions(valList);
      }
      if (srcRes.status === 'fulfilled') {
        const valList = srcRes.value?.values || srcRes.value?.data?.values || (Array.isArray(srcRes.value) ? srcRes.value : []);
        if (Array.isArray(valList) && valList.length > 0) setSourceOptions(valList);
      }
      if (currRes.status === 'fulfilled') {
        const valList = currRes.value?.values || currRes.value?.data?.values || (Array.isArray(currRes.value) ? currRes.value : []);
        if (Array.isArray(valList) && valList.length > 0) setCurrencyOptions(valList);
      }
    } catch (err) {
      console.error("Failed to load lookups from table:", err);
    } finally {
      setLookupsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLookupValues(false);

    // Auto re-fetch only when returning after clicking a '+ Lookup' link
    const handleFocus = () => {
      if (sessionStorage.getItem('lookup_needs_refresh') === 'true') {
        sessionStorage.removeItem('lookup_needs_refresh');
        fetchLookupValues(true);
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchLookupValues]);

  const handleGoToLookup = (groupCode: string) => {
    sessionStorage.setItem('lookup_needs_refresh', 'true');
    const newWindow = window.open(`/admin/lookup-management?group=${groupCode}`, '_blank');
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      navigate(`/admin/lookup-management?group=${groupCode}`);
    }
  };

  const handleOpenQuickAdd = (
    groupCode: string,
    groupName: string,
    targetField: 'Lead_Industry' | 'Lead_Status' | 'LeadSource' | 'Currency'
  ) => {
    setQuickAddModal({
      isOpen: true,
      groupCode,
      groupName,
      targetField
    });
    setQuickAddValue('');
  };

  const handleSaveQuickAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!quickAddValue.trim()) {
      toast.error("Please enter a value");
      return;
    }

    setQuickAddSubmitting(true);
    try {
      const groupData = await lookupService.getByGroup(quickAddModal.groupCode);
      const groupId = groupData?.group?.id;
      const code = quickAddValue.trim().toUpperCase().replace(/[^A-Z0-9]/g, '_');

      await lookupService.createValue({
        group: groupId || quickAddModal.groupCode,
        code: code,
        value_display: quickAddValue.trim(),
        value_extra: '',
        sort_order: 99,
        is_active: true
      });

      toast.success(`"${quickAddValue.trim()}" added to ${quickAddModal.groupName} lookup!`);
      setValue(quickAddModal.targetField, quickAddValue.trim());
      await fetchLookupValues(true);
      setQuickAddModal(prev => ({ ...prev, isOpen: false }));
      setQuickAddValue('');
    } catch (err: any) {
      console.error("Failed to add lookup value:", err);
      toast.error(err?.response?.data?.detail || "Failed to add to lookup table");
    } finally {
      setQuickAddSubmitting(false);
    }
  };

  // Dynamic Users for Lead Owner dropdown
  const [usersList, setUsersList] = useState<any[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      // Primary: user dropdown endpoint (/api/configapp/dropdown/users/)
      const res: any = await dropdownService.getSalesPersons();
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) {
        setUsersList(list);
        return;
      }

      // Fallback: /api/auth/user/
      const authRes: any = await apiClient.get('/api/auth/user/');
      const authList = Array.isArray(authRes) ? authRes : (authRes?.data || authRes?.results || []);
      if (Array.isArray(authList) && authList.length > 0) {
        setUsersList(authList);
      }
    } catch (err) {
      console.error("Failed to load users for Lead Owner dropdown via dropdownService:", err);
      try {
        const authRes: any = await apiClient.get('/api/auth/user/');
        const authList = Array.isArray(authRes) ? authRes : (authRes?.data || authRes?.results || []);
        if (Array.isArray(authList) && authList.length > 0) {
          setUsersList(authList);
        }
      } catch (fallbackErr) {
        console.error("Fallback user fetch failed:", fallbackErr);
      }
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const getUserDisplayName = (u: any) => {
    if (!u) return '';
    return u.display_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`;
  };

  const getUserInitials = (name: string) => {
    return (name || '')
      .split(' ')
      .filter(Boolean)
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'U';
  };

  // Auto-set default owner to logged in user if not edit mode and not yet selected
  useEffect(() => {
    if (!isEditMode && !watchedOwner && usersList.length > 0) {
      const currentUser = useAuthStore.getState().user;
      const matched = usersList.find(u =>
        (currentUser?.display_name && getUserDisplayName(u) === currentUser.display_name) ||
        (currentUser?.username && (u.username === currentUser.username || getUserDisplayName(u) === currentUser.username))
      );
      if (matched) {
        setValue('Lead_Owner', getUserDisplayName(matched));
      } else if (usersList[0]) {
        setValue('Lead_Owner', getUserDisplayName(usersList[0]));
      }
    }
  }, [usersList, isEditMode, watchedOwner, setValue]);

  // Submit Handler
  const onSubmit = async (data: FormValues) => {
    try {
      const selectedUser = usersList.find(u => getUserDisplayName(u) === data.Lead_Owner);
      const payload = {
        LeadFirstName: data.LeadFirstName,
        LeadLastName: data.LeadLastName,
        EmailId: data.EmailId,
        PhoneNo: data.PhoneNo,
        CompanyName: data.CompanyName || '',
        Job_Title: data.Job_Title || '',
        WebsiteURL: data.WebsiteURL || '',
        Lead_Industry: data.Lead_Industry || '',
        Lead_Status: data.Lead_Status,
        LeadCategory: data.LeadCategory || 'Customer',
        LeadSource: data.LeadSource,
        LeadDescription: data.LeadDescription || '',
        LeadNoOfEmployees: data.LeadNoOfEmployees ? Number(data.LeadNoOfEmployees) : undefined,
        LeadCompanyTurnOver: data.LeadCompanyTurnOver ? Number(data.LeadCompanyTurnOver) : undefined,
        Currency: data.Currency || 'USD',
        Lead_Json: {
          ...(leadToEdit?.Lead_Json || {}),
          currency: data.Currency || 'USD'
        },
        Lead_Owner: data.Lead_Owner,
        Lead_Owner_Id: selectedUser?.id || undefined,
        BuildingDoorNo: data.BuildingDoorNo || '',
        StreetName: data.StreetName || '',
        AreaName: data.AreaName || '',
        City: data.City || '',
        State: data.State || '',
        Country: data.Country || '',
        Pincode: data.Pincode || '',
        Fax: data.Fax || '',
        LinkedIn_Profile: data.LinkedIn_Profile || '',
        Twitter_Profile: data.Twitter_Profile || '',
      };

      if (isEditMode && id) {
        await leadService.updateLead(id, payload);
        toast.success(`Lead updated successfully!`);
      } else {
        await leadService.createLead(payload);
        toast.success(`Lead created successfully!`);
      }
      navigate('/marketing/leads');
    } catch (e) {
      toast.error('Failed to save lead information');
    }
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-28 text-left"
    >
      {/* Breadcrumbs & Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 rounded-full border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          onClick={() => navigate(isEditMode ? `/marketing/leads/overview/${id}` : '/marketing/leads')}
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Button>
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-0.5">
            <NavLink to="/marketing/leads" className="hover:text-slate-600 transition-colors">Leads</NavLink>
            <span>&gt;</span>
            <span>{isEditMode ? 'Edit Lead' : 'Create New Lead'}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isEditMode ? 'Edit Lead Details' : 'Create New Lead'}
          </h1>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

        {/* Card: Lead Information */}
        <Card className="border dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-5 border-b dark:border-slate-800">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Lead Information</h3>
          </div>
          <CardContent className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">First Name *</Label>
                <Input
                  {...register('LeadFirstName')}
                  placeholder="Enter first name"
                  className={`h-10 ${errors.LeadFirstName ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                />
                {errors.LeadFirstName && <p className="text-[10px] text-rose-500 font-bold">{errors.LeadFirstName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Last Name *</Label>
                <Input
                  {...register('LeadLastName')}
                  placeholder="Enter last name"
                  className={`h-10 ${errors.LeadLastName ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                />
                {errors.LeadLastName && <p className="text-[10px] text-rose-500 font-bold">{errors.LeadLastName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email *</Label>
                <Input
                  {...register('EmailId')}
                  type="email"
                  placeholder="Enter email address"
                  className={`h-10 ${errors.EmailId ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                />
                {errors.EmailId && <p className="text-[10px] text-rose-500 font-bold">{errors.EmailId.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone *</Label>
                <Input
                  {...register('PhoneNo')}
                  placeholder="Enter phone number"
                  className={`h-10 ${errors.PhoneNo ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                />
                {errors.PhoneNo && <p className="text-[10px] text-rose-500 font-bold">{errors.PhoneNo.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Company</Label>
                <Input
                  {...register('CompanyName')}
                  placeholder="Enter company name"
                  className="h-10 border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Job Title</Label>
                <Input
                  {...register('Job_Title')}
                  placeholder="Enter job title"
                  className="h-10 border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  Website
                </Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('WebsiteURL')}
                    placeholder="Enter website URL"
                    className="h-10 pl-9 border-slate-200 dark:border-slate-800"
                  />
                </div>
              </div>

              {/* Industry Field from Lookup */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Industry
                  </Label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleGoToLookup('LEAD_INDUSTRY')}
                      className="h-6 px-1.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 gap-1 font-semibold transition-colors"
                      title="Go directly to Industry Lookup"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Lookup</span>
                    </Button>
                  </div>
                </div>
                <Select value={watchedIndustry || ""} onValueChange={(val) => setValue('Lead_Industry', val || '')}>
                  <SelectTrigger className="w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none">
                    <SelectValue placeholder="Select Industry" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    {industryOptions.map((opt) => (
                      <SelectItem key={opt.id || opt.code} value={opt.value_display}>
                        {opt.value_display}
                      </SelectItem>
                    ))}
                    <div className="p-1 border-t border-slate-100 dark:border-slate-800 mt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleGoToLookup('LEAD_INDUSTRY');
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded flex items-center gap-1.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage in Lookup Table</span>
                      </button>
                    </div>
                  </SelectContent>
                </Select>
              </div>

              {/* Lead Status Field from Lookup */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Lead Status *
                  </Label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleGoToLookup('LEAD_STATUS')}
                      className="h-6 px-1.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 gap-1 font-semibold transition-colors"
                      title="Go directly to Lead Status Lookup"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Lookup</span>
                    </Button>
                  </div>
                </div>
                <Select value={watchedStatus || ""} onValueChange={(val) => setValue('Lead_Status', val || '')}>
                  <SelectTrigger className={`w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none ${errors.Lead_Status ? 'border-rose-500' : ''}`}>
                    <SelectValue placeholder="Select Status" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    {statusOptions.map((opt) => (
                      <SelectItem key={opt.id || opt.code} value={opt.value_display}>
                        {opt.value_display}
                      </SelectItem>
                    ))}
                    <div className="p-1 border-t border-slate-100 dark:border-slate-800 mt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleGoToLookup('LEAD_STATUS');
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded flex items-center gap-1.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage in Lookup Table</span>
                      </button>
                    </div>
                  </SelectContent>
                </Select>
                {errors.Lead_Status && <p className="text-[10px] text-rose-500 font-bold">{errors.Lead_Status.message}</p>}
              </div>

              {/* Lead Category Field (Customer / Supplier / Both) */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Lead Category *
                </Label>
                <Select value={watchedLeadCategory || 'Customer'} onValueChange={(val) => setValue('LeadCategory', val || 'Customer')}>
                  <SelectTrigger className={`w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none ${errors.LeadCategory ? 'border-rose-500' : ''}`}>
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Customer">Customer</SelectItem>
                    <SelectItem value="Supplier">Supplier</SelectItem>
                    <SelectItem value="Both">Both (Customer &amp; Supplier)</SelectItem>
                  </SelectContent>
                </Select>
                {errors.LeadCategory && <p className="text-[10px] text-rose-500 font-bold">{errors.LeadCategory.message}</p>}
              </div>

              {/* Lead Source Field from Lookup */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Lead Source *
                  </Label>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleGoToLookup('LEAD_SOURCE')}
                      className="h-6 px-1.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 gap-1 font-semibold transition-colors"
                      title="Go directly to Lead Source Lookup"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      <span>Lookup</span>
                    </Button>
                  </div>
                </div>
                <Select value={watchedLeadSource || ""} onValueChange={(val) => setValue('LeadSource', val || '')}>
                  <SelectTrigger className={`w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none ${errors.LeadSource ? 'border-rose-500' : ''}`}>
                    <SelectValue placeholder="Select Source" />
                  </SelectTrigger>
                  <SelectContent className="max-h-56">
                    {sourceOptions.map((opt) => (
                      <SelectItem key={opt.id || opt.code} value={opt.value_display}>
                        {opt.value_display}
                      </SelectItem>
                    ))}
                    <div className="p-1 border-t border-slate-100 dark:border-slate-800 mt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleGoToLookup('LEAD_SOURCE');
                        }}
                        className="w-full text-left px-2 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded flex items-center gap-1.5"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add / Manage in Lookup Table</span>
                      </button>
                    </div>
                  </SelectContent>
                </Select>
                {errors.LeadSource && <p className="text-[10px] text-rose-500 font-bold">{errors.LeadSource.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fax</Label>
                <div className="relative">
                  <Printer className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('Fax')}
                    placeholder="Enter Fax"
                    className="h-10 pl-9 border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">LinkedIn Profile</Label>
                <div className="relative">
                  <Linkedin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('LinkedIn_Profile')}
                    placeholder="Enter LinkedIn URL"
                    className="h-10 pl-9 border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Twitter Profile</Label>
                <div className="relative">
                  <Twitter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('Twitter_Profile')}
                    placeholder="Enter Twitter URL"
                    className="h-10 pl-9 border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Owner *</Label>
                <Select value={watchedOwner || ""} onValueChange={(val) => setValue('Lead_Owner', val || '')}>
                  <SelectTrigger className={`w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none ${errors.Lead_Owner ? 'border-rose-500' : ''}`}>
                    <SelectValue placeholder={usersLoading ? "Loading users..." : "Select Owner"} />
                  </SelectTrigger>
                  <SelectContent className="max-h-64 overflow-y-auto">
                    {usersList.map((userObj) => {
                      const name = getUserDisplayName(userObj);
                      return (
                        <SelectItem key={userObj.id} value={name}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-5.5 w-5.5">
                              <AvatarFallback className="text-[8px] bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {getUserInitials(name)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium text-xs">{name}</span>
                            {userObj.designation && (
                              <span className="text-[10px] text-slate-400">({userObj.designation})</span>
                            )}
                          </div>
                        </SelectItem>
                      );
                    })}
                    {watchedOwner && !usersList.some(u => getUserDisplayName(u) === watchedOwner) && (
                      <SelectItem value={watchedOwner}>
                        <div className="flex items-center gap-2">
                          <Avatar className="h-5.5 w-5.5">
                            <AvatarFallback className="text-[8px] bg-slate-100 text-slate-700">
                              {getUserInitials(watchedOwner)}
                            </AvatarFallback>
                          </Avatar>
                          <span className="font-medium text-xs">{watchedOwner}</span>
                        </div>
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {errors.Lead_Owner && <p className="text-[10px] text-rose-500 font-bold">{errors.Lead_Owner.message}</p>}
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lead Description</Label>
                <Textarea
                  {...register('LeadDescription')}
                  rows={3}
                  maxLength={2500}
                  placeholder="Describe the lead requirements, products/services of interest, buying/supplying notes..."
                  className="border-slate-200 dark:border-slate-800 text-xs md:text-sm resize-y"
                />
              </div>
            </div>

            {/* Address inputs */}
            <div className="space-y-4 pt-4 border-t dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-650 dark:text-slate-300 uppercase tracking-wider">Address details</h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Building/Door No</Label>
                  <Input {...register('BuildingDoorNo')} placeholder="Building/Door No" className="h-10 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Street Name</Label>
                  <Input {...register('StreetName')} placeholder="Street Name" className="h-10 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Area Name</Label>
                  <Input {...register('AreaName')} placeholder="Area Name" className="h-10 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pincode</Label>
                  <Input {...register('Pincode')} placeholder="Pincode" className="h-10 text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">City</Label>
                  <Input {...register('City')} placeholder="City" className="h-10 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">State</Label>
                  <Input {...register('State')} placeholder="State" className="h-10 text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Country</Label>
                  <Input {...register('Country')} placeholder="Country" className="h-10 text-xs" />
                </div>
              </div>
            </div>

            {/* Additional details */}
            <div className="space-y-4 pt-4 border-t dark:border-slate-800">
              <h4 className="text-xs font-bold text-slate-650 dark:text-slate-300 uppercase tracking-wider">Additional details</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Number of Employees</Label>
                  <Input
                    {...register('LeadNoOfEmployees')}
                    type="number"
                    placeholder="Enter number of employees"
                    className="h-10 border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>

                {/* Currency Field from Lookup */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Currency
                    </Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleGoToLookup('CURRENCY')}
                        className="h-6 px-1.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 gap-1 font-semibold transition-colors"
                        title="Go directly to Currency Lookup"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                        <span>Lookup</span>
                      </Button>
                    </div>
                  </div>
                  <Select value={watchedCurrency || "USD"} onValueChange={(val) => setValue('Currency', val || 'USD')}>
                    <SelectTrigger className="w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none">
                      <SelectValue placeholder="Select Currency" />
                    </SelectTrigger>
                    <SelectContent className="max-h-56">
                      {currencyOptions.map((opt) => (
                        <SelectItem key={opt.id || opt.code} value={opt.code || opt.value_display}>
                          {opt.value_display || opt.code}
                        </SelectItem>
                      ))}
                      <div className="p-1 border-t border-slate-100 dark:border-slate-800 mt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGoToLookup('CURRENCY');
                          }}
                          className="w-full text-left px-2 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded flex items-center gap-1.5"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add / Manage in Lookup Table</span>
                        </button>
                      </div>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Annual Revenue / Turnover</Label>
                  <div className="relative">
                    <Input
                      {...register('LeadCompanyTurnOver')}
                      placeholder="Enter annual turnover (e.g. 18.5)"
                      className="h-10 border-slate-200 dark:border-slate-800 text-xs font-semibold pl-9"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                      {getCurrencySymbol(watchedCurrency || 'USD')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions Bar */}
        <div className="flex items-center justify-between gap-4 mt-8 pt-6 border-t dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEditMode ? `/marketing/leads/overview/${id}` : '/marketing/leads')}
            className="px-6 border-slate-200 dark:border-slate-800 h-10.5 font-bold text-slate-700 dark:text-slate-300 text-xs rounded-xl"
          >
            Cancel
          </Button>

          <div className="flex items-center gap-3">
            {!isEditMode && (
              <Button
                type="button"
                variant="outline"
                onClick={handleSubmit(async (data) => {
                  await onSubmit(data);
                  reset();
                })}
                className="px-6 border-slate-200 dark:border-slate-800 h-10.5 font-bold text-blue-600 hover:text-blue-700 text-xs rounded-xl"
              >
                Save & Add Another
              </Button>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10.5 px-8 gap-2 shadow-sm text-white font-bold text-xs rounded-xl"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {isEditMode ? 'Save Changes' : 'Save Lead'}
                </>
              )}
            </Button>
          </div>
        </div>

      </form>

      {/* Quick Add Lookup Dialog */}
      <Dialog
        open={quickAddModal.isOpen}
        onOpenChange={(open) => setQuickAddModal(prev => ({ ...prev, isOpen: open }))}
      >
        <DialogContent className="sm:max-w-[420px] rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-800 dark:text-slate-100">
              Add to {quickAddModal.groupName} Lookup
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveQuickAdd} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Option Name / Display Label *
              </Label>
              <Input
                placeholder={`Enter new ${quickAddModal.groupName.toLowerCase()}...`}
                value={quickAddValue}
                onChange={(e) => setQuickAddValue(e.target.value)}
                className="h-10 border-slate-200 dark:border-slate-800 text-sm"
                autoFocus
                required
              />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleGoToLookup(quickAddModal.groupCode)}
                className="text-xs text-slate-600 dark:text-slate-400 gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Full Lookup</span>
              </Button>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setQuickAddModal(prev => ({ ...prev, isOpen: false }))}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={quickAddSubmitting || !quickAddValue.trim()}
                  className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
                >
                  {quickAddSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      Saving...
                    </>
                  ) : (
                    'Save Option'
                  )}
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}