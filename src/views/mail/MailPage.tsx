import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Inbox, 
  Send, 
  Settings, 
  Plus, 
  Search, 
  Paperclip, 
  Maximize2, 
  X, 
  Bold, 
  Italic, 
  Underline, 
  CornerUpLeft, 
  Trash2, 
  Archive, 
  FileText, 
  SendHorizontal, 
  Sparkles, 
  Check, 
  ChevronDown, 
  Clock, 
  Sparkle,
  Loader2,
  FileCheck,
  RotateCw,
  Star,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { mailService } from '@/services/mailService';
import { BASE_URL } from '@/lib/api-client';
import { EmailConfiguration, MailFolder, EmailMessage, SendEmailPayload } from '@/types/mail';

const getFormattedHtmlBody = (html: string | null) => {
  if (!html) return '';
  return html.replace(/src=["']\/media\//g, `src="${BASE_URL}/media/`);
};

const getCleanPreviewSnippet = (text: string | null, htmlText?: string | null) => {
  const content = text || htmlText || '';
  if (!content) return 'No content preview';

  let clean = content
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ');

  clean = clean.replace(/https?:\/\/[^\s]+/gi, '');
  clean = clean.replace(/\s+/g, ' ').trim();

  return clean || 'No text preview';
};

const EmailIFrameView = ({ htmlContent }: { htmlContent: string }) => {
  const formattedHtml = getFormattedHtmlBody(htmlContent);

  const styledHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <style>
          body {
            font-family: Arial, Helvetica, sans-serif;
            font-size: 13.5px;
            color: #1e293b;
            margin: 0;
            padding: 16px;
            background-color: #ffffff;
            line-height: 1.6;
            word-wrap: break-word;
            overflow-wrap: break-word;
          }
          img {
            max-width: 100% !important;
            height: auto !important;
            object-fit: contain;
          }
          table {
            max-width: 100% !important;
            width: 100% !important;
          }
          a {
            color: #2563eb;
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        ${formattedHtml}
      </body>
    </html>
  `;

  return (
    <iframe
      title="Email Message Preview"
      srcDoc={styledHtml}
      className="w-full min-h-[480px] border border-slate-200 dark:border-slate-800 rounded-lg bg-white shadow-xs"
      sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
      onLoad={(e: any) => {
        try {
          const iframe = e.target;
          if (iframe && iframe.contentWindow && iframe.contentWindow.document.body) {
            const h = iframe.contentWindow.document.body.scrollHeight;
            if (h > 200) {
              iframe.style.height = `${h + 40}px`;
            }
          }
        } catch (err) {
          // Fallback if cross-origin boundary
        }
      }}
    />
  );
};

// Mock ERP records
const mockERPRecords = {
  order: ['ORD-2026-001 (Store Order)', 'ORD-2026-002 (Store Order)'],
  gi: ['GI-2026-001 (Goods Inward)', 'GI-2026-002 (Goods Inward)'],
  shipment: ['SHP-2026-001 (Shipment)', 'SHP-2026-002 (Shipment)']
};

const folderTypeMap: Record<string, string> = {
  inbox: 'Inbox',
  sent: 'Sent',
  draft: 'Draft',
  trash: 'Trash'
};

export default function MailPage() {
  const navigate = useNavigate();
  const { primaryColor } = useStore();
  const { subPage } = useParams<{ subPage: string }>();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  
  // State variables
  const [activeTab, setActiveTab] = useState(subPage || 'inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEmail, setSelectedEmail] = useState<EmailMessage | null>(null);

  // Settings form state
  const [configForm, setConfigForm] = useState({
    email_address: '',
    display_name: 'Indra Sender',
    incoming_server: '',
    incoming_port: 993,
    outgoing_server: '',
    outgoing_port: 465,
    username: '',
    password: '',
    use_ssl: true,
    use_tls: false,
    is_active: true
  });

  const [activeConfig, setActiveConfig] = useState<EmailConfiguration | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Compose Modal states
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isComposeMinimized, setIsComposeMinimized] = useState(false);
  const [isComposeMaximized, setIsComposeMaximized] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [linkedModule, setLinkedModule] = useState<'none' | 'order' | 'gi' | 'shipment'>('none');
  const [linkedRecord, setLinkedRecord] = useState('');
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [composeCc, setComposeCc] = useState('');
  const [composeBcc, setComposeBcc] = useState('');
  const [composeAttachments, setComposeAttachments] = useState<File[]>([]);

  // Format states simulation
  const [formatStates, setFormatStates] = useState({ bold: false, italic: false, underline: false });

  // Quick reply state
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<File[]>([]);

  // 1. Queries with user isolation (currentUser?.id)
  // Fetch configurations
  const { data: configsData, isSuccess: isConfigsSuccess } = useQuery<EmailConfiguration[]>({
    queryKey: ['emailConfigurations', currentUser?.id],
    queryFn: mailService.getConfigurations,
    enabled: !!currentUser?.id
  });

  // Fetch messages
  const { data: messagesData, isLoading: isLoadingEmails } = useQuery({
    queryKey: ['emailMessages', currentUser?.id, activeTab, searchQuery, page],
    queryFn: () => mailService.getMessages({
      folder_type: activeTab === 'starred' ? undefined : (folderTypeMap[activeTab] || 'Inbox'),
      is_starred: activeTab === 'starred' ? true : undefined,
      search: searchQuery,
      page: page
    }),
    enabled: activeTab !== 'settings' && !!currentUser?.id
  });

  const emails = [...(messagesData?.results || [])].sort((a, b) => b.id - a.id);

  // Fetch folder badge counts
  const { data: folderCounts = { inbox: 0, sent: 0, draft: 0, trash: 0, starred: 0 } } = useQuery({
    queryKey: ['folderCounts', currentUser?.id],
    queryFn: async () => {
      const inboxRes = await mailService.getMessages({ folder_type: 'Inbox' });
      const draftRes = await mailService.getMessages({ folder_type: 'Draft' });
      const trashRes = await mailService.getMessages({ folder_type: 'Trash' });
      const starredRes = await mailService.getMessages({ is_starred: true });
      
      return {
        inbox: inboxRes.results.filter(e => !e.is_read).length,
        sent: 0,
        draft: draftRes.count,
        trash: trashRes.count,
        starred: starredRes.count
      };
    },
    enabled: !!currentUser?.id
  });

  // 2. Mutations
  // Save configuration mutation (POST)
  const saveConfigMutation = useMutation<EmailConfiguration, Error, Omit<EmailConfiguration, 'id'>>({
    mutationFn: mailService.saveConfiguration,
    onSuccess: () => {
      toast.success('Mail configuration saved!');
      queryClient.invalidateQueries({ queryKey: ['emailConfigurations', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to save configuration settings');
    }
  });

  // Update configuration mutation (PUT)
  const updateConfigMutation = useMutation<EmailConfiguration, Error, { id: number; config: Partial<EmailConfiguration> }>({
    mutationFn: ({ id, config }) => 
      mailService.updateConfiguration(id, config),
    onSuccess: () => {
      toast.success('Mail configuration updated!');
      queryClient.invalidateQueries({ queryKey: ['emailConfigurations', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update configuration settings');
    }
  });

  // Sync emails mutation (POST)
  const syncEmailsMutation = useMutation<{ message: string }, Error, void>({
    mutationFn: mailService.syncEmails,
    onSuccess: (res) => {
      toast.success(res.message || 'Sync completed successfully!');
      queryClient.invalidateQueries({ queryKey: ['emailMessages', currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ['folderCounts', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Sync operation failed');
    }
  });

  // Send SMTP email mutation (POST)
  const sendEmailMutation = useMutation({
    mutationFn: ({ payload, attachments }: { payload: SendEmailPayload; attachments: File[] }) => 
      mailService.sendEmail(payload, attachments),
    onSuccess: () => {
      toast.success('Email sent successfully!');
      queryClient.invalidateQueries({ queryKey: ['emailMessages', currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ['folderCounts', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to send mail message');
    }
  });

  // Toggle Star mutation
  const toggleStarMutation = useMutation<any, Error, { id: number; isStarred: boolean }>({
    mutationFn: ({ id, isStarred }) => 
      isStarred ? mailService.unstarEmail(id) : mailService.starEmail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailMessages', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to toggle star');
    }
  });

  // Mark email as read mutation (POST)
  const markReadMutation = useMutation({
    mutationFn: mailService.markAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emailMessages', currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ['folderCounts', currentUser?.id] });
    }
  });

  // Delete email mutation (DELETE)
  const deleteEmailMutation = useMutation({
    mutationFn: mailService.deleteEmail,
    onSuccess: () => {
      toast.success(activeTab === 'trash' ? 'Email permanently deleted' : 'Email moved to Trash');
      queryClient.invalidateQueries({ queryKey: ['emailMessages', currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ['folderCounts', currentUser?.id] });
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete message');
    }
  });

  // Dynamic values mapped from TanStack state
  const isSavingConfig = saveConfigMutation.isPending || updateConfigMutation.isPending;
  const isSendingReply = sendEmailMutation.isPending && replyText.trim() !== '';
  const isSendingMail = sendEmailMutation.isPending && replyText.trim() === '';

  // 3. Effects
  // Populate form based on config query data
  useEffect(() => {
    if (!isConfigsSuccess || !configsData) return;

    if (configsData.length > 0) {
      const active = configsData.find(c => c.is_active) || configsData[0];
      // Only update local state if active config is changing to break render loops
      if (activeConfig?.id !== active.id) {
        setActiveConfig(active);
        setConfigForm({
          email_address: active.email_address || '',
          display_name: active.display_name || 'Indra Sender',
          incoming_server: active.incoming_server || '',
          incoming_port: active.incoming_port || 993,
          outgoing_server: active.outgoing_server || '',
          outgoing_port: active.outgoing_port || 465,
          username: active.username || '',
          password: '', 
          use_ssl: active.use_ssl ?? true,
          use_tls: active.use_tls ?? false,
          is_active: active.is_active ?? true
        });
      }
    } else {
      if (activeConfig !== null) {
        setActiveConfig(null);
        setConfigForm({
          email_address: currentUser?.email || '',
          display_name: currentUser?.display_name || currentUser?.username || 'Indra Sender',
          incoming_server: '',
          incoming_port: 993,
          outgoing_server: '',
          outgoing_port: 465,
          username: currentUser?.username || currentUser?.email || '',
          password: '',
          use_ssl: true,
          use_tls: false,
          is_active: true
        });
      }
    }
  }, [configsData, isConfigsSuccess, currentUser, activeConfig]);

  const configsLength = configsData?.length || 0;

  // Sync on initial render and folder switching
  useEffect(() => {
    if (configsLength > 0 && activeTab !== 'settings') {
      syncEmailsMutation.mutate();
    }
  }, [configsLength, activeTab]);

  // Reset page to 1 when search query changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  // Update selected email when emails change
  useEffect(() => {
    if (emails.length > 0) {
      if (!selectedEmail || !emails.find(e => e.id === selectedEmail.id)) {
        setSelectedEmail(emails[0]);
      } else {
        const updatedSelected = emails.find(e => e.id === selectedEmail.id);
        if (updatedSelected) {
          setSelectedEmail(updatedSelected);
        }
      }
    } else {
      setSelectedEmail(null);
    }
  }, [emails]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    setPage(1);
    navigate(`/mail/${tab}`);
  };

  const handleSelectEmail = (email: EmailMessage) => {
    setSelectedEmail(email);
    if (!email.is_read) {
      markReadMutation.mutate(email.id);
    }
  };

  const handleDeleteEmail = (email: EmailMessage) => {
    if (!email) return;
    deleteEmailMutation.mutate(email.id);
  };

  const handleSendReply = () => {
    if (!replyText.trim() || !selectedEmail || !activeConfig) return;
    const payload: SendEmailPayload = {
      email_configuration_id: activeConfig.id,
      to_email: [selectedEmail.from_email],
      subject: selectedEmail.subject.toLowerCase().startsWith('re:') 
        ? selectedEmail.subject 
        : `Re: ${selectedEmail.subject}`,
      body: replyText,
      html_body: replyText
    };

    sendEmailMutation.mutate({ payload, attachments: replyAttachments }, {
      onSuccess: () => {
        setReplyText('');
        setReplyAttachments([]);
      }
    });
  };

  const handleSendCompose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim()) {
      toast.error('Please enter a recipient email');
      return;
    }
    if (!activeConfig) {
      toast.error('Please configure your email settings first.');
      return;
    }

    const payload = {
      email_configuration_id: activeConfig.id,
      to_email: composeTo.split(',').map(em => em.trim()).filter(Boolean),
      cc_email: composeCc ? composeCc.split(',').map(em => em.trim()).filter(Boolean) : [],
      bcc_email: composeBcc ? composeBcc.split(',').map(em => em.trim()).filter(Boolean) : [],
      subject: composeSubject || '(No Subject)',
      body: composeBody,
      html_body: composeBody
    };

    sendEmailMutation.mutate({ payload, attachments: composeAttachments }, {
      onSuccess: () => {
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        setLinkedModule('none');
        setLinkedRecord('');
        setShowCcBcc(false);
        setComposeCc('');
        setComposeBcc('');
        setComposeAttachments([]);
        setIsComposeOpen(false);
        setIsComposeMaximized(false);
        setIsComposeMinimized(false);
      }
    });
  };

  const handleSmtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const configData = {
      email_address: configForm.email_address,
      display_name: configForm.display_name,
      incoming_server: configForm.incoming_server,
      incoming_port: Number(configForm.incoming_port),
      outgoing_server: configForm.outgoing_server,
      outgoing_port: Number(configForm.outgoing_port),
      username: configForm.username,
      password: configForm.password || undefined,
      use_ssl: configForm.use_ssl,
      use_tls: configForm.use_tls,
      is_active: configForm.is_active
    };

    if (activeConfig?.id) {
      updateConfigMutation.mutate({ id: activeConfig.id, config: configData });
    } else {
      saveConfigMutation.mutate(configData);
    }
  };

  const getCategoryBadgeColor = (cat: string) => {
    switch (cat?.toLowerCase()) {
      case 'work': return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200/50';
      case 'supplier offer': return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200/50';
      case 'alerts': return 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200/50';
      case 'billing': return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200/50';
      default: return 'bg-slate-50 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200/50';
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-white dark:bg-slate-950 overflow-hidden w-full border-t border-slate-200 dark:border-slate-800 font-sans">
      {/* 1. Left Sidebar */}
      <div className="w-60 bg-slate-50/50 dark:bg-slate-900/40 border-r border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between shrink-0">
        <div className="space-y-4">
          {/* Compose Button */}
          <Button 
            className="w-full gap-2 h-10 text-white font-bold rounded-lg text-[11px] uppercase tracking-wider transition-all active:scale-95 shadow-md shadow-rose-500/10"
            style={{ backgroundColor: primaryColor }}
            onClick={() => {
              setIsComposeOpen(true);
              setIsComposeMinimized(false);
            }}
          >
            <Plus className="h-4 w-4" /> Compose Mail
          </Button>

          {/* Navigation Folder Buttons */}
          <div className="space-y-1">
            <button 
              onClick={() => handleTabChange('inbox')}
              className={cn(
                "group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'inbox' 
                  ? "bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-500" 
                  : "text-slate-400 hover:text-rose-600 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Inbox className="h-4 w-4 transition-colors group-hover:text-rose-600" style={activeTab === 'inbox' ? { color: '#e11d48' } : {}} />
                <span>Inbox</span>
              </div>
              {folderCounts.inbox > 0 && (
                <span 
                  className="px-2 py-0.5 text-[9px] font-extrabold rounded-full text-white shadow-sm bg-rose-650"
                  style={{ backgroundColor: activeTab === 'inbox' ? '#e11d48' : primaryColor }}
                >
                  {folderCounts.inbox}
                </span>
              )}
            </button>

            {/* Starred emails list under Inbox */}
            <button 
              onClick={() => handleTabChange('starred')}
              className={cn(
                "group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'starred' 
                  ? "bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-500" 
                  : "text-slate-400 hover:text-rose-600 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Star 
                  className={cn(
                    "h-4 w-4 transition-colors", 
                    activeTab === 'starred' 
                      ? "text-rose-600 fill-rose-600" 
                      : "text-slate-400 group-hover:text-rose-600 group-hover:fill-rose-600"
                  )} 
                />
                <span>Starred</span>
              </div>
              {folderCounts.starred > 0 && (
                <span 
                  className="px-2 py-0.5 text-[9px] font-extrabold rounded-full text-white"
                  style={{ backgroundColor: activeTab === 'starred' ? '#e11d48' : '#cbd5e1', color: activeTab === 'starred' ? 'white' : '#475569' }}
                >
                  {folderCounts.starred}
                </span>
              )}
            </button>

            {/* Drafts folder renamed from Outbox */}
            <button 
              onClick={() => handleTabChange('draft')}
              className={cn(
                "group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'draft' 
                  ? "bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-500" 
                  : "text-slate-400 hover:text-rose-600 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 transition-colors group-hover:text-rose-600" style={activeTab === 'draft' ? { color: '#e11d48' } : {}} />
                <span>Drafts</span>
              </div>
              {folderCounts.draft > 0 && (
                <span 
                  className="px-2 py-0.5 text-[9px] font-extrabold rounded-full"
                  style={{ backgroundColor: activeTab === 'draft' ? '#e11d48' : '#e2e8f0', color: activeTab === 'draft' ? 'white' : '#475569' }}
                >
                  {folderCounts.draft}
                </span>
              )}
            </button>

            <button 
              onClick={() => handleTabChange('sent')}
              className={cn(
                "group w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'sent' 
                  ? "bg-slate-100 dark:bg-slate-800 text-rose-600 dark:text-rose-500" 
                  : "text-slate-400 hover:text-rose-600 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Send className="h-4 w-4 transition-colors group-hover:text-rose-600" style={activeTab === 'sent' ? { color: '#e11d48' } : {}} />
                <span>Sent Mail</span>
              </div>
            </button>

            <button 
              onClick={() => handleTabChange('trash')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'trash' 
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white" 
                  : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Trash2 className="h-4 w-4" style={activeTab === 'trash' ? { color: primaryColor } : {}} />
                <span>Trash</span>
              </div>
              {folderCounts.trash > 0 && (
                <span className="px-2 py-0.5 text-[9px] font-extrabold rounded-full bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300/40">
                  {folderCounts.trash}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Bottom Area: SMTP Config button + Info footer */}
        <div className="space-y-3">
          <div className="border-t pt-2 dark:border-slate-800">
            <button 
              onClick={() => handleTabChange('settings')}
              className={cn(
                "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 text-left",
                activeTab === 'settings' 
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white" 
                  : "text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
              )}
            >
              <div className="flex items-center gap-2.5">
                <Settings className="h-4 w-4" style={activeTab === 'settings' ? { color: primaryColor } : {}} />
                <span>SMTP Configuration</span>
              </div>
            </button>
          </div>

          {/* Sidebar Footer ERP Indicator */}
          <div className="p-3 bg-slate-100/40 dark:bg-slate-800/20 border border-slate-200/50 dark:border-slate-800 rounded-lg text-left space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-extrabold text-slate-700 dark:text-slate-350 uppercase tracking-wider">
              <Sparkles className="h-3 w-3 text-amber-500 shrink-0" />
              <span>Indra SmartMail</span>
            </div>
            <p className="text-[9.5px] text-slate-400 font-semibold leading-normal">Active sync triggers logs for ERP store documents.</p>
          </div>
        </div>
      </div>

      {/* 2. Middle Panel: Mail Listing or SMTP Settings */}
      {activeTab === 'settings' ? (
        // Full width SMTP Settings Tab
        <form onSubmit={handleSmtpSubmit} className="flex-1 bg-white dark:bg-slate-900 p-6 overflow-y-auto text-left border-0">
          <div className="border-b pb-4 mb-6 max-w-4xl">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Settings className="h-5.5 w-5.5 text-slate-500" /> {activeConfig?.id ? 'Edit Mail Configuration' : 'Create Mail Configuration'}
            </h2>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              {activeConfig?.id 
                ? `Active account: ${activeConfig.email_address}. Modify server properties below.` 
                : 'No configuration found. Set up SMTP/IMAP properties to establish a new mail client connection.'}
            </p>
          </div>

          <div className="space-y-6 max-w-4xl">
            {/* Base credentials */}
            <Card className="border-slate-100 dark:border-slate-800/80 shadow-sm overflow-hidden">
              <CardHeader className="bg-slate-50/50 dark:bg-slate-900/30 border-b py-3 px-5">
                <CardTitle className="text-xs font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider">Corporate Mail Account</CardTitle>
                <CardDescription className="text-[9.5px] font-bold text-slate-400">Primary user login credentials.</CardDescription>
              </CardHeader>
              <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Email Address</Label>
                  <Input 
                    value={configForm.email_address} 
                    onChange={(e) => setConfigForm({...configForm, email_address: e.target.value})}
                    placeholder="user@example.com"
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Display Name</Label>
                  <Input 
                    value={configForm.display_name} 
                    onChange={(e) => setConfigForm({...configForm, display_name: e.target.value})}
                    placeholder="Your Name"
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Username</Label>
                  <Input 
                    value={configForm.username} 
                    onChange={(e) => setConfigForm({...configForm, username: e.target.value})}
                    placeholder="user@example.com"
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Password / App Password</Label>
                  <div className="relative group/pwd">
                    <input 
                      type={showPassword ? "text" : "password"} 
                      value={configForm.password}
                      onChange={(e) => setConfigForm({...configForm, password: e.target.value})}
                      placeholder="••••••••••••••" 
                      autoComplete="new-password"
                      className="w-full h-10 border border-slate-200 bg-white font-semibold text-xs rounded-lg pr-10 pl-3 focus:outline-none focus:ring-1 focus:ring-slate-350 dark:bg-slate-950 dark:border-slate-800 dark:text-white dark:placeholder:text-slate-600" 
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10">
                      {/* Tooltip bubble on hover */}
                      <span className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-md bg-slate-900 dark:bg-slate-850 px-2.5 py-1.5 text-[9.5px] font-bold text-white opacity-0 transition-opacity duration-200 group-hover/pwd:opacity-100 shadow-md">
                        {showPassword ? `Password: ${configForm.password || "Saved Password"}` : "Hover/Tap to reveal password"}
                      </span>
                      <button
                        type="button"
                        onMouseEnter={() => setShowPassword(true)}
                        onMouseLeave={() => setShowPassword(false)}
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                        title="Reveal password on hover/click"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Inbound server card */}
            <Card className="border-slate-100 dark:border-slate-800/80 shadow-sm overflow-hidden">
              <CardHeader className="bg-slate-50/50 dark:bg-slate-900/30 border-b py-3 px-5">
                <CardTitle className="text-xs font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider">Incoming Mail Server (IMAP)</CardTitle>
                <CardDescription className="text-[9.5px] font-bold text-slate-400">Properties required to sync and read inbox logs.</CardDescription>
              </CardHeader>
              <CardContent className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Server Hostname</Label>
                  <Input 
                    value={configForm.incoming_server} 
                    onChange={(e) => setConfigForm({...configForm, incoming_server: e.target.value})}
                    placeholder="imap.gmail.com"
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Port</Label>
                  <Input 
                    value={configForm.incoming_port} 
                    onChange={(e) => setConfigForm({...configForm, incoming_port: Number(e.target.value)})}
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg font-mono" 
                  />
                </div>
                <div className="flex items-center gap-3 h-10 border border-dashed rounded-lg px-4 justify-between bg-slate-50/30 dark:bg-slate-900/20">
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="use-ssl-c" 
                      checked={configForm.use_ssl} 
                      onCheckedChange={(checked) => setConfigForm({...configForm, use_ssl: checked as boolean})} 
                    />
                    <Label htmlFor="use-ssl-c" className="text-[11px] font-bold text-slate-600 cursor-pointer">SSL Secured</Label>
                  </div>
                  {configForm.use_ssl && <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
                </div>
              </CardContent>
            </Card>

            {/* Outbound server card */}
            <Card className="border-slate-100 dark:border-slate-800/80 shadow-sm overflow-hidden">
              <CardHeader className="bg-slate-50/50 dark:bg-slate-900/30 border-b py-3 px-5">
                <CardTitle className="text-xs font-bold text-slate-900 dark:text-slate-200 uppercase tracking-wider">Outgoing Mail Server (SMTP)</CardTitle>
                <CardDescription className="text-[9.5px] font-bold text-slate-400">Properties required to dispatch emails from ERP.</CardDescription>
              </CardHeader>
              <CardContent className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Server Hostname</Label>
                  <Input 
                    value={configForm.outgoing_server} 
                    onChange={(e) => setConfigForm({...configForm, outgoing_server: e.target.value})}
                    placeholder="smtp.gmail.com"
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg" 
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[9px] font-bold uppercase text-slate-500 tracking-wider">Port</Label>
                  <Input 
                    value={configForm.outgoing_port} 
                    onChange={(e) => setConfigForm({...configForm, outgoing_port: Number(e.target.value)})}
                    className="h-10 border-slate-200 bg-white font-semibold text-xs rounded-lg font-mono" 
                  />
                </div>
                <div className="flex items-center gap-3 h-10 border border-dashed rounded-lg px-4 justify-between bg-slate-50/30 dark:bg-slate-900/20">
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="use-tls-c" 
                      checked={configForm.use_tls} 
                      onCheckedChange={(checked) => setConfigForm({...configForm, use_tls: checked as boolean})} 
                    />
                    <Label htmlFor="use-tls-c" className="text-[11px] font-bold text-slate-650 cursor-pointer">STARTTLS</Label>
                  </div>
                  {configForm.use_tls && <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />}
                </div>
              </CardContent>
            </Card>

            <div className="flex items-center gap-4">
              <Button 
                type="submit"
                disabled={isSavingConfig}
                className="h-11 px-6 text-white font-bold rounded-lg text-xs uppercase tracking-wider shadow-md transition-all active:scale-95 flex items-center gap-2"
                style={{ backgroundColor: primaryColor }}
              >
                {isSavingConfig && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Configuration
              </Button>
            </div>
          </div>
        </form>
      ) : (
        // Dual Pane Layout: listing + reading panel
        <div className="flex-1 flex overflow-hidden">
          {/* Middle list */}
          <div className="w-[360px] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 overflow-hidden">
            {/* Search header */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-slate-850 dark:text-white capitalize text-left flex items-center gap-2">
                  {activeTab === 'inbox' && <Inbox className="h-4 w-4 text-slate-500" />}
                  {activeTab === 'sent' && <Send className="h-4 w-4 text-slate-500" />}
                  {activeTab === 'outbox' && <Clock className="h-4 w-4 text-slate-500" />}
                  {activeTab === 'trash' && <Trash2 className="h-4 w-4 text-slate-500" />}
                  <span className="uppercase tracking-wider">{activeTab} Mailbox</span>
                </h2>
                
                {activeTab !== 'settings' && (
                  <button
                    type="button"
                    onClick={() => syncEmailsMutation.mutate()}
                    disabled={syncEmailsMutation.isPending}
                    title="Refresh for new messages"
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-slate-400 hover:text-indigo-650 transition-colors disabled:opacity-50"
                  >
                    <RotateCw className={cn("h-3.5 w-3.5 text-slate-500", syncEmailsMutation.isPending && "animate-spin")} />
                  </button>
                )}
              </div>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-450" />
                <Input 
                  placeholder={`Search ${activeTab}...`} 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8.5 h-8 bg-slate-50 dark:bg-slate-900 border-0 focus-visible:ring-1 focus-visible:ring-slate-200 rounded-lg placeholder:text-slate-400 text-[11px] font-semibold"
                />
              </div>
            </div>

            {/* Email list */}
            <div id="email-list-container" className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoadingEmails ? (
                <div className="py-16 text-center text-xs text-slate-400 font-semibold space-y-2">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto text-slate-450" />
                  <p>Loading messages...</p>
                </div>
              ) : (
                <>
                  {emails.map((email) => {
                    const isSelected = selectedEmail?.id === email.id;
                    const senderOrRecipient = activeTab === 'sent' ? email.to_email : email.from_email;
                    const avatar = (senderOrRecipient || '??').slice(0, 2).toUpperCase();
                    const dateStr = email.received_date 
                      ? new Date(email.received_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                      : '';
                    
                    return (
                      <div 
                        key={email.id} 
                        onClick={() => handleSelectEmail(email)}
                        className={cn(
                          "p-3 text-left transition-all duration-200 cursor-pointer relative hover:bg-slate-50/50 dark:hover:bg-slate-800/30 border-b border-slate-100 dark:border-slate-800/50",
                          isSelected && "bg-slate-100/80 dark:bg-slate-800",
                          !email.is_read && activeTab === 'inbox' && "border-l-4"
                        )}
                        style={!email.is_read && activeTab === 'inbox' ? { borderLeftColor: primaryColor } : {}}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {/* Unread indicator dot */}
                            {!email.is_read && activeTab === 'inbox' && (
                              <span className="h-2 w-2 rounded-full bg-indigo-600 shrink-0" />
                            )}
                            <div className="h-6 w-6 rounded-full bg-slate-100 flex items-center justify-center text-[9px] font-extrabold text-slate-500 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 shrink-0">
                              {avatar}
                            </div>
                            <span className={cn(
                              "text-[11px] truncate max-w-[130px] text-slate-700 dark:text-slate-300",
                              !email.is_read && activeTab === 'inbox' ? "font-extrabold text-slate-950 dark:text-white" : "font-semibold"
                            )}>
                              {senderOrRecipient}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Star Toggle */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleStarMutation.mutate({ id: email.id, isStarred: email.is_starred });
                              }}
                              className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                            >
                              <Star 
                                className={cn(
                                  "h-3.5 w-3.5 transition-colors", 
                                  email.is_starred 
                                    ? "fill-amber-400 text-amber-400" 
                                    : "text-slate-300 hover:text-slate-500"
                                )} 
                              />
                            </button>
                            <span className="text-[9px] text-slate-400 font-bold font-mono shrink-0">{dateStr}</span>
                          </div>
                        </div>
                        
                        <h4 className={cn(
                          "text-[11px] truncate pr-4 text-slate-850 dark:text-slate-100 mb-0.5",
                          !email.is_read && activeTab === 'inbox' ? "font-extrabold" : "font-bold"
                        )}>
                          {email.subject}
                        </h4>
                        <p className="text-[10.5px] text-slate-400 dark:text-slate-400 line-clamp-2 leading-normal">
                          {getCleanPreviewSnippet(email.body, email.html_body)}
                        </p>

                        {email.attachments && email.attachments.length > 0 && (
                          <div className="flex items-center gap-1 mt-1 text-[8.5px] font-extrabold text-slate-450 uppercase tracking-wider">
                            <Paperclip className="h-2.5 w-2.5 shrink-0" /> {email.attachments.length} Attachment(s)
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Inline list pagination buttons */}
                  {messagesData?.count !== undefined && messagesData.count > 50 && (
                    <div className="p-3.5 flex items-center justify-center gap-4 bg-slate-50/20 dark:bg-slate-900/10 border-t border-slate-100 dark:border-slate-800/80">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => {
                          setPage(p => Math.max(1, p - 1));
                          const el = document.getElementById('email-list-container');
                          if (el) el.scrollTop = 0;
                        }}
                        className="px-2.5 py-1 border rounded-lg bg-white dark:bg-slate-950 text-slate-550 hover:text-slate-800 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1 text-[10px] font-bold transition-all"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> Previous
                      </button>
                      <span className="text-[10px] font-extrabold text-slate-400">
                        {((page - 1) * 50) + 1}–{Math.min(page * 50, messagesData.count)} of {messagesData.count}
                      </span>
                      <button
                        type="button"
                        disabled={page * 50 >= messagesData.count}
                        onClick={() => {
                          setPage(p => p + 1);
                          const el = document.getElementById('email-list-container');
                          if (el) el.scrollTop = 0;
                        }}
                        className="px-2.5 py-1 border rounded-lg bg-white dark:bg-slate-950 text-slate-550 hover:text-slate-800 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1 text-[10px] font-bold transition-all"
                      >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}
              {!isLoadingEmails && emails.length === 0 && (
                <div className="py-16 text-center text-xs text-slate-400 font-semibold space-y-1">
                  <Inbox className="h-8 w-8 text-slate-300/80 mx-auto mb-2" />
                  <p>No mail found</p>
                </div>
              )}
            </div>
          </div>

          {/* Right reading pane */}
          <div className="flex-1 bg-white dark:bg-slate-900 flex flex-col overflow-hidden text-left">
            {selectedEmail ? (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header info */}
                <div className="px-5 py-3 border-b border-slate-150 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div 
                      className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-extrabold text-white shadow-sm shadow-slate-350/20"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {(selectedEmail.from_email || '??').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                        {selectedEmail.from_email}
                        <span className={cn("text-[8.5px] px-2 py-0.5 border rounded-full font-bold uppercase tracking-wider", getCategoryBadgeColor('Work'))}>
                          {activeTab}
                        </span>
                      </h3>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{selectedEmail.from_email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDeleteEmail(selectedEmail)}
                      className="h-8 w-8 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Email Subject / Date */}
                <div className="px-5 py-2.5 bg-slate-50/40 dark:bg-slate-900/30 border-b border-slate-150 dark:border-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h1 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {selectedEmail.subject}
                  </h1>
                  <span className="text-[10.5px] text-slate-400 font-bold font-mono whitespace-nowrap">
                    {selectedEmail.received_date ? new Date(selectedEmail.received_date).toLocaleString() : ''}
                  </span>
                </div>

                {/* Body Content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {selectedEmail.html_body ? (
                    <EmailIFrameView htmlContent={selectedEmail.html_body} />
                  ) : (
                    <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-semibold whitespace-pre-line bg-slate-50/20 dark:bg-slate-950/20 rounded-lg p-4 border border-dashed border-slate-200 dark:border-slate-800">
                      {selectedEmail.body}
                    </div>
                  )}

                  {/* Horizontal line ending the mail message */}
                  <hr className="border-slate-250 dark:border-slate-805 my-6" />

                  {/* Attachments panel */}
                  {selectedEmail.attachments && selectedEmail.attachments.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Attachments ({selectedEmail.attachments.length})</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedEmail.attachments.map((file, index) => (
                          <div key={index} className="group relative flex items-center justify-between p-2.5 border rounded-lg bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700 transition-colors">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="h-4.5 w-4.5 text-indigo-500 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{file.file_name}</p>
                                <p className="text-[9.5px] text-slate-400 font-semibold font-mono">
                                  {file.file_size ? (file.file_size / 1024).toFixed(0) + ' KB' : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[9.5px] font-extrabold text-indigo-650 uppercase group-hover:hidden transition-all">
                                Attachment
                              </span>
                              <button 
                                type="button"
                                onClick={() => mailService.downloadAttachment(file.id, file.file_name)}
                                className="hidden group-hover:inline-flex p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-md text-slate-500 hover:text-slate-850 transition-colors shrink-0"
                                title="Download file"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Reply box panel (Only show if not in Trash folder) */}
                {activeTab !== 'trash' && (
                  <div className="p-3 border-t bg-slate-50/30 dark:bg-slate-900/30">
                    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 rounded-lg p-2.5 shadow-sm focus-within:ring-1 focus-within:ring-slate-200 transition-all">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 mb-1.5 border-b pb-1.5">
                        <CornerUpLeft className="h-3 w-3" />
                        <span>Reply to {selectedEmail.from_email}</span>
                      </div>
                      <textarea 
                        placeholder="Type your message here..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="w-full min-h-[70px] text-xs text-slate-850 dark:text-slate-250 bg-transparent border-0 outline-none resize-none placeholder:text-slate-400/80 font-semibold"
                      />
                      {/* Attached files indicator in reply box */}
                      {replyAttachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-900 rounded-md border border-dashed border-slate-200 dark:border-slate-800 mt-2 mb-1.5 w-full">
                          {replyAttachments.map((f, i) => (
                            <div key={i} className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white dark:bg-slate-850 border text-[9.5px] font-bold text-slate-650 dark:text-slate-350">
                              <span className="truncate max-w-[120px]">{f.name}</span>
                              <button 
                                type="button" 
                                onClick={() => setReplyAttachments(replyAttachments.filter((_, idx) => idx !== i))}
                                className="text-rose-500 hover:text-rose-700 font-extrabold"
                              >
                                &times;
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1.5 border-t mt-1.5 w-full">
                        <label className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650 cursor-pointer flex items-center justify-center">
                          <Paperclip className="h-3.5 w-3.5" />
                          <input 
                            type="file" 
                            multiple 
                            className="hidden" 
                            onChange={(e) => {
                              if (e.target.files) {
                                setReplyAttachments([...replyAttachments, ...Array.from(e.target.files) as File[]]);
                                toast.success(`Attached ${e.target.files.length} file(s) to reply`);
                              }
                            }}
                          />
                        </label>
                        <Button 
                          onClick={handleSendReply}
                          disabled={isSendingReply || !replyText.trim()}
                          className="h-8 px-3.5 text-white font-bold rounded-md text-[10px] uppercase tracking-wider flex items-center gap-1 transition-all"
                          style={{ backgroundColor: primaryColor }}
                        >
                          {isSendingReply ? (
                            <>Sending...</>
                          ) : (
                            <>
                              <SendHorizontal className="h-3 w-3" /> Send Reply
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-xs py-20 font-semibold space-y-1">
                <FileCheck className="h-10 w-10 text-slate-350 mb-2" />
                <p>Select an email from the listing pane to read</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Compose Mail Floating overlay Card */}
      <AnimatePresence>
        {isComposeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/20 backdrop-blur-xs">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ 
                scale: 1, 
                opacity: 1, 
                y: 0,
                width: isComposeMaximized ? '90vw' : '650px',
                height: isComposeMaximized ? '85vh' : 'auto'
              }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={cn(
                "bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col text-left",
                isComposeMaximized ? 'max-w-[1200px]' : 'max-w-[650px] w-full'
              )}
            >
              {/* Card Header with colorful theme gradient */}
              <div 
                className="py-4 px-6 text-white flex items-center justify-between shadow-md"
                style={{ 
                  background: `linear-gradient(135deg, ${primaryColor} 0%, ${cn(
                    primaryColor === '#1e40af' ? '#3b82f6' : '#ec4899'
                  )} 100%)` 
                }}
              >
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-white/20 rounded-lg">
                    <SendHorizontal className="h-4.5 w-4.5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm uppercase tracking-wider leading-none">New Message</h3>
                    <p className="text-[10px] text-white/70 font-semibold mt-1">Indra ERP Integrated Mail Client</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button 
                    type="button" 
                    onClick={() => setIsComposeMaximized(!isComposeMaximized)} 
                    className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                  <button 
                    type="button" 
                    onClick={() => {
                      setIsComposeOpen(false);
                      setIsComposeMaximized(false);
                    }} 
                    className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <form onSubmit={handleSendCompose} className="flex-1 flex flex-col overflow-hidden p-6 space-y-4">
                {/* To Recipient Field */}
                <div className="flex items-center justify-between border-b pb-2">
                  <div className="flex items-center gap-3 w-full">
                    <Label className="text-xs font-bold text-slate-400 w-10 shrink-0">To:</Label>
                    <input 
                      type="text"
                      placeholder="e.g. client@example.com" 
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      className="flex-1 min-w-0 bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 h-8 pl-0"
                    />
                  </div>
                  <button 
                    type="button" 
                    onClick={() => setShowCcBcc(!showCcBcc)}
                    className="text-[10px] font-bold text-indigo-500 hover:text-indigo-650 uppercase whitespace-nowrap hover:underline"
                  >
                    CC/BCC
                  </button>
                </div>

                {/* CC/BCC Fields (Collapsible) */}
                {showCcBcc && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    className="space-y-3 border-b pb-3"
                  >
                    <div className="flex items-center gap-3">
                      <Label className="text-xs font-bold text-slate-400 w-10 shrink-0">Cc:</Label>
                      <input 
                        type="text"
                        placeholder="cc@example.com"
                        value={composeCc}
                        onChange={(e) => setComposeCc(e.target.value)}
                        className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 h-8 pl-0" 
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <Label className="text-xs font-bold text-slate-400 w-10 shrink-0">Bcc:</Label>
                      <input 
                        type="text"
                        placeholder="bcc@example.com"
                        value={composeBcc}
                        onChange={(e) => setComposeBcc(e.target.value)}
                        className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 h-8 pl-0" 
                      />
                    </div>
                  </motion.div>
                )}

                {/* Subject Field */}
                <div className="flex items-center gap-3 border-b pb-2">
                  <Label className="text-xs font-bold text-slate-400 w-10 shrink-0">Subject:</Label>
                  <input 
                    type="text"
                    placeholder="Enter email subject header" 
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder:text-slate-400 h-8 pl-0"
                  />
                </div>

                {/* Message Body Field */}
                <div className="flex-1 flex flex-col min-h-[220px]">
                  <textarea 
                    placeholder="Compose mail body text here..."
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    className={cn(
                      "w-full flex-1 text-xs text-slate-800 dark:text-slate-200 bg-transparent border-0 outline-none resize-none placeholder:text-slate-400 leading-relaxed font-semibold",
                      formatStates.bold && "font-bold",
                      formatStates.italic && "italic",
                      formatStates.underline && "underline"
                    )}
                  />
                </div>

                {/* Simulated file attachments list */}
                {composeAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {composeAttachments.map((file, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 dark:bg-slate-800 rounded-full border text-[10px] font-bold text-slate-600 dark:text-slate-350">
                        <Paperclip className="h-3 w-3 text-slate-400" />
                        <span className="max-w-[120px] truncate">{file.name}</span>
                        <button 
                          type="button" 
                          onClick={() => setComposeAttachments(composeAttachments.filter((_, i) => i !== idx))}
                          className="hover:text-rose-500 font-extrabold ml-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Compose footer actions toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t">
                  {/* Format toolbar simulate */}
                  <div className="flex items-center gap-1">
                    <button 
                      type="button" 
                      onClick={() => setFormatStates({...formatStates, bold: !formatStates.bold})}
                      className={cn("p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650", formatStates.bold && "bg-slate-100 text-slate-900 font-extrabold")}
                    >
                      <Bold className="h-4 w-4" />
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setFormatStates({...formatStates, italic: !formatStates.italic})}
                      className={cn("p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650", formatStates.italic && "bg-slate-100 text-slate-900")}
                    >
                      <Italic className="h-4 w-4" />
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setFormatStates({...formatStates, underline: !formatStates.underline})}
                      className={cn("p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650", formatStates.underline && "bg-slate-100 text-slate-900")}
                    >
                      <Underline className="h-4 w-4" />
                    </button>
                    <div className="h-4 w-[1px] bg-slate-200 mx-1" />
                    
                    {/* Simulated Attachment File input */}
                    <label className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650 cursor-pointer flex items-center justify-center">
                      <Paperclip className="h-4 w-4" />
                      <input 
                        type="file" 
                        multiple 
                        className="hidden" 
                        onChange={(e) => {
                          if (e.target.files) {
                            setComposeAttachments([...composeAttachments, ...Array.from(e.target.files) as File[]]);
                            toast.success(`Attached ${e.target.files.length} file(s)`);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {/* Send and Discard triggers */}
                  <div className="flex items-center gap-3">
                    <Button 
                      type="button"
                      variant="ghost" 
                      className="px-6 h-11 text-slate-400 hover:text-rose-500 font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all"
                      onClick={() => {
                        setIsComposeOpen(false);
                        setIsComposeMaximized(false);
                      }}
                    >
                      Discard
                    </Button>
                    <Button 
                      type="submit"
                      disabled={isSendingMail}
                      className="h-11 px-8 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 shadow-md shadow-rose-500/10"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {isSendingMail ? (
                        <>Sending...</>
                      ) : (
                        <>
                          <SendHorizontal className="h-4.5 w-4.5" /> Dispatch Mail
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
