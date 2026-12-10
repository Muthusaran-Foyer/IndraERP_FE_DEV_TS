import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Download, 
  MoreHorizontal, 
  Edit, 
  Trash2, 
  Megaphone,
  DollarSign,
  TrendingUp,
  Users,
  AlertCircle,
  Percent,
  Mail,
  Linkedin,
  Instagram,
  Smartphone,
  Calendar,
  Video,
  Globe,
  Info,
  Clock,
  Link,
  MapPin,
  User,
  Pencil,
  Eye,
  X,
  ChevronRight,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  Lock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ReusableTable, ColumnConfig } from '@/components/ui/ReusableTable';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'motion/react';
import { NavLink } from 'react-router-dom';
import { toast } from 'sonner';

// Custom WhatsApp Icon SVG Component
const WhatsAppIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <svg className={`${className} text-[#25D366] fill-current`} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.488 1.459 5.416 1.46h.005c5.566 0 10.1-4.532 10.104-10.1.002-2.699-1.047-5.236-2.951-7.143C17.31 1.464 14.773.415 12.008.415 6.43.415 1.895 4.947 1.892 10.528c-.001 1.93.504 3.81 1.462 5.418L2.35 20.358l4.297-1.204zM17.9 14.852c-.322-.16-.1.9-.323-1.6-.16-.322-.59-.516-.913-.677-.323-.16-1.897-.933-2.18-.1.036-.282-.226-.436-.452-.516-.226-.08-1.516-.403-2.58.548-.823.823-1.37 1.823-1.53 2.1-.16.28-.016.43.124.57.126.126.282.322.42.484.14.16.186.274.28.452.093.18.046.338-.023.5-.069.16-.62 1.484-.855 2.048-.228.55-.458.484-.62.476-.153-.008-.33-.008-.508-.008-.18 0-.476.067-.726-.206-.25-.274-.95-.93-.95-2.27 0-1.34.975-2.637 1.112-2.82.137-.184 1.92-2.93 4.65-4.113.65-.28 1.157-.448 1.553-.573.654-.208 1.25-.178 1.72-.25.525-.078 1.62-.663 1.85-.92.228-.258.228-.48.15-.623-.076-.14-.282-.226-.6-.386z"/>
  </svg>
);

interface Campaign {
  id: string;
  name: string;
  type: 'Email' | 'WhatsApp' | 'LinkedIn' | 'Instagram' | 'SMS' | 'Event' | 'Webinar' | 'Other';
  status: 'Planned' | 'Active' | 'Paused' | 'Completed';
  budget: number;
  spend: number;
  leadsGenerated: number;
  roi: number; // percentage
  startDate: string;
  endDate?: string;
  description?: string;

  // Email-specific Settings
  emailSubject?: string;
  senderName?: string;
  senderEmail?: string;
  emailTemplate?: string;
  targetSegment?: string;

  // WhatsApp-specific Settings
  whatsappSender?: string;
  whatsappTemplateName?: string;
  whatsappMessageBody?: string;
  whatsappMediaUrl?: string;

  // LinkedIn-specific Settings
  linkedinAdAccount?: string;
  linkedinCampaignGroup?: string;
  linkedinTargetAudience?: string;
  linkedinAdCreativeUrl?: string;

  // Instagram-specific Settings
  instagramAccount?: string;
  instagramPlacement?: 'Feed' | 'Stories' | 'Reels' | 'Explore' | 'All';
  instagramAudienceInterests?: string;
  instagramMediaUrl?: string;
  instagramCta?: string;

  // SMS-specific Settings
  smsSenderId?: string;
  smsMessageBody?: string;
  smsTargetList?: string;

  // Event-specific Settings
  eventVenueType?: 'Physical' | 'Virtual' | 'Hybrid';
  eventAddress?: string;
  eventCapacity?: number;
  eventTicketPrice?: number;
  eventSpeakers?: string;
  eventAgenda?: string;

  // Webinar-specific Settings
  webinarPlatform?: 'Zoom' | 'MS Teams' | 'Google Meet' | 'Webex' | 'Other';
  webinarJoinUrl?: string;
  webinarDuration?: number; // in minutes
  webinarSpeakers?: string;
}

const initialCampaigns: Campaign[] = [
  { 
    id: 'CAM-501', 
    name: 'Spring Logistics Newsletter', 
    type: 'Email', 
    status: 'Active', 
    budget: 5000, 
    spend: 3200, 
    leadsGenerated: 245, 
    roi: 340, 
    startDate: '2026-03-01',
    endDate: '2026-05-31',
    description: 'Outbound product marketing newsletter campaign promoting new logistics tools.',
    emailSubject: 'Say Hello to the New Indra Logistics Suite!',
    senderName: 'Marketing Team',
    senderEmail: 'marketing@indra.com',
    emailTemplate: 'Logistics Special v2',
    targetSegment: 'EU Retail Logistics'
  },
  { 
    id: 'CAM-502', 
    name: 'Q2 Tech Webinar', 
    type: 'Webinar', 
    status: 'Active', 
    budget: 2500, 
    spend: 1800, 
    leadsGenerated: 189, 
    roi: 210, 
    startDate: '2026-04-15',
    endDate: '2026-04-16',
    description: 'Expert panel session regarding B2B SaaS supply chain optimization.',
    webinarPlatform: 'Zoom',
    webinarJoinUrl: 'https://zoom.us/j/9821738910',
    webinarDuration: 60,
    webinarSpeakers: 'Dr. Emily Watson, John Doe'
  },
  { 
    id: 'CAM-503', 
    name: 'WhatsApp Business Outreach', 
    type: 'WhatsApp', 
    status: 'Active', 
    budget: 1200, 
    spend: 850, 
    leadsGenerated: 312, 
    roi: 185, 
    startDate: '2026-02-10',
    endDate: '2026-04-10',
    description: 'Direct conversational marketing template broadcast for active customers.',
    whatsappSender: '+49 170 1234567',
    whatsappTemplateName: 'order_status_update',
    whatsappMessageBody: 'Hello {{1}}, your order #{{2}} has been processed. Track here: {{3}}',
    whatsappMediaUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=500&q=80'
  },
  { 
    id: 'CAM-504', 
    name: 'LinkedIn Lead Gen Ads', 
    type: 'LinkedIn', 
    status: 'Paused', 
    budget: 4000, 
    spend: 3900, 
    leadsGenerated: 98, 
    roi: 95, 
    startDate: '2026-01-15',
    endDate: '2026-03-15',
    description: 'Sponsored updates targeting Operations Managers in central Europe.',
    linkedinAdAccount: 'Indra B2B EMEA',
    linkedinCampaignGroup: 'SupplyChain2026',
    linkedinTargetAudience: 'Job Titles: Operations Manager, Supply Chain Director; Location: Germany, Netherlands',
    linkedinAdCreativeUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=500&q=80'
  },
  { 
    id: 'CAM-505', 
    name: 'Instagram Summer Promo', 
    type: 'Instagram', 
    status: 'Planned', 
    budget: 3500, 
    spend: 0, 
    leadsGenerated: 0, 
    roi: 0, 
    startDate: '2026-07-01',
    endDate: '2026-07-31',
    description: 'Brand awareness visual promotion for summer discounts.',
    instagramAccount: '@indra_logistics',
    instagramPlacement: 'All',
    instagramAudienceInterests: 'Age: 21-45, Interests: E-commerce, Logistics, Supply Chain',
    instagramCta: 'Learn More',
    instagramMediaUrl: 'https://images.unsplash.com/photo-1542744094-3a31f103e35f?auto=format&fit=crop&w=500&q=80'
  },
  { 
    id: 'CAM-506', 
    name: 'Munich Logistics Expo 2026', 
    type: 'Event', 
    status: 'Planned', 
    budget: 25000, 
    spend: 5000, 
    leadsGenerated: 0, 
    roi: 0, 
    startDate: '2026-06-20',
    endDate: '2026-06-23',
    description: 'Physical exhibition booth at Munich logistics center.',
    eventVenueType: 'Physical',
    eventAddress: 'Messe München, Hall B2, Booth 302',
    eventCapacity: 500,
    eventTicketPrice: 0,
    eventSpeakers: 'Marcus Aurelius, CEO; Jean Dupont, Logistics Lead',
    eventAgenda: '10:00 AM Boot Demos; 2:00 PM Panel Q&A Session; 5:00 PM Networking Drinks'
  },
  { 
    id: 'CAM-507', 
    name: 'SMS Notification Broadcast', 
    type: 'SMS', 
    status: 'Completed', 
    budget: 1500, 
    spend: 1500, 
    leadsGenerated: 142, 
    roi: 450, 
    startDate: '2025-11-01',
    endDate: '2025-11-02',
    description: 'Quick discount notification alert sent to verified phone numbers.',
    smsSenderId: 'INDRA_SMS',
    smsMessageBody: 'INDRA Alert: Get 15% off logistics subscription this month only! Use code INDRA15. Register here: indra.com/promo',
    smsTargetList: 'Active Customers Germany'
  }
];

interface CampaignReference {
  id: string;
  name: string;
  campaignId: string;
  contactIds: string[];
}

const contactsList = [
  { id: 'CON-301', name: 'Alice Smith', email: 'alice@acme.com', company: 'Acme Corporation' },
  { id: 'CON-302', name: 'Robert Johnson', email: 'r.johnson@nexus.com', company: 'Nexus Logistics' },
  { id: 'CON-303', name: 'Emma Watson', email: 'emma@globalsol.nl', company: 'Global Solutions Group' },
  { id: 'CON-304', name: 'David Miller', email: 'd.miller@dutchtrade.nl', company: 'Dutch Trading Company' },
  { id: 'CON-305', name: 'Sophia Davis', email: 'sophia@apexstores.co.uk', company: 'Apex Stores Ltd' },
  { id: 'CON-306', name: 'Michael Brown', email: 'm.brown@vanguard.com', company: 'Vanguard Industrial' }
];

const initialCampaignReferences: CampaignReference[] = [
  {
    id: 'REF-901',
    name: 'Logistics Partners EMEA',
    campaignId: 'CAM-501',
    contactIds: ['CON-301', 'CON-303', 'CON-306']
  },
  {
    id: 'REF-902',
    name: 'Tech Stakeholders APAC',
    campaignId: 'CAM-502',
    contactIds: ['CON-303', 'CON-304']
  },
  {
    id: 'REF-903',
    name: 'Mobile Notification List',
    campaignId: 'CAM-503',
    contactIds: ['CON-301', 'CON-302', 'CON-305']
  },
  {
    id: 'REF-904',
    name: 'Enterprise Leads EU',
    campaignId: 'CAM-504',
    contactIds: ['CON-302', 'CON-303', 'CON-306']
  },
  {
    id: 'REF-905',
    name: 'Promo Audience UK',
    campaignId: 'CAM-505',
    contactIds: ['CON-304', 'CON-305']
  },
  {
    id: 'REF-906',
    name: 'Munich Attendees',
    campaignId: 'CAM-506',
    contactIds: ['CON-301', 'CON-302', 'CON-303']
  },
  {
    id: 'REF-907',
    name: 'SMS Broadcast List',
    campaignId: 'CAM-507',
    contactIds: ['CON-304', 'CON-305', 'CON-306']
  }
];

