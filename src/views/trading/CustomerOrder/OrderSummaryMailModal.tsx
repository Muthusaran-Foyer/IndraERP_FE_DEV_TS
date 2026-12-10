import React, { useState, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Mail, Paperclip, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { mailService } from '@/services/mailService';

interface OrderSummaryMailModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any;
  primaryColor?: string;
}

function EmailInputField({
  label,
  emails,
  setEmails,
  input,
  setInput,
  placeholder,
  primaryColor
}: {
  label: string;
  emails: string[];
  setEmails: React.Dispatch<React.SetStateAction<string[]>>;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  placeholder?: string;
  primaryColor?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const commitEmails = (text: string) => {
    if (!text || !text.trim()) return;
    const rawList = text.split(/[,;\s\n]+/);
    const validList = rawList
      .map(e => e.trim())
      .filter(e => e.length > 0 && !emails.includes(e));

    if (validList.length > 0) {
      setEmails(prev => {
        const combined = [...prev];
        validList.forEach(item => {
          if (!combined.includes(item)) {
            combined.push(item);
          }
        });
        return combined;
      });
    }
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ';' || e.key === 'Tab') {
      if (input.trim()) {
        e.preventDefault();
        commitEmails(input);
      }
    } else if (e.key === 'Backspace' && !input && emails.length > 0) {
      e.preventDefault();
      setEmails(prev => prev.slice(0, -1));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.includes(',') || val.includes(';') || val.includes('\n')) {
      commitEmails(val);
    } else {
      setInput(val);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasteText = e.clipboardData.getData('text');
    if (pasteText && (pasteText.includes(',') || pasteText.includes(';') || pasteText.includes(' ') || pasteText.includes('\n'))) {
      e.preventDefault();
      commitEmails(pasteText);
    }
  };

  const removeEmail = (emailToRemove: string) => {
    setEmails(prev => prev.filter(e => e !== emailToRemove));
  };

  const editEmail = (emailToEdit: string) => {
    if (input.trim()) {
      commitEmails(input);
    }
    removeEmail(emailToEdit);
    setInput(emailToEdit);
    inputRef.current?.focus();
  };

  return (
    <div className="grid grid-cols-[80px_1fr] items-start gap-4">
      <label className="text-sm font-medium text-slate-500 text-right pt-2.5">
        {label}:
      </label>
      <div className="space-y-1">
        <div
          onClick={() => inputRef.current?.focus()}
          className="flex flex-wrap gap-1.5 items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 rounded-md min-h-[42px] focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all cursor-text shadow-sm"
        >
          {emails.map(email => (
            <span
              key={email}
              className="inline-flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-medium px-2.5 py-1 rounded-md transition-colors"
              title="Click to edit or remove"
            >
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  editEmail(email);
                }}
                className="cursor-pointer hover:underline"
              >
                {email}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeEmail(email);
                }}
                className="text-blue-400 hover:text-rose-500 transition-colors ml-0.5"
                title="Remove"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ))}
          <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onBlur={() => commitEmails(input)}
              placeholder={emails.length === 0 ? (placeholder || "Enter email address...") : "Add more emails..."}
              className="border-0 shadow-none bg-transparent outline-none flex-1 text-xs text-slate-800 dark:text-slate-200 h-7 px-1 min-w-[120px]"
            />
            {input.trim() && (
              <Button
                type="button"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  commitEmails(input);
                }}
                className="h-6 px-2 text-[11px] font-semibold rounded text-white shrink-0"
                style={{ backgroundColor: primaryColor || '#10b981' }}
              >
                + Add
              </Button>
            )}
          </div>
        </div>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 pl-0.5">
          Type or paste email(s). Commits on comma, enter, space, or clicking away.
        </p>
      </div>
    </div>
  );
}

