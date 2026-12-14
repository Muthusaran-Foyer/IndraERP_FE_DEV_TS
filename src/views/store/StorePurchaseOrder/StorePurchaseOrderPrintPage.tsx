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
  purchaseOrderNo: string;
  salesContractNo: string;
  salesContractDate: string;
  invoice: string;
  invoiceNo: string;
  sNo: string;
  quantity: string;
  productDescription: string;
  price: string;
  total: string;
  totalSum: string;
  paymentTerms: string;
  deliveryTerms: string;
  specialInstructions: string;
  termsAndConditions: string;
  companyName: string;
  terms: string;
};

const translations: Record<Language, TranslationSchema> = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat ID.",
    processedBy: "Processed by",
    date: "Date",
    purchaseOrderNo: "Purchase Order No",
    salesContractNo: "Sales Contract No",
    salesContractDate: "Sales Contract Date",
    invoice: "Purchase Order confirmation",
    invoiceNo: "Purchase Order No",
    sNo: "S.No",
    quantity: "Quantity",
    productDescription: "Product Description",
    price: "Price",
    total: "Total",
    totalSum: "Total",
    paymentTerms: "Payment Terms",
    deliveryTerms: "Delivery Terms",
    specialInstructions: "Special Instructions",
    termsAndConditions: "Terms and Conditions",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Our general terms of business apply\nAny general variation have to be notified to us before the goods but not later than 7 days on receipt of the goods.\nNo claims will be accepted after washing/using the goods.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunde Nr",
    vatId: "KD. USt IdNr.",
    processedBy: "Bearbeitet von",
    date: "Datum",
    purchaseOrderNo: "Bestätigung Nr",
    salesContractNo: "Kaufvertrag Nr",
    salesContractDate: "Kaufvertragsdatum",
    invoice: "Auftragsbestätigung",
    invoiceNo: "Bestätigung Nr",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Produktbeschreibung",
    price: "Einzelpreis",
    total: "Gesamtpreis",
    totalSum: "Gesamt",
    paymentTerms: "Zahlungsbedingungen",
    deliveryTerms: "Lieferbedingungen",
    specialInstructions: "spezielle Anweisungen",
    termsAndConditions: "Geschäftsbedingungen",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG.\nAbweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden.\nWare die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
  },
};

const defaultSampleProducts = [
  {
    no: 1,
    quantity: "0,00",
    uom: "Mtrs",
    description: "Meterware - 130 cm Breite - 100% Baumwolle/Cotton, NE 30/2 x NE 30/2, 83/50, auf Rollen á 50 lfm -",
    price: "1,61 €",
    total: "0,00 €",
  },
  {
    no: 2,
    quantity: "0,00",
    uom: "Mtrs",
    description: "Meterware, Uni-Glatt, Breite 140 cm - 100% Baumwolle/Cotton, Nm 50/2 x Nm 50/2 gekämmt, 205 g/m², Farbe Weiß, doubliert, auf Rollen, max. 40-50 lfm/Roll -",
    price: "1,53 €",
    total: "0,00 €",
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
      <span className="break-words font-semibold text-[rgb(97,111,119)] pl-1">{value || ""}</span>
    </div>
  );
}

