"use client";

import React, { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { tradingShipmentService } from "@/services/trading/tradingShipmentService";
import { tradingOrderService } from "@/services/trading/tradingOrderService";
import { tradingScheduleService } from "@/services/trading/tradingScheduleService";
import { tradingOneOneInvoiceService } from "@/services/trading/tradingOneOneInvoiceService";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { dropdownService } from "@/services/dropdownService";
import { getCurrencySymbol } from "@/utils/currencyUtils";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

const translations = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    processedBy: "Processed By",
    date: "Date",
    customerOrderNo: "Customer PO No",
    orderConfirmationNo: "Order Confirmation No",
    invoice: "Shipment Details",
    invoiceNo: "Shipment No",
    sNo: "S.No",
    quantity: "Quantity",
    productDescription: "Product Description",
    designDetail: "DesignDetail",
    remarks: "Remarks",
    price: "Price",
    total: "Total",
    netValue: "Net Value",
    vat: "0% Vat",
    taxFree: "(Steuerfrei Innergemeinschaftliche Lieferung)",
    totalSum: "Total",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms1:
      "It is the General Terms and Conditions (GTC) of Eurotextiles GmbH & Co. KG. Downgrades of quality / quantity of goods must be given in writing before use, but in any case 7 days after receipt of the goods. Goods that are washed or washed are excluded from the complaint.",
    terms2:
      "Note according to the Federal Data Protection Act: We work with EDP and have stored your name and the data otherwise required in the context of the matter. A transmission to third does not take place.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunden Nr",
    vatId: "KD. USt-IdNr.",
    processedBy: "Bearbeitet von",
    date: "Datum",
    customerOrderNo: "Kundenbestellung Nr",
    orderConfirmationNo: "Auftragsbestätigung Nr",
    invoice: "Versanddetails",
    invoiceNo: "Lieferschein Nr",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Produktbeschreibung",
    designDetail: "designen",
    remarks: "Anmerkungen",
    price: "Einzelpreis",
    total: "Gesamtpreis",
    netValue: "Gesamt Netto",
    vat: "0% USt.",
    taxFree: "(Steuerfrei Innergemeinschftliche Lieferung)",
    totalSum: "Total",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms1:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG. Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden. Ware die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
    terms2:
      "Hinweis nach Bundesdatenschutzgesetz: Wir arbeiten mit EDV und haben Ihren Namen und die sonst im Rahmen der Angelegenheit benötigten Daten gespeichert. Eine Übermittlung an Dritte findet nicht statt.",
  },
};

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const cleanLabel = label.endsWith(":") ? label.slice(0, -1) : label;
  return (
    <div className="grid grid-cols-[155px_15px_1fr] sm:grid-cols-[175px_15px_1fr] leading-[19px] py-[1.5px] text-[12px] break-words text-[rgb(97,111,119)]">
      <span className="font-bold text-[rgb(97,111,119)]">{cleanLabel}</span>
      <span className="text-center font-bold">:</span>
      <span className="break-words font-semibold text-[rgb(97,111,119)] pl-1">{value || "-"}</span>
    </div>
  );
}

