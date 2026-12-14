"use client";

import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { dropdownService } from "@/services/dropdownService";
import { getCurrencySymbol } from "@/utils/currencyUtils";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

type TranslationSchema = {
  back: string;
  customerCode: string;
  vatId: string;
  processedBy: string;
  date: string;
  orderConfirmationNo: string;
  customerOrderNo: string;
  invoice: string;
  invoiceNo: string;
  sNo: string;
  quantity: string;
  productDescription: string;
  price: string;
  total: string;
  netValue: string;
  vat: string;
  totalSum: string;
  paymentTerms: string;
  deliveryTerms: string;
  remarks: string;
  companyName: string;
  terms: string;
};

const translations: Record<Language, TranslationSchema> = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    processedBy: "Processed by",
    date: "Date",
    orderConfirmationNo: "Order Confirmation no",
    customerOrderNo: "Customer Order No",
    invoice: "Order Confirmation",
    invoiceNo: "Order Confirmation No",
    sNo: "S.No",
    quantity: "Quantity",
    productDescription: "Product Description",
    price: "Price",
    total: "Total",
    netValue: "Net Value",
    vat: "19% Vat",
    totalSum: "Total",
    paymentTerms: "Payment Terms",
    deliveryTerms: "Delivery",
    remarks: "Remarks",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Our general terms of business apply\nAny general variation have to be notified to us before the goods but not later than 7 days on receipt of the goods.\nNo claims will be accepted after washing/using the goods.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunde Nr",
    vatId: "KD. USt-IdNr.",
    processedBy: "Bearbeitet Von",
    date: "Datum",
    orderConfirmationNo: "Auftragsbestätigung Nr",
    customerOrderNo: "Kundenbestellung Nr",
    invoice: "Auftragsbestätigung",
    invoiceNo: "Auftragsbestätigung Nr",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Produktbeschreibung",
    price: "Einzelpreis",
    total: "Gesamtpreis",
    netValue: "Gesamt Netto",
    vat: "19% USt.",
    totalSum: "Gesamt",
    paymentTerms: "Zahlungsbedingungen",
    deliveryTerms: "Lieferung",
    remarks: "Bemerkungen",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG.\nAbweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden.\nWare die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
  },
};

const defaultSampleProducts = [
  {
    no: 1,
    quantity: "270,00",
    uom: "Pcs",
    description: "Tischwäsche CLASSIC  130 x 280 cm  100% Baumwolle/Cotton, 205 g/m², 2 seitig gesäumt, Dessin: Atlaskante",
    material: "VE: 30 St./Krt. KW 34",
    warp: "",
    price: "6,40 €",
    total: "1.728,00 €",
  },
  {
    no: 2,
    quantity: "305,00",
    uom: "Mtrs",
    description: "Meterware - 130 cm Breite - 100% Baumwolle/Cotton, NE 30/2 x NE 30/2, 83/50, auf Rollen á 50 lfm",
    material: "KW 34",
    warp: "",
    price: "2,23 €",
    total: "680,15 €",
  },
];

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="grid grid-cols-[145px_15px_1fr] sm:grid-cols-[165px_15px_1fr] leading-[19px] py-[1.5px] text-[12px] break-words text-[rgb(97,111,119)]">
      <span className="font-bold text-[rgb(97,111,119)]">{label}</span>
      <span className="text-center font-bold">:</span>
      <span className="break-words font-semibold text-[rgb(97,111,119)] pl-1">{value || "-"}</span>
    </div>
  );
}

