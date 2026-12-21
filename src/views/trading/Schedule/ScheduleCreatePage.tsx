import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { EntityAttachments } from '@/components/common/EntityAttachments';
import { mediaService } from '@/services/mediaService';
import { useNavigate, NavLink, useParams, useLocation } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { tradingScheduleService } from '@/services/trading/tradingScheduleService';
import { tradingOrderService } from '@/services/trading/tradingOrderService';
import { apiClient } from '@/lib/api-client';

const scheduleSchema = z.object({
  shipmentCode: z.string().optional(),
  customerName: z.string().min(1, 'Customer is required'),
  orderNo: z.string().min(1, 'Order no is required'),
  supplierName: z.string().optional(),
  supplierPO: z.string().optional(),
  salesPersonName: z.string().optional(),
  scheduleDate: z.date(),
  supplierScheduleDate: z.date().optional(),
  items: z.array(z.object({
    id: z.any().optional(),
    productId: z.any().optional(),
    orderDetailId: z.any().optional(),
    articleNo: z.string().optional(),
    productName: z.string().min(1, 'Product is required'),
    designNo: z.string().optional(),
    price: z.number().optional(),
    orderQuantity: z.number().optional(),
    availableQuantity: z.number().optional(),
    quantity: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? 0 : Number(val)),
      z.number({ message: 'Quantity is required' })
        .gt(0, 'Schedule quantity must be greater than 0')
    ),
    packingType: z.string().optional(),
    uom: z.string().optional(),
    remarks: z.string().optional(),
  }).superRefine((item, ctx) => {
    const avail = Number(item.availableQuantity ?? 0);
    const qty = Number(item.quantity ?? 0);
    if (qty <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Schedule quantity must be greater than 0',
        path: ['quantity']
      });
    } else if (avail <= 0 && qty > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'No quantity available to schedule',
        path: ['quantity']
      });
    } else if (avail > 0 && qty > avail) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Schedule Qty cannot exceed Available Qty (${avail})`,
        path: ['quantity']
      });
    }
  })).min(1, 'At least one item is required'),
});

const formatDateToMidnightIso = (d: any): string => {
  if (!d) return format(new Date(), "yyyy-MM-dd'T'00:00:00");
  const dateObj = d instanceof Date ? d : new Date(d);
  if (isNaN(dateObj.getTime())) return format(new Date(), "yyyy-MM-dd'T'00:00:00");
  return format(dateObj, "yyyy-MM-dd'T'00:00:00");
};

type FormValues = z.infer<typeof scheduleSchema>;

export default function TradingScheduleCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { orderData, orderSummary } = location.state || {};
  const isEdit = !!id;
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  const { data: existingData } = useQuery({
    queryKey: ['trading-schedule', id],
    queryFn: () => tradingScheduleService.getScheduleByCode(id as string),
    enabled: isEdit && !!id
  });

  const { data: customerData } = useQuery({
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

  const productsList = React.useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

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

  const customerOptions = React.useMemo(() => {
    const options = getOptions(customerData, ['com_displayname', 'name', 'com_name']);
    const initialCustomerId = orderData ? String(orderData.so_cutomer_id?.id || orderData.so_cutomer_id || orderData.customer_id || '') : '';
    if (initialCustomerId && orderSummary?.customerName) {
      if (!options.some((o: any) => o.value === initialCustomerId)) {
        options.push({ label: orderSummary.customerName, value: initialCustomerId });
      } else {
        const idx = options.findIndex((o: any) => o.value === initialCustomerId);
        if (options[idx].label === initialCustomerId) {
          options[idx].label = orderSummary.customerName;
        }
      }
    }
    const editOrder = existingData?.data?.order;
    if (editOrder?.customer_id) {
      const cId = String(editOrder.customer_id);
      const cName = editOrder.customer_name || `Customer #${cId}`;
      if (!options.some((o: any) => o.value === cId)) {
        options.push({ label: cName, value: cId });
      }
    }
    return options;
  }, [customerData, orderData, orderSummary, existingData]);

  const salesPersonOptions = React.useMemo(() => {
    const options = getOptions(spData, ['username', 'first_name', 'name', 'display_name']);
    const editSp = existingData?.data?.sales_person;
    if (editSp?.id) {
      const spId = String(editSp.id);
      const spLabel = editSp.display_name || editSp.username || `User #${spId}`;
      if (!options.some((o: any) => o.value === spId)) {
        options.push({ label: spLabel, value: spId });
      }
    }
    return options;
  }, [spData, existingData]);

  const initialCustomerId = orderData ? String(orderData.so_cutomer_id?.id || orderData.so_cutomer_id || orderData.customer_id || '') : '';
  const initialOrderId = orderData ? String(orderData.id || '') : '';
  const initialSupplierName = orderSummary?.supplierName || (orderData ? (orderData.so_supplier_id?.com_displayname || orderData.so_supplier_id?.name || orderData.so_supplier_id?.com_name || orderData.supplier_name || '') : '');
  const initialSupplierPO = orderSummary?.supplierScNo || (orderData ? (orderData.so_sup_scno || orderData.so_cus_pono || orderData.supplier_po || '') : '');
  const initialSalesPerson = orderData ? String(orderData.so_sales_person_id?.id || orderData.so_sales_person_id || '') : '';
  
  const initialItems = orderData && orderData.agen_trad_po_idFROMTblMasterOrderTrading?.length > 0 
    ? orderData.agen_trad_po_idFROMTblMasterOrderTrading.map((item: any) => {
        const pObj = item.product_id;
        const pId = pObj && typeof pObj === 'object' ? pObj.id : pObj;
        const resolvedProduct = productsList.find((p: any) => String(p.id) === String(pId));
        const pName = pObj && typeof pObj === 'object' ? (pObj.p_name || pObj.name || '') : (resolvedProduct?.p_name || resolvedProduct?.name || `Product #${pObj || ''}`);
        const articleNo = pObj && typeof pObj === 'object' ? (pObj.p_article_no || pObj.p_code || '') : (resolvedProduct?.p_article_no || resolvedProduct?.p_code || String(pObj || ''));
        const designNo = pObj && typeof pObj === 'object' ? (pObj.p_design_no || pObj.design_no || '') : (resolvedProduct?.p_design_no || resolvedProduct?.design_no || item.design_detail || '');
        const customerPrice = parseFloat(item.customer_price || item.price || item.od_rate || item.unit_price || 0);
        const qty = parseFloat(item.quantity) || 0;
        const availQty = item.pending_quantity !== null && item.pending_quantity !== undefined ? (parseFloat(item.pending_quantity) || 0) : qty;
        return {
          productId: pId,
          orderDetailId: item.id,
          articleNo: articleNo,
          productName: pName,
          designNo: designNo,
          price: customerPrice,
          orderQuantity: qty,
          availableQuantity: availQty,
          quantity: availQty > 0 ? availQty : 0,
          packingType: 'Standard',
          uom: item.uom?.uom_name || item.uom?.name || (typeof item.uom === 'string' ? item.uom : 'PCS'),
          remarks: item.remarks || item.order_description || ''
        };
      })
    : [{ productId: '', orderDetailId: '', articleNo: '', productName: '', designNo: '', price: 0, orderQuantity: 0, availableQuantity: 0, quantity: 0, packingType: 'Standard', uom: '', remarks: '' }];

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(scheduleSchema) as any,
    defaultValues: {
      shipmentCode: '',
      customerName: initialCustomerId,
      orderNo: initialOrderId,
      supplierName: initialSupplierName,
      supplierPO: initialSupplierPO,
      salesPersonName: initialSalesPerson,
      scheduleDate: new Date(),
      supplierScheduleDate: new Date(),
      items: initialItems
    }
  });

  React.useEffect(() => {
    if (orderData && !isEdit) {
      setValue('customerName', initialCustomerId);
      setTimeout(() => setValue('orderNo', initialOrderId), 100);
      setValue('supplierName', initialSupplierName);
      setValue('supplierPO', initialSupplierPO);
      setValue('salesPersonName', initialSalesPerson);
      setValue('items', initialItems);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderData, isEdit, setValue]);

  const selectedCustomer = watch('customerName');
  const selectedOrder = watch('orderNo');

  const { data: tradingOrderData } = useQuery({
    queryKey: ['tradingOrders', selectedCustomer],
    queryFn: () => dropdownService.getCustomerTradingOrderDropdown(selectedCustomer || ''),
    enabled: !!selectedCustomer
  });

  const filteredOrders = React.useMemo(() => {
    const list = Array.isArray(tradingOrderData?.data) ? tradingOrderData.data : tradingOrderData?.data?.results || tradingOrderData?.results || (Array.isArray(tradingOrderData) ? tradingOrderData : []);
    if (!selectedCustomer) return [];
    return list.filter((order: any) => {
      const customerId = order.so_cutomer_id?.id || order.so_cutomer_id || order.customer_id || order.customer;
      return String(customerId) === String(selectedCustomer);
    });
  }, [tradingOrderData, selectedCustomer]);

  const orderOptions = React.useMemo(() => {
    const options = getOptions(filteredOrders, ['order_no', 'code', 'so_code', 'name']);
    const editOrder = existingData?.data?.order;
    if (editOrder?.id) {
      const oVal = String(editOrder.id);
      const oLabel = editOrder.so_code ? `${editOrder.so_code}${editOrder.customer_po_no ? ` (${editOrder.customer_po_no})` : ''}` : `Order #${oVal}`;
      if (!options.some((o: any) => o.value === oVal)) {
        options.push({ label: oLabel, value: oVal });
      }
    }
    return options;
  }, [filteredOrders, existingData]);

  const { data: selectedOrderDetails } = useQuery({
    queryKey: ['tradingOrder', selectedOrder],
    queryFn: async () => {
      const order = filteredOrders.find((o: any) => String(o.id) === String(selectedOrder) || String(o.so_code) === String(selectedOrder) || String(o.order_no) === String(selectedOrder));
      const idToFetch = order ? order.id : selectedOrder;
      const response = await tradingOrderService.getOrderById(idToFetch);
      return Array.isArray(response?.data) ? response.data[0] : (response?.data?.results ? response.data.results[0] : response?.data);
    },
    enabled: !isEdit && !!selectedOrder && (!orderData || String(orderData.id) !== String(selectedOrder)) && filteredOrders.length > 0
  });

  const targetOrderCode = React.useMemo(() => {
    const editOrder = existingData?.data?.order || existingData?.order;
    if (editOrder) {
      if (editOrder.so_code) return String(editOrder.so_code);
      if (editOrder.code) return String(editOrder.code);
      if (editOrder.order_no) return String(editOrder.order_no);
      if (editOrder.id) return String(editOrder.id);
    }

    // If orderData is available and matches selectedOrder (or selectedOrder matches initialOrderId)
    if (orderData) {
      const orderDataCode = orderData.so_code || orderData.order_code || orderData.code || orderData.order_no;
      if (orderDataCode && (!selectedOrder || String(orderData.id) === String(selectedOrder) || String(orderDataCode) === String(selectedOrder))) {
        return String(orderDataCode);
      }
    }

    if (selectedOrder) {
      const matched = filteredOrders.find((o: any) => 
        String(o.id) === String(selectedOrder) || 
        String(o.so_code) === String(selectedOrder) || 
        String(o.order_no) === String(selectedOrder) || 
        String(o.code) === String(selectedOrder) ||
        String(o.value) === String(selectedOrder)
      );
      if (matched?.so_code) return String(matched.so_code);
      if (matched?.order_code) return String(matched.order_code);
      if (matched?.code) return String(matched.code);
      if (matched?.order_no) return String(matched.order_no);

      if (selectedOrderDetails?.so_code) return String(selectedOrderDetails.so_code);
      if (selectedOrderDetails?.order_code) return String(selectedOrderDetails.order_code);
      if (selectedOrderDetails?.code) return String(selectedOrderDetails.code);
      if (selectedOrderDetails?.order_no) return String(selectedOrderDetails.order_no);

      if (orderData?.so_code || orderData?.code || orderData?.order_no) {
        return String(orderData.so_code || orderData.code || orderData.order_no);
      }

      return String(selectedOrder);
    }

    if (orderData) {
      return String(orderData.so_code || orderData.order_code || orderData.code || orderData.order_no || orderData.id || '');
    }
    return '';
  }, [selectedOrder, filteredOrders, selectedOrderDetails, orderData, existingData]);

  const { data: scheduleAnalyticsData, isLoading: isLoadingAnalytics } = useQuery({
    queryKey: ['orderScheduleAnalytics', targetOrderCode],
    queryFn: () => tradingScheduleService.getOrderScheduleAnalytics(targetOrderCode),
    enabled: !!targetOrderCode,
  });

  const analyticsProducts: any[] = React.useMemo(() => {
    const data = scheduleAnalyticsData?.data || scheduleAnalyticsData;
    if (!data) return [];
    if (data.order_code && targetOrderCode && String(data.order_code).toLowerCase() !== String(targetOrderCode).toLowerCase() && String(data.order_id) !== String(targetOrderCode)) {
      return [];
    }
    return Array.isArray(data?.products) ? data.products : [];
  }, [scheduleAnalyticsData, targetOrderCode]);

  const resolvedCustomerOrderId = React.useMemo(() => {
    const editOrder = existingData?.data?.order || existingData?.order;
    if (editOrder?.id) {
      return Number(editOrder.id);
    }
    if (orderData?.id && (!selectedOrder || String(orderData.id) === String(selectedOrder) || String(orderData.so_code) === String(selectedOrder))) {
      return orderData.id;
    }
    if (selectedOrder) {
      const matched = filteredOrders.find((o: any) => 
        String(o.id) === String(selectedOrder) || 
        String(o.so_code) === String(selectedOrder) || 
        String(o.order_no) === String(selectedOrder) || 
        String(o.code) === String(selectedOrder) ||
        String(o.value) === String(selectedOrder)
      );
      if (matched?.id) return matched.id;
      if (selectedOrderDetails?.id) return selectedOrderDetails.id;
      const parsed = parseInt(String(selectedOrder), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    if (orderData?.id) return orderData.id;
    return null;
  }, [selectedOrder, filteredOrders, selectedOrderDetails, orderData, existingData]);

  const { data: purchaseOrderData } = useQuery({
    queryKey: ['tradingPOByOrderId', resolvedCustomerOrderId],
    queryFn: async () => {
      if (!resolvedCustomerOrderId) return [];
      const response = await apiClient.get<any>('/api/tradingapp/tblpurchaseorderheadertrading/filter/', {
        params: {
          order_id: resolvedCustomerOrderId,
          paginate: false
        }
      });
      return Array.isArray(response) ? response : (Array.isArray(response?.data) ? response.data : (response?.results || []));
    },
    enabled: !!resolvedCustomerOrderId,
  });

  React.useEffect(() => {
    if (purchaseOrderData && Array.isArray(purchaseOrderData) && purchaseOrderData.length > 0) {
      const poItem = purchaseOrderData[0];
      const suppName = poItem.po_supplierkey?.com_name || poItem.po_supplierkey?.com_displayname || poItem.po_supplierkey?.name;
      const suppPo = poItem.po_code;

      if (suppName) setValue('supplierName', suppName);
      if (suppPo) setValue('supplierPO', suppPo);
    }
  }, [purchaseOrderData, setValue]);

  React.useEffect(() => {
    if (isEdit) {
      return; // Skip when in edit mode so existingData is not overwritten
    }
    if (selectedOrder) {
      if (orderData && String(orderData.id) === String(selectedOrder)) {
        return; // Don't overwrite form with summary dropdown data if we already used full orderData
      }
      
      const order = selectedOrderDetails;
      if (order) {
        let supplierName = '';
        let supplierPO = '';
        if (purchaseOrderData && Array.isArray(purchaseOrderData) && purchaseOrderData.length > 0) {
          const poItem = purchaseOrderData[0];
          supplierName = poItem.po_supplierkey?.com_name || poItem.po_supplierkey?.com_displayname || poItem.po_supplierkey?.name || '';
          supplierPO = poItem.po_code || '';
        }
        if (!supplierName) {
          supplierName = order.so_supplier_id?.com_displayname || order.so_supplier_id?.name || order.so_supplier_id?.com_name || order.supplier_name || '';
        }
        if (!supplierPO) {
          supplierPO = order.so_sup_scno || order.so_cus_pono || order.supplier_po || '';
        }
        const salesPerson = order.so_sales_person_id?.id || order.so_sales_person_id || '';

        setValue('supplierName', supplierName);
        setValue('supplierPO', supplierPO);
        setValue('salesPersonName', String(salesPerson));

        // Auto-fetch items from order details
        const rawItems = order.agen_trad_po_idFROMTblMasterOrderTrading || [];
        if (rawItems.length > 0) {
          const newItems = rawItems.map((item: any) => {
            const pObj = item.product_id;
            const pId = pObj && typeof pObj === 'object' ? pObj.id : pObj;
            const resolvedProduct = productsList.find((p: any) => String(p.id) === String(pId));
            const pName = pObj && typeof pObj === 'object' ? (pObj.p_name || pObj.name || '') : (resolvedProduct?.p_name || resolvedProduct?.name || `Product #${pId || ''}`);
            const articleNo = pObj && typeof pObj === 'object' ? (pObj.p_article_no || pObj.p_code || '') : (resolvedProduct?.p_article_no || resolvedProduct?.p_code || String(pId || ''));
            const designNo = pObj && typeof pObj === 'object' ? (pObj.p_design_no || pObj.design_no || '') : (resolvedProduct?.p_design_no || resolvedProduct?.design_no || item.design_detail || '');
            const customerPrice = parseFloat(item.customer_price || item.price || item.od_rate || item.unit_price || 0);
            const qty = parseFloat(item.quantity) || 0;

            const matchingProd = analyticsProducts.find((p: any) => {
              if (p.order_detail_id !== undefined && p.order_detail_id !== null && item.id !== undefined && item.id !== null) {
                if (String(p.order_detail_id) === String(item.id)) return true;
              }
              if (p.product_id !== undefined && p.product_id !== null && pId !== undefined && pId !== null) {
                if (String(p.product_id) === String(pId)) return true;
              }
              return false;
            });

            const availQty = matchingProd
              ? (matchingProd.unscheduled_qty !== undefined && matchingProd.unscheduled_qty !== null ? Math.max(0, Number(matchingProd.unscheduled_qty)) : 0)
              : (item.pending_quantity !== null && item.pending_quantity !== undefined ? Math.max(0, parseFloat(item.pending_quantity) || 0) : qty);

            return {
              productId: pId,
              orderDetailId: item.id,
              articleNo: articleNo,
              productName: pName,
              designNo: designNo,
              price: customerPrice,
              orderQuantity: qty,
              availableQuantity: availQty,
              quantity: availQty > 0 ? availQty : 0,
              packingType: 'Standard',
              uom: item.uom?.uom_name || item.uom?.name || (typeof item.uom === 'string' ? item.uom : 'PCS'),
              remarks: item.remarks || item.order_description || ''
            };
          });
          setValue('items', newItems, { shouldValidate: true });
        } else {
          setValue('items', [{ productId: '', orderDetailId: '', articleNo: '', productName: '', designNo: '', price: 0, orderQuantity: 0, availableQuantity: 0, quantity: 0, packingType: 'Standard', uom: '', remarks: '' }]);
        }
      }
    } else {
      setValue('supplierName', '');
      setValue('supplierPO', '');
      setValue('salesPersonName', '');
      setValue('items', [{ productId: '', orderDetailId: '', articleNo: '', productName: '', designNo: '', price: 0, orderQuantity: 0, availableQuantity: 0, quantity: 0, packingType: 'Standard', uom: '', remarks: '' }]);
    }
  }, [selectedOrder, selectedOrderDetails, orderData, setValue, productsList, isEdit, analyticsProducts, purchaseOrderData]);

  // Synchronize available quantity and initial schedule quantity when order schedule analytics arrives
  React.useEffect(() => {
    if (!analyticsProducts || analyticsProducts.length === 0) return;

    const currentItems = getValues('items') || [];
    if (!currentItems || currentItems.length === 0) return;

    let hasChanges = false;
    const updatedItems = currentItems.map((item: any) => {
      if (!item.productId && !item.orderDetailId && !item.productName) {
        return item;
      }

      const pId = item.productId;
      const matchingProd = analyticsProducts.find((p: any) => {
        if (p.order_detail_id !== undefined && p.order_detail_id !== null && item.orderDetailId !== undefined && item.orderDetailId !== null) {
          if (String(p.order_detail_id) === String(item.orderDetailId)) return true;
        }
        if (p.order_detail_id !== undefined && p.order_detail_id !== null && item.id !== undefined && item.id !== null) {
          if (String(p.order_detail_id) === String(item.id)) return true;
        }
        if (p.product_id !== undefined && p.product_id !== null && pId !== undefined && pId !== null) {
          if (String(p.product_id) === String(pId)) return true;
        }
        return false;
      });

      if (!matchingProd) return item;

      const unscheduled = matchingProd.unscheduled_qty !== undefined && matchingProd.unscheduled_qty !== null
        ? Math.max(0, Number(matchingProd.unscheduled_qty))
        : 0;

      const currentAvail = Number(item.availableQuantity ?? 0);
      const currentQty = Number(item.quantity ?? 0);

      const targetAvail = isEdit ? (unscheduled + currentQty) : unscheduled;
      const targetQty = isEdit
        ? currentQty
        : (unscheduled <= 0
            ? 0
            : (currentQty > unscheduled || currentQty === currentAvail || currentQty === 0
                ? unscheduled
                : currentQty));

      if (currentAvail !== targetAvail || currentQty !== targetQty) {
        hasChanges = true;
        return {
          ...item,
          availableQuantity: targetAvail,
          quantity: targetQty
        };
      }
      return item;
    });

    if (hasChanges) {
      setValue('items', updatedItems, { shouldValidate: true });
    }
  }, [analyticsProducts, isEdit, setValue, getValues]);

  const initialValuesRef = React.useRef<any>(null);

  React.useEffect(() => {
    if (existingData && isEdit) {
      const schedule = existingData?.data || existingData;
      
      if (schedule) {
        const shipCodeVal = schedule.sh_code || schedule.code || '';
        const orderObj = schedule.order || schedule.sh_order_id || {};
        const custVal = String(orderObj.customer_id || orderObj.so_cutomer_id?.id || orderObj.so_cutomer_id || orderObj.customer || '');
        const orderNoVal = String(orderObj.id || orderObj.so_code || '');
        const salesPersonObj = schedule.sales_person || schedule.sh_sales_person || {};
        const salesPVal = String(salesPersonObj.id || salesPersonObj || '');
        const schedDateVal = schedule.sh_date ? new Date(schedule.sh_date) : new Date();
        const supSchedDateVal = schedule.sup_sh_date ? new Date(schedule.sup_sh_date) : schedDateVal;

        let suppName = orderObj.supplier_name || orderObj.so_supplier_id?.com_displayname || orderObj.so_supplier_id?.name || orderObj.so_supplier_id?.com_name || '';
        let suppPo = orderObj.so_sup_scno || orderObj.supplier_po || '';

        if (purchaseOrderData && Array.isArray(purchaseOrderData) && purchaseOrderData.length > 0) {
          const poItem = purchaseOrderData[0];
          const poSuppName = poItem.po_supplierkey?.com_name || poItem.po_supplierkey?.com_displayname || poItem.po_supplierkey?.name;
          const poCode = poItem.po_code;
          if (poSuppName) suppName = poSuppName;
          if (poCode) suppPo = poCode;
        }

        setValue('shipmentCode', shipCodeVal);
        if (custVal) setValue('customerName', custVal);
        if (orderNoVal) setValue('orderNo', orderNoVal);
        if (suppName) setValue('supplierName', suppName);
        if (suppPo) setValue('supplierPO', suppPo);
        if (salesPVal) setValue('salesPersonName', salesPVal);
        setValue('scheduleDate', schedDateVal);
        setValue('supplierScheduleDate', supSchedDateVal);

        const prods = Array.isArray(schedule.products) && schedule.products.length > 0
          ? schedule.products
          : (schedule.sh_product_id ? [schedule] : []);

        if (prods.length > 0) {
          const mappedItems = prods.map((prod: any) => {
            const pId = prod.product_id ? String(prod.product_id) : (prod.sh_product_id?.id ? String(prod.sh_product_id.id) : String(prod.sh_product_id || ''));
            const resolvedProduct = productsList.find((p: any) => String(p.id) === String(pId));
            const pName = prod.product_name || resolvedProduct?.p_name || resolvedProduct?.name || (pId ? `Product #${pId}` : '');
            const articleNo = prod.product_article_no || prod.product_code || resolvedProduct?.p_article_no || resolvedProduct?.p_code || (pId ? String(pId) : '');
            const designNo = prod.design_no || prod.design_detail || resolvedProduct?.p_design_no || '';
            const customerPrice = parseFloat(prod.price || prod.selling_price || prod.unit_price || 0);
            const orderQtyVal = Number(prod.sh_order_quantity ?? prod.order_quantity) || 0;
            
            const rawSchedQty = prod.sh_sheduled_quantity !== undefined && prod.sh_sheduled_quantity !== null
              ? Number(prod.sh_sheduled_quantity)
              : (prod.quantity !== undefined && prod.quantity !== null ? Number(prod.quantity) : 0);
            const schedQtyVal = isNaN(rawSchedQty) ? 0 : rawSchedQty;
            const orderDetailId = prod.sh_order_detail_id ? String(prod.sh_order_detail_id) : (prod.id ? String(prod.id) : '');

            const matchingProd = analyticsProducts.find((p: any) => {
              if (p.order_detail_id !== undefined && p.order_detail_id !== null && orderDetailId) {
                if (String(p.order_detail_id) === String(orderDetailId)) return true;
              }
              if (p.product_id !== undefined && p.product_id !== null && pId) {
                if (String(p.product_id) === String(pId)) return true;
              }
              return false;
            });

            let availQty = orderQtyVal;
            if (matchingProd && matchingProd.unscheduled_qty !== undefined && matchingProd.unscheduled_qty !== null) {
              const unscheduled = Math.max(0, Number(matchingProd.unscheduled_qty));
              availQty = unscheduled + schedQtyVal;
            }

            return {
              id: prod.id,
              productId: pId,
              orderDetailId: orderDetailId,
              articleNo: articleNo,
              productName: pName,
              designNo: designNo,
              price: customerPrice,
              orderQuantity: orderQtyVal,
              availableQuantity: availQty,
              quantity: schedQtyVal,
              packingType: prod.packing_type || 'Standard',
              uom: prod.uom || 'Pcs',
              remarks: prod.sh_remarks || ''
            };
          });

          setValue('items', mappedItems, { shouldValidate: true });
        }
      }
    }
  }, [existingData, isEdit, setValue, productsList, analyticsProducts, purchaseOrderData]);

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const matchedOrder = filteredOrders.find((o: any) => 
        String(o.id) === String(data.orderNo) || 
        String(o.so_code) === String(data.orderNo) || 
        String(o.order_no) === String(data.orderNo)
      );
      const orderId = matchedOrder?.id 
        ? Number(matchedOrder.id) 
        : (Number(data.orderNo) || (orderData?.id ? Number(orderData.id) : null));

      const spId = data.salesPersonName 
        ? (Number(data.salesPersonName) || parseInt(String(data.salesPersonName), 10) || null)
        : (matchedOrder?.so_sales_person_id?.id || matchedOrder?.so_sales_person_id || (orderData?.so_sales_person_id?.id || orderData?.so_sales_person_id) || null);
      const salesPersonId = spId ? Number(spId) : null;

      const storeCode = matchedOrder?.so_store_code?.id || matchedOrder?.so_store_code || orderData?.so_store_code?.id || orderData?.so_store_code || 1;
      const shStoreCode = Number(storeCode) || 1;

      const payloads = data.items.map((item) => {
        let resolvedProductId = item.productId ? Number(item.productId) : null;
        if (!resolvedProductId && item.articleNo) {
          const found = productsList.find((p: any) => p.p_article_no === item.articleNo || p.p_code === item.articleNo || String(p.id) === String(item.articleNo));
          if (found) resolvedProductId = Number(found.id);
        }

        const ordQty = item.orderQuantity !== undefined && item.orderQuantity !== null ? Number(item.orderQuantity) : 0;
        const schedQty = Number(item.quantity) || 0;

        return {
          sh_type: 1,
          sh_order_id: orderId,
          sh_order_detail_id: item.orderDetailId ? Number(item.orderDetailId) : null,
          sh_product_id: resolvedProductId,
          sh_order_quantity: ordQty,
          sh_sheduled_quantity: schedQty,
          sh_date: formatDateToMidnightIso(data.scheduleDate),
          sup_sh_date: formatDateToMidnightIso(data.supplierScheduleDate || data.scheduleDate),
          sh_sales_person: salesPersonId,
          sh_store_code: shStoreCode,
          sh_status: true,
          sh_record_status: "Active",
          sh_remarks: item.remarks || (item.productName ? `Delivery for ${item.productName}` : ""),
          com_key: 1,
          approvalflow: false,
          approvalstatus: "APPROVED"
        };
      });
      const createdRes: any = await tradingScheduleService.createSchedule(payloads);
      const createdId = Array.isArray(createdRes)
        ? createdRes[0]?.id
        : (createdRes?.id ?? createdRes?.data?.id ?? (Array.isArray(createdRes?.data) ? createdRes.data[0]?.id : undefined));
      if (createdId && pendingAttachments.length > 0) {
        await mediaService.uploadPendingAttachments('trading_schedule', createdId, pendingAttachments);
      }
      return createdRes;
    },
    onSuccess: async (_, variables) => {
      if (variables.orderNo) {
        try {
          await tradingOrderService.updateOrder(variables.orderNo, { so_status: "Scheduled" });
        } catch (error) {
          console.error("Failed to patch order status", error);
        }
      }
      toast.success('Trading shipment schedule created successfully!');
      queryClient.invalidateQueries({ queryKey: ['trading-schedules'] });
      if (orderData) {
        navigate('/trading/customer-order');
      } else {
        navigate('/trading/schedule');
      }
    },
    onError: (error) => {
      console.error('Failed to create schedule:', error);
      toast.error('Failed to create trading schedule');
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const scheduleDataObj = existingData?.data || existingData;
      const orderObj = scheduleDataObj?.order;
      const matchedOrder = filteredOrders.find((o: any) => 
        String(o.id) === String(data.orderNo) || 
        String(o.so_code) === String(data.orderNo) || 
        String(o.order_no) === String(data.orderNo)
      );
      const orderId = matchedOrder?.id 
        ? Number(matchedOrder.id) 
        : (orderObj?.id ? Number(orderObj.id) : (Number(data.orderNo) || null));

      const spId = data.salesPersonName 
        ? (Number(data.salesPersonName) || parseInt(String(data.salesPersonName), 10) || null)
        : (scheduleDataObj?.sales_person?.id || null);

      const storeId = scheduleDataObj?.store?.id || 1;

      const prodsList: any[] = Array.isArray(scheduleDataObj?.products)
        ? scheduleDataObj.products
        : (scheduleDataObj?.sh_product_id ? [scheduleDataObj] : []);

      const updatePromises = data.items.map((item: any, index: number) => {
        let resolvedProductId = item.productId ? Number(item.productId) : null;
        if (!resolvedProductId && item.articleNo) {
          const found = productsList.find((p: any) => p.p_article_no === item.articleNo || p.p_code === item.articleNo || String(p.id) === String(item.articleNo));
          if (found) resolvedProductId = Number(found.id);
        }

        // Dynamically resolve the schedule product PK (e.g. 104290)
        let resolvedItemId: number | null = null;
        if (item.id !== undefined && item.id !== null && !isNaN(Number(item.id)) && Number(item.id) > 0) {
          resolvedItemId = Number(item.id);
        } else {
          // Fallback matching against existingData.products
          const matchedProd = prodsList.find((p: any) => {
            if (item.orderDetailId && (p.sh_order_detail_id || p.order_detail_id)) {
              if (String(p.sh_order_detail_id || p.order_detail_id) === String(item.orderDetailId)) return true;
            }
            if (resolvedProductId && (p.product_id || p.sh_product_id?.id || p.sh_product_id)) {
              const pId = p.product_id || p.sh_product_id?.id || p.sh_product_id;
              if (String(pId) === String(resolvedProductId)) return true;
            }
            return false;
          }) || prodsList[index];

          if (matchedProd?.id && !isNaN(Number(matchedProd.id)) && Number(matchedProd.id) > 0) {
            resolvedItemId = Number(matchedProd.id);
          } else if (scheduleDataObj?.id && !isNaN(Number(scheduleDataObj.id)) && Number(scheduleDataObj.id) > 0) {
            resolvedItemId = Number(scheduleDataObj.id);
          }
        }

        const patchPayload: any = {
          id: resolvedItemId,
          code: data.shipmentCode || scheduleDataObj?.sh_code,
          sh_type: 1,
          sh_sheduled_quantity: Number(item.quantity) || 0,
          sh_order_quantity: item.orderQuantity ? Number(item.orderQuantity) : 0,
          sh_date: formatDateToMidnightIso(data.scheduleDate),
          sup_sh_date: formatDateToMidnightIso(data.supplierScheduleDate || data.scheduleDate),
          sh_order_id: orderId,
          sh_order_detail_id: Number(item.orderDetailId) || null,
          sh_product_id: resolvedProductId,
          sh_sales_person: spId,
          sh_store_code: storeId,
          sh_status: true,
          sh_record_status: "Active",
          sh_remarks: item.remarks || "",
          com_key: 1,
          approvalflow: false,
          approvalstatus: "APPROVED"
        };

        return tradingScheduleService.updateSchedule(resolvedItemId, patchPayload);
      });

      return Promise.all(updatePromises);
    },
    onSuccess: () => {
      toast.success('Trading shipment schedule updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['trading-schedules'] });
      queryClient.invalidateQueries({ queryKey: ['tradingScheduleDetail', id] });
      queryClient.invalidateQueries({ queryKey: ['trading-schedule', id] });
      if (orderData) {
        navigate('/trading/customer-order');
      } else {
        navigate('/trading/schedule');
      }
    },
    onError: (error) => {
      console.error('Failed to update schedule:', error);
      toast.error('Failed to update trading schedule');
    }
  });

  const watchedItems = watch('items') || [];
  const hasZeroScheduleQty = watchedItems.length === 0 || watchedItems.some((item: any) => {
    const qty = Number(item?.quantity);
    return isNaN(qty) || qty <= 0;
  });

  const onSubmit = (data: any) => {
    const zeroItem = data.items?.find((item: any) => {
      const q = Number(item.quantity);
      return isNaN(q) || q <= 0;
    });
    if (zeroItem) {
      toast.error('Schedule quantity must be greater than 0');
      return;
    }

    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const onInvalid = (errors: any) => {
    console.error('Schedule validation errors:', errors);
    const getFirstErrorMessage = (err: any): string | null => {
      if (!err) return null;
      if (typeof err.message === 'string' && err.message) return err.message;
      if (Array.isArray(err)) {
        for (const item of err) {
          const msg = getFirstErrorMessage(item);
          if (msg) return msg;
        }
      } else if (typeof err === 'object') {
        for (const key of Object.keys(err)) {
          const msg = getFirstErrorMessage(err[key]);
          if (msg) return msg;
        }
      }
      return null;
    };

    const firstMsg = getFirstErrorMessage(errors);
    if (firstMsg) {
      toast.error(`Validation Error: ${firstMsg}`);
    } else {
      toast.error('Please fill in all required fields');
    }
  };

  const scheduleDate = watch('scheduleDate');
  const supplierScheduleDate = watch('supplierScheduleDate');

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
              <BreadcrumbItem><BreadcrumbLink href="/trading/schedule">Schedule</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit Schedule' : 'Create Schedule'}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Save className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Schedule' : 'Create Schedule'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (orderData) {
                navigate('/trading/customer-order');
              } else {
                navigate('/trading/schedule');
              }
            }}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to List
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit as any, onInvalid)}
            disabled={createMutation.isPending || updateMutation.isPending || hasZeroScheduleQty}
            title={hasZeroScheduleQty ? "Schedule quantity must be greater than 0 for all items" : undefined}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            {createMutation.isPending || updateMutation.isPending ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Update Shipment Schedule' : 'Save Shipment Schedule'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit as any, onInvalid)} className="space-y-4 text-left">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <CalendarIcon className="h-5 w-5 text-indigo-600" />
              Shipment Information
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">Specify delivery timelines and logistics parameters.</CardDescription>
          </CardHeader>
          <CardContent className="p-3 pt-3">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-4">
              {isEdit && (
                <div className="space-y-1.5">
                  <Label className="text-[13px] font-semibold text-slate-700">Schedule Code</Label>
                  <Input {...register('shipmentCode')} className="h-9 bg-slate-50/80 border-slate-200 text-sm text-slate-400 shadow-none" readOnly />
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Customer <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={watch('customerName') || ""}
                  onChange={(val) => {
                    setValue('customerName', val, { shouldValidate: true });
                    setValue('orderNo', '', { shouldValidate: true });
                  }}
                  placeholder="Select Customer"
                  options={customerOptions}
                />
                {errors.customerName && <p className="text-xs text-red-500 mt-1">{errors.customerName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Order No <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  value={watch('orderNo') || ""}
                  onChange={(val) => setValue('orderNo', val, { shouldValidate: true })}
                  placeholder={!selectedCustomer ? "Select Customer first" : "Select Trading Order"}
                  options={orderOptions}
                  disabled={!selectedCustomer}
                />
                {errors.orderNo && <p className="text-xs text-red-500 mt-1">{errors.orderNo.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Supplier Name</Label>
                <Input {...register('supplierName')} className="h-9 bg-slate-50/80 border-slate-200 text-sm text-slate-500 shadow-none pointer-events-none" readOnly placeholder="Auto fetched" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Supplier PO</Label>
                <Input {...register('supplierPO')} className="h-9 bg-slate-50/80 border-slate-200 text-sm text-slate-500 shadow-none pointer-events-none" readOnly placeholder="Auto fetched" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Sales Person</Label>
                <CustomSearchSelect
                  value={watch('salesPersonName') || ""}
                  onChange={(val) => setValue('salesPersonName', val, { shouldValidate: true })}
                  placeholder="Select Sales Person"
                  options={salesPersonOptions}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Expected Schedule Date <span className="text-red-500">*</span></Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none" />}>
                    {scheduleDate ? format(scheduleDate, "dd/MM/yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={scheduleDate} onSelect={(d) => d && setValue('scheduleDate', d)} /></PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Supplier Schedule Date</Label>
                <Popover>
                  <PopoverTrigger render={<Button variant="outline" className="w-full h-9 justify-between bg-white border-slate-200 px-3 font-normal text-sm shadow-none" />}>
                    {supplierScheduleDate ? format(supplierScheduleDate, "dd/MM/yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 text-slate-400 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end"><Calendar mode="single" selected={supplierScheduleDate} onSelect={(d) => d && setValue('supplierScheduleDate', d)} /></PopoverContent>
                </Popover>
              </div>

            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5 text-indigo-600" /> Schedule Items
            </CardTitle>
            {isLoadingAnalytics && (
              <span className="text-xs text-slate-400 font-normal flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
                Fetching available quantities...
              </span>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.map((field, index) => {
                const availQty = Number(watch(`items.${index}.availableQuantity`) ?? 0);
                const isAvailZero = availQty <= 0;
                const curQty = watch(`items.${index}.quantity`);

                return (
                  <div
                    key={field.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <input type="hidden" {...register(`items.${index}.id`)} />
                      <input type="hidden" {...register(`items.${index}.productId`)} />
                      <input type="hidden" {...register(`items.${index}.orderDetailId`)} />
                      <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                        Sl. {index + 1}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (fields.length > 1) {
                            remove(index);
                          }
                        }}
                        disabled={fields.length === 1}
                        title={fields.length === 1 ? "At least one item is required" : "Delete item"}
                        className={cn(
                          "h-7 w-7 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                          fields.length === 1 && "opacity-40 cursor-not-allowed hover:text-slate-400 hover:bg-transparent"
                        )}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Article No & Product Name */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Product Name <span className="text-red-500">*</span>
                      </label>
                      <Input {...register(`items.${index}.productName`)} className="h-9 bg-white border-slate-200 text-sm shadow-none w-full" placeholder="Product Name" />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Article No</label>
                        <Input {...register(`items.${index}.articleNo`)} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium text-slate-700" readOnly placeholder="-" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Design No</label>
                        <Input {...register(`items.${index}.designNo`)} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none pointer-events-none" readOnly placeholder="-" />
                      </div>
                    </div>

                    {/* Price, Order Qty, Avail Qty */}
                    <div className="grid grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Price</label>
                        <Input type="number" step="any" {...register(`items.${index}.price`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-2 pointer-events-none" readOnly placeholder="0.00" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Order Qty</label>
                        <Input type="number" {...register(`items.${index}.orderQuantity`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-2 pointer-events-none" readOnly />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Avail Qty</label>
                        <Input type="number" {...register(`items.${index}.availableQuantity`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-2 pointer-events-none" readOnly />
                      </div>
                    </div>

                    {/* Schedule Qty */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Schedule Qty <span className="text-red-500">*</span>
                      </label>
                      <Input
                        type="number"
                        step="any"
                        min="0"
                        max={availQty > 0 ? availQty : 0}
                        disabled={isAvailZero}
                        value={
                          isAvailZero
                            ? 0
                            : (curQty !== undefined && curQty !== null && (curQty as any) !== '' && !isNaN(Number(curQty)) ? curQty : '')
                        }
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
                        {...register(`items.${index}.quantity`, {
                          valueAsNumber: true,
                          min: { value: 0, message: 'Quantity cannot be negative' }
                        })}
                        onChange={(e) => {
                          if (isAvailZero) {
                            setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true });
                            return;
                          }
                          const valStr = e.target.value;
                          if (valStr === '') {
                            setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true });
                            return;
                          }
                          const num = parseFloat(valStr);
                          if (isNaN(num) || num < 0) {
                            setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true });
                          } else if (num > availQty) {
                            setValue(`items.${index}.quantity` as any, availQty, { shouldValidate: true });
                            toast.error(`Schedule Qty cannot exceed available quantity (${availQty})`);
                          } else {
                            setValue(`items.${index}.quantity` as any, num, { shouldValidate: true });
                          }
                        }}
                        className={cn(
                          "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-3",
                          isAvailZero ? "bg-slate-50/80 text-slate-400 cursor-not-allowed" : "bg-white",
                          errors.items?.[index]?.quantity && "border-red-500 focus-visible:ring-red-500"
                        )}
                        placeholder={isAvailZero ? "0" : "0"}
                        title={isAvailZero ? "No quantity available to schedule" : `Max available: ${availQty}`}
                      />
                      {errors.items?.[index]?.quantity && (
                        <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>
                      )}
                    </div>

                    {/* Packing Type & Remarks */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Packing Type</label>
                        <Input {...register(`items.${index}.packingType`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Standard" />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Remarks</label>
                        <Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="table-fixed w-full min-w-[1450px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 border-b-slate-200">
                    <TableHead className="w-14 px-3 py-3 text-xs font-semibold text-slate-600 text-center border-r border-slate-200">Sl.</TableHead>
                    <TableHead className="w-36 px-3 py-3 text-xs font-semibold text-slate-600">Article No</TableHead>
                    <TableHead className="w-[360px] min-w-[360px] px-3 py-3 text-xs font-semibold text-slate-600">Product Name <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 px-3 py-3 text-xs font-semibold text-slate-600">Design No</TableHead>
                    <TableHead className="w-28 text-right px-3 py-3 text-xs font-semibold text-slate-600">Price</TableHead>
                    <TableHead className="w-28 text-right px-3 py-3 text-xs font-semibold text-slate-600">Order Qty</TableHead>
                    <TableHead className="w-28 text-right px-3 py-3 text-xs font-semibold text-slate-600">Avail Qty</TableHead>
                    <TableHead className="w-36 text-right px-3 py-3 text-xs font-semibold text-slate-600">Schedule Qty <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-32 px-3 py-3 text-xs font-semibold text-slate-600">Packing Type</TableHead>
                    <TableHead className="w-48 px-3 py-3 text-xs font-semibold text-slate-600">Remarks</TableHead>
                    <TableHead className="w-14 text-center px-3 py-3 text-xs font-semibold text-slate-600">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/80 dark:bg-slate-800/60/30 border-b border-slate-100 last:border-0 transition-colors">
                      <TableCell className="px-3 py-2 text-sm text-slate-400 font-medium text-center border-r border-slate-100 bg-slate-50/30 group-hover:bg-slate-50/50">
                        <input type="hidden" {...register(`items.${index}.id`)} />
                        <input type="hidden" {...register(`items.${index}.productId`)} />
                        <input type="hidden" {...register(`items.${index}.orderDetailId`)} />
                        {index + 1}
                      </TableCell>
                      <TableCell className="p-2"><Input {...register(`items.${index}.articleNo`)} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium text-slate-700" readOnly placeholder="-" /></TableCell>
                      <TableCell className="p-2 w-[360px] min-w-[360px]"><Input {...register(`items.${index}.productName`)} className="h-9 bg-white border-slate-200 text-sm shadow-none w-full" placeholder="Product Name" /></TableCell>
                      <TableCell className="p-2"><Input {...register(`items.${index}.designNo`)} className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none pointer-events-none" readOnly placeholder="-" /></TableCell>
                      <TableCell className="p-2"><Input type="number" step="any" {...register(`items.${index}.price`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-3 pointer-events-none" readOnly placeholder="0.00" /></TableCell>
                      <TableCell className="p-2"><Input type="number" {...register(`items.${index}.orderQuantity`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-3 pointer-events-none" readOnly /></TableCell>
                      <TableCell className="p-2"><Input type="number" {...register(`items.${index}.availableQuantity`, { valueAsNumber: true })} className="h-9 text-right bg-slate-50/80 border-slate-200 text-sm shadow-none font-medium pr-3 pointer-events-none" readOnly /></TableCell>
                      <TableCell className="p-2">
                        {(() => {
                          const availQty = Number(watch(`items.${index}.availableQuantity`) ?? 0);
                          const isAvailZero = availQty <= 0;
                          const curQty = watch(`items.${index}.quantity`);

                          return (
                            <>
                              <Input
                                type="number"
                                step="any"
                                min="0"
                                max={availQty > 0 ? availQty : 0}
                                disabled={isAvailZero}
                                value={
                                  isAvailZero
                                    ? 0
                                    : (curQty !== undefined && curQty !== null && (curQty as any) !== '' && !isNaN(Number(curQty)) ? curQty : '')
                                }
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
                                {...register(`items.${index}.quantity`, {
                                  valueAsNumber: true,
                                  min: { value: 0, message: 'Quantity cannot be negative' }
                                })}
                                onChange={(e) => {
                                  if (isAvailZero) {
                                    setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true });
                                    return;
                                  }
                                  const valStr = e.target.value;
                                  if (valStr === '') {
                                    setValue(`items.${index}.quantity` as any, '' as any, { shouldValidate: true });
                                    return;
                                  }
                                  const num = parseFloat(valStr);
                                  if (isNaN(num) || num < 0) {
                                    setValue(`items.${index}.quantity` as any, 0, { shouldValidate: true });
                                  } else if (num > availQty) {
                                    setValue(`items.${index}.quantity` as any, availQty, { shouldValidate: true });
                                    toast.error(`Schedule Qty cannot exceed available quantity (${availQty})`);
                                  } else {
                                    setValue(`items.${index}.quantity` as any, num, { shouldValidate: true });
                                  }
                                }}
                                className={cn(
                                  "h-9 text-right border-slate-200 text-sm shadow-none font-medium pr-3",
                                  isAvailZero ? "bg-slate-50/80 text-slate-400 cursor-not-allowed" : "bg-white",
                                  errors.items?.[index]?.quantity && "border-red-500 focus-visible:ring-red-500"
                                )}
                                placeholder={isAvailZero ? "0" : "0"}
                                title={isAvailZero ? "No quantity available to schedule" : `Max available: ${availQty}`}
                              />
                              {errors.items?.[index]?.quantity && (
                                <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>
                              )}
                            </>
                          );
                        })()}
                      </TableCell>
                      <TableCell className="p-2"><Input {...register(`items.${index}.packingType`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Standard" /></TableCell>
                      <TableCell className="p-2"><Input {...register(`items.${index}.remarks`)} className="h-9 bg-white border-slate-200 text-sm shadow-none" placeholder="Remarks" /></TableCell>
                      <TableCell className="text-center p-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (fields.length > 1) {
                              remove(index);
                            }
                          }}
                          disabled={fields.length === 1}
                          title={fields.length === 1 ? "At least one item is required" : "Delete item"}
                          className={cn(
                            "h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors",
                            fields.length === 1 && "opacity-40 cursor-not-allowed hover:text-slate-400 hover:bg-transparent"
                          )}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <EntityAttachments
          entityType="trading_schedule"
          entityId={isEdit ? id : undefined}
          pendingFiles={pendingAttachments}
          onPendingFilesChange={setPendingAttachments}
          title="Schedule Attachments"
        />
      </form>
    </div>
  );
}
