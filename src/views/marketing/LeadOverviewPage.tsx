import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useLeadStore } from '@/store/useLeadStore';
import { useStore } from '@/store/useStore';
import { leadService } from '@/services/marketing/leadService';
import { 
  ArrowLeft,
  Pencil,
  UserCheck,
  CheckSquare,
  Mail,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  Phone,
  MapPin,
  Calendar,
  Star,
  Plus,
  ExternalLink,
  FileText,
  PhoneCall,
  MessageSquare,
  PlusCircle,
  Trash2,
  User,
  Target,
  File,
  Download,
  AlertCircle,
  Building,
  Users,
  Compass,
  FileUp,
  Tag,
  ClipboardList,
  Briefcase,
  Package,
  Search,
  Euro,
  ChevronDown,
  ChevronUp,
  Loader2,
  TrendingUp,
  Layers,
  Sparkles,
  Check,
  X,
  RefreshCw,
  Send,
  CheckCheck,
  Copy,
  Reply,
  Paperclip,
  ShieldCheck,
  Clock,
  AtSign
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmationDeleteBox } from '@/components/ui/ConfirmationDeleteBox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Lead } from '@/types/marketing';
import { dealService } from '@/services/marketing/dealService';
import { dropdownService } from '@/services/dropdownService';
import { userService, ApiUser } from '@/services/admin/userService';
import { getCurrencySymbol } from '@/utils/currencyUtils';

// Inline WhatsApp logo SVG
const WhatsAppIcon = () => (
  <svg className="h-4 w-4 text-[#25D366] fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.488 1.459 5.416 1.46h.005c5.566 0 10.1-4.532 10.104-10.1.002-2.699-1.047-5.236-2.951-7.143C17.31 1.464 14.773.415 12.008.415 6.43.415 1.895 4.947 1.892 10.528c-.001 1.93.504 3.81 1.462 5.418L2.35 20.358l4.297-1.204zM17.9 14.852c-.322-.16-.1.9-.323-1.6-.16-.322-.59-.516-.913-.677-.323-.16-1.897-.933-2.18-.1.036-.282-.226-.436-.452-.516-.226-.08-1.516-.403-2.58.548-.823.823-1.37 1.823-1.53 2.1-.16.28-.016.43.124.57.126.126.282.322.42.484.14.16.186.274.28.452.093.18.046.338-.023.5-.069.16-.62 1.484-.855 2.048-.228.55-.458.484-.62.476-.153-.008-.33-.008-.508-.008-.18 0-.476.067-.726-.206-.25-.274-.95-.93-.95-2.27 0-1.34.975-2.637 1.112-2.82.137-.184 1.92-2.93 4.65-4.113.65-.28 1.157-.448 1.553-.573.654-.208 1.25-.178 1.72-.25.525-.078 1.62-.663 1.85-.92.228-.258.228-.48.15-.623-.076-.14-.282-.226-.6-.386z"/>
  </svg>
);

