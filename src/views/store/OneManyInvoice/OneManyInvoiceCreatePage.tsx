import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, useLocation, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { dropdownService } from '@/services/dropdownService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { productCatalogService } from '@/services/config/productCatalogService';
import { useAuthStore, getLoggedInUserId, resolveCreatedBy } from '@/store/useAuthStore';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Calendar as CalendarIcon,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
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
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { storeInvoiceService, storeShipmentService, storeOrderService, storeSupplierPriceListService } from '@/services/store/storeServices';

export interface StoreInvoiceItem {
  id: string | number;
  sNo: number;
  despatchNo?: string;
  articleNo: string;
  productName: string;
  uom: string;
  designDetail?: string;
  remarks?: string;
  productDescription?: string;
  quantity: number;
  price: number;
}

export interface StoreInvoiceFormData {
  code: string;
  date: string;
  customerName: string;
  shipmentCode: string;
  salesPerson: string;
  paymentTerms: string;
  comments?: string;
  discountAmount: number;
  freightCost: number;
  transportCost: number;
  clearanceCharges: number;
  clearanceIsPercentage?: boolean;
  clearancePercentage?: number;
  customs: number;
  customsIsPercentage?: boolean;
  customsPercentage?: number;
  netAmount: number;
  taxPercent: number;
  taxAmount: number;
  invoiceAmount: number;
  items: StoreInvoiceItem[];
}

