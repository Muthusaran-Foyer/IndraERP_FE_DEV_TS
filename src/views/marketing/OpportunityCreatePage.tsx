import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, NavLink, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  Building,
  TrendingUp,
  Save,
  DollarSign,
  Package
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { dealService } from '@/services/marketing/dealService';
import { userService, ApiUser } from '@/services/admin/userService';
import { dropdownService } from '@/services/dropdownService';
import { leadService } from '@/services/marketing/leadService';

const opportunityFormSchema = z.object({
  Deal_Name: z.string().min(1, 'Opportunity Name is required'),
  Account_Name: z.string().min(1, 'Associated Lead is required'),
  Amount: z.string().min(1, 'Value is required'),
  Deal_Probablity: z.string().optional(),
  Deal_Stage: z.string().min(1, 'Stage is required'),
  ExpClosing_Date: z.string().min(1, 'Expected Close Date is required'),
  Deal_Owner: z.string().min(1, 'Owner is required'),
});

type FormValues = z.infer<typeof opportunityFormSchema>;

export default function OpportunityCreatePage() {
  const { id } = useParams<{ id?: string }>();
  const [searchParams] = useSearchParams();
  const queryLeadId = searchParams.get('leadId') || searchParams.get('lead_id') || searchParams.get('Lead_Id');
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
    resolver: zodResolver(opportunityFormSchema) as any,
    defaultValues: {
      Deal_Name: '',
      Account_Name: '',
      Amount: '',
      Deal_Probablity: '50',
      Deal_Stage: 'Qualification',
      ExpClosing_Date: '',
      Deal_Owner: 'Sales Manager',
    }
  });

  // Watch fields for Select states
  const watchedStage = watch('Deal_Stage');
  const watchedOwner = watch('Deal_Owner');

  // Dynamic users for Deal Owner
  const [usersList, setUsersList] = useState<ApiUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // Dynamic leads for Associated Lead dropdown
  const [leadsList, setLeadsList] = useState<any[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | number | null>(null);

  const watchedAccountName = watch('Account_Name');

  const getLeadDisplayName = (lead: any) => {
    if (!lead) return '';
    return [lead.LeadFirstName, lead.LeadLastName].filter(Boolean).join(' ').trim() || lead.CompanyName || lead.LeadId || `Lead #${lead.id}`;
  };

  const selectedLead = leadsList.find((l: any) => String(l.id) === String(selectedLeadId));
  const selectedLeadDisplay = selectedLead ? getLeadDisplayName(selectedLead) : (watchedAccountName || '');

  // Dynamic products for Product Linkage — single product per deal
  const [productCatalog, setProductCatalog] = useState<any[]>([]);
  const singleProductId = 'single-product';
  const [dealProduct, setDealProduct] = useState<any>({
    id: singleProductId,
    productId: '',
    productName: '',
    articleNo: '',
    uom: '',
    quantity: 1,
    unitPrice: 0,
    totalAmount: 0
  });
  // Keep dealProducts as a derived array for payload compatibility
  const dealProducts = dealProduct.productId ? [dealProduct] : [];

  useEffect(() => {
    setUsersLoading(true);
    userService.getUsers(1, '', 'All', 1000)
      .then((res: any) => {
        const list = res?.results || (Array.isArray(res) ? res : []);
        setUsersList(list);
      })
      .catch((err) => console.error("Failed to load users for Deal Owner:", err))
      .finally(() => setUsersLoading(false));

    // Load leads for Associated Lead dropdown
    setLeadsLoading(true);
    leadService.getLeads()
      .then((res: any) => {
        // Match the exact parsing pattern used in LeadsPage.tsx
        const payloadData = res?.data || res;
        const list = payloadData?.results || (Array.isArray(payloadData) ? payloadData : []);
        setLeadsList(Array.isArray(list) ? list : []);
      })
      .catch((err) => console.error("Failed to load leads:", err))
      .finally(() => setLeadsLoading(false));

    dropdownService.getProducts()
      .then((res: any) => {
        // Handle all possible response shapes
        let list: any[] = [];
        if (Array.isArray(res)) {
          list = res;
        } else if (Array.isArray(res?.results)) {
          list = res.results;
        } else if (Array.isArray(res?.data)) {
          list = res.data;
        } else if (Array.isArray(res?.data?.results)) {
          list = res.data.results;
        }
        setProductCatalog(list);
      })
      .catch((err) => console.error("Failed to load products for deal linkage:", err));
  }, []);

  const getUserDisplayName = (u: ApiUser) => {
    return u.display_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`;
  };

  const getUserInitials = (name: string) => {
    return name
      .split(' ')
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'U';
  };

  const handleUpdateSingleProduct = (field: string, val: any) => {
    setDealProduct((prev: any) => {
      const cur = { ...prev, [field]: val };
      if (field === 'quantity' || field === 'unitPrice') {
        const q = field === 'quantity' ? Number(val) || 0 : prev.quantity;
        const p = field === 'unitPrice' ? Number(val) || 0 : prev.unitPrice;
        cur.totalAmount = Math.round(q * p * 100) / 100;
      }
      if (cur.totalAmount > 0) {
        setValue('Amount', String(Math.round(cur.totalAmount)));
      }
      return cur;
    });
  };

  const handleSingleProductSelect = (selectedProdId: string) => {
    const matched = productCatalog.find((p: any) => String(p.id) === selectedProdId);
    if (!matched) return;
    setDealProduct((prev: any) => {
      const updated = {
        ...prev,
        productId: matched.id,
        productName: matched.p_name || '',
        articleNo: matched.p_article_no || '',
        uom: matched.p_uom?.uom_name || 'PCS',
        totalAmount: Math.round(prev.quantity * prev.unitPrice * 100) / 100
      };
      return updated;
    });
  };

  // Load values in edit mode
  useEffect(() => {
    if (isEditMode && id) {
      setLoading(true);
      dealService.getDealById(id)
        .then((data) => {
          setLeadToEdit(data);
          reset({
            Deal_Name: data.Deal_Name || '',
            Account_Name: data.Account_Name || '',
            Amount: data.Amount ? String(data.Amount) : '',
            Deal_Probablity: data.Deal_Probablity ? String(data.Deal_Probablity).replace('%', '') : '50',
            Deal_Stage: data.Deal_Stage || 'Qualification',
            ExpClosing_Date: data.ExpClosing_Date ? data.ExpClosing_Date.split('T')[0] : '',
            Deal_Owner: data.Deal_Owner || '',
          });

          // Pre-select the lead in edit mode
          const existingLeadId = data.Lead_Id?.id || data.Lead_Id || null;
          if (existingLeadId) setSelectedLeadId(existingLeadId);

          // Load single product from edit data
          if (data.Deal_Json?.products && Array.isArray(data.Deal_Json.products) && data.Deal_Json.products.length > 0) {
            const p = data.Deal_Json.products[0];
            setDealProduct({
              id: singleProductId,
              productId: p.productId || '',
              productName: p.productName || '',
              articleNo: p.articleNo || '',
              uom: p.uom || 'PCS',
              quantity: Number(p.quantity) || 1,
              unitPrice: Number(p.unitPrice) || 0,
              totalAmount: Number(p.totalAmount) || 0,
            });
          }
        })
        .catch((err) => {
          console.error(err);
          toast.error("Failed to load opportunity data.");
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isEditMode, id, reset]);

  // Pre-populate lead details if leadId is passed in URL query (e.g. from Lead Overview "Add Deal")
  useEffect(() => {
    if (!isEditMode && queryLeadId) {
      setSelectedLeadId(queryLeadId);

      const matched = leadsList.find((l: any) => String(l.id) === String(queryLeadId));
      if (matched) {
        const fullName = getLeadDisplayName(matched);
        setValue('Account_Name', fullName, { shouldValidate: true });
        const companyOrName = matched.CompanyName && matched.CompanyName !== 'N/A' ? matched.CompanyName : fullName;
        if (companyOrName) {
          setValue('Deal_Name', `${companyOrName} - Deal`, { shouldValidate: true });
        }
        if (matched.Lead_Owner) {
          setValue('Deal_Owner', matched.Lead_Owner);
        }
      } else {
        leadService.getLeadById(queryLeadId)
          .then((res: any) => {
            const lead = res?.results?.[0] || res?.data?.results?.[0] || (Array.isArray(res) ? res[0] : res);
            if (lead) {
              const fullName = getLeadDisplayName(lead);
              setValue('Account_Name', fullName, { shouldValidate: true });
              const companyOrName = lead.CompanyName && lead.CompanyName !== 'N/A' ? lead.CompanyName : fullName;
              if (companyOrName) {
                setValue('Deal_Name', `${companyOrName} - Deal`, { shouldValidate: true });
              }
              if (lead.Lead_Owner) {
                setValue('Deal_Owner', lead.Lead_Owner);
              }
            }
          })
          .catch((err) => console.error("Failed to load lead by ID:", err));
      }
    }
  }, [isEditMode, queryLeadId, leadsList]);

  const onSubmit = async (data: FormValues) => {
    try {
      const calculatedAmount = dealProducts.length > 0 
        ? Math.round(dealProducts.reduce((sum, p) => sum + (Number(p.totalAmount) || 0), 0))
        : (parseInt(data.Amount, 10) || 0);

      const productsPayload = dealProducts.map(p => ({
        productId: p.productId || null,
        productName: p.productName,
        articleNo: p.articleNo || '',
        uom: p.uom || 'PCS',
        quantity: Number(p.quantity) || 1,
        unitPrice: Number(p.unitPrice) || 0,
        totalAmount: Number(p.totalAmount) || 0,
      }));

      if (isEditMode) {
        const payload: any = {
          id: Number(id),
          Deal_Id: leadToEdit?.Deal_Id || `DEL${Math.floor(10000000 + Math.random() * 90000000)}`,
          Deal_Code: leadToEdit?.Deal_Code || `DL-2026-${Math.floor(100 + Math.random() * 900)}`,
          Deal_Name: data.Deal_Name.trim(),
          Deal_Type: leadToEdit?.Deal_Type || "New Business",
          Account_Name: data.Account_Name.trim(),
          Lead_Name: selectedLeadDisplay || leadToEdit?.Lead_Name || "John Doe",
          Contact_Person: selectedLead ? `${selectedLead.LeadFirstName || ''} ${selectedLead.LeadLastName || ''}`.trim() || leadToEdit?.Contact_Person || "John Doe" : (leadToEdit?.Contact_Person || "John Doe"),
          Phoene: selectedLead?.PhoneNo || leadToEdit?.Phoene || "9876543210",
          Amount: calculatedAmount,
          Deal_Owner: data.Deal_Owner,
          DealScore: leadToEdit?.DealScore || 50.0,
          ApproxDealAmount: calculatedAmount,
          ActualDealAmount: calculatedAmount,
          MinimumTurnOver: leadToEdit?.MinimumTurnOver || 0.0,
          Current_Status: leadToEdit?.Current_Status || "Open",
          Deal_Stage: data.Deal_Stage,
          Lost_Reason: leadToEdit?.Lost_Reason || "",
          Lead_Source: leadToEdit?.Lead_Source || "Website",
          Deal_Competitor: leadToEdit?.Deal_Competitor || "",
          Deal_Probablity: data.Deal_Probablity ? `${data.Deal_Probablity}%` : "50%",
          Probability_Id: parseInt(data.Deal_Probablity || '50', 10) || 50,
          Next_Step: leadToEdit?.Next_Step || "",
          Deal_Note: leadToEdit?.Deal_Note || "",
          ExpClosing_Date: data.ExpClosing_Date ? `${data.ExpClosing_Date}T12:00:00Z` : new Date().toISOString(),
          Recommaned_Action: leadToEdit?.Recommaned_Action || "",
          Prediction: leadToEdit?.Prediction || "",
          Active_Flag: true,
          Is_Deleted: false,
          Deal_Json: {
            products: productsPayload
          },
          Won_Deal_Date: data.ExpClosing_Date || new Date().toISOString().split('T')[0],
          Lead_Id: selectedLeadId || leadToEdit?.Lead_Id?.id || leadToEdit?.Lead_Id || null,
          Updated_By: parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '30030', 10)
        };

        await dealService.updateDeal(id!, payload);
        toast.success('Opportunity updated successfully!');
      } else {
        const payload: any = {
          Deal_Id: `DEL${Math.floor(10000000 + Math.random() * 90000000)}`,
          Deal_Code: `DL-2026-${Math.floor(100 + Math.random() * 900)}`,
          Deal_Name: data.Deal_Name.trim(),
          Deal_Type: "New Business",
          Account_Name: data.Account_Name.trim(),
          Lead_Name: selectedLeadDisplay || "John Doe",
          Contact_Person: selectedLead ? `${selectedLead.LeadFirstName || ''} ${selectedLead.LeadLastName || ''}`.trim() || "John Doe" : "John Doe",
          Phoene: selectedLead?.PhoneNo || "9876543210",
          Amount: calculatedAmount,
          Deal_Owner: data.Deal_Owner,
          DealScore: 50.0,
          ApproxDealAmount: calculatedAmount,
          ActualDealAmount: calculatedAmount,
          MinimumTurnOver: 0.0,
          Current_Status: "Open",
          Deal_Stage: data.Deal_Stage,
          Lost_Reason: "",
          Lead_Source: "Website",
          Deal_Competitor: "",
          Deal_Probablity: data.Deal_Probablity ? `${data.Deal_Probablity}%` : "50%",
          Probability_Id: parseInt(data.Deal_Probablity || '50', 10) || 50,
          Next_Step: "",
          Deal_Note: "",
          ExpClosing_Date: data.ExpClosing_Date ? `${data.ExpClosing_Date}T12:00:00Z` : new Date().toISOString(),
          Recommaned_Action: "",
          Prediction: "",
          Active_Flag: true,
          Is_Deleted: false,
          Deal_Json: {
            products: productsPayload
          },
          Won_Deal_Date: data.ExpClosing_Date || new Date().toISOString().split('T')[0],
          Lead_Id: selectedLeadId || null,
          Created_By: parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '30030', 10),
          Updated_By: parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '30030', 10)
        };

        await dealService.createDeal(payload);
        toast.success('Opportunity created successfully!');
      }
      navigate('/marketing/opportunities');
    } catch (err) {
      console.error(err);
      toast.error(isEditMode ? 'Failed to update opportunity' : 'Failed to create opportunity');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-slate-500 gap-3">
        <div className="h-8 w-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
        <p className="text-xs font-bold text-slate-400">Loading opportunity details...</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1200px] mx-auto space-y-6 text-left"
    >
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-full border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            onClick={() => {
              if (queryLeadId) {
                navigate(-1);
              } else {
                navigate('/marketing/opportunities');
              }
            }}
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </Button>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-0.5">
              <NavLink to="/marketing/opportunities" className="hover:text-slate-600 transition-colors">Opportunities & Deals</NavLink>
              <span>&gt;</span>
              <span>{isEditMode ? 'Edit Deal' : 'Create Deal'}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isEditMode ? 'Edit Deal / Opportunity' : 'Create New Deal'}
            </h1>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">

        {/* Card: Opportunity Information */}
        <Card className="border dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-5 border-b dark:border-slate-800">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">Opportunity Information</h3>
          </div>
          <CardContent className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              
              <div className="space-y-1.5 col-span-full sm:col-span-1">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Opportunity / Deal Name *</Label>
                <div className="relative">
                  <TrendingUp className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('Deal_Name')}
                    placeholder="e.g. Q3 Licensing Deal"
                    className={`h-10 pl-9 ${errors.Deal_Name ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                  />
                </div>
                {errors.Deal_Name && <p className="text-[10px] text-rose-500 font-bold">{errors.Deal_Name.message}</p>}
              </div>

              <div className="space-y-1.5 col-span-full sm:col-span-1">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Associated Lead *</Label>
                <Select
                  value={selectedLeadId ? String(selectedLeadId) : ''}
                  onValueChange={(val) => {
                    const lead = leadsList.find((l: any) => String(l.id) === val);
                    if (lead) {
                      const fullName = getLeadDisplayName(lead);
                      setSelectedLeadId(lead.id);
                      setValue('Account_Name', fullName, { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger
                    className={`w-full h-10 border text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none ${
                      errors.Account_Name ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden truncate">
                      <Building className="h-4 w-4 text-slate-400 shrink-0" />
                      {selectedLeadDisplay ? (
                        <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                          {selectedLeadDisplay}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {leadsLoading ? 'Loading leads...' : 'Select a lead'}
                        </span>
                      )}
                    </div>
                  </SelectTrigger>
                  <SelectContent className="max-h-64 overflow-y-auto">
                    {leadsList.map((lead: any) => {
                      const fullName = getLeadDisplayName(lead);
                      const extraCompany = lead.CompanyName && lead.CompanyName !== fullName ? ` (${lead.CompanyName})` : '';
                      return (
                        <SelectItem key={lead.id} value={String(lead.id)}>
                          {fullName}{extraCompany}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {errors.Account_Name && <p className="text-[10px] text-rose-500 font-bold">{errors.Account_Name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Deal Value (EUR) *</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('Amount')}
                    type="number"
                    placeholder="e.g. 50000"
                    className={`h-10 pl-9 ${errors.Amount ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                  />
                </div>
                {errors.Amount && <p className="text-[10px] text-rose-500 font-bold">{errors.Amount.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Probability (%)</Label>
                <Input
                  {...register('Deal_Probablity')}
                  type="number"
                  min="0"
                  max="100"
                  placeholder="e.g. 80"
                  className="h-10 border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Stage *</Label>
                <Select value={watchedStage || ""} onValueChange={(val) => setValue('Deal_Stage', val || '')}>
                  <SelectTrigger className="w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none">
                    <SelectValue placeholder="Select Stage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Qualification">Qualification</SelectItem>
                    <SelectItem value="Proposal">Proposal</SelectItem>
                    <SelectItem value="Negotiation">Negotiation</SelectItem>
                    <SelectItem value="Closed Won">Closed Won</SelectItem>
                    <SelectItem value="Closed Lost">Closed Lost</SelectItem>
                  </SelectContent>
                </Select>
                {errors.Deal_Stage && <p className="text-[10px] text-rose-500 font-bold">{errors.Deal_Stage.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  Expected Close *
                </Label>
                <div className="relative">
                  <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    {...register('ExpClosing_Date')}
                    type="date"
                    className={`h-10 pl-9 ${errors.ExpClosing_Date ? 'border-rose-500' : 'border-slate-200 dark:border-slate-800'}`}
                  />
                </div>
                {errors.ExpClosing_Date && <p className="text-[10px] text-rose-500 font-bold">{errors.ExpClosing_Date.message}</p>}
              </div>

              <div className="space-y-1.5 col-span-full sm:col-span-1">
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Owner *</Label>
                <Select value={watchedOwner || ""} onValueChange={(val) => setValue('Deal_Owner', val || '')}>
                  <SelectTrigger className="w-full h-10 border-slate-200 dark:border-slate-800 text-xs md:text-sm px-3 bg-white dark:bg-slate-900 rounded-lg flex items-center justify-between shadow-none">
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
                {errors.Deal_Owner && <p className="text-[10px] text-rose-500 font-bold">{errors.Deal_Owner.message}</p>}
              </div>

            </div>
          </CardContent>
        </Card>

        {/* Card: Product Linkage — single product per deal */}
        <Card className="border dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-5 border-b dark:border-slate-800 flex items-center gap-2">
            <Package className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Product Linkage
            </h3>
            {dealProduct.productId && (
              <Badge variant="outline" className="text-[10px] font-mono font-bold text-slate-500 bg-slate-50 dark:bg-slate-800">1 item</Badge>
            )}
          </div>
          <CardContent className="p-6">
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3 pl-4">Product / Item</th>
                    <th className="p-3 w-28">Article No</th>
                    <th className="p-3 w-24">UOM</th>
                    <th className="p-3 w-28">Quantity</th>
                    <th className="p-3 w-32">Unit Price</th>
                    <th className="p-3 w-32 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    {/* Product dropdown — only catalog items, no custom */}
                    <td className="p-2.5 pl-4 min-w-[240px]">
                      <Select
                        value={dealProduct.productId ? String(dealProduct.productId) : ''}
                        onValueChange={(val) => val && handleSingleProductSelect(val)}
                      >
                        <SelectTrigger className="w-full h-9 text-xs border-slate-200 dark:border-slate-800">
                          {dealProduct.productName ? (
                            <span className="text-slate-800 dark:text-slate-200 font-medium truncate">
                              {dealProduct.productName}
                            </span>
                          ) : (
                            <span className="text-slate-400">Select a product...</span>
                          )}
                        </SelectTrigger>
                        <SelectContent className="max-h-64 overflow-y-auto">
                          {productCatalog.map((p: any) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {p.p_name}{p.p_article_no ? ` (${p.p_article_no})` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    {/* Article No — read-only */}
                    <td className="p-2.5">
                      <span className="inline-block h-9 px-2.5 flex items-center font-mono text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md min-w-[80px]">
                        {dealProduct.articleNo || <span className="text-slate-300">—</span>}
                      </span>
                    </td>
                    {/* UOM — read-only */}
                    <td className="p-2.5">
                      <span className="inline-block h-9 px-2.5 flex items-center text-xs uppercase text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md min-w-[60px]">
                        {dealProduct.uom || <span className="text-slate-300">—</span>}
                      </span>
                    </td>
                    {/* Quantity */}
                    <td className="p-2.5">
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        value={dealProduct.quantity}
                        onChange={(e) => handleUpdateSingleProduct('quantity', e.target.value)}
                        className="h-9 text-xs text-right border-slate-200 dark:border-slate-800 font-mono"
                      />
                    </td>
                    {/* Unit Price */}
                    <td className="p-2.5">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={dealProduct.unitPrice}
                        onChange={(e) => handleUpdateSingleProduct('unitPrice', e.target.value)}
                        className="h-9 text-xs text-right border-slate-200 dark:border-slate-800 font-mono"
                      />
                    </td>
                    {/* Total */}
                    <td className="p-2.5 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {Number(dealProduct.totalAmount || 0).toLocaleString('en-US', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50/80 dark:bg-slate-800/80 font-bold border-t border-slate-200 dark:border-slate-800">
                  <tr>
                    <td colSpan={5} className="p-3 text-right uppercase tracking-wider text-slate-500 text-[11px]">Total Amount:</td>
                    <td className="p-3 text-right font-mono text-sm" style={{ color: primaryColor }}>
                      {Number(dealProduct.totalAmount || 0).toLocaleString('en-US', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Actions Bar */}
        <div className="flex items-center justify-between gap-4 mt-8 pt-6 border-t dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/marketing/opportunities')}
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
                  {isEditMode ? 'Save Changes' : 'Save Opportunity'}
                </>
              )}
            </Button>
          </div>
        </div>

      </form>
    </motion.div>
  );
}
