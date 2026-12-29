import React, { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { dropdownService } from '@/services/dropdownService';
import {
  Send,
  X,
  FileText,
  Eye,
  Sliders,
  Mail,
  CheckCircle2,
  AlertCircle,
  Building2,
  User as UserIcon,
  Plus,
  Copy,
  Check,
  Edit3,
  RotateCcw,
  ListChecks,
  Monitor,
  Tablet,
  Smartphone
} from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';

export interface RfqProductItem {
  id?: string | number;
  product_id?: number | null;
  product_code?: string;
  product_name: string;
  uom: string;
  quantity: number | string;
  description: string;
  category_id?: number | null;
  uom_id?: number | null;
}

export interface RfqEmailContent {
  salutation: string;
  intro_text: string;
  guidelines: string;
  closing_note: string;
  regards_text: string;
  signature_team: string;
  signature_company: string;
}

export interface UnifiedGenerateRFQModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentRef?: string;
  sourceTypeLabel?: string;
  initialItems: any[];
  fullProductsList?: any[];
  onDispatch: (data: {
    supplierIds: number[];
    contactIds?: number[];
    customEmails?: string[];
    productsData: RfqProductItem[];
    remarks: string;
    customHtml?: string;
    emailContent?: RfqEmailContent;
  }) => Promise<void>;
  isSending?: boolean;
}

const DEFAULT_SALUTATION = 'Dear Supplier,';
const DEFAULT_INTRO =
  'We invite you to submit your most competitive quotation for the items detailed below. Please review the specifications, quantities, and provide your pricing and estimated delivery lead time.';
const DEFAULT_GUIDELINES =
  'Please provide unit prices excluding and including applicable taxes.\nState estimated delivery time / readiness date from order confirmation.\nSpecify price validity period and standard payment terms.';
const DEFAULT_CLOSING =
  'We look forward to receiving your prompt quotation. For any technical questions, please feel free to reply directly to this email.';
const DEFAULT_REGARDS = 'Best regards,';
const DEFAULT_TEAM = 'Purchasing & Sourcing Team';
const DEFAULT_COMPANY = 'Eurotextiles';
const EMPTY_PRODUCTS_LIST: any[] = [];
const EMPTY_INITIAL_ITEMS: any[] = [];

