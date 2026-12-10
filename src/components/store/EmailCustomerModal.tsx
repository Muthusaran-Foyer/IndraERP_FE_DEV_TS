import React, { useState, useEffect } from 'react';
import { Mail, X, Plus, Paperclip, Send, ArrowLeft, FileText } from 'lucide-react';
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
import { storeEnquiryService, storeCustomerOfferService, storeOrderService } from '@/services/store/storeServices';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore } from '@/store/useStore';

interface EmailCustomerModalProps {
  open: boolean;
  onClose: () => void;
  orderData?: any;
  sourceType?: 'enquiry' | 'offer' | 'order';
}

export function EmailCustomerModal({ open, onClose, orderData, sourceType }: EmailCustomerModalProps) {
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [toEmails, setToEmails] = useState<string[]>(['info@mailadress.de']);
  const [ccEmails, setCcEmails] = useState<string[]>(['info@mailadress.de']);
  const [toInput, setToInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [configId, setConfigId] = useState<number>(1);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const raw = orderData?._rawData || orderData || {};
  const isCustomerOffer = sourceType === 'offer' || Boolean(orderData?.q_code || orderData?.quotationCode || raw?.q_code || orderData?.sourceType === 'CUSTOMER_OFFER');
  const isEnquiry = sourceType === 'enquiry' || (!isCustomerOffer && Boolean(orderData?.enquiryCode || orderData?.e_code || raw?.e_code || orderData?.sourceType === 'ENQUIRY' || orderData?.TblEnquiryheaderindetailsStore || raw?.TblEnquiryheaderindetailsStore));

  const { data: detailedEnquiry } = useQuery({
    queryKey: ['storeEnquiryDetailForEmail', orderData?.id],
    queryFn: () => storeEnquiryService.getById(String(orderData?.id)),
    enabled: Boolean(open && orderData?.id && isEnquiry)
  });

  useEffect(() => {
    if (open && orderData) {
      const rawData = orderData?._rawData || orderData || {};
      const custEmail = orderData.email || orderData.customer_email || orderData.customerEmail || rawData.email || rawData.customer_email || rawData.q_customer_id?.com_email || rawData.e_customer_id?.com_email || 'info@mailadress.de';
      setToEmails(custEmail ? [custEmail] : ['info@mailadress.de']);
      
      const code = orderData.enquiryCode || orderData.e_code || rawData.e_code || orderData.orderCode || orderData.so_code || orderData.q_code || rawData.q_code || orderData.id || '';
      const custName = orderData.customerName || orderData.customer || rawData.customerName || rawData.q_customer_id?.com_name || rawData.e_customer_id?.com_name || rawData.e_customer_id?.com_displayname || 'Customer';

      if (isEnquiry) {
        setSubject(`Enquiry Created - ${code}`);
        setContent(`Dear ${custName},\n\nPlease find the attached enquiry summary for "${code}".`);
      } else if (isCustomerOffer) {
        setSubject(`Quotation Summary - ${code}`);
        setContent(`Dear ${custName},\n\nPlease find the attached quotation summary for "${code}".`);
      } else {
        setSubject(`Order Summary - ${code}`);
        setContent(`Dear ${custName},\n\nPlease find the attached order summary for "${code}".`);
      }
    }
  }, [open, orderData, isEnquiry, isCustomerOffer]);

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
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      setAttachments(prev => [...prev, ...newFiles]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      e.target.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    setAttachments([]);
    onClose();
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
      const detailedRecord = (detailedEnquiry as any)?.data || detailedEnquiry || {};
      const raw = (detailedRecord?._rawData || detailedRecord?.id)
        ? { ...orderData, ...detailedRecord }
        : (orderData?._rawData || orderData || {});
      const code = orderData?.enquiryCode || orderData?.e_code || raw.e_code || orderData?.orderCode || orderData?.so_code || orderData?.q_code || raw.q_code || orderData?.id || '';
      const customerName = orderData?.customerName || orderData?.customer || raw.customerName || raw.q_customer_id?.com_name || raw.q_customer_id?.com_displayname || raw.e_customer_id?.com_name || raw.e_customer_id?.com_displayname || raw.customer_id?.com_name || raw.so_cutomer_id?.com_name || 'Customer';
      const supplierName = orderData?.supplierName || orderData?.supplier || raw.q_supplier_id?.com_name || raw.q_supplier_id?.com_displayname || raw.supplier_id?.com_name || raw.so_supplier_id?.com_name || '';
      const salesPerson = orderData?.salesPerson || raw.salesPerson || orderData?.q_sales_person || raw.sales_person_id?.user_name || raw.sales_person_id?.display_name || (typeof raw.e_sales_person === 'object' ? (raw.e_sales_person?.display_name || raw.e_sales_person?.username || raw.e_sales_person?.first_name || raw.e_sales_person?.name) : null) || raw.sales_person || raw.created_by_name || 'Store Supervisor';
      const contactPerson = orderData?.contactPerson || raw.contactPerson || (typeof raw.e_contact_id === 'object' ? (raw.e_contact_id?.display_name || `${raw.e_contact_id?.first_name || ''} ${raw.e_contact_id?.last_name || ''}`.trim()) : '') || '';

      const formatDate = (d: any) => {
        if (!d || d === '-') {
          const now = new Date();
          const dd = String(now.getDate()).padStart(2, '0');
          const mm = String(now.getMonth() + 1).padStart(2, '0');
          const yyyy = now.getFullYear();
          return `${dd}-${mm}-${yyyy}`;
        }
        if (typeof d === 'string') {
          if (d.includes('T')) {
            const datePart = d.split('T')[0];
            const parts = datePart.split('-');
            if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
          }
          if (d.includes('-')) {
            const parts = d.split('-');
            if (parts[0].length === 4) return `${parts[2]}-${parts[1]}-${parts[0]}`;
            return d;
          }
        }
        if (d instanceof Date && !isNaN(d.getTime())) {
          const dd = String(d.getDate()).padStart(2, '0');
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const yyyy = d.getFullYear();
          return `${dd}-${mm}-${yyyy}`;
        }
        return String(d);
      };

      const enquiryDate = formatDate(orderData?.enquiryDate || raw.enquiryDate || raw.e_date || orderData?.e_date || raw.created_date || orderData?.created_date);
      const orderDate = formatDate(orderData?.orderDate || raw.order_date || raw.q_date || raw.date);
      const customerPoDate = formatDate(orderData?.customerPoDate || raw.customer_po_date || raw.q_po_date || raw.po_date);

      // Extract items list
      const rawItems = detailedRecord.TblEnquiryheaderindetailsStore ||
        detailedRecord.items ||
        detailedRecord.details ||
        raw.TblEnquiryheaderindetailsStore ||
        orderData?.TblEnquiryheaderindetailsStore ||
        orderData?.TblQuotationheaderinQuotationdetailsStore ||
        raw.TblQuotationheaderinQuotationdetailsStore ||
        raw.agen_trad_po_idFROMTblMasterOrderTrading ||
        orderData?.items ||
        orderData?.products ||
        orderData?.details || [];

      let hasAnyPrice = false;
      const itemsList = Array.isArray(rawItems) && rawItems.length > 0 ? rawItems.filter((item: any) => !item.deleted && !item.is_deleted).map((item: any, i: number) => {
        const prodObj = typeof item.ed_product_id === 'object'
          ? item.ed_product_id
          : (typeof item.product_id === 'object' ? item.product_id : (typeof item.ed_pid === 'object' ? item.ed_pid : null));

        const rawArticle = prodObj?.p_code || prodObj?.pm_product_code || prodObj?.p_article_no || item.articleNo || item.p_code || item.p_article_no || '';
        const articleNo = (rawArticle && typeof rawArticle === 'string' && !rawArticle.startsWith('[object') && !rawArticle.match(/^\d+$/))
          ? rawArticle
          : (prodObj?.p_code || (typeof item.articleNo === 'string' && item.articleNo.startsWith('ART-') ? item.articleNo : ''));
        
        const productName = (prodObj?.p_name || prodObj?.name || item.productName || item.product_name || item.p_name || '').trim();
        const description = (item.ed_description || item.description || item.qd_description || prodObj?.p_description || '').trim();
        const displayName = productName || description || articleNo || `Article ${i + 1}`;

        const rawQty = item.quantity ?? item.ed_quantity ?? item.qd_quantity ?? item.qty ?? 1;
        const qtyVal = Number(rawQty).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        
        const uomVal = (typeof prodObj?.p_uom === 'object' ? prodObj?.p_uom?.name : prodObj?.p_uom) ||
          item.uom || item.ed_uom || item.qd_uom || (typeof item.product_id === 'object' ? (item.product_id?.p_uom?.name || item.product_id?.p_uom?.uom_name || item.product_id?.uom_name) : null) || 'PCS';

        const pkgVal = (typeof prodObj?.p_packing_type === 'object' ? prodObj?.p_packing_type?.name : prodObj?.p_packing_type) || item.package || item.ed_packaging || item.packaging || '';

        const itemHasPrice = !isEnquiry && (item.price !== undefined || item.qd_price !== undefined || item.unit_price !== undefined || item.rate !== undefined);
        if (itemHasPrice) hasAnyPrice = true;
        const rawPrice = item.price ?? item.qd_price ?? item.ed_price ?? item.unit_price ?? item.rate ?? null;
        const priceVal = rawPrice !== null ? Number(rawPrice).toFixed(4) : null;
        
        return {
          sNo: i + 1,
          articleNo,
          productName,
          description,
          displayName,
          qtyVal,
          uomVal,
          pkgVal,
          priceVal
        };
      }) : [
        {
          sNo: 1,
          articleNo: '',
          productName: 'Standard Inventory Article',
          description: '',
          displayName: 'Standard Inventory Article',
          qtyVal: '1.00',
          uomVal: 'PCS',
          pkgVal: '',
          priceVal: isEnquiry ? null : '0.0000'
        }
      ];

      const docBadge = isEnquiry ? 'Store Enquiry' : (isCustomerOffer ? 'Store Customer Offer' : 'Store Customer Order');
      const docHeaderTitle = isEnquiry ? 'Enquiry Summary' : (isCustomerOffer ? 'Quotation Summary' : 'Order Summary');
      const recordCardTitle = isEnquiry ? 'Enquiry Details' : (isCustomerOffer ? 'Quotation Details' : 'Order Records');

      const formattedContent = content
        ? content.split('\n').map(line => line.trim()).filter(Boolean).map(p => `<p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.6;">${p}</p>`).join('')
        : `<p style="margin: 0 0 12px 0; font-size: 14px; color: #334155; line-height: 1.6;">Please find the attached ${isEnquiry ? 'enquiry' : (isCustomerOffer ? 'quotation' : 'order')} summary for <strong>${code}</strong>.</p>`;

      const htmlBody = `
        <div style="background-color: #f8fafc; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
          <div style="max-width: 640px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05); overflow: hidden;">
            
            <!-- Top Accent Gradient Bar -->
            <div style="height: 5px; background: linear-gradient(90deg, #4f46e5 0%, #7c3aed 50%, #2563eb 100%); width: 100%;"></div>
            
            <div style="padding: 28px 32px;">
              <!-- Header Section -->
              <table border="0" cellpadding="0" cellspacing="0" style="width: 100%; margin-bottom: 22px; border-bottom: 1px solid #f1f5f9; padding-bottom: 18px;">
                <tr>
                  <td style="vertical-align: middle;">
                    <span style="display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #4338ca; background-color: #eef2ff; border: 1px solid #c7d2fe; padding: 3px 10px; border-radius: 9999px; margin-bottom: 8px;">
                      ${docBadge}
                    </span>
                    <h1 style="margin: 0; font-size: 20px; font-weight: 800; color: #0f172a; letter-spacing: -0.02em;">
                      ${docHeaderTitle}
                    </h1>
                  </td>
                  <td style="text-align: right; vertical-align: middle;">
                    <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">Reference ID</span>
                    <span style="font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 14px; font-weight: 700; color: #4338ca; background-color: #eef2ff; border: 1px solid #c7d2fe; padding: 4px 10px; border-radius: 6px; display: inline-block;">
                      ${code}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Body Message (User's custom editable content) -->
              <div style="margin-bottom: 24px;">
                ${formattedContent}
              </div>

              <!-- Metadata Summary Card (Enquiry Details Header) -->
              <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);">
                <!-- Header Bar -->
                <table border="0" cellpadding="0" cellspacing="0" style="width: 100%; background-color: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                  <tr>
                    <td style="padding: 10px 16px; vertical-align: middle;">
                      <span style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #1e293b;">
                        📋 ${recordCardTitle}
                      </span>
                    </td>
                    <td style="padding: 10px 16px; text-align: right; vertical-align: middle;">
                      <span style="display: inline-block; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #059669; background-color: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 8px; border-radius: 4px;">
                        Active Record
                      </span>
                    </td>
                  </tr>
                </table>

                <!-- Card Content -->
                <div style="padding: 14px 16px; background-color: #ffffff;">
                  <table border="0" cellpadding="0" cellspacing="0" style="width: 100%; font-size: 13px; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 6px 14px 8px 0; width: 50%; vertical-align: top; border-right: 1px solid #f1f5f9; border-bottom: 1px solid #f8fafc;">
                        <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                          Customer / Requester
                        </span>
                        <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">${customerName}</strong>
                      </td>
                      <td style="padding: 6px 0 8px 16px; width: 50%; vertical-align: top; border-bottom: 1px solid #f8fafc;">
                        <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                          ${isEnquiry ? 'Enquiry Date' : 'Order Date'}
                        </span>
                        <strong style="color: #0f172a; font-size: 13px; line-height: 1.4; font-family: 'SFMono-Regular', Consolas, Menlo, monospace;">
                          ${isEnquiry ? enquiryDate : orderDate}
                        </strong>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 14px 4px 0; vertical-align: top; border-right: 1px solid #f1f5f9;">
                        <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                          Sales Person
                        </span>
                        <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">${salesPerson || '-'}</strong>
                      </td>
                      <td style="padding: 10px 0 4px 16px; vertical-align: top;">
                        ${isEnquiry ? `
                          <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                            Contact Person
                          </span>
                          <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">
                            ${contactPerson && contactPerson !== '-' ? contactPerson : 'Store & Purchasing Department'}
                          </strong>
                        ` : `
                          <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                            Customer PO Date
                          </span>
                          <strong style="color: #0f172a; font-size: 13px; line-height: 1.4; font-family: 'SFMono-Regular', Consolas, Menlo, monospace;">${customerPoDate}</strong>
                        `}
                      </td>
                    </tr>
                    ${!isEnquiry && supplierName && supplierName !== '-' ? `
                    <tr>
                      <td colspan="2" style="padding: 10px 0 4px 0; border-top: 1px solid #f1f5f9; vertical-align: top;">
                        <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; display: block; margin-bottom: 4px;">
                          Supplier Name
                        </span>
                        <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">${supplierName}</strong>
                      </td>
                    </tr>` : ''}
                  </table>
                </div>
              </div>

              <!-- Product Requirements / Line Items Table (Article/Description Styled Header & Rows) -->
              <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);">
                <!-- Table Header Bar -->
                <table border="0" cellpadding="0" cellspacing="0" style="width: 100%; background-color: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                  <tr>
                    <td style="padding: 10px 16px; vertical-align: middle;">
                      <span style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #1e293b;">
                        📦 Requested Articles & Specifications
                      </span>
                    </td>
                    <td style="padding: 10px 16px; text-align: right; vertical-align: middle;">
                      <span style="font-size: 11px; font-weight: 600; color: #64748b;">
                        Total Items: <strong style="color: #0f172a;">${itemsList.length}</strong>
                      </span>
                    </td>
                  </tr>
                </table>

                <table border="0" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                  <thead>
                    <tr style="background-color: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
                      <th style="padding: 10px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; width: 44px; text-align: center; border-right: 1px solid #e2e8f0;">
                        S.No
                      </th>
                      <th style="padding: 10px 16px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #334155;">
                        Article / Description
                      </th>
                      <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; text-align: right; width: 95px; border-left: 1px solid #e2e8f0;">
                        Quantity
                      </th>
                      <th style="padding: 10px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; width: 65px; text-align: center; border-left: 1px solid #e2e8f0;">
                        UOM
                      </th>
                      ${hasAnyPrice ? `
                        <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #334155; text-align: right; width: 90px; border-left: 1px solid #e2e8f0;">
                          Price
                        </th>
                      ` : ''}
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsList.map((item, idx) => {
                      const hasArticleNo = Boolean(item.articleNo && !item.articleNo.startsWith('[object'));
                      const hasSeparateNameAndDesc = Boolean(
                        item.productName &&
                        item.description &&
                        item.productName.trim().toLowerCase() !== item.description.trim().toLowerCase() &&
                        item.description.trim() !== '-'
                      );

                      return `
                      <tr style="border-bottom: ${idx === itemsList.length - 1 ? 'none' : '1px solid #e2e8f0'}; background-color: ${idx % 2 === 0 ? '#ffffff' : '#fafafa'};">
                        <td style="padding: 12px; text-align: center; color: #64748b; font-weight: 700; font-size: 12px; vertical-align: top; border-right: 1px solid #f1f5f9;">
                          ${item.sNo}
                        </td>
                        <td style="padding: 12px 16px; vertical-align: top;">
                          ${hasSeparateNameAndDesc ? `
                            <div style="margin-bottom: 4px;">
                              ${hasArticleNo ? `
                                <span style="display: inline-block; font-family: 'SFMono-Regular', Consolas, Menlo, monospace; font-size: 11px; font-weight: 700; color: #4338ca; background-color: #e0e7ff; border: 1px solid #c7d2fe; padding: 2px 7px; border-radius: 4px; margin-right: 6px; letter-spacing: 0.02em;">
                                  ${item.articleNo}
                                </span>
                              ` : ''}
                              <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">
                                ${item.productName}
                              </strong>
                            </div>
                            <div style="font-size: 12px; color: #475569; line-height: 1.5; margin-top: 5px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #6366f1; padding: 6px 10px; border-radius: 4px;">
                              <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: #6366f1; display: block; margin-bottom: 2px;">Specifications</span>
                              ${item.description}
                            </div>
                          ` : `
                            <div>
                              ${hasArticleNo ? `
                                <span style="display: inline-block; font-family: 'SFMono-Regular', Consolas, Menlo, monospace; font-size: 11px; font-weight: 700; color: #4338ca; background-color: #e0e7ff; border: 1px solid #c7d2fe; padding: 2px 7px; border-radius: 4px; margin-right: 6px; letter-spacing: 0.02em;">
                                  ${item.articleNo}
                                </span>
                              ` : ''}
                              <strong style="color: #0f172a; font-size: 13px; line-height: 1.4;">
                                ${item.description || item.productName || item.displayName}
                              </strong>
                            </div>
                          `}
                          ${item.pkgVal && item.pkgVal !== 'Standard' && item.pkgVal !== '-' ? `
                            <div style="font-size: 11px; color: #64748b; margin-top: 5px;">
                              <span style="display: inline-block; font-size: 10px; font-weight: 600; color: #475569; background-color: #f1f5f9; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">
                                📦 Packing: ${item.pkgVal}
                              </span>
                            </div>
                          ` : ''}
                        </td>
                        <td style="padding: 12px 14px; text-align: right; vertical-align: top; border-left: 1px solid #f1f5f9;">
                          <span style="font-size: 13px; font-weight: 800; font-family: 'SFMono-Regular', Consolas, Menlo, monospace; color: #0f172a; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 3px 8px; border-radius: 4px; display: inline-block;">
                            ${item.qtyVal}
                          </span>
                        </td>
                        <td style="padding: 12px; text-align: center; vertical-align: top; border-left: 1px solid #f1f5f9;">
                          <span style="font-size: 11px; font-weight: 700; color: #475569; background-color: #f1f5f9; border: 1px solid #e2e8f0; padding: 3px 8px; border-radius: 4px; display: inline-block;">
                            ${item.uomVal}
                          </span>
                        </td>
                        ${hasAnyPrice ? `
                          <td style="padding: 12px 14px; text-align: right; vertical-align: top; font-weight: 700; font-family: 'SFMono-Regular', Consolas, Menlo, monospace; color: #0f172a; font-size: 13px; border-left: 1px solid #f1f5f9;">
                            ${item.priceVal ?? '-'}
                          </td>
                        ` : ''}
                      </tr>
                    `}).join('')}
                  </tbody>
                </table>
              </div>

              <!-- Sign-off Footer -->
              <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; font-size: 13px; color: #64748b; line-height: 1.5;">
                <p style="margin: 0 0 4px 0;">Best regards,</p>
                <p style="margin: 0; font-weight: 700; color: #0f172a;">Store & Purchasing Department</p>
                <p style="margin: 2px 0 0 0; color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em;">Indra ERP System</p>
              </div>

            </div>
          </div>
        </div>
      `;

      const payload = {
        email_configuration_id: configId,
        to_email: finalTo,
        cc_email: finalCc.length > 0 ? finalCc : undefined,
        bcc_email: [],
        subject: subject,
        body: content,
        html_body: htmlBody
      };

      await mailService.sendEmail(payload, attachments);

      // Patch parent record to update is_mail_sent = true
      if (orderData?.id) {
        try {
          const isCustomerOfferSource = Boolean(orderData?.q_code || orderData?.quotationCode || orderData?.q_customer_id || orderData?.sourceType === 'CUSTOMER_OFFER');
          const isEnquirySource = Boolean(orderData?.e_code || orderData?.enquiryCode || orderData?.e_customer_id);

          if (isCustomerOfferSource) {
            await storeCustomerOfferService.patch(Number(orderData.id), { id: Number(orderData.id), is_mail_sent: true, is_mail: true });
          } else if (isEnquirySource) {
            await storeEnquiryService.patch(Number(orderData.id), { id: Number(orderData.id), is_mail_sent: true, is_mail: true });
          } else {
            await storeOrderService.patch(Number(orderData.id), { id: Number(orderData.id), is_mail_sent: true, is_mail: true });
          }
          queryClient.invalidateQueries({ queryKey: ['storeEnquiries'] });
          queryClient.invalidateQueries({ queryKey: ['storeEnquiryDetail'] });
          queryClient.invalidateQueries({ queryKey: ['storeCustomerOffers'] });
          queryClient.invalidateQueries({ queryKey: ['storeCustomerOfferDetail'] });
          queryClient.invalidateQueries({ queryKey: ['storeOrders'] });
          queryClient.invalidateQueries({ queryKey: ['storeOrderDetail'] });
        } catch (patchErr) {
          console.warn('Failed to patch parent record is_mail_sent status:', patchErr);
        }
      }

      toast.success('Email sent successfully!');
      handleClose();
    } catch (error: any) {
      console.error("Failed to send email", error);
      toast.error(error.message || 'Failed to send email');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => !val && handleClose()}>
      <DialogContent className="max-w-2xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 p-0 overflow-hidden shadow-2xl rounded-xl">
        {/* Header */}
        <DialogHeader className="bg-slate-50 dark:bg-slate-800/60 py-4 px-6 border-b border-slate-200 dark:border-slate-700/60 flex flex-row items-center justify-between">
          <DialogTitle className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            {isEnquiry ? 'Enquiry Summary' : (isCustomerOffer ? 'Quotation Summary' : 'Order Summary')}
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
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs resize-none text-slate-800 dark:text-slate-200"
              />

              {/* Add Attachment Button */}
              <div className="flex justify-end">
                <label className="cursor-pointer inline-flex items-center gap-1.5 border border-indigo-200 dark:border-indigo-800 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors shadow-sm">
                  <Paperclip className="h-3.5 w-3.5" /> + Attachment...
                  <input ref={fileInputRef} type="file" multiple onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* Action Buttons matching standard product design */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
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
