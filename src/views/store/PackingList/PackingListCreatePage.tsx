import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  Calendar as CalendarIcon,
  Package,
  Info,
  FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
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
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { motion } from 'motion/react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { storePackingListService, storeOrderService, storeShipmentService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import { apiClient } from '@/lib/api-client';

export default function StorePackingListCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  const [products, setProducts] = useState<any[]>([]);

  // Fetch Customer Dropdown from API: /api/configapp/company/customer-dropdown/
  const { data: customerDropdownRes, isLoading: isLoadingCustomers } = useQuery<any>({
    queryKey: ['agencyCustomerDropdown'],
    queryFn: async () => {
      try {
        const res: any = await apiClient.get('/api/configapp/company/customer-dropdown/');
        return res?.data || res;
      } catch (err) {
        console.error('Failed to fetch /api/configapp/company/customer-dropdown/, falling back to dropdownService', err);
        return await dropdownService.getCustomerDropdown();
      }
    },
    staleTime: 1000 * 60 * 5,
  });

  const customersList = React.useMemo(() => {
    const resData: any = customerDropdownRes;
    const raw = Array.isArray(resData)
      ? resData
      : (resData?.data?.results || resData?.results || resData?.data || []);
    return Array.isArray(raw) ? raw : [];
  }, [customerDropdownRes]);

  const customerOptions = React.useMemo(() => {
    return customersList.map((item: any) => {
      if (!item) return null;
      const rawVal = item.value !== undefined && item.value !== null
        ? item.value
        : (item.id !== undefined && item.id !== null ? item.id : item.c_id);

      const rawLabel = item.label ||
        item.com_displayname ||
        item.com_name ||
        item.company_name ||
        item.c_name ||
        item.customer_name ||
        item.c_company_name ||
        item.display_name ||
        item.name;

      if (rawVal === undefined || rawVal === null || String(rawVal) === 'undefined' || String(rawVal) === 'null') {
        return null;
      }

      return {
        label: String(rawLabel && rawLabel !== 'undefined' && rawLabel !== 'null' ? rawLabel : `Customer #${rawVal}`),
        value: String(rawVal)
      };
    }).filter((item): item is { label: string; value: string } => Boolean(item));
  }, [customersList]);

  const [formData, setFormData] = useState({
    code: 'Auto-Generated',
    date: new Date(),
    customerName: '',
    orderNo: '',
    shipmentNo: '',
    remarks: '',
    items: [
      {
        id: Math.random().toString(36).substr(2, 9),
        db_id: undefined as number | undefined,
        articleNo: '',
        productName: '',
        palletNo: '',
        designNo: '',
        noOfPieces: '' as string | number,
        totalMeters: '' as string | number,
        nwtInKgs: '' as string | number,
        gwtInKgs: '' as string | number,
        individualPieceLengths: '',
        quantity: 1,
        uom: ''
      }
    ]
  });

  // Fetch Customer Orders for Order No dropdown based on selected customer: /api/storeapp/dropdown/customer-orders/{customerId}/
  const { data: customerOrdersRes, isLoading: isLoadingCustomerOrders } = useQuery<any>({
    queryKey: ['storeCustomerOrdersDropdown', formData.customerName],
    queryFn: async () => {
      if (!formData.customerName) return [];
      try {
        const res: any = await apiClient.get(`/api/storeapp/dropdown/customer-orders/${formData.customerName}/`);
        const raw = res?.data !== undefined ? res.data : res;
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.results)) return raw.results;
        if (Array.isArray(raw?.data)) return raw.data;
        return [];
      } catch (err) {
        console.error(`Failed to fetch /api/storeapp/dropdown/customer-orders/${formData.customerName}/`, err);
        return await dropdownService.getStoreCustomerOrdersDropdown(formData.customerName);
      }
    },
    enabled: !!formData.customerName,
  });

  const customerOrders = React.useMemo(() => {
    const raw = Array.isArray(customerOrdersRes)
      ? customerOrdersRes
      : (customerOrdersRes?.results || customerOrdersRes?.data?.results || customerOrdersRes?.data || []);
    return Array.isArray(raw) ? raw : [];
  }, [customerOrdersRes]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const productOptions = React.useMemo(() => {
    return (products.length > 0 ? products : fullProducts).map((p: any) => ({
      label: `${p.p_code || p.p_article_no || ''} - ${p.p_name || p.name || String(p.id)}`.replace(/^- /, ''),
      value: String(p.id)
    }));
  }, [products, fullProducts]);

  const { data: customerShipmentsRes, isLoading: isLoadingShipments } = useQuery<any>({
    queryKey: ['storeCustomerShipmentsDropdown', formData.customerName],
    queryFn: () => dropdownService.getShipmentDropdown(formData.customerName, 'Store'),
    enabled: !!formData.customerName,
  });

  const shipmentOptions = React.useMemo(() => {
    const raw = Array.isArray(customerShipmentsRes)
      ? customerShipmentsRes
      : (customerShipmentsRes?.results || customerShipmentsRes?.data?.results || customerShipmentsRes?.data || []);
    const arr = Array.isArray(raw) ? raw : [];
    const list = arr.map((item: any) => {
      const pk = item.id ?? item.value ?? item.shipment_id ?? item.pk;
      const code = item.d_code || item.shipment_code || item.s_code || item.code || item.label || String(pk || '');
      return {
        label: String(code),
        value: String(pk !== undefined && pk !== null ? pk : code),
        code: String(code),
        pk,
        raw: item,
      };
    });

    if (formData.shipmentNo && !list.some((s: any) => String(s.value) === String(formData.shipmentNo) || String(s.code) === String(formData.shipmentNo))) {
      list.unshift({
        label: String(formData.shipmentNo),
        value: String(formData.shipmentNo),
        code: String(formData.shipmentNo),
        pk: null,
        raw: null,
      });
    }

    return list;
  }, [customerShipmentsRes, formData.shipmentNo]);

  const orderOptions = React.useMemo(() => {
    const list = customerOrders.map((o: any) => {
      if (!o) return null;
      const rawVal = o.id ?? o.value ?? o.so_id ?? o.order_id;
      if (rawVal === undefined || rawVal === null) return null;
      const val = String(rawVal);
      const code = o.so_code || o.orderCode || o.order_code || o.code || o.label || `ORD-${val}`;
      return {
        label: String(code),
        value: val,
        raw: o,
      };
    }).filter((item): item is { label: string; value: string; raw: any } => Boolean(item));

    if (formData.orderNo && !list.some(o => o.value === String(formData.orderNo))) {
      const editOrderCode = initialValuesRef.current?.pl_order_no?.so_code || initialValuesRef.current?.order_code;
      list.unshift({
        label: editOrderCode ? String(editOrderCode) : `ORD-${formData.orderNo}`,
        value: String(formData.orderNo),
        raw: null,
      });
    }

    return list;
  }, [customerOrders, formData.orderNo]);

  const rowProductOptionsMap = React.useMemo(() => {
    return formData.items.map((_, index) => {
      const currentVal = String(formData.items[index]?.articleNo || '').trim().toLowerCase();
      const otherSelectedIds = new Set<string>();

      formData.items.forEach((it: any, i: number) => {
        if (i !== index) {
          const itVal = String(it?.articleNo || '').trim().toLowerCase();
          if (itVal && itVal !== 'undefined' && itVal !== 'null') {
            otherSelectedIds.add(itVal);
          }
        }
      });

      return productOptions.filter((p: any) => {
        const pVal = String(p.value).trim().toLowerCase();
        if (pVal === currentVal) return true;
        return !otherSelectedIds.has(pVal);
      });
    });
  }, [productOptions, formData.items]);

  // Fetch dropdowns
  useEffect(() => {
    dropdownService.getProducts().then((res: any) => {
      const list = Array.isArray(res) ? res : res?.data?.results || res?.results || res?.data || [];
      setProducts(list);
    }).catch(console.error);
  }, []);

  // Query packing list by ID when editing
  const { data: packingListRes } = useQuery({
    queryKey: ['storePackingList', id],
    queryFn: () => storePackingListService.getById(id!),
    enabled: isEdit && fullProducts.length > 0,
  });

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (isEdit && packingListRes && !initialValuesRef.current) {
      const pl = packingListRes?.data || packingListRes;
      const rawPl = Array.isArray(pl) ? pl[0] : pl;
      if (rawPl) {
        initialValuesRef.current = rawPl;
        const rawCust = rawPl.pl_customer_id || rawPl.pl_order_no?.so_cutomer_id || rawPl.pl_order_no?.so_customer_id || rawPl.customer || rawPl.customerName;
        let custIdStr = '';
        if (typeof rawCust === 'object' && rawCust !== null) {
          custIdStr = String(rawCust.id || rawCust.com_id || rawCust.c_id || '');
        } else if (rawCust !== undefined && rawCust !== null) {
          custIdStr = String(rawCust);
        }

        const matchedCust = customersList.find((c: any) =>
          String(c.id ?? c.value ?? c.c_id) === custIdStr ||
          c.com_name === custIdStr ||
          c.com_displayname === custIdStr ||
          c.name === custIdStr ||
          c.label === custIdStr
        );
        if (matchedCust) {
          custIdStr = String(matchedCust.id ?? matchedCust.value ?? matchedCust.c_id);
        }

        setFormData(prev => ({
          ...prev,
          code: rawPl.plCode || rawPl.pl_code || prev.code,
          date: rawPl.date || rawPl.pl_date ? new Date(rawPl.date || rawPl.pl_date) : new Date(),
          customerName: custIdStr || prev.customerName,
          orderNo: String(rawPl.pl_order_no?.id || rawPl.pl_order_no || ''),
          shipmentNo: String(rawPl.pl_shipment_code || rawPl.pl_shipment_no || ''),
          remarks: rawPl.remarks || rawPl.pl_remarks || '',
          items: (rawPl.PD_PIDinTblPackingListStore && rawPl.PD_PIDinTblPackingListStore.length > 0)
            ? rawPl.PD_PIDinTblPackingListStore.map((det: any) => {
              const prodId = String(det.pd_product_id?.id || det.pd_product_id || det.pld_product_id?.id || det.pld_product_id || det.pd_article_no || '');
              const prodObj = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
              return {
                id: det.id || Math.random().toString(36).substr(2, 9),
                db_id: det.id,
                articleNo: prodObj ? String(prodObj.id) : (det.pd_article_no || prodId),
                productName: det.pd_remarks || det.pld_description || prodObj?.p_description || prodObj?.p_name || '',
                palletNo: det.pd_pallet_no || det.pld_box_no || '',
                designNo: det.pd_design_no ?? '',
                noOfPieces: det.pd_no_of_pieces ?? (det.pd_packing_units ?? ''),
                totalMeters: det.pd_total_meters ?? '',
                nwtInKgs: det.pd_nwtin_kgs ?? '',
                gwtInKgs: det.pd_gwtin_kgs ?? '',
                individualPieceLengths: det.pd_individual_piece_length ?? '',
                quantity: Number(det.pld_quantity || det.pd_packing_units || 1),
                uom: det.pld_uom || prodObj?.p_uom?.name || ''
              };
            })
            : prev.items
        }));
      }
    }
  }, [packingListRes, isEdit, fullProducts, customersList]);

  // Sync customerName value with customersList if set before customersList finishes loading
  useEffect(() => {
    if (formData.customerName && customersList.length > 0) {
      const matched = customersList.find((c: any) =>
        String(c.id ?? c.value ?? c.c_id) === formData.customerName ||
        c.com_name === formData.customerName ||
        c.com_displayname === formData.customerName ||
        c.name === formData.customerName ||
        c.label === formData.customerName
      );
      if (matched) {
        const canonicalId = String(matched.id ?? matched.value ?? matched.c_id);
        if (canonicalId !== formData.customerName) {
          setFormData(prev => ({ ...prev, customerName: canonicalId }));
        }
      }
    }
  }, [customersList, formData.customerName]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storePackingListService.update(id!, payload),
    onSuccess: () => {
      toast.success('Packing list updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storePackingLists'] });
      navigate('/store/packing-list');
    },
    onError: () => {
      toast.error('Failed to update packing list');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storePackingListService.create(payload),
    onSuccess: () => {
      toast.success('Packing list created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storePackingLists'] });
      navigate('/store/packing-list');
    },
    onError: () => {
      toast.error('Failed to create packing list');
    },
    onSettled: () => setIsSubmitting(false)
  });

  const handleAddItem = () => {
    if (formData.items.length > 0) {
      for (let i = 0; i < formData.items.length; i++) {
        const item = formData.items[i];
        if (!item.articleNo || String(item.articleNo).trim() === '') {
          toast.error(`Please select an article for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    setFormData(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: Math.random().toString(36).substr(2, 9),
          db_id: undefined as number | undefined,
          articleNo: '',
          productName: '',
          palletNo: '',
          designNo: '',
          noOfPieces: '',
          totalMeters: '',
          nwtInKgs: '',
          gwtInKgs: '',
          individualPieceLengths: '',
          quantity: 1,
          uom: ''
        }
      ]
    }));
  };

  const handleRemoveItem = (index: number) => {
    if (formData.items.length === 1) return;
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    // Prevent negative values in numeric fields
    if (['noOfPieces', 'totalMeters', 'nwtInKgs', 'gwtInKgs', 'quantity'].includes(field)) {
      if (typeof value === 'string') {
        if (value.includes('-')) {
          value = value.replace(/-/g, '');
        }
        const num = parseFloat(value);
        if (!isNaN(num) && num < 0) {
          value = '';
        }
      } else if (typeof value === 'number' && value < 0) {
        value = 0;
      }
    }

    setFormData(prev => {
      const newItems = [...prev.items];
      newItems[index] = { ...newItems[index], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const handleShipmentChange = async (val: string) => {
    setFormData(prev => ({ ...prev, shipmentNo: val }));
    if (!val) return;

    const matchedShipment = shipmentOptions.find((s: any) =>
      String(s.value) === String(val) ||
      String(s.code) === String(val) ||
      String(s.label) === String(val)
    );
    const shipmentId = matchedShipment?.pk ?? matchedShipment?.raw?.id ?? val;

    const unpackDetail = (res: any) => {
      if (!res) return null;
      const d = res?.data !== undefined ? res.data : res;
      if (d?.results && Array.isArray(d.results)) return d.results[0] || null;
      if (Array.isArray(d)) return d[0] || null;
      return d;
    };

    try {
      let shipmentDetails: any = null;
      try {
        const res = await storeShipmentService.getById(shipmentId);
        shipmentDetails = unpackDetail(res);
      } catch (err) {
        console.warn('storeShipmentService.getById failed:', err);
      }

      const hasDetails = shipmentDetails && (
        (Array.isArray(shipmentDetails.TblMasterProductinTblDespatchdetailsStore) && shipmentDetails.TblMasterProductinTblDespatchdetailsStore.length > 0) ||
        (Array.isArray(shipmentDetails.despatch_details) && shipmentDetails.despatch_details.length > 0) ||
        (Array.isArray(shipmentDetails.TblDespatchdetailsStore) && shipmentDetails.TblDespatchdetailsStore.length > 0) ||
        (Array.isArray(shipmentDetails.items) && shipmentDetails.items.length > 0)
      );

      if (!hasDetails) {
        try {
          const detailRes = await dropdownService.getShipmentDetail('Store', shipmentId);
          const fetched = unpackDetail(detailRes);
          if (fetched) shipmentDetails = fetched;
        } catch (err) {
          console.warn('dropdownService.getShipmentDetail failed:', err);
        }
      }

      if (!shipmentDetails) {
        toast.warning('Could not load details for the selected shipment.');
        return;
      }

      const rawItems =
        shipmentDetails.TblMasterProductinTblDespatchdetailsStore ||
        shipmentDetails.despatch_details ||
        shipmentDetails.TblDespatchdetailsStore ||
        shipmentDetails.tbldespatchdetailsstore ||
        shipmentDetails.items ||
        shipmentDetails.details ||
        [];

      const itemsList = Array.isArray(rawItems) ? rawItems : [];
      if (itemsList.length === 0) {
        toast.warning('No items found in the selected shipment.');
        return;
      }

      const mappedItems = itemsList.map((det: any) => {
        const prodObj = (typeof det.dd_product_id === 'object' && det.dd_product_id !== null) ? det.dd_product_id : null;
        const rawProdId = prodObj?.id ?? det.dd_product_id ?? det.sd_product_id ?? det.product_id ?? '';
        const prodCode = prodObj?.p_code || prodObj?.p_article_no || det.dd_article_no || '';
        const matchedProd = fullProducts.find((p: any) =>
          (rawProdId !== '' && String(p.id) === String(rawProdId)) ||
          (prodCode && (p.p_code === prodCode || p.p_article_no === prodCode))
        );

        const despQty = parseFloat(det.dd_despatch_quantity ?? det.sd_quantity ?? det.quantity ?? '') || 0;
        const orderQty = parseFloat(det.dd_order_quantity ?? det.order_quantity ?? '') || 0;
        const qty = despQty > 0 ? despQty : orderQty;

        const uomName =
          det.dd_uom ||
          prodObj?.p_uom?.uom_name ||
          prodObj?.p_uom__uom_name ||
          (typeof prodObj?.p_uom === 'string' ? prodObj.p_uom : '') ||
          matchedProd?.p_uom?.name ||
          matchedProd?.p_uom__uom_name ||
          '';

        return {
          id: Math.random().toString(36).substr(2, 9),
          db_id: undefined as number | undefined,
          articleNo: matchedProd ? String(matchedProd.id) : (rawProdId ? String(rawProdId) : ''),
          productName: prodObj?.p_name || prodObj?.product_name || prodObj?.p_description || det.dd_description || matchedProd?.p_description || matchedProd?.p_name || '',
          palletNo: det.dd_pallet_no || det.pd_pallet_no || '',
          designNo: det.dd_design_no || det.design_no || det.design_detail || '',
          noOfPieces: qty > 0 ? qty : '',
          totalMeters: det.dd_total_meters ?? '',
          nwtInKgs: det.dd_nwtin_kgs ?? '',
          gwtInKgs: det.dd_gwtin_kgs ?? '',
          individualPieceLengths: det.dd_individual_piece_length ?? '',
          quantity: qty > 0 ? qty : 1,
          uom: uomName,
        };
      });

      const rawOrderId =
        shipmentDetails.d_order_id?.id ??
        (typeof shipmentDetails.d_order_id === 'number' || (typeof shipmentDetails.d_order_id === 'string' && !isNaN(Number(shipmentDetails.d_order_id))) ? shipmentDetails.d_order_id : null) ??
        itemsList[0]?.dd_order_id ??
        matchedShipment?.raw?.order_id ??
        null;
      const rawOrderCode =
        shipmentDetails.d_order_id?.so_code ||
        itemsList[0]?.dd_order_code ||
        matchedShipment?.raw?.order_code ||
        '';
      const matchedOrder = orderOptions.find((o: any) =>
        (rawOrderId !== null && String(o.value) === String(rawOrderId)) ||
        (rawOrderCode && String(o.label).toUpperCase() === String(rawOrderCode).toUpperCase())
      );
      const resolvedOrderNo = matchedOrder ? String(matchedOrder.value) : (rawOrderId !== null ? String(rawOrderId) : '');

      setFormData(prev => ({
        ...prev,
        shipmentNo: val,
        orderNo: prev.orderNo || resolvedOrderNo,
        items: mappedItems,
      }));
      toast.success(`Loaded ${mappedItems.length} product(s) from shipment.`);
    } catch (err) {
      console.error('Failed to load items from store shipment:', err);
      toast.error('Failed to load shipment items');
    }
  };

  const handleOrderChange = async (orderId: string) => {
    if (!orderId) {
      setFormData(prev => ({ ...prev, orderNo: '' }));
      return;
    }

    const selectedOrder = customerOrders.find((o: any) => String(o.id ?? o.value ?? o.so_id) === String(orderId) || o.so_code === orderId);

    let details = selectedOrder?.agen_trad_po_idFROMTblMasterOrderStore || selectedOrder?.TblMasterProductinTblMasterorderdetailsStore || selectedOrder?.items || selectedOrder?.details || [];

    // If order items are not populated in the dropdown object, fetch the full order
    if (!details || details.length === 0) {
      try {
        const fullOrd: any = await storeOrderService.getById(orderId);
        const rawOrd = fullOrd?.data || fullOrd;
        const targetOrd = Array.isArray(rawOrd) ? rawOrd[0] : (rawOrd?.results ? rawOrd.results[0] : rawOrd);
        if (targetOrd) {
          details = targetOrd.agen_trad_po_idFROMTblMasterOrderStore || targetOrd.TblMasterProductinTblMasterorderdetailsStore || targetOrd.items || targetOrd.details || [];
        }
      } catch (err) {
        console.error('Failed to fetch full order details:', err);
      }
    }

    let populatedItems: any[] = [];
    if (details && details.length > 0) {
      populatedItems = details.map((det: any) => {
        const prodId = String(det.product_id?.id || det.product_id || det.pd_product_id?.id || det.pd_product_id || det.mod_product_id?.id || det.mod_product_id || det.articleNo || '');
        const prodObj = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
        return {
          id: Math.random().toString(36).substr(2, 9),
          db_id: undefined,
          articleNo: prodObj ? String(prodObj.id) : prodId,
          productName: det.order_description || det.description || det.mod_description || prodObj?.p_description || prodObj?.p_name || '',
          palletNo: det.pallet_no || det.pd_pallet_no || '',
          designNo: det.design_detail || det.design_no || '',
          noOfPieces: det.quantity || det.mod_quantity || '',
          totalMeters: '',
          nwtInKgs: '',
          gwtInKgs: '',
          individualPieceLengths: '',
          quantity: Number(det.quantity || det.mod_quantity || det.pd_packing_units || 1),
          uom: det.uom || det.mod_uom || prodObj?.p_uom?.name || ''
        };
      });
    }

    setFormData(prev => ({
      ...prev,
      orderNo: String(orderId),
      items: populatedItems.length > 0 ? populatedItems : prev.items
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName) {
      toast.error('Please select a customer');
      return;
    }

    // Validate negative values in items
    for (let i = 0; i < formData.items.length; i++) {
      const it = formData.items[i];
      if (it.noOfPieces !== '' && it.noOfPieces !== null && Number(it.noOfPieces) < 0) {
        toast.error(`Row ${i + 1}: No of Pieces cannot be negative`);
        return;
      }
      if (it.totalMeters !== '' && it.totalMeters !== null && Number(it.totalMeters) < 0) {
        toast.error(`Row ${i + 1}: Total Meters cannot be negative`);
        return;
      }
      if (it.nwtInKgs !== '' && it.nwtInKgs !== null && Number(it.nwtInKgs) < 0) {
        toast.error(`Row ${i + 1}: Nwt. in Kgs cannot be negative`);
        return;
      }
      if (it.gwtInKgs !== '' && it.gwtInKgs !== null && Number(it.gwtInKgs) < 0) {
        toast.error(`Row ${i + 1}: Gwt. in Kgs cannot be negative`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const customer = customersList.find(c => String(c.id ?? c.value ?? c.c_id) === formData.customerName || c.com_name === formData.customerName || c.label === formData.customerName);

      const custIdNum = customer ? Number(customer.id ?? customer.value ?? customer.c_id) : (formData.customerName ? Number(formData.customerName) : 1);
      const orderNoNum = formData.orderNo ? Number(formData.orderNo) : 1;

      const buildItemPayload = (item: any) => {
        const prod = fullProducts.find((p: any) => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
        const prodIdNum = prod ? Number(prod.id) : (Number(item.articleNo) || null);
        return {
          ...(item.db_id ? { id: item.db_id } : {}),
          pd_product_id: isNaN(Number(prodIdNum)) ? null : prodIdNum,
          pd_article_no: item.articleNo || (prod ? (prod.p_article_no || prod.p_code) : ''),
          pd_pallet_no: item.palletNo || null,
          pd_design_no: item.designNo || null,
          pd_no_of_pieces: item.noOfPieces !== '' && item.noOfPieces !== null ? String(item.noOfPieces) : null,
          pd_total_meters: item.totalMeters !== '' && item.totalMeters !== null ? String(item.totalMeters) : null,
          pd_nwtin_kgs: item.nwtInKgs !== '' && item.nwtInKgs !== null ? String(item.nwtInKgs) : null,
          pd_gwtin_kgs: item.gwtInKgs !== '' && item.gwtInKgs !== null ? String(item.gwtInKgs) : null,
          pd_individual_piece_length: item.individualPieceLengths || null,
          pd_packing_units: item.noOfPieces ? String(item.noOfPieces) : String(item.quantity || 1),
          pd_remarks: item.productName || ''
        };
      };

      const selectedShipment = shipmentOptions.find(s => String(s.value) === String(formData.shipmentNo) || String(s.code) === String(formData.shipmentNo));
      const shipmentCodeToSubmit = selectedShipment ? (selectedShipment.code || selectedShipment.label) : (formData.shipmentNo || '');

      if (isEdit && initialValuesRef.current) {
        const initial = initialValuesRef.current;
        const patchPayload: any = { id: Number(id) || id };

        if (formData.code && formData.code !== 'Auto-Generated' && formData.code !== (initial.pl_code || initial.plCode)) {
          patchPayload.pl_code = formData.code;
        }
        const newDate = formData.date.toISOString();
        if (newDate !== initial.pl_date) patchPayload.pl_date = newDate;
        if ((formData.remarks || '') !== (initial.pl_remarks || initial.remarks || '')) patchPayload.pl_remarks = formData.remarks || '';
        if (shipmentCodeToSubmit !== (initial.pl_shipment_code || initial.pl_shipment_no || '')) {
          patchPayload.pl_shipment_code = shipmentCodeToSubmit;
        }

        if (orderNoNum && orderNoNum !== Number(initial.pl_order_no?.id || initial.pl_order_no)) patchPayload.pl_order_no = orderNoNum;
        if (custIdNum && custIdNum !== Number(initial.pl_customer_id?.id || initial.pl_customer_id)) patchPayload.pl_customer_id = custIdNum;

        patchPayload.PD_PIDinTblPackingListStore = formData.items.map(buildItemPayload);

        updateMutation.mutate(patchPayload);
        return;
      }

      const payload: any = {
        ...(formData.code && formData.code !== 'Auto-Generated' ? { pl_code: formData.code } : {}),
        pl_date: formData.date.toISOString(),
        pl_remarks: formData.remarks || '',
        created_date: new Date().toISOString(),
        last_updated_date: new Date().toISOString(),
        deleted: false,
        com_key: "1",
        pl_type: 1,
        pl_shipment_code: shipmentCodeToSubmit,
        pl_summary: '',
        pl_order_no: isNaN(orderNoNum) ? 1 : orderNoNum,
        pl_customer_id: isNaN(custIdNum) ? 1 : custIdNum,
        PD_PIDinTblPackingListStore: formData.items.map(buildItemPayload)
      };

      if (isEdit) {
        updateMutation.mutate(payload);
      } else {
        createMutation.mutate(payload);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit packing list');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/packing-list">Packing Lists</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Packing List</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Package className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Packing List' : 'Create Packing List'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/packing-list')}
              className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
            >
              <ArrowLeft className="h-4 w-4" /> Back to List
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? 'Save Changes' : 'Save Packing List'}
            </Button>
          </div>
        </div>

        {/* General Information Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5" style={{ color: primaryColor }} /> General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Packing List Code <span className="text-rose-500">*</span></Label>
                <Input
                  value={isEdit ? (formData.code || 'Auto-Generated') : 'Auto-Generated'}
                  readOnly
                  disabled
                  className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Packing Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {formData.date ? format(formData.date, "dd-MM-yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.date}
                      onSelect={(d) => d && setFormData(prev => ({ ...prev, date: d }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer Name <span className="text-rose-500">*</span></Label>
                  {isLoadingCustomers && (
                    <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading customers...</span>
                  )}
                </div>
                <CustomSearchSelect
                  options={customerOptions}
                  value={formData.customerName}
                  onChange={(val) => {
                    setFormData(prev => ({
                      ...prev,
                      customerName: val,
                      orderNo: prev.customerName === val ? prev.orderNo : '',
                      shipmentNo: prev.customerName === val ? prev.shipmentNo : '',
                    }));
                  }}
                  placeholder={isLoadingCustomers ? "Loading customers..." : "Select Customer"}
                  disabled={isLoadingCustomers}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Order No <span className="text-rose-500">*</span></Label>
                  {isLoadingCustomerOrders && (
                    <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading orders...</span>
                  )}
                </div>
                <CustomSearchSelect
                  options={orderOptions}
                  value={formData.orderNo}
                  onChange={handleOrderChange}
                  placeholder={
                    !formData.customerName
                      ? "Select Customer first"
                      : isLoadingCustomerOrders
                      ? "Loading orders..."
                      : "Select Order No"
                  }
                  disabled={!formData.customerName || isLoadingCustomerOrders}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Shipment No</Label>
                  {isLoadingShipments && (
                    <span className="text-[10px] text-slate-400 font-semibold animate-pulse">Loading shipments...</span>
                  )}
                </div>
                <CustomSearchSelect
                  options={shipmentOptions}
                  value={formData.shipmentNo}
                  onChange={handleShipmentChange}
                  placeholder={
                    !formData.customerName
                      ? "Select Customer first"
                      : isLoadingShipments
                      ? "Loading shipments..."
                      : "Select Shipment"
                  }
                  disabled={!formData.customerName || isLoadingShipments}
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Remarks / Notes</Label>
                <Input
                  value={formData.remarks}
                  onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter remarks"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Packing Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Packed Items
            </CardTitle>
            <Button
              type="button"
              size="sm"
              className="gap-1.5 h-9 text-white font-semibold transition-all active:scale-95 text-xs px-4 rounded-full shadow-sm hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[1200px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-12 px-3 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r">Sl.</TableHead>
                    <TableHead className="min-w-[200px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Article No <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="min-w-[200px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product Name</TableHead>
                    <TableHead className="min-w-[120px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Pallet No</TableHead>
                    <TableHead className="min-w-[120px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Design No</TableHead>
                    <TableHead className="min-w-[110px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-right">No of Pieces</TableHead>
                    <TableHead className="min-w-[110px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-right">Total Meters</TableHead>
                    <TableHead className="min-w-[110px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-right">Nwt. in Kgs</TableHead>
                    <TableHead className="min-w-[110px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-right">Gwt. in Kgs</TableHead>
                    <TableHead className="min-w-[180px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Individual piece lengths</TableHead>
                    <TableHead className="w-16 text-center px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {formData.items.map((item, index) => (
                    <TableRow key={item.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-3 py-3 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      
                      {/* 1. Article No */}
                      <TableCell className="p-2.5 min-w-[200px]">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? productOptions}
                          value={item.articleNo}
                          onChange={(val) => {
                            const prod = fullProducts.find((p: any) => String(p.id) === val);
                            handleItemChange(index, 'articleNo', val);
                            if (prod) {
                              handleItemChange(index, 'productName', prod.p_description || prod.p_name || '');
                              handleItemChange(index, 'uom', prod.p_uom?.name || prod.p_packing_quantity_uom || '');
                            }
                          }}
                          placeholder="Select Article"
                        />
                      </TableCell>

                      {/* 2. Product Name */}
                      <TableCell className="p-2.5 min-w-[200px]">
                        <Input
                          value={item.productName}
                          onChange={(e) => handleItemChange(index, 'productName', e.target.value)}
                          className="h-9 bg-white border-slate-200 text-xs font-medium"
                          placeholder="Product Name / Remarks"
                        />
                      </TableCell>

                      {/* 3. Pallet No */}
                      <TableCell className="p-2.5 min-w-[120px]">
                        <Input
                          value={item.palletNo}
                          onChange={(e) => handleItemChange(index, 'palletNo', e.target.value)}
                          className="h-9 bg-white border-slate-200 text-xs font-mono font-bold"
                          placeholder="Pallet No"
                        />
                      </TableCell>

                      {/* 4. Design No */}
                      <TableCell className="p-2.5 min-w-[120px]">
                        <Input
                          value={item.designNo}
                          onChange={(e) => handleItemChange(index, 'designNo', e.target.value)}
                          className="h-9 bg-white border-slate-200 text-xs font-mono"
                          placeholder="Design No"
                        />
                      </TableCell>

                      {/* 5. No of Pieces */}
                      <TableCell className="p-2.5 min-w-[110px]">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={item.noOfPieces}
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.includes('-')) return;
                            handleItemChange(index, 'noOfPieces', val === '' ? '' : (parseFloat(val) < 0 ? 0 : val));
                          }}
                          className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          placeholder="0"
                        />
                      </TableCell>

                      {/* 6. Total Meters */}
                      <TableCell className="p-2.5 min-w-[110px]">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={item.totalMeters}
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.includes('-')) return;
                            handleItemChange(index, 'totalMeters', val === '' ? '' : (parseFloat(val) < 0 ? 0 : val));
                          }}
                          className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          placeholder="0.00"
                        />
                      </TableCell>

                      {/* 7. Nwt. in Kgs */}
                      <TableCell className="p-2.5 min-w-[110px]">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={item.nwtInKgs}
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.includes('-')) return;
                            handleItemChange(index, 'nwtInKgs', val === '' ? '' : (parseFloat(val) < 0 ? 0 : val));
                          }}
                          className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          placeholder="0.00"
                        />
                      </TableCell>

                      {/* 8. Gwt. in Kgs */}
                      <TableCell className="p-2.5 min-w-[110px]">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={item.gwtInKgs}
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.includes('-')) return;
                            handleItemChange(index, 'gwtInKgs', val === '' ? '' : (parseFloat(val) < 0 ? 0 : val));
                          }}
                          className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          placeholder="0.00"
                        />
                      </TableCell>

                      {/* 9. Individual piece lengths */}
                      <TableCell className="p-2.5 min-w-[180px]">
                        <Input
                          value={item.individualPieceLengths}
                          onChange={(e) => handleItemChange(index, 'individualPieceLengths', e.target.value)}
                          className="h-9 bg-white border-slate-200 text-xs font-mono"
                          placeholder="e.g. 50, 45, 60"
                        />
                      </TableCell>

                      {/* 10. Actions */}
                      <TableCell className="text-center p-2.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={formData.items.length <= 1}
                          title={formData.items.length <= 1 ? "At least one item is required" : "Delete item"}
                          className={cn(
                            "h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-slate-400"
                          )}
                          onClick={() => handleRemoveItem(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {formData.items.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Box / Item" to begin adding packed items.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
