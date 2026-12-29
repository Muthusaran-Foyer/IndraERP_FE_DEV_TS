import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { tradingShipmentService } from '@/services/trading/tradingShipmentService';
import { productCatalogService } from '@/services/config/productCatalogService';
import { lookupService } from '@/services/lookupService';
import { apiClient } from '@/lib/api-client';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import {
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Ship,
  Info,
  FileText,
  Package,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Settings
} from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { formatAmount as utilsFormatAmount, getCurrencySymbol } from '@/utils/currencyUtils';

const formatAmount = (val: any, decimals: number = 2): string => {
  if (typeof utilsFormatAmount === 'function') {
    return utilsFormatAmount(val, decimals);
  }
  const n = Number(String(val ?? '').replace(/,/g, ''));
  return isNaN(n) ? '0.00' : n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
};
import { toast } from 'sonner';

const shipmentSchema = z.object({
  shipmentCode: z.string().optional(),
  orderType: z.string().optional(),
  orderNo: z.string().min(1, 'Order no is required'),
  customerName: z.string().optional(),
  customerId: z.union([z.string(), z.number()]).optional(),
  supplierName: z.string().min(1, 'Supplier is required'),
  salesPersonName: z.string().optional(),
  scheduleCode: z.union([z.string(), z.array(z.string())]).optional(),
  etd: z.date(),
  eta: z.date(),
  departurePort: z.string().optional(),
  arrivalPort: z.string().optional(),
  blNo: z.string().min(1, 'BL No is required'),
  blDate: z.date(),
  invoiceNo: z.string().min(1, 'Invoice No is required'),
  invoiceDate: z.date(),
  invoiceAmount: z.number().min(0, 'Invoice amount cannot be negative'),
  grossWeight: z.string().optional(),
  bookingNo: z.string().optional(),
  motherVessel: z.string().optional(),
  containerNo: z.string().optional(),
  comments: z.string().optional(),
  items: z.array(z.object({
    scheduleNo: z.string().optional(),
    articleNo: z.string().optional(),
    productName: z.string().optional(),
    specification: z.any().optional(),
    customerPrice: z.number().min(0).optional(),
    scheduledQty: z.number().min(0).optional(),
    shipmentQty: z.number().min(0, 'Shipment quantity cannot be negative'),
    total: z.number().optional(),
    designNo: z.string().optional(),
    remarks: z.string().optional(),
    db_id: z.number().optional(),
    sd_type: z.number().optional(),
    sd_schedule_id: z.number().optional(),
    sd_order_detail_id: z.number().optional(),
    sd_product_id: z.number().optional(),
  }).superRefine((item, ctx) => {
    const sched = Number(item.scheduledQty ?? 0);
    const ship = Number(item.shipmentQty ?? 0);
    if (sched > 0 && ship > sched) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Shipment Qty cannot exceed Scheduled Qty (${sched})`,
        path: ['shipmentQty']
      });
    }
  })),
});

type FormValues = z.infer<typeof shipmentSchema>;

export default function TradingShipmentDetailsCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [activeSpecIndex, setActiveSpecIndex] = useState<number | null>(null);
  const [isMappingItems, setIsMappingItems] = useState(false);

  const initialValuesRef = useRef<any>(null);

  const { data: shipmentRes, isLoading: isLoadingShipment } = useQuery({
    queryKey: ['tradingShipment', id],
    queryFn: () => tradingShipmentService.getShipmentById(id!),
    enabled: isEdit
  });

  const { data: suppData } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const { data: ordersData } = useQuery({
    queryKey: ['tradingOrdersDropdown'],
    queryFn: () => dropdownService.getTradingOrderDropdown()
  });

  const { data: spData } = useQuery({
    queryKey: ['salesPersons'],
    queryFn: () => dropdownService.getSalesPersons()
  });

  const spList = useMemo(() => Array.isArray(spData) ? spData : spData?.data || [], [spData]);
  const suppliersList = useMemo(() => Array.isArray(suppData) ? suppData : suppData?.data || [], [suppData]);

  const supplierOptions = useMemo(() => {
    return suppliersList.map((item: any) => ({
      label: item.label || item.com_displayname || item.name || item.com_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [suppliersList]);

  const spOptions = useMemo(() => {
    return spList.map((item: any) => ({
      label: item.label || item.display_name || item.name || item.username || item.first_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [spList]);

  const ordersList = useMemo(() => Array.isArray(ordersData?.data) ? ordersData.data : ordersData?.results || [], [ordersData]);

  const orderOptions = useMemo(() => {
    return ordersList.map((item: any) => ({
      label: item.so_code || item.co_code || item.orderNo || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [ordersList]);

  // Fetch Mother Vessel options from /api/configapp/tblforwardertrackcontainer/dropdown/
  const { data: motherVesselValuesData, isLoading: isLoadingMotherVessels } = useQuery({
    queryKey: ['motherVesselDropdown'],
    queryFn: () => dropdownService.getMotherVesselDropdown(),
  });

  const [selectedMotherVesselObj, setSelectedMotherVesselObj] = useState<any>(null);

  const motherVesselOptions = useMemo(() => {
    const list = Array.isArray(motherVesselValuesData) ? motherVesselValuesData : [];
    return list
      .filter((item: any) => item.status !== false)
      .map((item: any) => ({
        label: `${item.forwarder_name}${item.forwarder_code ? ` (${item.forwarder_code})` : ''}`,
        value: item.forwarder_name,
        id: item.id,
        tracking_url: item.tracking_url,
      }));
  }, [motherVesselValuesData]);

  const defaultSpecifications = [
    { name: 'Material', customerSpec: '', supplierSpec: '' },
    { name: 'Surface Finish', customerSpec: '', supplierSpec: '' },
    { name: 'Max Pressure', customerSpec: '', supplierSpec: '' },
    { name: 'Weight', customerSpec: '', supplierSpec: '' },
    { name: 'Flow Rate', customerSpec: '', supplierSpec: '' },
    { name: 'Dimension', customerSpec: '', supplierSpec: '' },
    { name: 'Color', customerSpec: '', supplierSpec: '' },
    { name: 'Testing Standard', customerSpec: '', supplierSpec: '' },
    { name: 'Packing', customerSpec: '', supplierSpec: '' },
    { name: 'Drawing No', customerSpec: '', supplierSpec: '' },
    { name: 'Revision', customerSpec: '', supplierSpec: '' }
  ];

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      shipmentCode: '',
      orderType: 'Trading (One-One)',
      orderNo: '',
      customerName: '',
      customerId: '',
      supplierName: '',
      salesPersonName: '',
      scheduleCode: [],
      etd: new Date(),
      eta: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      departurePort: '',
      arrivalPort: '',
      blNo: '',
      blDate: new Date(),
      invoiceNo: '',
      invoiceDate: new Date(),
      invoiceAmount: 0,
      grossWeight: '',
      bookingNo: '',
      motherVessel: '',
      containerNo: '',
      comments: '',
      items: []
    }
  });

  useEffect(() => {
    if (isEdit && shipmentRes && !initialValuesRef.current) {
      const data = Array.isArray(shipmentRes?.data || shipmentRes)
        ? (shipmentRes?.data || shipmentRes)[0]
        : (shipmentRes?.data || shipmentRes);

      if (data) {
        initialValuesRef.current = data;

        if (data.s_code) setValue('shipmentCode', data.s_code);
        if (data.s_etd) setValue('etd', new Date(data.s_etd));
        if (data.s_eta) setValue('eta', new Date(data.s_eta));
        if (data.s_departure_port) setValue('departurePort', data.s_departure_port);
        if (data.s_arrival_port) setValue('arrivalPort', data.s_arrival_port);
        if (data.s_bl_no) setValue('blNo', data.s_bl_no);
        if (data.s_bl_date) setValue('blDate', new Date(data.s_bl_date));
        if (data.s_inv_no) setValue('invoiceNo', data.s_inv_no);
        if (data.s_inv_date) setValue('invoiceDate', new Date(data.s_inv_date));
        if (data.s_inv_amt) setValue('invoiceAmount', parseFloat(data.s_inv_amt) || 0);
        if (data.s_gross_weight) setValue('grossWeight', data.s_gross_weight);
        if (data.s_container_no) setValue('containerNo', data.s_container_no);
      if (data.comments !== undefined && data.comments !== null) setValue('comments', String(data.comments));
        const vesselName = data.s_mother_vessel || (typeof data.s_mother_vessel_id === 'object' ? data.s_mother_vessel_id?.forwarder_name : '') || '';
        const vesselId = data.s_mother_vessel_id?.id || data.s_mother_vessel_id || data.forwarder?.id || data.forwarder || null;
        const vesselUrl = data.forwarder_url || data.s_forwarder_url || data.s_mother_vessel_id?.tracking_url || data.forwarder?.tracking_url || null;
        if (vesselName) setValue('motherVessel', vesselName);
        if (vesselId) {
          setSelectedMotherVesselObj({ id: vesselId, forwarder_name: vesselName, tracking_url: vesselUrl });
        }

        const custId = data.s_cust_sup?.id || data.s_cust_sup;
        if (custId) {
          setValue('customerId', custId);
          const custName = data.s_cust_sup?.com_displayname || data.s_cust_sup?.com_name || data.s_cust_sup?.name;
          setValue('customerName', custName || String(custId));
        }

        const suppId = data.s_supplier_id?.id || data.s_supplier_id;
        if (suppId) setValue('supplierName', String(suppId));

        const spId = data.s_sales_person?.id || data.s_sales_person;
        if (spId) setValue('salesPersonName', String(spId));

        let initScheduleCodes: string[] = [];
        if (Array.isArray(data.s_schedules) && data.s_schedules.length > 0) {
          initScheduleCodes = data.s_schedules.map((s: any) => String(s.id || s));
        } else if (data.s_schedule_id) {
          if (Array.isArray(data.s_schedule_id)) {
            initScheduleCodes = data.s_schedule_id.map((s: any) => String(s.id || s));
          } else if (typeof data.s_schedule_id === 'string') {
            initScheduleCodes = data.s_schedule_id.split(',').map((s: string) => s.trim()).filter(Boolean);
          } else if (typeof data.s_schedule_id === 'object' && data.s_schedule_id.id) {
            initScheduleCodes = [String(data.s_schedule_id.id)];
          } else {
            initScheduleCodes = [String(data.s_schedule_id)];
          }
        }
        if (initScheduleCodes.length > 0) {
          setValue('scheduleCode', initScheduleCodes);
        }

        setValue('orderType', data.s_order_type || 'Trading (One-One)');

        // Try multiple possible fields for order ID
        const orderId = data.s_order_id?.id || data.s_order_id || data.s_order_code?.id || data.s_trading_order_id?.id || data.s_trading_order_id;
        if (orderId) {
          setValue('orderNo', String(orderId));
        } else if (data.s_order_code) {
          // If we only have the code string, we can try to set it; the dropdown might not match unless it's the ID, 
          // but we set it anyway as a fallback.
          setValue('orderNo', typeof data.s_order_code === 'object' ? String(data.s_order_code.id) : String(data.s_order_code));
        }

        if (Array.isArray(data.TblShipmentDetailsTrading) && data.TblShipmentDetailsTrading.length > 0) {
          const fetchAndMapItems = async () => {
            setIsMappingItems(true);
            try {
              const validItems = data.TblShipmentDetailsTrading.filter((item: any) => parseFloat(item.sd_quantity || '0') > 0);

              if (validItems.length === 0) {
                setValue('items', []);
                return;
              }

              const mappedItems = validItems.map((item: any) => {
                let productName = item.sd_product_id_details?.p_name || item.sd_product_id?.product_name || item.sd_product_id?.p_name || item.sd_product_id?.name || item.product_name || 'Product';
                let articleNo = item.sd_product_id_details?.p_article_no || String(item.sd_product_id?.id || item.sd_product_id || item.sd_pid || '');
                let scheduleNo = item.sd_schedule_id_details?.sh_code || String(item.sd_schedule_id?.id || item.sd_schedule_id || '');

                let parsedSpecs: any[] = [];
                if (item && item.qs_standard && typeof item.qs_standard === 'object' && !Array.isArray(item.qs_standard)) {
                  if (item.qs_standard.qs_standard) {
                    try {
                      parsedSpecs = JSON.parse(item.qs_standard.qs_standard);
                    } catch (e) {
                      console.error('Failed to parse qs_standard', e);
                    }
                  }
                } else if (item && Array.isArray(item.qs_standard)) {
                  const customerStandard = item.qs_standard.find((qs: any) => qs.standard_type === 'Customer' || qs.standard_type === 'Supplier');
                  if (customerStandard && customerStandard.qs_standard) {
                    try {
                      parsedSpecs = JSON.parse(customerStandard.qs_standard);
                    } catch (e) {
                      console.error('Failed to parse qs_standard', e);
                    }
                  }
                } else if (item && Array.isArray(item.specification)) {
                  parsedSpecs = item.specification;
                }

                return {
                  db_id: item.id,
                  sd_type: item.sd_type,
                  sd_schedule_id: item.sd_schedule_id_details?.id || (typeof item.sd_schedule_id === 'object' ? item.sd_schedule_id?.id : item.sd_schedule_id),
                  sd_order_detail_id: item.sd_order_detail_id_details?.id || (typeof item.sd_order_detail_id === 'object' ? item.sd_order_detail_id?.id : item.sd_order_detail_id),
                  sd_product_id: item.sd_product_id_details?.id || (typeof item.sd_product_id === 'object' ? item.sd_product_id?.id : item.sd_product_id),
                  scheduleNo: scheduleNo,
                  articleNo: articleNo,
                  productName: productName,
                  scheduledQty: parseFloat(item.sd_scheduled_quantity || '0') || 0,
                  shipmentQty: parseFloat(item.sd_quantity || '0') || 0,
                  total: 0,
                  designNo: item.design_no || '',
                  remarks: item.remarks || '',
                  specification: parsedSpecs
                };
              });
              setValue('items', mappedItems);
            } finally {
              setIsMappingItems(false);
            }
          };
          fetchAndMapItems();
        }
      }
    }
  }, [shipmentRes, isEdit, setValue]);

  // Currencies dropdown master data
  const { data: currenciesData = [] } = useQuery({
    queryKey: ['currenciesMaster'],
    queryFn: async () => {
      const res: any = await dropdownService.getCurrencies();
      return Array.isArray(res) ? res : res?.data || [];
    },
  });

  const [orderCurrency, setOrderCurrency] = useState<any>('');

  const currencySymbol = useMemo(() => {
    return getCurrencySymbol(orderCurrency, currenciesData);
  }, [orderCurrency, currenciesData]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const activeParameters = activeSpecIndex !== null ? (watch(`items.${activeSpecIndex}.specification`) || []) : [];

  const addParameter = () => {
    if (activeSpecIndex === null) return;
    setValue(`items.${activeSpecIndex}.specification`, [...activeParameters, { name: '', customerSpec: '', supplierSpec: '' }]);
  };

  const removeParameter = (idx: number) => {
    if (activeSpecIndex === null) return;
    setValue(`items.${activeSpecIndex}.specification`, activeParameters.filter((_, i) => i !== idx));
  };

  const onSubmit = async (data: FormValues) => {
    const exceedsSched = data.items.find((item: any) => {
      const sched = Number(item.scheduledQty ?? 0);
      const ship = Number(item.shipmentQty ?? 0);
      return sched > 0 && ship > sched;
    });
    if (exceedsSched) {
      toast.error(`Shipment Qty (${exceedsSched.shipmentQty}) cannot exceed Scheduled Qty (${exceedsSched.scheduledQty})`);
      return;
    }

    // Validate supplier specifications are compulsory
    for (let i = 0; i < (data.items || []).length; i++) {
      const it = data.items[i];
      const prodName = it.productName || `Item #${i + 1}`;
      const specs = it.specification || [];

      for (let sIdx = 0; sIdx < specs.length; sIdx++) {
        const spec = specs[sIdx];
        if (!spec.supplierSpec || String(spec.supplierSpec).trim() === '') {
          toast.error(`Item "${prodName}": Supplier specification is compulsory for "${spec.name}".`);
          setActiveSpecIndex(i);
          setSpecModalOpen(true);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      const nowIso = new Date().toISOString();

      if (isEdit) {
        const initial = initialValuesRef.current || {};
        const patchPayload: any = { id: Number(id) || id };
        delete patchPayload.s_code;
        delete patchPayload.shipmentCode;

        patchPayload.created_date = initial.created_date
          ? new Date(initial.created_date).toISOString()
          : (initial.s_created_date ? new Date(initial.s_created_date).toISOString() : nowIso);
        patchPayload.last_updated_date = nowIso;

        if (data.etd.toISOString() !== initial.s_etd) patchPayload.s_etd = data.etd.toISOString();
        if (data.eta.toISOString() !== initial.s_eta) patchPayload.s_eta = data.eta.toISOString();
        if (data.blDate.toISOString() !== initial.s_bl_date) patchPayload.s_bl_date = data.blDate.toISOString();
        if (data.invoiceDate.toISOString() !== initial.s_inv_date) patchPayload.s_inv_date = data.invoiceDate.toISOString();

        if (data.departurePort !== initial.s_departure_port) patchPayload.s_departure_port = data.departurePort || "";
        if (data.arrivalPort !== initial.s_arrival_port) patchPayload.s_arrival_port = data.arrivalPort || "";
        if (data.blNo !== initial.s_bl_no) patchPayload.s_bl_no = data.blNo;
        if (data.invoiceNo !== initial.s_inv_no) patchPayload.s_inv_no = data.invoiceNo;
        if (String(data.invoiceAmount) !== String(initial.s_inv_amt)) {
          patchPayload.s_inv_amt = String(data.invoiceAmount);
        }
        if (data.grossWeight !== initial.s_gross_weight) patchPayload.s_gross_weight = data.grossWeight || "";
        if (data.containerNo !== initial.s_container_no) patchPayload.s_container_no = data.containerNo || "";
        if ((data.comments ?? "") !== (initial.comments ?? "")) patchPayload.comments = data.comments || "";
        if (data.motherVessel !== initial.s_mother_vessel || selectedMotherVesselObj) {
          patchPayload.s_mother_vessel = data.motherVessel || "";
          if (selectedMotherVesselObj?.id) {
            patchPayload.s_mother_vessel_id = selectedMotherVesselObj.id;
            patchPayload.forwarder = selectedMotherVesselObj.id;
          }
          if (selectedMotherVesselObj?.tracking_url) {
            patchPayload.forwarder_url = selectedMotherVesselObj.tracking_url;
          }
        }

        const orderCodeNum = parseInt(data.orderNo, 10);
        const resolvedOrderCode = !isNaN(orderCodeNum) ? orderCodeNum : (data.orderNo || undefined);
        const initOrderCode = initial.s_order_code?.id || initial.s_order_code;
        if (resolvedOrderCode && resolvedOrderCode !== initOrderCode) {
          patchPayload.s_order_code = resolvedOrderCode;
        }

        const resolvedCustId =
          (data.customerId ? Number(data.customerId) : null) ||
          Number(selectedOrderDetails?.data?.so_cutomer_id?.id || selectedOrderDetails?.so_cutomer_id?.id || selectedOrderDetails?.data?.so_cutomer_id || selectedOrderDetails?.so_cutomer_id) ||
          (parseInt(data.customerName || "0", 10) || null) ||
          Number(initial.s_cust_sup?.id || initial.s_cust_sup) ||
          null;

        const initCustId = initial.s_cust_sup?.id || initial.s_cust_sup;
        if (resolvedCustId && resolvedCustId !== initCustId) patchPayload.s_cust_sup = resolvedCustId;

        const suppIdNum = parseInt(data.supplierName || "0") || null;
        const initSuppId = initial.s_supplier_id?.id || initial.s_supplier_id;
        if (suppIdNum && suppIdNum !== initSuppId) patchPayload.s_supplier_id = suppIdNum;

        const spIdNum = parseInt(data.salesPersonName || "0") || null;
        const initSpId = initial.s_sales_person?.id || initial.s_sales_person;
        if (spIdNum && spIdNum !== initSpId) patchPayload.s_sales_person = spIdNum;

        const selectedSchedIds: string[] = Array.isArray(data.scheduleCode)
          ? data.scheduleCode
          : (data.scheduleCode ? String(data.scheduleCode).split(',').map(s => s.trim()).filter(Boolean) : []);

        const sSchedulesNum: number[] = selectedSchedIds
          .map(id => {
            const num = parseInt(id, 10);
            if (!isNaN(num)) return num;
            const matched = scheduleList.find((s: any) => String(s.sh_code || s.code) === id);
            return matched ? Number(matched.id) : null;
          })
          .filter((id): id is number => id !== null && !isNaN(id));

        const sScheduleCodes = selectedSchedIds.map(id => {
          const matched = scheduleList.find((s: any) => String(s.id ?? s.value) === String(id) || String(s.sh_code ?? s.code) === String(id));
          return matched?.sh_code || matched?.code || matched?.schedule_no || id;
        });
        const sScheduleIdStr = sScheduleCodes.join(', ');

        patchPayload.s_schedule_id = sScheduleIdStr;
        patchPayload.s_schedules = sSchedulesNum;

        const initialDetails = initial.TblShipmentDetailsTrading || [];
        const itemsChanged = data.items.length !== initialDetails.length || data.items.some((item: any, index: number) => {
          const orig = initialDetails[index];
          if (!orig) return true;
          return (
            String(item.shipmentQty) !== String(orig.sd_quantity) ||
            String(item.scheduledQty) !== String(orig.sd_scheduled_quantity)
          );
        });

        if (itemsChanged) {
          patchPayload.TblShipmentDetailsTrading = data.items.map((item: any) => {
            const prodIdNum = item.sd_product_id || parseInt(item.articleNo || "0") || null;
            const itemObj: any = {
              sd_type: 2,
              sd_product_id: prodIdNum,
              sd_scheduled_quantity: String(item.scheduledQty || 0),
              sd_quantity: String(item.shipmentQty || 0),
            };
            if (item.specification && item.specification.length > 0) {
              itemObj.qs_standard = {
                qs_standard: JSON.stringify(item.specification),
                standard_type: "Supplier"
              };
            }
            if (item.db_id) itemObj.id = item.db_id;
            if (item.sd_schedule_id) itemObj.sd_schedule_id = item.sd_schedule_id;
            if (item.sd_order_detail_id) itemObj.sd_order_detail_id = item.sd_order_detail_id;

            return itemObj;
          });
        }

        await tradingShipmentService.updateShipment(id!, patchPayload);
        toast.success('Trading shipment details updated successfully!');
      } else {
        const orderCodeNum = parseInt(data.orderNo, 10);
        const resolvedOrderCode = !isNaN(orderCodeNum) ? orderCodeNum : (data.orderNo || undefined);

        const resolvedCustId =
          (data.customerId ? Number(data.customerId) : null) ||
          Number(selectedOrderDetails?.data?.so_cutomer_id?.id || selectedOrderDetails?.so_cutomer_id?.id || selectedOrderDetails?.data?.so_cutomer_id || selectedOrderDetails?.so_cutomer_id) ||
          (parseInt(data.customerName || "0", 10) || null) ||
          null;

        const suppIdNum = parseInt(data.supplierName || "0") || null;
        const spIdNum = parseInt(data.salesPersonName || "0") || null;

        const selectedSchedIds: string[] = Array.isArray(data.scheduleCode)
          ? data.scheduleCode
          : (data.scheduleCode ? String(data.scheduleCode).split(',').map(s => s.trim()).filter(Boolean) : []);

        const sSchedulesNum: number[] = selectedSchedIds
          .map(id => {
            const num = parseInt(id, 10);
            if (!isNaN(num)) return num;
            const matched = scheduleList.find((s: any) => String(s.sh_code || s.code) === id);
            return matched ? Number(matched.id) : null;
          })
          .filter((id): id is number => id !== null && !isNaN(id));

        const sScheduleCodes = selectedSchedIds.map(id => {
          const matched = scheduleList.find((s: any) => String(s.id ?? s.value) === String(id) || String(s.sh_code ?? s.code) === String(id));
          return matched?.sh_code || matched?.code || matched?.schedule_no || id;
        });
        const sScheduleIdStr = sScheduleCodes.join(', ');

        const payload: any = {
          com_key: 1,
          s_type: 2,
          s_status: 1,
          is_sent_customer: false,
          created_date: nowIso,
          last_updated_date: nowIso,
          s_order_code: resolvedOrderCode,
          s_schedule_id: sScheduleIdStr,
          s_schedules: sSchedulesNum,
          s_etd: data.etd.toISOString(),
          s_eta: data.eta.toISOString(),
          s_bl_no: data.blNo,
          s_bl_date: data.blDate.toISOString(),
          s_inv_no: data.invoiceNo,
          s_inv_date: data.invoiceDate.toISOString(),
          s_inv_amt: String(data.invoiceAmount),
          TblShipmentDetailsTrading: data.items.map((item: any) => {
            const prodIdNum = item.sd_product_id || parseInt(item.articleNo || "0") || null;
            const itemObj: any = {
              sd_type: 2,
              sd_product_id: prodIdNum,
              sd_scheduled_quantity: String(item.scheduledQty || 0),
              sd_quantity: String(item.shipmentQty || 0),
            };
            if (item.specification && item.specification.length > 0) {
              itemObj.qs_standard = {
                qs_standard: JSON.stringify(item.specification),
                standard_type: "Supplier"
              };
            }
            if (item.sd_schedule_id) itemObj.sd_schedule_id = item.sd_schedule_id;
            if (item.sd_order_detail_id) itemObj.sd_order_detail_id = item.sd_order_detail_id;

            return itemObj;
          })
        };

        if (resolvedCustId) payload.s_cust_sup = resolvedCustId;
        if (suppIdNum) payload.s_supplier_id = suppIdNum;
        if (spIdNum) payload.s_sales_person = spIdNum;
        if (data.departurePort) payload.s_departure_port = data.departurePort;
        if (data.arrivalPort) payload.s_arrival_port = data.arrivalPort;
        if (data.grossWeight) payload.s_gross_weight = data.grossWeight;
        if (data.containerNo) payload.s_container_no = data.containerNo;
        if (data.comments !== undefined) payload.comments = data.comments || "";
        if (data.motherVessel) payload.s_mother_vessel = data.motherVessel;
        if (selectedMotherVesselObj?.id) {
          payload.s_mother_vessel_id = selectedMotherVesselObj.id;
          payload.forwarder = selectedMotherVesselObj.id;
        }
        if (selectedMotherVesselObj?.tracking_url) {
          payload.forwarder_url = selectedMotherVesselObj.tracking_url;
        }

        delete payload.s_code;
        delete payload.shipmentCode;

        const savedRes: any = await tradingShipmentService.saveShipment(payload);
        const createdId = savedRes?.id ?? savedRes?.data?.id ?? savedRes?.data?.data?.id;
        if (createdId && pendingAttachments.length > 0) {
          await mediaService.uploadPendingAttachments('trading_shipment', createdId, pendingAttachments);
        }
        toast.success('Trading shipment details saved successfully!');
      }
      navigate('/trading/shipment-details');
    } catch (error: any) {
      const errRes = error?.response?.data;
      let errorMsg = 'Failed to save shipment details. Please try again.';
      if (errRes?.message && typeof errRes.message === 'string') {
        errorMsg = errRes.message;
      }
      if (Array.isArray(errRes?.errors) && errRes.errors.length > 0) {
        const firstErr = errRes.errors[0];
        if (typeof firstErr === 'string') {
          errorMsg = firstErr;
        } else if (typeof firstErr === 'object') {
          const keys = Object.keys(firstErr);
          if (keys.length > 0) {
            const val = firstErr[keys[0]];
            if (Array.isArray(val) && typeof val[0] === 'string') {
              errorMsg = `${keys[0]}: ${val[0]}`;
            }
          }
        }
      }
      toast.error(errorMsg);
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onInvalid = (fieldErrors: any) => {
    const errorDetails: string[] = [];

    const traverse = (obj: any, path = '') => {
      if (!obj || typeof obj !== 'object') return;
      if (obj.message && typeof obj.message === 'string') {
        errorDetails.push(`${path || 'Field'}: ${obj.message}`);
        return;
      }
      for (const k of Object.keys(obj)) {
        traverse(obj[k], path ? `${path}.${k}` : k);
      }
    };
    traverse(fieldErrors);

    const values = getValues();
    const parseResult = shipmentSchema.safeParse(values);
    if (!parseResult.success) {
      parseResult.error.issues.forEach(e => {
        const p = e.path.join('.') || 'Form';
        const msg = `${p}: ${e.message}`;
        if (!errorDetails.includes(msg)) {
          errorDetails.push(msg);
        }
      });
    }

    console.error("Form validation errors:", {
      fieldErrors,
      errorDetails,
      values
    });

    if (errorDetails.length > 0) {
      toast.error(`Please fix: ${errorDetails.slice(0, 3).join(', ')}`);
    } else {
      toast.error('Please resolve validation errors before saving.');
    }
  };

  const watchEtd = watch('etd');
  const watchEta = watch('eta');
  const watchBlDate = watch('blDate');
  const watchInvoiceDate = watch('invoiceDate');

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const productsList = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  const selectedOrder = watch('orderNo');
  const selectedSchedule = watch('scheduleCode');

  const { data: selectedOrderDetails } = useQuery({
    queryKey: ['tradingOrderDetails', selectedOrder],
    queryFn: () => tradingOrderService.getOrderById(selectedOrder!),
    enabled: !!selectedOrder
  });

  const { data: scheduleData } = useQuery<any>({
    queryKey: ['tradingSchedules', selectedOrder],
    queryFn: async (): Promise<any> => {
      if (!selectedOrder) return [];
      try {
        const response: any = await apiClient.get('/api/tradingapp/tblscheduletrading/', {
          params: { order_id: selectedOrder }
        });
        const list = response?.data?.results || response?.results || response?.data || (Array.isArray(response) ? response : []);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (err) {
        console.warn('Direct tblscheduletrading/?order_id= failed', err);
      }
      try {
        const dropRes: any = await dropdownService.getOrderSchedulesDropdown(selectedOrder);
        const list = dropRes?.results || dropRes?.data?.results || dropRes?.data || dropRes || [];
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (err) {
        console.warn('dropdownService.getOrderSchedulesDropdown failed', err);
      }
      try {
        const agyRes: any = await apiClient.get('/api/tradingapp/tblscheduletrading/', {
          params: { order_id: selectedOrder }
        });
        const list = agyRes?.data?.results || agyRes?.results || agyRes?.data || (Array.isArray(agyRes) ? agyRes : []);
        if (Array.isArray(list) && list.length > 0) return list;
      } catch (err) {
        console.warn('tblschedule/?order_id= failed', err);
      }
      return [];
    },
    enabled: !!selectedOrder
  });

  const scheduleList = useMemo(() => {
    const rawData: any = scheduleData;
    if (!rawData) return [];
    if (Array.isArray(rawData)) return rawData;
    if (Array.isArray(rawData?.results)) return rawData.results;
    if (Array.isArray(rawData?.data?.results)) return rawData.data.results;
    if (Array.isArray(rawData?.data)) return rawData.data;
    return [];
  }, [scheduleData]);

  const scheduleOptions = useMemo(() => {
    return scheduleList.map((item: any) => {
      const code = item.sh_code || item.label || item.code || item.schedule_no || (item.value || item.id ? `SCH-${item.value || item.id}` : '-');
      const totalQty = Array.isArray(item.products)
        ? item.products.reduce((acc: number, p: any) => acc + (Number(p.sh_sheduled_quantity || p.sh_scheduled_quantity || p.quantity || 0)), 0)
        : (item.sh_sheduled_quantity || item.quantity || 0);
      const label = totalQty > 0 ? `${code} (Qty: ${totalQty})` : code;
      return {
        label: label,
        value: String(item.value !== undefined ? item.value : item.id)
      };
    });
  }, [scheduleList]);

  const selectedScheduleIds = useMemo(() => {
    if (Array.isArray(selectedSchedule)) return selectedSchedule.filter(Boolean);
    if (typeof selectedSchedule === 'string' && selectedSchedule.trim()) {
      return selectedSchedule.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return [];
  }, [selectedSchedule]);

  const { data: currentSchedulesDetail } = useQuery({
    queryKey: ['tradingSchedulesDetail', selectedScheduleIds, scheduleList],
    queryFn: async () => {
      if (!selectedScheduleIds.length) return [];
      const results = await Promise.all(
        selectedScheduleIds.map(async (schedId) => {
          try {
            const inList = scheduleList.find((s: any) =>
              String(s.id) === String(schedId) ||
              String(s.value) === String(schedId) ||
              String(s.sh_code) === String(schedId) ||
              String(s.schedule_code) === String(schedId) ||
              String(s.code) === String(schedId)
            );
            if (inList && Array.isArray(inList.products) && inList.products.length > 0) {
              return inList;
            }

            const targetId = inList?.sh_code || inList?.id || schedId;
            try {
              const res = await tradingScheduleService.getScheduleById(targetId);
              const raw = res?.data || res?.results || res?.data?.results || res;
              const fetched = Array.isArray(raw) ? raw[0] : raw;
              if (fetched && (Array.isArray(fetched.products) || Array.isArray(fetched.data?.products))) {
                return fetched.data || fetched;
              }
            } catch (e) {
              console.warn('getScheduleById failed, trying direct endpoint', e);
            }

            try {
              const directRes: any = await apiClient.get('/api/tradingapp/tblscheduletrading/', {
                params: { sh_code: targetId }
              });
              const raw = directRes?.data?.data || directRes?.data?.results || directRes?.data || directRes;
              const fetched = Array.isArray(raw) ? raw[0] : raw;
              if (fetched) return fetched;
            } catch (e) { }

            return inList || null;
          } catch (err) {
            console.error(`Failed to fetch schedule detail for ${schedId}`, err);
            return null;
          }
        })
      );
      return results.filter(Boolean);
    },
    enabled: selectedScheduleIds.length > 0
  });

  const orderMasterDetails: any[] = useMemo(() => {
    if (!selectedOrderDetails) return [];
    const order = Array.isArray(selectedOrderDetails.data)
      ? selectedOrderDetails.data[0]
      : (selectedOrderDetails.data || selectedOrderDetails.results?.[0] || selectedOrderDetails);
    return order?.agen_trad_po_idFROMTblMasterOrderTrading ||
      order?.agen_trad_po_idFROMTblMasterOrder ||
      order?.TblMasterOrderinMasterOrderDetails ||
      order?.items ||
      [];
  }, [selectedOrderDetails]);

  // Sync order currency from selected order
  useEffect(() => {
    if (selectedOrderDetails) {
      const order = Array.isArray(selectedOrderDetails.data)
        ? selectedOrderDetails.data[0]
        : (selectedOrderDetails.data || selectedOrderDetails.results?.[0] || selectedOrderDetails);
      if (order) {
        const curr = order.so_cus_currency || order.so_currency || order.currency_id || order.currency || '';
        if (curr) setOrderCurrency(curr);
      }
    } else if (selectedOrder && ordersList.length > 0) {
      const found = ordersList.find((o: any) => String(o.id) === String(selectedOrder));
      if (found) {
        const curr = found.so_cus_currency || found.so_currency || found.currency_id || found.currency || '';
        if (curr) setOrderCurrency(curr);
      }
    } else if (!selectedOrder) {
      setOrderCurrency('');
    }
  }, [selectedOrderDetails, selectedOrder, ordersList]);

  const getOrderPriceForProduct = (productIdOrCode: any, currentOrderDetails: any[] = orderMasterDetails) => {
    if (!productIdOrCode || !currentOrderDetails || currentOrderDetails.length === 0) return 0;
    const target = String(productIdOrCode).trim().toLowerCase();
    const matched = currentOrderDetails.find((d: any) => {
      const pObj = d.product_id;
      const pId = pObj && typeof pObj === 'object' ? String(pObj.id) : String(pObj || '');
      const pCode = pObj && typeof pObj === 'object' ? String(pObj.p_code || '').toLowerCase() : '';
      const pArt = pObj && typeof pObj === 'object' ? String(pObj.p_article_no || '').toLowerCase() : (d.pc_catalogue_code ? String(d.pc_catalogue_code).toLowerCase() : '');
      const pName = pObj && typeof pObj === 'object' ? String(pObj.p_name || '').toLowerCase() : (d.order_description ? String(d.order_description).toLowerCase() : '');

      return pId.toLowerCase() === target ||
        (pCode && pCode === target) ||
        (pArt && pArt === target) ||
        (pName && pName === target);
    });

    if (matched) {
      const p = parseFloat(matched.price || matched.customer_price || matched.selling_price || matched.sd_customer_price || matched.od_rate || '0');
      return isNaN(p) ? 0 : p;
    }
    return 0;
  };

  const prevOrderRef = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    if (selectedOrder && selectedOrderDetails) {
      const initialOrderId = isEdit ? String(initialValuesRef.current?.s_order_id?.id || initialValuesRef.current?.s_order_id || initialValuesRef.current?.s_order_code?.id || initialValuesRef.current?.s_order_code || initialValuesRef.current?.s_trading_order_id?.id || initialValuesRef.current?.s_trading_order_id) : null;

      if (isEdit && String(selectedOrder) === initialOrderId && prevOrderRef.current !== String(selectedOrder)) {
        prevOrderRef.current = String(selectedOrder);
        return;
      }

      if (String(selectedOrder) === prevOrderRef.current) {
        return;
      }

      if (prevOrderRef.current && prevOrderRef.current !== String(selectedOrder)) {
        setValue('scheduleCode', []);
      }

      prevOrderRef.current = String(selectedOrder);

      const order = Array.isArray(selectedOrderDetails.data)
        ? selectedOrderDetails.data[0]
        : (selectedOrderDetails.data || selectedOrderDetails.results?.[0] || selectedOrderDetails);

      if (order) {
        const custId = order.so_cutomer_id?.id || order.so_cutomer_id;
        if (custId) setValue('customerId', custId);
        const customerName = order.so_cutomer_id?.com_displayname || order.so_cutomer_id?.name || order.so_cutomer_id?.com_name || order.customer_name || '';
        setValue('customerName', customerName);

        const supplierId = order.so_supplier_id?.id || order.so_supplier_id;
        if (supplierId) {
          setValue('supplierName', String(supplierId));
        }

        const salesPersonId = order.so_sales_person_id?.id || order.so_sales_person_id;
        if (salesPersonId) {
          setValue('salesPersonName', String(salesPersonId));
        }

        if (order.so_shipping_port || order.so_loading_port) {
          setValue('departurePort', order.so_shipping_port || order.so_loading_port);
        }
        if (order.so_discharge_port || order.so_destination_port) {
          setValue('arrivalPort', order.so_discharge_port || order.so_destination_port);
        }
      }
    } else if (!selectedOrder) {
      setValue('scheduleCode', []);
      setValue('customerName', '');
      setValue('customerId', '');
      setValue('supplierName', '');
      setValue('salesPersonName', '');
      if (!isEdit) setValue('items', []);
    }
  }, [selectedOrder, selectedOrderDetails, setValue, isEdit, selectedScheduleIds.length, productsList]);

  const prevScheduleKeyRef = React.useRef<string | undefined>(undefined);

  React.useEffect(() => {
    if (isEdit) return; // In edit mode, shipment items are loaded from existing shipment data

    if (!selectedScheduleIds.length) {
      setValue('items', []);
      setValue('invoiceAmount', 0);
      prevScheduleKeyRef.current = '';
      return;
    }

    if (!currentSchedulesDetail || currentSchedulesDetail.length === 0) {
      return; // Still waiting for currentSchedulesDetail to load
    }

    const currentKey = selectedScheduleIds.slice().sort().join(',');
    if (currentKey === prevScheduleKeyRef.current) {
      return; // Already mapped this selection
    }

    const processMultipleSchedules = async () => {
      let order = Array.isArray(selectedOrderDetails?.data)
        ? selectedOrderDetails.data[0]
        : (selectedOrderDetails?.data?.results ? selectedOrderDetails.data.results[0] : (selectedOrderDetails?.data || selectedOrderDetails?.results?.[0] || selectedOrderDetails));

      const firstSched = currentSchedulesDetail[0];
      const schedObj = firstSched?.data || firstSched;
      const orderIdVal = typeof schedObj?.sh_order_id === 'object' ? schedObj?.sh_order_id?.id : schedObj?.sh_order_id;

      if ((!order || (orderIdVal && String(order.id) !== String(orderIdVal))) && (orderIdVal || selectedOrder)) {
        try {
          const res = await tradingOrderService.getOrderById(orderIdVal || selectedOrder);
          order = Array.isArray(res?.data) ? res.data[0] : (res?.data?.results ? res.data.results[0] : (res?.data || res?.results?.[0] || res));
        } catch (err) {
          console.error("Failed to fetch order for schedule", err);
        }
      }

      if (order) {
        const custId = order.so_cutomer_id?.id || order.so_cutomer_id;
        if (custId) setValue('customerId', custId);
        const customerName = order.so_cutomer_id?.com_displayname || order.so_cutomer_id?.name || order.so_cutomer_id?.com_name || order.customer_name || '';
        if (customerName) setValue('customerName', customerName);

        const supplierId = order.so_supplier_id?.id || order.so_supplier_id;
        if (supplierId) setValue('supplierName', String(supplierId));

        const salesPersonId = order.so_sales_person_id?.id || order.so_sales_person_id;
        if (salesPersonId) setValue('salesPersonName', String(salesPersonId));

        if (order.so_shipping_port || order.so_loading_port) {
          setValue('departurePort', order.so_shipping_port || order.so_loading_port);
        }
        if (order.so_discharge_port || order.so_destination_port) {
          setValue('arrivalPort', order.so_discharge_port || order.so_destination_port);
        }

        const ordCurr = order.so_cus_currency || order.so_currency || order.currency_id || order.currency || '';
        if (ordCurr) setOrderCurrency(ordCurr);
      }

      const activeOrderItems = order?.agen_trad_po_idFROMTblMasterOrderTrading ||
        order?.agen_trad_po_idFROMTblMasterOrder ||
        order?.TblMasterOrderinMasterOrderDetails ||
        order?.items ||
        orderMasterDetails;

      let grandTotal = 0;
      const mappedItems: any[] = [];

      currentSchedulesDetail.forEach((rawSchedItem: any) => {
        const rawSched = rawSchedItem?.data || rawSchedItem;
        const scheduleNo = rawSched.sh_code || rawSched.schedule_code || rawSched.code || (rawSched.id ? `SCH-${rawSched.id}` : '');
        const scheduleDbId = rawSched.id;

        const schedProducts = Array.isArray(rawSched.products) && rawSched.products.length > 0
          ? rawSched.products
          : (Array.isArray(rawSched.TblScheduleTradinginScheduleDetails) && rawSched.TblScheduleTradinginScheduleDetails.length > 0
            ? rawSched.TblScheduleTradinginScheduleDetails
            : (Array.isArray(rawSched.TblScheduleDetails) && rawSched.TblScheduleDetails.length > 0
              ? rawSched.TblScheduleDetails
              : (Array.isArray(rawSched.items) && rawSched.items.length > 0
                ? rawSched.items
                : [rawSched])));

        schedProducts.forEach((pItem: any) => {
          const pObj = (typeof pItem.product_id === 'object' && pItem.product_id !== null)
            ? pItem.product_id
            : ((typeof rawSched.sh_product_id === 'object' && rawSched.sh_product_id !== null)
              ? rawSched.sh_product_id
              : null);

          const targetProdId = pObj?.id || pItem.product_id || rawSched.sh_product_id || pItem.id;
          const targetDetailId = pItem.sh_order_detail_id || pItem.order_detail_id || rawSched.sh_order_detail_id;

          // Find matching item in order for customer price and specs
          let orderItem = targetDetailId ? activeOrderItems.find((i: any) => String(i.id) === String(targetDetailId)) : null;
          if (!orderItem && targetProdId) {
            orderItem = activeOrderItems.find((i: any) => {
              const itemPId = typeof i.product_id === 'object' ? i.product_id?.id : (i.product_id || i.od_product_id);
              return String(itemPId) === String(targetProdId);
            });
          }
          if (!orderItem && (pItem.product_article_no || pItem.product_code || pObj?.p_article_no || pObj?.p_code)) {
            const artTarget = String(pItem.product_article_no || pItem.product_code || pObj?.p_article_no || pObj?.p_code).toLowerCase();
            orderItem = activeOrderItems.find((i: any) => {
              const art = String(i.article_no || i.p_article_no || (typeof i.product_id === 'object' ? (i.product_id?.p_article_no || i.product_id?.p_code) : '')).toLowerCase();
              return art && art === artTarget;
            });
          }
          if (!orderItem && (pItem.product_name || pObj?.p_name || pObj?.name)) {
            const nameTarget = String(pItem.product_name || pObj?.p_name || pObj?.name).trim().toLowerCase();
            orderItem = activeOrderItems.find((i: any) => {
              const n = String(i.order_description || (typeof i.product_id === 'object' ? i.product_id?.p_name : '')).trim().toLowerCase();
              return n && n === nameTarget;
            });
          }

          const resolvedProduct = productsList.find((p: any) => String(p.id) === String(targetProdId));

          const pName = pItem.product_name || pObj?.p_name || pObj?.name || resolvedProduct?.p_name || resolvedProduct?.name || orderItem?.order_description || (targetProdId ? `Product #${targetProdId}` : 'Product');
          const articleNo = pItem.product_article_no || pItem.product_code || pObj?.p_article_no || pObj?.p_code || resolvedProduct?.p_article_no || resolvedProduct?.p_code || (orderItem?.article_no || orderItem?.p_article_no || '');
          const designNo = pObj?.p_design_no || pObj?.design_no || resolvedProduct?.p_design_no || orderItem?.design_detail || '';

          // Customer price: strictly depends on selected order!
          let customerPrice = 0;
          if (orderItem) {
            const p = parseFloat(orderItem.price || orderItem.customer_price || orderItem.selling_price || orderItem.od_rate || '0');
            if (!isNaN(p) && p > 0) customerPrice = p;
          }
          if (customerPrice <= 0 && targetProdId) {
            customerPrice = getOrderPriceForProduct(targetProdId, activeOrderItems);
          }
          if (customerPrice <= 0 && articleNo) {
            customerPrice = getOrderPriceForProduct(articleNo, activeOrderItems);
          }
          if (customerPrice <= 0 && pName) {
            customerPrice = getOrderPriceForProduct(pName, activeOrderItems);
          }
          if (customerPrice <= 0) {
            customerPrice = parseFloat(pItem.customer_price || pItem.price || resolvedProduct?.p_price || '0') || 0;
          }

          const scheduledQty = Number(pItem.sh_sheduled_quantity ?? pItem.sh_scheduled_quantity ?? pItem.quantity ?? pItem.sh_order_quantity ?? rawSched.sh_sheduled_quantity ?? rawSched.sh_scheduled_quantity ?? orderItem?.quantity ?? 0);
          const shipmentQty = scheduledQty > 0 ? scheduledQty : 1;
          const totalVal = Number((customerPrice * shipmentQty).toFixed(2));
          grandTotal += totalVal;

          let dynamicSpecs: any[] = [];
          let specRaw: any[] = [];
          if (orderItem) {
            if (orderItem.qs_standard && typeof orderItem.qs_standard === 'object' && !Array.isArray(orderItem.qs_standard)) {
              if (orderItem.qs_standard.qs_standard) {
                try { specRaw = JSON.parse(orderItem.qs_standard.qs_standard); } catch (e) { }
              }
            } else if (orderItem && Array.isArray(orderItem.qs_standard)) {
              const std = orderItem.qs_standard.find((qs: any) => qs.standard_type === 'Customer' || qs.standard_type === 'Supplier');
              if (std && std.qs_standard) {
                try { specRaw = JSON.parse(std.qs_standard); } catch (e) { }
              }
            } else if (orderItem.specification) {
              specRaw = Array.isArray(orderItem.specification) ? orderItem.specification : [];
            }
            if (specRaw && Array.isArray(specRaw)) {
              dynamicSpecs = specRaw.map((os: any) => ({
                name: os.name || os.parameter || os.parameter_name || '',
                customerSpec: os.customerSpec || os.customer_spec || os.value || os.standard || '',
                supplierSpec: os.supplierSpec || os.supplier_spec || ''
              })).filter((s: any) => s.name.trim() !== '');
            }
          }

          mappedItems.push({
            scheduleNo: scheduleNo,
            articleNo: articleNo,
            productName: pName,
            customerPrice: customerPrice,
            scheduledQty: scheduledQty,
            shipmentQty: shipmentQty,
            total: totalVal,
            designNo: designNo,
            remarks: pItem.remarks || rawSched.sh_remarks || orderItem?.remarks || '',
            specification: dynamicSpecs,
            sd_type: 2,
            sd_schedule_id: scheduleDbId || pItem.id || rawSched.id,
            sd_order_detail_id: targetDetailId || orderItem?.id,
            sd_product_id: targetProdId,
          });
        });
      });

      if (mappedItems.length > 0) {
        setValue('items', mappedItems, { shouldValidate: true, shouldDirty: true });
        if (grandTotal > 0) {
          setValue('invoiceAmount', grandTotal, { shouldValidate: true, shouldDirty: true });
        }
      } else if (!isEdit) {
        setValue('items', []);
        setValue('invoiceAmount', 0);
      }

      prevScheduleKeyRef.current = currentKey;
    };

    processMultipleSchedules();
  }, [selectedScheduleIds, currentSchedulesDetail, selectedOrderDetails, orderMasterDetails, productsList, setValue, isEdit]);

  if ((isEdit && isLoadingShipment) || isMappingItems) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50/30">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-medium text-slate-500">Loading shipment details...</p>
        </div>
      </div>
    );
  }

  const getSpecsButton = (index: number) => {
    const itemSpecs = watch(`items.${index}.specification`) || [];
    const totalCount = itemSpecs.length;
    const filledCount = itemSpecs.filter((s: any) => String(s.supplierSpec || '').trim() !== '').length;
    const isComplete = totalCount > 0 && filledCount === totalCount;
    const hasProd = !!watch(`items.${index}.productName`);

    if (!hasProd) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          className="h-8 px-2 text-xs text-slate-400 border-slate-200 bg-slate-50 cursor-not-allowed w-full justify-center"
        >
          <Settings className="h-3.5 w-3.5 mr-1 text-slate-400" />
          Specs
        </Button>
      );
    }

    if (totalCount === 0) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 text-xs font-semibold text-slate-600 border-slate-200 hover:bg-slate-50 w-full justify-center"
          onClick={() => {
            setActiveSpecIndex(index);
            setSpecModalOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Specs
        </Button>
      );
    }

    if (isComplete) {
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2 text-xs font-semibold text-emerald-700 border-emerald-300 bg-emerald-50 hover:bg-emerald-100 w-full justify-center"
          onClick={() => {
            setActiveSpecIndex(index);
            setSpecModalOpen(true);
          }}
        >
          <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
          Specs ({filledCount})
        </Button>
      );
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 px-2 text-xs font-semibold text-amber-700 border-amber-300 bg-amber-50 hover:bg-amber-100 w-full justify-center"
        onClick={() => {
          setActiveSpecIndex(index);
          setSpecModalOpen(true);
        }}
      >
        <AlertCircle className="h-3.5 w-3.5 mr-1 text-amber-600" />
        Specs * ({filledCount}/{totalCount})
      </Button>
    );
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
              <BreadcrumbItem><BreadcrumbLink href="/trading/shipment-details">Shipment Details</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Shipment Details' : 'Create Shipment Details'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Save className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Shipment Details' : 'Create Shipment Details'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/trading/shipment-details')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit, onInvalid)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Shipment Details
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4 text-left">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
            <CardHeader className="py-2.5 border-b border-slate-100 px-4">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <Info className="h-5 w-5 text-indigo-600" /> General Info
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-3">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Shipment Code</Label>
                    <Input
                      {...register('shipmentCode')}
                      readOnly
                      placeholder={isEdit ? "Shipment Code" : "Auto-generated by backend"}
                      className="h-9 bg-slate-50/80 border-slate-200 text-sm text-slate-500 shadow-none cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Order Type <span className="text-red-500">*</span></Label>
                    <CustomSearchSelect
                      value={watch('orderType') || ""}
                      onChange={(v) => setValue('orderType' as any, v)}
                      placeholder="Select Order Type"
                      options={[{ label: 'Trading (One-One)', value: 'Trading (One-One)' }]}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Trading Order No <span className="text-red-500">*</span></Label>
                    <CustomSearchSelect
                      value={watch('orderNo') || ""}
                      onChange={(v) => {
                        setValue('orderNo' as any, v, { shouldValidate: true });
                        setValue('scheduleCode' as any, []);
                        if (!v) {
                          setValue('customerName', '');
                          setValue('customerId', '');
                          setValue('supplierName', '');
                          setValue('salesPersonName', '');
                        }
                      }}
                      placeholder="Select Order"
                      options={orderOptions}
                    />
                    {errors.orderNo && (
                      <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.orderNo.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Supplier <span className="text-red-500">*</span></Label>
                    <CustomSearchSelect
                      value={watch('supplierName') || ""}
                      onChange={(v) => setValue('supplierName' as any, v, { shouldValidate: true })}
                      placeholder={selectedOrder ? "Supplier" : "Select Trading order no first"}
                      disabled={!selectedOrder}
                      options={supplierOptions}
                    />
                    {errors.supplierName && (
                      <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.supplierName.message}</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Customer</Label>
                    <Input
                      {...register('customerName')}
                      readOnly
                      disabled={!selectedOrder}
                      className={cn(
                        "h-9 border-slate-200 text-sm shadow-none cursor-not-allowed",
                        !selectedOrder ? "bg-slate-100 text-slate-400 opacity-60" : "bg-slate-50/80 text-slate-500"
                      )}
                      placeholder={selectedOrder ? "Auto-populated from order" : "Select Trading order no first"}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Schedule Code <span className="text-red-500">*</span></Label>
                    <CustomMultiSearchSelect
                      value={Array.isArray(watch('scheduleCode')) ? (watch('scheduleCode') as any) : (watch('scheduleCode') ? [String(watch('scheduleCode'))] : [])}
                      onChange={(vals: string[]) => setValue('scheduleCode' as any, vals, { shouldValidate: true })}
                      placeholder={selectedOrder ? "Select Schedules" : "Select Trading order no first"}
                      disabled={!selectedOrder}
                      options={scheduleOptions}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Sales Person <span className="text-red-500">*</span></Label>
                    <CustomSearchSelect
                      value={watch('salesPersonName') || ""}
                      onChange={(v) => setValue('salesPersonName' as any, v)}
                      placeholder={selectedOrder ? "Sales Person" : "Select Trading order no first"}
                      disabled={!selectedOrder}
                      options={spOptions}
                    />
                  </div>
                  {/* Empty space to align with next fields if needed, or we can move something here */}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
            <CardHeader className="py-2.5 border-b border-slate-100 px-4">
              <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
                <Ship className="h-5 w-5 text-indigo-600" /> Vessel & Schedule
              </CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-3">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">ETD <span className="text-red-500">*</span></Label>
                    <Popover>
                      <PopoverTrigger render={
                        <Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none">
                          {watchEtd ? format(watchEtd, "dd/MM/yyyy") : "ETD Date"}
                          <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                        </Button>
                      } />
                      <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={watchEtd} onSelect={(d) => d && setValue('etd', d)} /></PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">ETA <span className="text-red-500">*</span></Label>
                    <Popover>
                      <PopoverTrigger render={
                        <Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none">
                          {watchEta ? format(watchEta, "dd/MM/yyyy") : "ETA Date"}
                          <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                        </Button>
                      } />
                      <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={watchEta} onSelect={(d) => d && setValue('eta', d)} /></PopoverContent>
                    </Popover>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Departure Port</Label>
                    <Input {...register('departurePort')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Departure Port" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Arrival Port</Label>
                    <Input {...register('arrivalPort')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Arrival Port" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-[13px] font-semibold text-slate-700">Booking / BL Info</Label>
                    <Input {...register('bookingNo')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Booking No" />
                  </div>
                  <div className="space-y-1.5 text-left">
                    <Label className="text-[13px] font-semibold text-slate-700">Mother Vessel</Label>
                    <CustomSearchSelect
                      options={motherVesselOptions}
                      value={watch('motherVessel') || ''}
                      onChange={(val) => {
                        setValue('motherVessel', val, { shouldValidate: true });
                        const match = motherVesselOptions.find((o: any) => o.value === val || String(o.id) === String(val));
                        setSelectedMotherVesselObj(match || null);
                      }}
                      placeholder={isLoadingMotherVessels ? "Loading vessels..." : "Select Mother Vessel..."}
                      allowCustom={true}
                    />
                    {errors.motherVessel && (
                      <p className="text-[11px] text-red-500 mt-0.5">{errors.motherVessel.message}</p>
                    )}
                  </div>
                </div>

              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <FileText className="h-5 w-5 text-indigo-600" /> BL & Commercial Invoice Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-4">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Bill of Lading No <span className="text-red-500">*</span></Label>
                <Input
                  {...register('blNo')}
                  className={cn(
                    "h-9 bg-white border-slate-200 text-sm shadow-none font-semibold uppercase",
                    errors.blNo && "border-red-500 focus-visible:ring-red-500"
                  )}
                  placeholder="BL-XXXXXX"
                />
                {errors.blNo && (
                  <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.blNo.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">BL Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none">
                      {watchBlDate ? format(watchBlDate, "dd/MM/yyyy") : "BL Date"}
                      <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={watchBlDate} onSelect={(d) => d && setValue('blDate', d)} /></PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Invoice No <span className="text-red-500">*</span></Label>
                <Input
                  {...register('invoiceNo')}
                  className={cn(
                    "h-9 bg-white border-slate-200 text-sm shadow-none font-semibold uppercase",
                    errors.invoiceNo && "border-red-500 focus-visible:ring-red-500"
                  )}
                  placeholder="INV-XXXXXX"
                />
                {errors.invoiceNo && (
                  <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.invoiceNo.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Invoice Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={
                    <Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none">
                      {watchInvoiceDate ? format(watchInvoiceDate, "dd/MM/yyyy") : "Invoice Date"}
                      <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                    </Button>
                  } />
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={watchInvoiceDate} onSelect={(d) => d && setValue('invoiceDate', d)} /></PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Invoice Amount <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-400 font-bold text-sm">{currencySymbol}</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    onKeyDown={(e) => {
                      if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                        e.preventDefault();
                      }
                    }}
                    onPaste={(e) => {
                      const pasteData = e.clipboardData.getData('text');
                      if (pasteData.includes('-')) {
                        e.preventDefault();
                      }
                    }}
                    {...register('invoiceAmount', {
                      valueAsNumber: true,
                      min: { value: 0, message: 'Invoice amount cannot be negative' }
                    })}
                    className={cn(
                      "h-9 bg-white border-slate-200 pl-8 font-bold text-sm text-emerald-600 shadow-none",
                      errors.invoiceAmount && "border-red-500 focus-visible:ring-red-500"
                    )}
                    placeholder="0.00"
                  />
                </div>
                {errors.invoiceAmount && (
                  <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.invoiceAmount.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Container No</Label>
                <Input {...register('containerNo')} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="MSKU 123456-7" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Gross Weight <span className="text-red-500">*</span></Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  onKeyDown={(e) => {
                    if (e.key === '-' || e.key === 'e' || e.key === 'E' || e.key === '+') {
                      e.preventDefault();
                    }
                  }}
                  {...register('grossWeight')}
                  className={cn("h-9 bg-white border-slate-200 text-sm shadow-none", errors.grossWeight && "border-red-500")}
                  placeholder="0.000"
                />
                {errors.grossWeight && (
                  <p className="text-[11px] font-medium text-red-500 mt-0.5">{errors.grossWeight.message as string}</p>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label className="text-[13px] font-semibold text-slate-700">Comments</Label>
                <textarea
                  {...register('comments')}
                  rows={2}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-none focus:outline-none focus:ring-2 focus:ring-slate-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-100"
                  placeholder="Enter comments to show on shipment documents..."
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card mt-4">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5 text-indigo-600" /> Shipment Details
            </CardTitle>
            {/* <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 h-8 text-white hover:text-white px-3 shadow-sm text-xs"
              onClick={() => append({ scheduleNo: '', articleNo: '', productName: '', specification: [], customerPrice: 0, scheduledQty: 0, shipmentQty: 1, total: 0, designNo: '', remarks: '' })}
              style={{ backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Line
            </Button> */}
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs bg-slate-50/20 rounded-xl border border-slate-200 dark:border-slate-800">
                  {selectedScheduleIds.length === 0
                    ? "No schedules selected. Please select schedule(s) from the dropdown above to load products."
                    : "No products found for the selected schedule(s)."}
                </div>
              ) : (
                fields.map((field, index) => {
                  const sPrice = parseFloat(watch(`items.${index}.customerPrice`) as any) || 0;
                  const sQty = parseFloat(watch(`items.${index}.shipmentQty`) as any) || 0;
                  const itemTotal = Number((sPrice * sQty).toFixed(2));

                  return (
                    <div
                      key={field.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                            S.No. {index + 1}
                          </span>
                          <span className="text-xs font-bold text-primary font-mono" style={{ color: primaryColor }}>
                            Total: {currencySymbol ? `${currencySymbol} ` : ''}{itemTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {getSpecsButton(index)}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(index)}
                            disabled={fields.length === 1}
                            className={cn(
                              "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                              fields.length <= 1 && "invisible"
                            )}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Product Name */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                          Product Name
                        </label>
                        <Input
                          {...register(`items.${index}.productName`)}
                          readOnly
                          className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none w-full text-slate-500 cursor-not-allowed pointer-events-none"
                          placeholder="Product Name"
                        />
                      </div>

                      {/* Schedule No & Article No */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Schedule No.</label>
                          <Input
                            {...register(`items.${index}.scheduleNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Schedule No"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Article No.</label>
                          <Input
                            {...register(`items.${index}.articleNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Article No"
                          />
                        </div>
                      </div>

                      {/* Customer Price, Scheduled Qty, Shipment Qty */}
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            Cust Price {currencySymbol ? `(${currencySymbol})` : ''}
                          </label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            readOnly
                            {...register(`items.${index}.customerPrice`, { valueAsNumber: true })}
                            className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-2 text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="0.00"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Sched Qty</label>
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            readOnly
                            {...register(`items.${index}.scheduledQty`, { valueAsNumber: true })}
                            className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-2 text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="0"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            Ship Qty <span className="text-red-500">*</span>
                          </label>
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            max={Number(watch(`items.${index}.scheduledQty`) ?? 0) > 0 ? Number(watch(`items.${index}.scheduledQty`)) : undefined}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                                e.preventDefault();
                              }
                            }}
                            onPaste={(e) => {
                              const pasteData = e.clipboardData.getData('text');
                              if (pasteData.includes('-')) {
                                e.preventDefault();
                              }
                            }}
                            {...register(`items.${index}.shipmentQty`, {
                              valueAsNumber: true,
                              min: { value: 0, message: 'Shipment Qty cannot be negative' },
                              onChange: (e) => {
                                const raw = parseFloat(e.target.value);
                                const val = isNaN(raw) ? 0 : Math.max(0, raw);
                                const schedQty = Number(watch(`items.${index}.scheduledQty`) ?? 0);
                                if (schedQty > 0 && val > schedQty) {
                                  toast.error(`Shipment Qty cannot exceed Scheduled Qty (${schedQty})`);
                                  setValue(`items.${index}.shipmentQty`, schedQty, { shouldValidate: true });
                                  const cPrice = Math.max(0, parseFloat(watch(`items.${index}.customerPrice`) as any) || 0);
                                  setValue(`items.${index}.total`, Number((schedQty * cPrice).toFixed(2)));
                                } else {
                                  setValue(`items.${index}.shipmentQty`, val, { shouldValidate: true });
                                  const cPrice = Math.max(0, parseFloat(watch(`items.${index}.customerPrice`) as any) || 0);
                                  setValue(`items.${index}.total`, Number((val * cPrice).toFixed(2)));
                                }
                              }
                            })}
                            className={cn(
                              "h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-2",
                              errors.items?.[index]?.shipmentQty && "border-red-500 focus-visible:ring-red-500"
                            )}
                            placeholder="1"
                          />
                          {errors.items?.[index]?.shipmentQty && (
                            <p className="text-[10px] text-red-500 text-right mt-0.5">{errors.items[index]?.shipmentQty?.message}</p>
                          )}
                        </div>
                      </div>

                      {/* Design No & Remarks */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Design No</label>
                          <Input
                            {...register(`items.${index}.designNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Design No"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                          <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1620px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-12 px-4 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">S.No.</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Schedule No.</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Article No.</TableHead>
                    <TableHead className="w-48 px-4 py-3 text-xs font-semibold text-slate-600">Product Name <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 text-center px-4 py-3 text-xs font-semibold text-slate-600">Specification</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-4">Customer Price {currencySymbol ? `(${currencySymbol})` : ''}</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-4">Scheduled Qty</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-4">Shipment Qty <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-xs font-semibold text-slate-600 pr-4">Total {currencySymbol ? `(${currencySymbol})` : ''}</TableHead>
                    <TableHead className="w-32 px-4 py-3 text-xs font-semibold text-slate-600">Design No</TableHead>
                    <TableHead className="w-48 px-4 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} className="h-32 text-center text-slate-400 text-sm bg-slate-50/20">
                        {selectedScheduleIds.length === 0
                          ? "No schedules selected. Please select schedule(s) from the dropdown above to load products."
                          : "No products found for the selected schedule(s)."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    fields.map((field, index) => (
                      <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                        <TableCell className="px-4 py-3 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50">{index + 1}</TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.scheduleNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Schedule No"
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.articleNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Article No"
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.productName`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none min-w-[150px] text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Product Name"
                          />
                        </TableCell>
                        <TableCell className="text-center p-3">
                          {getSpecsButton(index)}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            readOnly
                            {...register(`items.${index}.customerPrice`, { valueAsNumber: true })}
                            className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-4 text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="0.00"
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            readOnly
                            {...register(`items.${index}.scheduledQty`, { valueAsNumber: true })}
                            className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-4 text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            max={Number(watch(`items.${index}.scheduledQty`) ?? 0) > 0 ? Number(watch(`items.${index}.scheduledQty`)) : undefined}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                                e.preventDefault();
                              }
                            }}
                            onPaste={(e) => {
                              const pasteData = e.clipboardData.getData('text');
                              if (pasteData.includes('-')) {
                                e.preventDefault();
                              }
                            }}
                            {...register(`items.${index}.shipmentQty`, {
                              valueAsNumber: true,
                              min: { value: 0, message: 'Shipment Qty cannot be negative' },
                              onChange: (e) => {
                                const raw = parseFloat(e.target.value);
                                const val = isNaN(raw) ? 0 : Math.max(0, raw);
                                const schedQty = Number(watch(`items.${index}.scheduledQty`) ?? 0);
                                if (schedQty > 0 && val > schedQty) {
                                  toast.error(`Shipment Qty cannot exceed Scheduled Qty (${schedQty})`);
                                  setValue(`items.${index}.shipmentQty`, schedQty, { shouldValidate: true });
                                  const cPrice = Math.max(0, parseFloat(watch(`items.${index}.customerPrice`) as any) || 0);
                                  setValue(`items.${index}.total`, Number((schedQty * cPrice).toFixed(2)));
                                } else {
                                  setValue(`items.${index}.shipmentQty`, val, { shouldValidate: true });
                                  const cPrice = Math.max(0, parseFloat(watch(`items.${index}.customerPrice`) as any) || 0);
                                  setValue(`items.${index}.total`, Number((val * cPrice).toFixed(2)));
                                }
                              }
                            })}
                            className={cn(
                              "h-9 text-right bg-white border-slate-200 text-sm shadow-none font-medium pr-4",
                              errors.items?.[index]?.shipmentQty && "border-red-500 focus-visible:ring-red-500"
                            )}
                            placeholder="1"
                          />
                          {errors.items?.[index]?.shipmentQty && (
                            <p className="text-[10px] text-red-500 text-right mt-0.5">{errors.items[index]?.shipmentQty?.message}</p>
                          )}
                        </TableCell>
                        <TableCell className="p-3"><Input type="number" step="0.01" min="0" {...register(`items.${index}.total`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-4 pointer-events-none text-slate-500 cursor-not-allowed" placeholder="0.00" readOnly /></TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.designNo`)}
                            readOnly
                            className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-500 cursor-not-allowed pointer-events-none"
                            placeholder="Design No"
                          />
                        </TableCell>
                        <TableCell className="p-3"><Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" /></TableCell>
                        <TableCell className="text-center p-3">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(index)}
                            disabled={fields.length === 1}
                            className={cn(
                              "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                              fields.length <= 1 && "invisible"
                            )}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    )))}
                </TableBody>
              </Table>
            </div>

            {/* Table Footer */}
            <div className="bg-slate-50/40 py-3.5 px-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center text-indigo-600 text-xs font-semibold">
                <Info className="h-4 w-4 mr-2" />
                Note: Fields marked with <span className="text-red-500 mx-1">*</span> are mandatory
              </div>
              <div className="flex items-center gap-8 mt-2 sm:mt-0">
                <div className="text-[13px] font-bold text-slate-800">
                  Total Items: {watch('items')?.length || 0}
                </div>
                <div className="text-[13px] font-bold text-slate-800 flex items-center gap-2">
                  Grand Total:
                  <span className="text-base font-black text-indigo-700">
                    {currencySymbol} {formatAmount((watch('items') || []).reduce((sum: number, it: any) => sum + (Number(it.total) || 0), 0))}
                  </span>
                </div>
              </div>
            </div>

          </CardContent>
        </Card>

        <EntityAttachments
          entityType="trading_shipment"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Shipment Attachments"
        />
      </form>

      {/* Supplier Specification Dialog */}
      <Dialog open={specModalOpen} onOpenChange={setSpecModalOpen}>
        <DialogContent className="max-w-4xl bg-white border-0 p-0 shadow-2xl rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white text-indigo-600 rounded-lg flex items-center justify-center border border-slate-200 shadow-sm">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-800 leading-tight flex items-center flex-wrap gap-2">
                  Supplier Specifications
                  <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Compulsory *
                  </span>
                  {activeSpecIndex !== null && (
                    <div className="flex items-center gap-1.5">
                      {watch(`items.${activeSpecIndex}.scheduleNo`) && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-100 uppercase tracking-wider">
                          Sch: {watch(`items.${activeSpecIndex}.scheduleNo`)}
                        </span>
                      )}
                      {watch(`items.${activeSpecIndex}.articleNo`) && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 uppercase tracking-wider">
                          Art: {watch(`items.${activeSpecIndex}.articleNo`)}
                        </span>
                      )}
                    </div>
                  )}
                </h2>
                <p className="text-[13px] font-medium text-slate-500 mt-0.5">
                  {activeSpecIndex !== null && watch(`items.${activeSpecIndex}.productName`)
                    ? <span className="text-indigo-600 font-semibold">{watch(`items.${activeSpecIndex}.productName`)}</span>
                    : 'Enter the actual supplier technical details for this product'}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={addParameter}
              variant="outline"
              className="bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 shadow-sm h-9 px-4 rounded-lg text-[13px]"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Parameter
            </Button>
          </div>

          <div className="p-6 overflow-y-auto max-h-[65vh] custom-scrollbar space-y-4">
            <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-lg text-xs text-amber-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900">Supplier specifications are compulsory at shipment stage.</p>
                <p className="text-amber-700 mt-0.5">Customer specifications from the order are shown for reference. Enter the actual supplier specification for every parameter before saving the shipment.</p>
              </div>
            </div>

            {activeSpecIndex !== null && (
              activeParameters.length === 0 ? (
                <div className="py-12 px-4 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <Settings className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No specifications defined for this product</h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 mb-4 leading-relaxed">
                    Click below to add a specification parameter and provide the required supplier specifications.
                  </p>
                  <Button
                    type="button"
                    onClick={addParameter}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold h-9 px-4 rounded-lg shadow-sm"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Add Parameter
                  </Button>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead className="w-[220px] font-semibold text-slate-700">Parameter Name</TableHead>
                        <TableHead className="w-[260px] font-semibold text-slate-700">Customer Spec (Order Reference)</TableHead>
                        <TableHead className="font-semibold text-slate-700">Supplier Spec (Actual) <span className="text-red-500">*</span></TableHead>
                        <TableHead className="w-24 text-center font-semibold text-slate-700">Status</TableHead>
                        <TableHead className="w-16 text-center font-semibold text-slate-700">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeParameters.map((field: any, idx: number) => {
                        const custSpec = field.customerSpec || '';
                        const suppSpec = watch(`items.${activeSpecIndex}.specification.${idx}.supplierSpec`) || '';
                        const isMissing = !suppSpec || String(suppSpec).trim() === '';
                        const isVerified = (custSpec && suppSpec) ? (custSpec.trim().toLowerCase() === suppSpec.trim().toLowerCase()) : false;

                        return (
                          <TableRow key={idx} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                            <TableCell className="p-3 align-top">
                              <Input
                                {...register(`items.${activeSpecIndex}.specification.${idx}.name` as const)}
                                className="h-9 font-semibold text-slate-700 border-slate-200 shadow-none focus-visible:ring-indigo-500/50"
                                placeholder="Parameter Name"
                              />
                            </TableCell>
                            <TableCell className="p-3 align-top">
                              <Input
                                {...register(`items.${activeSpecIndex}.specification.${idx}.customerSpec` as const)}
                                className="h-9 border-slate-200 shadow-none focus-visible:ring-indigo-500/50 bg-slate-50/80 text-slate-500 cursor-not-allowed select-none"
                                placeholder="N/A"
                                readOnly
                                disabled
                              />
                            </TableCell>
                            <TableCell className="p-3 align-top">
                              <div className="space-y-1">
                                <Input
                                  {...register(`items.${activeSpecIndex}.specification.${idx}.supplierSpec` as const)}
                                  className={cn(
                                    "h-9 shadow-none focus-visible:ring-indigo-500/50 transition-colors border-slate-200 bg-white",
                                    isMissing && "border-amber-400 bg-amber-50/20 focus-visible:ring-amber-500"
                                  )}
                                  placeholder="Enter actual supplier spec (Required)"
                                />
                                {isMissing && (
                                  <p className="text-[11px] text-amber-600 font-medium">Supplier spec is compulsory</p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="p-3 align-middle text-center">
                              {isMissing ? (
                                <span className="text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider whitespace-nowrap bg-amber-100 text-amber-700">
                                  Required *
                                </span>
                              ) : isVerified ? (
                                <span className="text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider whitespace-nowrap bg-green-100 text-green-700">
                                  Verified
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider whitespace-nowrap bg-blue-100 text-blue-700">
                                  Filled
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="p-3 align-middle text-center">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeParameter(idx)}
                                className="h-8 w-8 text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors mx-auto"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )
            )}
          </div>

          {/* Footer */}
          <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              {activeSpecIndex !== null && (() => {
                const specs = watch(`items.${activeSpecIndex}.specification`) || [];
                const filled = specs.filter((s: any) => String(s.supplierSpec || '').trim() !== '').length;
                return (
                  <span>
                    Supplier Specs Completed: <strong className={filled === specs.length && specs.length > 0 ? "text-emerald-600" : "text-amber-600"}>{filled} of {specs.length}</strong> parameters
                  </span>
                );
              })()}
            </div>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSpecModalOpen(false)}
                className="h-9 px-5 text-xs font-semibold border-slate-200 hover:bg-slate-100 text-slate-600 rounded-lg shadow-sm"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (activeSpecIndex !== null) {
                    const specs = watch(`items.${activeSpecIndex}.specification`) || [];
                    const missing = specs.some((s: any) => !s.supplierSpec || String(s.supplierSpec).trim() === '');
                    if (missing) {
                      toast.warning('Supplier specifications are compulsory for all parameters before saving shipment.');
                    }
                  }
                  setSpecModalOpen(false);
                }}
                className="h-9 px-6 text-xs font-bold text-white shadow-sm hover:shadow rounded-lg"
                style={{ backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' }}
              >
                Done
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
