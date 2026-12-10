import React, { useState, useEffect } from 'react';
import { Mail, X, Plus, Paperclip, Send, ArrowLeft, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { mailService } from '@/services/mailService';
import { useStore } from '@/store/useStore';

interface EmailShipmentModalProps {
  open: boolean;
  onClose: () => void;
  shipmentData?: any;
}

export function EmailShipmentModal({ open, onClose, shipmentData }: EmailShipmentModalProps) {
  const { primaryColor } = useStore();
  const [toEmails, setToEmails] = useState<string[]>(['info@mailadress.de']);
  const [ccEmails, setCcEmails] = useState<string[]>(['info@mailadress.de']);
  const [toInput, setToInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const [subject, setSubject] = useState('Shipment Details');
  const [content, setContent] = useState('Dear Customer, your shipment details are attached below.');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [configId, setConfigId] = useState<number>(1);

  useEffect(() => {
    if (open && shipmentData) {
      const custEmail = shipmentData.email || shipmentData.customerEmail || shipmentData.customer_email || 'info@mailadress.de';
      setToEmails([custEmail]);
      const code = shipmentData.shipmentCode || shipmentData.shipmentNo || shipmentData.id || 'Shipment';
      const orderCode = shipmentData.orderCode || shipmentData.order_code || '';
      const scheduleCode = shipmentData.scheduleCode || shipmentData.schedule_code || '';
      const transporter = shipmentData.transporterName || shipmentData.transporter || '';
      
      setSubject(`Shipment Details - ${code}`);
      
      let defaultBody = `Dear Customer,\n\nPlease find attached the shipment details for ${code}.`;
      if (orderCode || scheduleCode || transporter) {
        defaultBody += `\n\nOrder Code: ${orderCode || 'N/A'}`;
        defaultBody += `\nSchedule Code: ${scheduleCode || 'N/A'}`;
        defaultBody += `\nTransporter: ${transporter || 'N/A'}`;
      }
      defaultBody += `\n\nThank you for doing business with us.`;
      
      setContent(defaultBody);
    }
  }, [open, shipmentData]);

  useEffect(() => {
    if (open) {
      mailService.getConfigurations().then(configs => {
        if (configs && configs.length > 0 && configs[0].id) {
          setConfigId(configs[0].id);
        }
      }).catch(err => {
        console.error("Failed to load email configurations", err);
      });
    }
  }, [open]);

  const handleAddEmail = (type: 'to' | 'cc', email: string) => {
    const trimmed = email.trim();
    if (!trimmed) return;
    if (type === 'to') {
      if (!toEmails.includes(trimmed)) setToEmails([...toEmails, trimmed]);
      setToInput('');
    } else {
      if (!ccEmails.includes(trimmed)) setCcEmails([...ccEmails, trimmed]);
      setCcInput('');
    }
  };

  const handleRemoveEmail = (type: 'to' | 'cc', email: string) => {
    if (type === 'to') {
      setToEmails(toEmails.filter(e => e !== email));
    } else {
      setCcEmails(ccEmails.filter(e => e !== email));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setAttachments(prev => [...prev, ...newFiles]);
    }
  };

  const handleRemoveFile = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    if (toEmails.length === 0 && !toInput.trim()) {
      toast.error('Please enter at least one recipient email address.');
      return;
    }

    const finalTo = [...toEmails];
    if (toInput.trim() && !finalTo.includes(toInput.trim())) {
      finalTo.push(toInput.trim());
    }

    const finalCc = [...ccEmails];
    if (ccInput.trim() && !finalCc.includes(ccInput.trim())) {
      finalCc.push(ccInput.trim());
    }

    setIsSending(true);
    try {
      const payload = {
        email_configuration_id: configId,
        to_email: finalTo,
        cc_email: finalCc.length > 0 ? finalCc : undefined,
        bcc_email: [],
        subject: subject,
        body: content,
        html_body: `<p>${content.replace(/\n/g, '<br/>')}</p>`
      };

      await mailService.sendEmail(payload, attachments);
      toast.success('Shipment details email sent successfully!');
      onClose();
    } catch (error: any) {
      console.error("Failed to send email", error);
      toast.error(error.message || 'Failed to send email');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-2xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden shadow-2xl rounded-xl">
        {/* Header */}
        <DialogHeader className="bg-slate-50 dark:bg-slate-800/60 py-4 px-6 border-b border-slate-200 dark:border-slate-700/60 flex flex-row items-center justify-between">
          <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Truck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Shipment Summary
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4 text-left">
          {/* To Field */}
          <div className="grid grid-cols-12 items-center gap-4">
            <Label className="col-span-2 text-sm font-semibold text-slate-600 dark:text-slate-400 text-right">
              To:
            </Label>
            <div className="col-span-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex flex-wrap items-center gap-1.5 min-h-[42px] focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
              {toEmails.map(email => (
                <span key={email} className="inline-flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold px-2.5 py-1 rounded-md">
                  {email}
                  <button type="button" onClick={() => handleRemoveEmail('to', email)} className="hover:text-red-500 transition-colors">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                type="email"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
                    e.preventDefault();
                    handleAddEmail('to', toInput);
                  }
                }}
                onBlur={() => handleAddEmail('to', toInput)}
                placeholder={toEmails.length === 0 ? "Type email and press enter" : ""}
                className="flex-1 bg-transparent border-0 outline-none text-xs text-slate-800 dark:text-slate-200 min-w-[140px]"
              />
            </div>
          </div>

          {/* Cc Field */}
          <div className="grid grid-cols-12 items-center gap-4">
            <Label className="col-span-2 text-sm font-semibold text-slate-600 dark:text-slate-400 text-right">
              Cc:
            </Label>
            <div className="col-span-10 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex flex-wrap items-center gap-1.5 min-h-[42px] focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
              {ccEmails.map(email => (
                <span key={email} className="inline-flex items-center gap-1.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold px-2.5 py-1 rounded-md">
                  {email}
                  <button type="button" onClick={() => handleRemoveEmail('cc', email)} className="hover:text-red-500 transition-colors">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <input
                type="email"
                value={ccInput}
                onChange={(e) => setCcInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || e.key === ',') {
                    e.preventDefault();
                    handleAddEmail('cc', ccInput);
                  }
                }}
                onBlur={() => handleAddEmail('cc', ccInput)}
                placeholder={ccEmails.length === 0 ? "Type email and press enter" : ""}
                className="flex-1 bg-transparent border-0 outline-none text-xs text-slate-800 dark:text-slate-200 min-w-[140px]"
              />
            </div>
          </div>

          {/* Subject Field */}
          <div className="grid grid-cols-12 items-center gap-4">
            <Label className="col-span-2 text-sm font-semibold text-slate-600 dark:text-slate-400 text-right">
              Subject:
            </Label>
            <div className="col-span-10">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs h-10 text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Content Field */}
          <div className="grid grid-cols-12 items-start gap-4">
            <Label className="col-span-2 text-sm font-semibold text-slate-600 dark:text-slate-400 text-right pt-2.5">
              Content:
            </Label>
            <div className="col-span-10 space-y-2">
              {/* Attachments Display Area */}
              {attachments.length > 0 && (
                <div className="space-y-1.5 mb-2">
                  {attachments.map((file, i) => (
                    <div key={i} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300">
                      <Paperclip className="h-3.5 w-3.5 text-indigo-500" />
                      <span className="truncate flex-1 font-mono text-[11px]">{file.name}</span>
                      <button type="button" onClick={() => handleRemoveFile(i)} className="text-slate-400 hover:text-red-500 transition-colors">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <Textarea
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs resize-none text-slate-800 dark:text-slate-200"
              />

              {/* Add Attachment Button */}
              <div className="flex justify-end">
                <label className="cursor-pointer inline-flex items-center gap-1.5 border border-indigo-200 dark:border-indigo-800 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors shadow-sm">
                  <Paperclip className="h-3.5 w-3.5" /> + Attachment...
                  <input type="file" multiple onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* Action Buttons matching standard product design */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs h-9 px-5 gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </Button>
            <Button
              type="button"
              onClick={handleSend}
              disabled={isSending}
              style={{ backgroundColor: primaryColor }}
              className="bg-primary hover:bg-primary/90 text-white font-semibold text-xs h-9 px-6 gap-2 shadow-sm"
            >
              {isSending ? (
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Send Message
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