export default function StorePurchaseOrderPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();

  const { data: rawOrderData } = useQuery({
    queryKey: ['storePurchaseOrder', id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tblpurchaseorderheaderstore/?id=${id}`);
        return response;
      } catch (err) {
        console.error("Failed to fetch store purchase order", err);
        return null;
      }
    },
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Store PO'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Store PO'),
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
    if (data?.id || data?.po_code) {
      return data;
    }
    return data;
  }, [rawOrderData]);

  const supplierObj = orderObj?.po_supplierkey || {};
  const customerCode = String(
    supplierObj?.com_code ||
    supplierObj?.id ||
    ""
  );
  const supplierName =
    supplierObj?.com_displayname ||
    supplierObj?.com_name ||
    "";
  const supplierStreet = supplierObj?.com_street || "";
  const supplierCity = supplierObj?.com_city || "";
  const supplierZip = supplierObj?.com_zip || "";
  const supplierCountry = typeof supplierObj?.com_country === 'object' && supplierObj?.com_country !== null
    ? (supplierObj.com_country.name || supplierObj.com_country.country_name || supplierObj.com_country.code || '')
    : (supplierObj?.com_country ? String(supplierObj.com_country) : "");
  const supplierAddress = supplierObj?.com_address || orderObj?.po_supplier_address || "";
  const vatId =
    supplierObj?.com_vat_id ||
    supplierObj?.vat_id ||
    supplierObj?.com_ustid ||
    "";

  const processedBy = React.useMemo(() => {
    const sp =
      orderObj?.last_updated_by?.username ||
      orderObj?.created_by?.username ||
      orderObj?.po_approver ||
      "";
    return sp;
  }, [orderObj]);

  const invoiceDate = React.useMemo(() => {
    const rawDate = orderObj?.po_date || orderObj?.created_date;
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
    return "17-08-2026";
  }, [orderObj]);

  const purchaseOrderNo = orderObj?.po_code || (orderObj?.id ? `PO${String(orderObj.id).padStart(6, '0')}` : "PO000001");
  const salesContractNo = String(orderObj?.po_sc_no || orderObj?.po_order_reference?.so_code || "22");

  const salesContractDate = React.useMemo(() => {
    const rawDate = orderObj?.po_sc_date || orderObj?.po_date;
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
    const cur = orderObj?.po_currency_key || orderObj?.currency_symbol || orderObj?.currency_id || orderObj?.currency;
    if (!cur && cur !== 0) return urlCurrency || "€";
    return getCurrencySymbol(cur, currenciesList) || urlCurrency || '€';
  }, [orderObj, currenciesList]);

  const t = translations[language];

  const paymentTerms = React.useMemo(() => {
    return (
      orderObj?.po_payment_terms?.pt_details ||
      orderObj?.po_payment_terms?.pt_name ||
      "30 Tage Netto"
    );
  }, [orderObj]);

  const deliveryTerms = React.useMemo(() => {
    return (
      orderObj?.po_delivery_shedule ||
      orderObj?.po_delivery_terms ||
      ""
    );
  }, [orderObj]);

  const specialInstructions = React.useMemo(() => {
    return orderObj?.po_special_instruction || "";
  }, [orderObj]);

  const termsAndConditions = React.useMemo(() => {
    return orderObj?.po_termsand_conditions || "";
  }, [orderObj]);

  const rawDetails = React.useMemo(() => {
    return (
      orderObj?.PD_PIDinTblPurchaseorderdetailsStore ||
      orderObj?.details ||
      orderObj?.items ||
      orderObj?.po_details
    );
  }, [orderObj]);

  const products = React.useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.map((item: any, idx: number) => {
        const qtyNum = Number(item.pd_quantity || item.quantity || 0);
        const priceNum = Number(item.pd_unit_price || item.price || 0);
        const calculatedTotal = qtyNum * priceNum;
        const totalNum = item.pd_total_amount !== undefined && item.pd_total_amount !== null && !isNaN(Number(item.pd_total_amount)) && Number(item.pd_total_amount) > 0
          ? Number(item.pd_total_amount)
          : calculatedTotal;

        const uomVal = item.pd_uom || item.uom || item.packing || "Mtrs";

        return {
          no: idx + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (item.pd_quantity || "0,00"),
          uom: uomVal,
          description: item.supplier_des || item.order_description || item.description || item.pd_article_no || item.product_name || "",
          price: priceNum > 0 ? `${priceNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
          total: totalNum > 0 ? `${totalNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
        };
      });
    }

    return defaultSampleProducts;
  }, [rawDetails, currencySymbol]);

  const totalValue = React.useMemo(() => {
    if (orderObj?.po_total_amount !== undefined && orderObj?.po_total_amount !== null && !isNaN(Number(orderObj.po_total_amount)) && Number(orderObj.po_total_amount) > 0) {
      return Number(orderObj.po_total_amount);
    }
    if (products.length > 0) {
      return products.reduce((sum, item) => {
        const cleanVal = item.total.replace(currencySymbol, '').trim();
        const val = parseFloat(cleanVal.replace(/\./g, '').replace(',', '.')) || 0;
        return sum + val;
      }, 0);
    }
    return 0.00;
  }, [orderObj, products, currencySymbol]);

  const totalValueStr = `${totalValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/store/purchase-order');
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
            <span>Purchase Order</span>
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
                  {/* LEFT: COMPANY ADDRESS & SUPPLIER */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-semibold text-[rgb(97,111,119)]">
                    <div className="underline font-bold text-[rgb(97,111,119)] mb-0.5 text-[11px]">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {supplierName && <div className="font-bold text-[12px] text-[rgb(97,111,119)] mt-0.5">{supplierName}</div>}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5 text-[rgb(97,111,119)]">
                      {supplierStreet && <div>{supplierStreet}</div>}
                      {(supplierCity || supplierZip || supplierCountry) ? (
                        <div>
                          {[supplierCity, supplierZip, supplierCountry].filter(Boolean).join(", ")}
                        </div>
                      ) : supplierAddress ? (
                        <div>{supplierAddress}</div>
                      ) : null}
                    </div>
                  </div>

                  {/* RIGHT: LOGO & SUPPLIER INFORMATION */}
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
                      <InfoRow label={t.purchaseOrderNo} value={purchaseOrderNo} />
                      <InfoRow label={t.salesContractNo} value={salesContractNo} />
                      <InfoRow label={t.salesContractDate} value={salesContractDate} />
                    </div>
                  </div>
                </section>

                {/* INVOICE TITLE */}
                <h1 className="my-[20px] mb-[12px] text-center text-[18px] font-bold text-[rgb(97,111,119)] tracking-wide">
                  {t.invoice}
                </h1>

                {/* PURCHASE ORDER NUMBER */}
                <div className="text-[12px] mb-[12px] font-semibold text-[rgb(97,111,119)]">
                  {t.invoiceNo} : <b className="font-bold text-[#3a4d5e]">{purchaseOrderNo}</b>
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
                            {product.quantity} {product.uom || "Mtrs"}
                          </td>
                          <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                            <div className="font-semibold text-[rgb(97,111,119)] mb-[4px] leading-[17px] break-words">
                              {product.description}
                            </div>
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
                  <p className="my-[3px]"><b className="font-bold">{t.paymentTerms} :</b> {paymentTerms}</p>
                  <p className="my-[3px]"><b className="font-bold">{t.deliveryTerms}:</b> {deliveryTerms}</p>
                  <p className="my-[3px]"><b className="font-bold">{t.specialInstructions}:</b> {specialInstructions}</p>
                  <p className="my-[3px]"><b className="font-bold">{t.termsAndConditions}:</b> {termsAndConditions}</p>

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
