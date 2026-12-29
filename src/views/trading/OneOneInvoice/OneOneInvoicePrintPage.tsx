"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { EInvoicePdfPreview } from "@/components/common/EInvoicePdfPreview";
import { tradingOneOneInvoiceService } from "@/services/trading/tradingOneOneInvoiceService";
import { tradingShipmentService } from "@/services/trading/tradingShipmentService";
import { tradingOrderService } from "@/services/trading/tradingOrderService";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { dropdownService } from "@/services/dropdownService";
import { getCurrencySymbol } from "@/utils/currencyUtils";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

type TranslationSchema = {
  back: string;
  customerCode: string;
  shipmentNo: string;
  vatId: string;
  processedBy: string;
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
    processedBy: "Processed by",
    date: "Date",
    confirmationNo: "Orderconfirmation No",
    orderNo: "Customer OrderNo",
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
    processedBy: "Bearbeitet von",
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

export default function OneOneInvoicePrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();

  const { data: rawInvoiceData } = useQuery({
    queryKey: ['oneOneInvoice', id],
    queryFn: () => tradingOneOneInvoiceService.getInvoiceById(id!),
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Trading One-One Invoice'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Trading One-One Invoice'),
  });

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies(),
  });

  const currenciesList = useMemo(() => {
    const raw = (curData as any)?.data?.results || (curData as any)?.results || (curData as any)?.data || curData;
    return Array.isArray(raw) ? raw : [];
  }, [curData]);

  const printTemplate = useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === 'en' ? 'english' : 'german';
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const invoiceObj = useMemo(() => {
    if (!rawInvoiceData) return null;
    let data = rawInvoiceData.data !== undefined ? rawInvoiceData.data : rawInvoiceData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    if (data?.id || data?.otoi_code || data?.order_id) {
      return data;
    }
    return data;
  }, [rawInvoiceData]);

  // Resolve Shipment ID
  const shipmentId = useMemo(() => {
    if (!invoiceObj) return null;
    return (
      invoiceObj?.otoi_shipment_id?.id ||
      invoiceObj?.otoi_shipment_id?.pk ||
      (typeof invoiceObj?.otoi_shipment_id === 'number' || typeof invoiceObj?.otoi_shipment_id === 'string'
        ? invoiceObj.otoi_shipment_id
        : null) ||
      invoiceObj?.shipment_id ||
      null
    );
  }, [invoiceObj]);

  // Fetch linked shipment
  const { data: rawShipmentData } = useQuery({
    queryKey: ['shipmentForInvoice', shipmentId],
    queryFn: () => tradingShipmentService.getShipmentById(shipmentId!),
    enabled: !!shipmentId,
  });

  const shipmentObj = useMemo(() => {
    if (!rawShipmentData) return null;
    const d = rawShipmentData.data !== undefined ? rawShipmentData.data : rawShipmentData;
    if (d?.results && Array.isArray(d.results) && d.results.length > 0) return d.results[0];
    if (Array.isArray(d) && d.length > 0) return d[0];
    return d;
  }, [rawShipmentData]);

  // Resolve Order ID
  const orderId = useMemo(() => {
    return (
      invoiceObj?.order_id?.id ||
      invoiceObj?.order_id?.pk ||
      (typeof invoiceObj?.order_id === 'number' || typeof invoiceObj?.order_id === 'string' ? invoiceObj.order_id : null) ||
      shipmentObj?.order_id?.id ||
      shipmentObj?.s_order_id?.id ||
      shipmentObj?.s_order_id ||
      null
    );
  }, [invoiceObj, shipmentObj]);

  // Fetch linked order
  const { data: rawOrderData } = useQuery({
    queryKey: ['tradingCustomerOrderForInvoice', orderId],
    queryFn: () => tradingOrderService.getOrderById(orderId!),
    enabled: !!orderId,
  });

  const orderObj = useMemo(() => {
    if (!rawOrderData) return null;
    const d = rawOrderData.data !== undefined ? rawOrderData.data : rawOrderData;
    if (d?.results && Array.isArray(d.results)) return d.results[0];
    if (Array.isArray(d)) return d[0];
    return d;
  }, [rawOrderData]);

  const customerObj = useMemo(() => {
    return (
      invoiceObj?.otoi_customer_id ||
      invoiceObj?.order_id?.so_cutomer_id ||
      shipmentObj?.s_cust_sup ||
      shipmentObj?.s_customer_id ||
      orderObj?.so_cutomer_id ||
      {}
    );
  }, [invoiceObj, shipmentObj, orderObj]);

  const customerCode = String(customerObj?.com_code || customerObj?.id || invoiceObj?.otoi_customer_code || shipmentObj?.s_customer_code || "-");
  const customerName = customerObj?.com_name || customerObj?.com_displayname || invoiceObj?.otoi_customer_name || shipmentObj?.s_customer_name || "";
  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = useMemo(() => {
    const raw = customerObj?.com_country;
    const val = typeof raw === 'object' && raw !== null
      ? (raw.name || raw.country_name || raw.code || '')
      : (raw ? String(raw).trim() : '');
    if (!val) return '';
    if (/^[A-Za-z]{2}$/.test(val)) {
      try {
        const displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
        return displayNames.of(val.toUpperCase()) || val;
      } catch {
        return val;
      }
    }
    return val;
  }, [customerObj]);
  const customerAddress = customerObj?.com_address || invoiceObj?.otoi_customer_address || shipmentObj?.s_customer_address || "";

  const vatId = customerObj?.com_vat_id || customerObj?.vat_id || customerObj?.com_ustid || invoiceObj?.otoi_vat_id || shipmentObj?.s_vat_id || "-";

  const processedBy = useMemo(() => {
    const sp =
      invoiceObj?.otoi_sales_person?.display_name ||
      invoiceObj?.otoi_sales_person?.username ||
      orderObj?.so_sales_person_id?.display_name ||
      orderObj?.so_sales_person_id?.username ||
      shipmentObj?.s_sales_person?.username ||
      shipmentObj?.s_sales_person?.display_name ||
      invoiceObj?.otoi_sales_person?.name ||
      invoiceObj?.created_by?.username;
    if (!sp) return "-";
    return sp;
  }, [invoiceObj, orderObj, shipmentObj]);

  const invoiceDate = useMemo(() => {
    const rawDate = invoiceObj?.otoi_invoice_date || invoiceObj?.created_date || shipmentObj?.s_date;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return language === "de" ? `${day}.${month}.${year}` : `${day}-${month}-${year}`;
      }
      return String(rawDate);
    }
    return "-";
  }, [invoiceObj, shipmentObj, language]);

  const shipmentNo = useMemo(() => {
    return (
      shipmentObj?.s_code ||
      shipmentObj?.s_inv_no ||
      invoiceObj?.otoi_shipment_id?.s_code ||
      invoiceObj?.otoi_shipment_id?.s_inv_no ||
      (typeof invoiceObj?.otoi_shipment_id === 'object' && invoiceObj?.otoi_shipment_id ? (invoiceObj.otoi_shipment_id.code || invoiceObj.otoi_shipment_id.s_code) : null) ||
      "-"
    );
  }, [shipmentObj, invoiceObj]);

  const orderNo =
    invoiceObj?.order_id?.so_code ||
    orderObj?.so_code ||
    invoiceObj?.otoi_order_no ||
    shipmentObj?.s_order_code ||
    "-";

  const confirmationNo =
    invoiceObj?.order_id?.customer_po_no ||
    invoiceObj?.order_id?.so_cus_pono ||
    orderObj?.customer_po_no ||
    orderObj?.so_cus_pono ||
    invoiceObj?.otoi_order_confirmation_no ||
    invoiceObj?.otoi_customer_po_no ||
    invoiceObj?.otoi_customer_po ||
    shipmentObj?.s_customer_po_no ||
    "-";

  const customerOrderNo = orderNo;
  const orderConfirmationNo = confirmationNo;

  const invoiceNo =
    invoiceObj?.otoi_code ||
    invoiceObj?.otoi_invoice_no ||
    "-";

  const t = translations[language];

  const paymentTerms = useMemo(() => {
    return (
      invoiceObj?.order_id?.so_cus_payment_term_id?.pt_details ||
      invoiceObj?.order_id?.so_cus_payment_term_id?.pt_name ||
      orderObj?.so_cus_payment_term_id?.pt_details ||
      orderObj?.so_cus_payment_term_id?.pt_name ||
      invoiceObj?.otoi_payment_terms ||
      ""
    );
  }, [invoiceObj, orderObj]);

  const deliveryTerms = useMemo(() => {
    return (
      invoiceObj?.order_id?.so_cus_delivery_terms ||
      orderObj?.so_cus_delivery_terms ||
      invoiceObj?.otoi_delivery_terms ||
      ""
    );
  }, [invoiceObj, orderObj]);

  // Currency resolution
  const { data: rawCurrencyData } = useQuery({
    queryKey: ['shipmentCurrencyForInvoice', shipmentId],
    queryFn: () => tradingOneOneInvoiceService.getShipmentCurrency('trading', shipmentId!),
    enabled: !!shipmentId,
  });

  const currencyVal = useMemo(() => {
    const cData: any = (rawCurrencyData as any)?.data || rawCurrencyData;
    if (cData && (cData.currency_symbol || cData.currency_code || cData.currency_id || cData.currency_name)) {
      return cData.currency_symbol || cData.currency_code || cData.currency_name || cData.currency_id;
    }
    return (
      invoiceObj?.otoi_currency ||
      invoiceObj?.currency_symbol ||
      invoiceObj?.currency ||
      invoiceObj?.currency_code ||
      invoiceObj?.order_id?.so_cus_currency ||
      invoiceObj?.order_id?.so_currency ||
      orderObj?.so_cus_currency ||
      orderObj?.so_currency ||
      orderObj?.currency_id ||
      shipmentObj?.s_currency ||
      null
    );
  }, [rawCurrencyData, invoiceObj, orderObj, shipmentObj]);

  const currencySymbol = useMemo(() => {
    const urlCurrency = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('currency') : null;
    if (!currencyVal && currencyVal !== 0) return urlCurrency || '€';
    const sym = getCurrencySymbol(currencyVal, currenciesList);
    return sym ? sym.trim() : (urlCurrency || '€');
  }, [currencyVal, currenciesList]);

  const rawDetails = useMemo(() => {
    return (
      invoiceObj?.otoi_details ||
      invoiceObj?.details ||
      invoiceObj?.items ||
      invoiceObj?.invoice_details ||
      shipmentObj?.TblShipmentDetailsTrading ||
      shipmentObj?.SD_SIDinTblShipmentDetailsTrading ||
      shipmentObj?.shipment_details ||
      orderObj?.agen_trad_po_idFROMTblMasterOrderTrading ||
      orderObj?.TblMasterOrderinMasterOrderDetails ||
      []
    );
  }, [invoiceObj, shipmentObj, orderObj]);

  const products = useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      const orderDetailsList: any[] =
        orderObj?.agen_trad_po_idFROMTblMasterOrderTrading ||
        orderObj?.TblMasterOrderinMasterOrderDetails ||
        orderObj?.order_details ||
        invoiceObj?.order_id?.agen_trad_po_idFROMTblMasterOrderTrading ||
        invoiceObj?.order_id?.order_details ||
        shipmentObj?.order_id?.agen_trad_po_idFROMTblMasterOrderTrading ||
        [];

      const invoiceShipmentAmount = parseFloat(
        invoiceObj?.otoi_shipment_amount ||
        invoiceObj?.otoi_invoice_amount ||
        "0"
      ) || 0;

      const shippedDetails = rawDetails.filter((it: any) => {
        const q = parseFloat(it.quantity || it.otoid_quantity || it.sd_quantity || "0") || 0;
        return q > 0;
      });
      const detailsToRender = shippedDetails.length > 0 ? shippedDetails : rawDetails;

      const totalAllQty = detailsToRender.reduce(
        (sum: number, it: any) => sum + (parseFloat(it.quantity || it.otoid_quantity || it.sd_quantity || "0") || 0),
        0
      );

      return detailsToRender.map((item: any, idx: number) => {
        const qtyNum = parseFloat(item.quantity || item.otoid_quantity || item.sd_quantity || "0") || 0;

        // Try to match order detail for this shipment line item
        const odId = item.sd_order_detail_id?.id || item.sd_order_detail_id || item.order_detail_id;
        const prodId = item.sd_product_id?.id || item.sd_product_id || item.product_id?.id || item.product_id;

        let matchedOD: any = null;
        if (odId) {
          matchedOD = orderDetailsList.find((od: any) => String(od.id) === String(odId));
        }
        if (!matchedOD && prodId) {
          matchedOD = orderDetailsList.find((od: any) => {
            const odProdId = od.product_id?.id || od.product_id;
            return String(odProdId) === String(prodId);
          });
        }
        if (!matchedOD && orderDetailsList[idx]) {
          matchedOD = orderDetailsList[idx];
        }

        let priceNum = parseFloat(
          item.price ||
          item.otoid_price ||
          item.sd_rate ||
          item.rate ||
          item.sd_price ||
          item.selling_price ||
          item.customer_price ||
          item.sd_order_detail_id_details?.price ||
          item.sd_order_detail_id_details?.selling_price ||
          item.sd_order_detail_id_details?.rate ||
          matchedOD?.price ||
          matchedOD?.selling_price ||
          matchedOD?.rate ||
          matchedOD?.sod_unit_price ||
          "0"
        ) || 0;

        // Fallback: If price is still 0 but we have total invoice amount and quantity
        if (priceNum === 0 && qtyNum > 0 && invoiceShipmentAmount > 0) {
          if (totalAllQty > 0) {
            priceNum = Math.round((invoiceShipmentAmount / totalAllQty) * 100) / 100;
          } else {
            priceNum = invoiceShipmentAmount;
          }
        }

        const calculatedTotal = qtyNum * priceNum;
        const totalNum = item.total !== undefined && item.total !== null && !isNaN(Number(item.total)) && Number(item.total) > 0
          ? Number(item.total)
          : (item.total_value !== undefined && item.total_value !== null && !isNaN(Number(item.total_value)) && Number(item.total_value) > 0
            ? Number(item.total_value)
            : (matchedOD?.total && Number(matchedOD.total) > 0
              ? Number(matchedOD.total)
              : calculatedTotal));

        const cleanDescVal = (v: any) => {
          const s = v !== undefined && v !== null ? String(v).trim() : '';
          return !s || s === '0' || s === '-' ? '' : s;
        };

        const productName =
          cleanDescVal(item.product_id?.p_description) ||
          cleanDescVal(item.sd_product_id_details?.p_description) ||
          cleanDescVal(matchedOD?.product_id?.p_description) ||
          cleanDescVal(item.product_id?.p_name) ||
          cleanDescVal(item.product_name) ||
          cleanDescVal(item.otoid_description) ||
          cleanDescVal(item.sd_product_id_details?.p_name) ||
          cleanDescVal(matchedOD?.product_id?.p_name) ||
          cleanDescVal(matchedOD?.od_article_name) ||
          cleanDescVal(item.description) ||
          "-";

        const materialStr =
          cleanDescVal(item.design_detail) ||
          cleanDescVal(item.material) ||
          cleanDescVal(item.otoid_material) ||
          cleanDescVal(item.sd_order_detail_id_details?.design_detail) ||
          cleanDescVal(matchedOD?.design_detail) ||
          cleanDescVal(item.sd_design_no) ||
          cleanDescVal(item.design_no) ||
          "-";

        const remarksStr =
          cleanDescVal(item.remarks) ||
          cleanDescVal(item.customer_des) ||
          cleanDescVal(item.warp) ||
          cleanDescVal(item.otoid_remarks) ||
          cleanDescVal(item.otoid_warp) ||
          cleanDescVal(item.sd_remarks) ||
          cleanDescVal(item.sd_order_detail_id_details?.customer_des) ||
          cleanDescVal(matchedOD?.customer_des) ||
          cleanDescVal(matchedOD?.remarks) ||
          cleanDescVal(matchedOD?.warp) ||
          "-";

        const uomStr =
          item.product_id?.p_uom?.uom_name ||
          item.product_id?.p_uom?.name ||
          item.sd_product_id_details?.p_uom?.uom_name ||
          matchedOD?.product_id?.p_uom?.uom_name ||
          item.uom ||
          item.uom_name ||
          item.sd_uom ||
          item.otoid_uom ||
          item.sd_order_detail_id_details?.uom ||
          matchedOD?.uom ||
          "Mtrs";

        return {
          no: idx + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (item.otoid_quantity || item.quantity || "-"),
          uom: uomStr,
          description: productName,
          material: materialStr,
          warp: remarksStr,
          rawPrice: priceNum,
          rawTotal: totalNum,
          price: priceNum > 0 ? `${priceNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : "-",
          total: totalNum > 0 ? `${totalNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : "-",
        };
      });
    }
    return [];
  }, [rawDetails, currencySymbol, orderObj, invoiceObj, shipmentObj]);

  const netValue = useMemo(() => {
    if (invoiceObj?.otoi_shipment_amount !== undefined && invoiceObj?.otoi_shipment_amount !== null && !isNaN(Number(invoiceObj.otoi_shipment_amount)) && Number(invoiceObj.otoi_shipment_amount) > 0) {
      return Number(invoiceObj.otoi_shipment_amount);
    }
    if (products.length > 0) {
      return products.reduce((sum: number, item: any) => {
        if (item.rawTotal !== undefined) {
          return sum + (Number(item.rawTotal) || 0);
        }
        const cleanStr = String(item.total || '')
          .replace(currencySymbol, '')
          .replace(/[€$₹£]/g, '')
          .replace(/\./g, '')
          .replace(',', '.')
          .trim();
        const val = parseFloat(cleanStr) || 0;
        return sum + val;
      }, 0);
    }
    return 0;
  }, [invoiceObj, products, currencySymbol]);

  const netValueStr = useMemo(() => {
    return `${netValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  }, [netValue, currencySymbol]);

  const totalValueStr = useMemo(() => {
    if (invoiceObj?.otoi_invoice_amount !== undefined && invoiceObj?.otoi_invoice_amount !== null && !isNaN(Number(invoiceObj.otoi_invoice_amount))) {
      return `${Number(invoiceObj.otoi_invoice_amount).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
    }
    return netValueStr;
  }, [invoiceObj, netValueStr, currencySymbol]);

  const taxAmountNum = useMemo(() => {
    if (invoiceObj?.otoi_tax_amount !== undefined && invoiceObj?.otoi_tax_amount !== null && !isNaN(Number(invoiceObj.otoi_tax_amount))) {
      return Number(invoiceObj.otoi_tax_amount);
    }
    return 0;
  }, [invoiceObj]);

  const taxStr = useMemo(() => {
    return `${taxAmountNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  }, [taxAmountNum, currencySymbol]);

  const clearanceAmountNum = Number(invoiceObj?.otoi_clearance_charges ?? 0) || 0;
  const clearanceIsPct = Boolean(invoiceObj?.otoi_clearance_is_percentage);
  const clearancePctNum = Number(invoiceObj?.otoi_clearance_percentage ?? 0) || 0;
  const clearanceStr = `${clearanceAmountNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  const clearanceLabel = `${language === 'de' ? 'Abfertigungsgebühren' : 'Clearance Charges'}${clearanceIsPct && clearancePctNum > 0 ? ` (${clearancePctNum}%)` : ''}`;

  const customsAmountNum = Number(invoiceObj?.otoi_customs ?? 0) || 0;
  const customsIsPct = Boolean(invoiceObj?.otoi_customs_is_percentage);
  const customsPctNum = Number(invoiceObj?.otoi_customs_percentage ?? 0) || 0;
  const customsStr = `${customsAmountNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  const customsLabel = `${language === 'de' ? 'Zollgebühren' : 'Customs'}${customsIsPct && customsPctNum > 0 ? ` (${customsPctNum}%)` : ''}`;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/trading/invoice-one-one');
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
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'xml' | null>(null);

  const handleDownloadEInvoice = async (format: 'pdf' | 'xml' = 'pdf') => {
    if (!id) return;
    try {
      setDownloadingFormat(format);
      const blob =
        format === 'pdf' && cachedPdfBlobRef.current?.lang === language
          ? cachedPdfBlobRef.current.blob
          : await tradingOneOneInvoiceService.downloadEInvoice(id, format, language);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = format === 'xml' ? 'xml' : 'pdf';
      link.setAttribute('download', `E-Invoice_${invoiceNo || id}.${ext}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`E-Invoice (${format.toUpperCase()}) downloaded successfully`);
    } catch (err: any) {
      console.error('Failed to download e-invoice:', err);
      toast.error('Failed to generate E-Invoice document');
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

  const printTimestamp = useMemo(() => {
    const now = new Date();
    return now.toLocaleString('en-US', {
      month: 'numeric',
      day: 'numeric',
      year: '2-digit',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }, []);

  const logoSrc = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/textiles.png`;
    }
    return '/textiles.png';
  }, []);

  const escapedPrintTimestamp = printTimestamp.replace(/"/g, '\\"');
  const escapedInvoiceNo = String(invoiceNo || '').replace(/"/g, '\\"');

  const paginatedProducts = useMemo(() => {
    if (!products || products.length === 0) return [[]];
    const pages: any[][] = [];
    let currentPage: any[] = [];
    let usedLines = 0;

    const estimateLines = (p: any) => {
      const fullText = [
        p.description,
        p.material && p.material !== '-' && p.material !== p.description ? p.material : '',
        p.warp && p.warp !== '-' && p.warp !== p.material && p.warp !== p.description ? p.warp : '',
      ]
        .filter(Boolean)
        .join(' ');
      return Math.max(2, Math.ceil(fullText.length / 55) + 1);
    };

    products.forEach((prod) => {
      const rowLines = estimateLines(prod);
      const maxLines = pages.length === 0 ? 22 : 40;
      if (currentPage.length > 0 && usedLines + rowLines > maxLines) {
        pages.push(currentPage);
        currentPage = [prod];
        usedLines = rowLines;
      } else {
        currentPage.push(prod);
        usedLines += rowLines;
      }
    });

    if (currentPage.length > 0) {
      pages.push(currentPage);
    }
    return pages;
  }, [products]);

  const footerHtml = useMemo(() => {
    const rawFooter = printTemplate?.footer_template;
    if (rawFooter && rawFooter.replace(/<[^>]*>/g, '').trim().length > 0 && !rawFooter.includes('61462')) {
      return rawFooter;
    }
    return defaultFooterHtml;
  }, [printTemplate, defaultFooterHtml]);

  return (
    <div className="min-h-screen bg-white font-[Arial,Helvetica,sans-serif] text-[12px] text-black">

      {/* SCREEN PREVIEW CONTAINER */}
      <div className="invoice-preview-container">

        {/* TOP TOOLBAR */}
        <div className="invoice-toolbar max-w-[1200px] mx-auto flex items-center justify-between mb-3 px-1">
          <div className="text-[16px] text-[#4d6275]">
            <b className="font-semibold">Print: </b>
            <span>OneToOne InVoice</span>
          </div>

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
                    ? "bg-[#0088cc] text-white shadow-sm"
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
                queryKey={`trading-1to1-${id}-${language}`}
                fetchPdf={() => tradingOneOneInvoiceService.downloadEInvoice(id, 'pdf', language)}
                title={`E-Invoice ${invoiceNo}`}
                iframeRef={pdfIframeRef}
                onBlobReady={(blob) => {
                  cachedPdfBlobRef.current = blob ? { lang: language, blob } : null;
                }}
              />
            </div>
          )}

          {/* SCREEN PREVIEW (Hidden — E-Invoice View only) */}
          <div className="hidden">
            {paginatedProducts.map((pageRows, pageIdx) => {
              const isFirstPage = pageIdx === 0;
              const isLastPage = pageIdx === paginatedProducts.length - 1;
              return (
                <div
                  key={`preview-page-${pageIdx}`}
                  className="bg-white border border-slate-200 shadow-sm flex flex-col min-h-[1060px]"
                >
                  {/* TOP HEADER (Date/Time left, Doc No center) */}
                  <div className="flex items-center justify-between px-[14px] pt-2 pb-1 text-[10px] text-black">
                    <span>{printTimestamp}</span>
                    <span className="font-medium">{invoiceNo}</span>
                    <span className="w-[90px]" />
                  </div>

                  <div className="flex flex-row flex-1">
                    {/* LEFT SIDEBAR */}
                    <aside
                      className="my-[10px] ml-[10px] flex w-[82px] min-w-[60px] items-center justify-center bg-[#e7f0f6] text-[28px] font-bold tracking-[4px] text-[#0876b8] select-none"
                      style={{
                        writingMode: "vertical-rl",
                        transform: "rotate(180deg)",
                      }}
                    >
                      <span>EUROTEXTILES</span>
                    </aside>

                    {/* MAIN PAGE CONTENT */}
                    <main className="min-w-0 flex-1 flex flex-col px-[14px] sm:px-[20px] pt-[14px] pb-[12px] text-black">
                      {isFirstPage && (
                        <>
                          <section className="relative flex flex-row items-start justify-between gap-4 pb-2">
                            <div className="max-w-[55%] text-[12px] leading-[17px] font-semibold text-black">
                              <div className="underline text-[12.5px] font-bold mb-0.5">
                                Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                              </div>
                              {customerName && <div className="font-bold">{customerName}</div>}
                              <div className="whitespace-pre-line font-normal text-[12px] mt-0.5 leading-[17px]">
                                {customerStreet && <div>{customerStreet},</div>}
                                {(customerZip || customerCity) ? (
                                  <div>
                                    {[customerZip, customerCity].filter(Boolean).join("  ")},
                                  </div>
                                ) : customerAddress ? (
                                  <div>{customerAddress}</div>
                                ) : null}
                                {customerCountry && <div>{customerCountry}.</div>}
                              </div>
                            </div>

                            <div className="flex flex-col items-end w-full sm:w-[420px]">
                              <div className="shrink-0 mb-3 justify-end flex">
                                <img
                                  src={logoSrc}
                                  alt="Eurotextiles Logo"
                                  loading="eager"
                                  className="h-[55px] max-w-[220px] object-contain"
                                />
                              </div>
                              <div className="w-full text-[12px] space-y-[1px] text-black">
                                <InfoRow label={t.customerCode} value={customerCode} />
                                <InfoRow label={t.vatId} value={vatId} />
                                <InfoRow label={t.date} value={invoiceDate} />
                                <InfoRow label={t.orderNo} value={orderNo} />
                                <InfoRow label={t.confirmationNo} value={confirmationNo} />
                              </div>
                            </div>
                          </section>

                          <h1 className="my-[16px] mb-[8px] text-center text-[24px] sm:text-[26px] font-bold text-black tracking-normal">
                            {t.invoice}
                          </h1>

                          <div className="text-[12px] mb-[10px] font-bold text-black">
                            {t.invoiceNoPrefix}: <b className="font-bold text-black">{invoiceNo}</b>
                          </div>
                        </>
                      )}

                      {/* TABLE */}
                      <div className="w-full my-1">
                        <table className="w-full table-fixed border-collapse text-[12px] text-black border border-black">
                          <thead>
                            <tr className="bg-white">
                              <th className="w-[45px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                                {t.sNo}
                              </th>
                              <th colSpan={2} className="w-[110px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                                {t.quantity}
                              </th>
                              <th className="border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                                {t.productDescription}
                              </th>
                              <th className="w-[85px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                                {t.price}
                              </th>
                              <th className="w-[105px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                                {t.total}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {pageRows.length > 0 ? (
                              pageRows.map((product) => (
                                <tr key={product.no}>
                                  <td className="border border-black p-[5px] text-left align-top leading-[17px] whitespace-nowrap font-normal text-black">
                                    {product.no}
                                  </td>
                                  <td className="w-[68px] border border-black p-[5px] text-right align-top leading-[17px] whitespace-nowrap font-normal text-black">
                                    {product.quantity}
                                  </td>
                                  <td className="w-[42px] border border-black p-[5px] text-center align-top leading-[17px] whitespace-nowrap font-normal text-black">
                                    {product.uom || "Mtrs"}
                                  </td>
                                  <td className="border border-black p-[5px] px-[8px] align-top text-left leading-[17px] break-words whitespace-normal overflow-hidden text-black">
                                    <div className="font-normal text-[12px] text-black leading-[17px] break-words">
                                      {product.description}
                                      {product.material && product.material !== "-" && product.material !== product.description
                                        ? ` ${product.material}`
                                        : ""}
                                    </div>
                                    {product.warp && product.warp !== "-" && product.warp !== product.material && product.warp !== product.description && (
                                      <div className="text-[12px] font-normal text-black leading-[17px] break-words mt-[2px]">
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
                              ))
                            ) : (
                              <tr>
                                <td colSpan={6} className="border border-black p-[12px] text-center text-slate-500 font-medium">
                                  No products found in invoice.
                                </td>
                              </tr>
                            )}
                          </tbody>
                          {isLastPage && (
                            <tfoot>
                              <tr>
                                <td colSpan={5} className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black">
                                  {t.netValue}
                                </td>
                                <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                                  {netValueStr}
                                </td>
                              </tr>
                              <tr>
                                <td colSpan={5} className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black">
                                  <span>
                                    {taxAmountNum > 0
                                      ? `${invoiceObj?.otoi_tax_per || 19}% ${language === 'de' ? 'USt.' : 'Vat'}`
                                      : (language === 'de' ? '0% USt.' : '0% Vat')}
                                  </span>
                                  {(!taxAmountNum || taxAmountNum === 0) && (
                                    <span className="font-normal text-[11px] ml-2 sm:ml-4">
                                      {t.taxFree}
                                    </span>
                                  )}
                                </td>
                                <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                                  {taxStr}
                                </td>
                              </tr>
                              {clearanceAmountNum > 0 && (
                                <tr>
                                  <td colSpan={5} className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black">
                                    {clearanceLabel}
                                  </td>
                                  <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                                    {clearanceStr}
                                  </td>
                                </tr>
                              )}
                              {customsAmountNum > 0 && (
                                <tr>
                                  <td colSpan={5} className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black">
                                    {customsLabel}
                                  </td>
                                  <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                                    {customsStr}
                                  </td>
                                </tr>
                              )}
                              <tr>
                                <td colSpan={5} className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black">
                                  {t.totalSum}
                                </td>
                                <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                                  {totalValueStr}
                                </td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      {isLastPage && (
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
                      )}

                      {/* FOOTER ON EVERY PREVIEW PAGE */}
                      <div className="mt-auto pt-4">
                        <div dangerouslySetInnerHTML={{ __html: footerHtml }} />
                        <div className="text-right text-[10px] text-black mt-2">
                          {pageIdx + 1}/{paginatedProducts.length}
                        </div>
                      </div>
                    </main>
                  </div>
                </div>
              );
            })}
          </div>

          {/* INVOICE PAPER (Print layout) */}
          <div className="invoice-paper hidden print:flex bg-white relative border-0 shadow-none flex-col">

            <div className="flex flex-row flex-1">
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
                    {customerName && <div className="font-bold">{customerName}</div>}
                    <div className="whitespace-pre-line font-normal text-[12px] mt-0.5 leading-[17px]">
                      {customerStreet && <div>{customerStreet},</div>}
                      {(customerZip || customerCity) ? (
                        <div>
                          {[customerZip, customerCity].filter(Boolean).join("  ")},
                        </div>
                      ) : customerAddress ? (
                        <div>{customerAddress}</div>
                      ) : null}
                      {customerCountry && <div>{customerCountry}.</div>}
                    </div>
                  </div>

                  {/* RIGHT: LOGO & CUSTOMER INFORMATION */}
                  <div className="flex flex-col items-end w-full sm:w-[420px]">
                    <div className="invoice-logo shrink-0 mb-3 justify-end flex">
                      <img
                        src={logoSrc}
                        alt="Eurotextiles Logo"
                        loading="eager"
                        className="h-[55px] max-w-[220px] object-contain"
                      />
                    </div>
                    <div className="w-full text-[12px] space-y-[1px] text-black">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.vatId} value={vatId} />
                      <InfoRow label={t.date} value={invoiceDate} />
                      <InfoRow label={t.orderNo} value={orderNo} />
                      <InfoRow label={t.confirmationNo} value={confirmationNo} />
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
                        <th className="w-[45px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.sNo}
                        </th>
                        <th colSpan={2} className="w-[110px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.quantity}
                        </th>
                        <th className="border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.productDescription}
                        </th>
                        <th className="w-[85px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.price}
                        </th>
                        <th className="w-[105px] border border-black p-[5px] text-center font-bold text-[12px] leading-[17px] text-black">
                          {t.total}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {products.length > 0 ? (
                        products.map((product) => (
                          <tr key={product.no}>
                            <td className="border border-black p-[5px] text-left align-top leading-[17px] whitespace-nowrap font-normal text-black">
                              {product.no}
                            </td>
                            <td className="w-[68px] border border-black p-[5px] text-right align-top leading-[17px] whitespace-nowrap font-normal text-black">
                              {product.quantity}
                            </td>
                            <td className="w-[42px] border border-black p-[5px] text-center align-top leading-[17px] whitespace-nowrap font-normal text-black">
                              {product.uom || "Mtrs"}
                            </td>
                            <td className="border border-black p-[5px] px-[8px] align-top text-left leading-[17px] break-words whitespace-normal overflow-hidden text-black">
                              <div className="font-normal text-[12px] text-black leading-[17px] break-words">
                                {product.description}
                                {product.material && product.material !== "-" && product.material !== product.description
                                  ? ` ${product.material}`
                                  : ""}
                              </div>
                              {product.warp && product.warp !== "-" && product.warp !== product.material && product.warp !== product.description && (
                                <div className="text-[12px] font-normal text-black leading-[17px] break-words mt-[2px]">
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
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="border border-black p-[12px] text-center text-slate-500 font-medium">
                            No products found in invoice.
                          </td>
                        </tr>
                      )}
                    </tbody>

                    <tfoot>
                      <tr>
                        <td
                          colSpan={5}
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
                          colSpan={5}
                          className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] font-bold text-left text-black"
                        >
                          <span>
                            {taxAmountNum > 0
                              ? `${invoiceObj?.otoi_tax_per || 19}% ${language === 'de' ? 'USt.' : 'Vat'}`
                              : (language === 'de' ? '0% USt.' : '0% Vat')}
                          </span>
                          {(!taxAmountNum || taxAmountNum === 0) && (
                            <span className="font-normal text-[11px] ml-2 sm:ml-4">
                              {t.taxFree}
                            </span>
                          )}
                        </td>
                        <td className="border border-black p-[5px] px-[8px] text-[12px] leading-[17px] text-right font-bold text-black whitespace-nowrap">
                          {taxStr}
                        </td>
                      </tr>
                      {clearanceAmountNum > 0 && (
                        <tr>
                          <td
                            colSpan={5}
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
                            colSpan={5}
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
                          colSpan={5}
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

                {/* INVOICE FOOTER (visible on screen) */}
                <div
                  className="invoice-footer mt-4 print:hidden"
                  dangerouslySetInnerHTML={{ __html: footerHtml }}
                />
              </div>
            </main>
            </div>

            {/* PRINT FOOTER (Repeated on every printed page) */}
            <div
              className="invoice-footer hidden print:block"
              dangerouslySetInnerHTML={{ __html: footerHtml }}
            />
          </div>
        </div>


      </div>

      {/* PRINT CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 14mm 8mm 14mm 12mm;
            @top-left {
              content: "${escapedPrintTimestamp}";
              font-family: Arial, Helvetica, sans-serif;
              font-size: 9px;
              color: #000000;
              vertical-align: bottom;
              padding-bottom: 2mm;
            }
            @top-center {
              content: "${escapedInvoiceNo}";
              font-family: Arial, Helvetica, sans-serif;
              font-size: 9px;
              color: #000000;
              vertical-align: bottom;
              padding-bottom: 2mm;
            }
            @bottom-right {
              content: counter(page) "/" counter(pages);
              font-family: Arial, Helvetica, sans-serif;
              font-size: 9px;
              color: #000000;
              vertical-align: top;
              padding-top: 2mm;
            }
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
            padding-right: 10mm !important;
            padding-top: 2mm !important;
            padding-bottom: 32mm !important;
            width: 100% !important;
          }

          /* 1st Section: Header & Logo */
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
            visibility: visible !important;
            opacity: 1 !important;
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
          .invoice-paper section.mt-4 {
            page-break-inside: auto !important;
          }

          /* FOOTER */
          .invoice-footer {
            position: fixed !important;
            bottom: 0 !important;
            left: 20mm !important;
            right: 10mm !important;
            display: block !important;
            width: auto !important;
            margin-top: 0 !important;
            border-top: 1px solid #000000 !important;
            padding-top: 2mm !important;
            background: #ffffff !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 8px !important;
            line-height: 1.25 !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            z-index: 9998 !important;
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
