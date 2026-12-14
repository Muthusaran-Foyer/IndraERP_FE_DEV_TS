import React, { useRef, useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Printer,
  Download,
  X,
  FileText,
  Package,
  FileSpreadsheet,
  CheckCircle2,
  Building2,
  Phone,
  Mail,
  Globe,
  QrCode,
} from 'lucide-react';
import { toast } from 'sonner';
import { systemSetupService } from '@/services/admin/systemSetupService';
import { BASE_URL } from '@/lib/api-client';

export function numberToIndianWords(num: number | string): string {
  const n = typeof num === 'string' ? parseFloat(num.replace(/,/g, '')) : num;
  if (isNaN(n) || n === 0) return 'Rupees Zero Only';

  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(num: number): string {
    if (num < 20) return a[num];
    const digit = num % 10;
    if (num < 100) return b[Math.floor(num / 10)] + (digit ? ' ' + a[digit] : '');
    if (num < 1000) return a[Math.floor(num / 100)] + ' Hundred' + (num % 100 === 0 ? '' : ' ' + inWords(num % 100));
    if (num < 100000) return inWords(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 === 0 ? '' : ' ' + inWords(num % 1000));
    if (num < 10000000) return inWords(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 === 0 ? '' : ' ' + inWords(num % 100000));
    return inWords(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 === 0 ? '' : ' ' + inWords(num % 10000000));
  }

  const whole = Math.floor(Math.abs(n));
  const decimal = Math.round((Math.abs(n) - whole) * 100);

  let result = 'Rupees ' + inWords(whole);
  if (decimal > 0) {
    result += ' and ' + inWords(decimal) + ' Paise';
  }
  return result + ' Only';
}

export interface DocumentItem {
  srNo?: number;
  description: string;
  hsn?: string;
  qty: string | number;
  unit?: string;
  rate: string | number;
  taxRate?: string | number;
  amount: string | number;
}

export interface DocumentPreviewData {
  type: 'order' | 'po' | 'shipment' | 'invoice' | 'payment';
  title: string;
  docNo: string;
  printUrl?: string;
  currencySymbol?: string;
  date: string;
  dueDate?: string;
  status: string;
  referenceNo?: string;
  party: {
    name: string;
    code?: string;
    type?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    gst?: string;
    pan?: string;
    phone?: string;
    email?: string;
    contactPerson?: string;
  };
  metadata?: { label: string; value: string }[];
  items?: DocumentItem[];
  subtotal?: string;
  taxBreakdown?: { label: string; amount: string }[];
  grandTotal: string;
  amountInWords?: string;
  terms?: string[];
  notes?: string;
  paymentDetails?: {
    paymentMode?: string;
    referenceNo?: string;
    bankName?: string;
    accountNo?: string;
    ifsc?: string;
    branch?: string;
    upiId?: string;
    invoiceNo?: string;
    invoiceDate?: string;
    orderNo?: string;
    dueDate?: string;
  };
}

interface DocumentPdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: DocumentPreviewData | null;
}

