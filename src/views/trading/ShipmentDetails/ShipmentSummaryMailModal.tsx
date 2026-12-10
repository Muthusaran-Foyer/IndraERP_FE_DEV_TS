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
import { productCatalogService } from '@/services/config/productCatalogService';

interface ShipmentSummaryMailModalProps {
  isOpen: boolean;
  onClose: () => void;
  shipment: any;
  primaryColor?: string;
}

export function ShipmentSummaryMailModal({ isOpen, onClose, shipment, primaryColor = '#10b981' }: ShipmentSummaryMailModalProps) {
  const [toEmails, setToEmails] = useState<string[]>([]);
  const [toInput, setToInput] = useState('');

  const [ccEmails, setCcEmails] = useState<string[]>([]);
  const [ccInput, setCcInput] = useState('');

  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');

  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const shipmentId = shipment?.s_code || shipment?.id || '';
  const filePath = ``;

  React.useEffect(() => {
    if (isOpen && shipment) {
      // Extract emails
      const raw = shipment._rawData || shipment;
      const cust = raw.s_cust_sup;

      let customerEmail = '';
      if (cust && typeof cust === 'object') {
        customerEmail = cust.com_email || cust.email || cust.company_email || '';
      }

      const code = shipment.s_code || shipment.id || 'Shipment';
      const custName = cust?.com_name || cust?.name || 'Customer';

      setToEmails(customerEmail ? [customerEmail] : []);
      setCcEmails([]);
      setSubject(`Shipment Summary - ${code}`);
      setContent(`Dear ${custName},\n\nPlease find the attached shipment summary for ${code}.`);
      setAttachments([]);
      setToInput('');
      setCcInput('');
    }
  }, [isOpen, shipment]);

  const sendMailMutation = useMutation({
    mutationFn: async () => {
      const raw = shipment?._rawData || shipment;
      const items = raw.TblShipmentDetailsTrading || raw.SD_SIDinTblShipmentDetailsTrading || raw.shipment_details || [];
      
      const enrichedItems = await Promise.all(items.map(async (item: any) => {
        try {
          const prodId = typeof item.sd_product_id === 'object' ? item.sd_product_id?.id || item.sd_product_id?.product_id : item.sd_product_id;
          if (prodId) {
            const res = await productCatalogService.getProductById(prodId);
            const pData = Array.isArray(res?.data) ? res.data[0] : (res?.data || res || {});
            return { ...item, _productData: pData };
          }
        } catch(e) {
          console.error("Failed to fetch product data for item", e);
        }
        return item;
      }));

      let itemTableHtml = '';
      if (enrichedItems.length > 0) {
        itemTableHtml = `
          <br/><br/>
          <table border="1" cellpadding="8" cellspacing="0" style="border-collapse: collapse; width: 100%; text-align: left; font-family: sans-serif; font-size: 14px;">
            <thead>
              <tr style="background-color: #f8fafc; color: #334155;">
                <th style="border: 1px solid #e2e8f0;">S.No</th>
                <th style="border: 1px solid #e2e8f0;">Item</th>
                <th style="border: 1px solid #e2e8f0;">Qty</th>
                <th style="border: 1px solid #e2e8f0;">UOM</th>
                <th style="border: 1px solid #e2e8f0;">Price</th>
              </tr>
            </thead>
            <tbody>
              ${enrichedItems.map((item: any, i: number) => {
                const pData = item._productData || {};
                const pName = pData.product_name || pData.p_name || pData.name || item.sd_product_id?.p_name || item.sd_product_id?.name || item.sd_product_id_details?.p_name || 'Item';
                const qty = item.sd_quantity || item.quantity || 0;
                const uom = pData.uom || pData.unit || pData.p_uom?.uom_name || item.sd_uom?.name || item.sd_uom || 'PCS';
                const price = item.sd_rate || item.price || pData.price || pData.rate || 0;

                return `
                  <tr>
                    <td style="border: 1px solid #e2e8f0;">${i + 1}</td>
                    <td style="border: 1px solid #e2e8f0;">${pName}</td>
                    <td style="border: 1px solid #e2e8f0;">${parseFloat(String(qty))}</td>
                    <td style="border: 1px solid #e2e8f0;">${uom}</td>
                    <td style="border: 1px solid #e2e8f0;">${parseFloat(String(price))}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        `;
      }

      const custName = typeof raw.s_cust_sup === 'object' ? (raw.s_cust_sup?.com_name || raw.s_cust_sup?.name || '-') : '-';
      const orderCode = typeof raw.s_order_id === 'object' ? (raw.s_order_id?.so_code || raw.s_order_id?.id || '-') : '-';
      const destPort = raw.s_arrival_port || '-';
      const sourcePort = raw.s_departure_port || '-';

      let orderDetailsHtml = `
        <div style="font-family: sans-serif; font-size: 14px; color: #334155; margin: 20px 0; padding: 15px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
          <h3 style="margin-top: 0; margin-bottom: 15px; color: #0f172a; font-size: 16px;">Shipment Records</h3>
          <table border="0" cellpadding="4" cellspacing="0" style="width: 100%; font-size: 14px; text-align: left;">
            <tr><th style="width: 140px; color: #475569;">Customer Name:</th><td style="font-weight: 500;">${custName}</td></tr>
            <tr><th style="color: #475569;">Order Code:</th><td style="font-weight: 500;">${orderCode}</td></tr>
            <tr><th style="color: #475569;">Departure Port:</th><td style="font-weight: 500;">${sourcePort}</td></tr>
            <tr><th style="color: #475569;">Arrival Port:</th><td style="font-weight: 500;">${destPort}</td></tr>
          </table>
        </div>
      `;

      const payload = {
        email_configuration_id: 2,
        to_email: toEmails,
        cc_email: ccEmails,
        subject,
        body: content,
        html_body: `<div style="font-family: sans-serif; font-size: 14px; color: #334155;">${content.replace(/\n/g, '<br/>')}</div>${orderDetailsHtml}${itemTableHtml}`,
      };
      return await mailService.sendEmail(payload, attachments);
    },
    onSuccess: () => {
      toast.success(`Shipment summary mail for ${shipmentId} sent successfully!`);
      setAttachments([]);
      onClose();
    },
    onError: (error: any) => {
      toast.error(error?.message || 'Failed to send mail');
    }
  });

  const handleSend = () => {
    if (toEmails.length === 0) {
      toast.error('Please add at least one recipient');
      return;
    }
    sendMailMutation.mutate();
  };

  const handleAddEmail = (
    e: React.KeyboardEvent<HTMLInputElement>,
    emails: string[],
    setEmails: React.Dispatch<React.SetStateAction<string[]>>,
    input: string,
    setInput: React.Dispatch<React.SetStateAction<string>>
  ) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      if (!emails.includes(input.trim())) {
        setEmails([...emails, input.trim()]);
      }
      setInput('');
    }
  };

  const removeEmail = (
    emailToRemove: string,
    emails: string[],
    setEmails: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setEmails(emails.filter(e => e !== emailToRemove));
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
            Shipment Summary
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-[80px_1fr] items-center gap-4">
            <label className="text-sm text-slate-500 text-right">To:</label>
            <div className="flex flex-wrap gap-2 items-center bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 p-1.5 rounded-md focus-within:ring-1 focus-within:ring-slate-300">
              {toEmails.map(email => (
                <div key={email} className="bg-blue-600 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                  {email}
                  <X className="w-3 h-3 cursor-pointer hover:text-blue-200" onClick={() => removeEmail(email, toEmails, setToEmails)} />
                </div>
              ))}
              <Input
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                onKeyDown={(e) => handleAddEmail(e, toEmails, setToEmails, toInput, setToInput)}
                placeholder={toEmails.length === 0 ? "Add email and press Enter" : ""}
                className="border-0 shadow-none bg-transparent focus-visible:ring-0 flex-1 min-w-[150px] h-7 px-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-[80px_1fr] items-center gap-4">
            <label className="text-sm text-slate-500 text-right">Cc:</label>
            <div className="flex flex-wrap gap-2 items-center bg-white border border-slate-200 dark:bg-slate-800 dark:border-slate-700 p-1.5 rounded-md focus-within:ring-1 focus-within:ring-slate-300">
              {ccEmails.map(email => (
                <div key={email} className="bg-blue-600 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
                  {email}
                  <X className="w-3 h-3 cursor-pointer hover:text-blue-200" onClick={() => removeEmail(email, ccEmails, setCcEmails)} />
                </div>
              ))}
              <Input
                value={ccInput}
                onChange={(e) => setCcInput(e.target.value)}
                onKeyDown={(e) => handleAddEmail(e, ccEmails, setCcEmails, ccInput, setCcInput)}
                placeholder={ccEmails.length === 0 ? "Add email and press Enter" : ""}
                className="border-0 shadow-none bg-transparent focus-visible:ring-0 flex-1 min-w-[150px] h-7 px-1"
              />
            </div>
          </div>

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
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-2 rounded text-sm text-slate-600 dark:text-slate-400">
                <Paperclip className="w-4 h-4 shrink-0" />
                <span className="truncate">{filePath}</span>
              </div>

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