export default function StoreOrderPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();

  const { data: rawOrderData } = useQuery({
    queryKey: ['storeOrder', id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblmasterorderstore/?id=${id}`);
        return response;
      } catch (err) {
        console.error("Failed to fetch store order", err);
        return null;
      }
    },
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Store Order'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Store Order'),
  });

  const printTemplate = React.useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === 'en' ? 'english' : 'german';
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const orderObj = React.useMemo(() => {
    if (!rawOrderData) return null;
    let data = rawOrderData.data !== undefined ? rawOrderData.data : rawOrderData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    if (data?.id || data?.so_code) {
      return data;
    }
    return data;
  }, [rawOrderData]);

  const customerObj = orderObj?.so_cutomer_id || orderObj?.so_customer_id || {};
  const customerCode = String(
    customerObj?.com_code ||
    customerObj?.id ||
    orderObj?.so_customer_code ||
    ""
  );
  const customerName =
    customerObj?.com_displayname ||
    customerObj?.com_name ||
    orderObj?.so_customer_name ||
    "";
  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = typeof customerObj?.com_country === 'object' && customerObj?.com_country !== null
    ? (customerObj.com_country.name || customerObj.com_country.country_name || customerObj.com_country.code || '')
    : (customerObj?.com_country ? String(customerObj.com_country) : "");
  const customerAddress = customerObj?.com_address || orderObj?.so_customer_address || "";
  const vatId =
    customerObj?.com_vat_id ||
    customerObj?.vat_id ||
    customerObj?.com_ustid ||
    orderObj?.so_vat_id ||
    "";

  const processedBy = React.useMemo(() => {
    const sp =
      orderObj?.so_sales_person_id?.username ||
      orderObj?.so_sales_person_id?.display_name ||
      orderObj?.so_sales_person_id?.first_name ||
      orderObj?.created_by?.username ||
      orderObj?.created_by?.display_name ||
      "RJ";
    return sp;
  }, [orderObj]);

  const invoiceDate = React.useMemo(() => {
    const rawDate = orderObj?.so_order_date || orderObj?.created_date;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
      }
      return rawDate;
    }
    return "18-08-2026";
  }, [orderObj]);

  const orderConfirmationNo = orderObj?.so_code || "ORD073711";
  const customerOrderNo = orderObj?.so_cus_pono || "1096147 01-02";

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies(),
  });

  const currenciesList = React.useMemo(() => {
    const raw = (curData as any)?.data?.results || (curData as any)?.results || (curData as any)?.data || curData;
    return Array.isArray(raw) ? raw : [];
  }, [curData]);

  const currencySymbol = React.useMemo(() => {
    const urlCurrency = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('currency') : null;
    const cur = orderObj?.so_cus_currency || orderObj?.currency_symbol || orderObj?.currency_id || orderObj?.currency;
    if (!cur && cur !== 0) return urlCurrency || "€";
    return getCurrencySymbol(cur, currenciesList) || urlCurrency || '€';
  }, [orderObj, currenciesList]);

  const t = translations[language];

  const paymentTerms = React.useMemo(() => {
    return (
      orderObj?.so_cus_payment_term_id?.pt_details ||
      orderObj?.so_cus_payment_term_id?.pt_name ||
      "Netto umgehend nach Übergang der Ware in Ihren Besitz"
    );
  }, [orderObj]);

  const deliveryTerms = React.useMemo(() => {
    return (
      orderObj?.so_cus_delivery_terms ||
      "Herkunft: Indien (Abwicklung über Eurotextiles), Fracht: CIF Hamburg ( Unverzollt und Unversteuert) Verzollung: Die Verzollung Wird von Eurotextiles durchgeführt und Zollner in Rechnung gestellt LIEFERUNG PER Spedition /UPS"
    );
  }, [orderObj]);

  const remarks = React.useMemo(() => {
    return orderObj?.so_remarks || "Label/ Etikett: Ohne Zollner Label , ET Standardware";
  }, [orderObj]);

  const rawDetails = React.useMemo(() => {
    return (
      orderObj?.agen_trad_po_idFROMTblMasterOrderStore ||
      orderObj?.details ||
      orderObj?.items ||
      orderObj?.order_details
    );
  }, [orderObj]);

  const products = React.useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.map((item: any, idx: number) => {
        const qtyNum = Number(item.quantity || item.pending_quantity || item.pd_quantity || 0);
        const priceNum = Number(item.price || item.selling_price || item.pd_unit_price || 0);
        const calculatedTotal = qtyNum * priceNum;
        const totalNum = item.total !== undefined && item.total !== null && !isNaN(Number(item.total)) && Number(item.total) > 0
          ? Number(item.total)
          : calculatedTotal;

        const uomVal = item.packing || (item.uom === '1' ? 'Pcs' : (typeof item.uom === 'object' ? item.uom?.uom_name : (item.uom || 'Pcs')));

        return {
          no: idx + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (item.quantity || "0,00"),
          uom: uomVal,
          description: item.order_description || item.description || item.product_name || item.product_id?.p_name || "",
          material: item.design_detail || item.material || "",
          warp: (item.customer_des && item.customer_des !== '0' && item.customer_des !== 0) ? item.customer_des : (item.ve_info || ""),
          price: priceNum > 0 ? `${priceNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
          total: totalNum > 0 ? `${totalNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
        };
      });
    }

    return defaultSampleProducts;
  }, [rawDetails, currencySymbol]);

  const taxApplicable = orderObj?.so_tax_applicable !== undefined ? Boolean(orderObj.so_tax_applicable) : true;
  const taxPercent = taxApplicable ? 19 : 0;

  const netValue = React.useMemo(() => {
    if (products.length > 0) {
      return products.reduce((sum, item) => {
        const cleanVal = item.total.replace(currencySymbol, '').trim();
        const val = parseFloat(cleanVal.replace(/\./g, '').replace(',', '.')) || 0;
        return sum + val;
      }, 0);
    }
    return 2408.15;
  }, [products, currencySymbol]);

  const taxAmount = (netValue * taxPercent) / 100;
  const totalValue = netValue + taxAmount;

  const netValueStr = `${netValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  const taxAmountStr = `${taxAmount.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  const totalValueStr = `${totalValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/store/order');
    }
  };

  const handlePrint = () => {
    window.print();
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
            <b className="font-semibold">Print </b>
            <span>Order</span>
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
                  {/* LEFT: COMPANY ADDRESS & CUSTOMER */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-semibold text-[rgb(97,111,119)]">
                    <div className="underline font-bold text-[rgb(97,111,119)] mb-0.5 text-[11px]">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {customerName && <div className="font-bold text-[12px] text-[rgb(97,111,119)] mt-0.5">{customerName}</div>}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5 text-[rgb(97,111,119)]">
                      {customerStreet && <div>{customerStreet}</div>}
                      {(customerCity || customerZip || customerCountry) ? (
                        <div>
                          {[customerCity, customerZip, customerCountry].filter(Boolean).join(", ")}
                        </div>
                      ) : customerAddress ? (
                        <div>{customerAddress}</div>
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

                    <div className="w-full text-[12px] space-y-[1px] text-[rgb(97,111,119)]">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.vatId} value={vatId} />
                      <InfoRow label={t.processedBy} value={processedBy} />
                      <InfoRow label={t.date} value={invoiceDate} />
                      <InfoRow label={t.orderConfirmationNo} value={orderConfirmationNo} />
                      <InfoRow label={t.customerOrderNo} value={customerOrderNo} />
                    </div>
                  </div>
                </section>

                {/* INVOICE TITLE */}
                <h1 className="my-[20px] mb-[12px] text-center text-[18px] font-bold text-[rgb(97,111,119)] tracking-wide">
                  {t.invoice}
                </h1>

                {/* ORDER CONFIRMATION NUMBER */}
                <div className="text-[12px] mb-[12px] font-semibold text-[rgb(97,111,119)]">
                  {t.invoiceNo}: <b className="font-bold text-[#3a4d5e]">{orderConfirmationNo}</b>
                </div>

                {/* TABLE */}
                <div className="w-full my-2">
                  <table className="w-full table-fixed border-collapse text-[11px] text-[rgb(97,111,119)] border border-[#9da6ad]">
                    <thead>
                      <tr className="bg-[#f7fafc]">
                        <th className="w-[40px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.sNo}
                        </th>
                        <th className="w-[95px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.quantity}
                        </th>
                        <th className="border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.productDescription}
                        </th>
                        <th className="w-[90px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.price}
                        </th>
                        <th className="w-[115px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                          {t.total}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {products.map((product) => (
                        <tr key={product.no}>
                          <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                            {product.no}
                          </td>
                          <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                            {product.quantity} {product.uom || "Pcs"}
                          </td>
                          <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                            <div className="font-semibold text-[rgb(97,111,119)] mb-[4px] leading-[17px] break-words">
                              {product.description}
                            </div>
                            {product.material && (
                              <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] mb-[3px] leading-[15px] break-words">
                                {product.material}
                              </div>
                            )}
                            {product.warp && (
                              <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] leading-[15px] break-words">
                                {product.warp}
                              </div>
                            )}
                          </td>
                          <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                            {product.price}
                          </td>
                          <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                            {product.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>

                    <tfoot>
                      <tr>
                        <td colSpan={4} className="border border-[#9da6ad] p-[5px] px-[8px] font-bold text-left text-[rgb(97,111,119)]">
                          {t.netValue}
                        </td>
                        <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                          {netValueStr}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="border border-[#9da6ad] p-[5px] px-[8px] font-bold text-left text-[rgb(97,111,119)]">
                          <span>{t.vat}</span>
                        </td>
                        <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                          {taxAmountStr}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={4} className="border border-[#9da6ad] p-[5px] px-[8px] font-bold text-left text-[rgb(97,111,119)]">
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
                <section className="mt-4 mb-4 text-[10.5px] leading-[17px] font-medium text-[rgb(97,111,119)] space-y-1.5">
                  {paymentTerms && (
                    <p className="my-[3px]"><b className="font-bold">{t.paymentTerms} :</b> {paymentTerms}</p>
                  )}
                  {deliveryTerms && (
                    <p className="my-[3px]"><b className="font-bold">{t.deliveryTerms}:</b> {deliveryTerms}</p>
                  )}
                  {remarks && (
                    <div className="my-[3px]">
                      <b className="font-bold">{t.remarks}: </b>
                      <span className="whitespace-pre-line">{remarks}</span>
                    </div>
                  )}

                  <div className="pt-4 text-[11px] text-[rgb(97,111,119)]">
                    <div className="w-[160px] border-b border-[#9da6ad] mb-1"></div>
                    <div className="font-bold">{t.companyName}</div>
                  </div>

                  <div className="pt-2 whitespace-pre-line text-[10px] leading-[15px] text-[rgb(97,111,119)]">
                    {t.terms}
                  </div>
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

          /* Hide UI elements */
          nav, header, aside:not(.invoice-sidebar), .print\\:hidden {
            display: none !important;
          }

          .invoice-toolbar, .invoice-language-tabs {
            display: none !important;
          }

          .invoice-preview-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .invoice-shell {
            max-width: 100% !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }

          .invoice-paper {
            border: none !important;
            box-shadow: none !important;
            min-height: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
          }

          .invoice-sidebar {
            display: flex !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .invoice-print-footer {
            display: block !important;
            position: fixed !important;
            bottom: 0 !important;
            left: 0 !important;
            right: 0 !important;
            width: 100% !important;
            background: white !important;
          }

          table {
            page-break-inside: auto !important;
          }

          tr {
            page-break-inside: avoid !important;
            page-break-after: auto !important;
          }

          thead {
            display: table-header-group !important;
          }

          tfoot {
            display: table-footer-group !important;
          }
        }
      `}</style>
    </div>
  );
}
