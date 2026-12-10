import React, { useState } from 'react';
import { useParams, useNavigate, NavLink } from 'react-router-dom';
import { useOpportunityStore } from '@/store/useOpportunityStore';
import { useStore } from '@/store/useStore';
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
  TrendingUp,
  DollarSign,
  Trophy
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Opportunity } from '@/types/marketing';

// Inline WhatsApp logo SVG
const WhatsAppIcon = () => (
  <svg className="h-4 w-4 text-[#25D366] fill-current" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.488 1.459 5.416 1.46h.005c5.566 0 10.1-4.532 10.104-10.1.002-2.699-1.047-5.236-2.951-7.143C17.31 1.464 14.773.415 12.008.415 6.43.415 1.895 4.947 1.892 10.528c-.001 1.93.504 3.81 1.462 5.418L2.35 20.358l4.297-1.204zM17.9 14.852c-.322-.16-.1.9-.323-1.6-.16-.322-.59-.516-.913-.677-.323-.16-1.897-.933-2.18-.1.036-.282-.226-.436-.452-.516-.226-.08-1.516-.403-2.58.548-.823.823-1.37 1.823-1.53 2.1-.16.28-.016.43.124.57.126.126.282.322.42.484.14.16.186.274.28.452.093.18.046.338-.023.5-.069.16-.62 1.484-.855 2.048-.228.55-.458.484-.62.476-.153-.008-.33-.008-.508-.008-.18 0-.476.067-.726-.206-.25-.274-.95-.93-.95-2.27 0-1.34.975-2.637 1.112-2.82.137-.184 1.92-2.93 4.65-4.113.65-.28 1.157-.448 1.553-.573.654-.208 1.25-.178 1.72-.25.525-.078 1.62-.663 1.85-.92.228-.258.228-.48.15-.623-.076-.14-.282-.226-.6-.386z"/>
  </svg>
);