export default function OneManyInvoiceCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  const shipmentIdParam =
    searchParams.get('id') ||
    searchParams.get('shipmentId') ||
    searchParams.get('shipment_id') ||
    searchParams.get('DespatchId') ||
    searchParams.get('despatchId') ||
    searchParams.get('despatch_id') ||
    searchParams.get('s_code') ||
    searchParams.get('shipmentCode') ||
    (location.state as any)?.shipmentId ||
    (location.state as any)?.id;

  const [formData, setFormData] = useState<StoreInvoiceFormData>({
    code: '',
    date: new Date().toISOString(),
    customerName: '',
    shipmentCode: '',
    salesPerson: '',
    paymentTerms: '',
    comments: '',
    discountAmount: 0,
    freightCost: 0,
    transportCost: 0,
    clearanceCharges: 0,
    clearanceIsPercentage: true,
    clearancePercentage: 0,
    customs: 0,
    customsIsPercentage: true,
    customsPercentage: 0,
    netAmount: 0,
    taxPercent: 0,
    taxAmount: 0,
    invoiceAmount: 0,
    items: [
      {
        id: '1',
        sNo: 1,
        despatchNo: '',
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
    conversion_factor?: string | number;
  } | null>(null);
  const [isLoadingCurrency, setIsLoadingCurrency] = useState(false);
  const [shipmentOptions, setShipmentOptions] = useState<any[]>([]);
  const [isLoadingShipments, setIsLoadingShipments] = useState(false);
  const [selectedDespatchPk, setSelectedDespatchPk] = useState<number | null>(null);
  const [selectedShipmentLabel, setSelectedShipmentLabel] = useState<string>('');
  const [extraCustomerOptions, setExtraCustomerOptions] = useState<{ label: string; value: string }[]>([]);
  const [extraSalesPersonOptions, setExtraSalesPersonOptions] = useState<{ label: string; value: string }[]>([]);
  const hasLoadedInitialShipmentRef = useRef(false);

  const { data: dropdownsData } = useDropdownsQuery();

  const currenciesList = useMemo(() => {
    const curRes = dropdownsData?.curRes;
    const curData = Array.isArray(curRes) ? curRes : (curRes?.data || curRes?.results || []);
    return curData;
  }, [dropdownsData?.curRes]);

  // Query despatch data if creating from despatch query param
  const { data: despatchRes } = useQuery({
    queryKey: ['storeShipmentForInvoice', shipmentIdParam],
    queryFn: async () => {
      if (!shipmentIdParam) return null;
      try {
        const res = await storeShipmentService.getById(shipmentIdParam);
        const data = res?.data !== undefined ? res.data : res;
        return Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);
      } catch (err) {
        console.error("Failed to load despatch for invoice:", err);
        return null;
      }
    },
    enabled: !isEdit && !!shipmentIdParam,
  });

  // Query store invoice details when editing
  const { data: invRes, isLoading: isLoadingInv } = useQuery({
    queryKey: ['storeInvoice', id],
    queryFn: async () => {
      if (!id) return null;
      try {
        const response = await storeInvoiceService.getById(id);
        const data = response?.data !== undefined ? response.data : response;
        const inv = Array.isArray(data) ? data[0] : (data?.results ? data.results[0] : data);

        const hasDetails =
          inv?.TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore?.length ||
          inv?.TblOnetomanyinvoicedetailsStore?.length ||
          inv?.tblonetomanyinvoicedetailsstore?.length ||
          inv?.details?.length ||
          inv?.items?.length;

        if (!hasDetails) {
          try {
            const detRes = await apiClient.get<any>(`/api/storeapp/tblonetomanyinvoicedetailsstore/`, {
              params: { otmid_invoice_id: id }
            });
            const detList = detRes?.results || detRes?.data?.results || detRes?.data || detRes;
            if (Array.isArray(detList) && detList.length > 0) {
              inv.tblonetomanyinvoicedetailsstore = detList;
            }
          } catch (e) {
            console.warn("Could not fetch extra invoice details", e);
          }
        }
        return inv;
      } catch (err) {
        console.error("Failed to load store invoice:", err);
        throw err;
      }
    },
    enabled: isEdit,
  });

  const invoiceData = invRes?.data || invRes;

  // Customers dropdown
  const customerOptions = useMemo(() => {
    const compRes = dropdownsData?.compRes;
    const compData = Array.isArray(compRes) ? compRes : (compRes?.data || compRes?.results || []);
    const list = compData.map((item: any) => ({
      label: item.com_displayname || item.com_name || item.name || item.company_name || String(item.id),
      value: String(item.id)
    }));

    extraCustomerOptions.forEach(extra => {
      if (!list.some((c: any) => String(c.value) === String(extra.value))) {
        list.unshift(extra);
      }
    });

    const custObj = invoiceData?.otmi_customer_id || invoiceData?.customer_id || invoiceData?.ip_customer_id || despatchRes?.d_customer_id;
    if (custObj) {
      if (typeof custObj === 'object' && custObj.id) {
        if (!list.some((c: any) => String(c.value) === String(custObj.id))) {
          list.unshift({
            label: custObj.com_name || custObj.com_displayname || custObj.name || String(custObj.id),
            value: String(custObj.id)
          });
        }
      } else if (typeof custObj === 'string' || typeof custObj === 'number') {
        if (!list.some((c: any) => String(c.value) === String(custObj) || c.label === String(custObj))) {
          list.unshift({
            label: String(custObj),
            value: String(custObj)
          });
        }
      }
    }
    return list;
  }, [dropdownsData?.compRes, invoiceData, despatchRes, extraCustomerOptions]);

  // Sales persons dropdown
  const salesPersonOptions = useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : (spRes?.data || spRes?.results || []);
    const list = spData.map((item: any) => ({
      label: item.display_name || item.username || item.name || item.first_name || String(item.id),
      value: String(item.id)
    }));

    extraSalesPersonOptions.forEach(extra => {
      if (!list.some((sp: any) => String(sp.value) === String(extra.value))) {
        list.unshift(extra);
      }
    });

    return list;
  }, [dropdownsData?.spRes, extraSalesPersonOptions]);

  // Products lookup and dropdown options
  const fullProducts = useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    const prodData = Array.isArray(prodRes) ? prodRes : (prodRes?.data || prodRes?.results || []);
    return prodData;
  }, [dropdownsData?.prodRes]);

  const uoms = useMemo(() => {
    const uomRes = dropdownsData?.uomRes;
    return Array.isArray(uomRes) ? uomRes : (uomRes?.data || uomRes?.results || []);
  }, [dropdownsData?.uomRes]);

  const resolveUomName = (uomVal: any, prodObj?: any): string => {
    if (!uomVal && !prodObj) return '';
    if (typeof uomVal === 'object' && uomVal !== null) {
      const name = uomVal.uom_name || uomVal.name || uomVal.label || uomVal.code;
      if (name) return String(name);
      if (uomVal.id) {
        const found = uoms.find((u: any) => String(u.id) === String(uomVal.id));
        if (found) return String(found.uom_name || found.name || found.code || '');
      }
    }
    if (typeof uomVal === 'string' && uomVal.trim() !== '') {
      const foundById = uoms.find((u: any) => String(u.id) === uomVal.trim());
      if (foundById) return String(foundById.uom_name || foundById.name || foundById.code || '');
      const foundByName = uoms.find((u: any) => String(u.uom_name || u.name || u.code || '').toLowerCase() === uomVal.trim().toLowerCase());
      if (foundByName) return String(foundByName.uom_name || foundByName.name || foundByName.code || '');
      if (isNaN(Number(uomVal))) return uomVal.trim();
    }
    if (typeof uomVal === 'number' && uomVal > 0) {
      const found = uoms.find((u: any) => Number(u.id) === uomVal);
      if (found) return String(found.uom_name || found.name || found.code || '');
    }
    if (prodObj) {
      if (prodObj.p_uom) {
        if (typeof prodObj.p_uom === 'object') {
          const name = prodObj.p_uom.uom_name || prodObj.p_uom.name || prodObj.p_uom.code;
          if (name) return String(name);
          if (prodObj.p_uom.id) {
            const found = uoms.find((u: any) => String(u.id) === String(prodObj.p_uom.id));
            if (found) return String(found.uom_name || found.name || found.code || '');
          }
        } else {
          const found = uoms.find((u: any) => String(u.id) === String(prodObj.p_uom));
          if (found) return String(found.uom_name || found.name || found.code || '');
          if (isNaN(Number(prodObj.p_uom))) return String(prodObj.p_uom);
        }
      }
      if (prodObj.p_packing_quantity_uom) {
        if (typeof prodObj.p_packing_quantity_uom === 'object') {
          const name = prodObj.p_packing_quantity_uom.uom_name || prodObj.p_packing_quantity_uom.name;
          if (name) return String(name);
        } else if (isNaN(Number(prodObj.p_packing_quantity_uom))) {
          return String(prodObj.p_packing_quantity_uom);
        }
      }
      if (prodObj.uom_name) return String(prodObj.uom_name);
      if (prodObj.uom) {
        if (typeof prodObj.uom === 'object') return String(prodObj.uom.name || prodObj.uom.uom_name || '');
        if (isNaN(Number(prodObj.uom))) return String(prodObj.uom);
      }
    }
    return '';
  };

  const productOptions = useMemo(() => {
    return fullProducts.map((item: any) => {
      const art = item.p_article_no || item.p_code || String(item.id);
      const name = item.p_name || item.name || item.p_description || '';
      return {
        label: name ? `${art} - ${name}` : art,
        value: String(art),
        id: item.id,
        raw: item
      };
    });
  }, [fullProducts]);

  // Fetch shipments whenever customerName changes
  useEffect(() => {
    if (!formData.customerName) {
      if (formData.shipmentCode) return;
      setShipmentOptions([]);
      return;
    }

    setIsLoadingShipments(true);
    const fetchCustomerDespatches = async () => {
      try {
        let list: any[] = [];
        try {
          const storeList = await storeShipmentService.getShipmentsByCustomer(formData.customerName);
          if (Array.isArray(storeList)) list.push(...storeList);
        } catch { }

        try {
          const res: any = await apiClient.get('/api/storeapp/dropdown/shipments/', {
            params: { module_type: 'Store', customer_id: formData.customerName }
          }).catch(() => null);
          const storeDropdownList = Array.isArray(res) ? res : (res?.results || res?.data?.results || res?.data || []);
          storeDropdownList.forEach((s: any) => {
            if (!list.some((existing: any) => String(existing.id || existing.pk || existing.value) === String(s.id || s.pk || s.value))) {
              list.push(s);
            }
          });
        } catch { }

        try {
          const res: any = await apiClient.get('/api/storeapp/tblshipmentheaderstore/', {
            params: { customer_id: formData.customerName }
          }).catch(() => apiClient.get('/api/storeapp/tblshipmentheaderstore/', {
            params: { customer_id: formData.customerName }
          })).catch(() => null);
          const storeShList = Array.isArray(res?.data?.results) ? res.data.results : (Array.isArray(res?.data) ? res.data : (Array.isArray(res?.results) ? res.results : (Array.isArray(res) ? res : [])));
          storeShList.forEach((s: any) => {
            if (!list.some((existing: any) => String(existing.id || existing.pk || existing.value) === String(s.id || s.pk || s.value))) {
              list.push(s);
            }
          });
        } catch { }

        // Also fetch Trading shipments for this customer
        try {
          const tradingRes: any = await dropdownService.getShipmentDropdown(formData.customerName, 'Trading');
          const tradingList = Array.isArray(tradingRes?.data) ? tradingRes.data : (tradingRes?.data?.results || tradingRes?.results || (Array.isArray(tradingRes) ? tradingRes : []));
          if (Array.isArray(tradingList)) {
            tradingList.forEach((t: any) => {
              if (!list.some((existing: any) => String(existing.id || existing.pk || existing.value) === String(t.id || t.pk || t.value) || (existing.s_code && existing.s_code === t.s_code))) {
                list.push(t);
              }
            });
          }
        } catch (trErr) {
          console.warn('Failed to fetch trading shipments for dropdown:', trErr);
        }

        const mapped = list.map((s: any) => {
          const pk = s.id ?? s.value ?? s.d_id ?? s.shipment_id ?? s.pk;
          const code = s.s_code || s.d_code || s.code || s.shipment_code || s.label || String(pk || '');
          const numericPk = (pk && !isNaN(Number(pk))) ? Number(pk) : (parseInt(String(code).replace(/\D+/g, ''), 10) || null);
          return {
            label: String(code),
            value: String(code),
            pk: numericPk,
            code: String(code),
            raw: s
          };
        });

        if (formData.shipmentCode && !mapped.some((m: any) => String(m.value) === String(formData.shipmentCode) || m.label === String(formData.shipmentCode))) {
          const digits = String(formData.shipmentCode).replace(/\D+/g, '');
          mapped.unshift({
            label: selectedShipmentLabel || String(formData.shipmentCode),
            value: String(formData.shipmentCode),
            pk: digits ? parseInt(digits, 10) : null,
            code: selectedShipmentLabel || String(formData.shipmentCode),
            raw: null
          });
        }
        setShipmentOptions(mapped);
      } catch (err) {
        console.error("Failed to load despatches for customer", err);
        setShipmentOptions([]);
      } finally {
        setIsLoadingShipments(false);
      }
    };

    fetchCustomerDespatches();
  }, [formData.customerName, selectedShipmentLabel]);

  const unpackShipment = (res: any) => {
    if (!res) return null;
    const raw = res?.data !== undefined ? res.data : res;
    if (Array.isArray(raw)) return raw[0] || null;
    if (raw?.results && Array.isArray(raw.results)) return raw.results[0] || null;
    return raw;
  };

  const loadShipmentData = async (shipmentIdOrCode: string | number, fallbackState?: any) => {
    if (!shipmentIdOrCode && !fallbackState) {
      setCurrency(null);
      setSelectedDespatchPk(null);
      setSelectedShipmentLabel('');
      return;
    }

    try {
      const matchedShipment = shipmentOptions.find((s: any) =>
        String(s.value) === String(shipmentIdOrCode) ||
        String(s.label) === String(shipmentIdOrCode) ||
        String(s.code) === String(shipmentIdOrCode) ||
        (s.pk && String(s.pk) === String(shipmentIdOrCode))
      );

      const shipmentId = fallbackState?.id ||
        fallbackState?.shipment_id ||
        matchedShipment?.pk ||
        matchedShipment?.raw?.id ||
        matchedShipment?.raw?.shipment_id ||
        shipmentIdOrCode;

      if (shipmentId && !isNaN(Number(shipmentId))) {
        setSelectedDespatchPk(Number(shipmentId));
      }

      // 1. Fetch currency (store first, then trading fallback)
      if (shipmentId) {
        setIsLoadingCurrency(true);
        try {
          const curResStore: any = await storeInvoiceService.getShipmentCurrency('store', Number(shipmentId) || shipmentId);
          const raw = curResStore?.data?.currency_id !== undefined
            ? curResStore.data
            : (curResStore?.data?.data !== undefined ? curResStore.data.data : (curResStore?.data || curResStore));
          if (raw && (raw.currency_id || raw.currency_code)) {
            setCurrency({
              currency_id: raw.currency_id ?? raw.id ?? null,
              currency_code: raw.currency_code ?? raw.code ?? '',
              currency_name: raw.currency_name ?? raw.name ?? '',
              conversion_factor: raw.conversion_factor !== undefined ? String(raw.conversion_factor) : undefined
            });
          } else {
            const curResTrad: any = await storeInvoiceService.getShipmentCurrency('trading', Number(shipmentId) || shipmentId);
            const rawTrad = curResTrad?.data?.currency_id !== undefined
              ? curResTrad.data
              : (curResTrad?.data?.data !== undefined ? curResTrad.data.data : (curResTrad?.data || curResTrad));
            if (rawTrad && (rawTrad.currency_id || rawTrad.currency_code)) {
              setCurrency({
                currency_id: rawTrad.currency_id ?? rawTrad.id ?? null,
                currency_code: rawTrad.currency_code ?? rawTrad.code ?? '',
                currency_name: rawTrad.currency_name ?? rawTrad.name ?? '',
                conversion_factor: rawTrad.conversion_factor !== undefined ? String(rawTrad.conversion_factor) : undefined
              });
            }
          }
        } catch (curErr) {
          try {
            const curResTrad: any = await storeInvoiceService.getShipmentCurrency('trading', Number(shipmentId) || shipmentId);
            const rawTrad = curResTrad?.data?.currency_id !== undefined
              ? curResTrad.data
              : (curResTrad?.data?.data !== undefined ? curResTrad.data.data : (curResTrad?.data || curResTrad));
            if (rawTrad && (rawTrad.currency_id || rawTrad.currency_code)) {
              setCurrency({
                currency_id: rawTrad.currency_id ?? rawTrad.id ?? null,
                currency_code: rawTrad.currency_code ?? rawTrad.code ?? '',
                currency_name: rawTrad.currency_name ?? rawTrad.name ?? '',
                conversion_factor: rawTrad.conversion_factor !== undefined ? String(rawTrad.conversion_factor) : undefined
              });
            }
          } catch (e2) {
            console.warn('Failed to fetch shipment currency', curErr);
          }
        } finally {
          setIsLoadingCurrency(false);
        }
      }

      let fullShipment: any = null;

      // 2. Primary: Fetch via /api/storeapp/tblshipmentheaderstore/?id=... or /api/storeapp/tblshipmentheaderstore/?id=...
      const storeEndpoints = [
        `/api/storeapp/tblshipmentheaderstore/?id=${shipmentId}`,
        `/api/storeapp/tblshipmentheaderstore/${shipmentId}/`,
        `/api/storeapp/tblshipmentheaderstore/?id=${shipmentId}`,
        `/api/storeapp/tblshipmentheaderstore/${shipmentId}/`
      ];

      for (const ep of storeEndpoints) {
        if (fullShipment) break;
        try {
          const res: any = await apiClient.get(ep);
          const fetched = unpackShipment(res);
          if (fetched && (fetched.id || fetched.s_code || fetched.d_code || fetched.TblShipmentDetailsStore || fetched.tblshipmentdetailsstore || fetched.SD_SIDinTblShipmentDetailsStore || fetched.TblDespatchdetailsStore || fetched.s_cust_sup || fetched.d_customer_id || fetched.sh_customer_id)) {
            fullShipment = fetched;
            break;
          }
        } catch {
          // continue to next endpoint
        }
      }

      // 3. Secondary: Try storeShipmentService.getById (/api/storeapp/tbldespatchheaderstore/...)
      if (!fullShipment) {
        try {
          const res = await storeShipmentService.getById(shipmentId);
          const fetched = unpackShipment(res);
          if (fetched && (fetched.id || fetched.d_code || fetched.TblMasterProductinTblDespatchdetailsStore || fetched.d_customer_id)) {
            fullShipment = fetched;
          }
        } catch (err) {
          console.warn('storeShipmentService.getById failed:', err);
        }
      }

      // 4. Tertiary: Try tradingShipmentService.getShipmentById (GET /api/tradingapp/tblshipmentheadertrading/?id=...)
      if (!fullShipment) {
        try {
          const res = await tradingShipmentService.getShipmentById(shipmentId);
          const fetched = unpackShipment(res);
          if (fetched && (fetched.id || fetched.s_code || fetched.TblShipmentDetailsTrading || fetched.s_cust_sup)) {
            fullShipment = fetched;
          }
        } catch (err) {
          console.warn('tradingShipmentService.getShipmentById failed:', err);
        }
      }

      // 5. Fallback to dropdownService.getShipmentDetail if details array is missing
      const hasItems = fullShipment && (
        (Array.isArray(fullShipment.TblShipmentDetailsStore) && fullShipment.TblShipmentDetailsStore.length > 0) ||
        (Array.isArray(fullShipment.tblshipmentdetailsstore) && fullShipment.tblshipmentdetailsstore.length > 0) ||
        (Array.isArray(fullShipment.SD_SIDinTblShipmentDetailsStore) && fullShipment.SD_SIDinTblShipmentDetailsStore.length > 0) ||
        (Array.isArray(fullShipment.TblShipmentDetailsTrading) && fullShipment.TblShipmentDetailsTrading.length > 0) ||
        (Array.isArray(fullShipment.SD_SIDinTblShipmentDetailsTrading) && fullShipment.SD_SIDinTblShipmentDetailsTrading.length > 0) ||
        (Array.isArray(fullShipment.shipment_details) && fullShipment.shipment_details.length > 0) ||
        (Array.isArray(fullShipment.items) && fullShipment.items.length > 0) ||
        (Array.isArray(fullShipment.TblMasterProductinTblDespatchdetailsStore) && fullShipment.TblMasterProductinTblDespatchdetailsStore.length > 0) ||
        (Array.isArray(fullShipment.TblDespatchdetailsStore) && fullShipment.TblDespatchdetailsStore.length > 0) ||
        (Array.isArray(fullShipment.tbldespatchdetailsstore) && fullShipment.tbldespatchdetailsstore.length > 0) ||
        (Array.isArray(fullShipment.details) && fullShipment.details.length > 0)
      );

      if (!hasItems && shipmentId) {
        try {
          const detailRes = await dropdownService.getShipmentDetail('Store', shipmentId).catch(() => dropdownService.getShipmentDetail('Trading', shipmentId));
          const fetched = unpackShipment(detailRes);
          if (fetched) {
            if (!fullShipment) {
              fullShipment = fetched;
            } else {
              fullShipment.TblMasterProductinTblDespatchdetailsStore = fetched.TblMasterProductinTblDespatchdetailsStore ||
                fetched.despatch_details ||
                fetched.TblDespatchdetailsStore ||
                fetched.tbldespatchdetailsstore ||
                fullShipment.TblMasterProductinTblDespatchdetailsStore;
              fullShipment.TblShipmentDetailsStore = fetched.TblShipmentDetailsStore ||
                fetched.tblshipmentdetailsstore ||
                fetched.SD_SIDinTblShipmentDetailsStore ||
                fetched.TblShipmentDetailsTrading ||
                fetched.SD_SIDinTblShipmentDetailsTrading ||
                fetched.shipment_details ||
                fetched.items ||
                fetched.details ||
                [];
            }
          }
        } catch (err) {
          console.warn('dropdownService.getShipmentDetail failed:', err);
        }
      }

      if (!fullShipment && fallbackState) {
        fullShipment = fallbackState;
      }

      if (fullShipment) {
        const codeStr = fullShipment.s_code || fullShipment.shipment_code || fullShipment.d_code || fullShipment.code || fallbackState?.s_code || fallbackState?.d_code || String(shipmentId);
        const shipPk = Number(fullShipment.id || fallbackState?.id || (matchedShipment?.pk) || shipmentId) || null;
        if (shipPk) setSelectedDespatchPk(shipPk);
        setSelectedShipmentLabel(codeStr);

        // Ensure in shipmentOptions
        setShipmentOptions(prev => {
          if (!prev.some(s => String(s.value) === String(codeStr) || String(s.code) === String(codeStr) || (s.pk && s.pk === shipPk))) {
            return [{ label: codeStr, value: codeStr, pk: shipPk, code: codeStr, raw: fullShipment }, ...prev];
          }
          return prev;
        });

        // Direct Currency prefetch if present on shipment
        if (fullShipment.currency && typeof fullShipment.currency === 'object') {
          setCurrency({
            currency_id: fullShipment.currency.id || fullShipment.currency.currency_id,
            currency_code: fullShipment.currency.currency_code || fullShipment.currency.code || '',
            currency_name: fullShipment.currency.currency_name || fullShipment.currency.name || ''
          });
        } else if (fullShipment.s_currency && typeof fullShipment.s_currency === 'object') {
          setCurrency({
            currency_id: fullShipment.s_currency.id || fullShipment.s_currency.currency_id,
            currency_code: fullShipment.s_currency.currency_code || fullShipment.s_currency.code || '',
            currency_name: fullShipment.s_currency.currency_name || fullShipment.s_currency.name || ''
          });
        }

        // Resolve customer ID & Name
        const custObj = fullShipment.s_cust_sup ||
          fullShipment.d_customer_id ||
          fullShipment.customer_id ||
          fullShipment.s_customer_id ||
          fullShipment.sh_customer_id ||
          fullShipment.customer ||
          fullShipment.order_id?.so_cutomer_id ||
          fallbackState?.s_cust_sup ||
          fallbackState?.d_customer_id;
        let customerId = typeof custObj === 'object' && custObj !== null
          ? (custObj.id || custObj.pk || custObj.value)
          : (custObj || '');
        const custName = typeof custObj === 'object' && custObj !== null
          ? (custObj.com_displayname || custObj.com_name || custObj.company_name || custObj.name || custObj.label)
          : (fullShipment.customerName || fullShipment.customer_name || '');

        if (customerId) {
          const custValStr = String(customerId);
          setExtraCustomerOptions(prev => {
            if (!prev.some(c => String(c.value) === custValStr)) {
              return [{ label: custName || `Customer #${custValStr}`, value: custValStr }, ...prev];
            }
            return prev;
          });
        }

        // Resolve sales person ID & Name
        const spObj = fullShipment.s_sales_person ||
          fullShipment.d_sales_person ||
          fullShipment.sales_person ||
          fullShipment.sh_sales_person ||
          fullShipment.order_id?.so_sales_person_id ||
          fullShipment.order_id?.so_sales_person ||
          fallbackState?.s_sales_person ||
          fallbackState?.d_sales_person;
        let salesPersonId = typeof spObj === 'object' && spObj !== null
          ? (spObj.id || spObj.pk)
          : (spObj || '');
        const spName = typeof spObj === 'object' && spObj !== null
          ? (spObj.display_name || spObj.username || spObj.name || spObj.first_name || `${spObj.first_name || ''} ${spObj.last_name || ''}`.trim())
          : (fullShipment.sales_person_name || fullShipment.salesPerson || '');

        if (salesPersonId) {
          const spValStr = String(salesPersonId);
          setExtraSalesPersonOptions(prev => {
            if (!prev.some(s => String(s.value) === spValStr)) {
              return [{ label: spName || `User #${spValStr}`, value: spValStr }, ...prev];
            }
            return prev;
          });
        }

        // Payment Terms
        const paymentTerms =
          fullShipment.otmi_payment_terms ||
          fullShipment.payment_terms ||
          fullShipment.paymentTerms ||
          fallbackState?.otmi_payment_terms ||
          fallbackState?.payment_terms ||
          '';

        // Discount Amount
        const discountAmount = parseFloat(
          fullShipment.otmi_discount_amt ??
          fullShipment.discount_amt ??
          fullShipment.discount ??
          fallbackState?.otmi_discount_amt ??
          0
        ) || 0;

        // Freight Cost
        const freightCost = parseFloat(
          fullShipment.otmi_freight_cost ??
          fullShipment.freight_cost ??
          fullShipment.freight ??
          fallbackState?.otmi_freight_cost ??
          0
        ) || 0;

        // Transport Cost
        const transportCost = parseFloat(
          fullShipment.otmi_transport_cost ??
          fullShipment.transport_cost ??
          fullShipment.transport ??
          fallbackState?.otmi_transport_cost ??
          0
        ) || 0;

        // Clearance Charges
        const clearanceCharges = parseFloat(
          fullShipment.otmi_clearance_charges ??
          fullShipment.clearance_charges ??
          fullShipment.clearance_amount ??
          fullShipment.clearance ??
          fallbackState?.otmi_clearance_charges ??
          0
        ) || 0;

        // Customs
        const customs = parseFloat(
          fullShipment.otmi_customs ??
          fullShipment.customs ??
          fallbackState?.otmi_customs ??
          0
        ) || 0;

        const taxPercent = parseFloat(
          fullShipment.otmi_tax_per ??
          fullShipment.s_tax_percent ??
          fullShipment.tax_percent ??
          fullShipment.taxPercent ??
          fullShipment.tax_rate ??
          0
        ) || 0;
        const taxAmount = parseFloat(
          fullShipment.otmi_tax_amount ??
          fullShipment.s_tax_amt ??
          fullShipment.tax_amount ??
          fullShipment.taxAmount ??
          0
        ) || 0;

        // Fetch Order details for prices, payment terms, and costs
        const orderId =
          fullShipment.d_order_id?.id ||
          (typeof fullShipment.d_order_id === 'number' || (typeof fullShipment.d_order_id === 'string' && !isNaN(Number(fullShipment.d_order_id))) ? fullShipment.d_order_id : null) ||
          fullShipment.order_id?.id ||
          fullShipment.order_id?.pk ||
          (typeof fullShipment.order_id === 'number' || (typeof fullShipment.order_id === 'string' && !isNaN(Number(fullShipment.order_id))) ? fullShipment.order_id : null) ||
          fullShipment.s_order_code ||
          fullShipment.s_order_id?.id ||
          fullShipment.s_order_id ||
          fullShipment.s_order_code?.id ||
          fullShipment.s_trading_order_id?.id ||
          fullShipment.s_trading_order_id ||
          fallbackState?.d_order_id?.id ||
          fallbackState?.d_order_id ||
          fallbackState?.order_id?.id ||
          fallbackState?.order_id ||
          fallbackState?.s_order_id;

        let orderObj: any = null;
        let orderItems: any[] = [];
        if (typeof fullShipment.d_order_id === 'object' && fullShipment.d_order_id !== null && fullShipment.d_order_id.id) {
          orderObj = fullShipment.d_order_id;
        } else if (typeof fullShipment.order_id === 'object' && fullShipment.order_id !== null && fullShipment.order_id.id) {
          orderObj = fullShipment.order_id;
        }

        if (orderId) {
          try {
            const ordRes = await storeOrderService.getById(String(orderId)).catch(() => tradingOrderService.getOrderById(orderId));
            const ordData = unpackShipment(ordRes);
            if (ordData) {
              orderObj = { ...(orderObj || {}), ...ordData };
            }
          } catch (e) {
            console.warn('Failed to fetch order details for pricing', e);
          }
        }

        if (orderObj) {
          orderItems =
            orderObj.agen_trad_po_idFROMTblMasterOrderStore ||
            orderObj.TblMasterProductinTblMasterorderdetailsStore ||
            orderObj.agen_trad_po_idFROMTblMasterOrderTrading ||
            orderObj.agen_trad_po_idFROMTblMasterOrder ||
            orderObj.TblMasterOrderinMasterOrderDetails ||
            orderObj.TblOrderdetailsTrading ||
            orderObj.order_details ||
            orderObj.items ||
            orderObj.details ||
            [];
          if (!salesPersonId) {
            const ordSp = orderObj.so_sales_person_id || orderObj.so_sales_person;
            salesPersonId = typeof ordSp === 'object' && ordSp !== null ? (ordSp.id || ordSp.pk) : (ordSp || '');
          }
          if (!customerId) {
            const ordCust = orderObj.so_cutomer_id;
            customerId = typeof ordCust === 'object' && ordCust !== null ? (ordCust.id || ordCust.pk) : (ordCust || '');
          }
        }

        // Final resolved terms & costs with order fallbacks
        const resolvedPaymentTerms =
          paymentTerms ||
          orderObj?.so_cus_payment_term_id?.pt_name ||
          orderObj?.so_cus_payment_term_id?.name ||
          (typeof orderObj?.so_cus_payment_term_id === 'string' && isNaN(Number(orderObj.so_cus_payment_term_id)) ? orderObj.so_cus_payment_term_id : '') ||
          orderObj?.payment_terms ||
          orderObj?.terms ||
          '';

        const resolvedDiscountAmount = discountAmount || parseFloat(orderObj?.so_discount ?? orderObj?.discount ?? orderObj?.discount_amount ?? 0) || 0;
        const resolvedFreightCost = freightCost || parseFloat(orderObj?.so_freight_cost ?? orderObj?.so_freight ?? orderObj?.freight_cost ?? orderObj?.freight ?? 0) || 0;
        const resolvedTransportCost = transportCost || parseFloat(orderObj?.so_transport_cost ?? orderObj?.so_transport ?? orderObj?.transport_cost ?? orderObj?.transport ?? 0) || 0;
        const resolvedClearanceCharges = clearanceCharges || parseFloat(orderObj?.so_clearance_charges ?? orderObj?.so_clearance ?? orderObj?.clearance_charges ?? orderObj?.clearance ?? 0) || 0;
        const resolvedCustoms = customs || parseFloat(orderObj?.so_customs ?? orderObj?.customs ?? 0) || 0;
        const resolvedTaxPercent = taxPercent || (orderObj?.so_tax_applicable ? 19 : (parseFloat(orderObj?.tax_percent ?? orderObj?.so_tax_percent ?? 0) || 0));

        // Pre-fetch price list items for price resolution if needed
        let priceListItems: any[] = [];
        try {
          const plRes = await storeSupplierPriceListService.getAll(1, {
            pageSize: 100,
            ...(customerId ? { supplier_id: customerId } : {})
          });
          const plList = Array.isArray(plRes) ? plRes : (plRes?.results || plRes?.data?.results || plRes?.data || []);
          plList.forEach((pl: any) => {
            const dList = pl.sld_idinTblSupplierpricelistStore || pl.items || pl.details || [];
            if (Array.isArray(dList)) {
              priceListItems.push(...dList);
            }
          });
        } catch (plErr) {
          console.warn('Could not fetch price list for store invoice:', plErr);
        }

        // Extract items
        const rawItems = fullShipment.TblMasterProductinTblDespatchdetailsStore ||
          fullShipment.despatch_details ||
          fullShipment.TblShipmentDetailsStore ||
          fullShipment.tblshipmentdetailsstore ||
          fullShipment.SD_SIDinTblShipmentDetailsStore ||
          fullShipment.TblShipmentDetailsTrading ||
          fullShipment.SD_SIDinTblShipmentDetailsTrading ||
          fullShipment.shipment_details ||
          fullShipment.TblDespatchdetailsStore ||
          fullShipment.tbldespatchdetailsstore ||
          fullShipment.items ||
          fullShipment.details ||
          fallbackState?.TblMasterProductinTblDespatchdetailsStore ||
          fallbackState?.despatch_details ||
          fallbackState?.TblShipmentDetailsStore ||
          fallbackState?.TblShipmentDetailsTrading ||
          fallbackState?.SD_SIDinTblShipmentDetailsTrading ||
          fallbackState?.items ||
          [];

        const itemsList = Array.isArray(rawItems) ? rawItems : [];

        const mappedItems: StoreInvoiceItem[] = await Promise.all(itemsList.map(async (item: any, i: number) => {
          const prodObj =
            (typeof item.dd_product_id === 'object' && item.dd_product_id !== null)
              ? item.dd_product_id
              : (typeof item.sd_product_id === 'object' && item.sd_product_id !== null)
              ? item.sd_product_id
              : (typeof item.otmid_product_id === 'object' && item.otmid_product_id !== null)
              ? item.otmid_product_id
              : (typeof item.product_id === 'object' && item.product_id !== null)
              ? item.product_id
              : null;

          const prodId =
            prodObj?.id ||
            (typeof item.dd_product_id !== 'object' ? item.dd_product_id : null) ||
            (typeof item.sd_product_id !== 'object' ? item.sd_product_id : null) ||
            (typeof item.otmid_product_id !== 'object' ? item.otmid_product_id : null) ||
            (typeof item.product_id !== 'object' ? item.product_id : null) ||
            item.product ||
            item.id;

          const matchedProd = fullProducts.find((p: any) =>
            String(p.id) === String(prodId) ||
            p.p_code === prodId ||
            p.p_article_no === prodId ||
            (prodObj?.p_code && p.p_code === prodObj.p_code)
          );

          let rawArt =
            prodObj?.p_code ||
            prodObj?.p_article_no ||
            prodObj?.article_no ||
            prodObj?.product_code ||
            item.sd_product_id_details?.p_code ||
            item.sd_product_id_details?.p_article_no ||
            item.dd_article_no ||
            item.sd_article_no ||
            item.article_no ||
            matchedProd?.p_code ||
            matchedProd?.p_article_no ||
            matchedProd?.article_no ||
            matchedProd?.product_code ||
            (prodId && typeof prodId !== 'object' && !String(prodId).startsWith('[object') ? String(prodId) : '');
          let cleanArt = rawArt.includes(' - ') ? rawArt.split(' - ')[0].trim() : rawArt;

          let pName =
            prodObj?.product_name ||
            prodObj?.p_name ||
            prodObj?.name ||
            item.sd_product_id_details?.p_name ||
            item.product_name ||
            matchedProd?.product_name ||
            matchedProd?.p_name ||
            matchedProd?.name ||
            matchedProd?.pr_name ||
            item.dd_description ||
            item.sd_description ||
            item.description ||
            '';

          let uomName =
            item.dd_uom ||
            item.sd_uom ||
            item.uom ||
            prodObj?.p_uom?.uom_name ||
            (typeof prodObj?.p_uom === 'string' ? prodObj.p_uom : '') ||
            resolveUomName(
              item.dd_uom || item.sd_uom || item.uom || prodObj?.p_uom || item.sd_product_id_details?.p_uom,
              matchedProd || prodObj || item.sd_product_id_details
            );

          const design = item.dd_design_no || item.sd_design_no || item.design_detail || item.design_no || '';
          const remarks = item.dd_remarks || item.sd_remarks || item.remarks || '';
          let desc =
            prodObj?.p_description ||
            prodObj?.description ||
            item.sd_product_id_details?.p_description ||
            item.dd_description ||
            item.sd_description ||
            matchedProd?.p_description ||
            item.description ||
            pName;

          const despatchQty = parseFloat(item.dd_despatch_quantity ?? item.sd_quantity ?? item.quantity ?? '') || 0;
          const orderQty = parseFloat(item.dd_order_quantity ?? item.sd_scheduled_quantity ?? item.order_quantity ?? '') || 0;
          const qty = Math.max(0, despatchQty > 0 ? despatchQty : orderQty);

          let price = Math.max(0, parseFloat(
            item.dd_price ||
            item.sd_rate ||
            item.sd_price ||
            item.sd_customer_price ||
            item.rate ||
            item.price ||
            item.unit_price ||
            item.selling_price ||
            0
          ) || 0);

          // 1. Order details lookup
          if (price <= 0 && orderItems.length > 0) {
            const matchedOrderItem = orderItems.find((od: any) =>
              (item.dd_order_detail_id && (
                String(od.id) === String(item.dd_order_detail_id) ||
                String(od.id) === String(parseInt(item.dd_order_detail_id)) ||
                String(od.order_detail_id) === String(item.dd_order_detail_id)
              )) ||
              (item.sd_order_detail_id && String(od.id) === String(item.sd_order_detail_id)) ||
              (prodId && String(od.product_master_id?.id || od.product_master_id || od.product_id?.id || od.product_id || od.od_product_id?.id || od.od_product_id || od.p_id) === String(prodId)) ||
              (cleanArt && (od.article_no === cleanArt || od.p_code === cleanArt || od.product_code === cleanArt)) ||
              (pName && (od.product_name === pName || od.p_name === pName))
            );
            if (matchedOrderItem) {
              price = Math.max(0, parseFloat(
                matchedOrderItem.customer_price ||
                matchedOrderItem.price ||
                matchedOrderItem.od_rate ||
                matchedOrderItem.selling_price ||
                matchedOrderItem.unit_price ||
                matchedOrderItem.rate ||
                0
              ) || 0);
              if (!cleanArt && (matchedOrderItem.article_no || matchedOrderItem.od_article_no || matchedOrderItem.product_article_no || matchedOrderItem.p_code)) {
                cleanArt = matchedOrderItem.article_no || matchedOrderItem.od_article_no || matchedOrderItem.product_article_no || matchedOrderItem.p_code;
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

          // 2. Price List lookup
          if (price <= 0 && priceListItems.length > 0) {
            const matchedPL = priceListItems.find((plItem: any) =>
              (cleanArt && (plItem.articleNo === cleanArt || plItem.article_no === cleanArt || plItem.p_code === cleanArt)) ||
              (prodId && String(plItem.product_id?.id || plItem.product_id || plItem.id) === String(prodId)) ||
              (pName && (plItem.productName === pName || plItem.product_name === pName))
            );
            if (matchedPL) {
              price = Math.max(0, parseFloat(matchedPL.price || matchedPL.selling_price || matchedPL.rate || 0) || 0);
            }
          }

          // 3. Product Catalog lookup
          if (prodId && (!pName || !cleanArt || price <= 0)) {
            try {
              const pRes = await productCatalogService.getProductById(prodId);
              const pData = Array.isArray(pRes?.data) ? pRes.data[0] : (pRes?.data || pRes);
              if (pData) {
                if (!cleanArt || cleanArt === String(prodId)) {
                  cleanArt = pData.p_code || pData.p_article_no || pData.article_no || pData.product_code || String(prodId);
                }
                if (!pName) {
                  pName = pData.product_name || pData.p_name || pData.name || pData.pr_name || '';
                }
                if (!uomName) {
                  uomName = resolveUomName(pData.p_uom || pData.uom, pData);
                }
                if (price <= 0) {
                  price = Math.max(0, parseFloat(pData.p_price || pData.price || pData.selling_price || 0) || 0);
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
            despatchNo: item.despatch_no || item.d_code || item.s_code || item.otmid_despatch_no || codeStr || '',
            articleNo: String(cleanArt || ''),
            productName: pName || 'Product',
            uom: uomName || '',
            designDetail: design,
            remarks: remarks,
            productDescription: desc,
            quantity: qty,
            price: price
          };
        }));

        // Calculate net amount & totals
        const rawNet = fullShipment.s_inv_amt ?? fullShipment.s_net_amt ?? fullShipment.net_amount ?? fullShipment.netAmount ?? fallbackState?.s_inv_amt ?? fullShipment.c_inv_amt ?? fullShipment.s_bal_amt;
        const shipmentNetAmt = (rawNet !== undefined && rawNet !== null && rawNet !== '') ? parseFloat(rawNet) : null;
        const rawTotal = fullShipment.s_total_amt ?? fullShipment.invoice_amount ?? fullShipment.invoiceAmount ?? fullShipment.total_amount;

        if (mappedItems.length === 1 && mappedItems[0].price === 0 && mappedItems[0].quantity > 0 && shipmentNetAmt && shipmentNetAmt > 0) {
          mappedItems[0].price = Number((shipmentNetAmt / mappedItems[0].quantity).toFixed(2));
        }

        const itemsSum = mappedItems.reduce((acc, it) => acc + (it.quantity * it.price), 0);
        const net = itemsSum > 0 ? itemsSum : (shipmentNetAmt !== null && !isNaN(shipmentNetAmt) ? shipmentNetAmt : 0);

        setFormData(prev => {
          const taxRate = resolvedTaxPercent > 0 ? resolvedTaxPercent : (Number(prev.taxPercent) || 0);
          const taxAmt = taxAmount > 0 ? taxAmount : ((net * taxRate) / 100);
          const invAmt = (rawTotal !== undefined && rawTotal !== null && !isNaN(parseFloat(rawTotal)))
            ? parseFloat(rawTotal)
            : Math.max(0, net + taxAmt + resolvedFreightCost + resolvedTransportCost + resolvedClearanceCharges + resolvedCustoms - resolvedDiscountAmount);

          return {
            ...prev,
            customerName: customerId ? String(customerId) : prev.customerName,
            shipmentCode: codeStr,
            salesPerson: salesPersonId ? String(salesPersonId) : prev.salesPerson,
            paymentTerms: resolvedPaymentTerms || prev.paymentTerms,
            discountAmount: resolvedDiscountAmount !== undefined ? resolvedDiscountAmount : prev.discountAmount,
            freightCost: resolvedFreightCost !== undefined ? resolvedFreightCost : prev.freightCost,
            transportCost: resolvedTransportCost !== undefined ? resolvedTransportCost : prev.transportCost,
            clearanceCharges: resolvedClearanceCharges !== undefined ? resolvedClearanceCharges : prev.clearanceCharges,
            customs: resolvedCustoms !== undefined ? resolvedCustoms : prev.customs,
            taxPercent: taxRate,
            taxAmount: Number(taxAmt.toFixed(2)),
            netAmount: Number(net.toFixed(2)),
            invoiceAmount: Number(invAmt.toFixed(2)),
            items: mappedItems.length > 0 ? mappedItems : prev.items
          };
        });

        if (mappedItems.length > 0) {
          toast.success(`Loaded ${mappedItems.length} product(s) from shipment.`);
        }
      }
    } catch (error) {
      console.error("Failed to load products from shipment:", error);
    }
  };

  // Prefetch shipment on initial load if shipment ID/code is in query params (both create and edit)
  useEffect(() => {
    if (shipmentIdParam && !hasLoadedInitialShipmentRef.current) {
      hasLoadedInitialShipmentRef.current = true;
      loadShipmentData(shipmentIdParam, (location.state as any)?.shipmentData);
    }
  }, [shipmentIdParam]);

  // Load from Despatch when DespatchId is present in URL (e.g. from Despatch list create button)
  useEffect(() => {
    if (!isEdit && despatchRes && !hasLoadedInitialShipmentRef.current) {
      hasLoadedInitialShipmentRef.current = true;
      const d = despatchRes;
      const rawCode = d.d_code || d.s_code || d.code || '';
      const numPk = (d.id && !isNaN(Number(d.id))) ? Number(d.id) : (parseInt(rawCode.replace(/\D+/g, ''), 10) || null);
      loadShipmentData(numPk || rawCode || shipmentIdParam, d);
    }
  }, [despatchRes, isEdit]);

  // Load existing data in Edit Mode
  useEffect(() => {
    if (isEdit && invoiceData) {
      const data = invoiceData;
      const codeVal = data.otmi_code || data.code || data.invoice_code || (id ? `INV-${id}` : '');
      const custVal = String(data.otmi_customer_id?.id || data.otmi_customer_id || data.customer_id?.id || data.customer_id || '');
      const shipVal = String(data.otmi_shipment_id?.s_code || data.otmi_shipment_id?.d_code || data.otmi_shipment_id?.code || data.otmi_shipment_id || data.otmi_despatch_i_ds?.d_code || data.otmi_despatch_i_ds || data.shipment_code || data.shipmentCode || '');
      const salesPVal = String(data.otmi_sales_person?.id || data.otmi_sales_person || data.sales_person?.id || data.sales_person || '');
      const paymentTermsVal = data.otmi_payment_terms || data.payment_terms || data.paymentTerms || '';
      const discountAmtVal = parseFloat(data.otmi_discount_amt ?? data.discount_amt ?? data.discount ?? 0) || 0;
      const freightCostVal = parseFloat(data.otmi_freight_cost ?? data.freight_cost ?? 0) || 0;
      const transportCostVal = parseFloat(data.otmi_transport_cost ?? data.transport_cost ?? 0) || 0;
      const clearanceChargesVal = parseFloat(data.otmi_clearance_charges ?? data.clearance_charges ?? data.clearance_amount ?? 0) || 0;
      const clearancePctVal = parseFloat(data.otmi_clearance_percentage ?? 0) || 0;
      const clearanceIsPctVal =
        clearancePctVal > 0
          ? (data.otmi_clearance_is_percentage !== undefined && data.otmi_clearance_is_percentage !== null ? Boolean(data.otmi_clearance_is_percentage) : true)
          : (clearanceChargesVal > 0 ? false : (data.otmi_clearance_is_percentage !== undefined && data.otmi_clearance_is_percentage !== null ? Boolean(data.otmi_clearance_is_percentage) : true));
      const customsVal = parseFloat(data.otmi_customs ?? data.customs ?? 0) || 0;
      const customsPctVal = parseFloat(data.otmi_customs_percentage ?? 0) || 0;
      const customsIsPctVal =
        customsPctVal > 0
          ? (data.otmi_customs_is_percentage !== undefined && data.otmi_customs_is_percentage !== null ? Boolean(data.otmi_customs_is_percentage) : true)
          : (customsVal > 0 ? false : (data.otmi_customs_is_percentage !== undefined && data.otmi_customs_is_percentage !== null ? Boolean(data.otmi_customs_is_percentage) : true));
      const taxPerVal = parseFloat(data.otmi_tax_per ?? data.otmi_tax_percent ?? data.tax_percent ?? data.taxPercent ?? 0) || 0;
      const taxAmtVal = parseFloat(data.otmi_tax_amount ?? data.tax_amount ?? data.taxAmount ?? 0) || 0;
      const netAmtVal = parseFloat(data.otmi_order_amount ?? data.otmi_net_amount ?? data.net_amount ?? data.netAmount ?? 0) || 0;
      const invAmtVal = parseFloat(data.otmi_invoice_amount ?? data.invoice_amount ?? data.invoiceAmount ?? 0) || 0;

      if (data.otmi_currency) {
        if (typeof data.otmi_currency === 'object') {
          setCurrency({
            currency_id: data.otmi_currency.id || data.otmi_currency.currency_id,
            currency_code: data.otmi_currency.currency_code || data.otmi_currency.code || '',
            currency_name: data.otmi_currency.currency_name || data.otmi_currency.name || '',
            conversion_factor: data.otmi_currency.conversion_factor !== undefined ? String(data.otmi_currency.conversion_factor) : undefined
          });
        } else {
          const cId = Number(data.otmi_currency);
          const foundCur = currenciesList.find((c: any) => c.id === cId || c.currency_id === cId);
          if (foundCur) {
            setCurrency({
              currency_id: foundCur.id || foundCur.currency_id,
              currency_code: foundCur.currency_code || foundCur.code || '',
              currency_name: foundCur.currency_name || foundCur.name || '',
              conversion_factor: foundCur.conversion_factor !== undefined ? String(foundCur.conversion_factor) : undefined
            });
          }
        }
      }

      if (shipVal && !currency) {
        setIsLoadingCurrency(true);
        storeInvoiceService.getShipmentCurrency('store', shipVal)
          .then((curRes: any) => {
            const raw = curRes?.data?.currency_id !== undefined ? curRes.data : (curRes?.data?.data !== undefined ? curRes.data.data : (curRes?.data || curRes));
            if (raw && (raw.currency_id || raw.currency_code)) {
              setCurrency({
                currency_id: raw.currency_id || raw.id,
                currency_code: raw.currency_code || raw.code || '',
                currency_name: raw.currency_name || raw.name || '',
                conversion_factor: raw.conversion_factor !== undefined ? String(raw.conversion_factor) : undefined
              });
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
        paymentTerms: paymentTermsVal,
        comments: data.comments || '',
        discountAmount: discountAmtVal,
        freightCost: freightCostVal,
        transportCost: transportCostVal,
        clearanceCharges: clearanceChargesVal,
        clearanceIsPercentage: clearanceIsPctVal,
        clearancePercentage: clearancePctVal,
        customs: customsVal,
        customsIsPercentage: customsIsPctVal,
        customsPercentage: customsPctVal,
        taxPercent: taxPerVal,
        taxAmount: taxAmtVal,
        netAmount: netAmtVal,
        invoiceAmount: invAmtVal,
      }));

      // Ensure existing shipment is preserved in dropdown options
      if (shipVal) {
        setShipmentOptions(prev => {
          if (!prev.some(s => String(s.value) === String(shipVal) || String(s.code) === String(shipVal))) {
            return [{ label: shipVal, value: shipVal, code: shipVal, raw: data.otmi_shipment_id }, ...prev];
          }
          return prev;
        });
      }

      if (data.otmi_invoice_date || data.invoice_date) {
        const d = new Date(data.otmi_invoice_date || data.invoice_date);
        if (!isNaN(d.getTime())) setDate(d);
      }

      const detailsRaw =
        data.despatch_details ||
        data.TblMasterProductinTblDespatchdetailsStore ||
        data.TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore ||
        data.tblonetomanyinvoicedetailsstore ||
        data.details ||
        data.items ||
        [];

      if (Array.isArray(detailsRaw) && detailsRaw.length > 0) {
        const mappedItems: StoreInvoiceItem[] = detailsRaw.map((item: any, i: number) => {
          const prodObj =
            (typeof item.dd_product_id === 'object' && item.dd_product_id !== null)
              ? item.dd_product_id
              : (typeof item.otmid_product_id === 'object' && item.otmid_product_id !== null)
              ? item.otmid_product_id
              : (typeof item.product_id === 'object' && item.product_id !== null)
              ? item.product_id
              : null;

          const prodId =
            prodObj?.id ||
            (typeof item.otmid_product_id !== 'object' ? item.otmid_product_id : null) ||
            (typeof item.product_id !== 'object' ? item.product_id : null) ||
            (typeof item.dd_product_id !== 'object' ? item.dd_product_id : null) ||
            item.id;

          const matchedProd = fullProducts.find((p: any) =>
            String(p.id) === String(prodId) ||
            p.p_code === prodId ||
            p.p_article_no === prodId ||
            (prodObj?.p_code && p.p_code === prodObj.p_code)
          );

          const rawArt =
            prodObj?.p_code ||
            prodObj?.p_article_no ||
            item.product_code ||
            item.otmid_article_no ||
            item.article_no ||
            item.dd_article_no ||
            matchedProd?.p_code ||
            matchedProd?.p_article_no ||
            '';
          const cleanArt = rawArt.includes(' - ') ? rawArt.split(' - ')[0].trim() : rawArt;

          const pName =
            prodObj?.product_name ||
            prodObj?.p_name ||
            item.product_name ||
            item.otmid_product_name ||
            matchedProd?.product_name ||
            matchedProd?.p_name ||
            item.name ||
            '';

          const uomVal =
            item.uom ||
            item.dd_uom ||
            item.otmid_uom ||
            prodObj?.p_uom?.uom_name ||
            (typeof prodObj?.p_uom === 'string' ? prodObj.p_uom : '') ||
            resolveUomName(item.otmid_uom || item.dd_uom || prodObj?.p_uom, matchedProd || prodObj);

          const design = item.material || item.otmid_design_detail || item.design_detail || item.dd_design_no || '';
          const remarks = item.warp || item.otmid_remarks || item.remarks || item.dd_remarks || '';
          const desc = item.description || item.otmid_product_description || pName;
          const qty = Number(item.quantity ?? item.otmid_quantity ?? item.dd_despatch_quantity) || 0;
          const price = Number(item.unit_price ?? item.price ?? item.otmid_price ?? item.dd_price) || 0;

          const itemDespatchNo =
            item.despatch_no ||
            item.otmid_despatch_no ||
            item.d_code ||
            item.s_code ||
            data.otmi_despatch_i_ds?.d_code ||
            data.otmi_despatch_i_ds?.s_code ||
            (typeof data.otmi_despatch_i_ds === 'string' ? data.otmi_despatch_i_ds : '') ||
            shipVal ||
            '';

          return {
            id: item.id || item.otmid_id || `item-${i + 1}`,
            sNo: i + 1,
            despatchNo: itemDespatchNo,
            articleNo: cleanArt,
            productName: pName,
            uom: uomVal || '',
            designDetail: design,
            remarks: remarks,
            productDescription: desc,
            quantity: qty,
            price: price,
          };
        });
        setFormData(prev => ({ ...prev, items: mappedItems }));
      } else if (shipVal) {
        // If invoice itself has no stored items, prefetch items and details from shipment endpoint
        const shipIdToFetch = data.otmi_shipment_id?.id || (typeof data.otmi_shipment_id === 'number' || !isNaN(Number(data.otmi_shipment_id)) ? data.otmi_shipment_id : shipVal);
        if (shipIdToFetch) {
          loadShipmentData(shipIdToFetch);
        }
      }
    }
  }, [isEdit, invoiceData, id]);

  // Handle Shipment selection: auto-load currency and items from Despatch or Trading Shipment
  const handleShipmentChange = async (val: string) => {
    setFormData(prev => ({ ...prev, shipmentCode: val }));
    if (!val) {
      setCurrency(null);
      setSelectedDespatchPk(null);
      setSelectedShipmentLabel('');
      return;
    }

    await loadShipmentData(val);
  };

  // Add Item to details table
  const handleAddItem = () => {
    const newItem: StoreInvoiceItem = {
      id: Math.random().toString(36).substr(2, 9),
      sNo: (formData.items?.length || 0) + 1,
      despatchNo: formData.shipmentCode || '',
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

  // Remove Item from details table
  const handleRemoveItem = (index: number) => {
    if ((formData.items?.length || 0) <= 1) return;
    setFormData(prev => {
      const newItems = prev.items?.filter((_, i) => i !== index).map((item, i) => ({
        ...item,
        sNo: i + 1
      }));
      return { ...prev, items: newItems };
    });
  };

  // Row item changes
  const handleItemChange = (index: number, field: keyof StoreInvoiceItem, value: any) => {
    setFormData(prev => {
      const newItems = [...(prev.items || [])];
      let sanitizedValue = value;

      if (field === 'quantity' || field === 'price') {
        const num = parseFloat(value);
        sanitizedValue = isNaN(num) ? 0 : Math.max(0, num);
      }

      if (field === 'articleNo') {
        const cleanVal = String(value || '').trim();
        const cleanArt = cleanVal.includes(' - ') ? cleanVal.split(' - ')[0].trim() : cleanVal;
        const matchedProd = fullProducts.find((p: any) =>
          String(p.id) === cleanArt ||
          p.p_code === cleanArt ||
          p.p_article_no === cleanArt ||
          p.p_name === cleanVal
        );

        if (matchedProd) {
          const uomVal = resolveUomName(matchedProd.p_uom || matchedProd.uom, matchedProd);

          newItems[index] = {
            ...newItems[index],
            articleNo: cleanArt,
            productName: matchedProd.p_name || matchedProd.name || '',
            uom: uomVal || '',
            productDescription: matchedProd.p_description || matchedProd.p_name || '',
            price: Number(matchedProd.p_price || matchedProd.price || 0),
          };
          return { ...prev, items: newItems };
        }
      }

      newItems[index] = { ...newItems[index], [field]: sanitizedValue };
      return { ...prev, items: newItems };
    });
  };

  // Calculations: Net Amount, Tax Amount, Invoice Amount
  const itemsSum = useMemo(() => {
    return (formData.items || []).reduce(
      (sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.price) || 0)),
      0
    );
  }, [formData.items]);

  useEffect(() => {
    const net = itemsSum > 0 ? itemsSum : (formData.netAmount || 0);
    const taxPer = Number(formData.taxPercent) || 0;
    const taxAmt = (net * taxPer) / 100;
    const discount = Number(formData.discountAmount) || 0;
    const freight = Number(formData.freightCost) || 0;
    const transport = Number(formData.transportCost) || 0;
    const clearanceIsPct = formData.clearanceIsPercentage ?? true;
    const clearance = clearanceIsPct
      ? Number(((net * (Number(formData.clearancePercentage) || 0)) / 100).toFixed(2))
      : Number((Number(formData.clearanceCharges) || 0).toFixed(2));
    const customsIsPct = formData.customsIsPercentage ?? true;
    const customs = customsIsPct
      ? Number(((net * (Number(formData.customsPercentage) || 0)) / 100).toFixed(2))
      : Number((Number(formData.customs) || 0).toFixed(2));
    const invAmt = Math.max(0, net + taxAmt + freight + transport + clearance + customs - discount);

    setFormData(prev => {
      const newNet = Number(net.toFixed(2));
      const newTax = Number(taxAmt.toFixed(2));
      const newInv = Number(invAmt.toFixed(2));
      if (
        prev.netAmount === newNet &&
        prev.taxAmount === newTax &&
        prev.clearanceCharges === clearance &&
        prev.customs === customs &&
        prev.invoiceAmount === newInv
      ) {
        return prev;
      }
      return {
        ...prev,
        netAmount: newNet,
        taxAmount: newTax,
        clearanceCharges: clearance,
        customs: customs,
        invoiceAmount: newInv
      };
    });
  }, [
    itemsSum,
    formData.taxPercent,
    formData.discountAmount,
    formData.freightCost,
    formData.transportCost,
    formData.clearanceIsPercentage,
    formData.clearancePercentage,
    formData.clearanceCharges,
    formData.customsIsPercentage,
    formData.customsPercentage,
    formData.customs
  ]);

  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res: any = await storeInvoiceService.create(payload);
      const createdId = res?.id ?? res?.data?.id ?? res?.data?.data?.id;
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('store_invoice', createdId, pendingAttachments);
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Store Invoice created successfully');
      queryClient.invalidateQueries({ queryKey: ['storeInvoices'] });
      navigate('/store/invoice');
    },
    onError: (err: any) => {
      console.error('Failed to create store invoice', err);
      toast.error('Failed to create invoice: ' + (err?.response?.data?.message || err?.message || 'Unknown error'));
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: any) => {
      return await storeInvoiceService.update(id as string, payload);
    },
    onSuccess: () => {
      toast.success('Store Invoice updated successfully');
      queryClient.invalidateQueries({ queryKey: ['storeInvoices'] });
      queryClient.invalidateQueries({ queryKey: ['storeInvoice', id] });
      navigate('/store/invoice');
    },
    onError: (err: any) => {
      console.error('Failed to update store invoice', err);
      toast.error('Failed to update invoice: ' + (err?.response?.data?.message || err?.message || 'Unknown error'));
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customerName) {
      toast.error('Customer Name is required.');
      return;
    }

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
    const shipmentPk = Number(matchedShipment?.pk || matchedShipment?.raw?.id || selectedDespatchPk || formData.shipmentCode) || 0;
    const custIdNum = Number(formData.customerName) || 1;
    const spIdNum = formData.salesPerson ? Number(formData.salesPerson) : null;

    const currentUserId = getLoggedInUserId();
    const resolvedCreatedBy = resolveCreatedBy(isEdit ? invoiceData?.created_by : undefined, currentUserId);
    const resolvedLastUpdatedBy = currentUserId && currentUserId > 1 ? currentUserId : undefined;

    const itemsPayload = (formData.items || []).map((item, idx) => {
      const prod = fullProducts.find((p: any) =>
        String(p.id) === String(item.articleNo) ||
        p.p_code === item.articleNo ||
        p.p_article_no === item.articleNo ||
        p.p_name === item.productName ||
        p.product_name === item.productName
      );
      const pId = prod ? Number(prod.id) : (Number(item.articleNo) || idx + 1);
      const qty = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;
      const total = qty * price;

      return {
        ...(isEdit && item.id && !String(item.id).startsWith('item-') && !isNaN(Number(item.id)) ? { id: Number(item.id), otmid_id: Number(item.id) } : {}),
        otmid_product_id: pId,
        otmid_article_no: item.articleNo || prod?.p_code || prod?.p_article_no || '',
        otmid_product_name: item.productName || prod?.product_name || prod?.p_name || '',
        otmid_uom: item.uom || '',
        otmid_design_detail: item.designDetail || '',
        otmid_remarks: item.remarks || '',
        otmid_product_description: item.productDescription || '',
        otmid_quantity: qty,
        otmid_price: price,
        otmid_total: total,
        otmid_despatch_no: formData.shipmentCode || '',
        ...(resolvedLastUpdatedBy ? { last_updated_by: resolvedLastUpdatedBy } : {}),
        ...(resolvedCreatedBy ? { created_by: resolvedCreatedBy } : {}),

        // Aliases for compatibility
        product_id: pId,
        article_no: item.articleNo || prod?.p_code || prod?.p_article_no || '',
        product_name: item.productName || prod?.product_name || prod?.p_name || '',
        uom: item.uom || '',
        design_detail: item.designDetail || '',
        remarks: item.remarks || '',
        product_description: item.productDescription || '',
        quantity: qty,
        price: price,
        total: total,
        despatch_no: formData.shipmentCode || '',
      };
    });

    const nowIso = new Date().toISOString();
    const payload: any = {
      otmi_code: formData.code || '',
      otmi_invoice_date: date ? format(date, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
      otmi_delivery_date: date ? format(date, 'yyyy-MM-dd') : null,
      otmi_customer_id: custIdNum,
      otmi_sales_person: spIdNum,
      otmi_payment_terms: formData.paymentTerms || '',
      comments: formData.comments || '',
      otmi_payment_mode: 'Bank Transfer',
      otmi_despatch_i_ds: shipmentPk || null,
      otmi_shipment_id: shipmentPk || null,
      otmi_currency: currency?.currency_id ? Number(currency.currency_id) : undefined,
      currency_id: currency?.currency_id ? Number(currency.currency_id) : undefined,
      currency: currency?.currency_id ? Number(currency.currency_id) : undefined,
      otmi_discount_amt: Number(formData.discountAmount || 0),
      otmi_freight_cost: Number(formData.freightCost || 0),
      otmi_transport_cost: Number(formData.transportCost || 0),
      otmi_clearance_charges: Number(formData.clearanceCharges || 0),
      otmi_clearance_is_percentage: formData.clearanceIsPercentage ?? true,
      otmi_clearance_percentage: Number(formData.clearancePercentage || 0),
      otmi_customs: Number(formData.customs || 0),
      otmi_customs_is_percentage: formData.customsIsPercentage ?? true,
      otmi_customs_percentage: Number(formData.customsPercentage || 0),
      otmi_order_amount: Number(Number(formData.netAmount || 0).toFixed(2)),
      otmi_tax_per: Number(Number(formData.taxPercent || 0).toFixed(3)),
      otmi_tax_percent: Number(Number(formData.taxPercent || 0).toFixed(3)),
      otmi_tax_amount: Number(Number(formData.taxAmount || 0).toFixed(2)),
      otmi_net_amount: Number(Number(formData.netAmount || 0).toFixed(2)),
      otmi_invoice_amount: Number(Number(formData.invoiceAmount || 0).toFixed(2)),
      otmi_approval: 0,
      com_key: 1,

      ...(resolvedCreatedBy ? { created_by: resolvedCreatedBy } : {}),
      created_date: isEdit && invoiceData?.created_date ? invoiceData.created_date : nowIso,
      ...(resolvedLastUpdatedBy ? { last_updated_by: resolvedLastUpdatedBy } : {}),
      last_updated_date: nowIso,

      TblOnetomanyinvoiceStoreinTblOnetomanyinvoicedetailsStore: itemsPayload,
      tblonetomanyinvoicedetailsstore: itemsPayload,
      items: itemsPayload,
      details: itemsPayload,

      // Generic aliases
      ...(formData.code?.trim() ? { code: formData.code.trim() } : {}),
      customer_id: custIdNum,
      sales_person: spIdNum,
      payment_terms: formData.paymentTerms || '',
      discount_amt: Number(formData.discountAmount || 0),
      freight_cost: Number(formData.freightCost || 0),
      transport_cost: Number(formData.transportCost || 0),
      clearance_charges: Number(formData.clearanceCharges || 0),
      customs: Number(formData.customs || 0),
      order_amount: Number(Number(formData.netAmount || 0).toFixed(2)),
      tax_per: Number(Number(formData.taxPercent || 0).toFixed(3)),
      invoice_date: date ? format(date, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
      invoice_amount: Number(Number(formData.invoiceAmount || 0).toFixed(2)),
      net_amount: Number(Number(formData.netAmount || 0).toFixed(2)),
      tax_percent: Number(Number(formData.taxPercent || 0).toFixed(3)),
      tax_amount: Number(Number(formData.taxAmount || 0).toFixed(2)),
      shipment_code: formData.shipmentCode || '',
    };

    if (isEdit) {
      payload.id = Number(id) || id;
      payload.otmi_id = Number(id) || id;
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  if (isEdit && isLoadingInv) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-slate-500 font-semibold animate-pulse">Loading invoice details...</div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Header & Actions matching other store forms */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/invoice">Invoices</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Invoice</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Receipt className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Invoice' : 'Create Invoice'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/invoice')}
              className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <ArrowLeft className="h-4 w-4" /> Back to List
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider shadow-indigo-500/20"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? 'Save Changes' : 'Save Invoice'}
            </Button>
          </div>
        </div>
        {/* Two-Column Grid matching reference layout */}
        <div className="bg-white p-4 rounded border border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-3">
            {/* Row 1: Invoice Code & Invoice Date */}
            <div className="space-y-1 text-left">
              <Label htmlFor="code" className="text-xs font-semibold text-slate-700">
                Invoice Code<span className="text-red-500">*</span>
              </Label>
              <Input
                id="code"
                placeholder="Invoice Code"
                className="h-8 bg-white border-slate-300 text-xs shadow-none text-slate-700 font-mono"
                value={formData.code}
                onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
                disabled={isEdit}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label className="text-xs font-semibold text-slate-700">
                Invoice Date<span className="text-red-500">*</span>
              </Label>
              <Popover>
                <PopoverTrigger render={<Button variant="outline" className="w-full h-8 justify-between text-left font-normal bg-white border-slate-300 text-xs shadow-none" />}>
                  {date ? format(date, "dd-MM-yyyy") : <span>Pick a date</span>}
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

            {/* Row 2: Customer Name & Despatch Code */}
            <div className="space-y-1 text-left">
              <Label htmlFor="customerName" className="text-xs font-semibold text-slate-700">
                Customer Name<span className="text-red-500">*</span>
              </Label>
              <CustomSearchSelect
                value={formData.customerName}
                onChange={(val) => setFormData(prev => ({ ...prev, customerName: val, shipmentCode: '' }))}
                placeholder="-Select-"
                options={customerOptions}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="shipmentCode" className="text-xs font-semibold text-slate-700">
                Despatch Code<span className="text-red-500">*</span>
              </Label>
              <CustomSearchSelect
                value={formData.shipmentCode}
                onChange={handleShipmentChange}
                placeholder={isLoadingShipments ? "Loading despatches..." : "Select Despatch"}
                options={shipmentOptions}
                disabled={!formData.customerName && shipmentOptions.length === 0}
              />
            </div>

            {/* Row 3: Currency & Sales Person */}
            <div className="space-y-1 text-left">
              <Label htmlFor="currency" className="text-xs font-semibold text-slate-700">
                Currency
              </Label>
              <div className="relative">
                <Input
                  id="currency"
                  readOnly
                  placeholder={isLoadingCurrency ? "Validating currency..." : (formData.shipmentCode ? "No currency detected" : "Auto fetched from despatch")}
                  className={cn(
                    "h-8 border-slate-200 bg-slate-50 font-semibold text-slate-700 text-xs shadow-none pointer-events-none",
                    currency && "bg-emerald-50/50 border-emerald-200 text-emerald-800"
                  )}
                  value={
                    currency
                      ? `${currency.currency_code || ''} ${currency.currency_name ? `(${currency.currency_name})` : ''}${currency.conversion_factor ? ` - Rate: ${currency.conversion_factor}` : ''}`.trim()
                      : ''
                  }
                />
                {isLoadingCurrency && (
                  <div className="absolute right-3 top-2">
                    <span className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin block" />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="salesPerson" className="text-xs font-semibold text-slate-700">
                Sales Person
              </Label>
              <CustomSearchSelect
                value={formData.salesPerson}
                onChange={(val) => setFormData(prev => ({ ...prev, salesPerson: val }))}
                placeholder="Select an Option"
                options={salesPersonOptions}
              />
            </div>

            {/* Row 4: Net Amount & Tax */}
            <div className="space-y-1 text-left">
              <Label htmlFor="netAmount" className="text-xs font-semibold text-slate-700">
                Net Amount
              </Label>
              <Input
                id="netAmount"
                readOnly
                className="h-8 border-slate-200 bg-slate-100 text-slate-700 text-xs shadow-none font-mono text-right"
                value={formData.netAmount !== undefined && formData.netAmount !== null ? Number(formData.netAmount).toFixed(2) : '0.00'}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="taxPercent" className="text-xs font-semibold text-slate-700">
                Tax <span className="text-red-500">*</span>
              </Label>
              <Input
                id="taxPercent"
                type="number"
                min="0"
                step="any"
                placeholder="19"
                className="h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right"
                value={formData.taxPercent}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                }}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  const num = parseFloat(rawVal);
                  const val = isNaN(num) ? 0 : Math.max(0, num);
                  setFormData(prev => ({
                    ...prev,
                    taxPercent: val
                  }));
                }}
              />
            </div>

            {/* Row 5: Tax Amount & Invoice Amount */}
            <div className="space-y-1 text-left">
              <Label htmlFor="taxAmount" className="text-xs font-semibold text-slate-700">
                Tax Amount
              </Label>
              <Input
                id="taxAmount"
                readOnly
                className="h-8 border-slate-200 bg-slate-100 text-slate-700 text-xs shadow-none font-mono text-right"
                value={formData.taxAmount !== undefined && formData.taxAmount !== null ? Number(formData.taxAmount).toFixed(2) : '0.00'}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="invoiceAmount" className="text-xs font-semibold text-slate-700">
                Invoice Amount
              </Label>
              <Input
                id="invoiceAmount"
                readOnly
                className="h-8 border-slate-200 bg-slate-100 text-slate-700 text-xs shadow-none font-mono text-right"
                value={formData.invoiceAmount !== undefined && formData.invoiceAmount !== null ? Number(formData.invoiceAmount).toFixed(2) : '0.00'}
              />
            </div>

            {/* Row 6: Payment Terms & Discount Amount */}
            <div className="space-y-1 text-left">
              <Label htmlFor="paymentTerms" className="text-xs font-semibold text-slate-700">
                Payment Terms
              </Label>
              <Input
                id="paymentTerms"
                placeholder="Enter Payment Terms"
                className="h-8 border-slate-200 bg-slate-100 text-slate-700 text-xs shadow-none"
                value={formData.paymentTerms}
                onChange={(e) => setFormData(prev => ({ ...prev, paymentTerms: e.target.value }))}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="discountAmount" className="text-xs font-semibold text-slate-700">
                DisCount Amount
              </Label>
              <Input
                id="discountAmount"
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                className="h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right"
                value={formData.discountAmount}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                }}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  const val = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
                  setFormData(prev => ({ ...prev, discountAmount: val }));
                }}
              />
            </div>

            {/* Row 7: Freight Cost & Transport Cost */}
            <div className="space-y-1 text-left">
              <Label htmlFor="freightCost" className="text-xs font-semibold text-slate-700">
                Freight Cost
              </Label>
              <Input
                id="freightCost"
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                className="h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right"
                value={formData.freightCost}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                }}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  const val = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
                  setFormData(prev => ({ ...prev, freightCost: val }));
                }}
              />
            </div>

            <div className="space-y-1 text-left">
              <Label htmlFor="transportCost" className="text-xs font-semibold text-slate-700">
                Transport Cost
              </Label>
              <Input
                id="transportCost"
                type="number"
                min="0"
                step="any"
                placeholder="0.00"
                className="h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right"
                value={formData.transportCost}
                onKeyDown={(e) => {
                  if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                }}
                onChange={(e) => {
                  const rawVal = e.target.value;
                  const val = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
                  setFormData(prev => ({ ...prev, transportCost: val }));
                }}
              />
            </div>

            {/* Row 8: Clearance Charges & Customs */}
            <div className="space-y-1 text-left">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="clearanceCharges" className="text-xs font-semibold text-slate-700">
                  Clearance Charges
                </Label>
                <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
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
                  className={`h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right ${(formData.clearanceIsPercentage ?? true) ? 'pr-6' : ''}`}
                  value={(formData.clearanceIsPercentage ?? true) ? (formData.clearancePercentage ?? 0) : (formData.clearanceCharges ?? 0)}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    const val = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
                    setFormData(prev =>
                      (prev.clearanceIsPercentage ?? true)
                        ? { ...prev, clearancePercentage: val }
                        : { ...prev, clearanceCharges: val }
                    );
                  }}
                />
                {(formData.clearanceIsPercentage ?? true) && (
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">%</span>
                )}
              </div>
              {(formData.clearanceIsPercentage ?? true) && (
                <p className="text-[10px] text-slate-500 font-mono text-right">
                  = {(Number(formData.clearanceCharges) || 0).toFixed(2)} {currency?.currency_code || ''}
                </p>
              )}
            </div>

            <div className="space-y-1 text-left">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="customs" className="text-xs font-semibold text-slate-700">
                  Customs
                </Label>
                <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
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
                  className={`h-8 border-slate-300 bg-white text-xs shadow-none font-mono text-right ${(formData.customsIsPercentage ?? true) ? 'pr-6' : ''}`}
                  value={(formData.customsIsPercentage ?? true) ? (formData.customsPercentage ?? 0) : (formData.customs ?? 0)}
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E') e.preventDefault();
                  }}
                  onChange={(e) => {
                    const rawVal = e.target.value;
                    const val = rawVal === '' ? 0 : Math.max(0, parseFloat(rawVal) || 0);
                    setFormData(prev =>
                      (prev.customsIsPercentage ?? true)
                        ? { ...prev, customsPercentage: val }
                        : { ...prev, customs: val }
                    );
                  }}
                />
                {(formData.customsIsPercentage ?? true) && (
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">%</span>
                )}
              </div>
              {(formData.customsIsPercentage ?? true) && (
                <p className="text-[10px] text-slate-500 font-mono text-right">
                  = {(Number(formData.customs) || 0).toFixed(2)} {currency?.currency_code || ''}
                </p>
              )}
            </div>

            <div className="space-y-1 text-left sm:col-span-2 lg:col-span-4">
              <Label htmlFor="comments" className="text-xs font-semibold text-slate-700">
                Comments
              </Label>
              <textarea
                id="comments"
                rows={2}
                placeholder="Enter comments to show on invoice documents..."
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs shadow-none focus:outline-none focus:ring-2 focus:ring-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                value={formData.comments || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, comments: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {/* Invoice Details Banner matching reference screenshot */}
        <div className="bg-[#5a9e9e] text-white px-4 py-2 font-bold text-sm tracking-wide mt-4 rounded-t-sm">
          Invoice Details
        </div>

        {/* Invoice Details Table */}
        <div className="border border-slate-200 border-t-0 bg-white overflow-x-auto shadow-xs">
          <Table className="w-full">
            <TableHeader>
              <TableRow className="bg-slate-50/70 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <TableHead className="w-16 px-4 py-2.5 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">S.No</TableHead>
                <TableHead className="w-48 px-4 py-2.5 text-xs font-semibold text-slate-600 border-r border-slate-200">Despatch No</TableHead>
                <TableHead className="w-44 px-4 py-2.5 text-xs font-semibold text-slate-600 border-r border-slate-200">Article No</TableHead>
                <TableHead className="min-w-[280px] px-4 py-2.5 text-xs font-semibold text-slate-600 border-r border-slate-200">Product Name</TableHead>
                <TableHead className="w-24 px-4 py-2.5 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">UOM</TableHead>
                <TableHead className="w-32 text-right px-4 py-2.5 text-xs font-semibold text-slate-600 border-r border-slate-200">Quantity</TableHead>
                <TableHead className="w-32 text-right px-4 py-2.5 text-xs font-semibold text-slate-600 pr-6">Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {formData.items?.map((item, index) => (
                <TableRow key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                  <TableCell className="px-4 py-2 text-xs text-slate-600 font-medium text-center border-r border-slate-100 font-mono">
                    {item.sNo || index + 1}
                  </TableCell>
                  <TableCell className="px-4 py-2 text-xs text-slate-700 font-mono border-r border-slate-100">
                    {item.despatchNo || formData.shipmentCode || '-'}
                  </TableCell>
                  <TableCell className="px-4 py-2 text-xs text-slate-700 font-mono border-r border-slate-100">
                    {item.articleNo || '-'}
                  </TableCell>
                  <TableCell className="px-4 py-2 text-xs text-slate-700 border-r border-slate-100">
                    {item.productName || '-'}
                  </TableCell>
                  <TableCell className="px-4 py-2 text-xs text-slate-700 text-center border-r border-slate-100">
                    {item.uom || '-'}
                  </TableCell>
                  <TableCell className="px-4 py-2 text-xs text-slate-700 font-mono text-right border-r border-slate-100">
                    {typeof item.quantity === 'number'
                      ? item.quantity.toFixed(2)
                      : (item.quantity || '0.00')}
                  </TableCell>
                  <TableCell className="px-4 py-2 pr-6 text-xs text-slate-700 font-mono text-right">
                    {typeof item.price === 'number'
                      ? item.price.toFixed(2)
                      : (item.price || '0.00')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <EntityAttachments
          entityType="store_invoice"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Invoice Attachments"
        />
      </form>
    </div>
  );
}
