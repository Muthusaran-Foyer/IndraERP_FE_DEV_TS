import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  FileText,
  Building2,
  Calendar,
  Mail,
  Copy,
  Check,
  RotateCcw,
  Tag,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Layers
} from 'lucide-react';
import { toast } from 'sonner';

export interface UnifiedRfqOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  rfq: any | null;
  moduleTitle?: string;
  onReDispatch?: (rfq: any) => void;
}

export const UnifiedRfqOverviewModal: React.FC<UnifiedRfqOverviewModalProps> = ({
  isOpen,
  onClose,
  rfq,
  moduleTitle = 'Request For Quotation',
  onReDispatch
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'htmlEmail'>('details');
  const [copied, setCopied] = useState(false);

  // Extract products
  const products: any[] = useMemo(() => {
    if (!rfq) return [];
    if (Array.isArray(rfq.products_data) && rfq.products_data.length > 0) {
      return rfq.products_data;
    }
    return [];
  }, [rfq]);

  const supplierName = useMemo(() => {
    if (!rfq) return 'Supplier';
    return (
      rfq.supplier_id?.com_name ||
      rfq.supplier_id?.com_displayname ||
      rfq.supplier_id?.name ||
      rfq.supplier_name ||
      'Assigned Supplier'
    );
  }, [rfq]);

  const supplierEmail = useMemo(() => {
    if (!rfq) return '';
    return (
      rfq.supplier_id?.com_email ||
      rfq.supplier_id?.email ||
      rfq.supplier_id?.com_contact_email ||
      ''
    );
  }, [rfq]);

  const documentRef = useMemo(() => {
    if (!rfq) return 'N/A';
    return (
      rfq.enquiry_id?.e_code ||
      rfq.enquiry_code ||
      rfq.store_enquiry_id?.e_code ||
      rfq.store_customer_offer_id?.q_code ||
      rfq.source_ref ||
      'N/A'
    );
  }, [rfq]);

  const rfqCode = useMemo(() => {
    if (!rfq) return 'RFQ';
    return rfq.rfq_code || `RFQ #${rfq.id}`;
  }, [rfq]);

  const dateFormatted = useMemo(() => {
    if (!rfq?.rfq_date && !rfq?.created_at) return 'N/A';
    const d = new Date(rfq.rfq_date || rfq.created_at);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString();
  }, [rfq]);

  // Construct or retrieve HTML Email
  const htmlContent = useMemo(() => {
    if (!rfq) return '';
    if (rfq.custom_html && typeof rfq.custom_html === 'string' && rfq.custom_html.trim().length > 0) {
      return rfq.custom_html;
    }

    // Generate responsive HTML table matching system_email_service
    const rows = products.map((item: any, idx: number) => {
      const pName = item.product_name || item.name || (item.product_id ? `Product #${item.product_id}` : `Item #${idx + 1}`);
      const pCode = item.product_code ? `<span style="font-size: 11px; color: #4338ca; font-weight: 700; background: #e0e7ff; padding: 2px 6px; border-radius: 4px; margin-right: 6px;">${item.product_code}</span>` : '';
      const pDesc = item.description ? `<div style="font-size: 12px; color: #64748b; margin-top: 3px;">${item.description}</div>` : '';
      const uom = item.uom || 'Mtrs';
      const qty = parseFloat(item.quantity) || 1;
      const qtyFormatted = qty.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 3 });

      return `
        <tr style="border-bottom: 1px solid #e2e8f0; ${idx % 2 === 1 ? 'background-color: #f8fafc;' : ''}">
          <td style="padding: 10px 8px; font-size: 12px; font-weight: 700; color: #64748b; text-align: center; width: 38px; vertical-align: top;">${idx + 1}</td>
          <td style="padding: 10px 12px; font-size: 13px; color: #0f172a; vertical-align: top; word-break: break-word; overflow-wrap: break-word;">
            ${pCode}<strong style="line-height: 1.4; word-break: break-word;">${pName}</strong>
            ${pDesc ? `<div style="font-size: 12px; color: #64748b; margin-top: 4px; word-break: break-word;">${item.description}</div>` : ''}
          </td>
          <td style="padding: 10px 8px; font-size: 12px; color: #334155; text-align: center; width: 70px; vertical-align: top; white-space: nowrap;"><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 9999px; font-weight: 600;">${uom}</span></td>
          <td style="padding: 10px 12px; font-size: 14px; font-weight: 800; color: #0f172a; text-align: right; width: 90px; vertical-align: top; white-space: nowrap;">${qtyFormatted}</td>
        </tr>`;
    }).join('');

    const emailContent = rfq.email_content || {};
    const salutation = emailContent.salutation || `Dear ${supplierName},`;
    const intro = emailContent.intro_text || 'We invite you to submit your most competitive quotation for the items detailed below. Please review the specifications, quantities, and provide your pricing and estimated delivery lead time.';
    const guidelines = emailContent.guidelines || 'Please provide unit prices excluding and including applicable taxes.\nState estimated delivery time / readiness date from order confirmation.\nSpecify price validity period and standard payment terms.';
    const closing = emailContent.closing_note || 'We look forward to receiving your prompt quotation. For any technical questions, please feel free to reply directly to this email.';
    const regards = emailContent.regards_text || 'Best regards,';
    const team = emailContent.signature_team || 'Purchasing & Sourcing Team';
    const company = emailContent.signature_company || 'Indra ERP System';

    const bullets = guidelines.split('\n').filter((l: string) => l.trim().length > 0).map((l: string) => `
      <li style="margin-bottom: 6px; font-size: 13px; color: #334155; line-height: 1.5;">${l.replace(/^[-•*]\s*/, '')}</li>
    `).join('');

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>RFQ ${rfqCode}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px;">
  <div style="max-width: 680px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0;">
    <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); padding: 24px; color: #ffffff; border-bottom: 3px solid #6366f1;">
      <div style="font-size: 11px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; color: #a5b4fc; margin-bottom: 4px;">Request For Quotation</div>
      <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.5px;">RFQ Reference: ${rfqCode}</div>
      <div style="font-size: 13px; color: #cbd5e1; margin-top: 4px;">Enquiry Reference: <strong>${documentRef}</strong></div>
    </div>
    <div style="padding: 24px; font-size: 14px; color: #1e293b; line-height: 1.6;">
      <p style="margin-top: 0; font-size: 15px; font-weight: 600; color: #0f172a;">${salutation}</p>
      <p style="margin-bottom: 20px; color: #334155;">${intro}</p>
      <div style="margin: 20px 0; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;">
        <table style="width: 100%; table-layout: fixed; border-collapse: collapse; text-align: left;">
          <thead>
            <tr style="background-color: #0f172a; color: #ffffff;">
              <th style="padding: 10px 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; width: 38px; text-align: center;">#</th>
              <th style="padding: 10px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase;">Product &amp; Specifications</th>
              <th style="padding: 10px 8px; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: center; width: 70px; white-space: nowrap;">UOM</th>
              <th style="padding: 10px 12px; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: right; width: 90px; white-space: nowrap;">Quantity</th>
            </tr>
          </thead>
          <tbody>
            ${rows || '<tr><td colspan="4" style="padding: 16px; text-align: center; color: #94a3b8;">No items specified.</td></tr>'}
          </tbody>
        </table>
      </div>
      <div style="background-color: #f8fafc; border-left: 4px solid #6366f1; padding: 14px 18px; border-radius: 0 8px 8px 0; margin-bottom: 20px;">
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #4338ca; letter-spacing: 0.5px; margin-bottom: 6px;">Quotation Guidelines</div>
        <ul style="margin: 0; padding-left: 18px;">
          ${bullets}
        </ul>
      </div>
      <p style="margin-bottom: 24px; color: #334155;">${closing}</p>
      <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid #e2e8f0;">
        <p style="margin: 0 0 4px 0; color: #475569; font-size: 13px;">${regards}</p>
        <p style="margin: 0; font-weight: 800; color: #0f172a; font-size: 14px;">${team}</p>
        <p style="margin: 0; font-size: 13px; color: #64748b;">${company}</p>
      </div>
      <div style="margin-top: 24px; padding: 10px 14px; background-color: #f1f5f9; border-radius: 6px; font-size: 11px; color: #64748b; text-align: center;">
        Commercial In Confidence &bull; Please do not disclose specifications to third parties without prior authorization.
      </div>
    </div>
  </div>
</body>
</html>`;
  }, [rfq, products, supplierName, documentRef, rfqCode]);

  const handleCopyHtml = () => {
    if (!htmlContent) return;
    navigator.clipboard.writeText(htmlContent);
    setCopied(true);
    toast.success('Dispatched HTML email template copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  if (!rfq) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[96vw] max-w-5xl max-h-[94vh] flex flex-col p-0 overflow-hidden rounded-2xl shadow-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {/* Header */}
        <DialogHeader className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-300">
                  {moduleTitle}
                </span>
                <Badge
                  variant="outline"
                  className="bg-indigo-500/20 text-indigo-200 border-indigo-400/30 text-[11px] font-mono font-bold"
                >
                  {rfqCode}
                </Badge>
                {rfq.is_mail_sent ? (
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/30 text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Mail Sent
                  </Badge>
                ) : (
                  <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/30 text-[10px] font-bold flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Pending
                  </Badge>
                )}
              </div>
              <DialogTitle className="text-xl font-black tracking-tight text-white flex items-center gap-2">
                <FileText className="h-5 w-5 text-indigo-400" />
                RFQ Overview & Item Specifications
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-300">
                Detailed breakdown of items, supplier distribution, and dispatched email content.
              </DialogDescription>
            </div>

            {/* Tab navigation */}
            <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 self-start sm:self-auto">
              <Button
                size="sm"
                variant={activeTab === 'details' ? 'default' : 'ghost'}
                onClick={() => setActiveTab('details')}
                className={`h-8 text-xs font-bold rounded-lg ${
                  activeTab === 'details'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                <Layers className="h-3.5 w-3.5 mr-1.5" />
                Items & Specs
              </Button>
              <Button
                size="sm"
                variant={activeTab === 'htmlEmail' ? 'default' : 'ghost'}
                onClick={() => setActiveTab('htmlEmail')}
                className={`h-8 text-xs font-bold rounded-lg ${
                  activeTab === 'htmlEmail'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                }`}
              >
                <Mail className="h-3.5 w-3.5 mr-1.5" />
                Dispatched Email
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/50 dark:bg-slate-950/40">
          {activeTab === 'details' ? (
            <>
              {/* Information Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Building2 className="h-3 w-3 text-indigo-500" />
                    Supplier Assigned
                  </span>
                  <div className="mt-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                      {supplierName}
                    </p>
                    {supplierEmail && (
                      <p className="text-[11px] text-slate-500 font-mono line-clamp-1">
                        {supplierEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Tag className="h-3 w-3 text-blue-500" />
                    Source Reference
                  </span>
                  <div className="mt-1">
                    <p className="text-sm font-extrabold text-blue-600 dark:text-blue-400 font-mono">
                      {documentRef}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">Customer reference omitted</p>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-emerald-500" />
                    Date Dispatched
                  </span>
                  <div className="mt-1">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {dateFormatted}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">System Timestamp</p>
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-purple-500" />
                    Total Products
                  </span>
                  <div className="mt-1">
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {products.length} {products.length === 1 ? 'Line Item' : 'Line Items'}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">Included in RFQ Table</p>
                  </div>
                </div>
              </div>

              {/* Remarks Banner */}
              {rfq.remarks && (
                <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 rounded-xl p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5 shadow-sm">
                  <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-extrabold uppercase tracking-wider text-[11px] block">
                      RFQ Notes / Remarks:
                    </span>
                    <span className="font-medium mt-0.5 block">{rfq.remarks}</span>
                  </div>
                </div>
              )}

              {/* Styled Table matching the user's requested HTML design */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    Product Specifications & Quantities
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400">
                    S.No, Product, Description, UOM & Qty
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[680px]">
                      <thead>
                        <tr className="bg-slate-900 text-white font-extrabold text-[11px] uppercase tracking-wider">
                          <th className="py-3 px-3 w-12 text-center">#</th>
                          <th className="py-3 px-4 min-w-[200px]">Product Name</th>
                          <th className="py-3 px-4 min-w-[220px]">Description / Specs</th>
                          <th className="py-3 px-3 w-24 text-center">UOM</th>
                          <th className="py-3 px-4 w-28 text-right">Quantity</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {products.length > 0 ? (
                          products.map((item: any, idx: number) => {
                            const pName =
                              item.product_name ||
                              item.name ||
                              (item.product_id ? `Product #${item.product_id}` : `Item #${idx + 1}`);
                            const pCode = item.product_code || '';
                            const desc = item.description || '-';
                            const uom = item.uom || 'Mtrs';
                            const qty = parseFloat(item.quantity) || 1;

                            return (
                              <tr
                                key={idx}
                                className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors ${
                                  idx % 2 === 1 ? 'bg-slate-50/40 dark:bg-slate-900/40' : ''
                                }`}
                              >
                                <td className="py-3 px-3 text-center font-bold text-slate-400">
                                  <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
                                    {idx + 1}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-slate-900 dark:text-slate-100 font-bold">
                                  <div className="flex items-center gap-2">
                                    {pCode && (
                                      <Badge
                                        variant="outline"
                                        className="font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 shrink-0"
                                      >
                                        {pCode}
                                      </Badge>
                                    )}
                                    <span className="break-words [overflow-wrap:anywhere] leading-normal">{pName}</span>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-normal break-words [overflow-wrap:anywhere]">
                                  {desc}
                                </td>
                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                                  >
                                    {uom}
                                  </Badge>
                                </td>
                                <td className="py-3 px-4 text-right font-black font-mono text-slate-900 dark:text-white text-sm whitespace-nowrap">
                                  {qty.toLocaleString('en-US', {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 3
                                  })}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                              No product details recorded for this RFQ.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* HTML Email Preview Tab */
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Exact HTML Email Delivered to {supplierName}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyHtml}
                  className="h-8 text-xs font-bold gap-1.5 border-slate-200 dark:border-slate-700"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy HTML'}
                </Button>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-inner bg-white">
                <iframe
                  title="RFQ Email HTML Preview"
                  srcDoc={htmlContent}
                  className="w-full h-[520px] border-0"
                />
              </div>
            </div>
          )}
        </div>

        {/* Modal Responsive Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium text-center sm:text-left flex items-center justify-center sm:justify-start gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0"></span>
            Confidentiality preserved &bull; Customer name strictly omitted
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end flex-wrap sm:flex-nowrap">
            {onReDispatch && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onReDispatch(rfq);
                }}
                className="h-9 px-4 text-xs font-bold gap-1.5 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg flex-1 sm:flex-none justify-center cursor-pointer shadow-2xs transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span>Re-dispatch / Edit RFQ</span>
              </Button>
            )}
            <Button
              variant="default"
              size="sm"
              onClick={onClose}
              className="h-9 px-5 sm:px-6 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg shadow-sm flex-1 sm:flex-none justify-center cursor-pointer transition-colors"
            >
              Close Overview
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
