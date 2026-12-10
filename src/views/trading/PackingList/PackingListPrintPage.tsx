"use client";

import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer, ArrowLeft } from "lucide-react";
import { tradingPackingListService } from "@/services/trading/tradingPackingListService";
import { dropdownService } from "@/services/dropdownService";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

const translations = {
  en: {
    print: "Print",
    printInvoice: "Print Packing List",
    downloadPdf: "Download PDF",
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    processedBy: "Processed By",
    date: "Date",
    customerOrderNo: "Order No",
    orderConfirmationNo: "Packing List No",
    invoice: "Packing List",
    invoiceNo: "Packing List No",
    sNo: "S.No",
    quantity: "Packages",
    productDescription: "Product Description",
    designDetail: "DesignDetail",
    remarks: "Remarks",
    price: "Net Wt.",
    total: "Gross Wt.",
    netValue: "Total Net Wt.",
    vat: "Total Pkgs",
    taxFree: "",
    totalSum: "Total Gross Wt.",
    taxRemark: "No Tax Remark:",
    paymentTerms: "Payment Terms",
    deliveryTerms: "Delivery Terms",
    payment: "Payment on receipt (Netto)",
    delivery:
      "DAP Bludenz as per Incoterms 2022 (Unverzollt und Unversteuert). Shipment June 2026 from India",
    terms1:
      "It is the General Terms and Conditions (GTC) of Eurotextiles GmbH & Co. KG. Downgrades of quality / quantity of goods must be given in writing before use, but in any case 7 days after receipt of the goods. Goods that are washed or washed are excluded from the complaint.",
    terms2:
      "Note according to the Federal Data Protection Act: We work with EDP and have stored your name and the data otherwise required in the context of the matter. A transmission to third does not take place.",
  },

  de: {
    print: "Drucken",
    printInvoice: "Packliste drucken",
    downloadPdf: "PDF herunterladen",
    back: "Zurück",
    customerCode: "Kundennummer",
    vatId: "KD. USt-IdNr.",
    processedBy: "Bearbeitet Von",
    date: "Datum",
    customerOrderNo: "Bestell-Nr",
    orderConfirmationNo: "Packliste Nr",
    invoice: "Packliste",
    invoiceNo: "Packliste Nr",
    sNo: "Pos",
    quantity: "Pakete",
    productDescription: "Produktbeschreibung",
    designDetail: "DesignDetail",
    remarks: "Remarks",
    price: "Nettogewicht",
    total: "Bruttogewicht",
    netValue: "Gesamt Nettogewicht",
    vat: "Gesamt Pakete",
    taxFree: "",
    totalSum: "Gesamt Bruttogewicht",
    taxRemark: "Kein Steuerbescheid :",
    paymentTerms: "Zahlungsbedingung",
    deliveryTerms: "Lieferbedingungen",
    payment: "sofort Warenerhalt (Netto)",
    delivery:
      "DAP Bludenz as per Incoterms 2022 (Unverzollt und Unversteuert) .Shipment June 2026 from India",
    terms1:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG.Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden. Ware die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
    terms2:
      "Hinweis gemäß Bundesdatenschutzgesetz: Wir arbeiten mit EDV und haben Ihren Namen und die sonstigen in diesem Zusammenhang erforderlichen Daten gespeichert. Eine Weitergabe an Dritte erfolgt nicht.",
  },
};

const defaultProducts = [
  {
    no: 1,
    quantity: "4.940,000",
    description: "0",
    material: "Mat. No. 51586430 article/number/dess: 866 Dess. 567 weave: JK 83629 x 2",
    warp: "Warp 25 RKM UTR, Weft 25 RKM UTR,",
    price: "3,20 €",
    total: "15.808,00 €",
  }
];

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="grid grid-cols-[145px_15px_1fr] sm:grid-cols-[165px_15px_1fr] leading-[19px] py-[2px] text-[12px] break-words text-[rgb(97,111,119)]">
      <span className="font-bold text-[rgb(97,111,119)]">{label}</span>
      <span className="text-center font-bold">:</span>
      <span className="break-words font-semibold text-[rgb(97,111,119)] pl-1">{value}</span>
    </div>
  );
}