export default function ShipmentDebitNotePrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();

  const { data: invoiceData } = useQuery({
    queryKey: ["shipmentDetail", id],
    queryFn: () => tradingShipmentService.getShipmentById(id!),
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Trading One-One Invoice'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Trading One-One Invoice'),
  });

  const printTemplate = useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === 'en' ? 'english' : 'german';
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const invoiceObj = useMemo(() => {
    if (!invoiceData) return null;
    let data = invoiceData.data !== undefined ? invoiceData.data : invoiceData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    return data;
  }, [invoiceData]);

  const data = invoiceObj;

  // Resolve Order ID
  const orderId = useMemo(() => {
    return (
      data?.order_id?.id ||
      data?.order_id?.pk ||
      data?.s_order_code ||
      data?.s_order_id?.id ||
      data?.s_order_id ||
      null
    );
  }, [data]);

  // Fetch linked order
  const { data: rawOrderData } = useQuery({
    queryKey: ['tradingCustomerOrder', orderId],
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

  const orderItems = useMemo(() => {
    return (
      orderObj?.agen_trad_po_idFROMTblMasterOrderTrading ||
      orderObj?.agen_trad_po_idFROMTblMasterOrder ||
      orderObj?.TblMasterOrderinMasterOrderDetails ||
      orderObj?.TblOrderdetailsTrading ||
      orderObj?.order_details ||
      orderObj?.items ||
      orderObj?.details ||
      []
    );
  }, [orderObj]);

  // Resolve Schedule Code
  const scheduleCode = useMemo(() => {
    return (
      data?.s_schedule_id ||
      (Array.isArray(data?.s_schedules) && data.s_schedules[0]?.sh_code) ||
      null
    );
  }, [data]);

  // Fetch linked schedule
  const { data: rawScheduleData } = useQuery({
    queryKey: ['tradingScheduleByCode', scheduleCode],
    queryFn: () => tradingScheduleService.getScheduleByCode(scheduleCode!),
    enabled: !!scheduleCode,
  });

  const scheduleProducts = useMemo(() => {
    if (!rawScheduleData) return [];
    const d = rawScheduleData.data !== undefined ? rawScheduleData.data : rawScheduleData;
    return d?.products || d?.data?.products || [];
  }, [rawScheduleData]);

  // Fetch shipment currency
  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies(),
  });

  const currenciesList = useMemo(() => {
    const raw = (curData as any)?.data?.results || (curData as any)?.results || (curData as any)?.data || curData;
    return Array.isArray(raw) ? raw : [];
  }, [curData]);

  const { data: rawCurrencyData } = useQuery({
    queryKey: ['shipmentCurrency', id],
    queryFn: () => tradingOneOneInvoiceService.getShipmentCurrency('trading', id!),
    enabled: !!id,
  });

  const currencyVal = useMemo(() => {
    const cData: any = (rawCurrencyData as any)?.data || rawCurrencyData;
    if (cData && (cData.currency_symbol || cData.currency_code || cData.currency_id || cData.currency_name)) {
      return cData.currency_symbol || cData.currency_code || cData.currency_name || cData.currency_id;
    }
    if (data?.order_id?.so_cus_currency) return data.order_id.so_cus_currency;
    if (data?.order_id?.so_currency) return data.order_id.so_currency;
    if (orderObj?.so_cus_currency) return orderObj.so_cus_currency;
    if (orderObj?.so_currency) return orderObj.so_currency;
    if (orderObj?.currency_id || orderObj?.currency) return orderObj.currency_id || orderObj.currency;
    if (data?.s_currency) return data.s_currency;
    return null;
  }, [rawCurrencyData, data, orderObj]);

  const currencySymbol = useMemo(() => {
    const urlCurrency = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('currency') : null;
    if (!currencyVal && currencyVal !== 0) return urlCurrency || '€';
    return getCurrencySymbol(currencyVal, currenciesList) || urlCurrency || '€';
  }, [currencyVal, currenciesList]);

  const customerObj = data?.s_cust_sup || data?.s_customer_id || data?.order_id?.so_cutomer_id || orderObj?.so_cutomer_id || {};
  const customerName = customerObj?.com_displayname || customerObj?.com_name || data?.s_customer_name || data?.customerName || "";
  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = typeof customerObj?.com_country === 'object' && customerObj?.com_country !== null
    ? (customerObj.com_country.name || customerObj.com_country.country_name || customerObj.com_country.code || '')
    : (customerObj?.com_country ? String(customerObj.com_country) : "");
  const customerAddress = customerObj?.com_address || data?.s_customer_address || "";

  const customerCode = String(customerObj?.com_code || customerObj?.id || data?.s_customer_code || "-");
  const vatId = customerObj?.com_vat_id || customerObj?.vat_id || customerObj?.com_ustid || data?.s_vat_id || "-";

  const processedBy = useMemo(() => {
    const sp =
      data?.s_sales_person?.username ||
      data?.s_sales_person?.display_name ||
      data?.s_sales_person?.name ||
      orderObj?.so_sales_person_id?.username ||
      orderObj?.so_sales_person_id?.display_name ||
      data?.created_by?.username;
    if (!sp) return "-";
    if (sp.length <= 3) return sp.toUpperCase();
    const parts = sp.trim().split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return sp.slice(0, 2).toUpperCase();
  }, [data, orderObj]);

  const invoiceDate = useMemo(() => {
    const rawDate = data?.s_date || data?.s_inv_date || data?.created_date;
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
  }, [data]);

  const customerOrderNo =
    data?.order_id?.customer_po_no ||
    data?.order_id?.so_cus_pono ||
    orderObj?.customer_po_no ||
    orderObj?.so_cus_pono ||
    data?.s_customer_po_no ||
    data?.s_order_po_no ||
    "-";

  const orderConfirmationNo =
    data?.order_id?.so_code ||
    orderObj?.so_code ||
    data?.s_order_code ||
    data?.s_code ||
    "-";

  const invoiceNo =
    data?.s_code ||
    data?.s_debit_note_no ||
    data?.s_shipment_no ||
    "-";

  const rawItems = useMemo(() => {
    return (
      data?.TblShipmentDetailsTrading ||
      data?.SD_SIDinTblShipmentDetailsTrading ||
      data?.S_SIDinTblShipmentItemsTrading ||
      data?.shipment_details ||
      data?.details ||
      data?.items ||
      []
    );
  }, [data]);

  const products = useMemo(() => {
    if (Array.isArray(rawItems) && rawItems.length > 0) {
      return rawItems.map((item: any, index: number) => {
        const qtyNum = parseFloat(item.quantity || item.sd_quantity || "0") || 0;
        const prodId = typeof item.sd_product_id === 'object' && item.sd_product_id !== null
          ? (item.sd_product_id.id || item.sd_product_id.product_id)
          : (item.sd_product_id || item.product_id || item.product);

        // Find in Order
        const matchedOrderItem = orderItems.find((od: any) =>
          (item.sd_order_detail_id && String(od.id) === String(item.sd_order_detail_id)) ||
          (prodId && String(od.product_id?.id || od.product_id || od.od_product_id?.id || od.od_product_id) === String(prodId))
        );

        // Find in Schedule
        const matchedSchItem = scheduleProducts.find((sp: any) =>
          (item.sd_order_detail_id && String(sp.sh_order_detail_id) === String(item.sd_order_detail_id)) ||
          (prodId && String(sp.product_id?.id || sp.product_id) === String(prodId))
        );

        // Resolve Price
        let priceNum = parseFloat(
          item.sd_rate ||
          item.rate ||
          item.price ||
          item.sd_price ||
          item.customer_price ||
          item.selling_price ||
          item.sd_customer_price ||
          item.od_rate ||
          "0"
        ) || 0;

        if (priceNum <= 0 && matchedOrderItem) {
          priceNum = parseFloat(
            matchedOrderItem.customer_price ||
            matchedOrderItem.price ||
            matchedOrderItem.od_rate ||
            matchedOrderItem.selling_price ||
            matchedOrderItem.unit_price ||
            "0"
          ) || 0;
        }

        if (priceNum <= 0 && matchedSchItem) {
          priceNum = parseFloat(
            matchedSchItem.price ||
            matchedSchItem.selling_price ||
            matchedSchItem.customer_price ||
            "0"
          ) || 0;
        }

        if (priceNum <= 0 && item.sd_product_id_details) {
          priceNum = parseFloat(
            item.sd_product_id_details.p_price ||
            item.sd_product_id_details.price ||
            "0"
          ) || 0;
        }

        if (priceNum <= 0 && rawItems.length === 1 && qtyNum > 0) {
          const rawInv = parseFloat(data?.s_inv_amt || data?.c_inv_amt || "0") || 0;
          if (rawInv > 0) {
            priceNum = Number((rawInv / qtyNum).toFixed(2));
          }
        }

        const totalNum = item.total_value !== undefined && item.total_value !== null && !isNaN(Number(item.total_value)) && Number(item.total_value) > 0
          ? Number(item.total_value)
          : (qtyNum * priceNum);

        const productName =
          item.sd_product_id_details?.p_name ||
          item.sd_product_id_details?.name ||
          item.s_item_id?.p_name ||
          item.product_name ||
          matchedOrderItem?.product_name ||
          matchedOrderItem?.p_name ||
          matchedSchItem?.product_name ||
          item.description ||
          "-";

        const materialStr =
          item.sd_product_id_details?.p_description ||
          item.design_detail ||
          item.sd_design_no ||
          item.design_no ||
          item.material ||
          matchedOrderItem?.order_description ||
          matchedSchItem?.order_description ||
          (item.design_no ? `Design: ${item.design_no}` : "-");

        const remarksStr =
          item.sd_remarks ||
          item.remarks ||
          item.warp ||
          matchedOrderItem?.remarks ||
          matchedSchItem?.sh_remarks ||
          "-";

        const uomStr =
          (typeof item.sd_uom === 'object' ? item.sd_uom?.name : item.sd_uom) ||
          item.sd_product_id_details?.p_uom?.name ||
          item.sd_product_id_details?.p_uom?.uom_name ||
          item.uom ||
          matchedOrderItem?.uom?.uom_name ||
          matchedOrderItem?.uom?.name ||
          (typeof matchedOrderItem?.uom === 'string' ? matchedOrderItem.uom : '') ||
          matchedSchItem?.uom ||
          "Mtrs";

        return {
          no: index + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString("de-DE", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) : (item.quantity || "-"),
          uom: uomStr,
          description: productName,
          material: materialStr,
          warp: remarksStr,
          rawPrice: priceNum,
          rawTotal: totalNum,
          price: priceNum > 0 ? `${priceNum.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : "-",
          total: totalNum > 0 ? `${totalNum.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : "-",
        };
      });
    }
    return [];
  }, [rawItems, orderItems, scheduleProducts, currencySymbol, data]);

  const totalValueNum = useMemo(() => {
    if (data?.s_debit_note_amount !== undefined && data?.s_debit_note_amount !== null && !isNaN(Number(data.s_debit_note_amount)) && Number(data.s_debit_note_amount) > 0) {
      return Number(data.s_debit_note_amount);
    }
    if (products.length > 0) {
      const sum = products.reduce((acc, item) => acc + (item.rawTotal || 0), 0);
      if (sum > 0) return sum;
    }
    const invAmt = parseFloat(data?.s_inv_amt || data?.c_inv_amt || "0");
    if (!isNaN(invAmt) && invAmt > 0) return invAmt;
    return 0;
  }, [data, products]);

  const totalValueStr = useMemo(() => {
    return totalValueNum > 0
      ? `${totalValueNum.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`
      : `0,00 ${currencySymbol}`;
  }, [totalValueNum, currencySymbol]);

  const t = translations[language];

  const handlePrint = () => {
    window.print();
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/trading/shipment-details');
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

  const footerHtml = printTemplate?.footer_template || defaultFooterHtml;

  return (
    <div className="min-h-screen bg-white font-[Arial,Helvetica,sans-serif] text-[12px] text-[rgb(97,111,119)]">

      {/* SCREEN PREVIEW CONTAINER */}
      <div className="invoice-preview-container">

        {/* TOP TOOLBAR */}
        <div className="invoice-toolbar max-w-[1200px] mx-auto flex items-center justify-between mb-3 px-1">
          <div className="text-[16px] text-[#4d6275]">
            <b className="font-semibold">Print: </b>
            <span>Shipment Details</span>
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
            <span>{t.back}</span>
          </button>
        </div>

        {/* OUTER SHELL */}
        <div className="invoice-shell max-w-[1200px] mx-auto p-[4px] sm:p-[6px]">

          {/* LANGUAGE TABS */}
          <div className="invoice-language-tabs mb-2 flex items-center gap-1">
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

          {/* INVOICE PAPER */}
          <div className="invoice-paper flex bg-white relative min-h-[850px] border-0 shadow-none">

            {/* LEFT SIDEBAR */}
            <aside
              className="
                invoice-sidebar
                my-[10px]
                ml-[10px]
                flex
                w-[60px]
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
            <main className="min-w-0 flex-1 px-[14px] sm:px-[20px] pt-[16px] pb-[30px] text-[rgb(97,111,119)]">
              <div>

                {/* COMPANY HEADER & LOGO/CUSTOMER INFO ROW */}
                <section className="invoice-header relative flex flex-row items-start justify-between gap-4 pb-2">
                  {/* LEFT: COMPANY ADDRESS & SHIPMENT NO */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-semibold text-[rgb(97,111,119)]">
                    <div className="underline font-bold text-[rgb(97,111,119)] mb-0.5">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {customerName && <div className="font-bold">{customerName}</div>}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5">
                      {customerStreet && <div>{customerStreet}</div>}
                      {(customerCity || customerZip || customerCountry) ? (
                        <div>
                          {[customerCity, customerZip, customerCountry].filter(Boolean).join(", ")}
                        </div>
                      ) : customerAddress ? (
                        <div>{customerAddress}</div>
                      ) : null}
                    </div>
                    <div className="mt-8 text-black font-semibold">
                      {t.invoiceNo}: {invoiceNo}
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

                    <div className="w-full text-[12px] space-y-[1px] text-[rgb(97,111,119)]">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.processedBy} value={processedBy} />
                      <InfoRow label={t.date} value={invoiceDate} />
                      <InfoRow label={t.orderConfirmationNo} value={orderConfirmationNo} />
                      <InfoRow label={t.customerOrderNo} value={customerOrderNo} />
                    </div>
                  </div>
                </section>

                {/* INVOICE TITLE */}
                <h1 className="my-[25px] mb-[16px] text-center text-[16px] font-bold text-[rgb(97,111,119)] tracking-wide underline">
                  {t.invoice}
                </h1>

                {/* TABLE */}
                <div className="w-full my-2">
                  <table className="w-full table-fixed border-collapse text-[11px] text-[rgb(97,111,119)] border border-[#9da6ad]">
                    <thead>
                      <tr className="bg-[#f7fafc]">
                        <th className="w-[35px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.sNo}
                        </th>
                        <th className="w-[95px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.quantity}
                        </th>
                        <th className="w-[120px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.productDescription}
                        </th>
                        <th className="border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.designDetail}
                        </th>
                        <th className="border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.remarks}
                        </th>
                        <th className="w-[75px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.price}
                        </th>
                        <th className="w-[95px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.total}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {products.length > 0 ? (
                        products.map((product) => (
                          <tr key={product.no}>
                            <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                              {product.no}
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                              {product.quantity} {product.uom || "Mtrs"}
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                              <div className="font-semibold text-[rgb(97,111,119)] mb-[4px] leading-[17px] break-words">
                                {product.description}
                              </div>
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                              <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] leading-[15px] break-words">
                                {product.material}
                              </div>
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                              <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] leading-[15px] break-words">
                                {product.warp}
                              </div>
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                              {product.price}
                            </td>
                            <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                              {product.total}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="border border-[#9da6ad] p-[12px] text-center text-slate-500 font-medium">
                            No products found in shipment.
                          </td>
                        </tr>
                      )}
                    </tbody>

                    <tfoot>
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-[#9da6ad] p-[5px] px-[8px] font-bold text-left text-[rgb(97,111,119)]"
                        >
                          {t.totalSum}
                        </td>
                        <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                          {totalValueStr}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* TERMS & REMARKS SECTION */}
                <section className="mt-5 mb-6 text-[10.5px] leading-[17px] font-medium text-[rgb(97,111,119)] space-y-2">
                  <p className="my-[8px] whitespace-pre-line">
                    {t.terms1}
                  </p>
                  <p className="my-[8px] whitespace-pre-line">
                    {t.terms2}
                  </p>
                </section>

                {/* DIVIDER LINE */}
                <div className="border-t border-[#9da6ad] my-4 print:hidden" />

                {/* SCREEN FOOTER */}
                <div
                  className="print:hidden mt-2"
                  dangerouslySetInnerHTML={{ __html: footerHtml }}
                />
              </div>
            </main>

            {/* PRINT FOOTER (Repeated in PDF print) */}
            <div
              className="invoice-print-footer hidden print:block"
              dangerouslySetInnerHTML={{ __html: footerHtml }}
            />
          </div>
        </div>

        {/* BOTTOM PRINT BUTTON */}
        <div className="flex justify-center items-center my-6 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="cursor-pointer bg-[#5cb85c] hover:bg-[#4cae4c] text-white font-semibold text-[13px] px-8 py-2 rounded transition-all shadow-md active:scale-95 border-0"
          >
            Print
          </button>
        </div>
      </div>

      {/* PRINT CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 15mm 10mm 40mm 15mm;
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

          /* 1st Section: Header & Logo / Customer Info (Flexbox: left company header, right logo + info) */
          .invoice-header {
            display: flex !important;
            flex-direction: row !important;
            justify-content: space-between !important;
            align-items: flex-start !important;
            width: 100% !important;
            margin-bottom: 4mm !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .invoice-company-header {
            max-width: 55% !important;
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

          .invoice-paper main {
            padding-left: 20mm !important;
            padding-right: 15mm !important;
            padding-top: 5mm !important;
            padding-bottom: 35mm !important;
            width: 100% !important;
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
          .invoice-print-footer {
            position: fixed !important;
            left: 20mm !important;
            right: 15mm !important;
            bottom: 6mm !important;
            width: calc(100% - 35mm) !important;
            background: #ffffff !important;
            border-top: 1px solid #9da6ad !important;
            padding-top: 3mm !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 9px !important;
            line-height: 1.25 !important;
            z-index: 9999 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .invoice-print-footer table {
            width: 100% !important;
            border: none !important;
            margin: 0 !important;
          }

          .invoice-print-footer td {
            border: none !important;
            padding: 0 3mm !important;
            vertical-align: top !important;
            font-size: 9px !important;
            line-height: 1.3 !important;
          }

          .invoice-print-footer td:first-child {
            padding-left: 0 !important;
          }

          .invoice-print-footer td:last-child {
            padding-right: 0 !important;
          }

          .invoice-print-footer a {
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
