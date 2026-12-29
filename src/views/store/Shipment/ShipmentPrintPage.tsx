"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import { printTemplateService } from "@/services/admin/printTemplateService";
import { useDropdownsQuery } from "@/hooks/useDropdownsQuery";
import { useStore } from "@/store/useStore";

type Language = "en" | "de";

type TranslationSchema = {
  back: string;
  customerCode: string;
  vatId: string;
  date: string;
  orderNo: string;
  confirmationNo: string;
  title: string;
  shipmentNoPrefix: string;
  sNo: string;
  quantity: string;
  productDescription: string;
  terms1: string;
  terms2: string;
};

const translations: Record<Language, TranslationSchema> = {
  en: {
    back: "Back",
    customerCode: "Customer Code",
    vatId: "Customer Vat-ID.",
    date: "Date",
    orderNo: "Order No",
    confirmationNo: "Confirmation No",
    title: "Despatch",
    shipmentNoPrefix: "Shipment No",
    sNo: "S.No",
    quantity: "Quantity",
    productDescription: "Product Description",
    terms1:
      "It is the General Terms and Conditions (GTC) of Eurotextiles GmbH & Co. KG. Downgrades of quality / quantity of goods must be given in writing before use, but in any case 7 days after receipt of the goods. Goods that are washed or washed are excluded from the complaint.",
    terms2:
      "Note according to the Federal Data Protection Act: We work with EDP and have stored your name and the data otherwise required in the context of the matter. A transmission to third does not take place.",
  },

  de: {
    back: "Zurück",
    customerCode: "Kunden Nr",
    vatId: "KD. USt-IdNr.",
    date: "Datum",
    orderNo: "Order No",
    confirmationNo: "Confirmation No",
    title: "Lieferschein",
    shipmentNoPrefix: "Lieferschein Nr",
    sNo: "Pos",
    quantity: "Menge",
    productDescription: "Text",
    terms1:
      "Es gelten die Allgemeinen Geschäftsbedingungen (AGB) der Eurotextiles GmbH & Co. KG. Abweichungen von Qualität/Stückzahl der Ware müssen uns vor Benutzung, aber in jedem Fall innerhalb von 7 Tagen nach Erhalt der Ware, schriftlich mitgeteilt werden. Ware die bereits gewaschen oder benutzt wurde ist von der Reklamation ausgeschlossen.",
    terms2:
      "Hinweis nach Bundesdatenschutzgesetz: Wir arbeiten mit EDV und haben Ihren Namen und die sonst im Rahmen der Angelegenheit benötigten Daten gespeichert. Eine Übermittlung an Dritte findet nicht statt.",
  },
};

const defaultSampleProducts = [
  {
    no: 1,
    quantity: "320,000",
    uom: "Pcs",
    title: "TW 130x130 CM RIALTO/ATLAS 1er",
    material: "100% Baumwolle/Cotton, 205 g/m², 2-seitig gesäumt, Dessin: Atlaskante, RIALTO-L, mit Z-Label + Set-Verpackung",
    packageInfo: "1 Stück im Polybag mit Barcode + Flyer 6 300 (E) 40 Stück im Karton = 8 Kartons CODE: X000FXGNBF//1094972 01//KW 36",
  },
  {
    no: 2,
    quantity: "528,000",
    uom: "Pcs",
    title: "TW 130x280 CM RIALTO/ATLAS 1er",
    material: "100% Baumwolle/Cotton, 205 g/m², 2-seitig gesäumt, Dessin: Atlaskante, RIALTO-L, mit Z-Label + Set-Verpackung",
    packageInfo: "1 Stück im Polybag mit Barcode + Flyer 6 300 (E) 22 Stück im Karton = 24 Kartons CODE: X000E23GAN//1094972 02//KW 36",
  },
  {
    no: 3,
    quantity: "368,000",
    uom: "Pcs",
    title: "TW 140x240 CM RIALTO/ATLAS 1er",
    material: "100% Baumwolle/Cotton, 205 g/m², 2-seitig gesäumt, Dessin: Atlaskante, RIALTO-L, mit Z-Label + Set-Verpackung",
    packageInfo: "1 Stück im Polybag mit Barcode + Flyer 6 300 (E) 23 Stück im Karton = 16 Kartons CODE: X000FXGNBP//1094972 03//KW 36",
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
    <div className="grid grid-cols-[145px_15px_1fr] sm:grid-cols-[165px_15px_1fr] leading-[18px] py-[1px] text-[12px] break-words text-black font-normal">
      <span className="font-normal text-black">{label}</span>
      <span className="text-center font-normal text-black">:</span>
      <span className="break-words font-normal text-black pl-1">{value || "-"}</span>
    </div>
  );
}