export const DocumentPdfPreviewModal: React.FC<DocumentPdfPreviewModalProps> = ({
  isOpen,
  onClose,
  data,
}) => {
  const printRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setIframeLoaded(false);
  }, [data?.printUrl, isOpen]);

  const { data: systemSetup } = useQuery({
    queryKey: ['systemSetup', 1],
    queryFn: () => systemSetupService.getSystemSetup(1),
    staleTime: 1000 * 60 * 30,
  });

  if (!data) return null;

  const isPaymentReceipt = data.type === 'payment';
  const currencySym = data.currencySymbol || '€';

  // Dynamic Company Details from System Setup (/api/adminapp/tblsystemsetup/?id=1)
  const companyName = systemSetup?.company_name || 'Eurotextiles GmbH & Co. KG';
  const addressLine1 = systemSetup?.company_address_line_1 || 'Mammolshainer Weg 14';
  const addressLine2 = systemSetup?.company_address_line_2 && systemSetup.company_address_line_2 !== addressLine1 ? systemSetup.company_address_line_2 : '';
  const city = systemSetup?.compant_city || (systemSetup as any)?.company_city || 'Chennai';
  const state = systemSetup?.company_state || 'TN';
  const zip = systemSetup?.company_zip_code || '627355';
  const country = systemSetup?.company_country === 'IN' ? 'India' : (systemSetup?.company_country || 'India');
  const cityStateZip = [city, state, zip, country].filter(Boolean).join(', ');
  const vatNo = systemSetup?.company_vat_no || 'DE279479010';
  const companyEmail = systemSetup?.emailid || (systemSetup?.created_by as any)?.email || 'rani@javaji.de';
  const companyPhone = (systemSetup?.created_by as any)?.user_phone || (systemSetup?.created_by as any)?.user_mobile || '+91 44 1234 5678';
  const companyLogo = systemSetup?.company_logo ? (systemSetup.company_logo.startsWith('http') ? systemSetup.company_logo : `${BASE_URL}${systemSetup.company_logo}`) : null;
  // const companyWebsite = systemSetup?.smtphostname && !systemSetup.smtphostname.toLowerCase().includes('hostname') ? systemSetup.smtphostname : 'www.foyertech.com';

  const getDocumentHtml = (content: string) => `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${data.title || (isPaymentReceipt ? 'RECEIPT' : 'Document')} - ${data.docNo}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @page { size: A4; margin: 10mm; }
          body { 
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; 
            -webkit-print-color-adjust: exact; 
            print-color-adjust: exact; 
            background: #ffffff !important;
            color: #1e293b !important;
          }
          @media print {
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body class="p-4 md:p-6 bg-white text-slate-800">
        ${content}
      </body>
    </html>
  `;

  const printViaIframe = (fullHtml: string) => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(fullHtml);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (e) {
          console.error('Print iframe error:', e);
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
          }, 3000);
        }
      }, 500);
    }
  };

  const handlePrint = () => {
    if (data.printUrl && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.focus();
      iframeRef.current.contentWindow.print();
      return;
    }
    if (!printRef.current) return;
    const printContent = printRef.current.innerHTML;
    const fullHtml = getDocumentHtml(printContent);

    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile) {
      // On mobile browsers, window.open is blocked by popup blockers, and window.close aborts print
      printViaIframe(fullHtml);
      return;
    }

    try {
      const printWindow = window.open('', '_blank', 'height=800,width=900');
      if (printWindow) {
        printWindow.document.write(fullHtml);
        printWindow.document.close();
        printWindow.onload = function() {
          printWindow.focus();
          printWindow.print();
          printWindow.onafterprint = function() {
            printWindow.close();
          };
        };
      } else {
        printViaIframe(fullHtml);
      }
    } catch {
      printViaIframe(fullHtml);
    }
  };

  const handleDownloadPdf = () => {
    if (data.printUrl) {
      toast.success(`Preparing ${data.title} (${data.docNo}) for download...`);
      handlePrint();
      return;
    }
    toast.success(`Preparing ${data.title} (${data.docNo}) for download...`);
    if (!printRef.current) return;
    toast.success(`Preparing ${data.title} (${data.docNo})...`);
    const printContent = printRef.current.innerHTML;
    const fullHtml = getDocumentHtml(printContent);

    // 1. Direct file download: generates an offline, standalone printable HTML document
    try {
      const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const sanitizedDocNo = (data.docNo || 'document').replace(/[^a-zA-Z0-9_-]/g, '_');
      link.setAttribute('download', `${data.title || 'Document'}_${sanitizedDocNo}.html`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.warn('Document download error:', e);
    }

    // 2. Also trigger native print sheet so user can "Save as PDF" directly on mobile/desktop
    handlePrint();
  };

  const getDocBadgeColor = () => {
    switch (data.type) {
      case 'order':
      case 'po':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'shipment':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'invoice':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'payment':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getDocIcon = () => {
    switch (data.type) {
      case 'order':
      case 'po':
        return <FileText className="w-5 h-5 text-blue-600" />;
      case 'shipment':
        return <Package className="w-5 h-5 text-amber-600" />;
      case 'invoice':
        return <FileSpreadsheet className="w-5 h-5 text-emerald-600" />;
      default:
        return <CheckCircle2 className="w-5 h-5 text-blue-700" />;
    }
  };

  // Payment specific fields extraction
  const invoiceNo = data.paymentDetails?.invoiceNo || data.metadata?.find(m => m.label.toLowerCase().includes('invoice'))?.value || data.referenceNo || 'INV-2025-001234';
  const invoiceDate = data.paymentDetails?.invoiceDate || data.metadata?.find(m => m.label.toLowerCase().includes('invoice date'))?.value || data.date;
  const refNo = data.paymentDetails?.orderNo || data.paymentDetails?.referenceNo || data.metadata?.find(m => m.label.toLowerCase().includes('reference') || m.label.toLowerCase().includes('utr'))?.value || data.referenceNo || 'PO-450/2025';
  const dueDate = data.paymentDetails?.dueDate || data.dueDate || invoiceDate || '-';
  const paymentMode = data.paymentDetails?.paymentMode || data.metadata?.find(m => m.label.toLowerCase().includes('mode'))?.value || 'Bank Transfer';
  const bankName = data.paymentDetails?.bankName || data.metadata?.find(m => m.label.toLowerCase().includes('bank'))?.value || 'HDFC Bank';
  const accountNo = data.paymentDetails?.accountNo || '50200012345678';
  const ifsc = data.paymentDetails?.ifsc || 'HDFC0001234';
  const amountVal = data.grandTotal || (data.items && data.items[0]?.amount) || '1,00,000.00';
  const amountInWords = data.amountInWords || numberToIndianWords(amountVal);

  const footerHtml = `
<table style="width:100%; border-collapse:collapse; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#000; border-top:1px solid #000; padding-top:4px;">
  <tr>
    <td style="width:33%; vertical-align:top; padding:4px 8px 0 0; line-height:1.35;">
      <strong>EUROTEXTILES GmbH &amp; Co. KG</strong><br>
      Frankfurter Straße 63-69,<br>
      D-65760,Eschborn<br><br>
      <strong>Bankverbindung: Nassauische<br>
      Sparkasse</strong><br>
      Königstein (IBAN: DE15 5105 0015<br>
      0270 0607 06, SWIFT-BIC:<br>
      NASSDE55XXX)
    </td>
    <td style="width:34%; vertical-align:top; padding:4px 8px 0 8px; line-height:1.35;">
      <a href="http://www.eurotextiles.de" style="color:#0876b8; text-decoration:underline; font-weight:bold;">www.eurotextiles.de</a><br><br>
      <strong>Eurotextiles GmbH &amp; Co.KG</strong><br>
      Frankfurter Straße 63-69, D-65760 Eschborn,<br>
      HRA 52174 Amtsgericht Frankfurt am Main, Ust-Id.Nr.: DE279479010<br>
      Persönlich haftende Gesellschafterin: Indra Enterprises GmbH,<br>
      Geschäftsführer: Krishna Javvaji, Sitz der Gesellschaft:<br>
      Frankfurter Straße 63-69 66760 Eschborn (HRB 126753<br>
      Amtsgericht Frankfurt Am Main,St.Nr.: 046 315 61005)
    </td>
    <td style="width:33%; vertical-align:top; padding:4px 0 0 8px; line-height:1.35;">
      <strong>info@eurotextiles.de</strong><br>
      <strong>+49 6174/259 80</strong>
    </td>
  </tr>
</table>`;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl max-h-[94vh] flex flex-col p-0 overflow-hidden bg-slate-100/90 dark:bg-slate-950 border shadow-2xl">
        {/* Modal Top Action Bar */}
        <DialogHeader className="px-6 py-3.5 bg-white dark:bg-slate-900 border-b flex flex-row items-center justify-between shrink-0 m-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {getDocIcon()}
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <span>{isPaymentReceipt ? 'Payment Receipt' : `${data.title} Preview`}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono bg-slate-100 text-slate-600 border dark:bg-slate-800 dark:text-slate-300">
                  {data.docNo}
                </span>
              </DialogTitle>
              <p className="text-xs text-slate-500">
                Official Generated Document &bull; Ready for Print & PDF Export
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pr-8">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="h-8 gap-1.5 text-xs font-medium bg-white hover:bg-slate-50 text-slate-700 shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </Button>
            <Button
              size="sm"
              onClick={handleDownloadPdf}
              className="h-8 gap-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </Button>
          </div>
        </DialogHeader>

        {/* Scrollable Document Container (A4 sheet canvas) */}
        {data.printUrl ? (
          <div className="flex-1 overflow-hidden bg-slate-200/60 dark:bg-slate-950 relative">
            {!iframeLoaded && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 z-10 text-xs font-medium text-slate-500">
                Loading print preview...
              </div>
            )}
            <iframe
              ref={iframeRef}
              src={`${data.printUrl}${data.printUrl.includes('?') ? '&' : '?'}preview=1`}
              title={`${data.title} Preview`}
              className="w-full h-full min-h-[75vh] border-0 bg-white"
              onLoad={() => {
                setIframeLoaded(true);
                try {
                  const doc = iframeRef.current?.contentDocument;
                  if (doc && !doc.getElementById('preview-hide-print-toolbar')) {
                    const style = doc.createElement('style');
                    style.id = 'preview-hide-print-toolbar';
                    style.textContent = '.print\\:hidden { display: none !important; }';
                    doc.head.appendChild(style);
                  }
                } catch {
                  // ignore cross-origin if any
                }
              }}
            />
          </div>
        ) : (
        <div className="flex-1 overflow-y-auto p-4 md:p-8 flex justify-center bg-slate-200/60 dark:bg-slate-950">
          <div
            ref={printRef}
            className="w-full max-w-[800px] bg-white text-slate-900 shadow-xl rounded-sm p-8 border border-slate-200 min-h-[1050px] flex flex-col justify-between"
            style={{ fontSize: '12px' }}
          >
            {isPaymentReceipt ? (
              /* ========================================================================= */
              /* RECEIPT DESIGN (Exact Match to User's Specification)                      */
              /* ========================================================================= */
              <div className="space-y-4 flex flex-col h-full justify-between">
                <div>
                  {/* 1. Header: Logo (left), Company Details (middle), Contact Info (right) */}
                  <div className="flex justify-between items-start pb-4">
                    {/* Logo */}
                    <div className="flex flex-col">
                      <img
                        src="/textiles.png"
                        alt="Eurotextiles Logo"
                        className="h-[55px] max-w-[220px] object-contain"
                      />
                    </div>

                    {/* Company Address & GSTIN / VAT */}
                    <div className="border-l border-slate-300 pl-5 text-left space-y-0.5 max-w-[320px]">
                      <h3 className="text-sm font-bold text-slate-900 leading-tight">
                        {companyName}
                      </h3>
                      <p className="text-[11px] text-slate-600 leading-tight">
                        {addressLine1}
                      </p>
                      {addressLine2 && (
                        <p className="text-[11px] text-slate-600 leading-tight">
                          {addressLine2}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-600 leading-tight">
                        {cityStateZip}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-700 pt-0.5">
                        GSTIN / VAT : <span className="font-bold text-slate-900">{vatNo}</span>
                      </p>
                    </div>

                    {/* Contact Info */}
                    <div className="text-right text-[11px] text-slate-700 space-y-1">
                      <div className="flex items-center justify-end gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#0f3d6c]" />
                        <span>{companyPhone}</span>
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#0f3d6c]" />
                        <span>{companyEmail}</span>
                      </div>
                      <div className="flex items-center justify-end gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[#0f3d6c]" />
                        {/* <span>{companyWebsite}</span> */}
                      </div>
                    </div>
                  </div>

                  {/* 2. Main Title Navy Blue Banner */}
                  <div className="bg-[#124b80] text-white rounded-lg px-6 py-3.5 relative flex items-center justify-between shadow-sm my-3">
                    <div className="w-full text-center">
                      <h1 className="text-2xl font-black tracking-widest uppercase text-white">
                        RECEIPT
                      </h1>
                    </div>
                    <div className="absolute right-6 top-3 text-right text-[11px] leading-tight space-y-0.5">
                      <div>
                        <span className="text-white/80 font-normal">Receipt No. : </span>
                        <span className="font-bold text-white font-mono">{data.docNo}</span>
                      </div>
                      <div>
                        <span className="text-white/80 font-normal">Date &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: </span>
                        <span className="font-bold text-white">{data.date}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Two Side-by-Side Light Blue Boxes */}
                  <div className="grid grid-cols-2 gap-4 my-4">
                    {/* Left Box: Received From */}
                    <div className="bg-[#f0f6fc] border border-[#d6e6f7] rounded-xl p-4 text-xs space-y-1">
                      <h4 className="font-bold text-[#124b80] text-xs mb-1.5">
                        Received From
                      </h4>
                      <p className="font-bold text-slate-900 text-[13px]">
                        {data.party.name}
                      </p>
                      <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">
                        {data.party.address || 'No. 45, Green Park Road,\nChennai - 600 028, Tamil Nadu, India'}
                      </p>
                      <p className="text-[11px] font-medium text-slate-800 pt-1">
                        GSTIN : <span className="font-bold">{data.party.gst || '33AABCA9876D1Z2'}</span>
                      </p>
                    </div>

                    {/* Right Box: Related Invoice Details */}
                    <div className="bg-[#f0f6fc] border border-[#d6e6f7] rounded-xl p-4 text-xs space-y-1">
                      <h4 className="font-bold text-[#124b80] text-xs mb-1.5">
                        Related Invoice Details
                      </h4>
                      <div className="grid grid-cols-[95px_1fr] gap-y-1.5 text-[11px]">
                        <span className="text-slate-800 font-bold">Invoice No.</span>
                        <span className="text-slate-900 font-bold font-mono">: {invoiceNo}</span>

                        <span className="text-slate-800 font-bold">Invoice Date</span>
                        <span className="text-slate-800 font-medium">: {invoiceDate}</span>

                        <span className="text-slate-800 font-bold">Reference</span>
                        <span className="text-slate-800 font-medium">: {refNo}</span>

                        <span className="text-slate-800 font-bold">Due Date</span>
                        <span className="text-slate-800 font-medium">: {dueDate}</span>
                      </div>
                    </div>
                  </div>

                  {/* 4. Acknowledgment statement */}
                  <p className="text-xs text-slate-700 font-medium my-4">
                    We hereby acknowledge the receipt of the following amount against the above invoice.
                  </p>

                  {/* 5. Line Items Table */}
                  <div className="border border-[#124b80]/30 rounded-lg overflow-hidden my-3">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#124b80] text-white uppercase font-bold text-[11px]">
                        <tr>
                          <th className="py-2.5 px-4 w-16 text-center border-r border-white/20">S.No</th>
                          <th className="py-2.5 px-4 text-left border-r border-white/20">Description</th>
                          <th className="py-2.5 px-6 w-48 text-right">Amount ({currencySym})</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white">
                        <tr className="border-b border-slate-200">
                          <td className="py-3 px-4 text-center text-slate-700 font-medium border-r border-slate-200">
                            1
                          </td>
                          <td className="py-3 px-4 text-left text-slate-800 font-medium border-r border-slate-200">
                            Payment towards Invoice No. {invoiceNo}
                          </td>
                          <td className="py-3 px-6 text-right font-bold text-slate-900 font-mono">
                            {amountVal}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 6. Summary Calculation Table (Right half) */}
                  <div className="w-[52%] ml-auto mt-4 border border-[#d6e6f7] rounded-lg overflow-hidden bg-[#f0f6fc] text-xs">
                    <table className="w-full">
                      <tbody className="divide-y divide-[#d6e6f7]">
                        <tr>
                          <td className="py-2 px-3 font-bold text-slate-900 w-36 border-r border-[#d6e6f7]">
                            Total Received
                          </td>
                          <td className="py-2 px-4 font-bold text-slate-900 text-right font-mono text-sm">
                            {amountVal}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-bold text-slate-800 border-r border-[#d6e6f7]">
                            Amount in Words
                          </td>
                          <td className="py-2 px-4 text-slate-800 italic font-medium">
                            {amountInWords}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 px-3 font-bold text-slate-800 border-r border-[#d6e6f7]">
                            Payment Mode
                          </td>
                          <td className="py-2 px-4 text-slate-800 font-medium">
                            {paymentMode}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-bold text-slate-800 border-r border-[#d6e6f7] align-top">
                            Bank Details
                          </td>
                          <td className="py-2.5 px-4 text-slate-800 space-y-0.5">
                            <p className="font-semibold text-slate-900">{bankName}</p>
                            <p className="text-[11px] text-slate-600 font-mono">A/c No. : {accountNo}</p>
                            <p className="text-[11px] text-slate-600 font-mono">IFSC : {ifsc}</p>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 7. Footer: Disclaimer, Thank you, Signatory & Accent Bar */}
                <div className="pt-8 mt-auto space-y-4">
                  <p className="text-[11px] text-slate-500">
                    This is a computer generated receipt and does not require a signature.
                  </p>

                  <div className="pt-2">
                    <p className="text-base font-bold text-[#124b80]">
                      Thank you for your business!
                    </p>
                    <p className="text-xs font-bold text-[#124b80] mt-0.5">
                      For {companyName}
                    </p>
                  </div>

                  {/* Decorative Bottom Bar */}
                  <div className="pt-3">
                    <div className="h-3 w-full bg-[#124b80] rounded-l-none rounded-r-lg relative overflow-hidden flex">
                      <div className="w-3/4 bg-[#124b80] h-full"></div>
                      <div className="w-1/4 bg-sky-400 h-full -skew-x-12 origin-left"></div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* ========================================================================= */
              /* TRADING ONE-ONE INVOICE PREVIEW DESIGN (EXACT MATCH)                      */
              /* ========================================================================= */
              <div className="invoice-paper flex bg-white relative min-h-[850px] border-0 shadow-none w-full text-black">
                {/* LEFT SIDEBAR */}
                <aside
                  className="
                    invoice-sidebar
                    my-[10px]
                    ml-[4px]
                    flex
                    w-[50px]
                    min-w-[50px]
                    items-center
                    justify-center
                    bg-[#e7f0f6]
                    text-[26px]
                    font-bold
                    tracking-[4px]
                    text-[#0876b8]
                    select-none
                    rounded-sm
                  "
                  style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                  }}
                >
                  <span>EUROTEXTILES</span>
                </aside>

                {/* MAIN PREVIEW CONTENT */}
                <main className="min-w-0 flex-1 px-[14px] sm:px-[20px] pt-[12px] pb-[24px] text-black">
                  <div>
                    {/* LOGO ON TOP RIGHT */}
                    <div className="invoice-logo shrink-0 pt-1 justify-end flex">
                      <img
                        src="/textiles.png"
                        alt="Eurotextiles Logo"
                        className="h-[55px] max-w-[220px] object-contain"
                      />
                    </div>

                    {/* COMPANY HEADER & CUSTOMER/SUPPLIER ADDRESS */}
                    <section className="invoice-header relative flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-2">
                      <div className="invoice-company-header text-[12px] leading-[17px] font-semibold text-black">
                        <div className="underline font-bold text-black mb-1">
                          {companyName}, {addressLine1}, {cityStateZip}
                        </div>
                        {data.party.name && <div className="font-bold text-sm text-black">{data.party.name}</div>}
                        <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5 text-black">
                          {data.party.address && <div>{data.party.address}</div>}
                          {(data.party.city || data.party.state || data.party.country) && (
                            <div>
                              {[data.party.city, data.party.state, data.party.country].filter(Boolean).join(", ")}
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    {/* CUSTOMER / SUPPLIER INFORMATION GRID (TOP RIGHT) */}
                    <section className="ml-auto w-full sm:w-[400px] text-[12px] my-3 space-y-[2px] text-black">
                      <div className="flex justify-between border-b border-slate-200 py-1">
                        <span className="font-bold text-slate-800">{data.type === 'po' ? 'Supplier Code' : 'Customer Code'}</span>
                        <span className="text-black font-bold font-mono">: {data.party.code || 'CUST-001'}</span>
                      </div>
                      {data.party.gst && (
                        <div className="flex justify-between border-b border-slate-200 py-1">
                          <span className="font-bold text-slate-800">VAT / GST ID</span>
                          <span className="text-black font-bold font-mono">: {data.party.gst}</span>
                        </div>
                      )}
                      <div className="flex justify-between border-b border-slate-200 py-1">
                        <span className="font-bold text-slate-800">Processed By</span>
                        <span className="text-black font-bold">: {data.party.contactPerson || 'System Admin'}</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-200 py-1">
                        <span className="font-bold text-slate-800">Date</span>
                        <span className="text-black font-semibold">: {data.date}</span>
                      </div>
                      {data.referenceNo && (
                        <div className="flex justify-between border-b border-slate-200 py-1">
                          <span className="font-bold text-slate-800">Reference No</span>
                          <span className="text-black font-bold font-mono">: {data.referenceNo}</span>
                        </div>
                      )}
                    </section>

                    {/* DOCUMENT TITLE */}
                    <h1 className="my-[18px] mb-[10px] text-center text-[18px] font-bold text-black tracking-wide uppercase">
                      {data.title || data.type}
                    </h1>

                    {/* DOCUMENT NUMBER */}
                    <div className="text-[12px] mb-[12px] font-bold text-black">
                      Doc No : <b className="font-bold text-black font-mono">{data.docNo}</b>
                    </div>

                    {/* TABLE */}
                    <div className="w-full my-2">
                      <table className="w-full table-fixed border-collapse text-[11px] text-black border border-black">
                        <thead>
                          <tr className="bg-white">
                            <th className="w-[40px] border border-black p-[6px] text-center font-bold text-black">
                              S.No
                            </th>
                            <th className="w-[95px] border border-black p-[6px] text-center font-bold text-black">
                              Quantity
                            </th>
                            <th className="border border-black p-[6px] text-center font-bold text-black">
                              Product Description
                            </th>
                            <th className="w-[90px] border border-black p-[6px] text-center font-bold text-black">
                              Price ({currencySym})
                            </th>
                            <th className="w-[115px] border border-black p-[6px] text-center font-bold text-black">
                              Total ({currencySym})
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {data.items && data.items.length > 0 ? (
                            data.items.map((item, idx) => (
                              <tr key={idx}>
                                <td className="border border-black p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                  {item.srNo || idx + 1}
                                </td>
                                <td className="border border-black p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-black">
                                  {item.qty} {item.unit || "Mtrs"}
                                </td>
                                <td className="border border-black p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal text-black">
                                  <div className="font-semibold text-black mb-[2px]">
                                    {item.description}
                                  </div>
                                  {item.hsn && (
                                    <div className="text-[10.5px] font-normal text-black">
                                      HSN Code: {item.hsn}
                                    </div>
                                  )}
                                </td>
                                <td className="border border-black p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-black font-mono">
                                  {item.rate}
                                </td>
                                <td className="border border-black p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-black font-mono">
                                  {item.amount}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="border border-black p-[6px] text-center font-bold">1</td>
                              <td className="border border-black p-[6px] text-center font-bold">1 Unit</td>
                              <td className="border border-black p-[6px] text-left font-semibold">{data.title} Details</td>
                              <td className="border border-black p-[6px] text-right font-bold font-mono">{currencySym} {data.grandTotal}</td>
                              <td className="border border-black p-[6px] text-right font-bold font-mono">{currencySym} {data.grandTotal}</td>
                            </tr>
                          )}
                        </tbody>

                        <tfoot>
                          {data.subtotal && (
                            <tr>
                              <td colSpan={4} className="border border-black p-[5px] px-[8px] font-bold text-left text-black">
                                Net Value
                              </td>
                              <td className="border border-black p-[5px] px-[8px] text-right font-bold text-black whitespace-nowrap font-mono">
                                {currencySym} {data.subtotal}
                              </td>
                            </tr>
                          )}
                          {data.taxBreakdown?.map((tax, i) => (
                            <tr key={i}>
                              <td colSpan={4} className="border border-black p-[5px] px-[8px] font-bold text-left text-black">
                                {tax.label}
                              </td>
                              <td className="border border-black p-[5px] px-[8px] text-right font-bold text-black whitespace-nowrap font-mono">
                                {currencySym} {tax.amount}
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td colSpan={4} className="border border-black p-[5px] px-[8px] font-bold text-left text-black">
                              Total Sum
                            </td>
                            <td className="border border-black p-[5px] px-[8px] text-right font-bold text-black whitespace-nowrap font-mono">
                              {currencySym} {data.grandTotal}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* TERMS SECTION */}
                    <section className="mt-5 mb-4 text-[10.5px] leading-[17px] font-medium text-black space-y-1">
                      <p><b className="font-bold">Payment Terms :</b> Net 30 Days</p>
                      <p><b className="font-bold">Delivery Terms :</b> Standard Dispatch</p>
                      <p>1. Goods once sold or dispatched will not be taken back.</p>
                      <p>2. Subject to Eschborn / Tirupur Jurisdiction only.</p>
                    </section>

                    {/* DIVIDER LINE */}
                    <div className="border-t border-black my-4" />

                    {/* FOOTER */}
                    <div
                      className="mt-2"
                      dangerouslySetInnerHTML={{ __html: footerHtml }}
                    />
                  </div>
                </main>
              </div>
            )}
          </div>
        </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