export const UnifiedGenerateRFQModal: React.FC<UnifiedGenerateRFQModalProps> = ({
  isOpen,
  onClose,
  documentRef = '',
  sourceTypeLabel = 'Enquiry',
  initialItems = EMPTY_INITIAL_ITEMS,
  fullProductsList = EMPTY_PRODUCTS_LIST,
  onDispatch,
  isSending = false
}) => {
  const [activeTab, setActiveTab] = useState<'configure' | 'emailText' | 'preview'>('configure');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [selectedContactInput, setSelectedContactInput] = useState<string>('');
  const [customEmails, setCustomEmails] = useState<string[]>([]);
  const [customEmailInput, setCustomEmailInput] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [items, setItems] = useState<RfqProductItem[]>([]);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Email content customization state
  const [salutation, setSalutation] = useState<string>(DEFAULT_SALUTATION);
  const [introText, setIntroText] = useState<string>(DEFAULT_INTRO);
  const [guidelines, setGuidelines] = useState<string>(DEFAULT_GUIDELINES);
  const [closingNote, setClosingNote] = useState<string>(DEFAULT_CLOSING);
  const [regardsText, setRegardsText] = useState<string>(DEFAULT_REGARDS);
  const [signatureTeam, setSignatureTeam] = useState<string>(DEFAULT_TEAM);
  const [signatureCompany, setSignatureCompany] = useState<string>(DEFAULT_COMPANY);

  // Load supplier contacts dropdown (with supplier name & email)
  const { data: contactsResponse } = useQuery({
    queryKey: ['supplierContactsDropdownUnified'],
    queryFn: () => dropdownService.getSupplierContactsDropdown(),
    enabled: isOpen,
  });

  const contacts = useMemo(() => {
    const rawData =
      contactsResponse?.data?.results ||
      contactsResponse?.data ||
      contactsResponse?.results ||
      contactsResponse;
    const contactList = Array.isArray(rawData) ? rawData : [];
    return contactList
      .map((c: any) => {
        const contactId = c.id;
        const supplierId = c.com_id || (typeof c.com === 'object' ? c.com?.id : c.com);
        const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim() || `Contact #${contactId}`;
        const supplierName =
          c.com_name ||
          c.com_displayname ||
          (typeof c.com === 'object' ? (c.com?.com_name || c.com?.com_displayname) : '') ||
          (supplierId ? `Supplier #${supplierId}` : '');
        const emailAddr = String(c.email || '').trim();
        const labelParts = [
          fullName,
          supplierName ? `— ${supplierName}` : '',
          emailAddr ? `(${emailAddr})` : '(no email)',
        ].filter(Boolean);
        return {
          label: labelParts.join(' '),
          value: String(contactId),
          contactName: fullName,
          supplierName: String(supplierName),
          supplierId: supplierId ? String(supplierId) : '',
          email: emailAddr,
          jobTitle: String(c.job_title || ''),
        };
      })
      .filter((c: any) => Boolean(c.value) && c.value !== 'undefined' && c.value !== 'null');
  }, [contactsResponse]);

  // Hide already-selected contacts from the options list
  const availableContacts = useMemo(() => {
    const selectedSet = new Set(selectedContactIds.map(String));
    return contacts.filter((c: any) => !selectedSet.has(String(c.value)));
  }, [contacts, selectedContactIds]);

  // Reset to company defaults
  const handleResetDefaults = () => {
    setSalutation(DEFAULT_SALUTATION);
    setIntroText(DEFAULT_INTRO);
    setGuidelines(DEFAULT_GUIDELINES);
    setClosingNote(DEFAULT_CLOSING);
    setRegardsText(DEFAULT_REGARDS);
    setSignatureTeam(DEFAULT_TEAM);
    setSignatureCompany(DEFAULT_COMPANY);
    toast.success('Email text reset to standard defaults.');
  };

  const hasInitializedRef = React.useRef(false);

  // Normalize initial items into editable RfqProductItem array once per modal open
  useEffect(() => {
    if (!isOpen) {
      hasInitializedRef.current = false;
      setSelectedContactIds([]);
      setSelectedContactInput('');
      setCustomEmails([]);
      setCustomEmailInput('');
      setRemarks('');
      setActiveTab('configure');
      setItems([]);
      setSalutation(DEFAULT_SALUTATION);
      setIntroText(DEFAULT_INTRO);
      setGuidelines(DEFAULT_GUIDELINES);
      setClosingNote(DEFAULT_CLOSING);
      setRegardsText(DEFAULT_REGARDS);
      setSignatureTeam(DEFAULT_TEAM);
      setSignatureCompany(DEFAULT_COMPANY);
      return;
    }

    if (hasInitializedRef.current) {
      return;
    }

    if (!Array.isArray(initialItems) || initialItems.length === 0) {
      return;
    }

    hasInitializedRef.current = true;

    const normalized: RfqProductItem[] = initialItems.map((item: any, idx: number) => {
      const rawProd = item.ed_product_id || item.qd_product_id || item.product_id;
      let prodObj: any = typeof rawProd === 'object' ? rawProd : null;

      if (!prodObj && rawProd && Array.isArray(fullProductsList)) {
        prodObj = fullProductsList.find(
          (p: any) =>
            String(p.id) === String(rawProd) ||
            p.p_code === String(rawProd) ||
            p.p_name === String(rawProd) ||
            p.p_article_no === String(rawProd)
        );
      }

      const pCode =
        prodObj?.p_code ||
        prodObj?.p_article_no ||
        item.product_code ||
        item.articleNo ||
        item.ed_article_no ||
        item.qd_article_no ||
        (typeof rawProd === 'string' && isNaN(Number(rawProd)) ? rawProd : '');

      const pName =
        prodObj?.p_name ||
        prodObj?.p_description ||
        item.product_name ||
        item.productName ||
        item.ed_product_description ||
        item.qd_product_description ||
        item.qd_description ||
        item.description ||
        (pCode ? `Product ${pCode}` : `Item #${idx + 1}`);

      const rawDesc =
        item.description ||
        item.ed_description ||
        item.qd_description ||
        prodObj?.p_description ||
        '';

      const uom =
        item.ed_uom ||
        item.qd_uom ||
        item.uom ||
        prodObj?.p_uom?.name ||
        prodObj?.p_uom?.uom_name ||
        prodObj?.uom_name ||
        'Mtrs';

      const rawQty =
        item.ed_quantity ?? item.qd_quantity ?? item.quantity ?? item.qty ?? 1;
      const quantity = Math.max(0, parseFloat(rawQty) || 1);

      const pId = Number(prodObj?.id || (typeof rawProd === 'number' ? rawProd : idx + 1));
      const rawCatId =
        prodObj?.p_category?.id ??
        prodObj?.p_category_id ??
        prodObj?.category_id ??
        (typeof prodObj?.p_category === 'number' ? prodObj.p_category : null) ??
        (typeof item?.category_id === 'number' ? item.category_id : null);
      const catId = !isNaN(Number(rawCatId)) && Number(rawCatId) > 0 ? Number(rawCatId) : null;
      const uomId = Number(prodObj?.p_uom?.id || prodObj?.uom_id || item.uom_id || 1);

      return {
        id: item.id || item.ed_id || item.qd_id || idx + 1,
        product_id: pId,
        product_code: pCode,
        product_name: pName,
        uom: String(uom),
        quantity: quantity,
        description: String(rawDesc),
        category_id: catId,
        uom_id: uomId
      };
    });

    setItems(normalized);
  }, [isOpen, initialItems, fullProductsList]);

  const handleQuantityChange = (index: number, val: string) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, quantity: val } : it))
    );
  };

  const handleDescriptionChange = (index: number, val: string) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, description: val } : it))
    );
  };

  const handleAddContact = (val: string) => {
    const strVal = String(val || '').trim();
    if (strVal && !selectedContactIds.some((id) => String(id) === strVal)) {
      setSelectedContactIds((prev) => [...prev, strVal]);
      setSelectedContactInput('');
    }
  };

  const handleRemoveContact = (idToRemove: string) => {
    setSelectedContactIds((prev) => prev.filter((id) => String(id) !== String(idToRemove)));
  };

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleAddCustomEmails = (rawInput?: string) => {
    const source = rawInput !== undefined ? rawInput : customEmailInput;
    const tokens = source
      .split(/[,;\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const invalid = tokens.filter((t) => !EMAIL_REGEX.test(t));
    if (invalid.length > 0) {
      toast.error(`Invalid email address: ${invalid.join(', ')}`);
      return;
    }

    setCustomEmails((prev) => {
      const existing = new Set(prev.map((e) => e.toLowerCase()));
      const next = [...prev];
      tokens.forEach((email) => {
        if (!existing.has(email.toLowerCase())) {
          existing.add(email.toLowerCase());
          next.push(email);
        }
      });
      return next;
    });
    setCustomEmailInput('');
  };

  const handleRemoveCustomEmail = (emailToRemove: string) => {
    setCustomEmails((prev) => prev.filter((e) => e !== emailToRemove));
  };

  const formatQuantityDisplay = (qty: number | string) => {
    const num = typeof qty === 'number' ? qty : parseFloat(String(qty)) || 0;
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  };

  // Build the live HTML email string matching the backend template
  const generatedHtmlEmail = useMemo(() => {
    const refCode = documentRef || 'RFQ-0001';
    const rowsHtml = items
      .map((item, idx) => {
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        const titleDisplay = item.product_code
          ? `${item.product_name} (${item.product_code})`
          : item.product_name;
        const isSameDesc = item.description && (item.description.trim().toLowerCase() === item.product_name?.trim().toLowerCase() || item.description.trim().toLowerCase() === item.product_code?.trim().toLowerCase());
        const descHtml = item.description && !isSameDesc
          ? `<div style="font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.4; word-break: break-word;">${item.description}</div>`
          : '';
        const qtyFormatted = formatQuantityDisplay(item.quantity);

        return `
          <tr style="background-color: ${bg};">
            <td style="width: 40px; padding: 10px 6px; text-align: center; border-bottom: 1px solid #e2e8f0; font-size: 12px; font-weight: 600; color: #64748b; vertical-align: top; box-sizing: border-box;">${idx + 1}</td>
            <td style="padding: 10px 12px; text-align: left; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #0f172a; vertical-align: top; word-break: break-word; overflow-wrap: anywhere; box-sizing: border-box;">
              <div style="font-weight: 600; color: #1e293b; line-height: 1.4; word-break: break-word; overflow-wrap: anywhere;">${titleDisplay}</div>
              ${descHtml}
            </td>
            <td style="width: 80px; padding: 10px 6px; text-align: center; border-bottom: 1px solid #e2e8f0; font-size: 12px; color: #334155; font-weight: 600; vertical-align: top; white-space: nowrap; box-sizing: border-box;">${item.uom}</td>
            <td style="width: 100px; padding: 10px 8px; text-align: right; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 700; color: #0f172a; vertical-align: top; white-space: nowrap; box-sizing: border-box;">${qtyFormatted}</td>
          </tr>
        `;
      })
      .join('');

    const remarksHtml = remarks.trim()
      ? `
        <div style="background-color: #f8fafc; border-left: 3px solid #64748b; padding: 12px 16px; margin: 18px 0; border-radius: 0 6px 6px 0;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 4px;">Remarks / Special Instructions</div>
          <div style="font-size: 13px; color: #334155;">${remarks.trim()}</div>
        </div>
      `
      : '';

    // Guidelines lines to <li> tags
    const guidelinesLines = guidelines
      .split('\n')
      .map((l) => l.trim().replace(/^[•\-*]\s*/, ''))
      .filter(Boolean);
    const guidelinesLiHtml = guidelinesLines.map((line) => `<li>${line}</li>`).join('');

    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Request for Quotation</title>
</head>
<body style="margin: 0; padding: 24px 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
    <div style="max-width: 640px; margin: 0 auto; background-color: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 4px 14px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 24px 28px; color: #ffffff;">
            <div style="margin-bottom: 6px;">
                <span style="display: inline-block; background-color: rgba(255, 255, 255, 0.15); color: #93c5fd; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.5px;">Official Inquiry</span>
            </div>
            <h1 style="margin: 4px 0 0; font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.3px;">Request for Quotation (RFQ)</h1>
            <p style="margin: 4px 0 0; font-size: 13px; color: #cbd5e1;">Reference: <strong style="color: #38bdf8;">Pending Dispatch</strong> &bull; ${sourceTypeLabel} Ref: <strong style="color: #ffffff;">${refCode}</strong></p>
        </div>

        <!-- Content Body -->
        <div style="padding: 24px 28px;">
            <p style="margin: 0 0 14px; font-size: 14px; color: #334155; line-height: 1.5; font-weight: 600;">
                ${salutation.trim() || 'Dear Supplier,'}
            </p>
            <p style="margin: 0 0 20px; font-size: 13px; color: #475569; line-height: 1.6;">
                ${introText.trim()}
            </p>

            <!-- Products Table -->
            <table style="width: 100%; table-layout: fixed; border-collapse: collapse; margin: 18px 0; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden;">
                <colgroup>
                    <col style="width: 40px;">
                    <col style="width: auto;">
                    <col style="width: 80px;">
                    <col style="width: 100px;">
                </colgroup>
                <thead>
                    <tr style="background-color: #0f172a; color: #ffffff;">
                        <th style="width: 40px; padding: 10px 6px; text-align: center; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; box-sizing: border-box;">#</th>
                        <th style="padding: 10px 12px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; box-sizing: border-box;">Product &amp; Specifications</th>
                        <th style="width: 80px; padding: 10px 6px; text-align: center; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap; box-sizing: border-box;">UOM</th>
                        <th style="width: 100px; padding: 10px 8px; text-align: right; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap; box-sizing: border-box;">Quantity</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml || '<tr><td colspan="4" style="padding: 16px; text-align: center; color: #94a3b8;">No items specified.</td></tr>'}
                </tbody>
            </table>

            ${remarksHtml}

            <!-- Instructions Box -->
            <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px 18px; margin: 20px 0;">
                <div style="font-size: 12px; font-weight: 700; color: #1e40af; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.3px;">Quotation Guidelines</div>
                <ul style="margin: 0; padding-left: 18px; font-size: 12px; color: #1e3a8a; line-height: 1.6;">
                    ${guidelinesLiHtml || '<li>Please provide best unit prices and delivery timelines.</li>'}
                </ul>
            </div>

            <p style="margin: 20px 0 0; font-size: 13px; color: #475569; line-height: 1.5;">
                ${closingNote.trim()}
            </p>

            <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #334155;">
                <p style="margin: 0 0 4px; color: #64748b; font-size: 12px;">${regardsText.trim() || 'Best regards,'}</p>
                <p style="margin: 0; font-weight: 700; color: #0f172a;">${signatureTeam.trim() || 'Purchasing & Sourcing Team'}</p>
                <p style="margin: 2px 0 0; color: #64748b; font-size: 12px;">${signatureCompany.trim() || 'Eurotextiles'}</p>
            </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f8fafc; padding: 14px 28px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8;">
            This Request for Quotation was generated automatically by Indra ERP. Confidentiality Notice: The contents of this document are intended solely for the recipient supplier.
        </div>
    </div>
</body>
</html>`;
  }, [items, remarks, documentRef, sourceTypeLabel, salutation, introText, guidelines, closingNote, regardsText, signatureTeam, signatureCompany]);

  const handleCopyHtml = () => {
    navigator.clipboard.writeText(generatedHtmlEmail);
    setCopiedHtml(true);
    toast.success('HTML design code copied to clipboard!');
    setTimeout(() => setCopiedHtml(false), 2000);
  };

  const selectedSupplierLabels = useMemo(() => {
    const contactLabels = selectedContactIds.map((id) => {
      const c = contacts.find((ct: any) => ct.value === id);
      if (!c) return `Contact #${id}`;
      return c.email ? `${c.contactName} - ${c.supplierName} <${c.email}>` : `${c.contactName} - ${c.supplierName}`;
    });
    return [...contactLabels, ...customEmails];
  }, [selectedContactIds, contacts, customEmails]);

  const totalRecipientsCount = selectedContactIds.length + customEmails.length;

  const handleSubmit = async () => {
    // Include any valid email left in the input box without clicking Add
    let finalCustomEmails = [...customEmails];
    if (customEmailInput.trim()) {
      const tokens = customEmailInput
        .split(/[,;\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const invalid = tokens.filter((t) => !EMAIL_REGEX.test(t));
      if (invalid.length > 0) {
        toast.error(`Invalid email address: ${invalid.join(', ')}`);
        return;
      }
      const existing = new Set(finalCustomEmails.map((e) => e.toLowerCase()));
      tokens.forEach((em) => {
        if (!existing.has(em.toLowerCase())) {
          existing.add(em.toLowerCase());
          finalCustomEmails.push(em);
        }
      });
    }

    if (selectedContactIds.length === 0 && finalCustomEmails.length === 0) {
      toast.error('Please select at least one supplier contact or enter an email address.');
      return;
    }

    if (items.length === 0) {
      toast.error('No items available in this RFQ.');
      return;
    }

    const sanitizedProducts: RfqProductItem[] = items.map((it) => ({
      ...it,
      quantity: Math.max(0, parseFloat(String(it.quantity)) || 0)
    }));

    const invalidQty = sanitizedProducts.some((it) => Number(it.quantity) <= 0);
    if (invalidQty) {
      toast.error('Please ensure all items have a valid quantity greater than zero.');
      return;
    }

    const derivedSupplierIds = Array.from(
      new Set(
        selectedContactIds
          .map((id) => contacts.find((ct: any) => ct.value === id)?.supplierId)
          .filter((sid): sid is string => Boolean(sid))
          .map(Number)
          .filter((n) => !isNaN(n) && n > 0)
      )
    );

    await onDispatch({
      supplierIds: derivedSupplierIds,
      contactIds: selectedContactIds.map(Number),
      customEmails: finalCustomEmails,
      productsData: sanitizedProducts,
      remarks: remarks.trim(),
      customHtml: generatedHtmlEmail,
      emailContent: {
        salutation: salutation.trim(),
        intro_text: introText.trim(),
        guidelines: guidelines.trim(),
        closing_note: closingNote.trim(),
        regards_text: regardsText.trim(),
        signature_team: signatureTeam.trim(),
        signature_company: signatureCompany.trim()
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[96vw] max-w-5xl xl:max-w-6xl p-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-4 sm:p-5 text-white shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Supplier Dispatch
                </span>
                {documentRef && (
                  <span className="bg-white/10 text-slate-200 text-[11px] font-semibold px-2 py-0.5 rounded">
                    {sourceTypeLabel} Ref: {documentRef}
                  </span>
                )}
              </div>
              <DialogTitle className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2 truncate">
                <FileText className="h-5 w-5 text-blue-400 shrink-0" />
                <span className="truncate">Generate Request for Quotation (RFQ)</span>
              </DialogTitle>
              <DialogDescription className="text-slate-300 text-xs mt-0.5 line-clamp-2">
                Customize items, supplier greeting, guidelines &amp; regards, preview the HTML email, and dispatch.
              </DialogDescription>
            </div>

            {/* Tab navigation buttons */}
            <div className="flex items-center bg-slate-800/80 p-1 rounded-lg border border-slate-700/60 self-start lg:self-auto gap-0.5 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setActiveTab('configure')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${activeTab === 'configure'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Items &amp; Suppliers
                {items.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 bg-white/20 rounded-full text-[10px]">
                    {items.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('emailText')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${activeTab === 'emailText'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Email Text &amp; Regards
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${activeTab === 'preview'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                  }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Live HTML Preview
                <span className="relative flex h-2 w-2 ml-0.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-5 bg-slate-50/50 dark:bg-slate-900/40">
          {activeTab === 'configure' && (
            <>
              {/* Items Table with Serial No, Product, Description, UOM, Qty */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    Requested Items (Description Editable)
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    Type directly into description field below &bull; Quantity is read-only
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto bg-white dark:bg-slate-900 shadow-sm">
                  <table className="w-full text-xs text-left border-collapse min-w-[760px] table-fixed">
                    <colgroup>
                      <col style={{ width: '48px' }} />
                      <col style={{ width: '250px' }} />
                      <col style={{ width: 'auto' }} />
                      <col style={{ width: '85px' }} />
                      <col style={{ width: '115px' }} />
                    </colgroup>
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-3 text-center shrink-0">#</th>
                        <th className="px-4 py-3">Product Name &amp; Code</th>
                        <th className="px-4 py-3">Description &amp; Specifications</th>
                        <th className="px-3 py-3 text-center">UOM</th>
                        <th className="px-4 py-3 text-right">Quantity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-8 text-center text-slate-400 italic">
                            No product items found for this record.
                          </td>
                        </tr>
                      ) : (
                        items.map((item, idx) => (
                          <tr
                            key={idx}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            {/* Serial No */}
                            <td className="px-3 py-3 text-center font-bold text-slate-500 dark:text-slate-400 align-middle">
                              {idx + 1}
                            </td>

                            {/* Product */}
                            <td className="px-4 py-3 align-middle pr-4 overflow-hidden break-words [overflow-wrap:anywhere]">
                              <div className="font-semibold text-slate-900 dark:text-slate-100 text-xs break-words [overflow-wrap:anywhere] whitespace-normal leading-snug">
                                {item.product_name}
                              </div>
                              {item.product_code && (
                                <span className="inline-block text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded font-mono mt-1 font-medium max-w-full truncate">
                                  {item.product_code}
                                </span>
                              )}
                            </td>

                            {/* Editable Description */}
                            <td className="px-4 py-2.5 align-middle pl-2 overflow-hidden">
                              <Input
                                value={item.description}
                                onChange={(e) => handleDescriptionChange(idx, e.target.value)}
                                placeholder="Add specifications, yarn count, finish, etc..."
                                className="h-8 text-xs bg-slate-50/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 w-full"
                              />
                            </td>

                            {/* UOM */}
                            <td className="px-3 py-3 text-center align-middle">
                              <Badge
                                variant="outline"
                                className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 whitespace-nowrap"
                              >
                                {item.uom}
                              </Badge>
                            </td>

                            {/* Editable Quantity */}
                            <td className="px-4 py-2.5 text-right align-middle">
                              <Input
                                type="number"
                                min="0.01"
                                step="any"
                                value={item.quantity ?? ''}
                                onChange={(e) => handleQuantityChange(idx, e.target.value)}
                                className="h-8 text-xs font-bold text-right text-slate-900 dark:text-slate-100 bg-slate-50/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 font-mono w-full"
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Supplier Contact Selection & Custom Email */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <UserIcon className="h-4 w-4 text-blue-600" />
                    Select Supplier Contacts ({selectedContactIds.length} Selected)
                  </label>
                  <div className="flex items-center gap-2">
                    {totalRecipientsCount > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedContactIds([]);
                          setCustomEmails([]);
                        }}
                        className="text-[11px] text-slate-400 hover:text-rose-500 font-semibold transition-colors"
                      >
                        Clear All
                      </button>
                    )}
                    {totalRecipientsCount === 0 && (
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1">
                        <AlertCircle className="h-3.5 w-3.5" /> Select a contact or add an email
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                  <CustomSearchSelect
                    options={availableContacts}
                    value={selectedContactInput}
                    onChange={handleAddContact}
                    placeholder="Search contact person, supplier name, or email..."
                  />

                  {/* Selected Contact Tags */}
                  {selectedContactIds.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedContactIds.map((ctId) => {
                        const ctObj = contacts.find((c: any) => String(c.value) === String(ctId));
                        const displayName = ctObj
                          ? `${ctObj.contactName} — ${ctObj.supplierName}`
                          : `Contact #${ctId}`;
                        return (
                          <div
                            key={ctId}
                            className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-medium text-xs rounded-lg border border-blue-200 dark:border-blue-800/60 shadow-sm transition-all group"
                          >
                            <UserIcon className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                            <span className="truncate max-w-[260px]" title={ctObj?.label || displayName}>
                              {displayName}
                              {ctObj?.email && (
                                <span className="ml-1 text-[10px] text-blue-600/80 dark:text-blue-300/80 font-mono">
                                  ({ctObj.email})
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleRemoveContact(String(ctId));
                              }}
                              className="p-0.5 ml-0.5 rounded-full text-blue-400 hover:text-white hover:bg-rose-500 dark:hover:bg-rose-600 transition-colors focus:outline-none"
                              title={`Remove ${displayName}`}
                              aria-label={`Remove ${displayName}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Custom Email Entry */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-emerald-600" />
                      Add Custom Email Address(es) ({customEmails.length} Added)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        type="email"
                        value={customEmailInput}
                        onChange={(e) => setCustomEmailInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
                            e.preventDefault();
                            handleAddCustomEmails();
                          }
                        }}
                        placeholder="Type email address (e.g. sales@supplier.com) and press Enter or click Add"
                        className="h-9 text-xs bg-slate-50/60 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddCustomEmails()}
                        className="h-9 px-3 text-xs font-semibold gap-1 shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Email
                      </Button>
                    </div>
                    {customEmails.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {customEmails.map((em) => (
                          <div
                            key={em}
                            className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 font-medium text-xs rounded-lg border border-emerald-200 dark:border-emerald-800/60 shadow-sm"
                          >
                            <Mail className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span className="font-mono text-[11px]">{em}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomEmail(em)}
                              className="p-0.5 ml-0.5 rounded-full text-emerald-500 hover:text-white hover:bg-rose-500 transition-colors focus:outline-none"
                              title={`Remove ${em}`}
                              aria-label={`Remove ${em}`}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Remarks / Special Instructions */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Remarks / Dispatch Instructions (Optional)
                </label>
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Please quote CIF prices, delivery needed within 3 weeks..."
                  rows={2}
                  className="text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                />
              </div>
            </>
          )}

          {activeTab === 'emailText' && (
            /* Tab 2: Entire email content is fully editable */
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 p-3.5 rounded-xl">
                <div>
                  <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                    <Edit3 className="h-4 w-4 text-indigo-600" />
                    Customize Email Message, Guidelines &amp; Regards
                  </h4>
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-300 mt-0.5">
                    You can edit the supplier greeting, opening text, quotation guidelines, closing remarks, and signature below.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetDefaults}
                  className="h-7 text-xs gap-1 border-indigo-300 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Defaults
                </Button>
              </div>

              {/* 1. Salutation / Greeting */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Supplier Greeting / Salutation
                  </label>
                  <span className="text-[10px] text-slate-400">e.g. Dear Supplier, or Dear Partner,</span>
                </div>
                <Input
                  value={salutation}
                  onChange={(e) => setSalutation(e.target.value)}
                  placeholder="e.g. Dear Supplier,"
                  className="text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 font-semibold"
                />
              </div>

              {/* 2. Opening / Introduction Text */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Opening / Introduction Message
                  </label>
                  <span className="text-[10px] text-slate-400">Introduces the requested quotation to the supplier</span>
                </div>
                <Textarea
                  value={introText}
                  onChange={(e) => setIntroText(e.target.value)}
                  placeholder="We invite you to submit your most competitive quotation for the items detailed below..."
                  rows={2}
                  className="text-xs bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                />
              </div>

              {/* 3. Quotation Guidelines (Multiline -> Bullets) */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ListChecks className="h-3.5 w-3.5 text-blue-600" />
                    Quotation Guidelines (Terms &amp; Instructions)
                  </label>
                  <span className="text-[10px] text-slate-400">Each new line appears as a separate bullet point</span>
                </div>
                <Textarea
                  value={guidelines}
                  onChange={(e) => setGuidelines(e.target.value)}
                  placeholder="Enter each guideline requirement on a new line..."
                  rows={3}
                  className="text-xs bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>

              {/* 4. Closing Note */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Closing Call to Action
                  </label>
                  <span className="text-[10px] text-slate-400">Closing sentence before sign-off</span>
                </div>
                <Input
                  value={closingNote}
                  onChange={(e) => setClosingNote(e.target.value)}
                  placeholder="We look forward to receiving your prompt quotation..."
                  className="text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                />
              </div>

              {/* 5. Regards & Signature */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Regards &amp; Official Signature
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 mb-1 block">Sign-off</span>
                    <Input
                      value={regardsText}
                      onChange={(e) => setRegardsText(e.target.value)}
                      placeholder="Best regards,"
                      className="text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 mb-1 block">Team / Department</span>
                    <Input
                      value={signatureTeam}
                      onChange={(e) => setSignatureTeam(e.target.value)}
                      placeholder="Purchasing & Sourcing Team"
                      className="text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 font-semibold"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-slate-500 mb-1 block">Company / System</span>
                    <Input
                      value={signatureCompany}
                      onChange={(e) => setSignatureCompany(e.target.value)}
                      placeholder="Eurotextiles"
                      className="text-xs h-9 bg-slate-50/50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            /* Tab 3: HTML Email Preview with Responsive Device Switcher */
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-3 rounded-xl">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-200 block sm:inline">
                      Live HTML Email Preview
                    </span>
                    <span className="text-[11px] text-blue-700 dark:text-blue-300 block sm:inline sm:ml-2">
                      (Real-time responsive preview of quotation email)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                  {/* Viewport switch: Desktop, Tablet, Mobile */}
                  <div className="flex items-center bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-lg p-0.5 shadow-xs">
                    <button
                      type="button"
                      title="Desktop preview"
                      onClick={() => setPreviewDevice('desktop')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${previewDevice === 'desktop'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Desktop</span>
                    </button>
                    <button
                      type="button"
                      title="Tablet preview"
                      onClick={() => setPreviewDevice('tablet')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${previewDevice === 'tablet'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <Tablet className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Tablet</span>
                    </button>
                    <button
                      type="button"
                      title="Mobile preview"
                      onClick={() => setPreviewDevice('mobile')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all ${previewDevice === 'mobile'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Mobile</span>
                    </button>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('emailText')}
                    className="h-7 text-xs gap-1 border-blue-300 text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/40"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit Text
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyHtml}
                    className="h-7 text-xs gap-1.5 border-blue-300 text-blue-800 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900/40"
                  >
                    {copiedHtml ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedHtml ? 'Copied' : 'Copy HTML'}
                  </Button>
                </div>
              </div>

              {/* Email Envelope Simulation */}
              <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-md">
                <div className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">To: </span>
                    <span className="break-all font-medium text-slate-700 dark:text-slate-300">
                      {selectedSupplierLabels.length > 0
                        ? selectedSupplierLabels.join(', ')
                        : 'Selected Suppliers'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Subject: </span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      [Indra ERP] Request for Quotation (RFQ): Pending Dispatch (Ref: {documentRef || 'Enquiry'})
                    </span>
                  </div>
                </div>

                {/* Rendered HTML inside container */}
                <div className="p-4 bg-slate-100/60 dark:bg-slate-900/60 flex justify-center overflow-x-auto">
                  <iframe
                    srcDoc={generatedHtmlEmail}
                    title="Live HTML Preview"
                    className="w-full max-w-2xl bg-white shadow-sm rounded-lg border border-slate-200"
                    style={{ minHeight: '620px', height: '640px', display: 'block' }}
                  />
                </div>
              </div>
            </div>
        )}
      </div>

      {/* Modal Footer */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="text-xs text-slate-500 font-medium">
          {totalRecipientsCount > 0 ? (
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> Ready to dispatch to {totalRecipientsCount} recipient(s)
            </span>
          ) : (
            <span className="text-slate-400">Select contacts or enter custom email(s) above to dispatch</span>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {activeTab !== 'preview' ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab('preview')}
              className="h-9 px-3.5 sm:px-4 text-xs font-semibold gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview HTML
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => setActiveTab('configure')}
              className="h-9 px-3.5 sm:px-4 text-xs font-semibold gap-1.5 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Sliders className="h-3.5 w-3.5" />
              Back to Edit
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSending}
            className="h-9 px-3.5 sm:px-4 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Cancel
          </Button>

          <Button
            type="button"
            disabled={isSending || (totalRecipientsCount === 0 && !customEmailInput.trim()) || items.length === 0}
            onClick={handleSubmit}
            className="h-9 px-5 sm:px-6 rounded-lg text-white font-bold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md transition-all gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSending ? (
              <div className="flex items-center gap-2">
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Dispatching...
              </div>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                Dispatch RFQ
              </>
            )}
          </Button>
        </div>
      </div>
    </DialogContent>
    </Dialog>
  );
};
