import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format } from 'date-fns';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Calendar as CalendarIcon,
  Package,
  Info,
  Building2,
  FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { storeMasterService } from '@/services/config/storeMasterService';
import { storePurchaseOrderService, storeGoodsInwardService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { cn } from "@/lib/utils";

const giSchema = z.object({
  giCode: z.string().optional(),
  giDate: z.date({ message: 'GI Date is required' }),
  storeName: z.string().min(1, 'Store is required'),
  storeAddress: z.string().optional(),
  poCode: z.string().min(1, 'PO Code is required'),
  scheduleCode: z.string().optional(),
  poDate: z.date().optional(),
  supplierName: z.string().min(1, 'Supplier is required'),
  supplierInvoiceNo: z.string().optional(),
  receivedBy: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Article No is required'),
    productName: z.string().optional(),
    uom: z.string().optional(),
    unitPrice: z.number().min(0).optional(),
    lotNo: z.string().optional(),
    poQty: z.number().min(0).optional(),
    challanQty: z.number().min(0).optional(),
    giQty: z.number().min(0, 'Must be at least 0'),
    balanceQty: z.number().min(0).optional(),
  })).min(1, 'At least one item required'),
});

type FormValues = z.infer<typeof giSchema>;

export default function GoodsInwardCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  const [stores, setStores] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [supplierSchedules, setSupplierSchedules] = useState<any[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [isLoadingPos, setIsLoadingPos] = useState(false);

  // Fetch data for edit mode
  const { data: giRes } = useQuery({
    queryKey: ['storeGoodsInward', id],
    queryFn: () => storeGoodsInwardService.getById(id!),
    enabled: isEdit && !!id,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeGoodsInwardService.update(id!, payload),
    onSuccess: () => {
      toast.success('Goods Inward updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeGoodsInward'] });
      navigate('/store/gi');
    },
    onError: () => toast.error('Failed to update Goods Inward'),
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storeGoodsInwardService.create(payload),
    onSuccess: () => {
      toast.success('Goods Inward created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeGoodsInward'] });
      navigate('/store/gi');
    },
    onError: () => toast.error('Failed to create Goods Inward'),
    onSettled: () => setIsSubmitting(false)
  });

  const companyOptions = React.useMemo(() => {
    return companies.map((item: any) => {
      const supId = item.value !== undefined && item.value !== null ? item.value : (item.id || item.supplier_id || item.com_id || item.com_key);
      const labelName = item.label || item.com_name || item.com_displayname || item.name || item.company_name || item.com_legalname || (supId ? `Supplier #${supId}` : '');
      return {
        label: String(labelName && labelName !== 'undefined' ? labelName : `Supplier #${supId}`),
        value: String(supId),
        raw: item
      };
    }).filter((s: any) => Boolean(s.value) && s.value !== 'undefined' && s.value !== 'null');
  }, [companies]);

  const storeOptions = React.useMemo(() => {
    return stores.map(s => {
      const numId = Number(s.id || s.sm_id || s.store_id || 0);
      const nameVal = s.sm_name || s.name || s.store_name || s.sm_storename || (numId ? `Store #${numId}` : 'Store');
      const codeVal = s.sm_code || s.code || s.store_code || s.sm_storecode || '';
      const labelStr = nameVal && codeVal && nameVal !== codeVal ? `${nameVal} (${codeVal})` : (nameVal || codeVal || String(numId));
      return {
        label: labelStr,
        value: String(numId || s.id)
      };
    });
  }, [stores]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : (prodRes?.data || prodRes?.results || []);
  }, [dropdownsData?.prodRes]);

  const uomLookup = React.useMemo(() => {
    const rawList = dropdownsData?.uomRes;
    const list = Array.isArray(rawList)
      ? rawList
      : (rawList?.data || rawList?.results || []);
    const map = new Map<string, string>();
    list.forEach((u: any) => {
      const id = String(u.id ?? u.value ?? u.uom_id ?? '');
      const name = u.uom_name || u.uom_code || u.name || u.label || '';
      if (id && name) {
        map.set(id, name);
      }
    });
    return map;
  }, [dropdownsData?.uomRes]);

  const resolveUomValue = (val: any): string => {
    if (!val && val !== 0) return '';
    if (typeof val === 'object' && val !== null) {
      return val.uom_name || val.name || val.uom_code || val.label || '';
    }
    const str = String(val).trim();
    if (!str) return '';
    if (uomLookup.has(str)) {
      return uomLookup.get(str)!;
    }
    if (isNaN(Number(str))) {
      return str;
    }
    return '';
  };

  const getProductUom = (prod: any): string => {
    if (!prod) return '';
    if (typeof prod.p_uom === 'object' && prod.p_uom !== null) {
      const u = resolveUomValue(prod.p_uom);
      if (u) return u;
    }
    if (typeof prod.uom === 'object' && prod.uom !== null) {
      const u = resolveUomValue(prod.uom);
      if (u) return u;
    }
    if (typeof prod.uom_name === 'string' && prod.uom_name.trim()) {
      return prod.uom_name.trim();
    }
    if (typeof prod.p_uom_name === 'string' && prod.p_uom_name.trim()) {
      return prod.p_uom_name.trim();
    }
    if (typeof prod.uom_code === 'string' && prod.uom_code.trim()) {
      return prod.uom_code.trim();
    }
    if (prod.p_uom !== undefined && prod.p_uom !== null) {
      const u = resolveUomValue(prod.p_uom);
      if (u) return u;
    }
    if (prod.uom !== undefined && prod.uom !== null) {
      const u = resolveUomValue(prod.uom);
      if (u) return u;
    }
    if (prod.pd_uom !== undefined && prod.pd_uom !== null) {
      const u = resolveUomValue(prod.pd_uom);
      if (u) return u;
    }
    return '';
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(giSchema),
    defaultValues: {
      giCode: '',
      giDate: new Date(),
      storeName: '',
      poCode: '',
      scheduleCode: '',
      supplierName: '',
      supplierInvoiceNo: '',
      items: [{ articleNo: '', productName: '', uom: '', unitPrice: 0, lotNo: '', poQty: 0, challanQty: 0, giQty: 0, balanceQty: 0 }]
    }
  });

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  const handleAddItem = () => {
    const currentItems = watch('items') || [];
    if (currentItems.length > 0) {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (!item?.articleNo || String(item.articleNo).trim() === '') {
          toast.error(`Please select a product for row ${i + 1} before adding a new item`);
          return;
        }
      }
    }
    append({ articleNo: '', productName: '', uom: '', unitPrice: 0, lotNo: '', poQty: 0, challanQty: 0, giQty: 0, balanceQty: 0 });
  };

  const watchedItems = watch('items') || [];
  const selectedGiDate = watch('giDate');
  const selectedPoDate = watch('poDate');
  const watchedPoCode = watch('poCode');

  const poOptions = React.useMemo(() => {
    const map = new Map<string, { label: string; value: string; raw?: any }>();
    purchaseOrders.forEach((p: any) => {
      const id = String(p.id ?? p.value ?? p.po_id ?? '');
      const code = p.po_code || p.poCode || p.code || p.label || (id ? `PO #${id}` : '');
      if (id) {
        map.set(id, { label: code, value: id, raw: p });
      }
    });

    if (watchedPoCode && !map.has(String(watchedPoCode))) {
      map.set(String(watchedPoCode), { label: `PO #${watchedPoCode}`, value: String(watchedPoCode) });
    }

    return Array.from(map.values());
  }, [purchaseOrders, watchedPoCode]);

  const scheduleOptions = React.useMemo(() => {
    const map = new Map<string, { label: string; value: string }>();

    supplierSchedules.forEach((item: any) => {
      const id = String(item.id ?? item.s_id ?? '');
      const code = item.schedule_code || item.sh_code || item.code || item.label || (id ? `Schedule #${id}` : '');
      const dateStr = item.date || item.schedule_date || item.po_delivery_shedule || '';
      const label = dateStr ? `${code} (${dateStr})` : code;
      const value = item.schedule_code || code || id;
      if (value) {
        map.set(value, { label, value });
      }
    });

    const currentSchedule = watch('scheduleCode');
    if (currentSchedule && !map.has(currentSchedule)) {
      map.set(currentSchedule, { label: currentSchedule, value: currentSchedule });
    }

    return Array.from(map.values());
  }, [supplierSchedules, watch('scheduleCode')]);

  const productOptions = React.useMemo(() => {
    const list = Array.isArray(products) && products.length > 0 
      ? products 
      : (Array.isArray(fullProducts) ? fullProducts : []);
    
    const map = new Map<string, { label: string; value: string }>();

    list.forEach((p: any) => {
      if (!p) return;
      const id = String(p.id ?? '');
      const code = p.p_code || p.p_article_no || '';
      const name = p.p_name || p.name || p.p_description || '';
      const label = `${code} - ${name}`.replace(/^- /, '') || `Product #${id}`;
      if (id) {
        map.set(id, { label, value: id });
      }
    });

    // Also include any items currently in form or from selected PO so they never show blank
    watchedItems.forEach((it: any) => {
      if (it?.articleNo && !map.has(String(it.articleNo))) {
        const lbl = it.productName ? `${it.articleNo} - ${it.productName}` : `Item ${it.articleNo}`;
        map.set(String(it.articleNo), { label: lbl, value: String(it.articleNo) });
      }
    });

    return Array.from(map.values());
  }, [products, fullProducts, watchedItems]);

  const rowProductOptionsMap = React.useMemo(() => {
    return fields.map((_, index) => {
      const currentVal = String(watchedItems[index]?.articleNo || '').trim().toLowerCase();
      const otherSelectedIds = new Set<string>();

      watchedItems.forEach((it: any, i: number) => {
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
  }, [productOptions, watchedItems, fields]);

  const activeItems = watchedItems.filter(it => it?.articleNo && it.articleNo.trim() !== '');
  const totalItemsCount = activeItems.length;
  const totalPoQuantity = activeItems.reduce((acc, it) => acc + (Number(it?.poQty) || 0), 0);
  const totalChallanQuantity = activeItems.reduce((acc, it) => acc + (Number(it?.challanQty) || 0), 0);
  const totalGiQuantity = activeItems.reduce((acc, it) => acc + (Number(it?.giQty) || 0), 0);
  const totalAmount = activeItems.reduce((acc, it) => acc + ((Number(it?.giQty) || 0) * (Number(it?.unitPrice) || 0)), 0);

  useEffect(() => {
    if (isEdit && giRes) {
      const gi = giRes?.data || giRes;
      if (gi) {
        setValue('giCode', gi.gi_code || '');
        if (gi.gi_date) setValue('giDate', new Date(gi.gi_date));
        if (gi.gi_po_date) setValue('poDate', new Date(gi.gi_po_date));
        if (gi.gi_store_code) setValue('storeName', String(gi.gi_store_code?.id || gi.gi_store_code));
        if (gi.gi_supplier_code) {
          const supId = String(gi.gi_supplier_code?.id || gi.gi_supplier_code || '');
          setValue('supplierName', supId);
          if (supId) {
            setIsLoadingPos(true);
            dropdownService.getSupplierPurchaseOrders(supId).then((res: any) => {
              const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
              setPurchaseOrders(list);
            }).catch(console.error).finally(() => setIsLoadingPos(false));
          }
        }
        if (gi.gi_challan_no) setValue('supplierInvoiceNo', gi.gi_challan_no);
        const existingSchedule = gi.gi_schedule_code || gi.s_schedule_id || gi.schedule_code;
        if (existingSchedule) {
          setValue('scheduleCode', String(existingSchedule));
        }

        const poId = String(gi.gi_po_code?.id || gi.gi_po_code || '');
        if (poId) {
          setValue('poCode', poId);
          setIsLoadingSchedules(true);
          dropdownService.getSupplierSchedulesDropdown(poId).then((res: any) => {
            const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
            setSupplierSchedules(list);
          }).catch(console.error).finally(() => setIsLoadingSchedules(false));
        }

        const rawItems = 
          gi.TblGoodsinwardheaderinTblGoodsinwarddetailStore || 
          gi.TblMasterProductinTblGoodsinwarddetailsStore || 
          gi.items || 
          gi.details || 
          [];
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          setValue('items', rawItems.map((det: any) => {
            const rawProd = det.gd_product_id;
            const prodId = typeof rawProd === 'object' && rawProd !== null
              ? String(rawProd.id || rawProd.p_code || '')
              : String(rawProd || det.gd_article_no || '');
            const prodObj = fullProducts.find((p: any) => String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId);
            return {
              id: det.id,
              articleNo: prodObj ? String(prodObj.id) : (det.gd_article_no || prodId),
              productName: det.gd_description || det.description || prodObj?.p_description || prodObj?.p_name || det.gd_article_no || '',
              uom: det.gd_uom || getProductUom(prodObj || rawProd),
              unitPrice: Number(det.gd_unit_price || 0),
              lotNo: det.gd_lot_no || '',
              poQty: Number(det.gd_po_quantity || 0),
              challanQty: Number(det.gd_challan_qty || 0),
              giQty: Number(det.gd_gi_quantity ?? 0),
              balanceQty: Number(det.gd_balance_qty || 0)
            };
          }));
        }
      }
    }
  }, [isEdit, giRes, setValue, fullProducts]);

  useEffect(() => {
    dropdownService.getSupplierDropdown().then(res => {
      const list = Array.isArray(res) ? res : (res?.data?.results || res?.data || res?.results || []);
      setCompanies(list);
    }).catch(console.error);

    if (typeof dropdownService.getProducts === 'function') {
      dropdownService.getProducts().then(res => {
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        setProducts(list);
      }).catch(console.error);
    } else if (typeof dropdownService.getProductsWithoutPagination === 'function') {
      dropdownService.getProductsWithoutPagination().then(res => {
        const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
        setProducts(list);
      }).catch(console.error);
    }

    dropdownService.getStoreMasterDropdown().then(res => {
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      setStores(list);
    }).catch(console.error);
  }, []);

  const handleSupplierChange = async (supId: string) => {
    setValue('supplierName' as any, supId);
    setValue('poCode' as any, '');
    setValue('scheduleCode' as any, '');
    setSupplierSchedules([]);
    setPurchaseOrders([]);

    if (!supId || supId === '0') return;

    setIsLoadingPos(true);
    try {
      const res = await dropdownService.getSupplierPurchaseOrders(supId);
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      setPurchaseOrders(list);
    } catch (err) {
      console.error('Failed to fetch supplier purchase orders:', err);
      setPurchaseOrders([]);
    } finally {
      setIsLoadingPos(false);
    }
  };

  const handlePoChange = async (poVal: string) => {
    setValue('poCode' as any, poVal);
    setValue('scheduleCode' as any, '');
    setSupplierSchedules([]);
    if (!poVal) return;

    const poObjMatch = purchaseOrders.find(p => String(p.id) === String(poVal) || p.po_code === poVal || p.poCode === poVal);
    const poIdParam = poObjMatch?.id ? String(poObjMatch.id) : poVal;

    // Fetch Supplier Schedules for selected PO
    setIsLoadingSchedules(true);
    dropdownService.getSupplierSchedulesDropdown(poIdParam).then((res: any) => {
      const list = Array.isArray(res) ? res : (res?.data || res?.results || []);
      setSupplierSchedules(list);
    }).catch((err) => {
      console.error('Failed to fetch supplier schedules for PO:', err);
      setSupplierSchedules([]);
    }).finally(() => {
      setIsLoadingSchedules(false);
    });

    try {
      const res = await storePurchaseOrderService.getById(poIdParam);
      const rawData = Array.isArray(res) ? res[0] : (res?.data || res?.results || res);
      const poObj = Array.isArray(rawData) ? rawData[0] : (rawData?.results?.[0] || rawData);
      
      if (poObj) {
        // Auto-select Supplier if present
        const rawSup = poObj.po_supplierkey || poObj.po_supplier_id || poObj.supplier_id || poObj.supplier;
        let supIdStr = '';
        if (typeof rawSup === 'object' && rawSup !== null) {
          supIdStr = String(rawSup.id || rawSup.com_id || '');
        } else if (rawSup !== undefined && rawSup !== null) {
          supIdStr = String(rawSup);
        }
        if (supIdStr) {
          setValue('supplierName' as any, supIdStr);
        }

        // Auto-select Store if present
        const rawStore = poObj.po_sm_id || poObj.store_id;
        let storeIdStr = '';
        if (typeof rawStore === 'object' && rawStore !== null) {
          storeIdStr = String(rawStore.id || rawStore.sm_id || '');
        } else if (rawStore !== undefined && rawStore !== null) {
          storeIdStr = String(rawStore);
        }
        if (storeIdStr) {
          setValue('storeName' as any, storeIdStr);
        }

        // Auto-populate PO Date if present
        if (poObj.po_date) {
          try {
            setValue('poDate', new Date(poObj.po_date));
          } catch (e) {}
        }

        // Auto-populate Supplier Invoice No if present on PO
        const autoInvoice =
          poObj.po_supplier_invoice_no ||
          poObj.supplier_invoice_no ||
          poObj.supplier_invoice ||
          poObj.po_challan_no ||
          poObj.challan_no ||
          poObj.gi_challan_no ||
          poObj.invoice_no ||
          poObj.po_invoice_no ||
          poObj.po_invoice ||
          poObj.supplierInvoiceNo ||
          '';
        if (autoInvoice) {
          setValue('supplierInvoiceNo', String(autoInvoice));
        }

        // Auto-populate Items / Products
        const details = 
          poObj.PD_PIDinTblPurchaseorderdetailsStore ||
          poObj.TblPurchaseorderheaderinPurchaseorderdetailsStore ||
          poObj.TblPurchaseorderheaderinTblPurchaseorderdetails ||
          poObj.po_details ||
          poObj.line_items ||
          poObj.items ||
          poObj.details ||
          [];

        if (Array.isArray(details) && details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const rawProd = det.pd_product_id || det.product_id;
            const prodId = typeof rawProd === 'object' && rawProd !== null
              ? String(rawProd.id || rawProd.p_code || '')
              : String(rawProd || det.pd_article_no || det.articleNo || '');

            const prodObj = fullProducts.find((p: any) => 
              String(p.id) === prodId || p.p_code === prodId || p.p_article_no === prodId
            );

            const articleNo = prodObj ? String(prodObj.id) : (det.pd_article_no || prodId);
            const productName = 
              det.pd_remarks || 
              det.pd_description || 
              det.supplier_des || 
              det.description || 
              prodObj?.p_description || 
              prodObj?.p_name || 
              (typeof rawProd === 'object' ? (rawProd.p_name || rawProd.p_description) : '') || 
              '';
            const uom =
              resolveUomValue(det.pd_uom) ||
              resolveUomValue(det.uom) ||
              det.pd_uom_name ||
              det.uom_name ||
              getProductUom(prodObj || rawProd);
            const unitPrice = Number(det.pd_unit_price || det.unit_price || det.price || 0);
            const lotNo = det.pd_lot_no || det.lot_no || '';
            const poQty = Number(det.pd_no_of_pieces || det.pd_quantity || det.quantity || det.po_quantity || 0);
            const challanQty = poQty;
            const giQty = poQty;
            const balanceQty = Math.max(0, poQty - giQty);

            return {
              articleNo,
              productName,
              uom,
              unitPrice,
              lotNo,
              poQty,
              challanQty,
              giQty,
              balanceQty
            };
          });

          setValue('items', mappedItems);
          toast.success(`Mapped ${mappedItems.length} product(s) from PO ${poObj.po_code || poVal}`);
        } else {
          toast.info('No line items found for the selected PO');
        }
      }
    } catch (error) {
      console.error('Failed to fetch PO details:', error);
      toast.error('Failed to fetch selected PO details');
    }
  };

  const onSubmit = (data: FormValues) => {
    setIsSubmitting(true);
    const selectedArticles = data.items.map(it => String(it.articleNo).trim().toLowerCase()).filter(Boolean);
    if (new Set(selectedArticles).size !== selectedArticles.length) {
      setIsSubmitting(false);
      toast.error('Duplicate products are not allowed. Please select unique products for each row.');
      return;
    }

    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      if (
        Number(it.poQty || 0) < 0 ||
        Number(it.challanQty || 0) < 0 ||
        Number(it.giQty || 0) < 0 ||
        Number(it.unitPrice || 0) < 0 ||
        Number(it.balanceQty || 0) < 0
      ) {
        setIsSubmitting(false);
        toast.error(`Row ${i + 1}: Quantities and prices cannot be negative.`);
        return;
      }
    }

    const storeCodeNum = stores.find(s => String(s.id) === data.storeName || s.sm_name === data.storeName || String(s.sm_id) === data.storeName || s.sm_code === data.storeName)?.id || (data.storeName ? Number(data.storeName) : 1);
    const poCodeNum = purchaseOrders.find(p => String(p.id) === data.poCode || p.po_code === data.poCode || p.poCode === data.poCode)?.id || (data.poCode ? Number(data.poCode) : 1);

    const payload: any = {
      ...(isEdit && data.giCode ? { gi_code: data.giCode } : {}),
      gi_date: data.giDate.toISOString(),
      gi_challan_no: data.supplierInvoiceNo || '',
      gi_store_code: isNaN(Number(storeCodeNum)) ? 1 : Number(storeCodeNum),
      gi_po_code: isNaN(Number(poCodeNum)) ? 1 : Number(poCodeNum),
      gi_po_date: data.poDate ? data.poDate.toISOString() : new Date().toISOString(),
      gi_schedule_code: data.scheduleCode || '',
      s_schedule_id: data.scheduleCode || '',
      created_date: new Date().toISOString(),
      last_updated_date: new Date().toISOString(),
      deleted: false,
      com_key: "1",
      TblGoodsinwardheaderinTblGoodsinwarddetailStore: data.items.map(item => {
        const prod = fullProducts.find((p: any) => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
        const prodIdNum = prod ? Number(prod.id) : (Number(item.articleNo) || 1);
        const unitPriceNum = Number(item.unitPrice || 0);
        const giQtyNum = Number(item.giQty || 0);
        return {
          ...(item.id ? { id: item.id } : {}),
          gd_id: item.id || 0,
          gd_product_id: isNaN(prodIdNum) ? 1 : prodIdNum,
          gd_article_no: prod ? (prod.p_article_no || prod.p_code || item.articleNo || '') : (item.articleNo || ''),
          gd_description: item.productName || prod?.p_description || prod?.p_name || '',
          gd_uom: item.uom || '',
          gd_lot_no: item.lotNo || '',
          gd_po_quantity: String(item.poQty || 0),
          gd_gi_quantity: String(giQtyNum),
          gd_balance_qty: String(item.balanceQty || 0),
          gd_challan_qty: String(item.challanQty || 0),
          gd_unit_price: String(unitPriceNum),
          gd_total_amount: String(giQtyNum * unitPriceNum)
        };
      })
    };

    if (isEdit) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const onInvalid = (formErrors: any) => {
    // 1. Check top-level form errors based on label validation
    for (const key of Object.keys(formErrors)) {
      if (key !== 'items' && formErrors[key]?.message) {
        toast.error(formErrors[key].message);
        return;
      }
    }
    // 2. Check items array errors
    if (formErrors?.items) {
      if (typeof formErrors.items?.message === 'string') {
        toast.error(formErrors.items.message);
        return;
      }
      const itemErrors = formErrors.items;
      if (Array.isArray(itemErrors)) {
        for (let i = 0; i < itemErrors.length; i++) {
          const err = itemErrors[i];
          if (err?.articleNo?.message) {
            toast.error(`Row ${i + 1}: ${err.articleNo.message}`);
            return;
          }
          if (err?.giQty?.message) {
            toast.error(`Row ${i + 1}: ${err.giQty.message}`);
            return;
          }
          for (const itemKey of Object.keys(err || {})) {
            if (err[itemKey]?.message) {
              toast.error(`Row ${i + 1}: ${err[itemKey].message}`);
              return;
            }
          }
        }
      }
    }
    toast.error('Please fill in all required fields');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/gi">Goods Inward</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} GI</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Building2 className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Goods Inward' : 'Create Goods Inward'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/gi')}
              className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Back to List
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              {isSubmitting ? (
                <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isEdit ? 'Save Changes' : 'Save Goods Inward'}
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
              {isEdit && (
                <div className="space-y-1.5 text-left">
                  <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">GI Code</Label>
                  <Input
                    {...register('giCode')}
                    className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                    readOnly
                    disabled
                  />
                </div>
              )}

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">GI Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {selectedGiDate ? format(selectedGiDate, "dd-MM-yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedGiDate}
                      onSelect={(date) => date && setValue('giDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Store / Warehouse <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('storeName')}
                  onChange={(val) => setValue('storeName' as any, val)}
                  placeholder="Select Store"
                />
                {errors.storeName && <p className="text-[11px] text-rose-500 mt-1">{errors.storeName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier Name <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={companyOptions}
                  value={watch('supplierName')}
                  onChange={(val) => handleSupplierChange(val)}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierName.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">PO Reference Code <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={poOptions}
                  value={watch('poCode')}
                  onChange={(val) => handlePoChange(val)}
                  placeholder={
                    !watch('supplierName')
                      ? "Select Supplier First"
                      : isLoadingPos
                      ? "Loading Purchase Orders..."
                      : "Select PO Code"
                  }
                  disabled={!watch('supplierName') || isLoadingPos}
                />
                {errors.poCode && <p className="text-[11px] text-rose-500 mt-1">{errors.poCode.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">PO Date</Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {selectedPoDate ? format(selectedPoDate, "dd-MM-yyyy") : "Pick PO date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedPoDate}
                      onSelect={(date) => date && setValue('poDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier Invoice No</Label>
                <Input
                  {...register('supplierInvoiceNo')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium font-mono font-bold"
                  placeholder="Enter Supplier Invoice No"
                />
                {errors.supplierInvoiceNo && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierInvoiceNo.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Schedule Code</Label>
                <CustomSearchSelect
                  options={scheduleOptions}
                  value={watch('scheduleCode') || ''}
                  onChange={(val) => {
                    setValue('scheduleCode' as any, val);
                    if (val) {
                      const matchedSched = supplierSchedules.find((s: any) =>
                        String(s.id) === String(val) ||
                        s.schedule_code === val ||
                        s.sh_code === val ||
                        s.code === val
                      );
                      if (matchedSched) {
                        const schedInvoice =
                          matchedSched.supplier_invoice_no ||
                          matchedSched.invoice_no ||
                          matchedSched.s_challan_no ||
                          matchedSched.challan_no ||
                          matchedSched.sh_challan_no ||
                          matchedSched.sh_invoice_no ||
                          matchedSched.gi_challan_no ||
                          matchedSched.supplierInvoiceNo ||
                          matchedSched.s_supplier_invoice_no ||
                          '';
                        if (schedInvoice) {
                          setValue('supplierInvoiceNo', String(schedInvoice));
                        }
                      }
                    }
                  }}
                  placeholder={
                    !watch('poCode')
                      ? "Select PO Reference First"
                      : isLoadingSchedules
                      ? "Loading schedules..."
                      : "Select Schedule Code"
                  }
                  disabled={!watch('poCode') || isLoadingSchedules}
                  allowCustom
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Received By</Label>
                <Input
                  {...register('receivedBy')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Receiver name / ID"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Goods Inward Item Details Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Item Details
            </CardTitle>
            <Button
              type="button"
              size="sm"
              className="gap-1.5 h-9 text-white font-semibold transition-all active:scale-95 text-xs px-4 rounded-full shadow-sm hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: primaryColor }}
              onClick={handleAddItem}
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[1300px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                    <TableHead className="w-14 px-3 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[280px] min-w-[240px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-[240px] min-w-[200px] px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Description</TableHead>
                    <TableHead className="w-20 min-w-[70px] px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="w-28 min-w-[110px] px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Lot / Batch No</TableHead>
                    <TableHead className="w-24 min-w-[85px] text-right px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">PO Qty</TableHead>
                    <TableHead className="w-24 min-w-[85px] text-right px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Challan Qty</TableHead>
                    <TableHead className="w-24 min-w-[85px] text-right px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">GI Qty <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-28 min-w-[95px] text-right px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Unit Price</TableHead>
                    <TableHead className="w-28 min-w-[100px] text-right px-3 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Total</TableHead>
                    <TableHead className="w-24 min-w-[85px] text-right px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Balance Qty</TableHead>
                    <TableHead className="w-14 text-center px-2 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => {
                    const currentItem = watchedItems[index];
                    const itemGiQty = Number(currentItem?.giQty) || 0;
                    const itemUnitPrice = Number(currentItem?.unitPrice) || 0;
                    const lineTotal = itemGiQty * itemUnitPrice;

                    return (
                      <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                        <TableCell className="px-3 py-3 text-xs text-slate-400 font-bold text-center border-r font-mono">
                          {index + 1}
                        </TableCell>
                        <TableCell className="p-2 w-[280px] min-w-[240px]">
                          <CustomSearchSelect
                            options={rowProductOptionsMap[index] ?? productOptions}
                            value={watch(`items.${index}.articleNo`)}
                            onChange={(val) => {
                              const prod = fullProducts.find((p: any) => String(p.id) === val);
                              if (prod) {
                                setValue(`items.${index}.articleNo` as any, String(prod.id));
                                setValue(`items.${index}.productName` as any, prod.p_description || prod.p_name || '');
                                setValue(`items.${index}.uom` as any, getProductUom(prod));
                                if (prod.p_base_price) {
                                  setValue(`items.${index}.unitPrice` as any, Number(prod.p_base_price));
                                }
                              } else {
                                setValue(`items.${index}.articleNo` as any, val);
                              }
                            }}
                            placeholder="Select Product"
                            allowCustom
                          />
                          {errors.items?.[index]?.articleNo && (
                            <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>
                          )}
                        </TableCell>
                        <TableCell className="p-2 w-[240px] min-w-[200px]">
                          <Input
                            {...register(`items.${index}.productName`)}
                            className="h-9 bg-white border-slate-200 text-xs font-medium"
                            placeholder="Product description"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-20 min-w-[70px]">
                          <Input
                            {...register(`items.${index}.uom`)}
                            className="h-9 bg-slate-50 border-slate-100 text-slate-600 text-xs font-bold font-mono text-center px-1"
                            placeholder="UOM"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-28 min-w-[110px]">
                          <Input
                            {...register(`items.${index}.lotNo`)}
                            className="h-9 bg-white border-slate-200 text-xs font-medium font-mono"
                            placeholder="LOT-1001"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-24 min-w-[85px]">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.poQty`, { valueAsNumber: true })}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setValue(`items.${index}.poQty`, val);
                              const giQ = Number(watch(`items.${index}.giQty`)) || 0;
                              setValue(`items.${index}.balanceQty`, Math.max(0, val - giQ));
                            }}
                            className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-24 min-w-[85px]">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.challanQty`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.challanQty`, val);
                              }
                            })}
                            className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-24 min-w-[85px]">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.giQty`, { valueAsNumber: true })}
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setValue(`items.${index}.giQty`, val);
                              const poQ = Number(watch(`items.${index}.poQty`)) || Number(watch(`items.${index}.challanQty`)) || 0;
                              if (poQ > 0) {
                                setValue(`items.${index}.balanceQty`, Math.max(0, poQ - val));
                              }
                            }}
                            className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.giQty && "border-rose-500")}
                          />
                        </TableCell>
                        <TableCell className="p-2 w-28 min-w-[95px]">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            placeholder="0.00"
                            {...register(`items.${index}.unitPrice`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.unitPrice`, val);
                              }
                            })}
                            className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="p-2 w-28 min-w-[100px] text-right font-mono font-bold text-xs text-slate-800">
                          {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="p-2 w-24 min-w-[85px]">
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.balanceQty`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.balanceQty`, val);
                              }
                            })}
                            className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="text-center p-2 w-14">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn("h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer", fields.length === 1 && "invisible")}
                            onClick={() => remove(index)}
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
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding Goods Inward items.</p>
              </div>
            )}

            {/* Table Footer Summary */}
            <div className="bg-slate-50/80 dark:bg-slate-800/40 py-3.5 px-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center text-slate-500 text-xs font-semibold">
                <Info className="h-4 w-4 mr-2 shrink-0" style={{ color: primaryColor }} />
                Note: Fields marked with <span className="text-rose-500 mx-1 font-bold">*</span> are required.
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Total Items: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{totalItemsCount}</span>
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Total PO Qty: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{totalPoQuantity.toLocaleString()}</span>
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Total GI Qty: <span className="font-mono text-slate-900 dark:text-white font-extrabold text-sm">{totalGiQuantity.toLocaleString()}</span>
                </div>
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Grand Total: <span className="font-mono font-black text-base ml-1" style={{ color: primaryColor }}>
                    {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