export default function OpportunityOverviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { opportunities, updateOpportunity } = useOpportunityStore();

  const opp = opportunities.find(o => o.id === id);

  // Tab State
  const [activeTab, setActiveTab] = useState<string>('Overview');

  // Input states for widgets
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');

  const [showAddNote, setShowAddNote] = useState(false);
  const [newNoteContent, setNewNoteContent] = useState('');

  const [showAddTag, setShowAddTag] = useState(false);
  const [newTagText, setNewTagText] = useState('');

  if (!opp) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-slate-500 gap-4">
        <AlertCircle className="h-12 w-12 text-rose-500" />
        <h2 className="text-xl font-bold">Opportunity Not Found</h2>
        <Button onClick={() => navigate('/marketing/opportunities')}>Back to Opportunities</Button>
      </div>
    );
  }

  // Fallbacks
  const activities = opp.activities || [
    { id: 'ACT-O-D1', type: 'Opportunity Created', details: 'Deal pipeline record initialized.', date: `${new Date(opp.createdAt).toLocaleDateString()} 10:00 AM`, user: opp.assignedRep }
  ];

  const tasksList = opp.tasksList || [
    { id: 'TSK-O-D1', title: 'Conduct discovery call with decision makers', dueDate: opp.expectedClose, completed: false, owner: opp.assignedRep }
  ];

  const notesList = opp.notesList || [
    { id: 'NTE-O-D1', content: 'Prospective deal active. Checking on pricing sheets.', date: new Date(opp.createdAt).toLocaleDateString(), user: opp.assignedRep }
  ];

  const documentsList = opp.documentsList || [
    { id: 'DOC-O-D1', name: 'Proposal_Overview_v1.pdf', date: new Date(opp.createdAt).toLocaleDateString(), type: 'pdf' }
  ];

  const tags = opp.tags || ['B2B', 'Sales Pipeline'];
  const rating = opp.rating || 3;
  const companySize = opp.companySize || '51 - 200';
  const email = opp.email || `contact@${opp.account.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
  const mobileNumber = opp.mobileNumber || '+1 (555) 010-0000';
  const city = opp.city || 'Chicago';
  const state = opp.state || 'Illinois';
  const country = opp.country || 'USA';
  const industry = opp.industry || 'Tech / SaaS';
  const website = opp.website || `www.${opp.account.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;

  // Toggle checklist tasks
  const handleToggleTask = (taskId: string, checked: boolean) => {
    let updatedTasks = [...tasksList];
    const taskIndex = updatedTasks.findIndex(t => t.id === taskId);
    if (taskIndex > -1) {
      updatedTasks[taskIndex] = { ...updatedTasks[taskIndex], completed: checked };
      updateOpportunity(opp.id, { tasksList: updatedTasks });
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
      owner: opp.assignedRep
    };
    updateOpportunity(opp.id, { tasksList: [newTask, ...tasksList] });
    toast.success(`Task "${newTaskTitle}" created successfully!`);
    setNewTaskTitle('');
    setNewTaskDueDate('');
    setShowAddTask(false);
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteContent.trim()) return;
    const newNote = {
      id: `NTE-${Date.now()}`,
      content: newNoteContent,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      user: opp.assignedRep
    };
    updateOpportunity(opp.id, { notesList: [newNote, ...notesList] });
    toast.success('Note added successfully!');
    setNewNoteContent('');
    setShowAddNote(false);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagText.trim()) return;
    if (tags.includes(newTagText.trim())) {
      toast.error('Tag already exists');
      return;
    }
    const updatedTags = [...tags, newTagText.trim()];
    updateOpportunity(opp.id, { tags: updatedTags });
    toast.success(`Tag "${newTagText.trim()}" added.`);
    setNewTagText('');
    setShowAddTag(false);
  };

  const handleSimulateDocumentUpload = () => {
    const docNames = ['Pricing Sheet draft.xlsx', 'System specs proposal.pdf', 'Service Level Terms.pdf'];
    const randomName = docNames[Math.floor(Math.random() * docNames.length)];
    const newDoc = {
      id: `DOC-${Date.now()}`,
      name: randomName,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      type: randomName.endsWith('pdf') ? 'pdf' : 'xlsx'
    };
    updateOpportunity(opp.id, { documentsList: [newDoc, ...documentsList] });
    toast.success(`Document "${randomName}" uploaded successfully!`);
  };

  // Avatar Helpers
  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  const getAvatarColor = (name: string) => {
    return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/30';
  };

  const getOwnerInitials = (owner: string) => {
    return owner.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
  };

  const getOwnerBgColor = (owner: string) => {
    if (owner === 'John Doe') return 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-400';
    if (owner === 'Jane Smith') return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400';
    return 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400';
  };

  const stageStyles: Record<string, string> = {
    'Qualification': 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-900/30',
    'Proposal': 'bg-purple-50 text-purple-600 border-purple-100 dark:bg-purple-950/20 dark:text-purple-400 dark:border-purple-900/30',
    'Negotiation': 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/30',
    'Closed Won': 'bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30',
    'Closed Lost': 'bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30'
  };

  const tabsList = [
    { name: 'Overview', count: null },
    { name: 'Activity', count: null },
    { name: 'Tasks', count: tasksList.filter(t => !t.completed).length },
    { name: 'Emails', count: 0 },
    { name: 'Notes', count: notesList.length },
    { name: 'Documents', count: documentsList.length },
  ];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 text-left"
    >
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button 
            variant="outline" 
            size="icon" 
            className="h-10 w-10 rounded-full border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
            onClick={() => navigate('/marketing/opportunities')}
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </Button>
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-semibold mb-0.5">
              <NavLink to="/marketing/opportunities" className="hover:text-slate-600 transition-colors">Opportunities</NavLink>
              <span>&gt;</span>
              <span>Opportunity Overview</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Opportunity Overview</h1>
          </div>
        </div>

        {/* Global actions */}
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300"
            onClick={() => {
              updateOpportunity(opp.id, { stage: 'Closed Won', probability: 100 });
              toast.success(`Opportunity "${opp.name}" marked as Won!`);
            }}
          >
            <Trophy className="h-4 w-4 text-emerald-600" /> Mark Won
          </Button>
          <Button 
            variant="outline" 
            className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300"
            onClick={() => {
              updateOpportunity(opp.id, { stage: 'Closed Lost', probability: 0 });
              toast.error(`Opportunity "${opp.name}" marked as Lost.`);
            }}
          >
            <AlertCircle className="h-4 w-4 text-rose-600" /> Mark Lost
          </Button>
          <Button variant="outline" className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300" onClick={() => setShowAddTask(true)}>
            <CheckSquare className="h-4 w-4" /> Add Task
          </Button>
          <Button variant="outline" className="h-9.5 px-3.5 gap-1.5 border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300" onClick={() => window.open(`mailto:${email}`)}>
            <Mail className="h-4 w-4" /> Send Email
          </Button>
          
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
          <div className={`h-16 w-16 rounded-full flex items-center justify-center font-extrabold text-xl shrink-0 ${getAvatarColor(opp.name)}`}>
            {getInitials(opp.name)}
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">{opp.name}</h2>
              <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 uppercase ${stageStyles[opp.stage]}`}>
                {opp.stage}
              </Badge>
            </div>
            <p className="text-xs font-semibold text-slate-400">
              {opp.account} &bull; {industry}
            </p>
            
            <div className="space-y-1.5 pt-1 text-slate-600 dark:text-slate-400 font-medium text-xs">
              <div className="flex items-center gap-2">
                <Building className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">{opp.account}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <a href={`mailto:${email}`} className="hover:text-blue-500 transition-colors font-semibold">{email}</a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-semibold">{mobileNumber}</span>
                {mobileNumber && (
                  <a 
                    href={`https://wa.me/${mobileNumber.replace(/[^0-9]/g, '')}`} 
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
                <span className="font-semibold">{city}, {state}, {country}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center Grid: Metadata Fields */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 w-full lg:w-auto lg:flex-1 max-w-2xl px-2 lg:px-6 py-4 lg:py-0 border-y lg:border-y-0 lg:border-x dark:border-slate-800">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Assigned Rep</span>
            <div className="flex items-center gap-1.5 mt-1">
              <Avatar size="sm" className="h-6 w-6">
                <AvatarFallback className={`font-bold text-[9px] ${getOwnerBgColor(opp.assignedRep)}`}>
                  {getOwnerInitials(opp.assignedRep)}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{opp.assignedRep}</span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Created On</span>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mt-1">
              {new Date(opp.createdAt).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              })}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tags</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {tags.map((tag, idx) => (
                <span 
                  key={idx} 
                  className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 dark:bg-blue-950/20"
                >
                  {tag}
                </span>
              ))}
              <Button 
                onClick={() => setShowAddTag(true)} 
                variant="ghost" 
                className="h-4.5 w-4.5 p-0 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Deal Value</span>
            <span className="text-xs font-extrabold text-slate-800 dark:text-white block mt-1 font-mono">
              €{opp.amount.toLocaleString()}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Probability</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 font-mono px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/20">
                {opp.probability}%
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Rating</span>
            <div className="flex items-center gap-0.5 mt-1 text-amber-400">
              {[1, 2, 3, 4, 5].map((star) => (
                <button 
                  key={star} 
                  onClick={() => {
                    updateOpportunity(opp.id, { rating: star });
                    toast.success(`Rating updated to ${star} stars`);
                  }}
                  className="focus:outline-none hover:scale-110 transition-transform"
                >
                  <Star className={`h-3.5 w-3.5 ${star <= rating ? 'fill-current' : 'text-slate-200 dark:text-slate-800'}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Industry</span>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mt-1">{industry}</span>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Expected Close</span>
            <div className="flex items-center gap-1.5 mt-1 text-slate-700 dark:text-slate-300">
              <Calendar className="h-3.5 w-3.5 text-slate-450 shrink-0" />
              <span className="text-xs font-semibold">
                {new Date(opp.expectedClose).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Website</span>
            <a href={`https://${website}`} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1 font-bold hover:underline mt-1">
              {website} <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Tabs Menu */}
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
              
              {/* Row 1: Deal Summary & Stepper */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Opportunity Summary Card */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b dark:border-slate-800 pb-2">Deal Summary</h3>
                  <div className="space-y-3 text-xs font-semibold">
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Associated Account</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{opp.account}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Industry</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{industry}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Company Size</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{companySize}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Annual Revenue</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">€{(opp.annualRevenue || 12000000).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-1">
                      <span className="text-slate-400">Employees</span>
                      <span className="text-slate-800 dark:text-slate-250 font-bold">{opp.noOfEmployees || 120}</span>
                    </div>
                  </div>
                </div>

                {/* Opportunity Status Pipeline Stepper */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 border-b dark:border-slate-800 pb-2">Deal Pipeline Stage</h3>
                  
                  {/* Visual Stepper */}
                  <div className="flex items-center justify-between gap-1 w-full pt-1.5">
                    {['Qualification', 'Proposal', 'Negotiation', 'Closed'].map((step, idx) => {
                      const isCurrent = (step === 'Closed' && (opp.stage === 'Closed Won' || opp.stage === 'Closed Lost')) || opp.stage === step;
                      const isPast = (step === 'Qualification' && opp.stage !== 'Qualification') ||
                                     (step === 'Proposal' && !['Qualification', 'Proposal'].includes(opp.stage)) ||
                                     (step === 'Negotiation' && ['Closed Won', 'Closed Lost'].includes(opp.stage));
                      
                      return (
                        <div key={idx} className="flex-1 flex flex-col items-center">
                          <div className={`w-full h-8 flex items-center justify-center text-[9px] font-bold rounded-md relative ${
                            isCurrent ? (opp.stage === 'Closed Lost' ? 'bg-rose-600 text-white font-extrabold shadow-sm' : 'bg-blue-600 text-white font-extrabold shadow-sm') :
                            isPast ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-300' :
                            'bg-slate-50 text-slate-400 dark:bg-slate-950 dark:text-slate-600 border dark:border-slate-800'
                          }`}>
                            {step === 'Closed' && opp.stage === 'Closed Lost' ? 'Lost' : step === 'Closed' && opp.stage === 'Closed Won' ? 'Won' : step}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Audit details */}
                  <div className="space-y-2 pt-1 text-xs font-semibold">
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-slate-400">Current Stage</span>
                      <Badge variant="outline" className={`rounded-md font-semibold text-[10px] py-0 px-2 uppercase ${stageStyles[opp.stage]}`}>
                        {opp.stage}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-slate-400">Assigned Owner</span>
                      <div className="flex items-center gap-1.5">
                        <Avatar size="sm" className="h-5 w-5">
                          <AvatarFallback className={`font-bold text-[8px] ${getOwnerBgColor(opp.assignedRep)}`}>
                            {getOwnerInitials(opp.assignedRep)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-slate-850 dark:text-slate-200">{opp.assignedRep}</span>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Row 2: Contact & Additional info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Contact details */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs relative space-y-4">
                  <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Contact Details</h3>
                  </div>
                  
                  <div className="space-y-3.5 text-xs font-semibold">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Associated Account</span>
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{opp.account}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Primary Email</span>
                      <a href={`mailto:${email}`} className="text-blue-600 dark:text-blue-400 hover:underline">{email}</a>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Mobile Phone</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-800 dark:text-slate-200">{mobileNumber}</span>
                        <a href={`https://wa.me/${mobileNumber.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer">
                          <WhatsAppIcon />
                        </a>
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">LinkedIn Profile</span>
                      <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline">
                        linkedin.com/company/{opp.account.toLowerCase().replace(/[^a-z0-9]/g, '')} <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Additional Information */}
                <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs relative space-y-4">
                  <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">Additional Information</h3>
                  </div>
                  
                  <div className="space-y-3.5 text-xs font-semibold">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Office Address</span>
                      <span className="text-slate-850 dark:text-slate-200 block leading-relaxed">
                        {city}, {state}, {country}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Deal description</span>
                      <span className="text-slate-700 dark:text-slate-400 block leading-relaxed">{opp.description || 'No description provided.'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-0.5">Expected Close Date</span>
                      <span className="text-slate-800 dark:text-slate-200 font-bold">{opp.expectedClose}</span>
                    </div>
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
                </div>
                
                {/* Activity Feed Items */}
                <div className="relative border-l dark:border-slate-800 pl-4 space-y-5 py-2">
                  {activities.map((act) => {
                    return (
                      <div key={act.id} className="relative">
                        {/* Dot indicator */}
                        <div className="absolute -left-6.5 top-0.5 bg-white dark:bg-slate-900 p-0.5 rounded-full border dark:border-slate-800">
                          <div className={`h-4.5 w-4.5 rounded-full flex items-center justify-center text-white ${
                            act.type.includes('Call') ? 'bg-emerald-500' :
                            act.type.includes('Email') ? 'bg-indigo-500' :
                            act.type.includes('Opportunity') ? 'bg-sky-500' :
                            act.type.includes('Won') ? 'bg-emerald-600' :
                            act.type.includes('Lost') ? 'bg-rose-600' :
                            'bg-slate-400'
                          }`}>
                            {act.type.includes('Call') ? <Phone className="h-2 w-2" /> :
                             act.type.includes('Email') ? <Mail className="h-2 w-2" /> :
                             act.type.includes('Won') ? <Trophy className="h-2 w-2" /> :
                             act.type.includes('Lost') ? <AlertCircle className="h-2 w-2" /> :
                             act.type.includes('Opportunity') ? <User className="h-2 w-2" /> :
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
              </div>

              {/* Checklist Tasks Widget */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    Tasks 
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                      {tasksList.filter(t => !t.completed).length}
                    </span>
                  </h3>
                </div>

                {/* Tasks List */}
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

                {/* Inline Add Task Form */}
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

              {/* Sticky Notes Widget */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Notes
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono ml-1">
                      {notesList.length}
                    </span>
                  </h3>
                </div>

                {/* Sticky Yellow Notes List */}
                <div className="space-y-3">
                  {notesList.map((nte) => (
                    <div 
                      key={nte.id} 
                      className="bg-amber-50/50 dark:bg-amber-950/20 border border-amber-100/50 dark:border-amber-900/30 rounded-xl p-4 text-xs relative text-left"
                    >
                      <p className="text-slate-850 dark:text-slate-200 leading-relaxed font-semibold mb-2.5">
                        {nte.content}
                      </p>
                      <div className="flex items-center justify-between text-[9px] text-slate-400 font-bold uppercase">
                        <span>{nte.date}</span>
                        <span>{nte.user}</span>
                      </div>
                    </div>
                  ))}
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

              {/* Documents Widget */}
              <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-5 shadow-2xs space-y-4">
                <div className="flex justify-between items-center border-b dark:border-slate-800 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Documents 
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono ml-1">
                      {documentsList.length}
                    </span>
                  </h3>
                </div>

                {/* Documents List */}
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

            </div>

          </div>
        )}

        {/* Tab content fallbacks */}
        {activeTab !== 'Overview' && (
          <div className="bg-white dark:bg-slate-900 border dark:border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-4">
            <div className="bg-slate-50 dark:bg-slate-950 rounded-full p-4 h-14 w-14 mx-auto flex items-center justify-center">
              <ClipboardList className="h-6 w-6 text-slate-400" />
            </div>
            <div className="space-y-1">
              <h4 className="font-bold text-slate-700 dark:text-slate-350">{activeTab} Details</h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Details related to {activeTab.toLowerCase()} of {opp.name} will be rendered here dynamically.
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
    </motion.div>
  );
}
