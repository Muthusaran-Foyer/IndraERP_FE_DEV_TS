import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingOneOneInvoiceService } from '@/services/trading/tradingOneOneInvoiceService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { productCatalogService } from '@/services/config/productCatalogService';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import {
  ArrowLeft,
  Save,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import { Invoice, InvoiceItem } from '@/types/trading';
import { toast } from 'sonner';
import { getCurrencySymbol } from '@/utils/currencyUtils';

export default function OneOneInvoiceCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const shipmentDataState = location.state?.shipmentData;
  const isEdit = !!id;
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const { primaryColor } = useStore();

  const [formData, setFormData] = useState<Partial<Invoice> & {
    comments?: string;
    clearanceCharges?: number;
    clearanceIsPercentage?: boolean;
    clearancePercentage?: number;
    customs?: number;
    customsIsPercentage?: boolean;
    customsPercentage?: number;
  }>({
    code: '',
    date: new Date().toISOString(),
    customerName: '',
    shipmentCode: '',
    salesPerson: '',
    netAmount: 0,
    taxPercent: 0,
    taxAmount: 0,
    invoiceAmount: 0,
    blNo: '',
    containerNo: '',
    comments: '',
    clearanceCharges: 0,
    clearanceIsPercentage: true,
    clearancePercentage: 0,
    customs: 0,
    customsIsPercentage: true,
    customsPercentage: 0,
    items: [
      {
        id: '1',
        sNo: 1,
        articleNo: '',
        productName: '',
        uom: '',
        designDetail: '',
        remarks: '',
        productDescription: '',
        quantity: 0,
        price: 0
      }
    ]
  });

  const [date, setDate] = useState<Date | undefined>(new Date());
  const [currency, setCurrency] = useState<{
    currency_id?: number | null;
    currency_code?: string;
    currency_name?: string;
    conversion_factor?: string;
  } | null>(null);
  const [isLoadingCurrency, setIsLoadingCurrency] = useState(false);
  const [selectedShipmentLabel, setSelectedShipmentLabel] = useState<string>('');
  const hasLoadedShipmentRef = useRef(false);

  const { data: custData } = useQuery({
    queryKey: ['customers'],
    queryFn: () => dropdownService.getCustomers()
  });

  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const { data: shipmentData } = useQuery({
    queryKey: ['shipments', formData.customerName],
    queryFn: () => dropdownService.getShipmentDropdown(formData.customerName as string),
    enabled: !!formData.customerName
  });

  const getOptions = (data: any, labelKeys: string[]) => {
    const list = Array.isArray(data?.data) ? data.data : data?.data?.results || data?.results || (Array.isArray(data) ? data : []);
    const arr = Array.isArray(list) ? list : [];
    return arr.map((item: any, index: number) => {
      if (item.value !== undefined && item.label !== undefined) {
        return { label: String(item.label), value: String(item.value) };
      }
      const val = item.id ?? item._id ?? item.code ?? index;
      let label = String(val);
      for (const k of labelKeys) {
        if (item[k]) {
          label = item[k];
          break;
        }
      }
      return { label, value: String(val) };
    });
  };

  const customerOptions = useMemo(() => getOptions(custData, ['com_displayname', 'name', 'com_name']), [custData]);
  const salesPersonOptions = useMemo(() => getOptions(spData, ['display_name', 'username', 'name', 'first_name', 'full_name']), [spData]);
  const productOptions = useMemo(() => getOptions(prodData, ['p_name', 'prod_name', 'name']), [prodData]);

  const shipmentOptions = useMemo(() => {
    const list = Array.isArray(shipmentData?.data) ? shipmentData.data : shipmentData?.data?.results || shipmentData?.results || (Array.isArray(shipmentData) ? shipmentData : []);
    const arr = Array.isArray(list) ? list : [];
    const options = arr.map((item: any, index: number) => {
      const pk = item.id ?? item._id ?? item.value ?? item.shipment_id ?? item.pk;
      const code = item.shipmentCode || item.shipment_code || item.s_code || item.code || item.label || item.shipment_no || item.sh_code || String(pk || index);
      const val = item.value !== undefined ? String(item.value) : String(pk !== undefined ? pk : code);
      return {
        label: String(code),
        value: val,
        code: String(code),
        pk,
        raw: item
      };
    });

    if (formData.shipmentCode && !options.some((s: any) => String(s.value) === String(formData.shipmentCode) || String(s.label) === String(formData.shipmentCode))) {
      options.unshift({
        label: selectedShipmentLabel || String(formData.shipmentCode),
        value: String(formData.shipmentCode),
        code: selectedShipmentLabel || String(formData.shipmentCode),
        pk: formData.shipmentCode,
        raw: null
      });
    }

    return options;
  }, [shipmentData, formData.shipmentCode, selectedShipmentLabel]);



  // Calculate totals whenever items, tax, clearance, or customs change
  useEffect(() => {
    setFormData(prev => {
      const itemsSum = (prev.items || []).reduce((acc, item) => acc + (Number(item.quantity) * Number(item.price)), 0);

      // If items have calculated positive total, use it; otherwise retain existing netAmount (from shipment header s_inv_amt)
      const rawNet = itemsSum > 0 ? itemsSum : (Number(prev.netAmount) || 0);
      const net = Number(rawNet.toFixed(2));
      const taxAmt = Number(((net * (Number(prev.taxPercent) || 0)) / 100).toFixed(2));
      const clearanceIsPct = prev.clearanceIsPercentage ?? true;
      const clearancePct = Number(prev.clearancePercentage) || 0;
      const clearanceAmt = clearanceIsPct
        ? Number(((net * clearancePct) / 100).toFixed(2))
        : Number((Number(prev.clearanceCharges) || 0).toFixed(2));
      const customsIsPct = prev.customsIsPercentage ?? true;
      const customsPct = Number(prev.customsPercentage) || 0;
      const customsAmt = customsIsPct
        ? Number(((net * customsPct) / 100).toFixed(2))
        : Number((Number(prev.customs) || 0).toFixed(2));
      const invAmt = Number(Math.max(0, net + taxAmt + clearanceAmt + customsAmt).toFixed(2));

      // Only update if values actually changed to prevent unnecessary re-renders
      if (
        prev.netAmount === net &&
        prev.taxAmount === taxAmt &&
        prev.clearanceCharges === clearanceAmt &&
        prev.customs === customsAmt &&
        prev.invoiceAmount === invAmt
      ) {
        return prev;
      }

      return {
        ...prev,
        netAmount: net,
        taxAmount: taxAmt,
        clearanceCharges: clearanceAmt,
        customs: customsAmt,
        invoiceAmount: invAmt
      };
    });
  }, [
    formData.items,
    formData.taxPercent,
    formData.clearanceIsPercentage,
    formData.clearancePercentage,
    formData.clearanceCharges,
    formData.customsIsPercentage,
    formData.customsPercentage,
    formData.customs,
  ]);

  const loadShipmentData = async (shipmentIdOrCode: string | number, fallbackState?: any, preserveInvoiceAmounts: boolean = false) => {
    if (!shipmentIdOrCode && !fallbackState) {
      setCurrency(null);
      setSelectedShipmentLabel('');
      return;
    }

    try {
      const matchedShipment = shipmentOptions.find((s: any) =>
        String(s.value) === String(shipmentIdOrCode) ||
        String(s.label) === String(shipmentIdOrCode) ||
        String(s.code) === String(shipmentIdOrCode)
      );

      const shipmentId = fallbackState?.id ||
        fallbackState?.shipment_id ||
        matchedShipment?.pk ||
        matchedShipment?.raw?.id ||
        matchedShipment?.raw?.shipment_id ||
        shipmentIdOrCode;

      if (shipmentId) {
        setIsLoadingCurrency(true);
        try {
          const curRes: any = await tradingOneOneInvoiceService.getShipmentCurrency('trading', Number(shipmentId) || shipmentId);
          const cData = curRes?.data || curRes;
          if (cData && (cData.currency_id || cData.currency_code)) {
            setCurrency(cData);
          }
        } catch (curErr) {
          console.warn('Failed to fetch shipment currency', curErr);
        } finally {
          setIsLoadingCurrency(false);
        }
      }

      const unpack = (res: any) => {
        if (!res) return null;
        const raw = res?.data !== undefined ? res.data : res;
        if (Array.isArray(raw)) return raw[0] || null;
        if (raw?.results && Array.isArray(raw.results)) return raw.results[0] || null;
        return raw;
      };

      let fullShipment: any = null;

      // 1. Fetch via tradingShipmentService.getShipmentById (/api/tradingapp/tblshipmentheadertrading/?id=)
      try {
        const res = await tradingShipmentService.getShipmentById(shipmentId);
        const fetched = unpack(res);
        if (fetched) {
          fullShipment = fetched;
        }
      } catch (err) {
        console.warn('tradingShipmentService.getShipmentById failed', err);
      }

      // 2. Fallback to dropdownService.getShipmentDetail
      const hasItems = fullShipment && (
        (Array.isArray(fullShipment.TblShipmentDetailsTrading) && fullShipment.TblShipmentDetailsTrading.length > 0) ||
        (Array.isArray(fullShipment.SD_SIDinTblShipmentDetailsTrading) && fullShipment.SD_SIDinTblShipmentDetailsTrading.length > 0) ||
        (Array.isArray(fullShipment.shipment_details) && fullShipment.shipment_details.length > 0) ||
        (Array.isArray(fullShipment.items) && fullShipment.items.length > 0)
      );

      if (!hasItems) {
        try {
          const detailRes = await dropdownService.getShipmentDetail('Trading', shipmentId);
          const fetched = unpack(detailRes);
          if (fetched) {
            if (!fullShipment) {
              fullShipment = fetched;
            } else {
              fullShipment.TblShipmentDetailsTrading = fetched.TblShipmentDetailsTrading ||
                fetched.SD_SIDinTblShipmentDetailsTrading ||
                fetched.shipment_details ||
                fetched.items ||
                [];
            }
          }
        } catch (err) {
          console.warn('dropdownService.getShipmentDetail failed', err);
        }
      }

      if (!fullShipment && fallbackState) {
        fullShipment = fallbackState;
      }

      if (fullShipment) {
        const codeStr = fullShipment.s_code || fullShipment.shipment_code || fallbackState?.s_code || fallbackState?.shipmentCode || String(shipmentId);
        const shipValueStr = String(fullShipment.id || fallbackState?.id || shipmentId);
        setSelectedShipmentLabel(codeStr);

        // Resolve customer ID
        const custObj = fullShipment.s_cust_sup || fallbackState?.s_cust_sup || fullShipment.order_id?.so_cutomer_id || fallbackState?.order_id?.so_cutomer_id;
        let customerId = typeof custObj === 'object' && custObj !== null
          ? (custObj.id || custObj.pk || custObj.value)
          : (custObj || fullShipment.customer_id || fallbackState?.customer_id || fullShipment.s_customer_id || fallbackState?.s_customer_id || '');

        const custName = fallbackState?.customerName || fullShipment.customerName || (typeof custObj === 'object' ? (custObj.com_displayname || custObj.com_name || custObj.name) : '');
        if (customerOptions.length > 0) {
          const matched = customerOptions.find((c: any) =>
            String(c.value) === String(customerId) ||
            String(c.label).toLowerCase() === String(customerId).toLowerCase() ||
            (custName && String(c.label).toLowerCase() === String(custName).toLowerCase())
          );
          if (matched) customerId = matched.value;
        }

        // Resolve sales person
        const spObj = fullShipment.s_sales_person || fallbackState?.s_sales_person || fullShipment.sales_person || fallbackState?.sales_person;
        let salesPersonId = typeof spObj === 'object' && spObj !== null ? (spObj.id || spObj.pk) : (spObj || '');
        if (salesPersonId && salesPersonOptions.length > 0) {
          const matchedSp = salesPersonOptions.find((sp: any) =>
            String(sp.value) === String(salesPersonId) ||
            String(sp.label).toLowerCase() === String(salesPersonId).toLowerCase()
          );
          if (matchedSp) salesPersonId = matchedSp.value;
        }

        const blNo = fullShipment.s_bl_no || fallbackState?.s_bl_no || fullShipment.bl_no || '';
        const containerNo = fullShipment.s_container_no || fallbackState?.s_container_no || fullShipment.container_no || '';

        // Fetch Order details for prices if available
        const orderId =
          fullShipment.order_id?.id ||
          fullShipment.order_id?.pk ||
          fallbackState?.order_id?.id ||
          fallbackState?.order_id?.pk ||
          fullShipment.s_order_code ||
          fallbackState?.s_order_code ||
          fullShipment.s_order_id?.id ||
          fullShipment.s_order_id ||
          fullShipment.s_order_code?.id ||
          fullShipment.s_trading_order_id?.id ||
          fullShipment.s_trading_order_id ||
          fallbackState?.s_order_id;

        let orderItems: any[] = [];
        if (orderId) {
          try {
            const ordRes = await tradingOrderService.getOrderById(orderId);
            const ordData = unpack(ordRes);
            if (ordData) {
              orderItems =
                ordData.agen_trad_po_idFROMTblMasterOrderTrading ||
                ordData.agen_trad_po_idFROMTblMasterOrder ||
                ordData.TblMasterOrderinMasterOrderDetails ||
                ordData.TblOrderdetailsTrading ||
                ordData.order_details ||
                ordData.items ||
                ordData.details ||
                [];
              if (!salesPersonId) {
                const ordSp = ordData.so_sales_person_id || ordData.so_sales_person;
                salesPersonId = typeof ordSp === 'object' && ordSp !== null ? (ordSp.id || ordSp.pk) : (ordSp || '');
              }
              if (!customerId) {
                const ordCust = ordData.so_cutomer_id;
                customerId = typeof ordCust === 'object' && ordCust !== null ? (ordCust.id || ordCust.pk) : (ordCust || '');
              }
            }
          } catch (e) {
            console.warn('Failed to fetch order details for pricing', e);
          }
        }

        // Fetch Schedule details for prices if available
        const scheduleCode =
          fullShipment.s_schedule_id ||
          fallbackState?.s_schedule_id ||
          (Array.isArray(fullShipment.s_schedules) && fullShipment.s_schedules[0]?.sh_code) ||
          null;
        let scheduleProducts: any[] = [];
        if (scheduleCode) {
          try {
            const schRes = await tradingScheduleService.getScheduleByCode(scheduleCode);
            const schData = unpack(schRes);
            scheduleProducts = schData?.products || schData?.data?.products || [];
          } catch (e) {
            console.warn('Failed to fetch schedule for pricing', e);
          }
        }

        // Extract raw items
        const rawItems = fullShipment.TblShipmentDetailsTrading ||
          fullShipment.SD_SIDinTblShipmentDetailsTrading ||
          fullShipment.shipment_details ||
          fullShipment.items ||
          fallbackState?.TblShipmentDetailsTrading ||
          fallbackState?.SD_SIDinTblShipmentDetailsTrading ||
          fallbackState?.shipment_details ||
          [];

        const rawItemsList = Array.isArray(rawItems) ? rawItems : [];
        const shippedList = rawItemsList.filter((it: any) => (parseFloat(it.sd_quantity || it.quantity || 0) || 0) > 0);
        const itemsList = shippedList.length > 0 ? shippedList : rawItemsList;
        const fullProducts = Array.isArray(prodData) ? prodData : (prodData?.data || prodData?.results || []);

        const mappedItems: InvoiceItem[] = await Promise.all(itemsList.map(async (item: any, i: number) => {
          const prodId = typeof item.sd_product_id === 'object' && item.sd_product_id !== null
            ? (item.sd_product_id.id || item.sd_product_id.product_id)
            : (item.sd_product_id || item.sd_article_no?.id || item.sd_article_no || item.product_id || item.product);

          const matchedProd = fullProducts.find((p: any) => String(p.id) === String(prodId));

          let articleNo = item.sd_product_id_details?.p_article_no ||
            item.sd_article_no ||
            item.article_no ||
            matchedProd?.p_article_no ||
            matchedProd?.article_no ||
            matchedProd?.p_code ||
            matchedProd?.product_code ||
            (prodId ? String(prodId) : '');

          let pName = item.sd_product_id_details?.p_name ||
            (typeof item.sd_product_id === 'object' ? (item.sd_product_id.p_name || item.sd_product_id.name || item.sd_product_id.product_name) : null) ||
            matchedProd?.p_name ||
            matchedProd?.name ||
            matchedProd?.pr_name ||
            matchedProd?.product_name ||
            item.product_name ||
            '';

          let uomName = (typeof item.sd_uom === 'object' ? item.sd_uom?.name : item.sd_uom) ||
            item.sd_product_id_details?.p_uom?.name ||
            matchedProd?.p_uom?.uom_name ||
            matchedProd?.p_uom?.name ||
            matchedProd?.uom?.uom_name ||
            matchedProd?.uom ||
            '';

          const design = item.sd_design_no || item.design_detail || item.design_no || '';
          const remarks = item.sd_remarks || item.remarks || '';
          let desc = item.sd_product_id_details?.p_description || item.sd_description || matchedProd?.p_description || item.description || '';
          const qty = Math.max(0, parseFloat(item.sd_quantity || item.quantity || 0) || 0);

          // Resolve price
          let price = Math.max(0, parseFloat(item.sd_rate || item.rate || item.price || item.sd_price || item.customer_price || item.selling_price || item.sd_customer_price || item.od_rate || 0) || 0);

          if (price <= 0 && orderItems.length > 0) {
            const matchedOrderItem = orderItems.find((od: any) =>
              (item.sd_order_detail_id && String(od.id) === String(item.sd_order_detail_id)) ||
              (prodId && String(od.product_id?.id || od.product_id || od.od_product_id?.id || od.od_product_id) === String(prodId))
            );
            if (matchedOrderItem) {
              price = Math.max(0, parseFloat(matchedOrderItem.customer_price || matchedOrderItem.price || matchedOrderItem.od_rate || matchedOrderItem.selling_price || matchedOrderItem.unit_price || 0) || 0);
              if (!articleNo && (matchedOrderItem.article_no || matchedOrderItem.od_article_no || matchedOrderItem.product_article_no)) {
                articleNo = matchedOrderItem.article_no || matchedOrderItem.od_article_no || matchedOrderItem.product_article_no;
              }
              if (!pName && (matchedOrderItem.product_name || matchedOrderItem.p_name)) {
                pName = matchedOrderItem.product_name || matchedOrderItem.p_name;
              }
              if (!uomName && (matchedOrderItem.uom?.uom_name || matchedOrderItem.uom?.name || (typeof matchedOrderItem.uom === 'string' ? matchedOrderItem.uom : ''))) {
                uomName = matchedOrderItem.uom?.uom_name || matchedOrderItem.uom?.name || (typeof matchedOrderItem.uom === 'string' ? matchedOrderItem.uom : '');
              }
              if (!desc && (matchedOrderItem.order_description || matchedOrderItem.description)) {
                desc = matchedOrderItem.order_description || matchedOrderItem.description;
              }
            }
          }

          if (price <= 0 && scheduleProducts.length > 0) {
            const matchedSchItem = scheduleProducts.find((sp: any) =>
              (item.sd_order_detail_id && String(sp.sh_order_detail_id) === String(item.sd_order_detail_id)) ||
              (prodId && String(sp.product_id?.id || sp.product_id) === String(prodId))
            );
            if (matchedSchItem) {
              price = Math.max(0, parseFloat(matchedSchItem.price || matchedSchItem.selling_price || matchedSchItem.customer_price || 0) || 0);
              if (!articleNo && matchedSchItem.product_article_no) articleNo = matchedSchItem.product_article_no;
              if (!pName && matchedSchItem.product_name) pName = matchedSchItem.product_name;
              if (!uomName && (matchedSchItem.uom?.name || (typeof matchedSchItem.uom === 'string' ? matchedSchItem.uom : ''))) {
                uomName = matchedSchItem.uom?.name || (typeof matchedSchItem.uom === 'string' ? matchedSchItem.uom : '');
              }
              if (!desc && matchedSchItem.order_description) desc = matchedSchItem.order_description;
            }
          }

          if (prodId && (!pName || !articleNo || price <= 0)) {
            try {
              const pRes = await productCatalogService.getProductById(prodId);
              const pData = Array.isArray(pRes?.data) ? pRes.data[0] : (pRes?.data || pRes);
              if (pData) {
                if (!articleNo || articleNo === String(prodId)) {
                  articleNo = pData.p_article_no || pData.article_no || pData.p_code || pData.product_code || String(prodId);
                }
                if (!pName) {
                  pName = pData.p_name || pData.name || pData.pr_name || pData.product_name || '';
                }
                if (!uomName) {
                  uomName = pData.p_uom?.name || pData.p_uom?.uom_name || pData.uom || '';
                }
                if (price <= 0) {
                  price = Math.max(0, parseFloat(pData.p_price || pData.price || 0) || 0);
                }
                if (!desc) {
                  desc = pData.p_description || pData.description || '';
                }
              }
            } catch (err) {
              console.warn('Product catalog lookup failed for product id', prodId, err);
            }
          }

          return {
            id: String(i + 1),
            sNo: i + 1,
            articleNo: String(articleNo || ''),
            productName: pName || 'Product',
            uom: uomName || 'PCS',
            designDetail: design,
            remarks: remarks,
            productDescription: desc,
            quantity: qty,
            price: price
          };
        }));

        // Extract net amount from s_inv_amt or c_inv_amt
        const rawNet = fullShipment.s_inv_amt ?? fallbackState?.s_inv_amt ?? fullShipment.c_inv_amt ?? fullShipment.s_bal_amt;
        const shipmentNetAmt = (rawNet !== undefined && rawNet !== null && rawNet !== '') ? parseFloat(rawNet) : null;

        if (mappedItems.length === 1 && mappedItems[0].price === 0 && mappedItems[0].quantity > 0 && shipmentNetAmt && shipmentNetAmt > 0) {
          mappedItems[0].price = Number((shipmentNetAmt / mappedItems[0].quantity).toFixed(2));
        }

        const itemsSum = mappedItems.reduce((acc, it) => acc + (it.quantity * it.price), 0);
        const net = Number((itemsSum > 0 ? itemsSum : (shipmentNetAmt !== null && !isNaN(shipmentNetAmt) ? shipmentNetAmt : 0)).toFixed(2));

        setFormData(prev => {
          const taxAmt = (net * (Number(prev.taxPercent) || 0)) / 100;
          const invAmt = net + taxAmt;

          return {
            ...prev,
            customerName: preserveInvoiceAmounts && prev.customerName ? prev.customerName : (customerId ? String(customerId) : prev.customerName),
            shipmentCode: shipValueStr,
            salesPerson: preserveInvoiceAmounts && prev.salesPerson ? prev.salesPerson : (salesPersonId ? String(salesPersonId) : prev.salesPerson),
            blNo: prev.blNo || blNo,
            containerNo: prev.containerNo || containerNo,
            netAmount: preserveInvoiceAmounts && prev.netAmount ? prev.netAmount : net,
            taxAmount: preserveInvoiceAmounts ? prev.taxAmount : taxAmt,
            invoiceAmount: preserveInvoiceAmounts && prev.invoiceAmount ? prev.invoiceAmount : invAmt,
            items: mappedItems.length > 0 ? mappedItems : prev.items
          };
        });

        if (mappedItems.length > 0 && !preserveInvoiceAmounts) {
          toast.success(`Loaded ${mappedItems.length} product(s) from shipment.`);
        }
      }
    } catch (error) {
      console.error("Failed to load products from shipment:", error);
    }
  };

  const handleShipmentChange = async (val: string) => {
    setFormData(prev => ({ ...prev, shipmentCode: val }));
    if (!val) {
      setCurrency(null);
      setSelectedShipmentLabel('');
      return;
    }
    await loadShipmentData(val);
  };

  useEffect(() => {
    if (shipmentDataState && !isEdit && !hasLoadedShipmentRef.current) {
      hasLoadedShipmentRef.current = true;
      loadShipmentData(shipmentDataState.id || shipmentDataState.s_code, shipmentDataState);
    }
  }, [shipmentDataState, isEdit]);

  useEffect(() => {
    if (formData.customerName && customerOptions.length > 0) {
      const isNumericId = !isNaN(Number(formData.customerName));
      if (!isNumericId) {
        const matched = customerOptions.find((c: any) =>
          String(c.label).toLowerCase() === String(formData.customerName).toLowerCase()
        );
        if (matched) {
          setFormData(prev => ({ ...prev, customerName: matched.value }));
        }
      }
    }
  }, [customerOptions, formData.customerName]);

  const { data: invoiceData, isLoading: isInvoiceLoading } = useQuery({
    queryKey: ['oneOneInvoice', id],
    queryFn: () => tradingOneOneInvoiceService.getInvoiceById(id as string),
    enabled: isEdit,
  });

  console.log("invoiceData", invoiceData)

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (invoiceData) {
      let data = invoiceData.data || invoiceData;
      if (data?.results && Array.isArray(data.results) && data.results.length > 0) {
        data = data.results[0];
      } else if (Array.isArray(data) && data.length > 0) {
        data = data[0];
      }

      const getSafeId = (val: any) => {
        if (!val) return '';
        if (typeof val === 'object') {
          return (val.id ?? val._id ?? val.com_key ?? val.code ?? val.customer_id ?? val.shipment_id ?? val.sales_person_id ?? val.value ?? '').toString();
        }
        return val.toString();
      };

      const codeVal = data.otoi_code || '';
      const custVal = getSafeId(data.otoi_customer_id);
      const shipVal = getSafeId(data.otoi_shipment_id);
      const salesPVal = getSafeId(data.otoi_sales_person);
      const blNoVal = data.otoi_bl_no || data.blNo || data.bl_no || data.otoi_shipment_id?.s_bl_no || data.otoi_shipment_id?.bl_no || '';
      const containerNoVal = data.otoi_container_no || data.containerNo || data.container_no || data.otoi_shipment_id?.s_container_no || data.otoi_shipment_id?.container_no || '';
      const netAmtVal = Number(data.otoi_shipment_amount) || 0;
      const taxPerVal = Number(data.otoi_tax_per) || 0;
      const taxAmtVal = Number(data.otoi_tax_amount) || 0;
      const invAmtVal = Number(data.otoi_invoice_amount) || 0;
      const clearanceAmtVal = Number(data.otoi_clearance_charges) || 0;
      const clearancePctVal = Number(data.otoi_clearance_percentage) || 0;
      const clearanceIsPctVal =
        data.otoi_clearance_is_percentage !== undefined && data.otoi_clearance_is_percentage !== null
          ? Boolean(data.otoi_clearance_is_percentage)
          : !(clearanceAmtVal > 0 && clearancePctVal === 0);
      const customsAmtVal = Number(data.otoi_customs) || 0;
      const customsPctVal = Number(data.otoi_customs_percentage) || 0;
      const customsIsPctVal =
        data.otoi_customs_is_percentage !== undefined && data.otoi_customs_is_percentage !== null
          ? Boolean(data.otoi_customs_is_percentage)
          : !(customsAmtVal > 0 && customsPctVal === 0);

      const rawCurrency = data.otoi_currency || data.currency;
      if (rawCurrency && typeof rawCurrency === 'object') {
        setCurrency({
          currency_id: rawCurrency.id || rawCurrency.currency_id,
          currency_code: rawCurrency.currency_code || rawCurrency.code,
          currency_name: rawCurrency.currency_name || rawCurrency.name,
          conversion_factor: rawCurrency.conversion_factor || '1.000'
        });
      } else if (rawCurrency) {
        setCurrency({
          currency_id: Number(rawCurrency) || null,
          currency_code: data.currency_code || '',
          currency_name: data.currency_name || ''
        });
      }

      if (shipVal && (!rawCurrency || typeof rawCurrency !== 'object')) {
        setIsLoadingCurrency(true);
        tradingOneOneInvoiceService.getShipmentCurrency('trading', Number(shipVal) || shipVal)
          .then(curRes => {
            if (curRes && (curRes.currency_id || curRes.currency_code)) {
              setCurrency(curRes);
            }
          })
          .catch(err => console.warn('Failed to fetch shipment currency in edit mode', err))
          .finally(() => setIsLoadingCurrency(false));
      }

      setFormData(prev => ({
        ...prev,
        code: codeVal,
        customerName: custVal,
        shipmentCode: shipVal,
        salesPerson: salesPVal,
        blNo: blNoVal,
        containerNo: containerNoVal,
        comments: data.comments || '',
        netAmount: netAmtVal,
        taxPercent: taxPerVal,
        taxAmount: taxAmtVal,
        clearanceCharges: clearanceAmtVal,
        clearanceIsPercentage: clearanceIsPctVal && !(clearanceAmtVal > 0 && clearancePctVal === 0) ? clearanceIsPctVal : (clearancePctVal > 0 ? clearanceIsPctVal : (clearanceAmtVal > 0 ? false : true)),
        clearancePercentage: clearancePctVal,
        customs: customsAmtVal,
        customsIsPercentage: customsIsPctVal && !(customsAmtVal > 0 && customsPctVal === 0) ? customsIsPctVal : (customsPctVal > 0 ? customsIsPctVal : (customsAmtVal > 0 ? false : true)),
        customsPercentage: customsPctVal,
        invoiceAmount: invAmtVal,
      }));

      let mappedItems: any[] = [];
      const detailsRaw = data.details || data.items || data.invoice_details || data.otoi_details || [];
      if (detailsRaw && Array.isArray(detailsRaw) && detailsRaw.length > 0) {
        mappedItems = detailsRaw.map((item: any, i: number) => ({
          id: item.otoid_id || item.id || item._id || Math.random().toString(36).substr(2, 9),
          sNo: i + 1,
          articleNo: item.otoid_article_no?.toString() || item.article_no?.toString() || '',
          productName: item.otoid_product_name?.toString() || item.product_name?.toString() || '',
          uom: item.otoid_uom?.toString() || item.uom?.toString() || '',
          designDetail: item.otoid_design_detail?.toString() || item.design_detail?.toString() || '',
          remarks: item.otoid_remarks?.toString() || item.remarks?.toString() || '',
          productDescription: item.otoid_product_description?.toString() || item.product_description?.toString() || '',
          quantity: Number(item.otoid_quantity || item.quantity) || 0,
          price: Number(item.otoid_price || item.price) || 0,
        }));
        setFormData(prev => ({ ...prev, items: mappedItems }));
      } else if (shipVal) {
        loadShipmentData(shipVal, data.otoi_shipment_id, true);
      }

      let dateVal: Date | null = null;
      if (data.otoi_invoice_date) {
        dateVal = new Date(data.otoi_invoice_date);
        setDate(dateVal);
      }

      if (!initialValuesRef.current) {
        initialValuesRef.current = {
          code: codeVal,
          customerName: custVal,
          shipmentCode: shipVal,
          salesPerson: salesPVal,
          netAmount: netAmtVal,
          taxPercent: taxPerVal,
          taxAmount: taxAmtVal,
          invoiceAmount: invAmtVal,
          date: dateVal ? format(dateVal, 'yyyy-MM-dd') : null,
          comments: data.comments || '',
          clearanceCharges: clearanceAmtVal,
          clearanceIsPercentage: clearancePctVal > 0 ? clearanceIsPctVal : (clearanceAmtVal > 0 ? false : clearanceIsPctVal),
          clearancePercentage: clearancePctVal,
          customs: customsAmtVal,
          customsIsPercentage: customsPctVal > 0 ? customsIsPctVal : (customsAmtVal > 0 ? false : customsIsPctVal),
          customsPercentage: customsPctVal,
          items: mappedItems
        };
      }
    }
  }, [invoiceData]);

  const handleAddItem = () => {
    const newItem: InvoiceItem = {
      id: Math.random().toString(36).substr(2, 9),
      sNo: (formData.items?.length || 0) + 1,
      articleNo: '',
      productName: '',
      uom: '',
      designDetail: '',
      remarks: '',
      productDescription: '',
      quantity: 0,
      price: 0
    };
    setFormData(prev => ({ ...prev, items: [...(prev.items || []), newItem] }));
  };

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: any) => {
    setFormData(prev => {
      const newItems = [...(prev.items || [])];
      let sanitizedValue = value;
      if (field === 'quantity' || field === 'price') {
        const num = parseFloat(value);
        sanitizedValue = isNaN(num) ? 0 : Math.max(0, num);
      }
      newItems[index] = { ...newItems[index], [field]: sanitizedValue };
      return { ...prev, items: newItems };
    });
  };

  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res: any = await tradingOneOneInvoiceService.createInvoice(payload);
      const createdId = res?.id ?? res?.data?.id ?? res?.data?.data?.id;
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('trading_invoice', createdId, pendingAttachments);
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Invoice created successfully');
      navigate('/trading/invoice-one-one');
    },
    onError: (err) => {
      console.error('Failed to create invoice', err);
      toast.error('Failed to create invoice');
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: any) => {
      return await tradingOneOneInvoiceService.updateInvoice(id as string, payload);
    },
    onSuccess: () => {
      toast.success('Invoice updated successfully');
      navigate('/trading/invoice-one-one');
    },
    onError: (err) => {
      console.error('Failed to update invoice', err);
      toast.error('Failed to update invoice');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const hasNegativeValues = formData.items?.some(item =>
      (Number(item.quantity) || 0) < 0 || (Number(item.price) || 0) < 0
    );
    if (hasNegativeValues) {
      toast.error('Quantity and Price cannot be negative values.');
      return;
    }

    if ((Number(formData.taxPercent) || 0) < 0 || (Number(formData.taxAmount) || 0) < 0) {
      toast.error('Tax percent and Tax amount cannot be negative values.');
      return;
    }

    const matchedShipment = shipmentOptions.find((s: any) => String(s.value) === String(formData.shipmentCode) || String(s.label) === String(formData.shipmentCode));
    const shipmentPk = Number(matchedShipment?.pk || matchedShipment?.raw?.id || formData.shipmentCode) || 0;

    if (isEdit) {
      const initial = initialValuesRef.current;
      const patchPayload: any = {};

      if (!initial) {
        patchPayload.otoi_code = formData.code || "";
        patchPayload.otoi_invoice_date = date ? format(date, "yyyy-MM-dd") : null;
        patchPayload.otoi_shipment_amount = Number(formData.netAmount || 0).toFixed(2);
        patchPayload.otoi_tax_per = Number(formData.taxPercent || 0).toFixed(3);
        patchPayload.otoi_tax_amount = Number(formData.taxAmount || 0).toFixed(2);
        patchPayload.otoi_invoice_amount = Number(formData.invoiceAmount || 0).toFixed(2);
        patchPayload.otoi_customer_id = Number(formData.customerName) || 0;
        patchPayload.otoi_sales_person = Number(formData.salesPerson) || 0;
        patchPayload.otoi_shipment_id = shipmentPk;
        patchPayload.comments = formData.comments || "";
        patchPayload.otoi_clearance_charges = Number(formData.clearanceCharges || 0).toFixed(2);
        patchPayload.otoi_clearance_is_percentage = formData.clearanceIsPercentage ?? true;
        patchPayload.otoi_clearance_percentage = Number(formData.clearancePercentage || 0).toFixed(3);
        patchPayload.otoi_customs = Number(formData.customs || 0).toFixed(2);
        patchPayload.otoi_customs_is_percentage = formData.customsIsPercentage ?? true;
        patchPayload.otoi_customs_percentage = Number(formData.customsPercentage || 0).toFixed(3);
        if (currency?.currency_id) {
          patchPayload.otoi_currency = Number(currency.currency_id);
        }
      } else {
        if (formData.code !== initial.code) patchPayload.otoi_code = formData.code || "";

        const curDateStr = date ? format(date, "yyyy-MM-dd") : null;
        if (curDateStr !== initial.date) patchPayload.otoi_invoice_date = curDateStr;

        if (String(formData.netAmount) !== String(initial.netAmount)) patchPayload.otoi_shipment_amount = Number(formData.netAmount || 0).toFixed(2);
        if (String(formData.taxPercent) !== String(initial.taxPercent)) patchPayload.otoi_tax_per = Number(formData.taxPercent || 0).toFixed(3);
        if (String(formData.taxAmount) !== String(initial.taxAmount)) patchPayload.otoi_tax_amount = Number(formData.taxAmount || 0).toFixed(2);
        if (String(formData.invoiceAmount) !== String(initial.invoiceAmount)) patchPayload.otoi_invoice_amount = Number(formData.invoiceAmount || 0).toFixed(2);
        if (String(formData.customerName) !== String(initial.customerName)) patchPayload.otoi_customer_id = Number(formData.customerName) || 0;
        if (String(formData.salesPerson) !== String(initial.salesPerson)) patchPayload.otoi_sales_person = Number(formData.salesPerson) || 0;
        if (String(formData.shipmentCode) !== String(initial.shipmentCode)) patchPayload.otoi_shipment_id = shipmentPk;
        if ((formData.comments ?? "") !== (initial.comments ?? "")) patchPayload.comments = formData.comments || "";
        if (Number(formData.clearanceCharges || 0) !== Number(initial.clearanceCharges || 0)) {
          patchPayload.otoi_clearance_charges = Number(formData.clearanceCharges || 0).toFixed(2);
        }
        if ((formData.clearanceIsPercentage ?? true) !== (initial.clearanceIsPercentage ?? true)) {
          patchPayload.otoi_clearance_is_percentage = formData.clearanceIsPercentage ?? true;
        }
        if (Number(formData.clearancePercentage || 0) !== Number(initial.clearancePercentage || 0)) {
          patchPayload.otoi_clearance_percentage = Number(formData.clearancePercentage || 0).toFixed(3);
        }
        if (Number(formData.customs || 0) !== Number(initial.customs || 0)) {
          patchPayload.otoi_customs = Number(formData.customs || 0).toFixed(2);
        }
        if ((formData.customsIsPercentage ?? true) !== (initial.customsIsPercentage ?? true)) {
          patchPayload.otoi_customs_is_percentage = formData.customsIsPercentage ?? true;
        }
        if (Number(formData.customsPercentage || 0) !== Number(initial.customsPercentage || 0)) {
          patchPayload.otoi_customs_percentage = Number(formData.customsPercentage || 0).toFixed(3);
        }
        if (currency?.currency_id) {
          patchPayload.otoi_currency = Number(currency.currency_id);
        }

        const itemsChanged = JSON.stringify(formData.items?.map(i => ({ a: i.articleNo, q: i.quantity, p: i.price }))) !==
          JSON.stringify((initial.items || []).map((i: any) => ({ a: i.articleNo, q: i.quantity, p: i.price })));

        if (itemsChanged) {
          patchPayload.details = (formData.items || []).map(item => {
            const isNewItem = isNaN(Number(item.id)) || item.id.toString().length > 10;
            return {
              otoid_id: isNewItem ? undefined : Number(item.id),
              otoid_article_no: item.articleNo,
              otoid_product_name: item.productName,
              otoid_uom: item.uom,
              otoid_design_detail: item.designDetail,
              otoid_remarks: item.remarks,
              otoid_product_description: item.productDescription,
              otoid_quantity: item.quantity,
              otoid_price: item.price
            };
          });
        }
      }

      updateMutation.mutate(patchPayload);
    } else {
      const fullPayload: any = {
        otoi_code: formData.code || "",
        otoi_invoice_date: date ? format(date, "yyyy-MM-dd") : null,
        otoi_shipment_amount: Number(formData.netAmount || 0).toFixed(2),
        otoi_tax_per: Number(formData.taxPercent || 0).toFixed(3),
        otoi_tax_amount: Number(formData.taxAmount || 0).toFixed(2),
        otoi_invoice_amount: Number(formData.invoiceAmount || 0).toFixed(2),
        com_key: 2147483647,
        otoi_approval: 1,
        otoi_customer_id: Number(formData.customerName) || 0,
        otoi_sales_person: Number(formData.salesPerson) || 0,
        otoi_shipment_id: shipmentPk,
        comments: formData.comments || "",
        otoi_clearance_charges: Number(formData.clearanceCharges || 0).toFixed(2),
        otoi_clearance_is_percentage: formData.clearanceIsPercentage ?? true,
        otoi_clearance_percentage: Number(formData.clearancePercentage || 0).toFixed(3),
        otoi_customs: Number(formData.customs || 0).toFixed(2),
        otoi_customs_is_percentage: formData.customsIsPercentage ?? true,
        otoi_customs_percentage: Number(formData.customsPercentage || 0).toFixed(3),
        otoi_currency: currency?.currency_id ? Number(currency.currency_id) : undefined,
        details: (formData.items || []).map(item => ({
          otoid_article_no: item.articleNo,
          otoid_product_name: item.productName,
          otoid_uom: item.uom,
          otoid_design_detail: item.designDetail,
          otoid_remarks: item.remarks,
          otoid_product_description: item.productDescription,
          otoid_quantity: item.quantity,
          otoid_price: item.price
        }))
      };
      createMutation.mutate(fullPayload);
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto space-y-4 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem><BreadcrumbLink href="/">Indra</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/trading">Trading</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="/trading/invoice-one-one">Invoice(One-One)</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Invoice' : 'Create Invoice'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Save className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit One-One Invoice' : 'Create One-One Invoice'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(shipmentDataState ? '/trading/shipment-details' : '/trading/invoice-one-one')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            <Save className="h-4 w-4" />
            {isEdit ? 'Save Changes' : 'Save Invoice'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Save className="h-5 w-5 text-indigo-600" /> Invoice Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-x-4 gap-y-4">
              <div className="space-y-1.5 text-left">
                <Label htmlFor="code" className="text-[13px] font-semibold text-slate-700">Invoice Code </Label>
                <Input
                  id="code"
                  placeholder="Enter Invoice Code"
                  className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400"
                  value={formData.code}
                  onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[13px] font-semibold text-slate-700">Invoice Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-sm shadow-none" />}>
                    {date ? format(date, "dd/MM/yyyy") : <span>Pick a date</span>}
                    <CalendarIcon className="mr-2 h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={(d) => {
                        setDate(d);
                        setFormData(prev => ({ ...prev, date: d?.toISOString() || new Date().toISOString() }));
                      }}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="customerName" className="text-[13px] font-semibold text-slate-700">Customer Name <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={formData.customerName}
                  onChange={(val) => setFormData(prev => ({ ...prev, customerName: val, shipmentCode: '' }))}
                  placeholder="-Select-"
                  options={customerOptions}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="shipmentCode" className="text-[13px] font-semibold text-slate-700">Shipment Code</Label>
                <CustomSearchSelect
                  value={formData.shipmentCode}
                  onChange={handleShipmentChange}
                  placeholder="Select Shipment"
                  options={shipmentOptions}
                  disabled={!formData.customerName}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="currency" className="text-[13px] font-semibold text-slate-700">Currency</Label>
                <div className="relative">
                  <Input
                    id="currency"
                    readOnly
                    placeholder={isLoadingCurrency ? "Validating currency..." : (formData.shipmentCode ? "No currency detected" : "Auto fetched from shipment")}
                    className={cn(
                      "h-9 border-slate-200 bg-slate-50 font-semibold text-slate-700 text-sm shadow-none pointer-events-none",
                      currency && "bg-emerald-50/50 border-emerald-200 text-emerald-800"
                    )}
                    value={
                      currency
                        ? `${currency.currency_code || ''} ${currency.currency_name ? `(${currency.currency_name})` : ''}`.trim()
                        : ''
                    }
                  />
                  {isLoadingCurrency && (
                    <div className="absolute right-3 top-2.5">
                      <span className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin block" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="salesPerson" className="text-[13px] font-semibold text-slate-700">Sales Person</Label>
                <CustomSearchSelect
                  value={formData.salesPerson}
                  onChange={(val) => setFormData(prev => ({ ...prev, salesPerson: val }))}
                  placeholder="Select an Option"
                  options={salesPersonOptions}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="blNo" className="text-[13px] font-semibold text-slate-700">BL No</Label>
                <Input
                  id="blNo"
                  placeholder="Enter BL No"
                  className="h-9 border-slate-200 bg-white text-sm shadow-none"
                  value={formData.blNo}
                  onChange={(e) => setFormData(prev => ({ ...prev, blNo: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="containerNo" className="text-[13px] font-semibold text-slate-700">Container No</Label>
                <Input
                  id="containerNo"
                  placeholder="Enter Container No"
                  className="h-9 border-slate-200 bg-white text-sm shadow-none"
                  value={formData.containerNo}
                  onChange={(e) => setFormData(prev => ({ ...prev, containerNo: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="taxPercent" className="text-[13px] font-semibold text-slate-700">Tax Percent <span className="text-red-500">*</span></Label>
                <Input
                  id="taxPercent"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  className="h-9 border-slate-200 bg-white text-sm shadow-none"
                  value={formData.taxPercent}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                      e.preventDefault();
                    }
                  }}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    if (rawVal === '') {
                      setFormData(prev => ({ ...prev, taxPercent: 0 }));
                      return;
                    }
                    const num = parseFloat(rawVal);
                    const val = isNaN(num) ? 0 : Math.max(0, num);
                    setFormData(prev => ({ ...prev, taxPercent: val }));
                  }}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="taxAmount" className="text-[13px] font-semibold text-slate-700">Tax Amount</Label>
                <Input
                  id="taxAmount"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  className="h-9 border-slate-200 bg-white text-sm shadow-none"
                  value={formData.taxAmount}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                      e.preventDefault();
                    }
                  }}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    if (rawVal === '') {
                      setFormData(prev => ({
                        ...prev,
                        taxAmount: 0,
                        invoiceAmount: Number(((prev.netAmount || 0) + (prev.clearanceCharges || 0) + (prev.customs || 0)).toFixed(2))
                      }));
                      return;
                    }
                    const num = parseFloat(rawVal);
                    const val = isNaN(num) ? 0 : Math.max(0, num);
                    setFormData(prev => ({
                      ...prev,
                      taxAmount: val,
                      invoiceAmount: Number(((prev.netAmount || 0) + val + (prev.clearanceCharges || 0) + (prev.customs || 0)).toFixed(2))
                    }));
                  }}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="clearanceCharges" className="text-[13px] font-semibold text-slate-700">Clearance Charges</Label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.clearanceIsPercentage ?? true}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData(prev => {
                          const net = Number(prev.netAmount) || 0;
                          if (checked) {
                            const amt = Number(prev.clearanceCharges) || 0;
                            const pct = net > 0 && amt > 0 ? Number(((amt / net) * 100).toFixed(3)) : (Number(prev.clearancePercentage) || 0);
                            return { ...prev, clearanceIsPercentage: true, clearancePercentage: pct };
                          }
                          return { ...prev, clearanceIsPercentage: false };
                        });
                      }}
                      className="h-3.5 w-3.5 accent-indigo-600 rounded"
                    />
                    <span>By %</span>
                  </label>
                </div>
                <div className="relative">
                  <Input
                    id="clearanceCharges"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0.00"
                    className={`h-9 border-slate-200 bg-white text-sm shadow-none font-mono text-right ${(formData.clearanceIsPercentage ?? true) ? 'pr-7' : ''}`}
                    value={(formData.clearanceIsPercentage ?? true) ? (formData.clearancePercentage ?? 0) : (formData.clearanceCharges ?? 0)}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                    }}
                    onChange={(e) => {
                      const num = parseFloat(e.target.value);
                      const val = e.target.value === '' || isNaN(num) ? 0 : Math.max(0, num);
                      setFormData(prev =>
                        (prev.clearanceIsPercentage ?? true)
                          ? { ...prev, clearancePercentage: val }
                          : { ...prev, clearanceCharges: val }
                      );
                    }}
                  />
                  {(formData.clearanceIsPercentage ?? true) && (
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">%</span>
                  )}
                </div>
                {(formData.clearanceIsPercentage ?? true) && (
                  <p className="text-[11px] text-slate-500 font-mono text-right">
                    = {(Number(formData.clearanceCharges) || 0).toFixed(2)} {currency?.currency_code || ''}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="customs" className="text-[13px] font-semibold text-slate-700">Customs</Label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.customsIsPercentage ?? true}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormData(prev => {
                          const net = Number(prev.netAmount) || 0;
                          if (checked) {
                            const amt = Number(prev.customs) || 0;
                            const pct = net > 0 && amt > 0 ? Number(((amt / net) * 100).toFixed(3)) : (Number(prev.customsPercentage) || 0);
                            return { ...prev, customsIsPercentage: true, customsPercentage: pct };
                          }
                          return { ...prev, customsIsPercentage: false };
                        });
                      }}
                      className="h-3.5 w-3.5 accent-indigo-600 rounded"
                    />
                    <span>By %</span>
                  </label>
                </div>
                <div className="relative">
                  <Input
                    id="customs"
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0.00"
                    className={`h-9 border-slate-200 bg-white text-sm shadow-none font-mono text-right ${(formData.customsIsPercentage ?? true) ? 'pr-7' : ''}`}
                    value={(formData.customsIsPercentage ?? true) ? (formData.customsPercentage ?? 0) : (formData.customs ?? 0)}
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                    }}
                    onChange={(e) => {
                      const num = parseFloat(e.target.value);
                      const val = e.target.value === '' || isNaN(num) ? 0 : Math.max(0, num);
                      setFormData(prev =>
                        (prev.customsIsPercentage ?? true)
                          ? { ...prev, customsPercentage: val }
                          : { ...prev, customs: val }
                      );
                    }}
                  />
                  {(formData.customsIsPercentage ?? true) && (
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">%</span>
                  )}
                </div>
                {(formData.customsIsPercentage ?? true) && (
                  <p className="text-[11px] text-slate-500 font-mono text-right">
                    = {(Number(formData.customs) || 0).toFixed(2)} {currency?.currency_code || ''}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="netAmount" className="text-[13px] font-semibold text-slate-700">Net Amount</Label>
                <Input
                  id="netAmount"
                  readOnly
                  className="h-9 border-slate-200 bg-slate-50 font-semibold text-slate-600 text-sm shadow-none"
                  value={formData.netAmount?.toFixed(2)}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label htmlFor="invoiceAmount" className="text-[13px] font-semibold text-slate-700">Invoice Amount</Label>
                <Input
                  id="invoiceAmount"
                  placeholder="0"
                  className="h-9 border-slate-200 bg-slate-50 font-bold text-sm shadow-none text-indigo-700"
                  value={formData.invoiceAmount?.toFixed(2)}
                  onChange={(e) => setFormData(prev => ({ ...prev, invoiceAmount: Number(e.target.value) }))}
                  readOnly
                />
              </div>

              <div className="space-y-1.5 text-left sm:col-span-2 lg:col-span-4">
                <Label htmlFor="comments" className="text-[13px] font-semibold text-slate-700">Comments</Label>
                <textarea
                  id="comments"
                  rows={2}
                  placeholder="Enter comments to show on invoice documents..."
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-none focus:outline-none focus:ring-2 focus:ring-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                  value={formData.comments || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, comments: e.target.value }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Details Table */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Save className="h-5 w-5 text-indigo-600" /> Invoice Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {formData.items?.map((item, index) => {
                const q = Number(item.quantity) || 0;
                const p = Number(item.price) || 0;
                const lineTotal = (q > 0 && p >= 0) ? (q * p) : null;

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                          Sl. {item.sNo || index + 1}
                        </span>
                        {lineTotal !== null && (
                          <span className="text-xs font-bold text-primary font-mono" style={{ color: primaryColor }}>
                            Total: ${lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Article No */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Article No
                      </label>
                      <CustomSearchSelect
                        value={item.articleNo}
                        onChange={(val) => handleItemChange(index, 'articleNo', val)}
                        placeholder="-Select-"
                        options={productOptions}
                      />
                    </div>

                    {/* Product Name & UOM */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1 col-span-2">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Product Name</label>
                        <Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.productName} onChange={(e) => handleItemChange(index, 'productName', e.target.value)} />
                      </div>
                      <div className="space-y-1 col-span-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                        <Input className="h-9 bg-white border-slate-200 text-sm shadow-none text-center" value={item.uom} onChange={(e) => handleItemChange(index, 'uom', e.target.value)} />
                      </div>
                    </div>

                    {/* Quantity & Price */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Quantity</label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                          value={item.quantity}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'quantity', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Price</label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2"
                          value={item.price}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'price', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </div>
                    </div>

                    {/* Design Detail & Remarks */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Design Detail</label>
                        <Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.designDetail} onChange={(e) => handleItemChange(index, 'designDetail', e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                        <Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.remarks} onChange={(e) => handleItemChange(index, 'remarks', e.target.value)} />
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Description</label>
                      <Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.productDescription} onChange={(e) => handleItemChange(index, 'productDescription', e.target.value)} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1720px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-16 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                    <TableHead className="min-w-[400px] px-4 py-3 text-xs font-semibold text-slate-600">Article No</TableHead>
                    <TableHead className="min-w-[300px] px-4 py-3 text-xs font-semibold text-slate-600">Product Name</TableHead>
                    <TableHead className="w-24 px-4 py-3 text-xs font-semibold text-slate-600 text-center">UOM</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Design Detail</TableHead>
                    <TableHead className="min-w-[150px] px-4 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-xs font-semibold text-slate-600">Description</TableHead>
                    <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600">Quantity</TableHead>
                    <TableHead className="w-28 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-6">Price</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {formData.items?.map((item, index) => (
                    <TableRow key={item.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50">
                        {item.sNo}
                      </TableCell>
                      <TableCell className="p-3">
                        <CustomSearchSelect
                          value={item.articleNo}
                          onChange={(val) => handleItemChange(index, 'articleNo', val)}
                          placeholder="-Select-"
                          options={productOptions}
                        />
                      </TableCell>
                      <TableCell className="p-3"><Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.productName} onChange={(e) => handleItemChange(index, 'productName', e.target.value)} /></TableCell>
                      <TableCell className="p-3"><Input className="h-9 bg-white border-slate-200 text-sm shadow-none text-center" value={item.uom} onChange={(e) => handleItemChange(index, 'uom', e.target.value)} /></TableCell>
                      <TableCell className="p-3"><Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.designDetail} onChange={(e) => handleItemChange(index, 'designDetail', e.target.value)} /></TableCell>
                      <TableCell className="p-3"><Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.remarks} onChange={(e) => handleItemChange(index, 'remarks', e.target.value)} /></TableCell>
                      <TableCell className="p-3"><Input className="h-9 bg-white border-slate-200 text-sm shadow-none" value={item.productDescription} onChange={(e) => handleItemChange(index, 'productDescription', e.target.value)} /></TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          value={item.quantity}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'quantity', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4"
                          value={item.price}
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                          }}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            handleItemChange(index, 'price', isNaN(val) ? 0 : Math.max(0, val));
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <EntityAttachments
          entityType="trading_invoice"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Invoice Attachments"
        />
      </form>
    </div>
  );
}
