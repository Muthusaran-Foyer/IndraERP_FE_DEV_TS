"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer, Download } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { storePackingListService } from "@/services/store/storeServices";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { useDropdownsQuery } from "@/hooks/useDropdownsQuery";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

type TranslationSchema = {
  back: string;
  print: string;
  downloadPdf: string;
  customerCode: string;
  vatId: string;
  date: string;
  orderNo: string;
  packingListNo: string;
  title: string;
  sNo: string;
  articleNo: string;
  description: string;
  palletNo: string;
  designNo: string;
  packages: string;
  totalMeters: string;
  netWeight: string;
  grossWeight: string;
  pieceLengths: string;
  total: string;
  terms1: string;
  terms2: string;
};

const translations: Record<Language, TranslationSchema> = {
  en: {
    back: "Back",
    print: "Print Packing List",
    downloadPdf: "Download PDF",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    date: "Date",
    orderNo: "Order No",
    packingListNo: "Packing List No",
    title: "Packing List",
    sNo: "S.No",
    articleNo: "Article No",
    description: "Product Description",
    palletNo: "Pallet No",
    designNo: "Design No",
    packages: "Pkgs / Pcs",
    totalMeters: "Total Meters",
    netWeight: "Net Wt.",
    grossWeight: "Gross Wt.",
    pieceLengths: "Piece Lengths",
    total: "Total",
    terms1:
      "It is the General Terms and Conditions (GTC) of Eurotextiles GmbH & Co. KG. Downgrades of quality / quantity of goods must be given in writing before use, but in any case 7 days after receipt of the goods. Goods that are washed or washed are excluded from the complaint.",
    terms2:
      "Note according to the Federal Data Protection Act: We work with EDP and have stored your name and the data otherwise required in the context of the matter. A transmission to third does not take place.",
  },
  de: {
    back: "Zurück",
    print: "Packliste drucken",
    downloadPdf: "PDF herunterladen",
    customerCode: "Kunden Nr",
    vatId: "KD. USt-IdNr.",
    date: "Datum",
    orderNo: "Bestell-Nr",
    packingListNo: "Packliste Nr",
    title: "Packliste",
    sNo: "Pos",
    articleNo: "Artikel Nr",
    description: "Produktbeschreibung",
    palletNo: "Paletten Nr",
    designNo: "Dessin Nr",
    packages: "Packstücke / Stk",
    totalMeters: "Gesamtmeter",
    netWeight: "Nettogewicht",
    grossWeight: "Bruttogewicht",
    pieceLengths: "Stücklängen",
    total: "Gesamt",
    terms1:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG. Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden. Ware die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
    terms2:
      "Hinweis gemäß Bundesdatenschutzgesetz: Wir arbeiten mit EDV und haben Ihren Namen und die sonst im Rahmen der Angelegenheit benötigten Daten gespeichert. Eine Übermittlung an Dritte findet nicht statt.",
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

export default function StorePackingListPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();
  const { data: dropdownsData } = useDropdownsQuery();

  // Fetch Store Packing List record
  const { data: rawPackingListData, isLoading } = useQuery({
    queryKey: ["storePackingListPrint", id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await storePackingListService.getById(id);
        return response?.data !== undefined ? response.data : response;
      } catch (err) {
        console.error("Failed to fetch store packing list via service, trying fallback", err);
        const fallbackRes: any = await apiClient.get(`/api/storeapp/tblpackingliststore/`, { params: { id } });
        return fallbackRes?.data !== undefined ? fallbackRes.data : fallbackRes;
      }
    },
    enabled: !!id,
  });

  // Fetch print template by menu_type 'Store Packing List' or 'Packing List'
  const { data: rawTemplateData } = useQuery({
    queryKey: ["printTemplate", "Store Packing List"],
    queryFn: async () => {
      try {
        const res = await printTemplateService.getPrintTemplatesByMenuType("Store Packing List");
        if (res && (!Array.isArray(res) || res.length > 0)) return res;
        return await printTemplateService.getPrintTemplatesByMenuType("Packing List");
      } catch {
        return null;
      }
    },
  });

  const printTemplate = useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === "en" ? "english" : "german";
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const plObj = useMemo(() => {
    if (!rawPackingListData) return null;
    let data = rawPackingListData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    return data;
  }, [rawPackingListData]);

  const productLookup = useMemo(() => {
    const list = Array.isArray(dropdownsData?.prodRes)
      ? dropdownsData.prodRes
      : dropdownsData?.prodRes?.data || [];
    const map = new Map<number | string, any>();
    list.forEach((p: any) => {
      if (p.id) {
        map.set(p.id, p);
        map.set(String(p.id), p);
      }
      if (p.p_code) {
        map.set(String(p.p_code), p);
      }
      if (p.p_article_no) {
        map.set(String(p.p_article_no), p);
      }
    });
    return map;
  }, [dropdownsData?.prodRes]);

  const customerObj = plObj?.pl_customer_id || plObj?.customer || {};
  const customerCode = String(
    customerObj?.com_code ||
    customerObj?.id ||
    plObj?.customer_code ||
    "-"
  );

  const customerName =
    customerObj?.com_displayname ||
    customerObj?.com_name ||
    plObj?.customer_name ||
    plObj?.customerName ||
    "";

  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = typeof customerObj?.com_country === 'object' && customerObj?.com_country !== null
    ? (customerObj.com_country.name || customerObj.com_country.country_name || customerObj.com_country.code || '')
    : (customerObj?.com_country ? String(customerObj.com_country) : "");
  const customerAddress = customerObj?.com_address || plObj?.customer_address || "";

  const vatId =
    customerObj?.com_vat_id ||
    customerObj?.vat_id ||
    customerObj?.com_ustid ||
    plObj?.vat_id ||
    "-";

  const packingListDate = useMemo(() => {
    const rawDate = plObj?.pl_date || plObj?.date || plObj?.created_date;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
      }
      return String(rawDate);
    }
    return "-";
  }, [plObj]);

  const orderNo = useMemo(() => {
    if (typeof plObj?.pl_order_no === 'object' && plObj?.pl_order_no !== null) {
      return plObj.pl_order_no.so_code || plObj.pl_order_no.order_code || plObj.pl_order_no.id || "-";
    }
    return plObj?.pl_order_no || plObj?.orderCode || plObj?.order_code || "-";
  }, [plObj]);

  const packingListNo = plObj?.pl_code || plObj?.plCode || plObj?.code || (id ? `PL-${id}` : "-");

  const rawDetails = useMemo(() => {
    return (
      plObj?.PD_PIDinTblPackingListStore ||
      plObj?.items ||
      plObj?.details ||
      []
    );
  }, [plObj]);

  const items = useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      return rawDetails.map((item: any, idx: number) => {
        const prodObj =
          typeof item.pd_product_id === "object" && item.pd_product_id !== null
            ? item.pd_product_id
            : typeof item.product === "object" && item.product !== null
            ? item.product
            : null;
        const prodId = String(
          prodObj?.id ||
          item.pd_product_id ||
          item.pld_product_id?.id ||
          item.pld_product_id ||
          item.product_id ||
          ""
        );

        let matchedProd = productLookup.get(prodId) || productLookup.get(Number(prodId));
        if (!matchedProd && item.pd_article_no) {
          matchedProd = productLookup.get(String(item.pd_article_no));
        }

        const articleNo =
          item.pd_article_no ||
          prodObj?.p_article_no ||
          prodObj?.p_code ||
          matchedProd?.p_article_no ||
          matchedProd?.p_code ||
          prodId ||
          "-";

        const description =
          item.pd_remarks ||
          item.pld_description ||
          item.pd_description ||
          item.description ||
          item.productName ||
          item.pd_product_name ||
          item.product_name ||
          prodObj?.p_name ||
          prodObj?.p_description ||
          matchedProd?.p_name ||
          matchedProd?.p_description ||
          "-";

        const palletNo =
          item.pd_pallet_no !== undefined && item.pd_pallet_no !== null
            ? String(item.pd_pallet_no)
            : item.pld_box_no || item.palletNo || "-";

        const designNo = item.pd_design_no ?? item.designNo ?? "-";
        const pieces = parseFloat(item.pd_no_of_pieces ?? item.pld_quantity ?? item.pd_packing_units ?? 0) || 0;
        const totalMeters = parseFloat(item.pd_total_meters ?? item.totalMeters ?? 0) || 0;
        const netWt = parseFloat(item.pd_nwtin_kgs ?? item.nwtInKgs ?? 0) || 0;
        const grossWt = parseFloat(item.pd_gwtin_kgs ?? item.gwtInKgs ?? 0) || 0;
        const pieceLengths = item.pd_individual_piece_length || item.individualPieceLengths || "-";

        return {
          no: idx + 1,
          articleNo,
          description,
          palletNo,
          designNo,
          pieces,
          totalMeters,
          netWt,
          grossWt,
          pieceLengths,
        };
      });
    }
    return [];
  }, [rawDetails, productLookup]);

  const totalPieces = items.reduce((sum, it) => sum + it.pieces, 0);
  const totalMetersSum = items.reduce((sum, it) => sum + it.totalMeters, 0);
  const totalNetWt = items.reduce((sum, it) => sum + it.netWt, 0);
  const totalGrossWt = items.reduce((sum, it) => sum + it.grossWt, 0);

  const t = translations[language];

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/store/packing-list");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const originalTitle = document.title;
    const cleanNo = packingListNo && packingListNo !== "-" ? packingListNo.replace(/[^a-zA-Z0-9-_]/g, "_") : "PackingList";
    document.title = `PackingList_${cleanNo}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  };

  const defaultFooterHtml = `
