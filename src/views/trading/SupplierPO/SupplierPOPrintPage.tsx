"use client";

import React, { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supplierPOService } from "@/services/trading/supplierPOService";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { dropdownService } from "@/services/dropdownService";
import { useStore } from "@/store/useStore";
import { getCurrencySymbol } from "@/utils/currencyUtils";

type Language = "en" | "de";

const translations = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    processedBy: "Processed by",
    date: "Date",
    purchaseOrderNo: "Purchase Order No",
    salesContractNo: "Sales contract No",
    salesContractDate: "Sales contract Date",
    customerOrderNo: "Customer Order No",
    invoice: "Purchase Order confirmation",
    invoiceNo: "Purchase Order No",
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
    specialInstructions: "Special Instructions",
    termsAndConditions: "Terms and Conditions",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Our general terms of business apply.\nAny general variation have to be notified to us before the goods but not later than 7 days on receipt of the goods.\nNo claims will be accepted after washing/using the goods.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunde Nr",
    vatId: "KD. USt-IdNr.",
    processedBy: "Bearbeitet Von",
    date: "Datum",
    purchaseOrderNo: "Kaufvertrag-Nr.",
    salesContractNo: "Kaufvertrags-Nr.",
    salesContractDate: "Kaufvertragsdatum",
    customerOrderNo: "Kunden bestellung Nr",
    invoice: "Auftragsbestätigung",
    invoiceNo: "Auftragsbestätigung Nr",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Produktbeschreibung",
    price: "Einzelpreis",
    total: "Gesamtpreis",
    netValue: "Gesamt Netto",
    vat: "0% USt.",
    taxFree: "(Steuerfrei Innergemeinschftliche Lieferung)",
    totalSum: "Gesamt",
    paymentTerms: "Zahlungsbedingungen",
    deliveryTerms: "Lieferung",
    specialInstructions: "Besondere Anweisungen",
    termsAndConditions: "Allgemeine Geschäftsbedingungen",
    companyName: "Eurotextiles GmbH & Co. KG",
    terms:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG.\nAbweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden.\nWare die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
  },
};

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

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }
  return dateStr;
};