export default function StoreShipmentPrintPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [language, setLanguage] = useState<Language>("en");
  const { primaryColor } = useStore();
  const { data: dropdownsData } = useDropdownsQuery();

  // Fetch Store Shipment Header details
  const { data: rawShipmentData } = useQuery({
    queryKey: ["storeShipment", id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await apiClient.get<any>(`/api/storeapp/tbldespatchheaderstore/?id=${id}`);
        return response;
      } catch (err) {
        console.error("Failed to fetch store shipment", err);
        return null;
      }
    },
    enabled: !!id,
  });

  // Fetch print template by menu_type 'Store Shipment'
  const { data: rawTemplateData } = useQuery({
    queryKey: ["printTemplate", "Store Shipment"],
    queryFn: () => printTemplateService.getPrintTemplatesByMenuType("Store Shipment"),
  });

  const printTemplate = useMemo(() => {
    if (!rawTemplateData) return null;
    const templates = Array.isArray(rawTemplateData) ? rawTemplateData : [rawTemplateData];
    if (templates.length === 0) return null;
    const langTarget = language === "en" ? "english" : "german";
    const match = templates.find((t: any) => t.language?.toLowerCase() === langTarget);
    return match || templates[0];
  }, [rawTemplateData, language]);

  const shipmentObj = useMemo(() => {
    if (!rawShipmentData) return null;
    let data = rawShipmentData.data !== undefined ? rawShipmentData.data : rawShipmentData;
    if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
      return data.results[0];
    }
    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }
    return data;
  }, [rawShipmentData]);

  const productLookup = useMemo(() => {
    const list = Array.isArray(dropdownsData?.prodRes)
      ? dropdownsData.prodRes
      : dropdownsData?.prodRes?.data || [];
    const map = new Map<number | string, any>();
    list.forEach((p: any) => {
      if (p.id) map.set(p.id, p);
      if (p.id) map.set(String(p.id), p);
    });
    return map;
  }, [dropdownsData?.prodRes]);

  const customerObj = shipmentObj?.d_customer_id || {};
  const customerCode = String(
    customerObj?.com_code ||
    customerObj?.id ||
    shipmentObj?.d_customer_code ||
    ""
  );

  const customerName =
    customerObj?.com_name ||
    shipmentObj?.customerName ||
    "";

  const customerStreet = customerObj?.com_street || "";
  const customerCity = customerObj?.com_city || "";
  const customerZip = customerObj?.com_zip || "";
  const customerCountry = typeof customerObj?.com_country === 'object' && customerObj?.com_country !== null
    ? (customerObj.com_country.name || customerObj.com_country.country_name || customerObj.com_country.code || '')
    : (customerObj?.com_country ? String(customerObj.com_country) : "");
  const customerAddress = customerObj?.com_address || shipmentObj?.d_customer_address || "";

  const vatId =
    customerObj?.com_vat_id ||
    customerObj?.vat_id ||
    customerObj?.com_ustid ||
    shipmentObj?.d_vat_id ||
    "";

  const shipmentDate = useMemo(() => {
    const rawDate = shipmentObj?.d_despatch_date || shipmentObj?.created_date || shipmentObj?.shipmentDate;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        return `${day}-${month}-${year}`;
      }
      return rawDate;
    }
    return "17-08-2026";
  }, [shipmentObj]);

  const rawDetails = useMemo(() => {
    return (
      shipmentObj?.TblMasterProductinTblDespatchdetailsStore ||
      shipmentObj?.items ||
      shipmentObj?.details ||
      shipmentObj?.despatch_details ||
      []
    );
  }, [shipmentObj]);

  const orderNo = useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      for (const item of rawDetails) {
        if (item.dd_order_code) return item.dd_order_code;
      }
    }
    return (
      shipmentObj?.d_order_id?.so_code ||
      shipmentObj?.d_order_id?.order_code ||
      shipmentObj?.orderCode ||
      "ORD073624"
    );
  }, [rawDetails, shipmentObj]);

  const confirmationNo = useMemo(() => {
    if (shipmentObj?.d_order_id?.so_cus_pono) return shipmentObj.d_order_id.so_cus_pono;
    if (shipmentObj?.d_confirmation_no) return shipmentObj.d_confirmation_no;
    if (shipmentObj?.confirmation_no) return shipmentObj.confirmation_no;
    if (shipmentObj?.d_order_id?.confirmation_no) return shipmentObj.d_order_id.confirmation_no;
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      for (const item of rawDetails) {
        if (item.confirmation_no) return item.confirmation_no;
      }
    }
    return "-";
  }, [shipmentObj, rawDetails]);

  const shipmentNo = shipmentObj?.d_code || shipmentObj?.shipmentCode || shipmentObj?.d_shipment_no || "DES0052494";

  useEffect(() => {
    const originalTitle = document.title;
    if (shipmentNo) {
      document.title = String(shipmentNo);
    }
    return () => {
      document.title = originalTitle;
    };
  }, [shipmentNo]);

  const products = useMemo(() => {
    if (Array.isArray(rawDetails) && rawDetails.length > 0) {
      const dispatchedItems = rawDetails.filter((item: any) => {
        const despatchQtyNum = parseFloat(item.dd_despatch_quantity ?? "0") || 0;
        return despatchQtyNum > 0;
      });
      return dispatchedItems.map((item: any, idx: number) => {
        const despatchQtyNum = parseFloat(item.dd_despatch_quantity || "0") || 0;
        const qtyNum = despatchQtyNum;

        let uomVal = item.dd_uom || item.uom || "Pcs";
        if (language === "de" && (uomVal.toLowerCase() === "pcs" || uomVal.toLowerCase() === "stk" || uomVal.toLowerCase() === "piece")) {
          uomVal = "Stk";
        }

        const prodId = item.dd_product_id || item.product_id;
        const prodInfo = typeof prodId === "object" ? prodId : productLookup.get(prodId);

        const prodTitle =
          item.product_title ||
          item.product_name ||
          item.title ||
          prodInfo?.p_name ||
          prodInfo?.name ||
          (item.dd_product_id_details?.p_name) ||
          `TW 130x130 CM RIALTO/ATLAS 1er`;

        const prodMaterial =
          item.material ||
          item.description ||
          item.product_description ||
          prodInfo?.p_description ||
          prodInfo?.pr_name ||
          (item.dd_product_id_details?.p_description) ||
          "100% Baumwolle/Cotton, 205 g/m², 2-seitig gesäumt, Dessin: Atlaskante, RIALTO-L, mit Z-Label + Set-Verpackung";

        const prodPackaging =
          item.packaging_info ||
          item.packageInfo ||
          item.remarks ||
          prodInfo?.remarks ||
          `1 Stück im Polybag mit Barcode + Flyer 6 300 (E) 40 Stück im Karton = 8 Kartons CODE: X000FXGNBF//1094972 01//KW 36`;

        return {
          no: idx + 1,
          quantity: qtyNum.toLocaleString("de-DE", { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
          uom: uomVal,
          title: prodTitle,
          material: prodMaterial,
          packageInfo: prodPackaging,
        };
      });
    }

    return defaultSampleProducts.map(p => ({
      ...p,
      uom: language === "de" && p.uom === "Pcs" ? "Stk" : p.uom,
    }));
  }, [rawDetails, productLookup, language]);

  const t = translations[language];

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/store/shipment");
    }
  };

  useEffect(() => {
    if (!shipmentNo || shipmentNo === "-") return;
    const prevTitle = document.title;
    document.title = shipmentNo;
    return () => {
      document.title = prevTitle;
    };
  }, [shipmentNo]);

  const handlePrint = () => {
    const prevTitle = document.title;
    if (shipmentNo && shipmentNo !== "-") {
      document.title = shipmentNo;
    }
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  };

  const defaultFooterHtml = `
<table style="width:100%; border-collapse:collapse; font-family:Arial, Helvetica, sans-serif; font-size:10px; color:#000; border-top:1px solid #000000; padding-top:6px; margin-top:8px;">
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

  const footerHtml = useMemo(() => {
    const rawFooter = printTemplate?.footer_template;
    if (rawFooter && rawFooter.replace(/<[^>]*>/g, '').trim().length > 0) {
      return rawFooter;
    }
    return defaultFooterHtml;
  }, [printTemplate, defaultFooterHtml]);

  return (
    <div className="min-h-screen print:min-h-0 print:h-auto bg-white font-[Arial,Helvetica,sans-serif] text-[12px] text-black">

      {/* SCREEN PREVIEW CONTAINER */}
      <div className="invoice-preview-container">

        {/* TOP TOOLBAR */}
        <div className="invoice-toolbar max-w-[1200px] mx-auto flex items-center justify-between mb-3 px-1">
          <div className="text-[16px] text-[#4d6275]">
            <b className="font-semibold">Print: </b>
            <span>Shipment</span>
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
            <main className="min-w-0 flex-1 px-[14px] sm:px-[20px] pt-[16px] pb-[30px] text-black">
              <div>

                {/* COMPANY HEADER & LOGO/CUSTOMER INFO ROW */}
                <section className="invoice-header relative flex flex-row items-start justify-between gap-4 pb-2">
                  {/* LEFT: COMPANY ADDRESS & CUSTOMER */}
                  <div className="invoice-company-header max-w-[55%] text-[12px] leading-[17px] font-normal text-black">
                    <div className="underline text-black mb-0.5">
                      Eurotextiles GmbH &amp; Co. KG, Frankfurter straße 63-69, 65760
                    </div>
                    {customerName && <div className="text-black mt-0.5">{customerName}</div>}
                    <div className="whitespace-pre-line font-normal text-[11.5px] mt-0.5 text-black">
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

                    <div className="w-full text-[12px] space-y-[1px] text-black">
                      <InfoRow label={t.customerCode} value={customerCode} />
                      <InfoRow label={t.vatId} value={vatId} />
                      <InfoRow label={t.date} value={shipmentDate} />
                      <InfoRow label={t.orderNo} value={orderNo} />
                      <InfoRow label={t.confirmationNo} value={confirmationNo} />
                    </div>
                  </div>
                </section>

                {/* INVOICE TITLE */}
                <h1 className="my-[20px] mb-[12px] text-center text-[16px] font-bold text-black tracking-wide">
                  {t.title}
                </h1>

                {/* SHIPMENT NO SUBHEADER */}
                <div className="text-[12px] font-normal text-black mb-1">
                  {t.shipmentNoPrefix}: {shipmentNo}
                </div>

                {/* TABLE */}
                <div className="w-full my-1">
                  <table className="w-full table-fixed border-collapse text-[11px] text-black border border-black">
                    <thead>
                      <tr>
                        <th className="w-[50px] border border-black p-[4px] px-[6px] text-center font-bold text-black">
                          {t.sNo}
                        </th>
                        <th colSpan={2} className="w-[140px] border border-black p-[4px] px-[6px] text-center font-bold text-black">
                          {t.quantity}
                        </th>
                        <th className="border border-black p-[4px] px-[6px] text-center font-bold text-black">
                          {t.productDescription}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {products.map((product) => (
                        <tr key={product.no}>
                          <td className="border border-black p-[4px] px-[6px] text-left align-top leading-[16px] whitespace-nowrap text-black font-normal">
                            {product.no}
                          </td>
                          <td className="w-[95px] border border-black p-[4px] px-[6px] align-top text-right leading-[16px] whitespace-nowrap text-black font-normal">
                            {product.quantity}
                          </td>
                          <td className="w-[45px] border border-black p-[4px] px-[6px] align-top text-left leading-[16px] whitespace-nowrap text-black font-normal">
                            {product.uom}
                          </td>
                          <td className="border border-black p-[4px] px-[6px] align-top text-left leading-[16px] break-words whitespace-normal overflow-hidden text-black font-normal">
                            <div className="text-black leading-[16px] break-words">
                              {product.title}
                            </div>
                            {product.material && (
                              <div className="text-[11px] text-black leading-[16px] break-words">
                                {product.material}
                              </div>
                            )}
                            {product.packageInfo && (
                              <div className="text-[11px] text-black leading-[16px] break-words mt-2">
                                {product.packageInfo}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* TERMS & REMARKS SECTION */}
                <section className="mt-4 mb-6 print:mb-0 text-[10px] leading-[15px] text-black font-normal space-y-2">
                  {String(shipmentObj?.comments || '').trim() && (
                    <div className="my-[6px] p-2 border border-black/30 bg-slate-50/40 whitespace-pre-line">
                      <b className="font-bold">{language === 'de' ? 'Kommentare' : 'Comments'}:</b> {String(shipmentObj.comments).trim()}
                    </div>
                  )}
                  <p className="my-[6px] whitespace-pre-line">
                    {t.terms1}
                  </p>
                  <p className="my-[6px] whitespace-pre-line">
                    {t.terms2}
                  </p>
                </section>

                {/* DIVIDER LINE */}
                <div className="border-t border-black my-4 print:hidden" />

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
            height: auto !important;
            min-height: 0 !important;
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
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
          }

          /* LEFT BLUE SIDEBAR - repeated on every printed page */
          .invoice-sidebar {
            position: fixed !important;
            top: 0 !important;
            bottom: 0 !important;
            left: 0 !important;
            width: 14mm !important;
            height: 100vh !important;
            margin: 0 !important;
            padding: 0 !important;
            background-color: #e7f0f6 !important;
            color: #0876b8 !important;
            font-size: 24px !important;
            font-weight: bold !important;
            letter-spacing: 4px !important;
            writing-mode: vertical-rl !important;
            transform: rotate(180deg) !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            z-index: 10 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          main {
            padding-top: 0 !important;
            padding-bottom: 0 !important;
            padding-right: 0 !important;
            padding-left: 8mm !important;
            color: #000000 !important;
          }

          table {
            border-collapse: collapse !important;
            width: 100% !important;
            color: #000000 !important;
          }

          table, th, td {
            border-color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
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

          .invoice-print-footer {
            position: fixed !important;
            bottom: 6mm !important;
            left: 20mm !important;
            right: 15mm !important;
            width: calc(100% - 35mm) !important;
            background: #ffffff !important;
            padding-top: 3mm !important;
            border-top: 1px solid #000000 !important;
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 9px !important;
            line-height: 1.25 !important;
            z-index: 9999 !important;
            display: block !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .invoice-print-footer table {
            width: 100% !important;
            border: none !important;
            margin: 0 !important;
            border-collapse: collapse !important;
            font-size: 9px !important;
            line-height: 1.3 !important;
            color: #000000 !important;
          }

          .invoice-print-footer td {
            border: none !important;
            padding: 0 3mm !important;
            vertical-align: top !important;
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
        }
      `}</style>
    </div>
  );
}