export default function LeadOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { updateLead } = useLeadStore();

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [notes, setNotes] = useState<any[]>([]);
  const [notesLoading, setNotesLoading] = useState<boolean>(false);

  const [activities, setActivities] = useState<any[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState<boolean>(false);

  const fetchLeadNotes = useCallback(async () => {
    if (!id) return;
    setNotesLoading(true);
    try {
      const response = await leadService.getLeadNotes(id);
      const data = response?.results || response?.data || response;
      setNotes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch lead notes", err);
    } finally {
      setNotesLoading(false);
    }
  }, [id]);

  const fetchLeadActivities = useCallback(async () => {
    if (!id) return;
    setActivitiesLoading(true);
    try {
      const response = await leadService.getLeadActivities(id);
      const data = response?.results || response?.data || response;
      const dataList = Array.isArray(data) ? data : [];
      const mapped = dataList.map((act: any, idx: number) => {
        const type = act.Activity_Type || act.ActivityType || act.type || act.Task || 'Activity';
        const details = act.Task_Description || act.Activity_Details || act.ActivityDetails || act.details || act.Task || '';
        
        // Resolve date fallback with Default_Date and Expected_Date
        const rawDate = act.Created_Date || act.Default_Date || act.Activity_Date || act.Expected_Date || act.date || '';
        const date = rawDate ? new Date(rawDate).toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : 'N/A';
        
        // Resolve user display name if Created_By is an object
        let user = '';
        if (act.Created_By && typeof act.Created_By === 'object') {
          user = act.Created_By.display_name || act.Created_By.username || `${act.Created_By.first_name || ''} ${act.Created_By.last_name || ''}`.trim();
        } else {
          user = act.Created_By_Name || act.Created_By || act.user || '';
        }
        
        return {
          id: act.id || act.UserQualifiedLeadsActivities_Id || `act-${idx}`,
          type,
          details,
          date,
          user,
          status: act.status || act.Activity_Status || null,
          raw: act
        };
      });
      setActivities(mapped);
    } catch (err) {
      console.error("Failed to fetch lead activities", err);
    } finally {
      setActivitiesLoading(false);
    }
  }, [id]);

  const fetchLeadEmails = useCallback(async () => {
    if (!id) return;
    setEmailsLoading(true);
    try {
      const response = await leadService.getLeadEmails(id);
      const data = response?.results || response?.data || response;
      setEmails(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch lead emails", err);
    } finally {
      setEmailsLoading(false);
    }
  }, [id]);

  const fetchLeadDetails = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await leadService.getLeadById(id);
      const payloadData = response?.data || response;
      const results = payloadData?.results || (Array.isArray(payloadData) ? payloadData : [payloadData]);
      const item = results[0];
      if (item) {
        const leadStatus = item.Lead_Status ? (item.Lead_Status.charAt(0).toUpperCase() + item.Lead_Status.slice(1)) : 'New';
        const mappedLead: any = {
          rawId: item.id,
          leadIdCode: item.LeadId,
          id: String(item.id || item.LeadId || ''),
          leadName: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          firstName: item.LeadFirstName || '',
          lastName: item.LeadLastName || '',
          companyName: item.CompanyName || 'N/A',
          leadType: item.LeadType || 'From Web',
          leadCategory: item.LeadCategory || 'Customer',
          leadDescription: item.LeadDescription || '',
          leadSource: item.LeadSource || 'Website',
          contactPerson: `${item.LeadFirstName || ''} ${item.LeadLastName || ''}`.trim() || 'No Name',
          email: item.EmailId || '',
          mobileNumber: item.PhoneNo || '',
          country: item.Country || '',
          state: item.State || '',
          city: item.City || '',
          status: leadStatus as any,
          score: item.LeadScore || 0,
          assignedTo: item.Lead_Owner || 'Sales Manager',
          createdAt: item.Created_Date || '',
          updatedAt: item.Updated_Date || '',
          industry: item.Lead_Industry || '',
          website: item.WebsiteURL || '',
          addressLine1: item.BuildingDoorNo || '',
          addressLine2: `${item.StreetName || ''} ${item.AreaName || ''}`.trim(),
          postalCode: item.Pincode || '',
          noOfEmployees: item.LeadNoOfEmployees || 0,
          annualRevenue: item.LeadCompanyTurnOver || 0,
          currency: item.Currency || item.Lead_Json?.currency || 'USD',
          tags: item.Tags || [],
          rating: item.Ratings || 0,
          followUpDate: '',
          buildingDoorNo: item.BuildingDoorNo || '',
          streetName: item.StreetName || '',
          areaName: item.AreaName || '',
          pincode: item.Pincode || '',
          fax: item.Fax || '',
          linkedInProfile: item.LinkedIn_Profile || '',
          twitterProfile: item.Twitter_Profile || '',
        };
        setLead(mappedLead);
      } else {
        setError("Lead not found");
      }
    } catch (err: any) {
      console.error("Failed to load lead details", err);
      setError(err?.message || "Failed to load lead details");
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Deals State
  const [deals, setDeals] = useState<any[]>([]);
  const [dealsLoading, setDealsLoading] = useState<boolean>(false);

  const getDealProduct = (deal: any) => {
    if (!deal?.Deal_Json) return null;
    let json = deal.Deal_Json;
    if (typeof json === 'string') {
      try { json = JSON.parse(json); } catch { return null; }
    }
    if (json?.product && typeof json.product === 'object') return json.product;
    if (Array.isArray(json?.products) && json.products.length > 0) return json.products[0];
    if (Array.isArray(json) && json.length > 0) return json[0];
    return null;
  };

  const fetchLeadDeals = useCallback(async () => {
    if (!id) return;
    setDealsLoading(true);
    try {
      const res = await dealService.getDeals(id);
      // Support all API shapes:
      // 1) { success: true, data: { count: 3, results: [...] } } (DealAdditional endpoint)
      // 2) { results: [...] }
      // 3) { data: [...] }
      // 4) raw array [...]
      const payloadData = res?.data || res;
      const rawList = payloadData?.results || (Array.isArray(payloadData) ? payloadData : (res?.results || (Array.isArray(res) ? res : [])));
      const data = Array.isArray(rawList) ? rawList : [];

      const filtered = data.filter((d: any) => {
        const leadRef = d.Lead_Id;
        if (!leadRef) return true;
        if (typeof leadRef === 'object') {
          return String(leadRef.id) === String(id) || String(leadRef.LeadId) === String(id);
        }
        return String(leadRef) === String(id);
      });
      setDeals(filtered.length > 0 ? filtered : data);
    } catch (err) {
      console.error("Failed to fetch lead deals:", err);
    } finally {
      setDealsLoading(false);
    }
  }, [id]);

  const fetchedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    if (fetchedIdRef.current === id) return;
    fetchedIdRef.current = id;

    // Run parallel fetch for lead overview data
    Promise.allSettled([
      fetchLeadDetails(),
      fetchLeadNotes(),
      fetchLeadEmails(),
      fetchLeadActivities(),
      fetchLeadDeals(),
    ]);
  }, [id, fetchLeadDetails, fetchLeadNotes, fetchLeadEmails, fetchLeadActivities, fetchLeadDeals]);

  // Tab State
  const [activeTab, setActiveTab] = useState<string>('Overview');

  // Deal Search, Filters, and Expansion State
  const [dealSearchQuery, setDealSearchQuery] = useState<string>('');
  const [dealStageFilter, setDealStageFilter] = useState<string>('All');
  const [expandedDealIds, setExpandedDealIds] = useState<Record<string, boolean>>({});

  // Deal Creation & Edit Dialog State
  const [isDealModalOpen, setIsDealModalOpen] = useState(false);
  const [editingDealId, setEditingDealId] = useState<string | number | null>(null);
  const [dealForm, setDealForm] = useState({
    Deal_Name: '',
    Deal_Stage: 'Qualification',
    Deal_Type: 'New Business',
    Deal_Owner: '',
    ExpClosing_Date: '',
    Deal_Probablity: '50',
    Lead_Source: 'Website',
    Deal_Note: '',
  });

  interface DealProductItem {
    id?: string;
    productId?: number | string;
    productName: string;
    articleNo?: string;
    uom?: string;
    quantity: number;
    unitPrice: number;
    totalAmount: number;
    notes?: string;
  }

  const [dealProduct, setDealProduct] = useState<DealProductItem>({
    productId: '',
    productName: '',
    articleNo: '',
    uom: 'PCS',
    quantity: 1,
    unitPrice: 0,
    totalAmount: 0
  });
  const [productSearch, setProductSearch] = useState<string>('');
  const [isProductSelectOpen, setIsProductSelectOpen] = useState<boolean>(false);
  const [productsLoading, setProductsLoading] = useState<boolean>(false);
  const [dealSubmitting, setDealSubmitting] = useState(false);
  const [dealToDelete, setDealToDelete] = useState<any | null>(null);
  const [isDeletingDeal, setIsDeletingDeal] = useState(false);

  // Dynamic Products and Users Dropdown Data
  const [productCatalog, setProductCatalog] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<ApiUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const loadProducts = useCallback(async (forceRefresh = false) => {
    setProductsLoading(true);
    try {
      const res: any = await dropdownService.getProducts(forceRefresh);
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) {
        setProductCatalog(list);
      }
    } catch (err) {
      console.error("Failed to load products for deal linkage:", err);
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) {
      return productCatalog.slice(0, 60);
    }
    const q = productSearch.toLowerCase().trim();
    return productCatalog
      .filter((p: any) => {
        const name = (p.p_name || '').toLowerCase();
        const art = (p.p_article_no || '').toLowerCase();
        const desc = (p.p_description || '').toLowerCase();
        const cat = (p.p_category?.cat_name || '').toLowerCase();
        return name.includes(q) || art.includes(q) || desc.includes(q) || cat.includes(q);
      })
      .slice(0, 60);
  }, [productCatalog, productSearch]);

  const loadUsers = useCallback(async () => {
    if (usersList.length > 0) return;
    setUsersLoading(true);
    try {
      const res: any = await dropdownService.getSalesPersons();
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      if (Array.isArray(list) && list.length > 0) {
        setUsersList(list);
      } else {
        const uRes: any = await userService.getUsers(1, '', 'All', 1000);
        setUsersList(uRes?.results || (Array.isArray(uRes) ? uRes : []));
      }
    } catch (err) {
      console.error("Failed to load users via dropdownService, falling back:", err);
      try {
        const uRes: any = await userService.getUsers(1, '', 'All', 1000);
        setUsersList(uRes?.results || (Array.isArray(uRes) ? uRes : []));
      } catch (fErr) {
        console.error("Failed to load users for owner dropdown:", fErr);
      }
    } finally {
      setUsersLoading(false);
    }
  }, [usersList.length]);

  // Lazy load products (240KB+) and users list only when the deal dialog is opened
  useEffect(() => {
    if (isDealModalOpen) {
      if (productCatalog.length === 0) {
        loadProducts();
      }
      if (usersList.length === 0) {
        loadUsers();
      }
    }
  }, [isDealModalOpen, productCatalog.length, usersList.length, loadProducts, loadUsers]);

  const getUserDisplayName = (u: any) => {
    if (!u) return '';
    return u.display_name || `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || `User #${u.id}`;
  };

  const getUserInitials = (name: string) => {
    return (name || '')
      .split(' ')
      .map(part => part[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() || 'U';
  };

  const formatCurrency = (val: number | string | undefined | null) => {
    const num = Number(val) || 0;
    return num.toLocaleString('en-US', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  };

  const getDealStageBadge = (stage: string) => {
    const s = (stage || '').toLowerCase();
    if (s.includes('won')) return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400';
    if (s.includes('lost')) return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30 dark:text-rose-400';
    if (s.includes('negotiat')) return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400';
    if (s.includes('proposal')) return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400';
    return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400';
  };

  const handleOpenCreateDealModal = () => {
    setEditingDealId(null);
    const defaultOwner = lead?.assignedTo || (usersList[0] ? getUserDisplayName(usersList[0]) : '');
    setDealForm({
      Deal_Name: `${lead?.companyName && lead.companyName !== 'N/A' ? lead.companyName : (lead?.leadName || 'Lead')} - Deal`,
      Deal_Stage: 'Qualification',
      Deal_Type: 'New Business',
      Deal_Owner: defaultOwner,
      ExpClosing_Date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      Deal_Probablity: '50',
      Lead_Source: lead?.leadSource || 'Website',
      Deal_Note: '',
    });
    setDealProduct({
      productId: '',
      productName: '',
      articleNo: '',
      uom: 'PCS',
      quantity: 1,
      unitPrice: 0,
      totalAmount: 0
    });
    setProductSearch('');
    setIsProductSelectOpen(false);
    if (productCatalog.length === 0) {
      loadProducts(true);
    }
    setIsDealModalOpen(true);
  };

  const handleOpenEditDealModal = (deal: any) => {
    setEditingDealId(deal.id);
    setDealForm({
      Deal_Name: deal.Deal_Name || '',
      Deal_Stage: deal.Deal_Stage || 'Qualification',
      Deal_Type: deal.Deal_Type || 'New Business',
      Deal_Owner: deal.Deal_Owner || '',
      ExpClosing_Date: deal.ExpClosing_Date ? deal.ExpClosing_Date.split('T')[0] : '',
      Deal_Probablity: deal.Deal_Probablity ? String(deal.Deal_Probablity).replace('%', '') : '50',
      Lead_Source: deal.Lead_Source || 'Website',
      Deal_Note: deal.Deal_Note || '',
    });

    const savedProd = getDealProduct(deal);
    if (savedProd) {
      setDealProduct({
        productId: savedProd.productId || (savedProd.productName ? 'custom' : ''),
        productName: savedProd.productName || '',
        articleNo: savedProd.articleNo || '',
        uom: savedProd.uom || 'PCS',
        quantity: Number(savedProd.quantity) || 1,
        unitPrice: Number(savedProd.unitPrice) || 0,
        totalAmount: Number(savedProd.totalAmount) || Number(deal.Amount) || 0,
        notes: savedProd.notes || ''
      });
    } else {
      setDealProduct({
        productId: '',
        productName: '',
        articleNo: '',
        uom: 'PCS',
        quantity: 1,
        unitPrice: Number(deal.Amount) || 0,
        totalAmount: Number(deal.Amount) || 0
      });
    }
    setProductSearch('');
    setIsProductSelectOpen(false);
    if (productCatalog.length === 0) {
      loadProducts(true);
    }
    setIsDealModalOpen(true);
  };

  const handleDealProductSelect = (p: any) => {
    if (!p) return;
    const pName = p.p_name || '';
    const pArticle = p.p_article_no || '';
    const pUom = p.p_uom?.uom_name || p.p_packing_quantity_uom || 'PCS';
    setDealProduct(prev => {
      const q = Number(prev.quantity) || 1;
      const price = Number(prev.unitPrice) || 0;
      return {
        ...prev,
        productId: p.id,
        productName: pName,
        articleNo: pArticle,
        uom: pUom,
        totalAmount: Math.round(q * price * 100) / 100
      };
    });
    setIsProductSelectOpen(false);
    setProductSearch('');
  };

  const handleSelectCustomProduct = () => {
    setDealProduct(prev => ({
      ...prev,
      productId: 'custom',
      productName: '',
      articleNo: '',
      uom: 'PCS'
    }));
    setIsProductSelectOpen(false);
    setProductSearch('');
  };

  const handleUpdateProductQuantity = (qty: number) => {
    const q = isNaN(qty) || qty < 1 ? 1 : qty;
    setDealProduct(prev => ({
      ...prev,
      quantity: q,
      totalAmount: Math.round(q * (Number(prev.unitPrice) || 0) * 100) / 100
    }));
  };

  const handleUpdateProductUnitPrice = (price: number) => {
    const p = isNaN(price) || price < 0 ? 0 : price;
    setDealProduct(prev => ({
      ...prev,
      unitPrice: p,
      totalAmount: Math.round((Number(prev.quantity) || 1) * p * 100) / 100
    }));
  };

  const handleSaveDeal = async () => {
    if (!dealForm.Deal_Name.trim()) {
      toast.error("Please enter a Deal Name");
      return;
    }
    if (!dealForm.Deal_Owner) {
      toast.error("Please select a Deal Owner");
      return;
    }

    setDealSubmitting(true);
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '30030', 10);
      const leadPk = (lead as any)?.rawId || lead?.id || id;
      const numericLeadId = Number(leadPk);

      const calculatedTotal = Math.round(dealProduct.totalAmount || ((dealProduct.quantity || 1) * (dealProduct.unitPrice || 0)));

      const productPayload = {
        productId: dealProduct.productId === 'custom' ? null : (dealProduct.productId || null),
        productName: dealProduct.productName || 'General Product',
        articleNo: dealProduct.articleNo || '',
        uom: dealProduct.uom || 'PCS',
        quantity: Number(dealProduct.quantity) || 1,
        unitPrice: Number(dealProduct.unitPrice) || 0,
        totalAmount: calculatedTotal,
        notes: dealProduct.notes || ''
      };

      const payload: any = {
        Deal_Name: dealForm.Deal_Name.trim(),
        Account_Name: lead?.companyName && lead.companyName !== 'N/A' ? lead.companyName : (lead?.leadName || 'General Account'),
        Lead_Id: !isNaN(numericLeadId) ? numericLeadId : null,
        Lead_Name: lead?.leadName || `${lead?.firstName || ''} ${lead?.lastName || ''}`.trim(),
        Contact_Person: lead?.contactPerson || lead?.leadName,
        Phoene: lead?.mobileNumber || '',
        Amount: calculatedTotal,
        Deal_Owner: dealForm.Deal_Owner,
        Deal_Stage: dealForm.Deal_Stage,
        Deal_Type: dealForm.Deal_Type || 'New Business',
        ExpClosing_Date: dealForm.ExpClosing_Date ? `${dealForm.ExpClosing_Date}T12:00:00Z` : new Date().toISOString(),
        Deal_Probablity: `${dealForm.Deal_Probablity}%`,
        Probability_Id: parseInt(dealForm.Deal_Probablity, 10) || 50,
        Lead_Source: dealForm.Lead_Source || lead?.leadSource || 'Website',
        Deal_Note: dealForm.Deal_Note || '',
        Deal_Json: {
          product: productPayload,
          products: [productPayload]
        },
        Active_Flag: true,
        Is_Deleted: false,
        Updated_By: currentUserId
      };

      if (editingDealId) {
        payload.id = editingDealId;
        await dealService.updateDeal(editingDealId, payload);
        toast.success("Deal updated successfully!");
      } else {
        payload.Created_By = currentUserId;
        await dealService.createDeal(payload);
        toast.success("Deal created with linked products successfully!");
      }

      setIsDealModalOpen(false);
      fetchLeadDeals();
    } catch (err: any) {
      console.error("Failed to save deal:", err);
      toast.error(err?.response?.data?.message || err?.message || "Failed to save deal");
    } finally {
      setDealSubmitting(false);
    }
  };

  const handleConfirmDeleteDeal = async () => {
    if (!dealToDelete) return;
    setIsDeletingDeal(true);
    try {
      await dealService.deleteDeal(dealToDelete.id);
      toast.success("Deal removed successfully");
      setDealToDelete(null);
      fetchLeadDeals();
    } catch (err) {
      console.error("Failed to delete deal:", err);
      toast.error("Failed to delete deal");
    } finally {
      setIsDeletingDeal(false);
    }
  };

  const toggleDealExpanded = (dealId: string | number) => {
    setExpandedDealIds(prev => ({
      ...prev,
      [String(dealId)]: !prev[String(dealId)]
    }));
  };

  // Input states for widgets
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');

  const [showAddNote, setShowAddNote] = useState(false);
  const [newNoteSubject, setNewNoteSubject] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');

  const [editingNoteId, setEditingNoteId] = useState<string | number | null>(null);
  const [editNoteSubject, setEditNoteSubject] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [noteIdToDelete, setNoteIdToDelete] = useState<string | number | null>(null);
  const [isDeletingNote, setIsDeletingNote] = useState(false);

  // Activity CRUD states
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newActivityTask, setNewActivityTask] = useState('');
  const [newActivityDescription, setNewActivityDescription] = useState('');
  const [newActivityExpectedDate, setNewActivityExpectedDate] = useState('');
  const [newActivityExpectedTime, setNewActivityExpectedTime] = useState('');
  const [newActivityType, setNewActivityType] = useState('Call');
  const [newActivityAddReminder, setNewActivityAddReminder] = useState(false);
  const [newReminderDueDate, setNewReminderDueDate] = useState('');
  const [newReminderMessage, setNewReminderMessage] = useState('');
  const [newReminderRepeat, setNewReminderRepeat] = useState(false);

  const [editingActivityId, setEditingActivityId] = useState<string | number | null>(null);
  const [editActivityTask, setEditActivityTask] = useState('');
  const [editActivityDescription, setEditActivityDescription] = useState('');
  const [editActivityExpectedDate, setEditActivityExpectedDate] = useState('');
  const [editActivityExpectedTime, setEditActivityExpectedTime] = useState('');
  const [editActivityType, setEditActivityType] = useState('Call');
  const [editActivityAddReminder, setEditActivityAddReminder] = useState(false);
  const [editReminderDueDate, setEditReminderDueDate] = useState('');
  const [editReminderMessage, setEditReminderMessage] = useState('');
  const [editReminderRepeat, setEditReminderRepeat] = useState(false);

  const [isActivityDeleteDialogOpen, setIsActivityDeleteDialogOpen] = useState(false);
  const [activityIdToDelete, setActivityIdToDelete] = useState<string | number | null>(null);
  const [isDeletingActivity, setIsDeletingActivity] = useState(false);


  const [emails, setEmails] = useState<any[]>([]);
  const [emailsLoading, setEmailsLoading] = useState<boolean>(false);

  const [showAddEmail, setShowAddEmail] = useState(false);
  const [newEmailSubject, setNewEmailSubject] = useState('');
  const [newEmailBody, setNewEmailBody] = useState('');
  const [newEmailReceiver, setNewEmailReceiver] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSearchQuery, setEmailSearchQuery] = useState('');
  const [newEmailCc, setNewEmailCc] = useState('');
  const [showCc, setShowCc] = useState(false);

  const [editingEmailId, setEditingEmailId] = useState<string | number | null>(null);
  const [editEmailSubject, setEditEmailSubject] = useState('');
  const [editEmailBody, setEditEmailBody] = useState('');
  const [editEmailReceiver, setEditEmailReceiver] = useState('');

  const [isEmailDeleteDialogOpen, setIsEmailDeleteDialogOpen] = useState(false);
  const [emailIdToDelete, setEmailIdToDelete] = useState<string | number | null>(null);
  const [isDeletingEmail, setIsDeletingEmail] = useState(false);

  const filteredEmails = useMemo(() => {
    if (!emailSearchQuery.trim()) return emails;
    const q = emailSearchQuery.toLowerCase().trim();
    return emails.filter((em: any) => {
      const subject = (em.MailSubject || '').toLowerCase();
      const body = (em.MailBody || '').toLowerCase();
      const receiver = (em.RecevierMailId || '').toLowerCase();
      return subject.includes(q) || body.includes(q) || receiver.includes(q);
    });
  }, [emails, emailSearchQuery]);

  const [showAddTag, setShowAddTag] = useState(false);
  const [newTagText, setNewTagText] = useState('');

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500 gap-4">
        <div className="h-8 w-8 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
        <span className="text-sm font-medium">Loading lead details...</span>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500 gap-4">
        <AlertCircle className="h-12 w-12 text-rose-500" />
        <h2 className="text-xl font-bold">{error || "Lead Not Found"}</h2>
        <Button onClick={() => navigate('/marketing/leads')}>Back to Leads</Button>
      </div>
    );
  }

  // Use fetched activities if available, otherwise fall back to mock data
  const displayActivities = activities.length > 0 ? activities : [
    { id: 'ACT-D1', type: 'Lead Created', details: 'Lead record initialized in pool.', date: lead.createdAt ? `${new Date(lead.createdAt).toLocaleDateString()} 10:00 AM` : 'N/A', user: lead.assignedTo },
    { id: 'ACT-D2', type: 'System Audit', details: 'Assigned automatically to representative.', date: lead.createdAt ? `${new Date(lead.createdAt).toLocaleDateString()} 10:05 AM` : 'N/A' }
  ];

  const tasksList = lead.tasksList || [
    { id: 'TSK-D1', title: 'Introduce services & schedule call', dueDate: lead.followUpDate || 'June 10, 2026', completed: false, owner: lead.assignedTo },
    { id: 'TSK-D2', title: 'Verify client requirements details', dueDate: 'June 15, 2026', completed: false, owner: lead.assignedTo }
  ];

  const notesList = lead.notesList || [
    { id: 'NTE-D1', content: 'Prospective buyer showing interest. Needs further follow-up call.', date: lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : 'N/A', user: lead.assignedTo }
  ];

  const documentsList = lead.documentsList || [
    { id: 'DOC-D1', name: 'Proposal Template.pdf', date: lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() : 'N/A', type: 'pdf' }
  ];

  const tags = lead.tags || [];
  const rating = lead.rating || 0;
  const followUpDate = lead.followUpDate || '';
  const companySize = lead.companySize || '';

  // Toggle checklist tasks
  const handleToggleTask = (taskId: string, checked: boolean) => {
    let updatedTasks = [...tasksList];
    const taskIndex = updatedTasks.findIndex(t => t.id === taskId);
    if (taskIndex > -1) {
      updatedTasks[taskIndex] = { ...updatedTasks[taskIndex], completed: checked };
      updateLead(lead.id, { tasksList: updatedTasks });
      toast.success(`Task "${updatedTasks[taskIndex].title}" marked as ${checked ? 'completed' : 'incomplete'}`);
    }
  };

  // Add items functions
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const newTask = {
      id: `TSK-${Date.now()}`,
      title: newTaskTitle,
      dueDate: newTaskDueDate || 'No Due Date',
      completed: false,
      owner: lead.assignedTo
    };
    updateLead(lead.id, { tasksList: [newTask, ...tasksList] });
    toast.success(`Task "${newTaskTitle}" created successfully!`);
    setNewTaskTitle('');
    setNewTaskDueDate('');
    setShowAddTask(false);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent.trim() || !lead?.id) return;
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      await leadService.createLeadNote({
        LeadNotes_Id: "",
        Subject: newNoteSubject.trim() || "Discussion Note",
        Notes: newNoteContent,
        Active_Flag: true,
        Is_Deleted: false,
        Created_Date: new Date().toISOString(),
        Updated_Date: new Date().toISOString(),
        Lead_Id: Number(lead.id),
        Created_By: currentUserId,
        Updated_By: currentUserId
      });
      toast.success('Note added successfully!');
      setNewNoteSubject('');
      setNewNoteContent('');
      setShowAddNote(false);
      fetchLeadNotes();
    } catch (err) {
      console.error(err);
      toast.error('Failed to add note');
    }
  };

  const handleUpdateNote = async (e: React.FormEvent, note: any) => {
    e.preventDefault();
    if (!editNoteContent.trim()) return;
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      await leadService.updateLeadNote({
        id: note.id,
        LeadNotes_Id: note.LeadNotes_Id || "",
        Subject: editNoteSubject.trim() || "Discussion Note",
        Notes: editNoteContent,
        Active_Flag: note.Active_Flag !== undefined ? note.Active_Flag : true,
        Is_Deleted: note.Is_Deleted !== undefined ? note.Is_Deleted : false,
        Created_Date: note.Created_Date || new Date().toISOString(),
        Updated_Date: new Date().toISOString(),
        Lead_Id: note.Lead_Id,
        Created_By: note.Created_By,
        Updated_By: currentUserId
      });
      toast.success('Note updated successfully!');
      setEditingNoteId(null);
      fetchLeadNotes();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update note');
    }
  };

  const handleDeleteNote = (noteId: string | number) => {
    setNoteIdToDelete(noteId);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDeleteNote = async () => {
    if (!noteIdToDelete) return;
    setIsDeletingNote(true);
    try {
      await leadService.deleteLeadNote(noteIdToDelete);
      toast.success('Note deleted successfully!');
      setIsDeleteDialogOpen(false);
      setNoteIdToDelete(null);
      fetchLeadNotes();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete note');
    } finally {
      setIsDeletingNote(false);
    }
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTask.trim() || !lead?.id) return;
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      
      const payload: any = {
        Lead_Id: Number(lead.id),
        Task: newActivityTask.trim(),
        Task_Description: newActivityDescription.trim(),
        Expected_Date: newActivityExpectedDate || new Date().toISOString().split('T')[0],
        Expected_Time: newActivityExpectedTime ? `${newActivityExpectedTime}:00`.substring(0, 8) : new Date().toTimeString().split(' ')[0],
        Activity_Type: newActivityType,
        Active_Flag: true,
        Is_Deleted: false,
        Created_By: currentUserId,
        Updated_By: currentUserId,
      };

      if (newActivityAddReminder) {
        payload.Reminder_Payload = {
          RemainderDueDate: newReminderDueDate || newActivityExpectedDate || new Date().toISOString().split('T')[0],
          Repeat_EveryDay: newReminderRepeat,
          DueDate: newReminderDueDate || newActivityExpectedDate || new Date().toISOString().split('T')[0],
          ReminderFor: newActivityTask.trim().substring(0, 100),
          RemainderMessage: newReminderMessage.trim() || newActivityDescription.trim(),
          Status: "Pending"
        };
      }

      await leadService.createLeadActivity(payload);
      toast.success('Activity created successfully!');
      
      // Reset state
      setNewActivityTask('');
      setNewActivityDescription('');
      setNewActivityExpectedDate('');
      setNewActivityExpectedTime('');
      setNewActivityType('Call');
      setNewActivityAddReminder(false);
      setNewReminderDueDate('');
      setNewReminderMessage('');
      setNewReminderRepeat(false);
      setShowAddActivity(false);
      
      fetchLeadActivities();
    } catch (err) {
      console.error(err);
      toast.error('Failed to create activity');
    }
  };

  const handleUpdateActivity = async (e: React.FormEvent, act: any) => {
    e.preventDefault();
    if (!editActivityTask.trim()) return;
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      
      const payload: any = {
        id: act.id,
        Lead_Id: Number(lead.id),
        Task: editActivityTask.trim(),
        Task_Description: editActivityDescription.trim(),
        Expected_Date: editActivityExpectedDate || new Date().toISOString().split('T')[0],
        Expected_Time: editActivityExpectedTime ? `${editActivityExpectedTime}:00`.substring(0, 8) : new Date().toTimeString().split(' ')[0],
        Activity_Type: editActivityType,
        Active_Flag: true,
        Is_Deleted: false,
        Created_By: act.Created_By || currentUserId,
        Updated_By: currentUserId,
      };

      if (editActivityAddReminder) {
        payload.Reminder_Payload = {
          RemainderDueDate: editReminderDueDate || editActivityExpectedDate || new Date().toISOString().split('T')[0],
          Repeat_EveryDay: editReminderRepeat,
          DueDate: editReminderDueDate || editActivityExpectedDate || new Date().toISOString().split('T')[0],
          ReminderFor: editActivityTask.trim().substring(0, 100),
          RemainderMessage: editReminderMessage.trim() || editActivityDescription.trim(),
          Status: "Pending"
        };
      }

      await leadService.updateLeadActivity(payload);
      toast.success('Activity updated successfully!');
      
      setEditingActivityId(null);
      fetchLeadActivities();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update activity');
    }
  };

  const handleDeleteActivity = (activityId: string | number) => {
    setActivityIdToDelete(activityId);
    setIsActivityDeleteDialogOpen(true);
  };

  const handleConfirmDeleteActivity = async () => {
    if (!activityIdToDelete) return;
    setIsDeletingActivity(true);
    try {
      await leadService.deleteLeadActivity(activityIdToDelete);
      toast.success('Activity deleted successfully!');
      setIsActivityDeleteDialogOpen(false);
      setActivityIdToDelete(null);
      fetchLeadActivities();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete activity');
    } finally {
      setIsDeletingActivity(false);
    }
  };

  const handleAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmailSubject.trim() || !newEmailBody.trim() || !newEmailReceiver.trim() || !lead?.id) return;
    setIsSendingEmail(true);
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      const res = await leadService.createLeadEmail({
        MailId: "",
        MailSubject: newEmailSubject.trim(),
        MailBody: newEmailBody.trim(),
        file: null,
        RecevierMailId: newEmailReceiver.trim(),
        cc: newEmailCc.trim() || undefined,
        NoofTimesMailOpened: 0,
        NoofTimesMailClicked: 0,
        NoofTimesFileisDownloaded: 0,
        RecevierResponded: false,
        MailBouned: false,
        MailReplied: false,
        MailSentDate: new Date().toISOString().split('T')[0],
        Created_Date: new Date().toISOString(),
        Updated_Date: new Date().toISOString(),
        Lead_Id: Number(lead.id),
        Created_By: currentUserId,
        Updated_By: currentUserId
      });
      if (res?.email_sent === false && res?.mail_error) {
        toast.error(`Email saved, but dispatch failed: ${res.mail_error}`);
      } else {
        toast.success('Email sent successfully!');
      }
      setNewEmailSubject('');
      setNewEmailBody('');
      setNewEmailReceiver('');
      setNewEmailCc('');
      setShowCc(false);
      setShowAddEmail(false);
      fetchLeadEmails();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.mail_error || err.response?.data?.Error || err.message || 'Failed to send email');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const applyEmailTemplate = (templateType: 'followup' | 'intro' | 'meeting' | 'pricing') => {
    const leadName = lead?.contactPerson || lead?.firstName || 'there';
    const company = lead?.companyName && lead.companyName !== 'N/A' ? lead.companyName : 'your company';

    switch (templateType) {
      case 'followup':
        setNewEmailSubject(`Following up on our discussion - ${company}`);
        setNewEmailBody(`Hi ${leadName},\n\nI hope you are having a productive week.\n\nI wanted to quickly follow up on our previous conversation regarding solutions for ${company}. Let me know if you had any thoughts or if you need any additional details from our end.\n\nLooking forward to hearing from you!\n\nBest regards,\nSales & Marketing Team`);
        break;
      case 'intro':
        setNewEmailSubject(`Introduction: Business Solutions for ${company}`);
        setNewEmailBody(`Dear ${leadName},\n\nThank you for connecting with us. We specialize in providing comprehensive ERP, supply chain, and trade management platforms tailored to optimize operations for companies like ${company}.\n\nWould you be open for a brief 10-minute introduction call this week?\n\nBest regards,\nSales & Marketing Team`);
        break;
      case 'meeting':
        setNewEmailSubject(`Quick Demo / Meeting Request with ${company}`);
        setNewEmailBody(`Hi ${leadName},\n\nCould we schedule a quick 15-minute call this week to walk you through our platform and discuss how we can assist ${company} with your upcoming requirements?\n\nPlease let me know your preferred time slot.\n\nBest regards,\nSales & Marketing Team`);
        break;
      case 'pricing':
        setNewEmailSubject(`Commercial Overview & Features - ${company}`);
        setNewEmailBody(`Dear ${leadName},\n\nAs discussed, please find our commercial overview and service features outlined for ${company}.\n\nPlease let us know if you would like to proceed with a customized quotation or have specific volume requirements.\n\nBest regards,\nSales & Marketing Team`);
        break;
    }
  };

  const insertGreeting = () => {
    const leadName = lead?.contactPerson || lead?.firstName || 'there';
    setNewEmailBody(prev => (prev ? `Dear ${leadName},\n\n` + prev : `Dear ${leadName},\n\n`));
  };

  const insertSignoff = () => {
    setNewEmailBody(prev => (prev ? prev + `\n\nBest regards,\nSales & Marketing Team` : `Best regards,\nSales & Marketing Team`));
  };

  const handleReplyToEmail = (email: any) => {
    setActiveTab('Emails');
    setShowAddEmail(true);
    setNewEmailReceiver(email.RecevierMailId || lead?.email || '');
    const subjectPrefix = (email.MailSubject || '').startsWith('RE:') ? '' : 'RE: ';
    setNewEmailSubject(`${subjectPrefix}${email.MailSubject || 'Message'}`);
    setNewEmailBody(`\n\n--- On ${email.MailSentDate || 'previous message'}, to ${email.RecevierMailId} wrote ---\n> ${email.MailBody || ''}`);
  };

  const handleCopyEmailContent = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success('Email content copied to clipboard');
  };

  const handleUpdateEmail = async (e: React.FormEvent, email: any) => {
    e.preventDefault();
    if (!editEmailSubject.trim() || !editEmailBody.trim() || !editEmailReceiver.trim()) return;
    try {
      const currentUserId = parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '0', 10);
      await leadService.updateLeadEmail({
        id: email.id,
        MailId: email.MailId || "",
        MailSubject: editEmailSubject.trim(),
        MailBody: editEmailBody.trim(),
        file: email.file || null,
        RecevierMailId: editEmailReceiver.trim(),
        NoofTimesMailOpened: email.NoofTimesMailOpened || 0,
        NoofTimesMailClicked: email.NoofTimesMailClicked || 0,
        NoofTimesFileisDownloaded: email.NoofTimesFileisDownloaded || 0,
        RecevierResponded: email.RecevierResponded !== undefined ? email.RecevierResponded : false,
        MailBouned: email.MailBouned !== undefined ? email.MailBouned : false,
        MailReplied: email.MailReplied !== undefined ? email.MailReplied : false,
        MailSentDate: email.MailSentDate || new Date().toISOString().split('T')[0],
        Created_Date: email.Created_Date || new Date().toISOString(),
        Updated_Date: new Date().toISOString(),
        Lead_Id: email.Lead_Id,
        Created_By: email.Created_By,
        Updated_By: currentUserId
      });
      toast.success('Email updated successfully!');
      setEditingEmailId(null);
      fetchLeadEmails();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update email');
    }
  };

  const handleDeleteEmail = (emailId: string | number) => {
    setEmailIdToDelete(emailId);
    setIsEmailDeleteDialogOpen(true);
  };

  const handleConfirmDeleteEmail = async () => {
    if (!emailIdToDelete) return;
    setIsDeletingEmail(true);
    try {
      await leadService.deleteLeadEmail(emailIdToDelete);
      toast.success('Email deleted successfully!');
      setIsEmailDeleteDialogOpen(false);
      setEmailIdToDelete(null);
      fetchLeadEmails();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete email');
    } finally {
      setIsDeletingEmail(false);
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagText.trim()) return;
    if (tags.includes(newTagText.trim())) {
      toast.error('Tag already exists');
      return;
    }
    const updatedTags = [...tags, newTagText.trim()];
    updateLead(lead.id, { tags: updatedTags });
    toast.success(`Tag "${newTagText.trim()}" added.`);
    setNewTagText('');
    setShowAddTag(false);
  };

  const handleSimulateDocumentUpload = () => {
    const docNames = ['Purchase Order draft.pdf', 'Technical specs.pdf', 'Service Level Agreement.pdf'];
    const randomName = docNames[Math.floor(Math.random() * docNames.length)];
    const newDoc = {
      id: `DOC-${Date.now()}`,
      name: randomName,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      type: 'pdf'
    };
    updateLead(lead.id, { documentsList: [newDoc, ...documentsList] });
    toast.success(`Document "${randomName}" uploaded successfully!`);
  };

  // Avatar Helpers
  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  const getAvatarColor = (name: string) => {
    if (name === 'Aarav Rao') return 'bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900/30';
    return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/30';
  };

  const getOwnerInitials = (owner: string) => {
    return owner.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
  };

  const getOwnerBgColor = (owner: string) => {
    if (owner === 'John Smith') return 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-400';
    if (owner === 'Sarah Davis') return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400';
    return 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400';
  };

  const statusStyles: Record<string, string> = {
    'New': 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30',
    'Contacted': 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30',
    'Qualified': 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900/30',
    'Unqualified': 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30',
    'Proposal Sent': 'bg-rose-50 text-rose-500 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30',
    'Negotiation': 'bg-sky-50 text-sky-500 border-sky-100 dark:bg-sky-950/20 dark:text-sky-400 dark:border-sky-900/30',
    'Converted': 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30',
    'Disqualified': 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    'Nurturing': 'bg-pink-50 text-pink-500 border-pink-100 dark:bg-pink-950/20 dark:text-pink-400 dark:border-pink-900/30'
  };

  const tabsList = [
    { name: 'Overview', count: null },
    { name: 'Deals', count: deals.length },
    { name: 'Activity', count: activities.length },
    { name: 'Emails', count: emails.length },
    { name: 'Notes', count: notes.length },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Top Header Row with Back Button & Breadcrumbs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button 
            variant="outline" 
            size="icon" 
            className="h-10 w-10 rounded-full border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            onClick={() => navigate('/marketing/leads')}
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </Button>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-0.5">
              <NavLink to="/marketing/leads" className="hover:text-slate-600 transition-colors">Leads</NavLink>
              <span>&gt;</span>
              <span>Lead Overview</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Lead Overview</h1>
          </div>
        </div>

        {/* Global actions */}
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300"
            onClick={() => navigate(`/marketing/leads/edit/${lead.id}`)}
          >
            <Pencil className="h-4 w-4" /> Edit Lead
          </Button>
          <Button 
            variant="outline" 
            className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
            onClick={() => navigate(`/marketing/opportunities/create?leadId=${lead?.id}`)}
          >
            <Briefcase className="h-4 w-4 text-blue-600" /> Add Deal
          </Button>
          <Button variant="outline" className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300" onClick={() => setShowAddTask(true)}>
            <CheckSquare className="h-4 w-4" /> Add Task
          </Button>
          <Button 
            variant="outline" 
            className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300" 
            onClick={() => {
              setActiveTab('Emails');
              setShowAddEmail(true);
              if (lead?.email) {
                setNewEmailReceiver(lead.email);
              }
            }}
          >
            <Mail className="h-4 w-4" /> Send Email
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger render={
              <Button variant="outline" size="icon" className="h-9.5 w-9.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                <MoreHorizontal className="h-4.5 w-4.5 text-slate-500" />
              </Button>
            } />
            <DropdownMenuContent align="end" className="w-48 dark:bg-slate-900 border dark:border-slate-800">
              <DropdownMenuItem onClick={() => toast.info('Merge lead')}>
                <Compass className="h-4 w-4 mr-2" /> Merge Lead
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info('Add to campaign')}>
                <Target className="h-4 w-4 mr-2" /> Add to Campaign
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          <div className="flex items-center gap-1 ml-2 border-l dark:border-slate-800 pl-3">
            <Button variant="outline" size="icon" className="h-9.5 w-9.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl" disabled>
              <ChevronLeft className="h-4 w-4 text-slate-500" />
            </Button>
            <Button variant="outline" size="icon" className="h-9.5 w-9.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl" disabled>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs p-6 flex flex-col lg:flex-row gap-6 justify-between items-start">
        {/* Left Side: Avatar & Core info */}
        <div className="flex gap-4 items-start w-full lg:w-auto">
          <div className={`h-16 w-16 rounded-full flex items-center justify-center font-extrabold text-xl shrink-0 ${getAvatarColor(lead.leadName)}`}>
            {getInitials(lead.leadName)}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">{lead.leadName}</h2>
              <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 uppercase ${statusStyles[lead.status]}`}>
                {lead.status}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-slate-400">
              {lead.companyName} &bull; {lead.industry || 'Tech Sector'}
            </p>
            
            <div className="space-y-1.5 pt-1 text-slate-600 dark:text-slate-400 font-medium text-xs">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('Emails');
                    setShowAddEmail(true);
                    if (lead?.email) {
                      setNewEmailReceiver(lead.email);
                    }
                  }}
                  className="hover:text-blue-500 transition-colors font-semibold cursor-pointer text-left"
                  title="Click to compose email"
                >
                  {lead.email}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold">{lead.mobileNumber}</span>
                {lead.mobileNumber && (
                  <a 
                    href={`https://wa.me/${lead.mobileNumber.replace(/[^0-9]/g, '')}`} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="p-0.5 hover:bg-emerald-50 rounded-full transition-colors"
                  >
                    <WhatsAppIcon />
                  </a>
                )}
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold">{lead.city}, {lead.state}, {lead.country}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center Grid: Metadata Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full lg:w-auto lg:flex-1 max-w-3xl px-2 lg:px-6 py-4 lg:py-0 border-y lg:border-y-0 lg:border-x dark:border-slate-800">
          {/* Lead Owner */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lead Owner</span>
            <div className="flex items-center gap-1.5 mt-1">
              <Avatar size="sm" className="h-6 w-6">
                <AvatarFallback className={`font-bold text-[9px] ${getOwnerBgColor(lead.assignedTo)}`}>
                  {getOwnerInitials(lead.assignedTo)}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{lead.assignedTo}</span>
            </div>
          </div>

          {/* Lead Category */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lead Category</span>
            <Badge
              variant="outline"
              className={`rounded-md font-semibold text-[10px] py-0 px-2 mt-1 uppercase ${
                lead.leadCategory === 'Supplier'
                  ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                  : lead.leadCategory === 'Both'
                    ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                    : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
              }`}
            >
              {lead.leadCategory || 'Customer'}
            </Badge>
          </div>

          {/* Lead Status */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lead Status</span>
            <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 mt-1 uppercase ${statusStyles[lead.status]}`}>
              {lead.status}
            </Badge>
          </div>

          {/* Lead Source */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Lead Source</span>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-1">{lead.leadSource}</span>
          </div>
        </div>
      </div>

      {/* Tabs Menu Navigation Bar */}
      <div className="border-b dark:border-slate-800 flex items-center gap-6 overflow-x-auto no-scrollbar scroll-smooth">
        {tabsList.map((tab) => {
          const isActive = activeTab === tab.name;
          return (
            <button
              key={tab.name}
              onClick={() => setActiveTab(tab.name)}
              className={`py-3.5 text-sm font-semibold border-b-2 transition-all shrink-0 flex items-center gap-1.5 cursor-pointer relative ${
                isActive ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.name}
              {tab.count !== null && (
                <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full font-mono ${
                  isActive ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab panel switcher */}
      <div>
        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left Hand Column (2 sections wide) */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Row 1: Lead Summary & Stepper */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Lead Summary Card */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b dark:border-slate-800 pb-2">Lead Summary</h3>
                  <div className="space-y-3 text-xs font-semibold">
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Lead Category</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{lead.leadCategory || 'Customer'}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Industry</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{lead.industry || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Currency</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{lead.currency || 'EUR'}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Annual Revenue</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">
                        {lead.annualRevenue ? `${getCurrencySymbol(lead.currency || 'EUR')}${lead.annualRevenue}M` : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Employees</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">
                        {lead.noOfEmployees ? lead.noOfEmployees : 'N/A'}
                      </span>
                    </div>
                    {lead.website ? (
                      <div className="flex justify-between items-center py-1 border-t dark:border-slate-800/60 pt-2">
                        <span className="text-slate-400">Website</span>
                        <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 flex items-center gap-1 font-bold hover:underline">
                          {lead.website} <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    ) : (
                      <div className="flex justify-between items-center py-1 border-t dark:border-slate-800/60 pt-2">
                        <span className="text-slate-400">Website</span>
                        <span className="text-slate-850 dark:text-slate-200">N/A</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Lead Status Pipeline Stepper */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b dark:border-slate-800 pb-2">Lead Status Pipeline</h3>
                  
                  {/* Visual Stepper */}
                  <div className="flex items-center justify-between gap-1 w-full pt-1.5">
                    {['New', 'Contacted', 'Qualified', 'Proposal', 'Converted'].map((step, idx) => {
                      const isCurrent = lead.status === step || (step === 'Proposal' && lead.status === 'Proposal Sent');
                      const isPast = (step === 'New' && lead.status !== 'New') ||
                                     (step === 'Contacted' && !['New', 'Contacted'].includes(lead.status)) ||
                                     (step === 'Qualified' && !['New', 'Contacted', 'Qualified'].includes(lead.status)) ||
                                     (step === 'Proposal' && ['Converted'].includes(lead.status));
                      
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center">
                          <div className={`w-full h-8 flex items-center justify-center text-[10px] font-bold rounded-md relative ${
                            isCurrent ? 'bg-blue-600 text-white font-extrabold shadow-sm' :
                            isPast ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-300' :
                            'bg-slate-50 text-slate-400 dark:bg-slate-950 dark:text-slate-600 border dark:border-slate-800'
                          }`}>
                            {step}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Audit details */}
                  <div className="space-y-2 pt-1 text-xs font-semibold">
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-slate-400">Current Status</span>
                      <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 uppercase ${statusStyles[lead.status]}`}>
                        {lead.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* Lead Description Card */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-2.5">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b dark:border-slate-800 pb-2">Lead Description</h3>
                {lead.leadDescription ? (
                  <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {lead.leadDescription}
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 italic">No description provided.</p>
                )}
              </div>

              {/* Row 2: Contact Details & Address Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Contact Details Card */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs relative space-y-4">
                  <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Contact Details</h3>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-slate-650">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  
                  <div className="space-y-3.5 text-xs font-semibold">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Full Name</span>
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{lead.contactPerson}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Email</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('Emails');
                          setShowAddEmail(true);
                          if (lead?.email) {
                            setNewEmailReceiver(lead.email);
                          }
                        }}
                        className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer text-left"
                        title="Click to compose email"
                      >
                        {lead.email}
                      </button>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Phone</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-800 dark:text-slate-200">{lead.mobileNumber}</span>
                        {lead.mobileNumber && (
                          <a href={`https://wa.me/${lead.mobileNumber.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer">
                            <WhatsAppIcon />
                          </a>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Mobile</span>
                      <span className="text-slate-800 dark:text-slate-200">{lead.mobileNumber}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Job Title</span>
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{lead.designation || 'Representative'}</span>
                    </div>
                    {lead.fax && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Fax</span>
                        <span className="text-slate-800 dark:text-slate-200">{lead.fax}</span>
                      </div>
                    )}
                    {lead.linkedInProfile && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">LinkedIn Profile</span>
                        <a href={lead.linkedInProfile.startsWith('http') ? lead.linkedInProfile : `https://${lead.linkedInProfile}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline">
                          LinkedIn Profile <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {lead.twitterProfile && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Twitter Profile</span>
                        <a href={lead.twitterProfile.startsWith('http') ? lead.twitterProfile : `https://${lead.twitterProfile}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline">
                          Twitter Profile <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* Address Details Card */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs relative space-y-4">
                  <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Address Details</h3>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-slate-650">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  
                  <div className="space-y-3.5 text-xs font-semibold">
                    {lead.buildingDoorNo && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Building/Door No</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.buildingDoorNo}</span>
                      </div>
                    )}
                    {lead.streetName && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Street Name</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.streetName}</span>
                      </div>
                    )}
                    {lead.areaName && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Area Name</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.areaName}</span>
                      </div>
                    )}
                    {lead.pincode && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Pincode</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.pincode}</span>
                      </div>
                    )}
                    {lead.city && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">City</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.city}</span>
                      </div>
                    )}
                    {lead.state && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">State</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.state}</span>
                      </div>
                    )}
                    {lead.country && (
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Country</span>
                        <span className="text-slate-850 dark:text-slate-200">{lead.country}</span>
                      </div>
                    )}
                  </div>
                </div>

              </div>

            </div>

            {/* Right Hand Sidebar (1 section wide widgets) */}
            <div className="space-y-6">
              
              {/* Recent Activity Card */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">Recent Activity</h3>
                  <Button variant="link" className="text-blue-650 h-auto p-0 font-bold text-xs" onClick={() => setActiveTab('Activity')}>
                    View All
                  </Button>
                </div>
                
                {/* Activity Feed Items */}
                <div className="relative border-l dark:border-slate-800 pl-4 space-y-5 py-2">
                  {displayActivities.slice(0, 5).map((act) => {
                    return (
                      <div key={act.id} className="relative">
                        {/* Dot indicator */}
                        <div className="absolute -left-6.5 top-0.5 bg-white dark:bg-slate-900 p-0.5 rounded-full border dark:border-slate-800">
                          <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-white ${
                            act.type.includes('Call') ? 'bg-emerald-500' :
                            act.type.includes('Email') ? 'bg-indigo-500' :
                            act.type.includes('Note') ? 'bg-amber-500' :
                            act.type.includes('Created') ? 'bg-sky-500' :
                            'bg-slate-400'
                          }`}>
                            {act.type.includes('Call') ? <Phone className="h-2 w-2" /> :
                             act.type.includes('Email') ? <Mail className="h-2 w-2" /> :
                             act.type.includes('Note') ? <FileText className="h-2 w-2" /> :
                             act.type.includes('Created') ? <User className="h-2 w-2" /> :
                             <Compass className="h-2 w-2" />}
                          </div>
                        </div>
                        
                        <div className="text-xs space-y-0.5 text-left">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{act.type}</span>
                            {act.status && (
                              <span className="text-[9px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 font-bold px-1.5 py-0.2 rounded">
                                {act.status}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-650 dark:text-slate-400 leading-relaxed">{act.details}</p>
                          <span className="text-[10px] text-slate-400 font-semibold block pt-0.5">
                            {act.date} {act.user && `• ${act.user}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Button variant="outline" className="w-full text-xs font-semibold border-slate-200 dark:border-slate-800 h-9 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl" onClick={() => setActiveTab('Activity')}>
                  View All Activity
                </Button>
              </div>

              {/* Checklist Tasks Widget (Commented Out)
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    Tasks 
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                      {tasksList.filter(t => !t.completed).length}
                    </span>
                  </h3>
                  <Button variant="link" className="text-blue-650 h-auto p-0 font-bold text-xs" onClick={() => setActiveTab('Tasks')}>
                    View All
                  </Button>
                </div>

                <div className="space-y-3.5">
                  {tasksList.map((tsk) => {
                    return (
                      <div key={tsk.id} className="flex items-start gap-3 justify-between py-0.5">
                        <div className="flex items-start gap-2.5">
                          <Checkbox 
                            checked={tsk.completed} 
                            onCheckedChange={(checked) => handleToggleTask(tsk.id, !!checked)}
                            className="mt-0.5 border-slate-300 rounded"
                          />
                          <div className="text-xs text-left">
                            <p className={`font-semibold ${tsk.completed ? 'line-through text-slate-400 dark:text-slate-600' : 'text-slate-800 dark:text-slate-200'}`}>
                              {tsk.title}
                            </p>
                            <span className={`text-[10px] font-semibold ${tsk.completed ? 'text-slate-405' : 'text-rose-500 font-bold'}`}>
                              {tsk.dueDate}
                            </span>
                          </div>
                        </div>
                        <Avatar size="sm" className="h-5 w-5 shrink-0 mt-0.5">
                          <AvatarFallback className={`font-bold text-[8px] ${getOwnerBgColor(tsk.owner)}`}>
                            {getOwnerInitials(tsk.owner)}
                          </AvatarFallback>
                        </Avatar>
                      </div>
                    );
                  })}
                </div>

                <AnimatePresence>
                  {showAddTask && (
                    <motion.form 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handleAddTask} 
                      className="space-y-2 border-t dark:border-slate-800 pt-3 text-left overflow-hidden"
                    >
                      <Input 
                        placeholder="Task title..." 
                        value={newTaskTitle} 
                        onChange={(e) => setNewTaskTitle(e.target.value)} 
                        className="h-8 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-lg"
                        required
                      />
                      <Input 
                        type="date" 
                        value={newTaskDueDate} 
                        onChange={(e) => setNewTaskDueDate(e.target.value)} 
                        className="h-8 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-lg"
                      />
                      <div className="flex gap-2 justify-end pt-1">
                        <Button type="button" variant="outline" size="sm" className="h-7 text-[10px] font-bold px-2 rounded-lg" onClick={() => setShowAddTask(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" style={{ backgroundColor: primaryColor }} className="text-white h-7 text-[10px] font-bold px-3 rounded-lg">
                          Create
                        </Button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {!showAddTask && (
                  <Button 
                    variant="ghost" 
                    className="w-full text-xs font-bold text-blue-600 hover:text-blue-700 h-8 gap-1.5 flex items-center justify-center p-0"
                    onClick={() => setShowAddTask(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Task
                  </Button>
                )}
              </div>
              */}

              {/* Linked Deals Widget in Overview */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Deals
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono ml-1">
                      {deals.length}
                    </span>
                  </h3>
                  <Button variant="link" className="text-blue-650 h-auto p-0 font-bold text-xs" onClick={() => setActiveTab('Deals')}>
                    View All
                  </Button>
                </div>

                <div className="space-y-3">
                  {dealsLoading ? (
                    <div className="text-center py-4 text-xs text-slate-400">Loading deals...</div>
                  ) : deals.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400 font-semibold">No deals linked yet.</div>
                  ) : (
                    deals.slice(0, 3).map((deal) => {
                      const prod = getDealProduct(deal);
                      return (
                        <div key={deal.id} className="p-3 bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 rounded-xl space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 dark:text-white truncate max-w-[150px]">{deal.Deal_Name}</span>
                            <span className="font-mono font-black" style={{ color: primaryColor }}>{formatCurrency(deal.Amount)}</span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                            <span className="font-mono">{deal.Deal_Code || deal.Deal_Id}</span>
                            <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${getDealStageBadge(deal.Deal_Stage)}`}>{deal.Deal_Stage || 'Qualification'}</span>
                          </div>
                          {prod?.productName && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 pt-0.5">
                              <Package className="h-3 w-3 text-indigo-500 shrink-0" />
                              <span className="truncate">{prod.productName} ({prod.quantity || 1} {prod.uom || 'PCS'})</span>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <Button 
                  variant="ghost" 
                  className="w-full text-xs font-bold text-blue-600 hover:text-blue-700 h-8 gap-1.5 flex items-center justify-center p-0"
                  onClick={handleOpenCreateDealModal}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Deal
                </Button>
              </div>

              {/* Sticky Notes Widget */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Notes
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono ml-1">
                      {notes.length}
                    </span>
                  </h3>
                  <Button variant="link" className="text-blue-650 h-auto p-0 font-bold text-xs" onClick={() => setActiveTab('Notes')}>
                    View All
                  </Button>
                </div>

                 {/* Sticky Yellow Notes List */}
                 <div className="space-y-3 max-h-[300px] overflow-y-auto no-scrollbar">
                   {notesLoading ? (
                     <div className="text-center py-4 text-xs text-slate-400">Loading notes...</div>
                   ) : notes.length === 0 ? (
                     <div className="text-center py-4 text-xs text-slate-400 font-semibold">No notes added yet.</div>
                   ) : (
                     notes.slice(0, 3).map((nte) => (
                       <div 
                         key={nte.id} 
                         className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100/50 dark:border-amber-900/30 rounded-xl p-4 text-xs relative text-left shadow-2xs"
                       >
                         {nte.Subject && (
                           <h5 className="font-extrabold text-slate-900 dark:text-white text-[10px] uppercase tracking-wider mb-1">{nte.Subject}</h5>
                         )}
                         <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-semibold mb-2.5">
                           {nte.Notes}
                         </p>
                         <div className="flex items-center justify-between text-[9px] text-slate-400 font-bold uppercase">
                           <span>{nte.Created_Date ? new Date(nte.Created_Date).toLocaleDateString() : 'Recent'}</span>
                         </div>
                       </div>
                     ))
                   )}
                 </div>

                {/* Inline Add Note Form */}
                <AnimatePresence>
                  {showAddNote && (
                    <motion.form 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      onSubmit={handleAddNote} 
                      className="space-y-2 border-t dark:border-slate-800 pt-3 text-left overflow-hidden"
                    >
                      <Input
                        placeholder="Note subject..."
                        value={newNoteSubject}
                        onChange={(e) => setNewNoteSubject(e.target.value)}
                        className="h-8 text-xs bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 rounded-lg mb-2"
                        required
                      />
                      <textarea
                        placeholder="Write a note..."
                        value={newNoteContent}
                        onChange={(e) => setNewNoteContent(e.target.value)}
                        className="w-full text-xs p-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg min-h-[60px] focus:outline-none focus:border-slate-350"
                        required
                      />
                      <div className="flex gap-2 justify-end pt-1">
                        <Button type="button" variant="outline" size="sm" className="h-7 text-[10px] font-bold px-2 rounded-lg" onClick={() => setShowAddNote(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" size="sm" style={{ backgroundColor: primaryColor }} className="text-white h-7 text-[10px] font-bold px-3 rounded-lg">
                          Save
                        </Button>
                      </div>
                    </motion.form>
                  )}
                </AnimatePresence>

                {!showAddNote && (
                  <Button 
                    variant="ghost" 
                    className="w-full text-xs font-bold text-blue-600 hover:text-blue-700 h-8 gap-1.5 flex items-center justify-center p-0"
                    onClick={() => setShowAddNote(true)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Note
                  </Button>
                )}
              </div>

              {/* Documents Widget (Commented Out)
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Documents 
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono ml-1">
                      {documentsList.length}
                    </span>
                  </h3>
                  <Button variant="link" className="text-blue-650 h-auto p-0 font-bold text-xs" onClick={() => setActiveTab('Documents')}>
                    View All
                  </Button>
                </div>

                <div className="space-y-3">
                  {documentsList.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between border-b dark:border-slate-800/40 pb-2 text-xs">
                      <div className="flex items-center gap-2 text-left">
                        <div className="h-8 w-8 bg-rose-50 dark:bg-rose-950/20 border border-rose-100/50 dark:border-rose-900/30 rounded flex items-center justify-center">
                          <File className="h-4.5 w-4.5 text-rose-500" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{doc.name}</p>
                          <span className="text-[10px] text-slate-400 font-semibold">{doc.date}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-450 rounded-lg hover:bg-slate-50" onClick={() => toast.success(`Downloading file ${doc.name}`)}>
                        <Download className="h-4.5 w-4.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Button 
                  variant="ghost" 
                  className="w-full text-xs font-bold text-blue-600 hover:text-blue-700 h-8 gap-1.5 flex items-center justify-center p-0"
                  onClick={handleSimulateDocumentUpload}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Document
                </Button>
              </div>
              */}

            </div>

          </div>
        )}

        {/* Deals Tab Content */}
        {activeTab === 'Deals' && (
          <div className="space-y-6">
            {/* Top KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Total Deals</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {deals.length}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Linked to this lead</span>
                </div>
                <div className="h-11 w-11 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <Briefcase className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Pipeline Value</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {formatCurrency(deals.reduce((acc, d) => acc + (Number(d.Amount) || 0), 0))}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Sum of all deals</span>
                </div>
                <div className="h-11 w-11 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <Euro className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Won Deals</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {deals.filter(d => (d.Deal_Stage || '').toLowerCase().includes('won')).length}
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">
                    {formatCurrency(deals.filter(d => (d.Deal_Stage || '').toLowerCase().includes('won')).reduce((acc, d) => acc + (Number(d.Amount) || 0), 0))} won
                  </span>
                </div>
                <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">Deals with Product</span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                    {deals.filter(d => !!getDealProduct(d)?.productName).length}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">Product assigned</span>
                </div>
                <div className="h-11 w-11 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <Package className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 w-full sm:w-auto flex-1 max-w-lg">
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search deals by name, code, owner, product..."
                    value={dealSearchQuery}
                    onChange={(e) => setDealSearchQuery(e.target.value)}
                    className="h-10 pl-9 border-slate-200 dark:border-slate-800 text-xs rounded-xl"
                  />
                </div>
                <Select value={dealStageFilter} onValueChange={(val) => setDealStageFilter(val || 'All')}>
                  <SelectTrigger className="w-40 h-10 border-slate-200 dark:border-slate-800 text-xs rounded-xl">
                    <SelectValue placeholder="All Stages" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="All">All Stages</SelectItem>
                    <SelectItem value="Qualification">Qualification</SelectItem>
                    <SelectItem value="Needs Analysis">Needs Analysis</SelectItem>
                    <SelectItem value="Proposal Sent">Proposal Sent</SelectItem>
                    <SelectItem value="Negotiation">Negotiation</SelectItem>
                    <SelectItem value="Closed Won">Closed Won</SelectItem>
                    <SelectItem value="Closed Lost">Closed Lost</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={handleOpenCreateDealModal}
                className="h-10 text-xs font-bold gap-2 text-white rounded-xl shadow-xs px-5 w-full sm:w-auto"
                style={{ backgroundColor: primaryColor }}
              >
                <Plus className="h-4 w-4" /> Add Deal
              </Button>
            </div>

            {/* Deals List */}
            {dealsLoading ? (
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-3">
                <Loader2 className="h-7 w-7 animate-spin mx-auto text-slate-400" />
                <p className="text-xs font-semibold">Loading deals for this lead...</p>
              </div>
            ) : deals.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-12 text-center space-y-4">
                <div className="h-14 w-14 rounded-full bg-slate-50 dark:bg-slate-800/80 mx-auto flex items-center justify-center text-slate-400">
                  <Briefcase className="h-7 w-7" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Deals Linked to this Lead</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Create a deal with product allocation to track revenue opportunities for {lead?.leadName}.
                  </p>
                </div>
                <Button
                  onClick={handleOpenCreateDealModal}
                  className="h-10 text-xs font-bold gap-2 text-white rounded-xl shadow-xs px-6"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Plus className="h-4 w-4" /> Create First Deal
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {deals
                  .filter(deal => {
                    const matchesStage = dealStageFilter === 'All' || deal.Deal_Stage === dealStageFilter;
                    const q = dealSearchQuery.toLowerCase().trim();
                    if (!q) return matchesStage;
                    const prod = getDealProduct(deal);
                    const matchProd = prod && (
                      (prod.productName || '').toLowerCase().includes(q) || 
                      (prod.articleNo || '').toLowerCase().includes(q)
                    );
                    const matchName = (deal.Deal_Name || '').toLowerCase().includes(q);
                    const matchCode = (deal.Deal_Code || deal.Deal_Id || '').toLowerCase().includes(q);
                    const matchOwner = (deal.Deal_Owner || '').toLowerCase().includes(q);
                    return matchesStage && (matchName || matchCode || matchOwner || matchProd);
                  })
                  .map((deal) => {
                    const prod = getDealProduct(deal);

                    return (
                      <div
                        key={deal.id}
                        className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                      >
                        {/* Header Row */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b dark:border-slate-800 pb-4">
                          <div className="flex items-start gap-3">
                            <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 mt-0.5">
                              <Briefcase className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                  {deal.Deal_Name}
                                </h4>
                                {(deal.Deal_Code || deal.Deal_Id) && (
                                  <Badge variant="outline" className="text-[10px] font-mono text-slate-500 border-slate-200 dark:border-slate-800">
                                    {deal.Deal_Code || deal.Deal_Id}
                                  </Badge>
                                )}
                                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getDealStageBadge(deal.Deal_Stage)}`}>
                                  {deal.Deal_Stage || 'Qualification'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                                <span>{deal.Deal_Type || 'New Business'}</span>
                                {deal.Created_Date && (
                                  <>
                                    <span>•</span>
                                    <span>Created {new Date(deal.Created_Date).toLocaleDateString()}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 self-end sm:self-center">
                            <div className="text-right">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Deal Value</span>
                              <span className="text-lg font-black text-slate-900 dark:text-white font-mono" style={{ color: primaryColor }}>
                                {formatCurrency(deal.Amount)}
                              </span>
                            </div>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleOpenEditDealModal(deal)} className="gap-2 text-xs">
                                  <Pencil className="h-3.5 w-3.5" /> Edit Deal
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setDealToDelete(deal)} className="gap-2 text-xs text-rose-600 focus:text-rose-600">
                                  <Trash2 className="h-3.5 w-3.5" /> Delete Deal
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>

                        {/* Metadata row */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-xl">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Deal Owner</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Avatar className="h-4.5 w-4.5">
                                <AvatarFallback className="text-[7px] bg-slate-200 text-slate-700">
                                  {getUserInitials(deal.Deal_Owner || 'U')}
                                </AvatarFallback>
                              </Avatar>
                              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                                {deal.Deal_Owner || 'Unassigned'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Expected Close</span>
                            <div className="flex items-center gap-1.5 mt-0.5 text-slate-700 dark:text-slate-300 font-semibold">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              <span>{deal.ExpClosing_Date ? new Date(deal.ExpClosing_Date).toLocaleDateString() : 'N/A'}</span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Probability</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5 block">
                              {deal.Deal_Probablity || '50%'}
                            </span>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Linked Product</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5 block truncate flex items-center gap-1" title={prod?.productName || 'No product'}>
                              <Package className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                              <span className="truncate">{prod?.productName || 'No Product'}</span>
                            </span>
                          </div>
                        </div>

                        {/* Linked Product details banner (1 product per deal) */}
                        {prod?.productName ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 rounded-xl text-xs">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <Package className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {prod.productName}
                              </span>
                              {prod.articleNo && (
                                <Badge variant="outline" className="text-[10px] font-mono font-semibold text-slate-500 bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800">
                                  Art. No: {prod.articleNo}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-400 flex-wrap">
                              <span>
                                Qty: <strong className="text-slate-900 dark:text-slate-100 font-mono">{prod.quantity || 1} {prod.uom || 'PCS'}</strong>
                              </span>
                              <span>•</span>
                              <span>
                                Price: <strong className="text-slate-900 dark:text-slate-100 font-mono">{formatCurrency(prod.unitPrice)}</strong>
                              </span>
                              <span>•</span>
                              <span>
                                Total: <strong className="text-slate-900 dark:text-white font-mono" style={{ color: primaryColor }}>{formatCurrency(prod.totalAmount || deal.Amount)}</strong>
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="py-2.5 px-3.5 bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400 flex items-center justify-between">
                            <span className="flex items-center gap-2">
                              <Package className="h-3.5 w-3.5 text-slate-400" />
                              No product linked to this deal
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenEditDealModal(deal)}
                              className="h-6 text-xs text-indigo-600 dark:text-indigo-400 p-0 hover:bg-transparent font-medium"
                            >
                              + Link Product
                            </Button>
                          </div>
                        )}

                        {deal.Deal_Note && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-800/20 p-2.5 rounded-lg border dark:border-slate-800">
                            "{deal.Deal_Note}"
                          </p>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* Notes Tab Content */}
        {activeTab === 'Notes' && (
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex justify-between items-center border-b dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Lead Notes
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  {notes.length}
                </span>
              </h3>
              <Button 
                variant="outline" 
                size="sm"
                className="h-8 text-xs font-bold border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg animate-fade-in"
                onClick={() => setShowAddNote(true)}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Note
              </Button>
            </div>

            {/* Note Submission Form inside the tab if showAddNote is true */}
            {showAddNote && (
              <form onSubmit={handleAddNote} className="space-y-4 p-4 bg-slate-50 dark:bg-slate-950 border dark:border-slate-800/80 rounded-xl text-left">
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Note Subject</span>
                    <Input
                      placeholder="Enter note subject..."
                      value={newNoteSubject}
                      onChange={(e) => setNewNoteSubject(e.target.value)}
                      className="h-10 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Note Content</span>
                    <textarea
                      placeholder="Enter your note details..."
                      value={newNoteContent}
                      onChange={(e) => setNewNoteContent(e.target.value)}
                      className="w-full text-xs p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl min-h-[80px] focus:outline-none focus:border-slate-350"
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowAddNote(false)} className="text-xs font-bold rounded-lg h-8">
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" style={{ backgroundColor: primaryColor }} className="text-white text-xs font-bold rounded-lg h-8 px-4">
                    Save Note
                  </Button>
                </div>
              </form>
            )}

            {/* Notes List in Tab */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {notesLoading ? (
                <div className="col-span-full text-center py-12 text-sm text-slate-400">Loading notes...</div>
              ) : notes.length === 0 ? (
                <div className="col-span-full text-center py-12 text-sm text-slate-400">
                  <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                  <p className="font-semibold text-slate-650 dark:text-slate-300">No Notes Available</p>
                  <p className="text-xs text-slate-500 mt-1">Add your first note to keep track of interactions with this lead.</p>
                </div>
              ) : (
                notes.map((nte) => {
                  const isEditing = editingNoteId === nte.id;
                  if (isEditing) {
                    return (
                      <form 
                        key={nte.id} 
                        onSubmit={(e) => handleUpdateNote(e, nte)}
                        className="bg-slate-50 dark:bg-slate-950 border dark:border-slate-800 rounded-xl p-5 space-y-4 text-left shadow-2xs"
                      >
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Edit Subject</span>
                          <Input
                            placeholder="Enter note subject..."
                            value={editNoteSubject}
                            onChange={(e) => setEditNoteSubject(e.target.value)}
                            className="h-9 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Edit Content</span>
                          <textarea
                            placeholder="Enter your note details..."
                            value={editNoteContent}
                            onChange={(e) => setEditNoteContent(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg min-h-[70px] focus:outline-none"
                            required
                          />
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setEditingNoteId(null)} 
                            className="text-[10px] font-bold rounded-lg h-7"
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit" 
                            size="sm" 
                            style={{ backgroundColor: primaryColor }} 
                            className="text-white text-[10px] font-bold rounded-lg h-7 px-3"
                          >
                            Save
                          </Button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div 
                      key={nte.id} 
                      className="bg-amber-50/30 dark:bg-amber-950/10 border border-amber-100/50 dark:border-amber-900/20 rounded-xl p-5 text-xs text-left relative flex flex-col justify-between shadow-2xs min-h-[120px] group transition-all hover:shadow-xs"
                    >
                      <div>
                        <div className="flex justify-between items-start gap-4 mb-2">
                          {nte.Subject && (
                            <h4 className="font-extrabold text-slate-900 dark:text-white text-[11px] uppercase tracking-wider">{nte.Subject}</h4>
                          )}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button 
                              type="button"
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-slate-400 hover:text-blue-600 rounded-md"
                              onClick={() => {
                                setEditingNoteId(nte.id);
                                setEditNoteSubject(nte.Subject || '');
                                setEditNoteContent(nte.Notes || '');
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button 
                              type="button"
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-slate-400 hover:text-rose-600 rounded-md"
                              onClick={() => handleDeleteNote(nte.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-semibold mb-4 whitespace-pre-line">
                          {nte.Notes}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase border-t dark:border-slate-800/60 pt-2.5 mt-auto">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>{nte.Created_Date ? new Date(nte.Created_Date).toLocaleDateString() : 'Recent'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Emails Tab Content */}
        {activeTab === 'Emails' && (
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-6 space-y-6 animate-fade-in">
            {/* Header Toolbar */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Lead Communications</h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                      {emails.length} {emails.length === 1 ? 'email' : 'emails'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Track, compose, and send direct emails to this lead via integrated SMTP</p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Search emails..."
                    value={emailSearchQuery}
                    onChange={(e) => setEmailSearchQuery(e.target.value)}
                    className="h-8.5 pl-8 pr-7 text-xs bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                  {emailSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setEmailSearchQuery('')}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={emailsLoading}
                  onClick={fetchLeadEmails}
                  className="h-8.5 w-8.5 p-0 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg shrink-0"
                  title="Refresh emails"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-slate-600 dark:text-slate-400 ${emailsLoading ? 'animate-spin' : ''}`} />
                </Button>

                <Button
                  size="sm"
                  style={{ backgroundColor: primaryColor }}
                  className="h-8.5 px-3.5 gap-1.5 text-white text-xs font-bold rounded-lg shadow-xs hover:opacity-95 shrink-0"
                  onClick={() => {
                    setShowAddEmail(!showAddEmail);
                    if (!newEmailReceiver && lead?.email) {
                      setNewEmailReceiver(lead.email);
                    }
                  }}
                >
                  {showAddEmail ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {showAddEmail ? 'Close Composer' : 'Compose Email'}
                </Button>
              </div>
            </div>

            {/* Email Composer (Sleek Superhuman-Style) */}
            {showAddEmail && (
              <div className="bg-slate-50/70 dark:bg-slate-950/40 border-2 border-blue-500/20 dark:border-blue-500/30 rounded-2xl p-5 shadow-sm space-y-4 animate-fade-in">
                {/* Composer Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/60 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      New Email Message
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono hidden md:inline-block">
                      • Live SMTP Gateway
                    </span>
                  </div>

                  {/* Quick Template Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5 flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500" /> Templates:
                    </span>
                    <button
                      type="button"
                      onClick={() => applyEmailTemplate('followup')}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-650 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 shadow-2xs transition-all"
                    >
                      Follow-up
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEmailTemplate('intro')}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-650 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 shadow-2xs transition-all"
                    >
                      Introduction
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEmailTemplate('meeting')}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-650 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 shadow-2xs transition-all"
                    >
                      Meeting
                    </button>
                    <button
                      type="button"
                      onClick={() => applyEmailTemplate('pricing')}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-650 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 shadow-2xs transition-all"
                    >
                      Commercial
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAddEmail} className="space-y-3.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {/* To Field */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                          <AtSign className="h-3.5 w-3.5 text-blue-500" />
                          Recipient (To)
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCc(!showCc)}
                          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {showCc ? '- Hide CC' : '+ Add CC'}
                        </button>
                      </div>
                      <Input
                        type="email"
                        placeholder="receiver@example.com"
                        value={newEmailReceiver}
                        onChange={(e) => setNewEmailReceiver(e.target.value)}
                        className="h-9.5 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl focus:border-blue-500 shadow-2xs"
                        required
                      />
                    </div>

                    {/* Subject */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Email Subject
                      </span>
                      <Input
                        placeholder="Enter clear, concise subject..."
                        value={newEmailSubject}
                        onChange={(e) => setNewEmailSubject(e.target.value)}
                        className="h-9.5 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-xl focus:border-blue-500 shadow-2xs font-medium"
                        required
                      />
                    </div>
                  </div>

                  {/* Optional CC Field */}
                  {showCc && (
                    <div className="space-y-1 animate-fade-in">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                        Carbon Copy (CC)
                      </span>
                      <Input
                        type="text"
                        placeholder="cc1@example.com, cc2@example.com"
                        value={newEmailCc}
                        onChange={(e) => setNewEmailCc(e.target.value)}
                        className="h-9 text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-lg shadow-2xs"
                      />
                    </div>
                  )}

                  {/* Body & Toolbars */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        Email Body
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={insertGreeting}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 transition-colors"
                        >
                          + Greeting
                        </button>
                        <button
                          type="button"
                          onClick={insertSignoff}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 transition-colors"
                        >
                          + Sign-off
                        </button>
                      </div>
                    </div>
                    <textarea
                      placeholder="Write your email message here..."
                      value={newEmailBody}
                      onChange={(e) => setNewEmailBody(e.target.value)}
                      rows={6}
                      className="w-full text-xs p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:border-blue-500 shadow-2xs font-sans leading-relaxed"
                      required
                    />
                  </div>

                  {/* Footer Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                      <span>SMTP outbound active • Delivery tracked in Sent folder</span>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowAddEmail(false);
                          setNewEmailSubject('');
                          setNewEmailBody('');
                        }}
                        className="text-xs font-bold rounded-lg h-8.5 px-4 border-slate-200 dark:border-slate-800"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={isSendingEmail}
                        style={{ backgroundColor: primaryColor }}
                        className="text-white text-xs font-bold rounded-lg h-8.5 px-5 gap-1.5 shadow-xs hover:opacity-95"
                      >
                        {isSendingEmail ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Sending...
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" />
                            Send Email
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Emails List / Thread View */}
            <div className="grid grid-cols-1 gap-4">
              {emailsLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                  <span className="text-xs font-medium">Loading emails...</span>
                </div>
              ) : filteredEmails.length === 0 ? (
                <div className="text-center py-14 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/40 dark:bg-slate-950/20">
                  <div className="h-12 w-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-500 flex items-center justify-center mx-auto mb-3">
                    <Mail className="h-6 w-6" />
                  </div>
                  <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                    {emailSearchQuery ? 'No matching emails found' : 'No Emails Sent Yet'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                    {emailSearchQuery ? `No emails match "${emailSearchQuery}". Clear the search to view all.` : 'Initiate communication with this lead. All sent emails are safely dispatched and synced.'}
                  </p>
                  {!showAddEmail && !emailSearchQuery && (
                    <Button
                      size="sm"
                      style={{ backgroundColor: primaryColor }}
                      className="mt-4 text-xs font-bold text-white rounded-lg h-8 px-4 gap-1.5"
                      onClick={() => {
                        setShowAddEmail(true);
                        if (!newEmailReceiver && lead?.email) {
                          setNewEmailReceiver(lead.email);
                        }
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Compose First Email
                    </Button>
                  )}
                </div>
              ) : (
                filteredEmails.map((email) => {
                  const recipientInitials = (email.RecevierMailId || 'Lead')
                    .substring(0, 2)
                    .toUpperCase();

                  return (
                    <div 
                      key={email.id} 
                      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 text-xs text-left relative flex flex-col justify-between shadow-2xs hover:shadow-md transition-all group"
                    >
                      <div>
                        {/* Top Card Row */}
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Initials Avatar */}
                            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs">
                              {recipientInitials}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                                  To
                                </span>
                                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {email.RecevierMailId}
                                </span>
                              </div>

                              {email.MailSubject && (
                                <h4 className="font-extrabold text-slate-900 dark:text-white text-xs mt-1 tracking-tight">
                                  {email.MailSubject}
                                </h4>
                              )}
                            </div>
                          </div>

                          {/* Status Badge & Date */}
                          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                            {email.MailBouned ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/50">
                                <AlertCircle className="h-3 w-3" /> Delivery Failed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/50">
                                <CheckCheck className="h-3 w-3" /> Delivered via SMTP
                              </span>
                            )}
                            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {email.MailSentDate || (email.Created_Date ? new Date(email.Created_Date).toLocaleDateString() : 'Recent')}
                            </span>
                          </div>
                        </div>

                        {/* Body Container */}
                        <div className="bg-slate-50/70 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800/60 rounded-xl p-3.5 text-slate-700 dark:text-slate-200 leading-relaxed font-normal whitespace-pre-line text-xs font-sans mb-3.5">
                          {email.MailBody}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 dark:border-slate-800/60 pt-2.5 mt-auto">
                        <span className="font-mono text-[10px] text-slate-400">
                          {email.MailId || `MSG-${email.id}`}
                        </span>

                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleReplyToEmail(email)}
                            className="h-7 px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 gap-1 rounded-lg"
                          >
                            <Reply className="h-3.5 w-3.5" /> Reply
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyEmailContent(email.MailBody || '')}
                            className="h-7 px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white gap-1 rounded-lg"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteEmail(email.id)}
                            className="h-7 px-2 text-[11px] font-semibold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                            title="Delete email record"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Delete Email Dialog */}
            <Dialog open={isEmailDeleteDialogOpen} onOpenChange={setIsEmailDeleteDialogOpen}>
              <DialogContent className="max-w-md bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-6 text-left">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Trash2 className="h-5 w-5 text-rose-500" />
                    Delete Email Record
                  </DialogTitle>
                </DialogHeader>
                <p className="text-xs text-slate-500 mt-2">
                  Are you sure you want to delete this email entry from the lead communication history?
                </p>
                <div className="flex items-center justify-end gap-3 mt-6">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEmailDeleteDialogOpen(false)}
                    className="text-xs font-bold rounded-lg"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    disabled={isDeletingEmail}
                    onClick={handleConfirmDeleteEmail}
                    className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg px-4"
                  >
                    {isDeletingEmail ? 'Deleting...' : 'Delete Email'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}

        {/* Activity Tab Content */}
        {activeTab === 'Activity' && (
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex justify-between items-center border-b dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Lead Activities
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                  {activities.length}
                </span>
              </h3>
              <Button 
                variant="outline" 
                size="sm"
                className="h-8 text-xs font-bold border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                onClick={() => setShowAddActivity(true)}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Activity
              </Button>
            </div>

            {/* Create Activity Form */}
            {showAddActivity && (
              <form onSubmit={handleCreateActivity} className="space-y-4 p-5 bg-slate-50/50 dark:bg-slate-950/20 border dark:border-slate-800/80 rounded-xl text-left animate-fade-in">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Activity Type</span>
                    <select
                      value={newActivityType}
                      onChange={(e) => setNewActivityType(e.target.value)}
                      className="w-full h-10 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 focus:outline-none"
                    >
                      <option value="Call">Call</option>
                      <option value="Email">Email</option>
                      <option value="Meeting">Meeting</option>
                      <option value="Note">Note</option>
                      <option value="Task">Task</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Activity Title / Task</span>
                    <Input
                      placeholder="e.g. Follow up call, Project kickoff..."
                      value={newActivityTask}
                      onChange={(e) => setNewActivityTask(e.target.value)}
                      className="h-10 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Details / Description</span>
                  <textarea
                    placeholder="Enter activity description..."
                    value={newActivityDescription}
                    onChange={(e) => setNewActivityDescription(e.target.value)}
                    className="w-full text-xs p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl min-h-[80px] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Expected Date</span>
                    <Input
                      type="date"
                      value={newActivityExpectedDate}
                      onChange={(e) => setNewActivityExpectedDate(e.target.value)}
                      className="h-10 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
                    />
                  </div>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Expected Time</span>
                    <Input
                      type="time"
                      value={newActivityExpectedTime}
                      onChange={(e) => setNewActivityExpectedTime(e.target.value)}
                      className="h-10 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
                    />
                  </div>
                </div>

                <div className="border-t dark:border-slate-800 pt-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="newActivityAddReminder"
                      checked={newActivityAddReminder}
                      onCheckedChange={(checked) => setNewActivityAddReminder(!!checked)}
                      className="border-slate-300 rounded"
                    />
                    <label htmlFor="newActivityAddReminder" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                      Add a Reminder for this activity
                    </label>
                  </div>

                  {newActivityAddReminder && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-white dark:bg-slate-900/60 border dark:border-slate-800/80 rounded-xl animate-fade-in">
                      <div className="space-y-2">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Reminder Due Date</span>
                        <Input
                          type="date"
                          value={newReminderDueDate}
                          onChange={(e) => setNewReminderDueDate(e.target.value)}
                          className="h-10 text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Reminder Message</span>
                        <Input
                          placeholder="e.g. Remember to call client"
                          value={newReminderMessage}
                          onChange={(e) => setNewReminderMessage(e.target.value)}
                          className="h-10 text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2 py-2">
                        <Checkbox
                          id="newReminderRepeat"
                          checked={newReminderRepeat}
                          onCheckedChange={(checked) => setNewReminderRepeat(!!checked)}
                          className="border-slate-300 rounded"
                        />
                        <label htmlFor="newReminderRepeat" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                          Repeat Daily
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 justify-end pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowAddActivity(false)} className="text-xs font-bold rounded-lg h-8">
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" style={{ backgroundColor: primaryColor }} className="text-white text-xs font-bold rounded-lg h-8 px-4">
                    Save Activity
                  </Button>
                </div>
              </form>
            )}

            {/* Activity Timeline List */}
            <div className="relative border-l dark:border-slate-800 pl-6 space-y-6 py-2 ml-4">
              {activitiesLoading ? (
                <div className="text-center py-12 text-sm text-slate-400">Loading activities...</div>
              ) : activities.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-400">
                  <Compass className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                  <p className="font-semibold text-slate-650 dark:text-slate-300">No Activities Available</p>
                  <p className="text-xs text-slate-500 mt-1">Activities and interactions with this lead will appear here.</p>
                </div>
              ) : (
                activities.map((act) => {
                  const isEditing = editingActivityId === act.id;
                  
                  if (isEditing) {
                    return (
                      <form
                        key={act.id}
                        onSubmit={(e) => handleUpdateActivity(e, act.raw)}
                        className="bg-slate-50 dark:bg-slate-950 border dark:border-slate-800 rounded-xl p-5 space-y-4 text-left shadow-2xs animate-fade-in"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-2">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Edit Type</span>
                            <select
                              value={editActivityType}
                              onChange={(e) => setEditActivityType(e.target.value)}
                              className="w-full h-9 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 focus:outline-none"
                            >
                              <option value="Call">Call</option>
                              <option value="Email">Email</option>
                              <option value="Meeting">Meeting</option>
                              <option value="Note">Note</option>
                              <option value="Task">Task</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div className="space-y-2 md:col-span-2">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Edit Title / Task</span>
                            <Input
                              placeholder="Activity title..."
                              value={editActivityTask}
                              onChange={(e) => setEditActivityTask(e.target.value)}
                              className="h-9 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                              required
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Edit Description</span>
                          <textarea
                            placeholder="Activity description..."
                            value={editActivityDescription}
                            onChange={(e) => setEditActivityDescription(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg min-h-[60px] focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Expected Date</span>
                            <Input
                              type="date"
                              value={editActivityExpectedDate}
                              onChange={(e) => setEditActivityExpectedDate(e.target.value)}
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Expected Time</span>
                            <Input
                              type="time"
                              value={editActivityExpectedTime}
                              onChange={(e) => setEditActivityExpectedTime(e.target.value)}
                              className="h-9 text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex gap-2 justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingActivityId(null)}
                            className="text-[10px] font-bold rounded-lg h-7"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            style={{ backgroundColor: primaryColor }}
                            className="text-white text-[10px] font-bold rounded-lg h-7 px-3"
                          >
                            Save
                          </Button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div key={act.id} className="relative group pb-3 pt-1 rounded-xl px-2 transition-all hover:bg-slate-50/50 dark:hover:bg-slate-900/20">
                      {/* Dot indicator */}
                      <div className="absolute -left-9 top-1.5 bg-white dark:bg-slate-900 p-0.5 rounded-full border dark:border-slate-800">
                        <div className={`h-6 w-6 rounded-full flex items-center justify-center text-white ${
                          act.type.includes('Call') ? 'bg-emerald-500' :
                          act.type.includes('Email') ? 'bg-indigo-500' :
                          act.type.includes('Note') ? 'bg-amber-500' :
                          act.type.includes('Created') ? 'bg-sky-500' :
                          'bg-slate-400'
                        }`}>
                          {act.type.includes('Call') ? <Phone className="h-3 w-3" /> :
                           act.type.includes('Email') ? <Mail className="h-3 w-3" /> :
                           act.type.includes('Note') ? <FileText className="h-3 w-3" /> :
                           act.type.includes('Created') ? <User className="h-3 w-3" /> :
                           <Compass className="h-3 w-3" />}
                        </div>
                      </div>
                      
                      <div className="text-xs space-y-1 text-left pl-2">
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{act.type}</span>
                            {act.status && (
                              <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 font-bold px-2 py-0.5 rounded">
                                {act.status}
                              </span>
                            )}
                          </div>
                          
                          {/* Edit / Delete Hover Action Buttons */}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button 
                              type="button"
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-slate-400 hover:text-blue-650 rounded-md"
                              onClick={() => {
                                setEditingActivityId(act.id);
                                setEditActivityTask(act.raw?.Task || act.type || '');
                                setEditActivityDescription(act.raw?.Task_Description || act.details || '');
                                setEditActivityExpectedDate(act.raw?.Expected_Date || '');
                                setEditActivityExpectedTime(act.raw?.Expected_Time ? act.raw.Expected_Time.substring(0, 5) : '');
                                setEditActivityType(act.raw?.Activity_Type || act.type || 'Call');
                                setEditActivityAddReminder(false);
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button 
                              type="button"
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-slate-400 hover:text-rose-600 rounded-md"
                              onClick={() => handleDeleteActivity(act.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-slate-650 dark:text-slate-400 leading-relaxed font-semibold">{act.details}</p>
                        <span className="text-xs text-slate-400 font-semibold block pt-1">
                          {act.date} {act.user && `• Performed by ${act.user}`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab content fallbacks */}
        {activeTab !== 'Overview' && activeTab !== 'Deals' && activeTab !== 'Notes' && activeTab !== 'Emails' && activeTab !== 'Activity' && (
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-4">
            <div className="bg-slate-50 dark:bg-slate-950 rounded-full p-4 h-14 w-14 mx-auto flex items-center justify-center">
              <ClipboardList className="h-6 w-6 text-slate-400" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-700 dark:text-slate-350">{activeTab} Details</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Details related to {activeTab.toLowerCase()} of {lead.leadName} will be rendered here dynamically.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add Tag Modal Dialog */}
      <Dialog open={showAddTag} onOpenChange={setShowAddTag}>
        <DialogContent className="max-w-xs dark:bg-slate-900 border dark:border-slate-800">
          <form onSubmit={handleAddTag} className="space-y-4 text-left">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold dark:text-white">Add Tag</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tag Text</label>
              <Input 
                value={newTagText} 
                onChange={(e) => setNewTagText(e.target.value)} 
                placeholder="e.g. Enterprise, High Value..." 
                className="h-10 text-xs rounded-lg"
                required
                autoFocus
              />
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowAddTag(false)} className="text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" style={{ backgroundColor: primaryColor }} className="text-white text-xs px-3 font-semibold">
                Add Tag
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation Box for Notes Deletion */}
      <ConfirmationDeleteBox
        isOpen={isDeleteDialogOpen}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setNoteIdToDelete(null);
        }}
        onConfirm={handleConfirmDeleteNote}
        title="Delete Lead Note"
        description="Are you sure you want to delete this note? This action cannot be undone."
        isDeleting={isDeletingNote}
      />

      {/* Confirmation Box for Activities Deletion */}
      <ConfirmationDeleteBox
        isOpen={isActivityDeleteDialogOpen}
        onClose={() => {
          setIsActivityDeleteDialogOpen(false);
          setActivityIdToDelete(null);
        }}
        onConfirm={handleConfirmDeleteActivity}
        title="Delete Lead Activity"
        description="Are you sure you want to delete this activity? This action cannot be undone."
        isDeleting={isDeletingActivity}
      />

      {/* Confirmation Box for Deal Deletion */}
      <ConfirmationDeleteBox
        isOpen={!!dealToDelete}
        onClose={() => setDealToDelete(null)}
        onConfirm={handleConfirmDeleteDeal}
        title="Delete Deal"
        description={`Are you sure you want to delete deal "${dealToDelete?.Deal_Name || 'this deal'}"? This action cannot be undone.`}
        isDeleting={isDeletingDeal}
      />

      {/* Create / Edit Deal Dialog with Product Linkage */}
      <Dialog open={isDealModalOpen} onOpenChange={setIsDealModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto dark:bg-slate-900 border dark:border-slate-800 p-0 rounded-2xl">
          <div className="p-6 border-b dark:border-slate-800">
            <DialogHeader>
              <DialogTitle className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Briefcase className="h-5 w-5" style={{ color: primaryColor }} />
                {editingDealId ? 'Edit Deal' : 'Create New Deal'}
              </DialogTitle>
              <p className="text-xs text-slate-500 font-medium">
                {editingDealId
                  ? 'Update deal parameters and linked products for this lead.'
                  : `Associate a new deal and link products directly to ${lead?.leadName || 'this lead'}.`}
              </p>
            </DialogHeader>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); handleSaveDeal(); }} className="p-6 space-y-6">
            {/* Basic Information */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Deal Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Deal Name *</label>
                  <Input
                    value={dealForm.Deal_Name}
                    onChange={(e) => setDealForm(prev => ({ ...prev, Deal_Name: e.target.value }))}
                    placeholder="e.g. Enterprise License Deal"
                    className="h-10 text-xs border-slate-200 dark:border-slate-800"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Deal Owner *</label>
                  <Select
                    value={dealForm.Deal_Owner}
                    onValueChange={(val) => setDealForm(prev => ({ ...prev, Deal_Owner: val || '' }))}
                  >
                    <SelectTrigger className="w-full h-10 text-xs border-slate-200 dark:border-slate-800">
                      <SelectValue placeholder={usersLoading ? "Loading users..." : "Select Owner"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-60 overflow-y-auto">
                      {usersList.map((userObj) => {
                        const name = getUserDisplayName(userObj);
                        return (
                          <SelectItem key={userObj.id} value={name}>
                            <div className="flex items-center gap-2">
                              <Avatar className="h-5 w-5">
                                <AvatarFallback className="text-[8px] bg-slate-100 text-slate-700">
                                  {getUserInitials(name)}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-xs font-medium">{name}</span>
                              {userObj.designation && (
                                <span className="text-[10px] text-slate-400">({userObj.designation})</span>
                              )}
                            </div>
                          </SelectItem>
                        );
                      })}
                      {dealForm.Deal_Owner && !usersList.some(u => getUserDisplayName(u) === dealForm.Deal_Owner) && (
                        <SelectItem value={dealForm.Deal_Owner}>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-5 w-5">
                              <AvatarFallback className="text-[8px] bg-slate-100 text-slate-700">
                                {getUserInitials(dealForm.Deal_Owner)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-xs font-medium">{dealForm.Deal_Owner}</span>
                          </div>
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Stage *</label>
                  <Select
                    value={dealForm.Deal_Stage}
                    onValueChange={(val) => setDealForm(prev => ({ ...prev, Deal_Stage: val || 'Qualification' }))}
                  >
                    <SelectTrigger className="w-full h-10 text-xs border-slate-200 dark:border-slate-800">
                      <SelectValue placeholder="Select Stage" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Qualification">Qualification</SelectItem>
                      <SelectItem value="Needs Analysis">Needs Analysis</SelectItem>
                      <SelectItem value="Proposal Sent">Proposal Sent</SelectItem>
                      <SelectItem value="Negotiation">Negotiation</SelectItem>
                      <SelectItem value="Closed Won">Closed Won</SelectItem>
                      <SelectItem value="Closed Lost">Closed Lost</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Deal Type</label>
                  <Select
                    value={dealForm.Deal_Type}
                    onValueChange={(val) => setDealForm(prev => ({ ...prev, Deal_Type: val || 'New Business' }))}
                  >
                    <SelectTrigger className="w-full h-10 text-xs border-slate-200 dark:border-slate-800">
                      <SelectValue placeholder="Select Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="New Business">New Business</SelectItem>
                      <SelectItem value="Existing Business">Existing Business</SelectItem>
                      <SelectItem value="Expansion / Upgrade">Expansion / Upgrade</SelectItem>
                      <SelectItem value="Renewal">Renewal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Expected Close Date</label>
                  <Input
                    type="date"
                    value={dealForm.ExpClosing_Date}
                    onChange={(e) => setDealForm(prev => ({ ...prev, ExpClosing_Date: e.target.value }))}
                    className="h-10 text-xs border-slate-200 dark:border-slate-800"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Probability (%)</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={dealForm.Deal_Probablity}
                    onChange={(e) => setDealForm(prev => ({ ...prev, Deal_Probablity: e.target.value }))}
                    placeholder="50"
                    className="h-10 text-xs border-slate-200 dark:border-slate-800"
                  />
                </div>
              </div>
            </div>

            {/* Product Linkage Section - Strictly 1 Product per Deal */}
            <div className="space-y-3 pt-2 border-t dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4" style={{ color: primaryColor }} />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    Deal Product Linkage
                  </span>
                  <Badge variant="outline" className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
                    1 Product per Deal
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  {productsLoading ? (
                    <span className="flex items-center gap-1 text-slate-400">
                      <Loader2 className="h-3 w-3 animate-spin" /> Loading catalog...
                    </span>
                  ) : (
                    <span className="text-slate-400 font-mono">
                      {productCatalog.length} products
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => loadProducts(true)}
                    title="Refresh product list"
                    className="h-6 w-6 p-0 text-slate-400 hover:text-slate-700"
                  >
                    <RefreshCw className={`h-3 w-3 ${productsLoading ? 'animate-spin' : ''}`} />
                  </Button>
                </div>
              </div>

              {/* Product Selection & Specification Card */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
                {/* Product Search & Dropdown Picker */}
                <div className="space-y-1.5 relative">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <span>Select Product</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleSelectCustomProduct}
                      className="text-[11px] font-semibold hover:underline"
                      style={{ color: primaryColor }}
                    >
                      + Custom / Non-Catalog Product
                    </button>
                  </div>

                  {/* Selected Product Summary or Search Box */}
                  {dealProduct.productName && dealProduct.productId !== 'custom' && !isProductSelectOpen ? (
                    <div className="flex items-center justify-between p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-md bg-emerald-100 dark:bg-emerald-900/60 flex items-center justify-center shrink-0">
                          <Package className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                            {dealProduct.productName}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            {dealProduct.articleNo && (
                              <span className="font-mono bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                                Art: {dealProduct.articleNo}
                              </span>
                            )}
                            <span>UOM: {dealProduct.uom || 'PCS'}</span>
                          </div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsProductSelectOpen(true);
                          setProductSearch('');
                        }}
                        className="h-7 text-[11px] font-semibold border-slate-300 dark:border-slate-700 shrink-0"
                      >
                        Change Product
                      </Button>
                    </div>
                  ) : dealProduct.productId === 'custom' ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-[10px] bg-amber-50 dark:bg-amber-950/40 text-amber-700 border-amber-200">
                          Custom Product
                        </Badge>
                        <button
                          type="button"
                          onClick={() => {
                            setIsProductSelectOpen(true);
                            setDealProduct(prev => ({ ...prev, productId: '' }));
                          }}
                          className="text-[11px] text-slate-500 hover:underline"
                        >
                          Pick from Catalog instead
                        </button>
                      </div>
                      <Input
                        placeholder="Enter custom product name / description *"
                        value={dealProduct.productName}
                        onChange={(e) => setDealProduct(prev => ({ ...prev, productName: e.target.value }))}
                        className="h-9 text-xs border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                        required
                        autoFocus
                      />
                    </div>
                  ) : (
                    <div className="space-y-1 relative">
                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder={productCatalog.length === 0 ? "Loading product catalog..." : "Search product by name or article number..."}
                          value={productSearch}
                          onChange={(e) => {
                            setProductSearch(e.target.value);
                            setIsProductSelectOpen(true);
                          }}
                          onFocus={() => setIsProductSelectOpen(true)}
                          className="h-9 pl-9 pr-8 text-xs border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                        />
                        {productSearch && (
                          <button
                            type="button"
                            onClick={() => setProductSearch('')}
                            className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {/* Dropdown Results List */}
                      {isProductSelectOpen && (
                        <div className="absolute z-50 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl divide-y divide-slate-100 dark:divide-slate-800">
                          {productsLoading ? (
                            <div className="p-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                              Loading product catalog...
                            </div>
                          ) : filteredProducts.length === 0 ? (
                            <div className="p-4 text-center text-xs text-slate-500 space-y-1">
                              <p>No products match "{productSearch}".</p>
                              <button
                                type="button"
                                onClick={handleSelectCustomProduct}
                                className="text-xs font-semibold underline"
                                style={{ color: primaryColor }}
                              >
                                Use "{productSearch}" as custom product
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 text-[11px] text-slate-500 flex items-center justify-between sticky top-0 z-10">
                                <span>Showing {filteredProducts.length} results</span>
                                <button
                                  type="button"
                                  onClick={() => setIsProductSelectOpen(false)}
                                  className="text-slate-400 hover:text-slate-600 font-medium"
                                >
                                  Close ✕
                                </button>
                              </div>
                              {filteredProducts.map((p: any) => {
                                const isSelected = dealProduct.productId === p.id;
                                const uomStr = p.p_uom?.uom_name || p.p_packing_quantity_uom || 'PCS';
                                return (
                                  <div
                                    key={p.id}
                                    onClick={() => handleDealProductSelect(p)}
                                    className={`p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer transition-colors flex items-center justify-between gap-3 text-xs ${
                                      isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                        {p.p_name}
                                      </p>
                                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                        {p.p_article_no && (
                                          <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[10px]">
                                            Art: {p.p_article_no}
                                          </span>
                                        )}
                                        <span>UOM: {uomStr}</span>
                                        {p.p_category?.cat_name && (
                                          <span className="text-slate-400 truncate">• {p.p_category.cat_name}</span>
                                        )}
                                      </div>
                                    </div>
                                    {isSelected && (
                                      <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                                    )}
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Product Specifications Grid: Article No, UOM, Quantity, Unit Price */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Article No</label>
                    <Input
                      placeholder="e.g. ART-001"
                      value={dealProduct.articleNo || ''}
                      onChange={(e) => setDealProduct(prev => ({ ...prev, articleNo: e.target.value }))}
                      className="h-8 text-xs font-mono border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">UOM</label>
                    <Input
                      placeholder="PCS, BOX, KG"
                      value={dealProduct.uom || 'PCS'}
                      onChange={(e) => setDealProduct(prev => ({ ...prev, uom: e.target.value }))}
                      className="h-8 text-xs uppercase border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Quantity</label>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={dealProduct.quantity}
                      onChange={(e) => handleUpdateProductQuantity(parseInt(e.target.value, 10))}
                      className="h-8 text-xs font-mono text-right border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Unit Price (€)</label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={dealProduct.unitPrice}
                      onChange={(e) => handleUpdateProductUnitPrice(parseFloat(e.target.value))}
                      className="h-8 text-xs font-mono text-right border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>

                {/* Total Value Live Calculation Banner */}
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mt-2">
                  <div className="flex items-center gap-2">
                    <Euro className="h-4 w-4 text-emerald-600" />
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Deal Value</p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {dealProduct.quantity || 1} {dealProduct.uom || 'PCS'} × €{dealProduct.unitPrice || 0}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold font-mono text-slate-900 dark:text-white" style={{ color: primaryColor }}>
                      {formatCurrency(dealProduct.totalAmount || ((dealProduct.quantity || 1) * (dealProduct.unitPrice || 0)))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Deal Note */}
            <div className="space-y-1.5 pt-2 border-t dark:border-slate-800">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Notes & Remarks</label>
              <Textarea
                value={dealForm.Deal_Note}
                onChange={(e) => setDealForm(prev => ({ ...prev, Deal_Note: e.target.value }))}
                placeholder="Add any specific deal terms, customer requests, or notes..."
                className="text-xs min-h-[70px] border-slate-200 dark:border-slate-800"
              />
            </div>

            {/* Footer buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDealModalOpen(false)}
                className="h-10 text-xs px-5 border-slate-200 dark:border-slate-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={dealSubmitting}
                className="h-10 text-xs px-6 font-bold text-white shadow-xs"
                style={{ backgroundColor: primaryColor }}
              >
                {dealSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Saving...
                  </>
                ) : (
                  editingDealId ? 'Update Deal' : 'Create Deal'
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