export default function CampaignManagementPage() {
  const { primaryColor } = useStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [campPage, setCampPage] = useState(1);
  const [campPageSize, setCampPageSize] = useState(10);
  
  // Sheet Form States
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);

  // Form State Hooks
  const [name, setName] = useState('');
  const [type, setType] = useState<Campaign['type']>('Email');
  const [status, setStatus] = useState<Campaign['status']>('Planned');
  const [budget, setBudget] = useState('');
  const [spend, setSpend] = useState('0');
  const [leadsGenerated, setLeadsGenerated] = useState('0');
  const [roi, setRoi] = useState('0');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCampaignRef, setSelectedCampaignRef] = useState('REF-901');

  // Tab State
  const [activeTab, setActiveTab] = useState<'campaigns' | 'references'>('campaigns');

  // Campaign References states
  const [campaignReferences, setCampaignReferences] = useState<CampaignReference[]>(initialCampaignReferences);
  const [isRefDialogOpen, setIsRefDialogOpen] = useState(false);
  const [editingReference, setEditingReference] = useState<CampaignReference | null>(null);
  const [refName, setRefName] = useState('');
  const [refCampaignId, setRefCampaignId] = useState('');
  const [refContactIds, setRefContactIds] = useState<string[]>([]);
  const [refSearchQuery, setRefSearchQuery] = useState('');
  const [refPage, setRefPage] = useState(1);
  const [refPageSize, setRefPageSize] = useState(10);

  // Email state hooks
  const [emailSubject, setEmailSubject] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [emailTemplate, setEmailTemplate] = useState('Product Newsletter');
  const [targetSegment, setTargetSegment] = useState('');

  // WhatsApp state hooks
  const [whatsappSender, setWhatsappSender] = useState('');
  const [whatsappTemplateName, setWhatsappTemplateName] = useState('');
  const [whatsappMessageBody, setWhatsappMessageBody] = useState('');
  const [whatsappMediaUrl, setWhatsappMediaUrl] = useState('');

  // LinkedIn state hooks
  const [linkedinAdAccount, setLinkedinAdAccount] = useState('');
  const [linkedinCampaignGroup, setLinkedinCampaignGroup] = useState('');
  const [linkedinTargetAudience, setLinkedinTargetAudience] = useState('');
  const [linkedinAdCreativeUrl, setLinkedinAdCreativeUrl] = useState('');

  // Instagram state hooks
  const [instagramAccount, setInstagramAccount] = useState('');
  const [instagramPlacement, setInstagramPlacement] = useState<'Feed' | 'Stories' | 'Reels' | 'Explore' | 'All'>('All');
  const [instagramAudienceInterests, setInstagramAudienceInterests] = useState('');
  const [instagramMediaUrl, setInstagramMediaUrl] = useState('');
  const [instagramCta, setInstagramCta] = useState('Learn More');

  // SMS state hooks
  const [smsSenderId, setSmsSenderId] = useState('');
  const [smsMessageBody, setSmsMessageBody] = useState('');
  const [smsTargetList, setSmsTargetList] = useState('');

  // Event state hooks
  const [eventVenueType, setEventVenueType] = useState<'Physical' | 'Virtual' | 'Hybrid'>('Physical');
  const [eventAddress, setEventAddress] = useState('');
  const [eventCapacity, setEventCapacity] = useState('');
  const [eventTicketPrice, setEventTicketPrice] = useState('0');
  const [eventSpeakers, setEventSpeakers] = useState('');
  const [eventAgenda, setEventAgenda] = useState('');

  // Webinar state hooks
  const [webinarPlatform, setWebinarPlatform] = useState<'Zoom' | 'MS Teams' | 'Google Meet' | 'Webex' | 'Other'>('Zoom');
  const [webinarJoinUrl, setWebinarJoinUrl] = useState('');
  const [webinarDuration, setWebinarDuration] = useState('60');
  const [webinarSpeakers, setWebinarSpeakers] = useState('');

  // Preview Drawer States
  const [selectedCampForPreview, setSelectedCampForPreview] = useState<Campaign | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Open creation sheet
  const openCreateForm = () => {
    setEditingCampaign(null);
    setName('');
    setType('Email');
    setStatus('Planned');
    setBudget('');
    setSpend('0');
    setLeadsGenerated('0');
    setRoi('0');
    setStartDate(new Date().toISOString().split('T')[0]);
    setEndDate('');
    setDescription('');
    
    setEmailSubject('');
    setSenderName('Indra Sales');
    setSenderEmail('sales@indra.com');
    setEmailTemplate('Product Newsletter');
    setTargetSegment('');

    setWhatsappSender('+49 170 999999');
    setWhatsappTemplateName('welcome_template');
    setWhatsappMessageBody('Hello {{1}}, welcome to Indra! Your verification code is {{2}}.');
    setWhatsappMediaUrl('');

    setLinkedinAdAccount('Indra Corporate');
    setLinkedinCampaignGroup('Q2 LeadGen');
    setLinkedinTargetAudience('Job Titles: CTO, Logistics Manager');
    setLinkedinAdCreativeUrl('');

    setInstagramAccount('@indra_erp');
    setInstagramPlacement('All');
    setInstagramAudienceInterests('Interests: Enterprise Software, Logistics');
    setInstagramMediaUrl('');
    setInstagramCta('Learn More');

    setSmsSenderId('INDRA_ERP');
    setSmsMessageBody('INDRA Alert: Please confirm your subscription by replying YES.');
    setSmsTargetList('Opt-in Customers');

    setEventVenueType('Physical');
    setEventAddress('Exhibition Center, Frankfurt');
    setEventCapacity('200');
    setEventTicketPrice('0');
    setEventSpeakers('Marcus Aurelius, Jean Dupont');
    setEventAgenda('Keynote at 10 AM, Product demo at 11 AM.');

    setWebinarPlatform('Zoom');
    setWebinarJoinUrl('https://zoom.us/j/indra-webinar-session');
    setWebinarDuration('60');
    setWebinarSpeakers('Dr. Emily Watson');

    setSelectedCampaignRef(initialCampaignReferences[0]?.id || '');
    setIsSheetOpen(true);
  };

  // Open edit sheet
  const openEditForm = (camp: Campaign) => {
    setEditingCampaign(camp);
    setName(camp.name);
    setType(camp.type);
    setStatus(camp.status);
    setBudget(String(camp.budget));
    setSpend(String(camp.spend));
    setLeadsGenerated(String(camp.leadsGenerated));
    setRoi(String(camp.roi));
    setStartDate(camp.startDate);
    setEndDate(camp.endDate || '');
    setDescription(camp.description || '');

    setEmailSubject(camp.emailSubject || '');
    setSenderName(camp.senderName || '');
    setSenderEmail(camp.senderEmail || '');
    setEmailTemplate(camp.emailTemplate || 'Product Newsletter');
    setTargetSegment(camp.targetSegment || '');

    setWhatsappSender(camp.whatsappSender || '');
    setWhatsappTemplateName(camp.whatsappTemplateName || '');
    setWhatsappMessageBody(camp.whatsappMessageBody || '');
    setWhatsappMediaUrl(camp.whatsappMediaUrl || '');

    setLinkedinAdAccount(camp.linkedinAdAccount || '');
    setLinkedinCampaignGroup(camp.linkedinCampaignGroup || '');
    setLinkedinTargetAudience(camp.linkedinTargetAudience || '');
    setLinkedinAdCreativeUrl(camp.linkedinAdCreativeUrl || '');

    setInstagramAccount(camp.instagramAccount || '');
    setInstagramPlacement(camp.instagramPlacement || 'All');
    setInstagramAudienceInterests(camp.instagramAudienceInterests || '');
    setInstagramMediaUrl(camp.instagramMediaUrl || '');
    setInstagramCta(camp.instagramCta || 'Learn More');

    setSmsSenderId(camp.smsSenderId || '');
    setSmsMessageBody(camp.smsMessageBody || '');
    setSmsTargetList(camp.smsTargetList || '');

    setEventVenueType(camp.eventVenueType || 'Physical');
    setEventAddress(camp.eventAddress || '');
    setEventCapacity(camp.eventCapacity ? String(camp.eventCapacity) : '');
    setEventTicketPrice(camp.eventTicketPrice ? String(camp.eventTicketPrice) : '0');
    setEventSpeakers(camp.eventSpeakers || '');
    setEventAgenda(camp.eventAgenda || '');

    setWebinarPlatform(camp.webinarPlatform || 'Zoom');
    setWebinarJoinUrl(camp.webinarJoinUrl || '');
    setWebinarDuration(camp.webinarDuration ? String(camp.webinarDuration) : '60');
    setWebinarSpeakers(camp.webinarSpeakers || '');

    const matchingRef = campaignReferences.find(r => r.campaignId === camp.id);
    setSelectedCampaignRef(matchingRef ? matchingRef.id : (campaignReferences[0]?.id || ''));
    setIsSheetOpen(true);
  };

  // Submit Handler
  const handleSaveCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !budget || !startDate) {
      toast.error('Please fill in Campaign Name, Budget, and Start Date.');
      return;
    }

    const payload: Campaign = {
      id: editingCampaign ? editingCampaign.id : `CAM-${Math.floor(500 + Math.random() * 500)}`,
      name,
      type,
      status,
      budget: parseFloat(budget) || 0,
      spend: parseFloat(spend) || 0,
      leadsGenerated: parseInt(leadsGenerated) || 0,
      roi: parseInt(roi) || 0,
      startDate,
      endDate: endDate || undefined,
      description: description || undefined,
      
      // Dynamic settings
      ...(type === 'Email' && { emailSubject, senderName, senderEmail, emailTemplate, targetSegment }),
      ...(type === 'WhatsApp' && { whatsappSender, whatsappTemplateName, whatsappMessageBody, whatsappMediaUrl }),
      ...(type === 'LinkedIn' && { linkedinAdAccount, linkedinCampaignGroup, linkedinTargetAudience, linkedinAdCreativeUrl }),
      ...(type === 'Instagram' && { instagramAccount, instagramPlacement, instagramAudienceInterests, instagramMediaUrl, instagramCta }),
      ...(type === 'SMS' && { smsSenderId, smsMessageBody, smsTargetList }),
      ...(type === 'Event' && { eventVenueType, eventAddress, eventCapacity: parseInt(eventCapacity) || undefined, eventTicketPrice: parseFloat(eventTicketPrice) || undefined, eventSpeakers, eventAgenda }),
      ...(type === 'Webinar' && { webinarPlatform, webinarJoinUrl, webinarDuration: parseInt(webinarDuration) || undefined, webinarSpeakers }),
    };

    if (editingCampaign) {
      setCampaigns(campaigns.map(c => c.id === editingCampaign.id ? payload : c));
      toast.success(`Campaign ${editingCampaign.id} updated successfully!`);
    } else {
      setCampaigns([payload, ...campaigns]);
      toast.success(`Campaign ${payload.id} created successfully!`);
    }
    setIsSheetOpen(false);
  };

  const handleDeleteCampaign = (id: string) => {
    setCampaigns(campaigns.filter(c => c.id !== id));
    toast.success(`Campaign ${id} has been deleted.`);
  };

  // Campaign Reference handlers
  const openCreateRefForm = () => {
    setEditingReference(null);
    setRefName('');
    setRefCampaignId(campaigns[0]?.id || '');
    setRefContactIds([]);
    setIsRefDialogOpen(true);
  };

  const openEditRefForm = (ref: CampaignReference) => {
    setEditingReference(ref);
    setRefName(ref.name);
    setRefCampaignId(ref.campaignId);
    setRefContactIds(ref.contactIds);
    setIsRefDialogOpen(true);
  };

  const handleSaveReference = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refName || !refCampaignId) {
      toast.error('Please enter Reference Name and select a Campaign.');
      return;
    }
    if (refContactIds.length === 0) {
      toast.error('Please select at least one contact.');
      return;
    }

    const payload: CampaignReference = {
      id: editingReference ? editingReference.id : `REF-${Math.floor(900 + Math.random() * 900)}`,
      name: refName,
      campaignId: refCampaignId,
      contactIds: refContactIds
    };

    if (editingReference) {
      setCampaignReferences(campaignReferences.map(r => r.id === editingReference.id ? payload : r));
      toast.success(`Campaign Reference ${editingReference.id} updated!`);
    } else {
      setCampaignReferences([payload, ...campaignReferences]);
      setSelectedCampaignRef(payload.id);
      toast.success(`Campaign Reference ${payload.id} created!`);
    }
    setIsRefDialogOpen(false);
  };

  const handleDeleteReference = (id: string) => {
    setCampaignReferences(campaignReferences.filter(r => r.id !== id));
    toast.success(`Campaign Reference ${id} deleted.`);
    if (selectedCampaignRef === id) {
      setSelectedCampaignRef(campaignReferences.filter(r => r.id !== id)[0]?.id || '');
    }
  };

  const handleExport = () => {
    const headers = ['ID', 'Name', 'Type', 'Status', 'Budget', 'Spend', 'Leads Generated', 'ROI (%)', 'Start Date'];
    const data = campaigns.map(c => [c.id, c.name, c.type, c.status, c.budget, c.spend, c.leadsGenerated, c.roi, c.startDate]);
    const csvContent = [headers.join(','), ...data.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'campaigns.csv';
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Campaigns list exported successfully!');
  };

  const filteredCamps = campaigns.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const statusStyles = {
    Planned: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
    Active: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
    Paused: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800',
    Completed: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
  };

  // Channels Definition
  const CHANNELS = [
    { id: 'Email', name: 'Email Campaign', icon: Mail, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50/50 border-blue-100 hover:border-blue-300 dark:bg-blue-950/20 dark:border-blue-900/30', desc: 'Outbound newsletter & email flows' },
    { id: 'WhatsApp', name: 'WhatsApp', icon: WhatsAppIcon, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50/50 border-emerald-100 hover:border-emerald-300 dark:bg-emerald-950/20 dark:border-emerald-900/30', desc: 'Direct chat alerts & broad messages' },
    { id: 'LinkedIn', name: 'LinkedIn Ads', icon: Linkedin, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50/50 border-indigo-100 hover:border-indigo-300 dark:bg-indigo-950/20 dark:border-indigo-900/30', desc: 'B2B sponsored posts & lead gen' },
    { id: 'Instagram', name: 'Instagram Campaign', icon: Instagram, color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50/50 border-pink-100 hover:border-pink-300 dark:bg-pink-950/20 dark:border-pink-900/30', desc: 'Visual story, reels & feed ads' },
    { id: 'SMS', name: 'SMS Campaign', icon: Smartphone, color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50/50 border-purple-100 hover:border-purple-300 dark:bg-purple-950/20 dark:border-purple-900/30', desc: 'Short SMS notifications & alerts' },
    { id: 'Event', name: 'Live Event', icon: Calendar, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50/50 border-amber-100 hover:border-amber-300 dark:bg-amber-950/20 dark:border-amber-900/30', desc: 'Physical tradeshows & local expos' },
    { id: 'Webinar', name: 'Webinar', icon: Video, color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50/50 border-teal-100 hover:border-teal-300 dark:bg-teal-950/20 dark:border-teal-900/30', desc: 'Online lectures & digital panels' },
    { id: 'Other', name: 'Other Channel', icon: Globe, color: 'text-slate-600 dark:text-slate-400', bg: 'bg-slate-50/50 border-slate-200 hover:border-slate-350 dark:bg-slate-900/20 dark:border-slate-800', desc: 'Custom media, PPC, or directories' }
  ] as const;

  const paginatedCamps = useMemo(() => {
    const start = (campPage - 1) * campPageSize;
    return filteredCamps.slice(start, start + campPageSize);
  }, [filteredCamps, campPage, campPageSize]);

  const filteredRefs = useMemo(() => {
    return campaignReferences.filter(r =>
      r.name.toLowerCase().includes(refSearchQuery.toLowerCase()) ||
      r.id.toLowerCase().includes(refSearchQuery.toLowerCase())
    );
  }, [campaignReferences, refSearchQuery]);

  const paginatedRefs = useMemo(() => {
    const start = (refPage - 1) * refPageSize;
    return filteredRefs.slice(start, start + refPageSize);
  }, [filteredRefs, refPage, refPageSize]);

  const campColumns: ColumnConfig<Campaign>[] = useMemo(() => [
    {
      key: 'id',
      header: 'Campaign ID',
      sortable: true,
      width: 120,
      render: (camp) => (
        <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
          {camp.id}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Campaign Name',
      sortable: true,
      render: (camp) => (
        <button 
          type="button"
          onClick={() => {
            setSelectedCampForPreview(camp);
            setIsPreviewOpen(true);
          }}
          className="text-left font-bold text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400 hover:underline flex items-center gap-2 cursor-pointer"
        >
          <Megaphone className="h-4 w-4 text-slate-400 shrink-0" />
          {camp.name}
        </button>
      ),
    },
    {
      key: 'type',
      header: 'Channel / Type',
      sortable: true,
      render: (camp) => {
        const IconComp = CHANNELS.find(ch => ch.id === camp.type)?.icon || Globe;
        const channelColor = CHANNELS.find(ch => ch.id === camp.type)?.color || 'text-slate-500';
        const channelBg = CHANNELS.find(ch => ch.id === camp.type)?.bg || 'bg-slate-50';
        return (
          <div className="flex items-center gap-2">
            <span className={`p-1.5 rounded-lg border ${channelBg} ${channelColor}`}>
              <IconComp className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-350">{camp.type}</span>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (camp) => (
        <Badge variant="outline" className={`rounded-md font-semibold text-[11px] py-0.5 px-2.5 ${statusStyles[camp.status]}`}>
          {camp.status}
        </Badge>
      ),
    },
    {
      key: 'budget',
      header: 'Budget (EUR)',
      sortable: true,
      align: 'right',
      render: (camp) => (
        <span className="font-bold text-slate-950 dark:text-white font-mono">
          €{camp.budget.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'spend',
      header: 'Spend (EUR)',
      sortable: true,
      align: 'right',
      render: (camp) => (
        <span className="font-semibold text-slate-500 dark:text-slate-400 font-mono">
          €{camp.spend.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'leadsGenerated',
      header: 'Leads',
      sortable: true,
      align: 'center',
      render: (camp) => (
        <span className="font-bold text-slate-800 dark:text-slate-300 font-mono">
          {camp.leadsGenerated}
        </span>
      ),
    },
    {
      key: 'roi',
      header: 'ROI',
      sortable: true,
      align: 'center',
      render: (camp) => (
        <Badge variant="outline" className={`font-bold text-[11px] ${camp.roi >= 200 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : camp.roi >= 100 ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-slate-100 text-slate-650'}`}>
          {camp.roi}%
        </Badge>
      ),
    },
    {
      key: 'startDate',
      header: 'Start Date',
      sortable: true,
      render: (camp) => (
        <span className="text-sm font-semibold text-slate-600 dark:text-slate-400 font-mono">
          {camp.startDate}
        </span>
      ),
    },
  ], []);

  const renderCampActions = (camp: Campaign) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger render={
          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-600 dark:hover:text-slate-205 rounded-lg cursor-pointer">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        } />
        <DropdownMenuContent align="end" className="w-52 dark:bg-slate-900 border dark:border-slate-800 shadow-md">
          <DropdownMenuLabel className="text-[10px] font-bold uppercase text-slate-400">Campaign Actions</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => openEditForm(camp)}>
            <Edit className="h-4 w-4 text-slate-500" /> Edit Details
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => {
            setSelectedCampForPreview(camp);
            setIsPreviewOpen(true);
          }}>
            <Eye className="h-4 w-4 text-slate-500" /> View Campaign Preview
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => {
            setCampaigns(campaigns.map(c => c.id === camp.id ? { ...c, status: 'Active' } : c));
            toast.success(`Campaign ${camp.id} is now Active!`);
          }}>
            <TrendingUp className="h-4 w-4 text-emerald-600" /> Launch / Activate
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 cursor-pointer text-rose-650 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold" onClick={() => handleDeleteCampaign(camp.id)}>
            <Trash2 className="h-4 w-4 text-rose-600" /> Delete Campaign
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const refColumns: ColumnConfig<CampaignReference>[] = useMemo(() => [
    {
      key: 'id',
      header: 'Reference ID',
      sortable: true,
      width: 120,
      render: (ref) => (
        <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
          {ref.id}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Reference Name',
      sortable: true,
      render: (ref) => (
        <span className="font-bold text-slate-850 dark:text-slate-200">
          {ref.name}
        </span>
      ),
    },
    {
      key: 'campaignId',
      header: 'Linked Campaign',
      sortable: true,
      render: (ref) => {
        const linkedCamp = campaigns.find(c => c.id === ref.campaignId);
        return (
          <span className="font-semibold text-slate-700 dark:text-slate-350">
            {linkedCamp ? `${linkedCamp.name} (${linkedCamp.id})` : 'N/A'}
          </span>
        );
      },
    },
    {
      key: 'contactIds',
      header: 'Associated Contacts',
      render: (ref) => (
        <div className="flex flex-wrap gap-1.5 max-w-[400px]">
          {ref.contactIds.map(cid => {
            const contact = contactsList.find(c => c.id === cid);
            return (
              <Badge key={cid} variant="outline" className="text-[10px] py-0.5 px-2 bg-slate-50 dark:bg-slate-950 font-semibold border-slate-200 dark:border-slate-850 rounded">
                {contact ? contact.name : cid}
              </Badge>
            );
          })}
        </div>
      ),
    },
  ], [campaigns]);

  const renderRefActions = (ref: CampaignReference) => (
    <div className="flex justify-end">
      <DropdownMenu>
        <DropdownMenuTrigger render={
          <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        } />
        <DropdownMenuContent align="end" className="w-40 dark:bg-slate-850">
          <DropdownMenuLabel className="text-[10px] font-bold uppercase text-slate-450">Actions</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => openEditRefForm(ref)}>
            <Edit className="h-3.5 w-3.5 text-slate-505" /> Edit Reference
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold text-rose-600" onClick={() => handleDeleteReference(ref.id)}>
            <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete Reference
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  // Render Device Mockup Live Preview
  const renderLiveMockup = (data: {
    type: Campaign['type'];
    name: string;
    description?: string;
    emailSubject?: string;
    senderName?: string;
    senderEmail?: string;
    emailTemplate?: string;
    whatsappMessageBody?: string;
    whatsappMediaUrl?: string;
    whatsappSender?: string;
    whatsappTemplateName?: string;
    linkedinAdAccount?: string;
    linkedinAdCreativeUrl?: string;
    linkedinTargetAudience?: string;
    instagramMediaUrl?: string;
    instagramCta?: string;
    instagramAccount?: string;
    instagramPlacement?: string;
    smsMessageBody?: string;
    smsSenderId?: string;
    eventVenueType?: string;
    eventAddress?: string;
    eventCapacity?: string | number;
    eventTicketPrice?: string | number;
    eventSpeakers?: string;
    webinarPlatform?: string;
    webinarJoinUrl?: string;
    webinarDuration?: string | number;
    webinarSpeakers?: string;
  }) => {

    const fallbackImage = "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=500&q=80";

    switch (data.type) {
      case 'Email':
        return (
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-slate-900 text-left">
            {/* Header window control */}
            <div className="bg-slate-100 dark:bg-slate-850 px-4 py-2 border-b dark:border-slate-800 flex items-center justify-between">
              <div className="flex gap-1.5">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="text-[10px] font-mono text-slate-400 select-none">indra-mail-preview.net</span>
              <div className="w-10" />
            </div>
            {/* Address fields */}
            <div className="p-4 border-b dark:border-slate-800 text-xs space-y-1.5 bg-slate-50/50 dark:bg-slate-950/20">
              <div className="flex"><span className="text-slate-400 w-12 shrink-0">From:</span><span className="font-semibold text-slate-700 dark:text-slate-350">{data.senderName || 'Marketing Team'} &lt;{data.senderEmail || 'newsletter@indra.com'}&gt;</span></div>
              <div className="flex"><span className="text-slate-400 w-12 shrink-0">To:</span><span className="text-slate-650">leads-segment@indra-crm.internal</span></div>
              <div className="flex"><span className="text-slate-400 w-12 shrink-0">Subject:</span><span className="font-bold text-slate-900 dark:text-white">{data.emailSubject || 'Welcome to Indra ERP!'}</span></div>
            </div>
            {/* Email Body */}
            <div className="p-6 space-y-4 max-h-[300px] overflow-y-auto text-xs leading-relaxed text-slate-650 dark:text-slate-350">
              <div className="border-b pb-3 dark:border-slate-800">
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  Template: {data.emailTemplate || 'Product Newsletter'}
                </span>
              </div>
              <h2 className="text-sm font-extrabold text-slate-800 dark:text-white">Discover the next level of logistics automation</h2>
              <p>Hi there,</p>
              <p>We are excited to share new features in our workspace dashboard. Empower your sales pipelines and campaigns directly through integrated workflow triggers.</p>
              <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border dark:border-slate-850 text-[11px] italic">
                {data.description || 'Campaign details template description block placeholder.'}
              </div>
              <div className="pt-3">
                <button type="button" className="bg-blue-600 text-white font-bold py-1.5 px-4 rounded text-[11px] shadow-xs">
                  Explore Features
                </button>
              </div>
              <div className="border-t pt-4 dark:border-slate-850 text-[10px] text-slate-400 text-center">
                © 2026 Indra ERP. All rights reserved. 123 Business Rd, Munich.
              </div>
            </div>
          </div>
        );

      case 'WhatsApp':
        return (
          <div className="w-[300px] mx-auto border-8 border-slate-800 dark:border-slate-950 rounded-[36px] overflow-hidden shadow-lg bg-[#efeae2] relative text-left">
            {/* Camera notch */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-4 bg-slate-800 rounded-full z-10 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-slate-900 border border-slate-750" />
            </div>
            {/* WhatsApp Header */}
            <div className="bg-[#075e54] text-white pt-7 pb-2.5 px-3 flex items-center gap-2 shadow-xs">
              <div className="h-7 w-7 rounded-full bg-slate-200 flex items-center justify-center font-bold text-[10px] text-teal-800">
                I
              </div>
              <div>
                <p className="text-[11px] font-bold leading-tight">Indra Broadcast</p>
                <span className="text-[8px] opacity-80 block">online</span>
              </div>
            </div>
            {/* Messages body */}
            <div className="p-3 space-y-2 min-h-[280px] max-h-[320px] overflow-y-auto flex flex-col justify-end">
              <div className="text-[8px] bg-sky-100 text-sky-850 self-center px-2 py-0.5 rounded shadow-2xs font-semibold uppercase tracking-wider mb-2">
                WhatsApp Template: {data.whatsappTemplateName || 'Broadcast'}
              </div>
              
              <div className="bg-white dark:bg-slate-900 rounded-lg p-2.5 text-[10.5px] max-w-[85%] self-start shadow-3xs leading-relaxed text-slate-850 dark:text-slate-200">
                {data.whatsappMediaUrl && (
                  <img 
                    src={data.whatsappMediaUrl} 
                    alt="WhatsApp Media" 
                    className="rounded-md mb-2 object-cover max-h-[110px] w-full"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = fallbackImage;
                    }}
                  />
                )}
                <p className="whitespace-pre-wrap">
                  {data.whatsappMessageBody || 'WhatsApp template message preview will load here...'}
                </p>
                <div className="text-[8px] text-slate-400 text-right mt-1">
                  {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
            {/* Input bar */}
            <div className="bg-slate-100 dark:bg-slate-950 p-2 border-t flex items-center gap-1.5">
              <div className="bg-white dark:bg-slate-900 flex-1 rounded-full px-3 py-1 text-[9px] text-slate-400">
                Message...
              </div>
              <div className="h-6 w-6 rounded-full bg-[#128c7e] flex items-center justify-center text-white text-[10px]">
                ➤
              </div>
            </div>
          </div>
        );

      case 'SMS':
        return (
          <div className="w-[300px] mx-auto border-8 border-slate-850 dark:border-slate-950 rounded-[36px] overflow-hidden shadow-lg bg-slate-50 dark:bg-slate-900 relative text-left">
            {/* Camera notch */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 w-20 h-4 bg-slate-800 rounded-full z-10" />
            {/* SMS Header */}
            <div className="bg-slate-100 dark:bg-slate-950 pt-7 pb-2.5 px-3 border-b text-center">
              <p className="text-[10px] font-bold text-slate-500">Sender ID</p>
              <h4 className="text-xs font-bold text-slate-800 dark:text-white leading-tight mt-0.5">{data.smsSenderId || 'INDRA_SMS'}</h4>
            </div>
            {/* SMS Feed */}
            <div className="p-3 space-y-2 min-h-[280px] max-h-[320px] overflow-y-auto flex flex-col justify-end">
              <div className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-2xl px-3 py-2 text-[10px] max-w-[85%] self-start shadow-3xs leading-relaxed whitespace-pre-wrap">
                {data.smsMessageBody || 'SMS broadcast body text template preview...'}
              </div>
              <div className="text-[8px] text-slate-400 self-start ml-2">
                iMessage • {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
            {/* Input bar */}
            <div className="bg-slate-100 dark:bg-slate-950 p-2 border-t flex items-center">
              <div className="bg-white dark:bg-slate-900 border rounded-full px-3 py-1 flex-1 text-[9px] text-slate-300">
                Text Message
              </div>
            </div>
          </div>
        );

      case 'LinkedIn':
        return (
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-950 text-left shadow-2xs">
            {/* Card Header */}
            <div className="p-4 flex items-center justify-between border-b dark:border-slate-900">
              <div className="flex gap-2.5 items-center">
                <div className="h-9 w-9 rounded-full bg-slate-100 border flex items-center justify-center text-xs font-extrabold text-blue-800">
                  IN
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">Indra ERP Solutions</h4>
                  <span className="text-[9px] text-slate-400 block mt-0.5">Sponsored • 🌐 B2B Enterprise</span>
                </div>
              </div>
              <MoreHorizontal className="h-4 w-4 text-slate-400" />
            </div>
            {/* Card Copy */}
            <div className="px-4 pt-3 pb-2 text-xs leading-relaxed text-slate-700 dark:text-slate-350">
              <p className="font-semibold text-blue-600 mb-1">Account: {data.linkedinAdAccount || 'Default Corporate'}</p>
              <p className="font-bold text-slate-900 dark:text-white mb-2">{data.name}</p>
              <p className="text-slate-650">{data.description || 'Targeting operations specialists globally with scalable supply chain intelligence.'}</p>
            </div>
            {/* Card Media Image */}
            <div className="border-y dark:border-slate-900 relative bg-slate-50 dark:bg-slate-900 h-[170px] overflow-hidden">
              <img 
                src={data.linkedinAdCreativeUrl || fallbackImage} 
                alt="Ad Creative" 
                className="w-full h-full object-cover" 
                onError={(e) => {
                  (e.target as HTMLImageElement).src = fallbackImage;
                }}
              />
            </div>
            {/* Card CTA Block */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900 flex justify-between items-center text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider">Indra Enterprise</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">Request a Free Platform Trial</span>
              </div>
              <button type="button" className="border-2 border-blue-600 text-blue-600 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-400 font-extrabold px-3 py-1 rounded text-[10.5px]">
                Sign Up
              </button>
            </div>
          </div>
        );

      case 'Instagram':
        return (
          <div className="w-[300px] mx-auto border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950 text-left shadow-xs">
            {/* Header */}
            <div className="p-3 flex items-center justify-between border-b dark:border-slate-900">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-0.5">
                  <div className="h-full w-full bg-white dark:bg-slate-950 rounded-full flex items-center justify-center text-[7px] font-bold">
                    IN
                  </div>
                </div>
                <div>
                  <h4 className="text-[11px] font-extrabold text-slate-900 dark:text-white leading-tight">
                    {data.instagramAccount || '@indra_logistics'}
                  </h4>
                  <span className="text-[8px] text-slate-400 block">Sponsored</span>
                </div>
              </div>
              <MoreHorizontal className="h-3.5 w-3.5 text-slate-400" />
            </div>
            {/* Feed Image */}
            <div className="h-[240px] bg-slate-100 dark:bg-slate-900 overflow-hidden">
              <img 
                src={data.instagramMediaUrl || fallbackImage} 
                alt="Instagram Ad Content" 
                className="w-full h-full object-cover" 
                onError={(e) => {
                  (e.target as HTMLImageElement).src = fallbackImage;
                }}
              />
            </div>
            {/* CTA action bar */}
            <div className="bg-[#3897f0] text-white py-2 px-3 flex justify-between items-center text-[10.5px] font-bold select-none cursor-pointer">
              <span>{data.instagramCta || 'Learn More'}</span>
              <span>➔</span>
            </div>
            {/* Caption */}
            <div className="p-3 text-[10.5px] leading-relaxed text-slate-850 dark:text-slate-250">
              <p className="font-extrabold">{data.instagramAccount || '@indra_logistics'} <span className="font-normal text-slate-650 ml-1">{data.description || 'Summer special promotions. Claim your voucher code inside.'}</span></p>
              <span className="text-[8px] text-slate-400 uppercase font-bold tracking-wider mt-1 block">Placement: {data.instagramPlacement || 'All Feed'}</span>
            </div>
          </div>
        );

      case 'Event':
        return (
          <div className="border border-dashed border-amber-300 rounded-xl overflow-hidden bg-amber-50/20 dark:bg-amber-950/10 p-5 text-left shadow-2xs relative">
            <div className="absolute top-3 right-3 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
              {data.eventVenueType || 'Physical'} Format
            </div>
            <div className="flex gap-2 items-center text-amber-600 dark:text-amber-400 mb-3">
              <Calendar className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Conference / Exhibition</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug mb-1">{data.name || 'Annual Logistics Expo 2026'}</h3>
            <p className="text-[11px] text-slate-500 mb-3 font-semibold">{data.description || 'Global industry networking event.'}</p>
            
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 mt-1 grid grid-cols-2 gap-3 text-[11px] leading-relaxed">
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Venue / Address</span>
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-start gap-1">
                  <MapPin className="h-3 w-3 mt-0.5 shrink-0 text-slate-400" />
                  {data.eventAddress || 'Munich Exhibition Center'}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Key Speakers</span>
                <span className="font-bold text-slate-750 dark:text-slate-350">{data.eventSpeakers || 'Marcus Aurelius, Jean Dupont'}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Attendance Cap</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">{data.eventCapacity || 'Unlimited'} seats</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Ticket Price</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">
                  {Number(data.eventTicketPrice) > 0 ? `€${data.eventTicketPrice}` : 'Free Admission'}
                </span>
              </div>
            </div>
            <div className="mt-4 pt-1">
              <button type="button" className="w-full bg-amber-500 text-white font-extrabold py-2 px-4 rounded-lg text-xs tracking-wider shadow-xs hover:bg-amber-600 transition-colors">
                REGISTRATION OPEN
              </button>
            </div>
          </div>
        );

      case 'Webinar':
        return (
          <div className="border border-teal-200 dark:border-teal-900 rounded-xl overflow-hidden bg-teal-50/10 dark:bg-teal-950/10 p-5 text-left shadow-2xs relative">
            <div className="absolute top-3 right-3 text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
              Platform: {data.webinarPlatform || 'Zoom'}
            </div>
            <div className="flex gap-2 items-center text-teal-600 dark:text-teal-400 mb-3">
              <Video className="h-5 w-5" />
              <span className="text-xs font-extrabold uppercase tracking-wider">Interactive Webinar</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug mb-1">{data.name || 'SaaS Supply Chain Optimization'}</h3>
            <p className="text-[11px] text-slate-500 mb-3 font-semibold">{data.description || 'Expert digital webinar panels.'}</p>
            
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 mt-1 grid grid-cols-2 gap-3 text-[11px] leading-relaxed">
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Speakers</span>
                <span className="font-bold text-slate-700 dark:text-slate-300">{data.webinarSpeakers || 'Dr. Emily Watson'}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Duration</span>
                <span className="font-bold text-slate-750 dark:text-slate-350">{data.webinarDuration || '60'} minutes</span>
              </div>
              <div className="col-span-2">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Registration Link</span>
                <a href={data.webinarJoinUrl || '#'} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-600 dark:text-teal-400 break-all flex items-center gap-1 hover:underline">
                  <Link className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {data.webinarJoinUrl || 'https://zoom.us/j/indra-webinar-session'}
                </a>
              </div>
            </div>
            <div className="mt-4 pt-1">
              <button type="button" className="w-full bg-teal-600 text-white font-extrabold py-2 px-4 rounded-lg text-xs tracking-wider shadow-xs hover:bg-teal-700 transition-colors">
                REGISTER FOR WEBINAR
              </button>
            </div>
          </div>
        );

      default:
        return (
          <div className="p-8 text-center text-slate-400 border rounded-xl bg-slate-50 dark:bg-slate-900 border-dashed dark:border-slate-800">
            <Globe className="h-10 w-10 mx-auto text-slate-300 mb-2" />
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">Custom Campaign Channel</h4>
            <p className="text-[11px] leading-relaxed mt-1 text-slate-500">Custom targeting formats are configured using third-party integrations.</p>
          </div>
        );
    }
  };

  // Helper values for SMS warnings
  const smsBodyLength = smsMessageBody.length;
  const smsSegments = Math.ceil(smsBodyLength / 160) || 1;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Breadcrumbs */}
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Marketing</BreadcrumbPage>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Campaigns</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Header Section */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between bg-white dark:bg-slate-900 p-6 rounded-2xl border dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Campaign Management</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Design, track, and measure performance across all marketing channels.</p>
        </div>

        {activeTab === 'campaigns' ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full md:w-[260px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search campaigns..."
                className="pl-10 h-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 font-medium"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[160px] bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 h-10">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All Status</SelectItem>
                <SelectItem value="Planned">Planned</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Paused">Paused</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
              </SelectContent>
            </Select>

            <Button 
              onClick={openCreateForm}
              style={{ backgroundColor: primaryColor }} 
              className="text-white font-extrabold gap-2 h-10 shadow-sm px-5"
            >
              <Plus className="h-4 w-4" /> Create Campaign
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full md:w-[260px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search references..."
                className="pl-10 h-10 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 font-medium"
                value={refSearchQuery}
                onChange={(e) => setRefSearchQuery(e.target.value)}
              />
            </div>

            <Button 
              onClick={openCreateRefForm}
              style={{ backgroundColor: primaryColor }} 
              className="text-white font-extrabold gap-2 h-10 shadow-sm px-5"
            >
              <Plus className="h-4 w-4" /> Create Reference
            </Button>
          </div>
        )}
      </div>

      {/* Tab Switcher */}
      <div className="flex border-b dark:border-slate-800">
        <button
          onClick={() => setActiveTab('campaigns')}
          className={`py-2.5 px-6 font-bold text-sm border-b-2 transition-colors ${
            activeTab === 'campaigns'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-350'
          }`}
        >
          Campaigns List
        </button>
        <button
          onClick={() => setActiveTab('references')}
          className={`py-2.5 px-6 font-bold text-sm border-b-2 transition-colors ${
            activeTab === 'references'
              ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400 font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-350'
          }`}
        >
          Campaign References
        </button>
      </div>

      {activeTab === 'campaigns' ? (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs hover:shadow-xs transition-shadow">
              <div className="flex justify-between items-start">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Campaigns</span>
                <Megaphone className="h-5 w-5 text-slate-400" />
              </div>
              <p className="text-3xl font-extrabold font-mono mt-2 text-slate-850 dark:text-white">{campaigns.length}</p>
            </div>
            <div className="p-5 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs hover:shadow-xs transition-shadow">
              <div className="flex justify-between items-start">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Budget</span>
                <DollarSign className="h-5 w-5 text-blue-500" />
              </div>
              <p className="text-3xl font-extrabold font-mono mt-2 text-blue-600 dark:text-blue-400">
                €{campaigns.reduce((acc, curr) => acc + curr.budget, 0).toLocaleString()}
              </p>
            </div>
            <div className="p-5 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs hover:shadow-xs transition-shadow">
              <div className="flex justify-between items-start">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Leads Generated</span>
                <Users className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="text-3xl font-extrabold font-mono mt-2 text-emerald-600 dark:text-emerald-400">
                {campaigns.reduce((acc, curr) => acc + curr.leadsGenerated, 0).toLocaleString()}
              </p>
            </div>
            <div className="p-5 bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs hover:shadow-xs transition-shadow">
              <div className="flex justify-between items-start">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Average ROI</span>
                <Percent className="h-5 w-5 text-purple-500" />
              </div>
              <p className="text-3xl font-extrabold font-mono mt-2 text-purple-600 dark:text-purple-400">
                {Math.round(campaigns.filter(c => c.roi > 0).reduce((acc, curr) => acc + curr.roi, 0) / (campaigns.filter(c => c.roi > 0).length || 1))}%
              </p>
            </div>
          </div>

          {/* Main Table Card */}
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-850 dark:text-white">Campaign Details</h2>
              <Button variant="outline" onClick={handleExport} className="h-9 px-4 gap-2 border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300 text-xs rounded-xl">
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            </div>

            {/* DESKTOP TABLE VIEW */}
            <div className="hidden md:block relative">
              <ReusableTable
                columns={campColumns}
                data={paginatedCamps}
                actions={renderCampActions}
                page={campPage}
                pageSize={campPageSize}
                totalRecords={filteredCamps.length}
                compact={true}
                maxHeight="420px"
                showRowsPerPage={true}
                onChangePage={(p) => setCampPage(p)}
                onChangePageSize={(s) => {
                  setCampPageSize(s);
                  setCampPage(1);
                }}
              />
            </div>

            {/* MOBILE RESPONSIVE CARDS VIEW */}
            <div className="block md:hidden p-3 space-y-3">
              {filteredCamps.map((camp) => {
                const IconComp = CHANNELS.find(ch => ch.id === camp.type)?.icon || Globe;
                const channelColor = CHANNELS.find(ch => ch.id === camp.type)?.color || 'text-slate-500';
                const channelBg = CHANNELS.find(ch => ch.id === camp.type)?.bg || 'bg-slate-50';

                return (
                  <div
                    key={camp.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
                  >
                    {/* Header: ID, Channel, Status & Actions */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            #{camp.id}
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${channelBg} ${channelColor}`}>
                            <IconComp className="h-3 w-3" />
                            {camp.type}
                          </span>
                          <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 ${statusStyles[camp.status]}`}>
                            {camp.status}
                          </Badge>
                        </div>
                        <h3
                          className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight hover:underline cursor-pointer truncate flex items-center gap-1.5"
                          onClick={() => {
                            setSelectedCampForPreview(camp);
                            setIsPreviewOpen(true);
                          }}
                          title={camp.name}
                        >
                          <Megaphone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{camp.name}</span>
                        </h3>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger render={
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-205 rounded-lg cursor-pointer shrink-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        } />
                        <DropdownMenuContent align="end" className="w-52 dark:bg-slate-900 border dark:border-slate-800 shadow-md">
                          <DropdownMenuLabel className="text-[10px] font-bold uppercase text-slate-400">Campaign Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => openEditForm(camp)}>
                            <Edit className="h-4 w-4 text-slate-500" /> Edit Details
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => {
                            setSelectedCampForPreview(camp);
                            setIsPreviewOpen(true);
                          }}>
                            <Eye className="h-4 w-4 text-slate-500" /> View Campaign Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => {
                            setCampaigns(campaigns.map(c => c.id === camp.id ? { ...c, status: 'Active' } : c));
                            toast.success(`Campaign ${camp.id} is now Active!`);
                          }}>
                            <TrendingUp className="h-4 w-4 text-emerald-600" /> Launch / Activate
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2 cursor-pointer text-rose-650 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-xs font-bold" onClick={() => handleDeleteCampaign(camp.id)}>
                            <Trash2 className="h-4 w-4 text-rose-600" /> Delete Campaign
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Details: Budget, Spend, Leads, ROI */}
                    <div className="space-y-1.5 text-xs py-1">
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">Budget:</span>
                        <span className="font-mono font-bold text-slate-950 dark:text-white">
                          €{camp.budget.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">Spend:</span>
                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-400">
                          €{camp.spend.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">Leads Generated:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {camp.leadsGenerated}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">ROI:</span>
                        <Badge variant="outline" className={`font-bold text-[10px] ${camp.roi >= 200 ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : camp.roi >= 100 ? 'bg-blue-50 text-blue-700 border-blue-100' : 'bg-slate-100 text-slate-650'}`}>
                          {camp.roi}%
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">Start Date:</span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {camp.startDate}
                        </span>
                      </div>
                    </div>

                    {/* Footer: Preview button */}
                    <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
                        onClick={() => {
                          setSelectedCampForPreview(camp);
                          setIsPreviewOpen(true);
                        }}
                      >
                        <Eye className="h-3 w-3 mr-1" /> View Preview
                      </Button>
                    </div>
                  </div>
                );
              })}
              {filteredCamps.length === 0 && (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
                  <AlertCircle className="h-8 w-8 text-slate-400 mx-auto mb-2 opacity-50" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Campaigns Found</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto">
                    No campaigns found matching search filters.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        /* References Management View */
        <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-850 dark:text-white">Campaign Reference Specifications</h2>
          </div>
          {/* DESKTOP REFERENCES TABLE */}
          <div className="hidden md:block relative">
            <ReusableTable
              columns={refColumns}
              data={paginatedRefs}
              actions={renderRefActions}
              page={refPage}
              pageSize={refPageSize}
              totalRecords={filteredRefs.length}
              compact={true}
              maxHeight="420px"
              showRowsPerPage={true}
              onChangePage={(p) => setRefPage(p)}
              onChangePageSize={(s) => {
                setRefPageSize(s);
                setRefPage(1);
              }}
            />
          </div>

          {/* MOBILE REFERENCES CARDS */}
          <div className="block md:hidden p-3 space-y-3">
            {campaignReferences
              .filter(r => r.name.toLowerCase().includes(refSearchQuery.toLowerCase()) || r.id.toLowerCase().includes(refSearchQuery.toLowerCase()))
              .map((ref) => {
                const linkedCamp = campaigns.find(c => c.id === ref.campaignId);
                return (
                  <div
                    key={ref.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-3 transition-all hover:border-slate-300 dark:hover:border-slate-700 text-left"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
                      <div className="min-w-0 space-y-1">
                        <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                          #{ref.id}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-tight truncate">
                          {ref.name}
                        </h3>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger render={
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer shrink-0">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        } />
                        <DropdownMenuContent align="end" className="w-40 dark:bg-slate-850">
                          <DropdownMenuLabel className="text-[10px] font-bold uppercase text-slate-450">Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold" onClick={() => openEditRefForm(ref)}>
                            <Edit className="h-3.5 w-3.5 text-slate-505" /> Edit Reference
                          </DropdownMenuItem>
                          <DropdownMenuItem className="gap-2 cursor-pointer text-xs font-semibold text-rose-600" onClick={() => handleDeleteReference(ref.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Delete Reference
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="space-y-1.5 text-xs py-1">
                      <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400 font-medium">Linked Campaign:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {linkedCamp ? `${linkedCamp.name} (${linkedCamp.id})` : 'N/A'}
                        </span>
                      </div>
                      <div className="space-y-1 pt-1">
                        <span className="text-slate-400 font-medium block">Associated Contacts:</span>
                        <div className="flex flex-wrap gap-1">
                          {ref.contactIds.map(cid => {
                            const contact = contactsList.find(c => c.id === cid);
                            return (
                              <Badge key={cid} variant="outline" className="text-[10px] py-0.5 px-2 bg-slate-50 dark:bg-slate-950 font-semibold border-slate-200 dark:border-slate-850 rounded">
                                {contact ? contact.name : cid}
                              </Badge>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            {campaignReferences.filter(r => r.name.toLowerCase().includes(refSearchQuery.toLowerCase()) || r.id.toLowerCase().includes(refSearchQuery.toLowerCase())).length === 0 && (
              <div className="text-center py-8 text-slate-400 text-xs">
                No campaign references found.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dynamic Slide-out Sheet for Create/Edit campaign */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent 
          side="right" 
          showCloseButton={true}
          className="bg-white dark:bg-slate-900 border-l dark:border-slate-800 p-0 text-slate-800 dark:text-slate-100 flex flex-col h-full"
          style={{ maxWidth: '1100px', width: '90vw' }}
        >
          <div className="p-6 border-b dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-950/30">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
                <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                Campaign Planner
              </div>
              <SheetTitle className="text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                {editingCampaign ? `Edit Campaign: ${editingCampaign.id}` : 'Create Marketing Campaign'}
              </SheetTitle>
              <SheetDescription className="text-xs text-slate-500 mt-0.5">
                Set budget targets and channels. Fill specific details to populate live preview.
              </SheetDescription>
            </div>
          </div>

          <form onSubmit={handleSaveCampaign} className="flex-1 overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Side: Campaign Forms (7 Columns) */}
                <div className="lg:col-span-7 space-y-6">
                  
                  {/* Step 1: Channel Selector */}
                  <div className="space-y-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">1. Select Marketing Channel *</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {CHANNELS.map((ch) => {
                        const Icon = ch.icon;
                        const isSelected = type === ch.id;
                        return (
                          <button
                            type="button"
                            key={ch.id}
                            onClick={() => setType(ch.id)}
                            className={`p-3 rounded-2xl border text-left transition-all duration-150 relative ${
                              isSelected 
                                ? 'bg-blue-50/30 border-blue-500 dark:bg-blue-950/20 ring-1 ring-blue-500'
                                : 'bg-slate-50/50 dark:bg-slate-950/20 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span className={`p-1.5 rounded-lg border inline-block mb-2 ${ch.bg} ${ch.color}`}>
                              <Icon className="h-4.5 w-4.5" />
                            </span>
                            <h4 className="text-xs font-bold text-slate-850 dark:text-slate-200 leading-tight block truncate">{ch.name}</h4>
                            <p className="text-[9px] text-slate-400 mt-1 leading-snug line-clamp-2">{ch.desc}</p>
                            {isSelected && (
                              <span className="absolute top-2.5 right-2.5 text-blue-600 font-extrabold text-[10px]">
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: General Info Card */}
                  <div className="bg-slate-50/40 dark:bg-slate-950/10 p-5 rounded-2xl border dark:border-slate-850 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">2. Campaign Settings</h3>
                    
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Campaign Name *</label>
                      <Input 
                        placeholder="e.g. Q4 Black Friday Promo" 
                        value={name} 
                        onChange={(e) => setName(e.target.value)} 
                        required 
                        className="h-10 border-slate-200 dark:border-slate-800"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Status</label>
                        <Select value={status} onValueChange={(val: any) => setStatus(val)}>
                          <SelectTrigger className="h-10 border-slate-200 dark:border-slate-800 text-xs font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Planned">Planned</SelectItem>
                            <SelectItem value="Active">Active</SelectItem>
                            <SelectItem value="Paused">Paused</SelectItem>
                            <SelectItem value="Completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Start Date *</label>
                        <Input 
                          type="date" 
                          value={startDate} 
                          onChange={(e) => setStartDate(e.target.value)} 
                          required 
                          className="h-10 border-slate-200 dark:border-slate-800 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">End Date (Optional)</label>
                        <Input 
                          type="date" 
                          value={endDate} 
                          onChange={(e) => setEndDate(e.target.value)} 
                          className="h-10 border-slate-200 dark:border-slate-800 text-xs"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Campaign Description</label>
                        <Input 
                          placeholder="Brief description of goals..." 
                          value={description} 
                          onChange={(e) => setDescription(e.target.value)} 
                          className="h-10 border-slate-200 dark:border-slate-800"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Finance Metrics Card */}
                  <div className="bg-slate-50/40 dark:bg-slate-950/10 p-5 rounded-2xl border dark:border-slate-850 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">3. Budget & Performance Goals</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Budget (EUR) *</label>
                        <Input 
                          type="number" 
                          placeholder="5000" 
                          value={budget} 
                          onChange={(e) => setBudget(e.target.value)} 
                          required 
                          className="h-10 border-slate-200 dark:border-slate-800 font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Spend (EUR)</label>
                        <Input 
                          type="number" 
                          placeholder="0" 
                          value={spend} 
                          onChange={(e) => setSpend(e.target.value)} 
                          className="h-10 border-slate-200 dark:border-slate-800 font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Leads Target</label>
                        <Input 
                          type="number" 
                          placeholder="200" 
                          value={leadsGenerated} 
                          onChange={(e) => setLeadsGenerated(e.target.value)} 
                          className="h-10 border-slate-200 dark:border-slate-800 font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Target ROI (%)</label>
                        <Input 
                          type="number" 
                          placeholder="150" 
                          value={roi} 
                          onChange={(e) => setRoi(e.target.value)} 
                          className="h-10 border-slate-200 dark:border-slate-800 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Step 4: Channel Specific Fields */}
                  <div className="bg-slate-50/40 dark:bg-slate-950/10 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/20 space-y-4 shadow-3xs">
                    <div className="flex items-center justify-between border-b pb-2.5 dark:border-slate-800">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">4. Channel Configurations</h3>
                      <Badge className="bg-blue-150 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold uppercase text-[9px] rounded-md">
                        {type} Mode
                      </Badge>
                    </div>

                    {/* Campaign Selector Dropdown & Receiver List Table */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b dark:border-slate-800">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Campaign Reference *</label>
                        <Select value={selectedCampaignRef} onValueChange={setSelectedCampaignRef}>
                          <SelectTrigger className="w-full h-10 text-xs font-semibold border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                            <SelectValue placeholder="Select a Campaign Reference to view Receivers" />
                          </SelectTrigger>
                          <SelectContent>
                            {campaignReferences.map(ref => (
                              <SelectItem key={ref.id} value={ref.id}>{ref.name} ({ref.id})</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Linked Campaign</label>
                        <Input 
                          readOnly 
                          value={(() => {
                            const refObj = campaignReferences.find(r => r.id === selectedCampaignRef);
                            const camp = campaigns.find(c => c.id === refObj?.campaignId);
                            return camp ? `${camp.name} (${camp.id})` : 'N/A';
                          })()}
                          className="h-10 bg-slate-100 dark:bg-slate-900 cursor-not-allowed text-xs font-semibold"
                        />
                      </div>
                    </div>

                    {/* Receiver List */}
                    <div className="space-y-2 pb-4 border-b dark:border-slate-800">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Receiver List ({(() => {
                        const refObj = campaignReferences.find(r => r.id === selectedCampaignRef);
                        return refObj?.contactIds.length || 0;
                      })()})</label>
                      <div className="border rounded-xl overflow-hidden bg-white dark:bg-slate-950 max-h-[180px] overflow-y-auto">
                        <Table>
                          <TableHeader className="bg-slate-50/50 dark:bg-slate-900/30 sticky top-0 z-10">
                            <TableRow className="h-9">
                              <TableHead className="text-[10px] font-bold uppercase tracking-wider py-2">Name</TableHead>
                              <TableHead className="text-[10px] font-bold uppercase tracking-wider py-2">Contact Details</TableHead>
                              <TableHead className="text-[10px] font-bold uppercase tracking-wider py-2">Company</TableHead>
                              <TableHead className="text-[10px] font-bold uppercase tracking-wider py-2 text-right">Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {(() => {
                              const refObj = campaignReferences.find(r => r.id === selectedCampaignRef);
                              if (refObj && refObj.contactIds.length > 0) {
                                return refObj.contactIds.map((cid, idx) => {
                                  const contact = contactsList.find(c => c.id === cid);
                                  if (!contact) return null;
                                  return (
                                    <TableRow key={idx} className="h-9 hover:bg-slate-50/30">
                                      <TableCell className="py-1.5 font-semibold text-slate-850 dark:text-slate-200">{contact.name}</TableCell>
                                      <TableCell className="py-1.5 text-slate-650 dark:text-slate-400 font-mono text-xs">{contact.email}</TableCell>
                                      <TableCell className="py-1.5 text-slate-500 dark:text-slate-450">{contact.company}</TableCell>
                                      <TableCell className="py-1.5 text-right">
                                        <Badge variant="outline" className="text-[9px] font-bold px-1.5 py-0.2 rounded-md uppercase bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/20">
                                          Subscribed
                                        </Badge>
                                      </TableCell>
                                    </TableRow>
                                  );
                                });
                              }
                              return (
                                <TableRow>
                                  <TableCell colSpan={4} className="text-center py-6 text-slate-400 text-xs">
                                    No campaign reference selected or no contacts linked.
                                  </TableCell>
                                </TableRow>
                              );
                            })()}
                          </TableBody>
                        </Table>
                      </div>
                    </div>

                    {/* Email Specific Inputs */}
                    {type === 'Email' && (
                      <div className="space-y-4 text-xs">
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Subject Line *</label>
                          <Input 
                            placeholder="Email Subject" 
                            value={emailSubject} 
                            onChange={(e) => setEmailSubject(e.target.value)} 
                            required={type === 'Email'} 
                            className="h-10"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Sender Name</label>
                            <Input placeholder="Indra Marketing" value={senderName} onChange={(e) => setSenderName(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Sender Email</label>
                            <Input type="email" placeholder="marketing@indra.com" value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">HTML Email Template</label>
                            <Select value={emailTemplate} onValueChange={setEmailTemplate}>
                              <SelectTrigger className="h-10 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Product Newsletter">Product Newsletter</SelectItem>
                                <SelectItem value="Spring Special v2">Spring Special v2</SelectItem>
                                <SelectItem value="Holiday Discount Draft">Holiday Discount Draft</SelectItem>
                                <SelectItem value="Customer Winback">Customer Winback</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Target Segment / List</label>
                            <Input placeholder="e.g. EU Operations Lead List" value={targetSegment} onChange={(e) => setTargetSegment(e.target.value)} />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* WhatsApp Specific Inputs */}
                    {type === 'WhatsApp' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">WhatsApp Sender Number</label>
                            <Input placeholder="+49 170 123456" value={whatsappSender} onChange={(e) => setWhatsappSender(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Approved Template Name</label>
                            <Input placeholder="order_status_update" value={whatsappTemplateName} onChange={(e) => setWhatsappTemplateName(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Message Body Text *</label>
                          <Textarea 
                            placeholder="Hello {{1}}, welcome! Use verification code {{2}} to proceed." 
                            value={whatsappMessageBody} 
                            onChange={(e) => setWhatsappMessageBody(e.target.value)}
                            required={type === 'WhatsApp'}
                            className="min-h-[90px]"
                          />
                          <p className="text-[9.5px] text-slate-400 leading-snug">
                            Note: Variables {"{{1}}"}, {"{{2}}"} correspond to client name, code, etc.
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Media Header Attachment URL (Image/PDF)</label>
                          <Input 
                            placeholder="https://indra.com/media/newsletter.png" 
                            value={whatsappMediaUrl} 
                            onChange={(e) => setWhatsappMediaUrl(e.target.value)} 
                          />
                        </div>
                      </div>
                    )}

                    {/* LinkedIn Specific Inputs */}
                    {type === 'LinkedIn' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">LinkedIn Ad Account ID</label>
                            <Input placeholder="Indra ERP Corporate EMEA" value={linkedinAdAccount} onChange={(e) => setLinkedinAdAccount(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Campaign Group Name</label>
                            <Input placeholder="LeadGenSummer2026" value={linkedinCampaignGroup} onChange={(e) => setLinkedinCampaignGroup(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Target Audience Demographics</label>
                          <Input placeholder="Job Title: Logistics Director; Industry: Retail" value={linkedinTargetAudience} onChange={(e) => setLinkedinTargetAudience(e.target.value)} />
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Ad Creative Banner Image URL</label>
                          <Input placeholder="https://indra.com/assets/linkedin-banner.jpg" value={linkedinAdCreativeUrl} onChange={(e) => setLinkedinAdCreativeUrl(e.target.value)} />
                        </div>
                      </div>
                    )}

                    {/* Instagram Specific Inputs */}
                    {type === 'Instagram' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Professional IG Profile</label>
                            <Input placeholder="@indra_software" value={instagramAccount} onChange={(e) => setInstagramAccount(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Call to Action (CTA)</label>
                            <Select value={instagramCta} onValueChange={setInstagramCta}>
                              <SelectTrigger className="h-10 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Learn More">Learn More</SelectItem>
                                <SelectItem value="Sign Up">Sign Up</SelectItem>
                                <SelectItem value="Shop Now">Shop Now</SelectItem>
                                <SelectItem value="Contact Us">Contact Us</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Placement Format</label>
                            <Select value={instagramPlacement} onValueChange={(val: any) => setInstagramPlacement(val)}>
                              <SelectTrigger className="h-10 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="All">All Formats (Stories/Reels/Feed)</SelectItem>
                                <SelectItem value="Stories">Stories Only</SelectItem>
                                <SelectItem value="Reels">Reels Only</SelectItem>
                                <SelectItem value="Feed">Feed Only</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Target Audience Interests</label>
                            <Input placeholder="Age: 20-50; Interests: Technology" value={instagramAudienceInterests} onChange={(e) => setInstagramAudienceInterests(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Ad Media URL (Image/Video)</label>
                          <Input placeholder="https://indra.com/assets/instagram-discount.jpg" value={instagramMediaUrl} onChange={(e) => setInstagramMediaUrl(e.target.value)} />
                        </div>
                      </div>
                    )}

                    {/* SMS Specific Inputs */}
                    {type === 'SMS' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Sender Shortcode / ID</label>
                            <Input placeholder="INDRA_SMS" value={smsSenderId} onChange={(e) => setSmsSenderId(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Target Contacts Segment</label>
                            <Input placeholder="Active Mobile Opt-ins" value={smsTargetList} onChange={(e) => setSmsTargetList(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center">
                            <label className="font-bold text-slate-500 uppercase">SMS Text Message Body *</label>
                            <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded ${smsBodyLength > 160 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                              {smsBodyLength} / 160 chars ({smsSegments} SMS)
                            </span>
                          </div>
                          <Textarea 
                            placeholder="Enter SMS alert copy..." 
                            value={smsMessageBody} 
                            onChange={(e) => setSmsMessageBody(e.target.value)}
                            required={type === 'SMS'}
                            className="min-h-[90px]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Event Specific Inputs */}
                    {type === 'Event' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Venue Type</label>
                            <Select value={eventVenueType} onValueChange={(val: any) => setEventVenueType(val)}>
                              <SelectTrigger className="h-10 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Physical">Physical Location</SelectItem>
                                <SelectItem value="Virtual">Virtual Session</SelectItem>
                                <SelectItem value="Hybrid">Hybrid Venue</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Max Capacity</label>
                            <Input type="number" placeholder="500" value={eventCapacity} onChange={(e) => setEventCapacity(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Ticket Price (EUR)</label>
                            <Input type="number" placeholder="0" value={eventTicketPrice} onChange={(e) => setEventTicketPrice(e.target.value)} />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="font-bold text-slate-500 uppercase">Venue Street Address / Details</label>
                          <Input placeholder="Hall B2, Munich Convention Center" value={eventAddress} onChange={(e) => setEventAddress(e.target.value)} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Speakers List (Comma separated)</label>
                            <Input placeholder="John Doe, Emily Watson" value={eventSpeakers} onChange={(e) => setEventSpeakers(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Event Schedule / Agenda Highlights</label>
                            <Input placeholder="Keynote at 9 AM; Panel at 1 PM" value={eventAgenda} onChange={(e) => setEventAgenda(e.target.value)} />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Webinar Specific Inputs */}
                    {type === 'Webinar' && (
                      <div className="space-y-4 text-xs">
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Webinar Platform</label>
                            <Select value={webinarPlatform} onValueChange={(val: any) => setWebinarPlatform(val)}>
                              <SelectTrigger className="h-10 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Zoom">Zoom Session</SelectItem>
                                <SelectItem value="MS Teams">MS Teams</SelectItem>
                                <SelectItem value="Google Meet">Google Meet</SelectItem>
                                <SelectItem value="Webex">Cisco Webex</SelectItem>
                                <SelectItem value="Other">Other Webinar Portal</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5 col-span-2">
                            <label className="font-bold text-slate-500 uppercase">Webinar Moderator/Panelists</label>
                            <Input placeholder="e.g. Dr. Emily Watson, John Doe" value={webinarSpeakers} onChange={(e) => setWebinarSpeakers(e.target.value)} />
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-1.5 col-span-2">
                            <label className="font-bold text-slate-500 uppercase">Join / Registration URL</label>
                            <Input placeholder="https://zoom.us/webinar/register/..." value={webinarJoinUrl} onChange={(e) => setWebinarJoinUrl(e.target.value)} />
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-bold text-slate-500 uppercase">Duration (mins)</label>
                            <Input type="number" placeholder="60" value={webinarDuration} onChange={(e) => setWebinarDuration(e.target.value)} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side: Visual Mockup Preview (5 Columns) */}
                <div className="lg:col-span-5 space-y-6">
                  <div className="sticky top-2.5 space-y-4">
                    <div className="flex items-center justify-between border-b pb-2 dark:border-slate-800">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5" />
                        Live Device Mockup
                      </h4>
                      <Badge variant="outline" className="text-[10px] font-bold text-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-md border-emerald-150">
                        ⚡ Real-time Update
                      </Badge>
                    </div>

                    <div className="p-4 bg-slate-100/50 dark:bg-slate-950/30 rounded-2xl border dark:border-slate-800 flex items-center justify-center min-h-[380px]">
                      {renderLiveMockup({
                        type,
                        name,
                        description,
                        emailSubject,
                        senderName,
                        senderEmail,
                        emailTemplate,
                        whatsappMessageBody,
                        whatsappMediaUrl,
                        whatsappSender,
                        whatsappTemplateName,
                        linkedinAdAccount,
                        linkedinAdCreativeUrl,
                        linkedinTargetAudience,
                        instagramMediaUrl,
                        instagramCta,
                        instagramAccount,
                        instagramPlacement,
                        smsMessageBody,
                        smsSenderId,
                        eventVenueType,
                        eventAddress,
                        eventCapacity,
                        eventTicketPrice,
                        eventSpeakers,
                        webinarPlatform,
                        webinarJoinUrl,
                        webinarDuration,
                        webinarSpeakers
                      })}
                    </div>

                    <div className="text-[10px] text-slate-400 leading-relaxed p-3.5 bg-slate-50/80 dark:bg-slate-950/30 rounded-xl border dark:border-slate-850 flex gap-2">
                      <Info className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        This preview layout simulates the actual device/desktop display format as experienced by your customer list.
                      </span>
                    </div>
                  </div>
                </div>

              </div>
            </div>

            <div className="p-5 border-t dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/50 dark:bg-slate-950/30 shrink-0">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsSheetOpen(false)}
                className="px-5 border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-350 text-xs rounded-xl"
              >
                Cancel
              </Button>
              <Button 
                type="submit"
                style={{ backgroundColor: primaryColor }}
                className="px-8 font-bold text-white text-xs rounded-xl h-10 shadow-sm"
              >
                {editingCampaign ? 'Save Changes' : 'Create Campaign'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Campaign Details Preview Drawer */}
      <Sheet open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <SheetContent 
          side="right" 
          showCloseButton={true}
          className="bg-white dark:bg-slate-900 border-l dark:border-slate-800 p-0 text-slate-800 dark:text-slate-100 flex flex-col h-full"
          style={{ maxWidth: '850px', width: '85vw' }}
        >
          {selectedCampForPreview && (
            <>
              <div className="p-6 border-b dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`font-semibold text-xs py-0.5 px-2.5 ${statusStyles[selectedCampForPreview.status]}`}>
                      {selectedCampForPreview.status}
                    </Badge>
                    <span className="text-xs font-mono font-bold text-slate-400">{selectedCampForPreview.id}</span>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      setIsPreviewOpen(false);
                      openEditForm(selectedCampForPreview);
                    }}
                    className="h-8 gap-1.5 text-xs font-bold border-slate-200 bg-white"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit Campaign
                  </Button>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-3 leading-tight">{selectedCampForPreview.name}</h2>
                <p className="text-xs text-slate-500 mt-1 font-semibold">
                  Channel: {selectedCampForPreview.type} &bull; Started on {selectedCampForPreview.startDate}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Metrics Blocks */}
                <div className="grid grid-cols-4 gap-4">
                  <div className="p-3.5 border rounded-xl bg-slate-50/50 dark:bg-slate-950 text-left">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block tracking-wider">Allocated Budget</span>
                    <span className="text-lg font-bold font-mono text-slate-800 dark:text-white block mt-0.5">€{selectedCampForPreview.budget.toLocaleString()}</span>
                  </div>
                  <div className="p-3.5 border rounded-xl bg-slate-50/50 dark:bg-slate-950 text-left">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block tracking-wider">Actual Spend</span>
                    <span className="text-lg font-bold font-mono text-slate-650 dark:text-slate-300 block mt-0.5">€{selectedCampForPreview.spend.toLocaleString()}</span>
                  </div>
                  <div className="p-3.5 border rounded-xl bg-slate-50/50 dark:bg-slate-950 text-left">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block tracking-wider">Leads Generated</span>
                    <span className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-450 block mt-0.5">{selectedCampForPreview.leadsGenerated}</span>
                  </div>
                  <div className="p-3.5 border rounded-xl bg-slate-50/50 dark:bg-slate-950 text-left">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block tracking-wider">Calculated ROI</span>
                    <span className="text-lg font-bold font-mono text-purple-600 dark:text-purple-400 block mt-0.5">{selectedCampForPreview.roi}%</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  {/* Left Column: Properties */}
                  <div className="space-y-4 text-left text-xs">
                    <div className="p-4 border rounded-xl bg-white dark:bg-slate-950 space-y-3">
                      <h3 className="font-extrabold uppercase text-[10px] text-slate-450 tracking-wider border-b pb-1.5 dark:border-slate-900">Campaign Specifications</h3>
                      
                      {selectedCampForPreview.description && (
                        <div>
                          <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Description</label>
                          <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">{selectedCampForPreview.description}</span>
                        </div>
                      )}
                      
                      <div>
                        <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Duration Schedule</label>
                        <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">
                          {selectedCampForPreview.startDate} {selectedCampForPreview.endDate ? `to ${selectedCampForPreview.endDate}` : '(No specific end date)'}
                        </span>
                      </div>

                      {/* Render type specific fields */}
                      {selectedCampForPreview.type === 'Email' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">HTML Template</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.emailTemplate || 'Default'}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Target Segment</label>
                            <span className="font-semibold text-slate-750 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.targetSegment || 'Not Specified'}</span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'WhatsApp' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">WhatsApp Template ID</label>
                            <span className="font-mono text-slate-700 dark:text-slate-350 block mt-0.5 font-bold">{selectedCampForPreview.whatsappTemplateName}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Sender Channel</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.whatsappSender}</span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'LinkedIn' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Ad Account</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.linkedinAdAccount}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Targeting Criteria</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.linkedinTargetAudience}</span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'Instagram' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">IG Handle</label>
                            <span className="font-semibold text-slate-750 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.instagramAccount}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Audience Targeting</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.instagramAudienceInterests}</span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'SMS' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Sender Name / Shortcode</label>
                            <span className="font-mono text-slate-750 dark:text-slate-350 font-bold block mt-0.5">{selectedCampForPreview.smsSenderId}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Target Broadcast List</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-350 block mt-0.5">{selectedCampForPreview.smsTargetList}</span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'Event' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Venue Location</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5 flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              {selectedCampForPreview.eventAddress}
                            </span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Keynote Speakers</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">{selectedCampForPreview.eventSpeakers}</span>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Max Capacity & Price</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">
                              {selectedCampForPreview.eventCapacity || 'Unlimited'} attendants &bull; {selectedCampForPreview.eventTicketPrice ? `€${selectedCampForPreview.eventTicketPrice}` : 'Free Entrance'}
                            </span>
                          </div>
                        </>
                      )}

                      {selectedCampForPreview.type === 'Webinar' && (
                        <>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Portal URL</label>
                            <a href={selectedCampForPreview.webinarJoinUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-600 dark:text-teal-400 hover:underline block mt-0.5 truncate flex items-center gap-1">
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                              {selectedCampForPreview.webinarJoinUrl}
                            </a>
                          </div>
                          <div>
                            <label className="text-[10px] text-slate-400 uppercase block font-bold tracking-wider">Host & duration</label>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 block mt-0.5">
                              {selectedCampForPreview.webinarSpeakers} &bull; {selectedCampForPreview.webinarDuration || 60} mins
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Visual Preview */}
                  <div className="space-y-3 text-left">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Live Delivery Mockup Preview</label>
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 border dark:border-slate-800 rounded-2xl flex items-center justify-center min-h-[300px]">
                      {renderLiveMockup({
                        type: selectedCampForPreview.type,
                        name: selectedCampForPreview.name,
                        description: selectedCampForPreview.description,
                        emailSubject: selectedCampForPreview.emailSubject,
                        senderName: selectedCampForPreview.senderName,
                        senderEmail: selectedCampForPreview.senderEmail,
                        emailTemplate: selectedCampForPreview.emailTemplate,
                        whatsappMessageBody: selectedCampForPreview.whatsappMessageBody,
                        whatsappMediaUrl: selectedCampForPreview.whatsappMediaUrl,
                        whatsappSender: selectedCampForPreview.whatsappSender,
                        whatsappTemplateName: selectedCampForPreview.whatsappTemplateName,
                        linkedinAdAccount: selectedCampForPreview.linkedinAdAccount,
                        linkedinAdCreativeUrl: selectedCampForPreview.linkedinAdCreativeUrl,
                        linkedinTargetAudience: selectedCampForPreview.linkedinTargetAudience,
                        instagramMediaUrl: selectedCampForPreview.instagramMediaUrl,
                        instagramCta: selectedCampForPreview.instagramCta,
                        instagramAccount: selectedCampForPreview.instagramAccount,
                        instagramPlacement: selectedCampForPreview.instagramPlacement,
                        smsMessageBody: selectedCampForPreview.smsMessageBody,
                        smsSenderId: selectedCampForPreview.smsSenderId,
                        eventVenueType: selectedCampForPreview.eventVenueType,
                        eventAddress: selectedCampForPreview.eventAddress,
                        eventCapacity: selectedCampForPreview.eventCapacity,
                        eventTicketPrice: selectedCampForPreview.eventTicketPrice,
                        eventSpeakers: selectedCampForPreview.eventSpeakers,
                        webinarPlatform: selectedCampForPreview.webinarPlatform,
                        webinarJoinUrl: selectedCampForPreview.webinarJoinUrl,
                        webinarDuration: selectedCampForPreview.webinarDuration,
                        webinarSpeakers: selectedCampForPreview.webinarSpeakers
                      })}
                    </div>
                  </div>
                </div>

              </div>

              <div className="p-5 border-t dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-950/30 shrink-0">
                <Button 
                  onClick={() => setIsPreviewOpen(false)}
                  className="font-bold px-6 text-xs text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  Close Preview
                </Button>
              </div>
             </>
          )}
        </SheetContent>
      </Sheet>

      {/* Create/Edit Campaign Reference Dialog */}
      <Dialog open={isRefDialogOpen} onOpenChange={setIsRefDialogOpen}>
        <DialogContent className="max-w-lg dark:bg-slate-900 border dark:border-slate-800 shadow-lg p-6">
          <form onSubmit={handleSaveReference} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="dark:text-white text-lg font-bold">
                {editingReference ? `Edit Campaign Reference: ${editingReference.id}` : 'Create Campaign Reference'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-400">
                Configure a list of targeted contacts for a specific campaign.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Reference Name *</label>
                <Input 
                  placeholder="e.g. EU Operations Lead List" 
                  value={refName} 
                  onChange={(e) => setRefName(e.target.value)} 
                  required 
                  className="h-10 text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Linked Campaign *</label>
                <Select value={refCampaignId} onValueChange={setRefCampaignId}>
                  <SelectTrigger className="w-full h-10 text-xs font-semibold border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                    <SelectValue placeholder="Select a Campaign" />
                  </SelectTrigger>
                  <SelectContent>
                    {campaigns.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name} ({c.id})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Linked Contacts * (Select multiple)</label>
                <div className="border rounded-xl p-3 max-h-[180px] overflow-y-auto space-y-2.5 bg-slate-50/50 dark:bg-slate-950">
                  {contactsList.map(contact => {
                    const isChecked = refContactIds.includes(contact.id);
                    return (
                      <div key={contact.id} className="flex items-center gap-3">
                        <input 
                          type="checkbox"
                          id={`ref-contact-${contact.id}`}
                          checked={isChecked}
                          onChange={() => {
                            if (isChecked) {
                              setRefContactIds(refContactIds.filter(id => id !== contact.id));
                            } else {
                              setRefContactIds([...refContactIds, contact.id]);
                            }
                          }}
                          className="h-4 w-4 border-slate-350 rounded accent-blue-600 cursor-pointer"
                        />
                        <label htmlFor={`ref-contact-${contact.id}`} className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer flex-1">
                          {contact.name} <span className="text-[10px] text-slate-400 font-normal">({contact.company} • {contact.email})</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <DialogFooter className="pt-3 flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={() => setIsRefDialogOpen(false)} className="text-xs">Cancel</Button>
              <Button type="submit" style={{ backgroundColor: primaryColor }} className="text-white text-xs font-bold px-5">
                {editingReference ? 'Save Changes' : 'Create Reference'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