<table style="width:100%; border-collapse:collapse; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#000; border-top:1px solid #9da6ad; padding-top:6px; margin-top:8px;">
  <tr>
    <td style="width:33%; vertical-align:top; padding:4px 8px 0 0; line-height:1.35;">
      <strong>EUROTEXTILES GmbH &amp; Co. KG</strong><br>
      Frankfurter Straße 63-69,<br>
      D-65760, Eschborn<br><br>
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
      Amtsgericht Frankfurt Am Main, St.Nr.: 046 315 61005)
    </td>
    <td style="width:33%; vertical-align:top; padding:4px 0 0 8px; line-height:1.35;">
      <strong>info@eurotextiles.de</strong><br>
      <strong>+49 6174/259 80</strong>
    </td>
  </tr>
</table>`;

  const footerHtml = useMemo(() => {
    const rawFooter = printTemplate?.footer_template;
    if (rawFooter && rawFooter.replace(/<[^>]*>/g, '').trim().length > 0) {
      return rawFooter;
    }
    return defaultFooterHtml;
  }, [printTemplate, defaultFooterHtml]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f1f5f9]">
        <div className="p-8 text-center text-slate-500 font-semibold animate-pulse">Loading packing list document...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white font-[Arial,Helvetica,sans-serif] text-[12px] text-[rgb(97,111,119)]">
      {/* SCREEN PREVIEW CONTAINER */}
      <div className="invoice-preview-container">
        {/* TOP TOOLBAR */}
        <div className="invoice-toolbar max-w-[1200px] mx-auto flex items-center justify-between mb-3 px-1 pt-4">
          <div className="text-[16px] text-[#4d6275]">
            <b className="font-semibold">Print: </b>
            <span>Packing List ({packingListNo})</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="
                print:hidden
                cursor-pointer
                flex items-center gap-1.5
                border-0
                px-[14px]
                py-[6px]
                text-[12px]
                font-semibold
                text-white
                rounded
                bg-[#5cb85c]
                hover:bg-[#4cae4c]
                active:scale-95
                transition-all
                shadow-sm
              "
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t.print}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="
                print:hidden
                cursor-pointer
                flex items-center gap-1.5
                border-0
                px-[14px]
                py-[6px]
                text-[12px]
                font-semibold
                text-white
                rounded
                bg-[#0088cc]
                hover:bg-[#0077b3]
                active:scale-95
                transition-all
                shadow-sm
              "
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.downloadPdf}</span>
            </button>

            <button
              type="button"
              onClick={handleBack}
              className="
                print:hidden
                cursor-pointer
                flex items-center gap-1
                border-0
                px-[14px]
                py-[6px]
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
          <div className="invoice-paper flex bg-white relative min-h-[850px] border border-[#e2e8f0] shadow-sm print:border-0 print:shadow-none print:min-h-0 print:w-full">
            {/* LEFT SIDEBAR */}
            <aside
              className="
                invoice-sidebar
                my-[8px]
                ml-[8px]
                flex
                w-[45px]
                min-w-[45px]
                sm:w-[55px]
                sm:min-w-[55px]
                items-center
                justify-center
                bg-[#e7f0f6]
                text-[22px]
                sm:text-[26px]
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
            <main className="min-w-0 flex-1 px-[10px] sm:px-[18px] pt-[14px] pb-[30px] text-[rgb(97,111,119)]">
              <div>
                {/* COMPANY HEADER & LOGO/CUSTOMER INFO ROW */}
                <section className="invoice-header relative flex flex-col sm:flex-row items-start justify-between gap-4 pb-2 pt-1 print:flex-row print:pt-0">
                  {/* LEFT: COMPANY ADDRESS & CUSTOMER */}
                  <div className="invoice-company-header max-w-full sm:max-w-[55%] text-[12px] leading-[17px] font-medium text-[rgb(97,111,119)] text-left">
                    <div className="underline text-[rgb(97,111,119)] mb-0.5">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter Straße 63-69, 65760 Eschborn
                    </div>
                    {customerName && <div className="text-[rgb(97,111,119)] font-bold mt-1 text-[13px]">{customerName}</div>}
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

                  {/* RIGHT: LOGO & DOCUMENT METADATA */}
                  <div className="flex flex-col items-start sm:items-end w-full sm:w-[400px]">
                    <div className="invoice-logo shrink-0 mb-2 justify-end flex">
                      <img
                        src="/textiles.png"
                        alt="Eurotextiles Logo"
                        className="h-[46px] max-w-[200px] object-contain print:h-[40px]"
                      />
                    </div>

                    <div className="w-full text-[12px] space-y-[1px] text-[rgb(97,111,119)]">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.vatId} value={vatId} />
                      <InfoRow label={t.date} value={packingListDate} />
                      <InfoRow label={t.orderNo} value={orderNo} />
                      <InfoRow label={t.packingListNo} value={packingListNo} />
                    </div>
                  </div>
                </section>

                {/* DOCUMENT TITLE */}
                <h1 className="my-[16px] mb-[10px] text-center text-[16px] font-bold text-[rgb(97,111,119)] tracking-wide uppercase underline">
                  {t.title}
                </h1>

                {/* PACKING LIST NO SUBHEADER */}
                <div className="text-[12px] font-semibold text-[rgb(97,111,119)] mb-2 text-left">
                  {t.packingListNo}: {packingListNo}
                </div>

                {/* RESPONSIVE TABLE CONTAINER */}
                <div className="w-full my-3 overflow-x-auto border border-[#9da6ad] rounded-sm shadow-sm print:border-0 print:shadow-none print:my-2 print:overflow-visible">
                  <table className="w-full table-fixed border-collapse text-[10px] text-[rgb(97,111,119)] border border-[#9da6ad]">
                    <colgroup>
                      <col style={{ width: "4%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "22%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "7%" }} />
                      <col style={{ width: "8%" }} />
                      <col style={{ width: "11%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "10%" }} />
                    </colgroup>

                    <thead>
                      <tr className="bg-[#f7fafc]">
                        <th style={{ width: "4%" }} className="border border-[#9da6ad] p-1 text-center font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.sNo}
                        </th>
                        <th style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-center font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.articleNo}
                        </th>
                        <th style={{ width: "22%" }} className="border border-[#9da6ad] p-1 text-left font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.description}
                        </th>
                        <th style={{ width: "8%" }} className="border border-[#9da6ad] p-1 text-center font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.palletNo}
                        </th>
                        <th style={{ width: "7%" }} className="border border-[#9da6ad] p-1 text-center font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.designNo}
                        </th>
                        <th style={{ width: "8%" }} className="border border-[#9da6ad] p-1 text-right font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.packages}
                        </th>
                        <th style={{ width: "11%" }} className="border border-[#9da6ad] p-1 text-right font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.totalMeters}
                        </th>
                        <th style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-right font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.netWeight}
                        </th>
                        <th style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-right font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.grossWeight}
                        </th>
                        <th style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-center font-bold text-[rgb(97,111,119)] break-words text-[10px] leading-[13px]">
                          {t.pieceLengths}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {items.map((item) => (
                        <tr key={item.no}>
                          <td style={{ width: "4%" }} className="border border-[#9da6ad] p-1 text-center align-top font-bold text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {item.no}
                          </td>
                          <td style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-center align-top font-mono font-bold text-[rgb(97,111,119)] text-[10px] leading-[14px] break-words">
                            {item.articleNo}
                          </td>
                          <td style={{ width: "22%" }} className="border border-[#9da6ad] p-1 px-1.5 text-left align-top font-semibold text-[rgb(97,111,119)] text-[10px] leading-[14px] break-words whitespace-normal overflow-hidden">
                            <div className="break-words whitespace-normal">
                              {item.description}
                            </div>
                          </td>
                          <td style={{ width: "8%" }} className="border border-[#9da6ad] p-1 text-center align-top font-mono text-[rgb(97,111,119)] text-[10px] leading-[14px] break-words">
                            {item.palletNo}
                          </td>
                          <td style={{ width: "7%" }} className="border border-[#9da6ad] p-1 text-center align-top font-mono text-[rgb(97,111,119)] text-[10px] leading-[14px] break-words">
                            {item.designNo}
                          </td>
                          <td style={{ width: "8%" }} className="border border-[#9da6ad] p-1 text-right align-top font-bold text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {item.pieces > 0 ? item.pieces.toLocaleString("de-DE") : "-"}
                          </td>
                          <td style={{ width: "11%" }} className="border border-[#9da6ad] p-1 text-right align-top font-mono text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {item.totalMeters > 0 ? item.totalMeters.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-"}
                          </td>
                          <td style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-right align-top font-bold text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {item.netWt > 0 ? `${item.netWt.toFixed(2)} kg` : "-"}
                          </td>
                          <td style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-right align-top font-bold text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {item.grossWt > 0 ? `${item.grossWt.toFixed(2)} kg` : "-"}
                          </td>
                          <td style={{ width: "10%" }} className="border border-[#9da6ad] p-1 text-center align-top font-mono text-[rgb(97,111,119)] text-[9.5px] leading-[13px] break-words">
                            {item.pieceLengths}
                          </td>
                        </tr>
                      ))}

                      {items.length === 0 && (
                        <tr>
                          <td colSpan={10} className="border border-[#9da6ad] p-6 text-center text-slate-400 italic">
                            No items recorded in this packing list
                          </td>
                        </tr>
                      )}
                    </tbody>

                    {/* TABLE TOTALS FOOTER */}
                    {items.length > 0 && (
                      <tfoot>
                        <tr className="bg-[#f7fafc] font-bold">
                          <td colSpan={5} className="border border-[#9da6ad] p-1 px-2 text-left text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {t.total}
                          </td>
                          <td className="border border-[#9da6ad] p-1 text-right whitespace-nowrap text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {totalPieces > 0 ? totalPieces.toLocaleString("de-DE") : "-"}
                          </td>
                          <td className="border border-[#9da6ad] p-1 text-right whitespace-nowrap font-mono text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {totalMetersSum > 0 ? totalMetersSum.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-"}
                          </td>
                          <td className="border border-[#9da6ad] p-1 text-right whitespace-nowrap text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {totalNetWt > 0 ? `${totalNetWt.toFixed(2)} kg` : "-"}
                          </td>
                          <td className="border border-[#9da6ad] p-1 text-right whitespace-nowrap text-[rgb(97,111,119)] text-[10px] leading-[14px]">
                            {totalGrossWt > 0 ? `${totalGrossWt.toFixed(2)} kg` : "-"}
                          </td>
                          <td className="border border-[#9da6ad] p-1 text-center text-[10px] leading-[14px]">
                            -
                          </td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                {/* TERMS & REMARKS SECTION */}
                <section className="mt-4 mb-6 text-[10px] leading-[15px] text-[rgb(97,111,119)] space-y-2 text-left">
                  <p className="my-[6px] whitespace-pre-line">
                    {t.terms1}
                  </p>
                  <p className="my-[6px] whitespace-pre-line">
                    {t.terms2}
                  </p>
                </section>

                {/* DIVIDER LINE */}
                <div className="border-t border-[#9da6ad] my-4 print:hidden" />

                {/* FOOTER */}
                <div
                  className="mt-4 pt-2 border-t border-[#9da6ad] text-left print:mt-6 print:pt-2"
                  dangerouslySetInnerHTML={{ __html: footerHtml }}
                />
              </div>
            </main>
          </div>
        </div>

        {/* BOTTOM PRINT BUTTON */}
        <div className="flex justify-center items-center my-6 print:hidden">
          <button
            type="button"
            onClick={handlePrint}
            className="cursor-pointer bg-[#5cb85c] hover:bg-[#4cae4c] text-white font-semibold text-[13px] px-8 py-2 rounded transition-all shadow-md active:scale-95 border-0"
          >
            {t.print}
          </button>
        </div>
      </div>

      {/* PRINT CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 10mm 12mm 10mm;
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
          .invoice-shell {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
          }

          .invoice-paper {
            display: flex !important;
            flex-direction: row !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
          }

          /* LEFT BLUE SIDEBAR */
          .invoice-sidebar {
            position: static !important;
            width: 36px !important;
            min-width: 36px !important;
            max-width: 36px !important;
            margin: 0 !important;
            padding: 0 !important;
            background-color: #e7f0f6 !important;
            color: #0876b8 !important;
            font-size: 20px !important;
            font-weight: bold !important;
            letter-spacing: 3px !important;
            writing-mode: vertical-rl !important;
            transform: rotate(180deg) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          main {
            flex: 1 !important;
            min-width: 0 !important;
            padding-top: 0 !important;
            padding-bottom: 0 !important;
            padding-right: 0 !important;
            padding-left: 10px !important;
            color: #000000 !important;
          }

          table {
            border-collapse: collapse !important;
            width: 100% !important;
            table-layout: fixed !important;
            color: #000000 !important;
          }

          table, th, td {
            border: 1px solid #9da6ad !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          th, td {
            box-sizing: border-box !important;
            word-break: break-word !important;
            overflow-wrap: break-word !important;
            font-size: 8pt !important;
            line-height: 1.15 !important;
            padding: 2.5px 2px !important;
          }

          thead {
            display: table-header-group !important;
          }

          tr {
            page-break-inside: avoid !important;
          }

          .invoice-header {
            page-break-inside: avoid !important;
          }
        }
      `}</style>
    </div>
  );
}