export function OrderSummaryMailModal({ isOpen, onClose, order, primaryColor = '#10b981' }: OrderSummaryMailModalProps) {
  const [toEmails, setToEmails] = useState<string[]>([]);
  const [toInput, setToInput] = useState('');

  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState('');

  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');

  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const orderId = order?.orderCode || order?.id || '';
  const filePath = ``;

  React.useEffect(() => {
    if (isOpen && order) {
      // Extract emails
      const raw = order._rawData || {};
      const cust = raw.so_cutomer_id;
      const sp = raw.so_sales_person_id;

      let customerEmail = '';
      if (cust && typeof cust === 'object') {
        customerEmail = cust.com_email || cust.email || cust.company_email || '';
      }

      let salesEmail = '';
      if (sp && typeof sp === 'object') {
        // Exclude username to avoid getting a name instead of an email
        salesEmail = sp.email || sp.user_email || '';
      }

      const code = order.orderCode || order.id || 'Order';
      const custName = order.customerName || 'Customer';

      setToEmails(customerEmail ? [customerEmail] : []);
      setCcEmails(salesEmail ? [salesEmail] : []);
      setSubject(`Order Summary - ${code}`);
      setContent(`Dear ${custName},\n\nPlease find the attached order summary for ${code}.`);
      setAttachments([]);
      setToInput('');
      setCcInput('');
    }
  }, [isOpen, order]);

  const sendMailMutation = useMutation({
    mutationFn: async (vars: { to: string[]; cc: string[] }) => {
      const raw = order?._rawData || {};
      const items = raw.agen_trad_po_idFROMTblMasterOrderTrading || [];
      
      const code = order?.orderCode || order?.id || 'ORD0010066';
      const custName = order?.customerName || 'Baumeister Textilvertrieb GmbH';
      const suppName = order?.supplierName || 'AAA LEAD -- C&A Wölte GmbH & Co. KG';
      const salesRep = order?.salesPerson || 'Abdul';
      const ordDate = order?.orderDate ? order.orderDate.split('-').reverse().join('-') : '07-08-2026';
      const poDate = order?.customerPoDate ? order.customerPoDate.split('-').reverse().join('-') : '07-08-2026';

      const itemsList = Array.isArray(items) ? items.map((item: any, i: number) => {
        const pName = typeof item.product_id === 'object' ? (item.product_id?.p_name || item.product_id?.name || item.product_id?.p_description || item.product_id?.p_code) : (item.product_id || item.productName || item.product_name || '-');
        const rawQty = item.quantity ?? item.qty ?? 0;
        const qtyVal = Number(rawQty).toFixed(2);
        const uomVal = item.uom || (typeof item.product_id === 'object' ? (item.product_id?.p_uom?.name || item.product_id?.p_uom?.uom_name) : null) || '-';
        const rawPrice = item.price ?? item.unit_price ?? item.rate ?? 0;
        const priceVal = Number(rawPrice).toFixed(4);
        return { sNo: i + 1, pName, qtyVal, uomVal, priceVal };
      }) : [];

      const htmlBody = `
        <div style="font-family: Arial, Helvetica, sans-serif; max-width: 650px; margin: 0 auto; color: #1e293b; border: 1px solid #cbd5e1; border-radius: 8px; padding: 24px; background-color: #ffffff; box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
          <p style="font-size: 14px; color: #1e293b; margin-top: 0; line-height: 1.6;">
            Dear <strong>${custName}</strong>,
          </p>
          <p style="font-size: 14px; color: #334155; line-height: 1.6; margin-bottom: 20px;">
            Please find the attached order summary for <strong>${code}</strong>.
          </p>

          <div style="margin: 20px 0; padding: 16px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
            <h3 style="margin-top: 0; margin-bottom: 12px; color: #0f172a; font-size: 15px; font-weight: 700;">Order Records</h3>
            <table border="0" cellpadding="4" cellspacing="0" style="width: 100%; font-size: 13px; color: #334155; text-align: left; border-collapse: collapse;">
              <tr>
                <td style="width: 140px; font-weight: 600; color: #475569; padding: 4px 0;">Customer Name:</td>
                <td style="font-weight: 600; color: #0f172a; padding: 4px 0;">${custName}</td>
              </tr>
              <tr>
                <td style="font-weight: 600; color: #475569; padding: 4px 0;">Supplier Name:</td>
                <td style="font-weight: 600; color: #0f172a; padding: 4px 0;">${suppName}</td>
              </tr>
              <tr>
                <td style="font-weight: 600; color: #475569; padding: 4px 0;">Sales Person:</td>
                <td style="font-weight: 600; color: #0f172a; padding: 4px 0;">${salesRep}</td>
              </tr>
              <tr>
                <td style="font-weight: 600; color: #475569; padding: 4px 0;">Order Date:</td>
                <td style="font-weight: 600; color: #0f172a; padding: 4px 0;">${ordDate}</td>
              </tr>
              <tr>
                <td style="font-weight: 600; color: #475569; padding: 4px 0;">Customer PO Date:</td>
                <td style="font-weight: 600; color: #0f172a; padding: 4px 0;">${poDate}</td>
              </tr>
            </table>
          </div>

          <table border="1" cellpadding="8" cellspacing="0" style="border-collapse: collapse; width: 100%; text-align: left; font-size: 13px; border: 1px solid #cbd5e1; margin-top: 20px;">
            <thead>
              <tr style="background-color: #f1f5f9; color: #0f172a;">
                <th style="border: 1px solid #cbd5e1; padding: 8px 10px; width: 50px; text-align: center;">S.No</th>
                <th style="border: 1px solid #cbd5e1; padding: 8px 10px;">Item</th>
                <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; width: 70px;">Qty</th>
                <th style="border: 1px solid #cbd5e1; padding: 8px 10px; width: 60px;">UOM</th>
                <th style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; width: 90px;">Price</th>
              </tr>
            </thead>
            <tbody>
              ${itemsList.length > 0 ? itemsList.map(item => `
                <tr>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: center; font-weight: 500;">${item.sNo}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 600; color: #1e293b;">${item.pName}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; font-weight: 600; font-family: monospace;">${item.qtyVal}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; font-weight: 500;">${item.uomVal}</td>
                  <td style="border: 1px solid #cbd5e1; padding: 8px 10px; text-align: right; font-weight: 600; font-family: monospace;">${item.priceVal}</td>
                </tr>
              `).join('') : `
                <tr>
                  <td colSpan="5" style="border: 1px solid #cbd5e1; padding: 12px; text-align: center; color: #64748b; font-style: italic;">No product items found for this record</td>
                </tr>
              `}
            </tbody>
          </table>

          <p style="margin-top: 24px; margin-bottom: 0; font-size: 13px; color: #64748b;">
            Best regards,<br/>
            <strong style="color: #1e293b;">Sales & Purchasing Department</strong>
          </p>
        </div>
      `;

      const payload = {
        email_configuration_id: 2,
        to_email: vars.to,
        cc_email: vars.cc,
        subject,
        body: content,
        html_body: htmlBody,
      };
      return await mailService.sendEmail(payload, attachments);
    },
    onSuccess: () => {
      toast.success(`Order summary mail for ${orderId} sent successfully!`);
      setAttachments([]);
      onClose();
    },
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to send mail');
    }
  });

  const handleSend = () => {
    // Commit any uncommitted text from toInput and ccInput
    const finalTo = [...toEmails];
    if (toInput.trim()) {
      const extraTo = toInput
        .split(/[,;\s\n]+/)
        .map(e => e.trim())
        .filter(e => e && !finalTo.includes(e));
      finalTo.push(...extraTo);
      setToEmails(finalTo);
      setToInput('');
    }

    const finalCc = [...ccEmails];
    if (ccInput.trim()) {
      const extraCc = ccInput
        .split(/[,;\s\n]+/)
        .map(e => e.trim())
        .filter(e => e && !finalCc.includes(e));
      finalCc.push(...extraCc);
      setCcEmails(finalCc);
      setCcInput('');
    }

    if (finalTo.length === 0) {
      toast.error('Please enter at least one recipient email address in "To" field');
      return;
    }

    sendMailMutation.mutate({ to: finalTo, cc: finalCc });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments(prev => [...prev, ...Array.from(e.target.files as FileList)]);
    }
    // Reset input value so same file can be selected again if removed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] bg-slate-50 dark:bg-slate-900 border-none shadow-2xl overflow-hidden p-0">
        <DialogHeader className="bg-slate-700 p-4 border-b border-slate-600">
          <DialogTitle className="text-white text-xl text-center font-normal flex items-center justify-center gap-2">
            Order Summary
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <EmailInputField
            label="To"
            emails={toEmails}
            setEmails={setToEmails}
            input={toInput}
            setInput={setToInput}
            placeholder="Type or paste recipient email(s)..."
            primaryColor={primaryColor}
          />

          <EmailInputField
            label="Cc"
            emails={ccEmails}
            setEmails={setCcEmails}
            input={ccInput}
            setInput={setCcInput}
            placeholder="Type or paste CC email(s)..."
            primaryColor={primaryColor}
          />

          <div className="grid grid-cols-[80px_1fr] items-center gap-4">
            <label className="text-sm text-slate-500 text-right">Subject:</label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="bg-white border-slate-200 dark:bg-slate-800 dark:border-slate-700"
            />
          </div>

          <div className="grid grid-cols-[80px_1fr] items-start gap-4">
            <label className="text-sm text-slate-500 text-right pt-2">Content:</label>
            <div className="space-y-2">
              {filePath && (
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-2 rounded text-sm text-slate-600 dark:text-slate-400">
                  <Paperclip className="w-4 h-4 shrink-0" />
                  <span className="truncate">{filePath}</span>
                </div>
              )}

              {attachments.map((file, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-2 rounded text-sm text-slate-600 dark:text-slate-400">
                  <Paperclip className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1">{file.name}</span>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-rose-500" onClick={() => removeAttachment(idx)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <Textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                className="bg-white border-slate-200 dark:bg-slate-800 dark:border-slate-700 resize-none"
              />
              <div className="flex justify-end">
                <input
                  type="file"
                  multiple
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                />
                <Button
                  type="button"
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white gap-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <span className="text-lg leading-none">+</span> Attachment...
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex gap-3">
          <Button
            onClick={handleSend}
            disabled={sendMailMutation.isPending}
            className="bg-[#1eb69b] hover:bg-[#189982] text-white gap-2 px-6"
          >
            {sendMailMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
            {sendMailMutation.isPending ? 'Sending...' : 'Send Message'}
          </Button>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={sendMailMutation.isPending}
            className="bg-[#56bfe5] hover:bg-[#4aa5c7] text-white border-none px-6"
          >
            Back
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
