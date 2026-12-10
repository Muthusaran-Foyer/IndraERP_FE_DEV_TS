import React, { useState, useEffect, useRef } from 'react';
import {
  Mail,
  Send,
  Paperclip,
  X,
  Sparkles,
  AtSign,
  FileText,
  Loader2,
  Building2,
  User,
  ShieldCheck,
  CheckCircle2,
  CornerDownLeft
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { leadService } from '@/services/marketing/leadService';
import { useAuthStore } from '@/store/useAuthStore';
import { Lead } from '@/types/marketing';

interface LeadEmailModalProps {
  open: boolean;
  onClose: () => void;
  lead: Lead | null;
  onSuccess?: () => void;
}

export function LeadEmailModal({ open, onClose, lead, onSuccess }: LeadEmailModalProps) {
  const { user } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [toEmail, setToEmail] = useState('');
  const [ccEmail, setCcEmail] = useState('');
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Sync recipient and defaults when lead or modal open changes
  useEffect(() => {
    if (open && lead) {
      setToEmail(lead.email || '');
      setCcEmail('');
      setShowCc(false);
      setAttachment(null);

      const contactName = lead.contactPerson || lead.leadName || 'Valued Partner';
      const company = lead.companyName && lead.companyName !== 'N/A' ? lead.companyName : '';

      setSubject(company ? `Discussion & Collaboration with ${company}` : `Following up on our conversation`);
      setBody(
        `Dear ${contactName},\n\n` +
        `Thank you for your interest in our solutions.\n\n` +
        `I am reaching out to follow up on our recent communication and see how we can assist ${company ? company + ' ' : ''}with your current requirements.\n\n` +
        `Please let us know a convenient time for a brief discussion.\n\n` +
        `Best regards,\n` +
        `${user?.full_name || user?.name || user?.username || 'Sales & Marketing Team'}\n` +
        `Indra ERP Team`
      );
    }
  }, [open, lead, user]);

  const applyTemplate = (templateType: 'followup' | 'intro' | 'meeting' | 'pricing') => {
    if (!lead) return;
    const contactName = lead.contactPerson || lead.leadName || 'there';
    const company = lead.companyName && lead.companyName !== 'N/A' ? lead.companyName : 'your company';
    const sender = user?.full_name || user?.name || user?.username || 'Sales & Marketing Team';

    switch (templateType) {
      case 'followup':
        setSubject(`Following up on our discussion - ${company}`);
        setBody(
          `Hi ${contactName},\n\n` +
          `I hope you are having a productive week.\n\n` +
          `I wanted to quickly check in and follow up on our previous conversation regarding solutions for ${company}. Let me know if you had any questions or if you need any additional details from our end.\n\n` +
          `Looking forward to hearing from you!\n\n` +
          `Best regards,\n${sender}`
        );
        break;

      case 'intro':
        setSubject(`Introduction: Business Solutions for ${company}`);
        setBody(
          `Dear ${contactName},\n\n` +
          `Thank you for connecting with us. We specialize in providing comprehensive enterprise solutions, supply chain management, and ERP systems tailored to streamline operations for organizations like ${company}.\n\n` +
          `Would you be available for a brief 10-minute introductory call this week?\n\n` +
          `Best regards,\n${sender}`
        );
        break;

      case 'meeting':
        setSubject(`Quick Demo & Platform Overview for ${company}`);
        setBody(
          `Hi ${contactName},\n\n` +
          `Could we schedule a quick 15-minute call or online walkthrough this week to explore how our platform can optimize your team's workflow at ${company}?\n\n` +
          `Please let me know a preferred day and time that works best for you.\n\n` +
          `Best regards,\n${sender}`
        );
        break;

      case 'pricing':
        setSubject(`Commercial Overview & Proposal - ${company}`);
        setBody(
          `Dear ${contactName},\n\n` +
          `As discussed, please find our commercial overview and features tailored for ${company}.\n\n` +
          `Please let us know if you would like to proceed with a customized quotation or have specific requirement updates.\n\n` +
          `Best regards,\n${sender}`
        );
        break;
    }
  };

  const insertGreeting = () => {
    const contactName = lead?.contactPerson || lead?.leadName || 'there';
    setBody(prev => (prev ? `Dear ${contactName},\n\n` + prev : `Dear ${contactName},\n\n`));
  };

  const insertSignoff = () => {
    const sender = user?.full_name || user?.name || user?.username || 'Sales & Marketing Team';
    setBody(prev => (prev ? prev + `\n\nBest regards,\n${sender}` : `Best regards,\n${sender}`));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const selected = files[0];
      // 15MB limit check
      if (selected.size > 15 * 1024 * 1024) {
        toast.error('File size cannot exceed 15MB');
        return;
      }
      setAttachment(selected);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmail.trim()) {
      toast.error('Please enter a recipient email address');
      return;
    }
    if (!subject.trim()) {
      toast.error('Please enter an email subject');
      return;
    }
    if (!body.trim()) {
      toast.error('Please enter the email body');
      return;
    }
    if (!lead?.id) {
      toast.error('Lead reference is missing');
      return;
    }

    setIsSending(true);
    try {
      const currentUserId = user?.id || parseInt(localStorage.getItem('userId') || localStorage.getItem('user_id') || '1', 10);

      let payload: any;
      if (attachment) {
        const formData = new FormData();
        formData.append('MailId', '');
        formData.append('MailSubject', subject.trim());
        formData.append('MailBody', body.trim());
        formData.append('RecevierMailId', toEmail.trim());
        if (ccEmail.trim()) {
          formData.append('cc', ccEmail.trim());
        }
        formData.append('file', attachment);
        formData.append('Lead_Id', String(lead.id));
        formData.append('Created_By', String(currentUserId));
        formData.append('Updated_By', String(currentUserId));
        formData.append('MailSentDate', new Date().toISOString().split('T')[0]);
        formData.append('Created_Date', new Date().toISOString());
        formData.append('Updated_Date', new Date().toISOString());
        payload = formData;
      } else {
        payload = {
          MailId: '',
          MailSubject: subject.trim(),
          MailBody: body.trim(),
          file: null,
          RecevierMailId: toEmail.trim(),
          cc: ccEmail.trim() || undefined,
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
        };
      }

      const res = await leadService.createLeadEmail(payload);

      if (res?.email_sent === false && res?.mail_error) {
        toast.warning(`Email logged to CRM, but SMTP dispatch encountered an issue: ${res.mail_error}`);
      } else {
        toast.success(`Email successfully sent to ${toEmail.trim()}!`);
      }

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err: any) {
      console.error('Failed to send lead email:', err);
      const errMsg = err?.response?.data?.mail_error || err?.response?.data?.Error || err?.message || 'Failed to send email';
      toast.error(errMsg);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-2xl sm:max-w-2xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
        {/* Header Bar */}
        <DialogHeader className="p-5 pb-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                    Compose Email to Lead
                  </DialogTitle>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
                    <User className="h-3 w-3 text-slate-400" />
                    <span>{lead?.leadName || lead?.contactPerson || 'Lead'}</span>
                    {lead?.companyName && lead.companyName !== 'N/A' && (
                      <>
                        <span>•</span>
                        <Building2 className="h-3 w-3 text-slate-400" />
                        <span className="font-semibold text-slate-700 dark:text-slate-300 uppercase">
                          {lead.companyName}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Direct SMTP Gateway</span>
            </div>
          </div>

          {/* Quick Template Selector Chips */}
          <div className="flex items-center gap-1.5 pt-3 flex-wrap">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-amber-500" /> Templates:
            </span>
            <button
              type="button"
              onClick={() => applyTemplate('followup')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer"
            >
              Follow-up
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('intro')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer"
            >
              Introduction
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('meeting')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer"
            >
              Meeting Demo
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('pricing')}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/60 dark:hover:text-blue-400 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-2xs transition-all cursor-pointer"
            >
              Commercial
            </button>
          </div>
        </DialogHeader>

        {/* Form Body with scroll */}
        <form onSubmit={handleSendEmail} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
            {/* Recipient & CC Line */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* To Field */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <AtSign className="h-3.5 w-3.5 text-blue-500" />
                    To (Recipient Email)
                  </Label>
                  <button
                    type="button"
                    onClick={() => setShowCc(!showCc)}
                    className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {showCc ? '- Hide CC' : '+ Add CC'}
                  </button>
                </div>
                <Input
                  type="email"
                  placeholder="lead@company.com"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  className="h-9.5 text-xs bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-xl focus:border-blue-500"
                  required
                />
              </div>

              {/* Subject Field */}
              <div className="space-y-1">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Email Subject
                </Label>
                <Input
                  type="text"
                  placeholder="Enter email subject..."
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-9.5 text-xs bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-xl focus:border-blue-500 font-medium"
                  required
                />
              </div>
            </div>

            {/* Optional CC Field */}
            {showCc && (
              <div className="space-y-1 animate-fade-in">
                <Label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                  Carbon Copy (CC) - comma separated
                </Label>
                <Input
                  type="text"
                  placeholder="colleague@example.com, manager@example.com"
                  value={ccEmail}
                  onChange={(e) => setCcEmail(e.target.value)}
                  className="h-9 text-xs bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-xl"
                />
              </div>
            )}

            {/* Email Body */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Email Message Body
                </Label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={insertGreeting}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    + Greeting
                  </button>
                  <button
                    type="button"
                    onClick={insertSignoff}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    + Sign-off
                  </button>
                </div>
              </div>

              <Textarea
                placeholder="Write your email message here..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={8}
                className="w-full text-xs p-3.5 bg-slate-50/60 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 rounded-xl focus:border-blue-500 font-sans leading-relaxed resize-none"
                required
              />
            </div>

            {/* Attachment preview / picker */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-2.5 text-xs text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 rounded-lg gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                  <span>Attach Document</span>
                </Button>

                {attachment && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs">
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate max-w-[180px] font-medium">{attachment.name}</span>
                    <span className="text-[10px] opacity-75">
                      ({(attachment.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachment(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="ml-1 text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                <span className="hidden sm:inline">Logged in Lead Activities</span>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 px-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Dispatches directly via CRM email server
            </p>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSending}
                className="h-9 px-4 text-xs font-semibold rounded-xl border-slate-200 dark:border-slate-800"
              >
                Cancel
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isSending || !toEmail.trim() || !subject.trim() || !body.trim()}
                className="h-9 px-4 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Sending Email...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Email</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