export default function SupplierPOPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();

  const { data: rawOrderData } = useQuery({
    queryKey: ['tradingSupplierPO', id],
    queryFn: () => supplierPOService.getPOById(id!),
    enabled: !!id,
  });

  const { data: rawTemplateData } = useQuery({
    queryKey: ['printTemplate', 'Trading One-One Invoice'],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType('Trading One-One Invoice'),
  });

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const { data: uomData } = useQuery({
    queryKey: ['uoms'],
    queryFn: () => dropdownService.getUomDropdown()
  });

  const { data: curData } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => dropdownService.getCurrencies()
  });

  const productsList = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  const uomsList = useMemo(() => {
    return Array.isArray(uomData) ? uomData : uomData?.data || [];
  }, [uomData]);

  const currenciesList = useMemo(() => {
    const raw = curData?.data?.results || curData?.results || curData?.data || curData;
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

  const orderObj = useMemo(() => {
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

  const supplier = orderObj?.po_supplierkey || {};
  const supplierName = supplier?.com_name || supplier?.com_displayname || orderObj?.po_supplier_name || "";
  const supplierStreet = supplier?.com_street || "";
  const supplierCity = supplier?.com_city || "";
  const supplierZip = supplier?.com_zip || "";
  const supplierCountry = typeof supplier?.com_country === 'object' && supplier?.com_country !== null
    ? (supplier?.com_country.name || supplier?.com_country.country_name || supplier?.com_country.code || '')
    : (supplier?.com_country ? String(supplier?.com_country) : "");
  const supplierAddress = supplier?.com_address || orderObj?.po_supplier_address || "";

  const customerCode = String(supplier?.com_code || supplier?.id || orderObj?.po_supplier_code || "");
  const vatId = supplier?.com_vat_id || supplier?.vat_id || supplier?.com_ustid || orderObj?.po_vat_id || "";

  const processedBy = useMemo(() => {
    const raw = orderObj?.created_by || orderObj?.po_prepared_by || orderObj?.po_approver;
    if (!raw) return "";
    if (typeof raw === "object") {
      const fullName = [raw.first_name, raw.last_name].filter(Boolean).join(" ").trim();
      return fullName || raw.display_name || raw.name || raw.username || "";
    }
    return String(raw).trim();
  }, [orderObj]);

  const invoiceDate = useMemo(() => {
    return formatDate(orderObj?.po_date);
  }, [orderObj]);

  const purchaseOrderNo = orderObj?.po_code || (orderObj?.id ? `PPO00${orderObj.id}` : "");
  const salesContractNo = orderObj?.po_sc_no || "";
  const salesContractDate = useMemo(() => {
    return formatDate(orderObj?.po_sc_date);
  }, [orderObj]);

  const invoiceNo = purchaseOrderNo;

  const t = translations[language];

  const paymentTerms = useMemo(() => {
    return (
      orderObj?.po_payment_terms?.pt_details ||
      orderObj?.po_payment_terms?.pt_name ||
      orderObj?.po_payment_terms_name ||
      ""
    );
  }, [orderObj]);

  const deliveryAddress = useMemo(() => {
    return orderObj?.po_shipping_address || orderObj?.po_delivery_terms || "";
  }, [orderObj]);

  const specialInstructions = useMemo(() => {
    return orderObj?.po_special_instruction || "";
  }, [orderObj]);

  const termsAndConditions = useMemo(() => {
    return orderObj?.po_termsand_conditions || "";
  }, [orderObj]);

  const rawDetails = useMemo(() => {
    return (
      orderObj?.PD_PIDinTblPurchaseorderdetailsTrading ||
      orderObj?.details ||
      orderObj?.items ||
      orderObj?.purchase_order_details ||
      []
    );
  }, [orderObj]);

  const currencySymbol = useMemo(() => {
    const rawCur = 
      orderObj?.so_cus_currency ||
      orderObj?.po_order_reference?.so_cus_currency ||
      orderObj?.order?.so_cus_currency ||
      orderObj?.po_currency_key || 
      orderObj?.po_currency || 
      orderObj?.currency || 
      orderObj?.currency_id;

    const urlCurrency = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('currency') : null;
    if (!rawCur && rawCur !== 0) return urlCurrency || '€';

    if (typeof rawCur === 'object' && rawCur !== null) {
      if (rawCur.currency_symbol || rawCur.symbol) {
        return (rawCur.currency_symbol || rawCur.symbol).trim();
      }
      const code = (rawCur.currency_code || rawCur.code || rawCur.name || rawCur.currency_name || rawCur.label || '').toUpperCase();
      if (code.includes('EUR') || code.includes('EURO')) return '€';
      if (code.includes('INR') || code.includes('RUPEE') || code.includes('RUPEES')) return '₹';
      if (code.includes('GBP') || code.includes('POUND')) return '£';
      if (code.includes('USD') || code.includes('DOLLAR')) return '$';
    }

    if (currenciesList && currenciesList.length > 0) {
      const rawIdVal = typeof rawCur === 'object' ? (rawCur.id || rawCur.value) : rawCur;
      const numId = typeof rawIdVal === 'number' || (typeof rawIdVal === 'string' && rawIdVal.trim() !== '') ? Number(rawIdVal) : NaN;
      const curIdStr = Number.isFinite(numId) ? String(Math.trunc(numId)) : String(rawIdVal);
      const matched = currenciesList.find((c: any) => 
        String(c.id || c.value) === curIdStr ||
        String(c.currency_code || c.code || '').toUpperCase() === curIdStr.toUpperCase() ||
        String(c.currency_name || c.name || c.label || '').toUpperCase() === curIdStr.toUpperCase()
      );
      if (matched) {
        if (matched.currency_symbol || matched.symbol) return (matched.currency_symbol || matched.symbol).trim();
        const code = (matched.currency_code || matched.code || matched.name || matched.label || '').toUpperCase();
        if (code.includes('EUR') || code.includes('EURO')) return '€';
        if (code.includes('INR') || code.includes('RUPEE') || code.includes('RUPEES')) return '₹';
        if (code.includes('GBP') || code.includes('POUND')) return '£';
        if (code.includes('USD') || code.includes('DOLLAR')) return '$';
        return code;
      }
    }

    const sym = getCurrencySymbol(rawCur, currenciesList);
    if (sym) return sym;

    const cStr = String(typeof rawCur === 'object' ? rawCur.id : rawCur);
    if (cStr === '2' || cStr.toUpperCase().includes('EUR')) return '€';
    if (cStr === '3' || cStr.toUpperCase().includes('INR') || cStr.toUpperCase().includes('RUP')) return '₹';
    if (cStr === '4' || cStr.toUpperCase().includes('GBP')) return '£';
    if (cStr === '1' || cStr.toUpperCase().includes('USD')) return '$';

    return '€';
  }, [orderObj, currenciesList]);

  const products = useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.map((item: any, idx: number) => {
        const productId = item.pd_product_id || item.product_id;
        const isObj = typeof productId === 'object' && productId !== null;
        const pId = isObj ? productId.id : productId;
        const resolvedProduct = productsList.find((p: any) => p.id === pId || String(p.id) === String(pId));

        const productName = isObj
          ? (productId.p_name || resolvedProduct?.p_name || "")
          : (resolvedProduct?.p_name || resolvedProduct?.name || "");

        const prodDescription = isObj
          ? (productId.p_description || resolvedProduct?.p_description || "")
          : (resolvedProduct?.p_description || "");

        const articleNo = item.pd_article_no || (isObj ? productId.p_code : (resolvedProduct?.p_code || resolvedProduct?.code || ""));

        let uomName = "Mtrs";
        if (item.pd_uom && typeof item.pd_uom === 'object') {
          uomName = item.pd_uom.uom_name || item.pd_uom.name || "Mtrs";
        } else if (item.pd_uom) {
          const resolvedUom = uomsList.find((u: any) => u.id === item.pd_uom || String(u.id) === String(item.pd_uom));
          if (resolvedUom) {
            uomName = resolvedUom.uom_name || resolvedUom.name || "Mtrs";
          }
        } else if (resolvedProduct?.p_uom) {
          uomName = resolvedProduct.p_uom.uom_name || resolvedProduct.p_uom.name || "Mtrs";
        }

        const qtyNum = Number(item.pd_quantity || item.quantity || 0);
        const priceNum = Number(item.pd_unit_price || item.price || item.unit_price || 0);
        const calculatedTotal = qtyNum * priceNum;
        const totalNum = item.pd_total_amount !== undefined && item.pd_total_amount !== null && !isNaN(Number(item.pd_total_amount)) && Number(item.pd_total_amount) > 0
          ? Number(item.pd_total_amount)
          : (item.total !== undefined && !isNaN(Number(item.total)) && Number(item.total) > 0 ? Number(item.total) : calculatedTotal);

        const designDetail = item.design_detail || item.pd_design_detail || "";
        const extraRemarks = item.pd_remarks || item.remarks || "";
        const descLine = [
          productName || item.supplier_des || articleNo,
          prodDescription,
          designDetail,
        ]
          .map((s) => String(s || "").trim())
          .filter(Boolean)
          .join(" - ");

        return {
          no: idx + 1,
          quantity: qtyNum > 0 ? qtyNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (item.pd_quantity || "0,00"),
          uom: uomName,
          articleNo: articleNo,
          description: descLine,
          productName: productName,
          designDetail: designDetail,
          remarks: extraRemarks,
          price: priceNum > 0 ? `${priceNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
          total: totalNum > 0 ? `${totalNum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}` : `0,00 ${currencySymbol}`,
        };
      });
    }
    return [];
  }, [rawDetails, productsList, uomsList, currencySymbol]);

  const netValue = useMemo(() => {
    if (orderObj?.po_total_amount !== undefined && orderObj?.po_total_amount !== null && !isNaN(Number(orderObj.po_total_amount))) {
      return Number(orderObj.po_total_amount);
    }
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.reduce((sum: number, it: any) => {
        const qtyNum = Number(it.pd_quantity || it.quantity || 0);
        const priceNum = Number(it.pd_unit_price || it.price || it.unit_price || 0);
        const totalNum = it.pd_total_amount !== undefined && it.pd_total_amount !== null && !isNaN(Number(it.pd_total_amount)) && Number(it.pd_total_amount) > 0
          ? Number(it.pd_total_amount)
          : (it.total !== undefined && !isNaN(Number(it.total)) && Number(it.total) > 0 ? Number(it.total) : qtyNum * priceNum);
        return sum + totalNum;
      }, 0);
    }
    return 0;
  }, [orderObj, rawDetails]);

  const netValueStr = useMemo(() => {
    return `${netValue.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencySymbol}`;
  }, [netValue, currencySymbol]);

  const totalValueStr = useMemo(() => {
    return netValueStr;
  }, [netValueStr]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/trading/supplier-po');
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
            <b className="font-semibold">Print: </b>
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

                {/* COMPANY HEADER & LOGO/SUPPLIER INFO ROW */}
                <section className="invoice-header relative flex flex-row items-start justify-between gap-4 pb-2">
                  {/* LEFT: SUPPLIER ADDRESS / HEADER */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-semibold text-[rgb(97,111,119)]">
                    <div className="underline font-bold text-[rgb(97,111,119)] mb-0.5">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {supplierName && (
                      <div className="font-bold text-[rgb(97,111,119)] mb-0.5">
                        {supplierName}
                      </div>
                    )}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5">
                      {supplierStreet && <div>{supplierStreet}</div>}
                      {(supplierCity || supplierZip || supplierCountry) ? (
                        <div>
                          {[supplierCity, supplierZip, supplierCountry].filter(Boolean).join(", ")}
                        </div>
                      ) : supplierAddress ? (
                        <div>{supplierAddress}</div>
                      ) : null}
                    </div>
                    {!supplierName && !supplierStreet && !supplierCity && !supplierAddress && (
                      <div className="underline font-bold text-[rgb(97,111,119)] mb-0.5">
                        Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                      </div>
                    )}
                  </div>

                  {/* RIGHT: LOGO & DETAILS INFORMATION */}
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

                {/* INVOICE NUMBER */}
                <div className="text-[12px] mb-[12px] font-semibold text-[rgb(97,111,119)]">
                  {t.invoiceNo} : <b className="font-bold text-[#3a4d5e]">{invoiceNo}</b>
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
                            <div className="font-semibold text-[rgb(97,111,119)] leading-[17px] break-words">
                              {product.description}
                            </div>
                            {product.remarks && (
                              <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] mt-[3px] leading-[15px] break-words">
                                {product.remarks}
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
                          <span>{t.vat}</span>{" "}
                          <span className="font-bold text-[10.5px] ml-1">{t.taxFree}</span>
                        </td>
                        <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                          0,00 {currencySymbol}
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
                <section className="mt-5 mb-4 text-[10.5px] leading-[17px] font-medium text-[rgb(97,111,119)] space-y-1.5">
                  {deliveryAddress && (
                    <div className="my-[4px]">
                      <b className="font-bold">{t.deliveryTerms}: </b>
                      <span className="whitespace-pre-line">{deliveryAddress}</span>
                    </div>
                  )}
                  {specialInstructions && (
                    <div className="my-[4px]">
                      <b className="font-bold">{t.specialInstructions}: </b>
                      <span className="whitespace-pre-line">{specialInstructions}</span>
                    </div>
                  )}
                  {termsAndConditions && (
                    <div className="my-[4px]">
                      <b className="font-bold">{t.termsAndConditions}: </b>
                      <span className="whitespace-pre-line">{termsAndConditions}</span>
                    </div>
                  )}
                  {paymentTerms && (
                    <div className="my-[4px]">
                      <b className="font-bold">{t.paymentTerms} :</b> {paymentTerms}
                    </div>
                  )}
                  <div className="pt-4 font-bold text-[rgb(97,111,119)]">
                    {t.companyName}
                  </div>
                  <div className="whitespace-pre-line text-[10.5px]">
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

          /* 1st Section: Header & Logo / Details (Flexbox: left company header, right logo + info) */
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