export default function PackingListPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();
  const [data, setData] = useState<any>(null);
  const [isLoading, setLoading] = useState(true);

  const { data: prodData, isLoading: isLoadingProducts } = useQuery({
    queryKey: ['productsAll'],
    queryFn: () => dropdownService.getProductsWithoutPagination()
  });
  const fullProducts = Array.isArray(prodData) ? prodData : prodData?.data || [];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response: any = await tradingPackingListService.getPackingListById(id!);
        setData(response.data || response.results?.[0] || (Array.isArray(response) ? response[0] : response));
      } catch (error) {
        console.error("Failed to fetch details", error);
      } finally {
        setLoading(false);
      }
    };
    if (id) {
      fetchData();
    }
  }, [id]);

  const customer = data?.pl_customer_name || data?.pl_customer_id || {};
  const items = data?.PD_PIDinTblPackingListTrading || [];

  const customerCode = customer.com_code || customer.id || "-";
  const processedBy = "-";
  const invoiceDate = data?.pl_date ? new Date(data.pl_date).toLocaleDateString('en-GB').replace(/\//g, '-') : "-";
  const customerOrderNo = typeof data?.pl_order_no === 'object' && data?.pl_order_no !== null ? data.pl_order_no.so_code || data.pl_order_no.id : data?.pl_order_no || '-';
  const orderConfirmationNo = data?.pl_code || `PL-${data?.id || ''}` || "-";
  const invoiceNo = data?.pl_code || `PL-${data?.id || ''}` || "-";

  const products = React.useMemo(() => {
    if (items && Array.isArray(items) && items.length > 0) {
      return items.map((item: any, idx: number) => {
        let productCode = item.pd_article_no || item.pd_item_code?.pr_code || item.pd_item_code?.pr_name || '-';
        if (productCode && !isNaN(Number(productCode)) && productCode !== '-') {
            const prod = fullProducts.find((p: any) => String(p.id) === String(productCode));
            if (prod) {
                productCode = prod.p_code || prod.pr_code || prod.name || productCode;
            }
        }
        return {
          no: idx + 1,
          quantity: (item.pd_packing_units || item.packages || "0"),
          description: item.pd_design_no || item.pd_description || "-",
          material: productCode,
          warp: "-", // Can map to a remark if available
          price: (parseFloat(item.pd_nwtin_kgs) || parseFloat(item.net_wt_kg) || 0).toFixed(2) + " kg",
          total: (parseFloat(item.pd_gwtin_kgs) || parseFloat(item.gross_wt_kg) || 0).toFixed(2) + " kg",
        };
      });
    }
    return defaultProducts;
  }, [items, fullProducts]);

  const totalNetWt = items.reduce((sum: number, item: any) => sum + (parseFloat(item.pd_nwtin_kgs) || parseFloat(item.net_wt_kg) || 0), 0);
  const totalGrossWt = items.reduce((sum: number, item: any) => sum + (parseFloat(item.pd_gwtin_kgs) || parseFloat(item.gross_wt_kg) || 0), 0);
  const totalPackages = items.reduce((sum: number, item: any) => sum + (parseFloat(item.pd_packing_units) || parseFloat(item.packages) || 0), 0);

  const totalValueStr = totalGrossWt ? totalGrossWt.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " kg" : "-";

  const t = translations[language];

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const originalTitle = document.title;
    const cleanInvoiceNo = invoiceNo && invoiceNo !== "-" ? invoiceNo.replace(/[^a-zA-Z0-9-_]/g, "_") : "PackingList";
    document.title = `PackingList_${cleanInvoiceNo}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/trading/packing-list');
    }
  };

  if (isLoading) {
    return (
        <div className="flex items-center justify-center min-h-screen bg-[#f1f5f9]">
            <div className="p-8 text-center text-slate-500 font-semibold animate-pulse">Loading premium print layout...</div>
        </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100/60 dark:bg-slate-900/60  font-[Arial,Helvetica,sans-serif] text-[12px] text-[rgb(97,111,119)] print:bg-white print:p-0 print:pb-0">

      {/* =====================================
          TOP TOOLBAR
      ====================================== */}

      <div className="invoice-toolbar max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-3 print:hidden mb-2 px-1">

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="cursor-pointer border-0 bg-transparent pl-[4px] text-[18px] text-[rgb(97,111,119)] hover:opacity-80 transition-opacity flex items-center gap-2"
          >
            <b className="text-[#4d6275]">{t.print}</b> {t.invoice}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="cursor-pointer flex items-center gap-1.5 px-[14px] py-[6px] text-[12px] font-semibold text-white rounded bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition-all shadow-sm"
            title="Download / Save as PDF"
          >
            <Download className="h-4 w-4" />
            <span>{t.downloadPdf}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="cursor-pointer flex items-center gap-1.5 px-[14px] py-[6px] text-[12px] font-semibold text-white rounded bg-[#5cb85c] hover:bg-[#4cae4c] active:scale-95 transition-all shadow-sm"
            title="Print"
          >
            <Printer className="h-4 w-4" />
            <span>{t.print}</span>
          </button>

          <button
            type="button"
            onClick={handleBack}
            style={{ backgroundColor: primaryColor || '#ff0066' }}
            className="cursor-pointer flex items-center gap-1.5 border-0 px-[14px] py-[6px] text-[12px] font-semibold text-white rounded hover:opacity-90 active:scale-95 transition-all shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.back}</span>
          </button>
        </div>

      </div>

      {/* =====================================
          OUTER BORDER / PAPER CONTAINER
      ====================================== */}

      <div className="invoice-shell max-w-[1200px] mx-auto bg-white border border-[#e5e5e5] p-[8px] sm:p-[10px] shadow-sm print:shadow-none print:border-0 print:p-0 print:max-w-none print:w-full">

        {/* =====================================
            LANGUAGE TABS
        ====================================== */}

        <div className="invoice-language-tabs mb-[10px] flex items-center justify-between bg-slate-50/90 p-[6px] rounded-xl border border-slate-200/80 shadow-sm print:hidden">

          <div className="flex items-center gap-2 text-[12px] font-semibold text-slate-600 pl-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] text-blue-600 font-bold">🌐</span>
            <span>Select Language / Sprache:</span>
          </div>

          <div className="inline-flex rounded-lg bg-slate-200/60 p-[3px] gap-[4px]">

            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`
                flex items-center gap-2 px-[16px] py-[6px] text-[12px] font-medium rounded-md
                transition-all duration-200 cursor-pointer border-0
                ${language === "en"
                  ? "bg-[#3f91c9] text-white font-bold shadow-sm ring-1 ring-black/5"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                }
              `}
            >
              <span className="text-[14px]">🇬🇧</span>
              <span>English</span>
              {language === "en" && (
                <span className="ml-1 h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setLanguage("de")}
              className={`
                flex items-center gap-2 px-[16px] py-[6px] text-[12px] font-medium rounded-md
                transition-all duration-200 cursor-pointer border-0
                ${language === "de"
                  ? "bg-[#8dcc00] text-white font-bold shadow-sm ring-1 ring-black/5"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                }
              `}
            >
              <span className="text-[14px]">🇩🇪</span>
              <span>German</span>
              {language === "de" && (
                <span className="ml-1 h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>

          </div>

        </div>

        {/* =====================================
            INVOICE PAPER
        ====================================== */}

        <div className="invoice-paper flex border border-[#eeeeee] bg-white min-h-[1020px] print:border-0 print:min-h-0 print:w-full">

          {/* =====================================
              LEFT EUROTEXTILES SIDEBAR
          ====================================== */}

          <aside
            className="
              my-[10px]
              ml-[10px]
              flex
              w-[65px]
              min-w-[65px]
              items-center
              justify-center
              bg-[#e7f0f6]
              text-[26px]
              font-semibold
              tracking-[1px]
              text-[#0876b8]
              select-none
            "
            style={{
              writingMode: "vertical-rl",
              transform: "rotate(180deg)",
            }}
          >
            <span>EUROTEX</span>
            <span>TILES</span>
          </aside>

          {/* =====================================
              MAIN CONTENT
          ====================================== */}

          <main className="min-w-0 flex-1 px-[14px] sm:px-[20px] pt-[16px] pb-[30px] text-[rgb(97,111,119)]">

            {/* =====================================
                COMPANY HEADER
            ====================================== */}

            <section className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-2">

              {/* Company Address */}

              <div className="text-[12px] leading-[17px] font-semibold text-[rgb(97,111,119)]">

                <a
                  href="#"
                  className="text-[rgb(97,111,119)] block"
                >
                  Eurotextiles GmbH &amp; Co. KG, Mammolshainer Weg 14, 61462 Königstein
                </a>

                <div>
                  Getzner Textil Aktiengesellschaft,
                </div>

                <div>
                  Bleichestr. 1,
                </div>

                <div>
                  Bludenz,
                </div>

                <div>
                  Austria
                </div>

                <div className="mt-8 text-black">
                  {t.invoiceNo}: {invoiceNo}
                </div>

              </div>

              {/* =====================================
                  LOGO
              ====================================== */}

              <div className="shrink-0 pt-1">
                <img
                  src="/textiles.png"
                  alt="Eurotextiles Logo"
                  className="h-[55px] max-w-[220px] object-contain"
                />
              </div>

            </section>

            {/* =====================================
                CUSTOMER INFORMATION
            ====================================== */}

            <section className="ml-auto w-full sm:w-[400px] text-[12px] my-4 space-y-[1px] text-[rgb(97,111,119)]">

              <InfoRow
                label={t.customerCode}
                value={customerCode}
              />

              <InfoRow
                label={t.date}
                value={invoiceDate}
              />

              {language === "de" ? (
                <>
                  <InfoRow
                    label={t.orderConfirmationNo}
                    value={orderConfirmationNo}
                  />

                  <InfoRow
                    label={t.customerOrderNo}
                    value={customerOrderNo}
                  />
                </>
              ) : (
                <>
                  <InfoRow
                    label={t.orderConfirmationNo}
                    value={orderConfirmationNo}
                  />

                  <InfoRow
                    label={t.customerOrderNo}
                    value={customerOrderNo}
                  />
                </>
              )}

            </section>

            {/* =====================================
                INVOICE TITLE
            ====================================== */}

            <h1 className="my-[25px] mb-[12px] text-center text-[16px] font-bold text-[rgb(97,111,119)] tracking-wide underline">
              {t.invoice}
            </h1>

            {/* =====================================
                TABLE
            ====================================== */}

            <div className="w-full my-2">

              <table
                className="
                  w-full
                  table-fixed
                  border-collapse
                  text-[11px]
                  text-[rgb(97,111,119)]
                  border
                  border-[#9da6ad]
                "
              >

                <thead>

                  <tr className="bg-[#f7fafc]">

                    <th className="w-[35px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
                      {t.sNo}
                    </th>

                    <th className="w-[85px] border border-[#9da6ad] p-[6px] text-center font-bold text-[rgb(97,111,119)]">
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

                  {products.map((product) => (

                    <tr key={product.no}>

                      {/* S.No */}

                      <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                        {product.no}
                      </td>

                      {/* Quantity */}

                      <td className="border border-[#9da6ad] p-[6px] text-center align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                        {product.quantity}
                      </td>

                      {/* Description */}

                      <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                        <div className="font-semibold text-[rgb(97,111,119)] mb-[4px] leading-[17px] break-words">
                          {product.description}
                        </div>
                      </td>

                      {/* DesignDetail */}

                      <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                        <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] mb-[3px] leading-[15px] break-words">
                          {product.material}
                        </div>
                      </td>

                      {/* Remarks */}

                      <td className="border border-[#9da6ad] p-[6px] px-[8px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-[rgb(97,111,119)]">
                        <div className="text-[10.5px] font-medium text-[rgb(97,111,119)] leading-[15px] break-words">
                          {product.warp}
                        </div>
                      </td>

                      {/* Price (Net Wt) */}

                      <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                        {product.price}
                      </td>

                      {/* Total (Gross Wt) */}

                      <td className="border border-[#9da6ad] p-[6px] text-right align-top leading-[16px] whitespace-nowrap font-bold text-[rgb(97,111,119)]">
                        {product.total}
                      </td>

                    </tr>

                  ))}

                </tbody>

                {/* =====================================
                    TABLE FOOTER
                ====================================== */}

                <tfoot>
                  <tr>
                    <td colSpan={5} className="border border-[#9da6ad] p-[5px] px-[8px] font-bold text-left text-[rgb(97,111,119)]">
                      {t.total} Pkgs: {totalPackages}
                    </td>
                    <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                      {totalNetWt.toFixed(2)} kg
                    </td>
                    <td className="border border-[#9da6ad] p-[5px] px-[8px] text-right font-bold text-[rgb(97,111,119)] whitespace-nowrap">
                      {totalGrossWt.toFixed(2)} kg
                    </td>
                  </tr>
                </tfoot>

              </table>

            </div>

            {/* =====================================
                FOOTER CONTENT
            ====================================== */}

            <section className="mt-5 mb-6 text-[10.5px] leading-[17px] font-medium text-[rgb(97,111,119)] space-y-2">

              <p className="my-[8px]">
                {t.terms1}
              </p>

              <p className="my-[8px]">
                {t.terms2}
              </p>

            </section>

            {/* Bottom line */}
            <div className="mt-[20px] mb-[10px] h-px bg-[#666666]" />

            {/* BOTTOM ACTIONS */}
            <div className="flex justify-center items-center gap-3 my-6 print:hidden">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="cursor-pointer flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[13px] px-[22px] py-[8px] rounded transition-all shadow-md active:scale-95"
              >
                <Download className="h-4 w-4" />
                <span>{t.downloadPdf}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="cursor-pointer flex items-center gap-2 bg-[#5cb85c] hover:bg-[#4cae4c] text-white font-semibold text-[13px] px-[22px] py-[8px] rounded transition-all shadow-md active:scale-95"
              >
                <Printer className="h-4 w-4" />
                <span>{t.print}</span>
              </button>
            </div>

          </main>

        </div>

      </div>

      {/* =====================================
          PRINT STYLES
      ====================================== */}

      <style>{`
        @media print {
          header, footer, nav, aside:not(.invoice-paper aside), .invoice-toolbar, .invoice-language-tabs, .print\\:hidden {
            display: none !important;
          }
          body, html {
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .invoice-shell, .invoice-paper {
            border: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            box-shadow: none !important;
            max-width: 100% !important;
            width: 100% !important;
          }
          table {
            width: 100% !important;
            table-layout: fixed !important;
          }
          th, td {
            word-break: normal !important;
            overflow-wrap: break-word !important;
          }
          @page {
            size: A4;
            margin: 10mm;
          }
        }
      `}</style>

    </div>
  );
}
