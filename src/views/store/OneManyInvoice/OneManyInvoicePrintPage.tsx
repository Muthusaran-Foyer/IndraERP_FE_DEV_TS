"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { EInvoicePdfPreview } from "@/components/common/EInvoicePdfPreview";
import { apiClient } from "@/lib/api-client";
import { storeInvoiceService } from "@/services/store/storeServices";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { useStore } from "@/store/useStore";
import { useDropdownsQuery } from "@/hooks/useDropdownsQuery";

type Language = "en" | "de";

type TranslationSchema = {
  back: string;
  customerCode: string;
  shipmentNo: string;
  vatId: string;
  date: string;
  confirmationNo: string;
  orderNo: string;
  invoice: string;
  invoiceNoPrefix: string;
  sNo: string;
  quantity: string;
  productDescription: string;
  price: string;
  total: string;
  netValue: string;
  vat: string;
  taxFree: string;
  totalSum: string;
  paymentTerms: string;
  deliveryTerms: string;
  terms0: string;
  terms1: string;
  terms2: string;
  terms3: string;
};

const translations: Record<Language, TranslationSchema> = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    shipmentNo: "Shipment No",
    vatId: "Customer Vat-ID.",
    date: "Date",
    confirmationNo: "Confirmation No",
    orderNo: "Orderno",
    invoice: "Invoice",
    invoiceNoPrefix: "Invoice No",
    sNo: "S.No",
    quantity: "Quantity",
    productDescription: "Product Description",
    price: "Price",
    total: "Total",
    netValue: "Net Value",
    vat: "0% Vat",
    taxFree: "(Steuerfrei Innergemeinschaftliche Lieferung)",
    totalSum: "Total",
    paymentTerms: "Payment Terms",
    deliveryTerms: "Delivery",
    terms0:
      "It is the General Terms and Conditions (GTC) of Eurotextiles GmbH & Co. KG. Downgrades of quality / quantity of goods must be given in writing before use, but in any case 7 days after receipt of the goods. Goods that are washed or washed are excluded from the complaint.",
    terms1:
      "Note according to the Federal Data Protection Act: We work with EDP and have stored your name and the data otherwise required in the context of the matter. A transmission to third does not take place.",
    terms2:
      "Our general terms of business apply. Any quality/quantity variations have to be notified to us before using the goods but not later than 7 days on receipt of the goods. No claims will be accepted after washing/using the goods.",
    terms3:
      "Until the receipt of all payments the goods stay in ownership of the company Eurotextiles GmbH & Co. KG. In case of contract breach, including delayed payment, the company Eurotextiles GmbH & Co. KG is entitled to demand back the goods. If the purchase price is not fully payed the customer has to inform the company Eurotextiles GmbH & Co. KG immediately in writing if the goods get burdened with rights of a third party or get exposed to any intervention of a third party.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunden Nr",
    shipmentNo: "Versand Nr",
    vatId: "KD. USt-IdNr.",
    date: "Datum",
    confirmationNo: "Auftragsbestätigung Nr",
    orderNo: "Kunden Bestellung Nr",
    invoice: "Rechnung",
    invoiceNoPrefix: "Rechnung No",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Produktbeschreibung",
    price: "Einzelpreis",
    total: "Gesamtpreis",
    netValue: "Gesamt Netto",
    vat: "0% USt.",
    taxFree: "(Steuerfreie innergemeinschaftliche Lieferung)",
    totalSum: "Gesamtbetrag",
    paymentTerms: "Zahlungsbedingungen",
    deliveryTerms: "Lieferung",
    terms0:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG. Minderungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware schriftlich mitgeteilt werden. Ware, die bereits gewaschen oder benutzt wurde, ist von der Reklamation ausgeschlossen.",
    terms1:
      "Hinweis nach Bundesdatenschutzgesetz: Wir arbeiten mit EDV und haben Ihren Namen und die sonst im Rahmen der Angelegenheit benötigten Daten gespeichert. Eine Übermittlung an Dritte findet nicht statt.",
    terms2:
      "Es gelten unsere Allgemeinen Geschäftsbedingungen. Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware schriftlich mitgeteilt werden. Ware die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
    terms3:
      "Bis zum vollständigen Eingang aller Zahlungen verbleibt die Ware im Eigentum der Fa. Eurotextiles GmbH & Co. KG. Bei Vertragsverletzung des Käufers, einschließlich Zahlungsverzug, ist die Fa. Eurotextiles GmbH & Co. KG berechtigt, die Ware zurückzufordern. Soweit der Kaufpreis nicht vollständig bezahlt ist, hat der Käufer die Fa. Eurotextiles GmbH & Co. KG unverzüglich schriftlich davon in Kenntnis zu setzen, wenn die Ware mit Rechten Dritter belastet oder sonstigen Eingriffen Dritter ausgesetzt wird.",
  },
};

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: any;
}) {
  const displayVal = typeof value === 'string'
    ? value
    : (typeof value === 'object' && value !== null
      ? (value.s_code || value.s_inv_no || value.code || value.name || value.com_name || value.pt_name || String(value.id || '-'))
      : (value !== undefined && value !== null ? String(value) : "-"));

  return (
    <div className="grid grid-cols-[145px_15px_1fr] sm:grid-cols-[165px_15px_1fr] leading-[19px] py-[1.5px] text-[12px] break-words text-black">
      <span className="font-bold text-black">{label}</span>
      <span className="text-center font-bold text-black">:</span>
      <span className="break-words font-semibold text-black pl-1">{displayVal || "-"}</span>
    </div>
  );
}

export default function StoreOneManyInvoicePrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();
  const { data: dropdownsData } = useDropdownsQuery();

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : (prodRes?.data || prodRes?.results || []);
  }, [dropdownsData?.prodRes]);

  const { data: rawInvoiceData } = useQuery({
    queryKey: ['storeOneManyInvoice', id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicestore/?id=${id}`);
        if (response && (response.data || response.id || response.otmi_code)) {
          return response;
        }
        return await apiClient.get<any>(`/api/storeapp/tblinvoicepaymentstore/?id=${id}`);
      } catch (err) {
        try {
          return await apiClient.get<any>(`/api/storeapp/tblinvoicepaymentstore/?id=${id}`);
        } catch (innerErr) {
          console.error("Failed to fetch store invoice", err);
          return null;
        }
      }
    },
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Store One-Many Invoice'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Store One-Many Invoice'),
  });

  const printTemplate = React.useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === 'en' ? 'english' : 'german';
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const invoiceObj = React.useMemo(() => {
    if (!rawInvoiceData) return null;
    let data = rawInvoiceData.data !== undefined ? rawInvoiceData.data : rawInvoiceData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    if (data?.ip_id || data?.ip_code || data?.otmi_id || data?.otmi_code || data?.id) {
      return data;
    }
    return data;
  }, [rawInvoiceData]);

  const customerObj = invoiceObj?.otmi_customer_id || invoiceObj?.ip_customer_id || invoiceObj?.order_id?.so_cutomer_id || {};
  const customerCode = String(
    customerObj?.com_code ||
    customerObj?.code ||
    invoiceObj?.customer_code ||
    "-"
  );

  const customerName =
    customerObj?.com_name ||
    customerObj?.com_displayname ||
    (typeof invoiceObj?.customer_name === 'string' ? invoiceObj.customer_name : "") ||
    (typeof invoiceObj?.customerName === 'string' ? invoiceObj.customerName : "") ||
    "";

  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = typeof customerObj?.com_country === 'object' && customerObj?.com_country !== null
    ? (customerObj.com_country.name || customerObj.com_country.country_name || customerObj.com_country.code || '')
    : (customerObj?.com_country ? String(customerObj.com_country) : "");
  const customerAddress = customerObj?.com_address || invoiceObj?.customer_address || invoiceObj?.customerAddress || "";

  const vatId = String(
    customerObj?.com_ustid ||
    customerObj?.com_vat_id ||
    customerObj?.vat_id ||
    invoiceObj?.customer_vat ||
    invoiceObj?.vat_no ||
    "-"
  );

  const shipmentObj = invoiceObj?.otmi_despatch_i_ds || invoiceObj?.ip_reference_no || invoiceObj?.shipment_code;
  const shipmentNo = typeof shipmentObj === 'object' && shipmentObj !== null
    ? (shipmentObj.s_code || shipmentObj.s_inv_no || shipmentObj.code || shipmentObj.name || String(shipmentObj.id || '-'))
    : (shipmentObj ? String(shipmentObj) : "-");

  const rawOrder =
    invoiceObj?.order_id ||
    invoiceObj?.order_no ||
    invoiceObj?.order ||
    invoiceObj?.so_code;

  const confirmationNo = typeof rawOrder === 'object' && rawOrder !== null
    ? (rawOrder.so_code || rawOrder.code || String(rawOrder.id || '-'))
    : (rawOrder ? String(rawOrder) : "-");

  const orderNo = typeof rawOrder === 'object' && rawOrder !== null
    ? (rawOrder.so_cus_pono || rawOrder.so_code || rawOrder.code || String(rawOrder.id || '-'))
    : (rawOrder ? String(rawOrder) : "-");

  const invoiceDate = React.useMemo(() => {
    const rawDate =
      invoiceObj?.otmi_invoice_date ||
      invoiceObj?.ip_payment_date ||
      invoiceObj?.invoice_date ||
      invoiceObj?.created_date ||
      invoiceObj?.created_at ||
      invoiceObj?.ip_invoice_id?.otmi_invoice_date;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
      }
      return String(rawDate);
    }
    return "-";
  }, [invoiceObj]);

  const invoiceNo =
    invoiceObj?.otmi_code ||
    invoiceObj?.ip_invoice_id?.otmi_code ||
    invoiceObj?.ip_code ||
    invoiceObj?.code ||
    "-";

  const t = translations[language];

  const paymentTerms = React.useMemo(() => {
    const rawPt =
      invoiceObj?.otmi_payment_terms ||
      invoiceObj?.order_id?.so_cus_payment_term_id ||
      invoiceObj?.order_id?.payment_terms ||
      invoiceObj?.ip_payment_mode ||
      invoiceObj?.ip_invoice_id?.otmi_payment_terms ||
      invoiceObj?.payment_terms;

    return typeof rawPt === 'object' && rawPt !== null
      ? (rawPt.pt_name || rawPt.pt_details || rawPt.name || rawPt.code || String(rawPt.id || ''))
      : (rawPt ? String(rawPt) : "");
  }, [invoiceObj]);

  const deliveryTerms = React.useMemo(() => {
    const rawDt =
      invoiceObj?.otmi_delivery_terms ||
      invoiceObj?.order_id?.so_cus_delivery_terms ||
      invoiceObj?.order_id?.delivery_terms ||
      invoiceObj?.ip_delivery_terms ||
      invoiceObj?.delivery_terms;

    return typeof rawDt === 'object' && rawDt !== null
      ? (rawDt.dt_name || rawDt.name || rawDt.code || String(rawDt.id || ''))
      : (rawDt ? String(rawDt) : "");
  }, [invoiceObj]);

  const rawDetails = React.useMemo(() => {
    return (
      (Array.isArray(invoiceObj?.despatch_details) && invoiceObj.despatch_details.length > 0 ? invoiceObj.despatch_details : null) ||
      (Array.isArray(invoiceObj?.TblMasterProductinTblDespatchdetailsStore) && invoiceObj.TblMasterProductinTblDespatchdetailsStore.length > 0 ? invoiceObj.TblMasterProductinTblDespatchdetailsStore : null) ||
      (Array.isArray(invoiceObj?.otmi_despatch_i_ds?.TblMasterProductinTblDespatchdetailsStore) && invoiceObj.otmi_despatch_i_ds.TblMasterProductinTblDespatchdetailsStore.length > 0 ? invoiceObj.otmi_despatch_i_ds.TblMasterProductinTblDespatchdetailsStore : null) ||
      invoiceObj?.TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore ||
      invoiceObj?.TblOnetomanyinvoicedetailsStore ||
      invoiceObj?.tblonetomanyinvoicedetailsstore ||
      invoiceObj?.order_id?.agen_trad_po_idFROMTblMasterOrderStore ||
      invoiceObj?.order_id?.agen_trad_po_idFROMTblMasterInvoiceStore ||
      invoiceObj?.order_id?.details ||
      invoiceObj?.order_id?.items ||
      invoiceObj?.order_id?.invoice_details ||
      invoiceObj?.agen_trad_po_idFROMTblMasterOrderStore ||
      invoiceObj?.agen_trad_po_idFROMTblMasterInvoiceStore ||
      invoiceObj?.TblMasterinvoiceinTblMasterinvoicedetailsStore ||
      invoiceObj?.ip_invoice_id?.details ||
      invoiceObj?.despatch_details ||
      invoiceObj?.details ||
      invoiceObj?.items ||
      invoiceObj?.invoice_details ||
      []
    );
  }, [invoiceObj]);

  const products = React.useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.map((item: any, idx: number) => {
        const prodId = item.product_id?.id || item.product_id || item.otmid_product_id?.id || item.otmid_product_id || item.invd_product_id;
        const prodObj = fullProducts.find((p: any) => String(p.id) === String(prodId || ''));

        const qtyNum = Number(item.quantity || item.invd_quantity || item.otmid_quantity || item.dd_despatch_quantity || item.dd_order_quantity || 0);
        let priceNum = Number(item.price || item.unit_price || item.invd_unit_price || item.otmid_price || 0);
        const discountPer = Number(item.discount_per || item.discount || 0);
        const lineTotal = discountPer > 0
          ? qtyNum * priceNum * (1 - discountPer / 100)
          : qtyNum * priceNum;

        let totalNum = item.total !== undefined && item.total !== null && !isNaN(Number(item.total)) && Number(item.total) > 0
          ? Number(item.total)
          : (item.otmid_total !== undefined && item.otmid_total !== null && !isNaN(Number(item.otmid_total)) && Number(item.otmid_total) > 0
            ? Number(item.otmid_total)
            : lineTotal);

        if (priceNum === 0 && totalNum > 0 && qtyNum > 0) {
          priceNum = totalNum / qtyNum;
        } else if (totalNum === 0 && priceNum > 0 && qtyNum > 0) {
          totalNum = qtyNum * priceNum;
        }

        const uomVal = item.uom_name || item.uom || item.invd_uom || item.otmid_uom || item.dd_uom || prodObj?.p_uom?.name || item.product_id?.p_uom?.name || (language === "de" ? "Stk" : "Pcs");

        const descVal =
          item.description ||
          item.order_description ||
          item.invd_description ||
          item.otmid_description ||
          prodObj?.p_name ||
          (prodObj?.p_code ? `${prodObj.p_code} - ${prodObj.p_name || ''}` : '') ||
          item.product_id?.p_name ||
          item.product_name ||
          (prodId ? `Article #${prodId}` : "-");

        const materialVal =
          item.material ||
          item.design_detail ||
          item.invd_design_detail ||
          item.otmid_material ||
          prodObj?.p_description ||
          item.product_id?.p_description ||
          "";

        const warpVal =
          item.warp ||
          item.customer_des ||
          item.ve_info ||
          item.otmid_remarks ||
          "";

        return {
          no: idx + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0,00",
          uom: uomVal,
          description: descVal,
          material: materialVal,
          warp: warpVal,
          price: priceNum > 0 ? `${priceNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} €` : "0,00 €",
          total: totalNum > 0 ? `${totalNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : "0,00 €",
        };
      });
    }

    if (invoiceObj) {
      const invoiceAmt = Number(invoiceObj.otmi_invoice_amount ?? invoiceObj.otmi_order_amount ?? invoiceObj.ip_amount ?? 0);
      if (!isNaN(invoiceAmt) && invoiceAmt > 0) {
        const refCode = typeof invoiceObj.otmi_despatch_i_ds === 'object' && invoiceObj.otmi_despatch_i_ds !== null
          ? (invoiceObj.otmi_despatch_i_ds.s_code || invoiceObj.otmi_despatch_i_ds.s_inv_no || invoiceObj.otmi_despatch_i_ds.code || String(invoiceObj.otmi_despatch_i_ds.id || ''))
          : (invoiceObj.otmi_despatch_i_ds ? String(invoiceObj.otmi_despatch_i_ds) : '');
        const refStr = invoiceObj.ip_reference_no || refCode;

        return [
          {
            no: 1,
            quantity: "1,00",
            uom: language === "de" ? "Stk" : "Pcs",
            description: invoiceObj.otmi_code ? `Store Invoice - ${invoiceObj.otmi_code}` : (invoiceObj.ip_code ? `Store Invoice Payment - ${invoiceObj.ip_code}` : 'Store Invoice'),
            material: invoiceObj.ip_remarks || invoiceObj.remarks || (invoiceObj.ip_payment_mode ? `Payment: ${invoiceObj.ip_payment_mode}` : ''),
            warp: refStr ? `Ref: ${refStr}` : '',
            price: `${invoiceAmt.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
            total: `${invoiceAmt.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`,
          }
        ];
      }
    }

    return [];
  }, [rawDetails, invoiceObj, language, fullProducts]);

  const netValue = React.useMemo(() => {
    if (products.length > 0) {
      return products.reduce((sum, item) => {
        const cleanVal = item.total.replace('€', '').trim();
        const val = parseFloat(cleanVal.replace(/\./g, '').replace(',', '.')) || 0;
        return sum + val;
      }, 0);
    }
    const orderAmt = Number(invoiceObj?.otmi_order_amount ?? invoiceObj?.otmi_invoice_amount ?? invoiceObj?.ip_amount ?? 0);
    return isNaN(orderAmt) ? 0 : orderAmt;
  }, [products, invoiceObj]);

  const taxPercent = Number(invoiceObj?.otmi_tax_per ?? invoiceObj?.tax_per ?? invoiceObj?.tax_percent ?? 0);
  const taxAmount = React.useMemo(() => {
    if (invoiceObj?.otmi_tax_amount !== undefined && invoiceObj?.otmi_tax_amount !== null && !isNaN(Number(invoiceObj.otmi_tax_amount))) {
      return Number(invoiceObj.otmi_tax_amount);
    }
    return (netValue * taxPercent) / 100;
  }, [invoiceObj, netValue, taxPercent]);

  const totalValue = React.useMemo(() => {
    if (invoiceObj?.otmi_invoice_amount !== undefined && invoiceObj?.otmi_invoice_amount !== null && !isNaN(Number(invoiceObj.otmi_invoice_amount))) {
      return Number(invoiceObj.otmi_invoice_amount);
    }
    return netValue + taxAmount;
  }, [invoiceObj, netValue, taxAmount]);

  const netValueStr = `${netValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const taxAmountStr = `${taxAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const totalValueStr = `${totalValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  const clearanceAmountNum = Number(invoiceObj?.otmi_clearance_charges ?? invoiceObj?.clearance_charges ?? 0) || 0;
  const clearanceIsPct = Boolean(invoiceObj?.otmi_clearance_is_percentage);
  const clearancePctNum = Number(invoiceObj?.otmi_clearance_percentage ?? 0) || 0;
  const clearanceStr = `${clearanceAmountNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const clearanceLabel = `${language === 'de' ? 'Abfertigungsgebühren' : 'Clearance Charges'}${clearanceIsPct && clearancePctNum > 0 ? ` (${clearancePctNum}%)` : ''}`;

  const customsAmountNum = Number(invoiceObj?.otmi_customs ?? invoiceObj?.customs ?? 0) || 0;
  const customsIsPct = Boolean(invoiceObj?.otmi_customs_is_percentage);
  const customsPctNum = Number(invoiceObj?.otmi_customs_percentage ?? 0) || 0;
  const customsStr = `${customsAmountNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const customsLabel = `${language === 'de' ? 'Zollgebühren' : 'Customs'}${customsIsPct && customsPctNum > 0 ? ` (${customsPctNum}%)` : ''}`;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/store/invoice');
    }
  };

  useEffect(() => {
    if (!invoiceNo || invoiceNo === "-") return;
    const prevTitle = document.title;
    document.title = invoiceNo;
    return () => {
      document.title = prevTitle;
    };
  }, [invoiceNo]);

  const [viewMode, setViewMode] = useState<'pdf' | 'html'>('pdf');
  const pdfIframeRef = useRef<HTMLIFrameElement | null>(null);
  const cachedPdfBlobRef = useRef<{ lang: Language; blob: Blob } | null>(null);

  const handlePrint = () => {
    if (viewMode === 'pdf') {
      const win = pdfIframeRef.current?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        return;
      }
      if (cachedPdfBlobRef.current?.blob) {
        const url = URL.createObjectURL(cachedPdfBlobRef.current.blob);
        const tab = window.open(url, '_blank');
        if (tab) {
          tab.addEventListener('load', () => {
            tab.focus();
            tab.print();
          });
        }
        return;
      }
    }
    const prevTitle = document.title;
    if (invoiceNo && invoiceNo !== "-") {
      document.title = invoiceNo;
    }
    const restoreTitle = () => {
      setTimeout(() => {
        document.title = prevTitle;
      }, 500);
    };
    if (document.fonts) {
      document.fonts.ready.then(() => {
        window.print();
        restoreTitle();
      });
    } else {
      window.print();
      restoreTitle();
    }
  };

  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'xml' | null>(null);

  const handleDownloadEInvoice = async (format: 'pdf' | 'xml' = 'pdf') => {
    if (!id) return;
    try {
      setDownloadingFormat(format);
      const blob =
        format === 'pdf' && cachedPdfBlobRef.current?.lang === language
          ? cachedPdfBlobRef.current.blob
          : await storeInvoiceService.downloadEInvoice(id, format, language);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `Store_E-Invoice_${invoiceNo || id}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`Store E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download store e-invoice:', err);
      toast.error('Failed to generate Store E-Invoice document');
    } finally {
      setDownloadingFormat(null);
    }
  };

  const defaultFooterHtml = `
<table style="width:100%; border-collapse:collapse; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#000; border-top:1px solid #000; padding-top:4px;">
  <tr>
    <td style="width:33%; vertical-align:top; padding:4px 8px 0 0; line-height:1.35;">
      <strong>EUROTEXTILES GmbH &amp; Co. KG</strong><br>
      Frankfurter Straße 63-69,<br>
      D-65760,Eschborn<br><br>
      <strong>Bankverbindung: Nassauische<br>
      Sparkasse</strong><br>
      Königstein (IBAN: DE15 5105 0015<br>
      0270 0607 05, SWIFT-BIC: NASSE55XXX)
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

  const footerHtml = React.useMemo(() => {
    const rawFooter = printTemplate?.footer_template;
    if (rawFooter && rawFooter.replace(/<[^>]*>/g, '').trim().length > 0) {
      return rawFooter;
    }
    return defaultFooterHtml;
  }, [printTemplate, defaultFooterHtml]);

  return (
    <div className="invoice-print-root min-h-screen bg-white font-[Arial,Helvetica,sans-serif] text-[12px] text-black">

      {/* SCREEN PREVIEW CONTAINER */}
      <div className="invoice-preview-container">

        {/* TOP TOOLBAR */}
        <div className="invoice-toolbar max-w-[1200px] mx-auto flex items-center justify-between mb-3 px-1">
          <div className="text-[16px] text-[#4d6275]">
            <b className="font-semibold">Print </b>
            <span>OneToMany Invoice</span>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleBack}
              className="
                print:hidden
                cursor-pointer
                flex items-center gap-1
                border-0
                px-[12px]
                py-[5px]
                text-[12px]
                font-semibold
                text-white
                rounded
                bg-[#e6005c]
                hover:bg-[#d40055]
                active:scale-95
                transition-all
                shadow-sm
              "
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          </div>
        </div>

        {/* OUTER SHELL */}
        <div className="invoice-shell max-w-[1200px] mx-auto p-[4px] sm:p-[6px]">

          {/* LANGUAGE TABS + DOWNLOAD BUTTON */}
          <div className="invoice-language-tabs mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`
                  px-[14px] py-[4px] text-[12px] font-semibold cursor-pointer border-0 rounded-none transition-colors
                  ${language === "en"
                    ? "bg-[#0088cc] text-white shadow-sm"
                    : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  }
                `}
              >
                English
              </button>

              <button
                type="button"
                onClick={() => setLanguage("de")}
                className={`
                  px-[14px] py-[4px] text-[12px] font-semibold cursor-pointer border-0 rounded-none transition-colors
                  ${language === "de"
                    ? "bg-[#8dcc00] text-white shadow-sm"
                    : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  }
                `}
              >
                German
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleDownloadEInvoice('pdf')}
              disabled={downloadingFormat !== null}
              className="cursor-pointer bg-[#0088cc] hover:bg-[#0077bb] text-white font-semibold text-[12px] px-4 py-1.5 rounded transition-all shadow-sm active:scale-95 border-0 flex items-center gap-1.5 disabled:opacity-50 print:hidden"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingFormat === 'pdf' ? 'Generating E-Invoice PDF...' : 'Download E-Invoice (PDF)'}
            </button>
          </div>

          {/* EXACT E-INVOICE PDF PREVIEW */}
          {id && (
            <div className="print:hidden">
              <EInvoicePdfPreview
                queryKey={`store-1tomany-${id}-${language}`}
                fetchPdf={() => storeInvoiceService.downloadEInvoice(id, 'pdf', language)}
                title={`Store E-Invoice ${invoiceNo}`}
                iframeRef={pdfIframeRef}
                onBlobReady={(blob) => {
                  cachedPdfBlobRef.current = blob ? { lang: language, blob } : null;
                }}
              />
            </div>
          )}

          {/* INVOICE PAPER (Hidden — E-Invoice View only) */}
          <div className="invoice-paper hidden print:flex bg-white relative border-0 shadow-none flex-row">

            {/* LEFT SIDEBAR */}
            <aside
              className="
                invoice-sidebar
                my-[10px]
                ml-[10px]
                flex
                w-[90px]
                min-w-[60px]
                items-center
                justify-center
                bg-[#e7f0f6]
                text-[28px]
                font-bold
                tracking-[4px]
                text-[#0876b8]
                select-none
              "
              style={{
                writingMode: "vertical-rl",
                transform: "rotate(180deg)",
              }}
            >
              <span>EUROTEXTILES</span>
            </aside>

            {/* MAIN PREVIEW CONTENT */}
            <main className="min-w-0 flex-1 px-[14px] sm:px-[20px] pt-[16px] pb-[16px] text-black">
              <div>
                {/* COMPANY HEADER & LOGO/CUSTOMER INFO ROW */}
                <section className="invoice-header relative flex flex-row items-start justify-between gap-4 pb-2">
                  {/* LEFT: COMPANY ADDRESS */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-semibold text-black">
                    <div className="underline text-[12.5px] font-bold mb-0.5">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {customerName && <div className="font-bold">{typeof customerName === 'object' ? (customerName.com_name || customerName.com_displayname || customerName.name || '') : String(customerName)}</div>}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5">
                      {customerStreet && <div>{customerStreet}</div>}
                      {(customerCity || customerZip || customerCountry) ? (
                        <div>
                          {[customerCity, customerZip, customerCountry].filter(Boolean).join(", ")}
                        </div>
                      ) : customerAddress ? (
                        <div>{typeof customerAddress === 'object' ? (customerAddress.com_address || customerAddress.address || '') : String(customerAddress)}</div>
                      ) : null}
                    </div>
                  </div>

                  {/* RIGHT: LOGO & CUSTOMER INFORMATION */}
                  <div className="flex flex-col items-end w-full sm:w-[420px]">
                    <div className="invoice-logo shrink-0 mb-3 justify-end flex">
                      <img
                        src="/textiles.png"
                        alt="Eurotextiles Logo"
                        className="h-[55px] max-w-[220px] object-contain"
                      />
                    </div>
                    <div className="w-full text-[12px] space-y-[1px] text-black">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.shipmentNo} value={shipmentNo} />
                      <InfoRow label={t.vatId} value={vatId} />
                      <InfoRow label={t.date} value={invoiceDate} />
                      <InfoRow label={t.confirmationNo} value={confirmationNo} />
                      <InfoRow label={t.orderNo} value={orderNo} />
                    </div>
                  </div>
                </section>

                {/* INVOICE TITLE */}
                <h1 className="my-[20px] mb-[8px] text-center text-[24px] sm:text-[26px] font-bold text-black tracking-normal">
                  {t.invoice}
                </h1>

                {/* INVOICE NUMBER */}
                <div className="text-[12px] mb-[12px] font-bold text-black">
                  {t.invoiceNoPrefix}: <b className="font-bold text-black">{invoiceNo}</b>
                </div>

                {/* TABLE */}
                <div className="w-full my-2">
                  <table className="invoice-table w-full table-fixed border-collapse text-[12px] text-black border border-black">
                    <thead>
                      <tr className="bg-white">
                        <th className="w-[50px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.sNo}
                        </th>

                        <th className="w-[95px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.quantity}
                        </th>

                        <th className="border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.productDescription}
                        </th>

                        <th className="w-[90px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.price}
                        </th>

                        <th className="w-[115px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.total}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {products?.map((product) => (
                        <tr key={product.no}>
                          <td className="border border-black p-[5px] text-center align-top leading-[17px] whitespace-nowrap font-normal text-black">
                            {product.no}
                          </td>

                          <td className="border border-black p-[5px] text-center align-top leading-[17px] whitespace-nowrap font-normal text-black">
                            {product.quantity} {product.uom || "Pcs"}
                          </td>

                          <td className="border border-black p-[5px] px-[8px] align-top text-left leading-[17px] break-words whitespace-normal overflow-hidden text-black">
                            <div className="font-normal text-[12px] text-black mb-[2px] leading-[17px] break-words">
                              {product.description}
                            </div>

                            {product.material && (
                              <div className="text-[12px] font-normal text-black mb-[2px] leading-[17px] break-words">
                                {product.material}
                              </div>
                            )}

                            {product.warp && (
                              <div className="text-[12px] font-normal text-black leading-[17px] break-words">
                                {product.warp}
                              </div>
                            )}
                          </td>

                          <td className="border border-black p-[5px] text-right align-top leading-[17px] whitespace-nowrap font-normal text-black">
                            {product.price}
                          </td>

                          <td className="border border-black p-[5px] text-right align-top leading-[17px] whitespace-nowrap font-normal text-black">
                            {product.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>

                    <tfoot>
                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                        >
                          {t.netValue}
                        </td>

                        <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                          {netValueStr}
                        </td>
                      </tr>

                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                        >
                          <span>
                            {taxPercent > 0
                              ? `${Number(taxPercent)}% ${language === "de" ? "USt." : "Vat"}`
                              : language === "de"
                                ? "0% USt."
                                : "0% Vat"}
                          </span>
                          {(!taxPercent || taxPercent === 0) && (
                            <span className="font-normal text-[11px] ml-2 sm:ml-4">
                              {language === "de"
                                ? "(Steuerfreie innergemeinschaftliche Lieferung)"
                                : "(Steuerfrei Innergemeinschaftliche Lieferung)"}
                            </span>
                          )}
                        </td>

                        <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                          {taxAmountStr}
                        </td>
                      </tr>

                      {clearanceAmountNum > 0 && (
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                          >
                            {clearanceLabel}
                          </td>

                          <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                            {clearanceStr}
                          </td>
                        </tr>
                      )}

                      {customsAmountNum > 0 && (
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                          >
                            {customsLabel}
                          </td>

                          <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                            {customsStr}
                          </td>
                        </tr>
                      )}

                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                        >
                          {t.totalSum}
                        </td>

                        <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                          {totalValueStr}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* TERMS & REMARKS SECTION */}
                <section className="mt-4 mb-4 text-[10px] leading-[15px] font-normal text-black space-y-1.5">
                  {String(invoiceObj?.comments || '').trim() && (
                    <div className="my-[6px] p-2 border border-black/30 bg-slate-50/40 text-[11px] leading-[16px] whitespace-pre-line">
                      <b className="font-bold">{language === 'de' ? 'Kommentare' : 'Comments'}:</b> {String(invoiceObj.comments).trim()}
                    </div>
                  )}
                  {paymentTerms && (
                    <p className="my-[3px] text-[11px] leading-[16px]"><b className="font-bold">{t.paymentTerms} :</b> {paymentTerms}</p>
                  )}
                  {deliveryTerms && (
                    <p className="my-[3px] text-[11px] leading-[16px]"><b className="font-bold">{t.deliveryTerms}:</b> {deliveryTerms}</p>
                  )}
                  <p className="my-[4px]">{t.terms0}</p>
                  <p className="my-[4px]">{t.terms1}</p>
                  <p className="my-[4px]">{t.terms2}</p>
                  <p className="my-[4px]">{t.terms3}</p>
                </section>

                {/* DIVIDER LINE (Screen only) */}
                {/* <div className="border-t border-black my-4 print:hidden" />  */}

                {/* INVOICE FOOTER (visible on screen and in print) */}
                <div
                  className="invoice-footer mt-4"
                  dangerouslySetInnerHTML={{ __html: footerHtml }}
                />
              </div>
            </main>
          </div>
        </div>


      </div>

      {/* PRINT CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 8mm 10mm 12mm;
          }

          html, body {
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          *, *::before, *::after {
            box-sizing: border-box !important;
          }

          .invoice-toolbar,
          .invoice-language-tabs,
          .print\\:hidden,
          button {
            display: none !important;
          }

          .invoice-preview-container,
          .invoice-shell,
          .invoice-paper {
            border: none !important;
            box-shadow: none !important;
            outline: none !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
            background: #ffffff !important;
          }

          /* LEFT BLUE SIDEBAR - repeated on every printed page */
          .invoice-sidebar {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            bottom: 0 !important;
            width: 14mm !important;
            height: 100vh !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #e7f0f6 !important;
            color: #0876b8 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            z-index: 9999 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .invoice-sidebar span {
            display: block !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 26px !important;
            line-height: 1 !important;
            font-weight: 800 !important;
            letter-spacing: 4px !important;
            color: #0876b8 !important;
            writing-mode: vertical-rl !important;
            transform: rotate(180deg) !important;
            white-space: nowrap !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .invoice-paper main {
            padding-left: 20mm !important;
            padding-right: 15mm !important;
            padding-top: 2mm !important;
            padding-bottom: 0 !important;
            width: 100% !important;
          }

          /* 1st Section: Header & Logo (Flexbox: left company header, right logo) */
          .invoice-header {
            display: flex !important;
            flex-direction: row !important;
            justify-content: space-between !important;
            align-items: flex-start !important;
            width: 100% !important;
            margin-bottom: 3mm !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .invoice-company-header {
            max-width: 60% !important;
          }

          .invoice-logo {
            display: flex !important;
            align-items: flex-start !important;
            justify-content: flex-end !important;
          }

          .invoice-logo img {
            display: block !important;
            width: auto !important;
            height: 14mm !important;
            max-width: 55mm !important;
            object-fit: contain !important;
          }

          /* Prevent table rows from splitting */
          .invoice-paper tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          .invoice-paper thead {
            display: table-header-group !important;
          }

          .invoice-paper tfoot {
            display: table-row-group !important;
          }

          /* Terms */
          .invoice-paper section.mt-5 {
            page-break-inside: auto !important;
          }

          /* FOOTER */
          .invoice-footer {
            display: block !important;
            width: 100% !important;
            margin-top: 6mm !important;
            border-top: 1px solid #9da6ad !important;
            padding-top: 2mm !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 8px !important;
            line-height: 1.25 !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          .invoice-footer table {
            width: 100% !important;
            table-layout: fixed !important;
            border-collapse: collapse !important;
            border: none !important;
            margin: 0 !important;
          }

          .invoice-footer td {
            border: none !important;
            padding: 0 2.5mm !important;
            vertical-align: top !important;
            font-size: 8px !important;
            line-height: 1.25 !important;
            word-break: break-word !important;
          }

          .invoice-footer td:first-child {
            padding-left: 0 !important;
          }

          .invoice-footer td:last-child {
            padding-right: 0 !important;
          }

          .invoice-footer a {
            color: #0876b8 !important;
            text-decoration: underline !important;
          }

          /* Don't split header blocks */
          .invoice-header,
          .invoice-paper h1 {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          /* Allow table to start on Page 1 and flow across pages */
          .invoice-paper table {
            break-inside: auto !important;
            page-break-inside: auto !important;
          }
        }
      `}</style>
    </div>
  );
}
