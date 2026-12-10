import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { apiClient } from '@/lib/api-client';
import { storeMasterService } from '@/services/config/storeMasterService';
import { dropdownService } from '@/services/dropdownService';
import { storeItemTransferService } from '@/services/store/storeServices';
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

const resolveUomString = (uomSource: any, productSource?: any): string => {
  if (uomSource && typeof uomSource === 'object') {
    const val = uomSource.uom_name || uomSource.name || uomSource.uom_code || uomSource.label;
    if (val) return String(val);
  }
  if (typeof uomSource === 'string' && uomSource.trim() !== '' && isNaN(Number(uomSource))) {
    return uomSource.trim();
  }
  if (productSource) {
    if (typeof productSource.p_uom === 'object' && productSource.p_uom !== null) {
      const val = productSource.p_uom.uom_name || productSource.p_uom.name || productSource.p_uom.uom_code;
      if (val) return String(val);
    }
    if (typeof productSource.p_uom === 'string' && productSource.p_uom.trim() !== '' && isNaN(Number(productSource.p_uom))) {
      return productSource.p_uom.trim();
    }
    if (productSource.uom_name) return String(productSource.uom_name);
    if (productSource.p_packing_quantity_uom) return String(productSource.p_packing_quantity_uom);
    if (typeof productSource.uom === 'string' && productSource.uom.trim() !== '') return productSource.uom.trim();
  }
  return '';
};

const fetchAvailableBalance = async (productId: string | number, fromStoreId?: string | number): Promise<{ balance: number | null; uom?: string }> => {
  if (!productId) return { balance: 0 };
  try {
    const params: any = { product_id: productId };
    if (fromStoreId) {
      params.store_id = fromStoreId;
    }
    const res: any = await apiClient.get('/api/storeapp/available-balance/', { params });
    const data = res?.data !== undefined ? res.data : res;
    const balance =
      data?.available_quantity ??
      data?.available_balance ??
      data?.available_stock ??
      data?.data?.available_quantity ??
      data?.data?.available_balance ??
      data?.data?.available_stock ??
      (Array.isArray(data?.results) ? data.results[0]?.available_quantity : null) ??
      (Array.isArray(data) ? data[0]?.available_quantity : null);

    const uom = data?.uom || data?.data?.uom || (Array.isArray(data?.results) ? data.results[0]?.uom : null);

    let parsedBalance: number | null = null;
    if (balance !== undefined && balance !== null && !isNaN(Number(balance))) {
      parsedBalance = Number(balance);
    }
    return { balance: parsedBalance, uom: uom ? String(uom) : undefined };
  } catch (err) {
    console.warn('Failed to fetch available balance for product:', productId, err);
  }
  return { balance: null };
};

const transferSchema = z.object({
  transferCode: z.string().optional(),
  transferDate: z.date(),
  fromStore: z.string().min(1, 'From Store is required'),
  toStore: z.string().min(1, 'To Store is required'),
  receivedBy: z.string().optional(),
  transferNote: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Article No is required'),
    productName: z.string().optional(),
    uom: z.string().optional(),
    transferQty: z.coerce.number().min(0, 'Quantity must be at least 0'),
    availableQty: z.coerce.number().optional()
  })).min(1, 'At least one line item is required')
});

type FormValues = z.infer<typeof transferSchema>;

export default function ItemTransferCreatePage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();

  const [products, setProducts] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: storeDropdownRes } = useQuery({
    queryKey: ['storeMasterDropdown'],
    queryFn: () => dropdownService.getStoreDetailsDropdown()
  });

  const storeOptions = React.useMemo(() => {
    const rawStores = storeDropdownRes?.data || storeDropdownRes || stores;
    const storeList = Array.isArray(rawStores) ? rawStores : (rawStores?.results || []);
    return storeList.map((s: any) => ({
      label: s.sm_name || s.store_name || s.name || `Store ${s.id}`,
      value: String(s.id)
    }));
  }, [storeDropdownRes, stores]);

  const { data: productsDropdownRes } = useQuery({
    queryKey: ['productsDropdown'],
    queryFn: () => dropdownService.getProducts()
  });

  const fullProducts = React.useMemo(() => {
    const prodRes = productsDropdownRes?.data || productsDropdownRes || products;
    return Array.isArray(prodRes) ? prodRes : prodRes?.results || [];
  }, [productsDropdownRes, products]);

  const { data: dropdownsData } = useDropdownsQuery();

  const userOptions = React.useMemo(() => {
    const spRes = dropdownsData?.spRes;
    const spData = Array.isArray(spRes) ? spRes : (spRes?.data || spRes?.results || []);
    const mapped = spData.map((item: any) => {
      const name = item.display_name || item.sp_name || item.name || item.username || (item.first_name ? `${item.first_name} ${item.last_name || ''}`.trim() : String(item.id));
      return {
        label: name,
        value: name
      };
    });

    if (!mapped.some((u: any) => u.value.toLowerCase() === 'admin')) {
      mapped.unshift({ label: 'admin', value: 'admin' });
    }
    return mapped;
  }, [dropdownsData?.spRes]);

  const productOptions = React.useMemo(() => {
    return (products.length > 0 ? products : fullProducts).map((p: any) => ({
      label: `${p.p_code || p.p_article_no || ''} - ${p.p_name || p.name || String(p.id)}`.replace(/^- /, ''),
      value: String(p.id)
    }));
  }, [products, fullProducts]);

  const form = useForm<FormValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      transferCode: 'Auto-Generated',
      transferDate: new Date(),
      fromStore: '',
      toStore: '',
      receivedBy: '',
      items: [{ articleNo: '', productName: '', uom: '', transferQty: 0, availableQty: 0 }]
    }
  });

  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const watchedItems = watch('items') || [];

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
    append({ articleNo: '', productName: '', uom: '', transferQty: 0, availableQty: 0 });
  };

  useEffect(() => {
    dropdownService.getProducts().then(setProducts).catch(console.error);
    dropdownService.getStoreDetailsDropdown().then(res => {
      const list = res?.data || res || [];
      setStores(Array.isArray(list) ? list : (list?.results || []));
    }).catch(console.error);
  }, []);

  const selectedFromStore = watch('fromStore');
  useEffect(() => {
    if (!selectedFromStore) return;
    const currentItems = watch('items') || [];
    currentItems.forEach((it, idx) => {
      if (it.articleNo) {
        fetchAvailableBalance(it.articleNo, selectedFromStore).then((res) => {
          if (res.balance !== null) {
            setValue(`items.${idx}.availableQty` as any, res.balance);
          }
          if (res.uom && !watch(`items.${idx}.uom`)) {
            setValue(`items.${idx}.uom` as any, res.uom);
          }
        });
      }
    });
  }, [selectedFromStore]);

  const { data: transferRes } = useQuery({
    queryKey: ['storeItemTransfer', id],
    queryFn: () => storeItemTransferService.getById(id!),
    enabled: isEdit && fullProducts.length > 0,
  });

  const initialValuesRef = useRef<any>(null);

  useEffect(() => {
    if (isEdit && transferRes && !initialValuesRef.current) {
      const trfData = transferRes?.data?.data || transferRes?.data || transferRes;
      const rawTrf = Array.isArray(trfData) ? trfData[0] : (trfData?.results ? trfData.results[0] : trfData);
      if (rawTrf) {
        initialValuesRef.current = rawTrf;
        setValue('transferCode', rawTrf.transferCode || rawTrf.it_code || '');
        if (rawTrf.transferDate || rawTrf.it_transfer_date) setValue('transferDate', new Date(rawTrf.transferDate || rawTrf.it_transfer_date));

        const rawFromStore = rawTrf.fromStore || rawTrf.it_transfer_from_store;
        const fromStoreId = typeof rawFromStore === 'object' && rawFromStore !== null ? String(rawFromStore.id || rawFromStore.sm_id || '') : String(rawFromStore || '');
        if (fromStoreId) setValue('fromStore', fromStoreId);

        const rawToStore = rawTrf.toStore || rawTrf.it_transfer_to_store;
        const toStoreId = typeof rawToStore === 'object' && rawToStore !== null ? String(rawToStore.id || rawToStore.sm_id || '') : String(rawToStore || '');
        if (toStoreId) setValue('toStore', toStoreId);

        const rawRec = rawTrf.receivedBy || rawTrf.it_transfer_received_by;
        const recVal = typeof rawRec === 'object' && rawRec !== null ? String(rawRec.display_name || rawRec.username || rawRec.name || rawRec.id || '') : String(rawRec || '');
        if (recVal) setValue('receivedBy', recVal);

        if (rawTrf.transferNote || rawTrf.it_transfer_note) setValue('transferNote', String(rawTrf.transferNote || rawTrf.it_transfer_note));

        const details = rawTrf.items || rawTrf.TblItemtransfersStoreinTblItemtransfersdetailsStore || [];
        if (details.length > 0) {
          const mappedItems = details.map((det: any) => {
            const prodId = String(det.articleNo || det.td_product_id?.id || det.td_product_id || '');
            const prodObj = fullProducts.find((p: any) => String(p.id) === prodId);
            const dynUom = resolveUomString(det.uom || det.gd_uom, prodObj);
            return {
              id: det.id,
              articleNo: prodId,
              productName: det.productName || prodObj?.p_description || prodObj?.p_name || '',
              uom: dynUom,
              transferQty: Number(det.transferQty ?? det.gd_transfer_qty ?? 0),
              availableQty: Number(det.availableQty ?? det.gd_transfer_available_qty ?? prodObj?.p_packing_quantity ?? prodObj?.p_quantity ?? 0)
            };
          });
          setValue('items', mappedItems);

          // Refresh live available balances from endpoint
          mappedItems.forEach((it: any, idx: number) => {
            if (it.articleNo) {
              fetchAvailableBalance(it.articleNo, fromStoreId).then(res => {
                if (res.balance !== null) {
                  setValue(`items.${idx}.availableQty` as any, res.balance);
                }
                if (res.uom && !watch(`items.${idx}.uom`)) {
                  setValue(`items.${idx}.uom` as any, res.uom);
                }
              });
            }
          });
        }
      }
    }
  }, [transferRes, isEdit, setValue, fullProducts]);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const selectedArticles = data.items.map(it => String(it.articleNo).trim().toLowerCase()).filter(Boolean);
      if (new Set(selectedArticles).size !== selectedArticles.length) {
        setIsSubmitting(false);
        toast.error('Duplicate products are not allowed. Please select unique products for each row.');
        return;
      }

      for (let i = 0; i < data.items.length; i++) {
        const it = data.items[i];
        if (Number(it.transferQty || 0) < 0 || Number(it.availableQty || 0) < 0) {
          setIsSubmitting(false);
          toast.error(`Row ${i + 1}: Quantities cannot be negative.`);
          return;
        }
      }
      const rawUserId = localStorage.getItem('userId') || localStorage.getItem('user_id') || useAuthStore.getState().user?.id || useAuthStore.getState().user?.user_id;
      const currentUserId = rawUserId && !isNaN(parseInt(String(rawUserId), 10)) && parseInt(String(rawUserId), 10) > 0 ? parseInt(String(rawUserId), 10) : 1;

      if (isEdit && initialValuesRef.current) {
        const initial = initialValuesRef.current;
        const patchPayload: any = { id: Number(id) || id };

        if (data.transferCode !== (initial.it_code || initial.transferCode)) {
          patchPayload.it_code = data.transferCode;
        }

        const newDate = data.transferDate.toISOString();
        if (newDate !== (initial.it_transfer_date || initial.transferDate)) {
          patchPayload.it_transfer_date = newDate;
        }

        if ((data.receivedBy || '') !== (initial.it_transfer_received_by || initial.receivedBy || '')) {
          patchPayload.it_transfer_received_by = data.receivedBy || '';
        }

        if ((data.transferNote || '') !== (initial.it_transfer_note || initial.transferNote || '')) {
          patchPayload.it_transfer_note = data.transferNote || '';
        }

        if (data.fromStore && Number(data.fromStore) !== Number(initial.it_transfer_from_store?.id || initial.it_transfer_from_store)) {
          patchPayload.it_transfer_from_store = Number(data.fromStore);
        }

        if (data.toStore && Number(data.toStore) !== Number(initial.it_transfer_to_store?.id || initial.it_transfer_to_store)) {
          patchPayload.it_transfer_to_store = Number(data.toStore);
        }

        const initialDetails = initial.TblItemtransfersStoreinTblItemtransfersdetailsStore || initial.items || [];
        const itemsChanged = data.items.length !== initialDetails.length || data.items.some((item, index) => {
          const orig = initialDetails[index];
          if (!orig) return true;
          return (
            Number(item.articleNo) !== Number(orig.td_product_id?.id || orig.td_product_id || orig.articleNo) ||
            Number(item.transferQty) !== Number(orig.gd_transfer_qty || orig.transferQty) ||
            Number(item.availableQty) !== Number(orig.gd_transfer_available_qty || orig.availableQty)
          );
        });

        if (itemsChanged) {
          patchPayload.TblItemtransfersStoreinTblItemtransfersdetailsStore = data.items.map(item => {
            const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
            const prodIdNum = prodObj ? Number(prodObj.id) : (Number(item.articleNo) || 1);
            return {
              ...(item.id ? { id: item.id } : {}),
              td_id: item.id || 0,
              gd_article_no: item.articleNo || prodObj?.p_article_no || '',
              gd_uom: item.uom || '',
              gd_transfer_qty: String(item.transferQty ?? 0),
              gd_transfer_available_qty: String(item.availableQty ?? 0),
              td_pid: Number(id),
              td_product_id: isNaN(prodIdNum) ? 1 : prodIdNum
            };
          });
        }

        await storeItemTransferService.update(id!, patchPayload);
        toast.success('Item Transfer updated successfully!');
        queryClient.invalidateQueries({ queryKey: ['storeItemTransfers'] });
        navigate('/store/transfer');
        return;
      }

      const payload = {
        TblItemtransfersStoreinTblItemtransfersdetailsStore: data.items.map(item => {
          const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
          const prodIdNum = prodObj ? Number(prodObj.id) : (Number(item.articleNo) || 1);
          return {
            ...(item.id ? { id: item.id } : {}),
            td_id: item.id || 0,
            gd_article_no: item.articleNo || prodObj?.p_article_no || '',
            gd_uom: item.uom || '',
            gd_transfer_qty: String(item.transferQty ?? 0),
            gd_transfer_available_qty: String(item.availableQty ?? 0),
            td_pid: isEdit ? Number(id) : null,
            td_product_id: isNaN(prodIdNum) ? 1 : prodIdNum
          };
        }),
        it_code: (data.transferCode && data.transferCode !== 'Auto-Generated') ? data.transferCode : `TRF-${Math.floor(1000 + Math.random() * 9000)}`,
        it_transfer_date: data.transferDate.toISOString(),
        it_transfer_received_by: data.receivedBy || '',
        it_transfer_note: data.transferNote || '',
        created_date: new Date().toISOString(),
        last_updated_date: new Date().toISOString(),
        deleted: false,
        com_key: "1",
        it_gi_no: "",
        it_transfer_type: "Store Transfer",
        it_transfer_from_store: Number(data.fromStore) || 1,
        it_transfer_to_store: Number(data.toStore) || 1,
        created_by: currentUserId,
        last_updated_by: currentUserId
      };

      if (isEdit) {
        await storeItemTransferService.update(id!, payload);
        toast.success('Item Transfer updated successfully!');
      } else {
        await storeItemTransferService.create(payload);
        toast.success('Item Transfer created successfully!');
      }
      queryClient.invalidateQueries({ queryKey: ['storeItemTransfers'] });
      navigate('/store/transfer');
    } catch (error) {
      console.error(error);
      toast.error('Failed to submit Item Transfer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedDate = watch('transferDate');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Header & Actions */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <Breadcrumb>
              <BreadcrumbList className="text-xs font-bold uppercase">
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/transfer">Item Transfers</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Transfer</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <Building2 className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Item Transfer' : 'Create Item Transfer'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/transfer')}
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
              {isEdit ? 'Save Changes' : 'Save Transfer'}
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
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Transfer Code <span className="text-rose-500">*</span></Label>
                <Input
                  {...register('transferCode')}
                  className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Transfer Date <span className="text-rose-500">*</span></Label>
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button variant="outline" className="w-full h-9 justify-between text-left font-normal bg-white border-slate-200 text-xs shadow-none font-bold" />
                    }
                  >
                    {selectedDate ? format(selectedDate, "dd-MM-yyyy") : "Pick date"}
                    <CalendarIcon className="h-4 w-4 opacity-50" />
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(date) => date && setValue('transferDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">From Store (Source) <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('fromStore')}
                  onChange={(val) => setValue('fromStore' as any, val)}
                  placeholder="Select Source Store"
                />
                {errors.fromStore && <p className="text-[11px] text-rose-500 mt-1">{errors.fromStore.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">To Store (Destination) <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('toStore')}
                  onChange={(val) => setValue('toStore' as any, val)}
                  placeholder="Select Target Store"
                />
                {errors.toStore && <p className="text-[11px] text-rose-500 mt-1">{errors.toStore.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Received By <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={userOptions}
                  value={watch('receivedBy')}
                  onChange={(val) => setValue('receivedBy' as any, val)}
                  placeholder="Select Receiver"
                />
                {errors.receivedBy && <p className="text-[11px] text-rose-500 mt-1">{errors.receivedBy.message}</p>}
              </div>

              <div className="space-y-1.5 text-left lg:col-span-3">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Transfer Notes / Remarks</Label>
                <Input
                  {...register('transferNote')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter transfer instructions or reason"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Transfer Item Details Table Card */}
        {/* Transfer Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Transfer Items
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
              <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[350px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="min-w-[200px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product Description</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Available Qty</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Transfer Qty <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => (
                    <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                      <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                      <TableCell className="p-3 w-[350px] max-w-[350px]">
                        <CustomSearchSelect
                          options={rowProductOptionsMap[index] ?? productOptions}
                          value={watch(`items.${index}.articleNo`)}
                          onChange={async (val) => {
                            const prod = fullProducts.find((p: any) => String(p.id) === val);
                            if (prod) {
                              const dynUom = resolveUomString(prod.p_uom, prod);
                              const dynQty = prod.p_quantity !== undefined && prod.p_quantity !== null && Number(prod.p_quantity) > 0
                                ? Number(prod.p_quantity)
                                : (prod.p_packing_quantity !== undefined && prod.p_packing_quantity !== null && Number(prod.p_packing_quantity) > 0
                                    ? Number(prod.p_packing_quantity)
                                    : 0);

                              setValue(`items.${index}.articleNo` as any, String(prod.id));
                              setValue(`items.${index}.productName` as any, prod.p_description || prod.p_name || '');
                              setValue(`items.${index}.uom` as any, dynUom);
                              setValue(`items.${index}.transferQty` as any, dynQty);

                              const currentFromStore = watch('fromStore');
                              const balRes = await fetchAvailableBalance(prod.id, currentFromStore);
                              if (balRes.balance !== null) {
                                setValue(`items.${index}.availableQty` as any, balRes.balance);
                              } else {
                                const fallbackAvail = prod.p_packing_quantity !== undefined && prod.p_packing_quantity !== null
                                  ? Number(prod.p_packing_quantity)
                                  : Number(prod.p_quantity || 0);
                                setValue(`items.${index}.availableQty` as any, fallbackAvail);
                              }
                              if (balRes.uom && (!dynUom || dynUom === '')) {
                                setValue(`items.${index}.uom` as any, balRes.uom);
                              }
                            } else {
                              setValue(`items.${index}.articleNo` as any, '');
                              setValue(`items.${index}.productName` as any, '');
                              setValue(`items.${index}.uom` as any, '');
                              setValue(`items.${index}.transferQty` as any, 0);
                              setValue(`items.${index}.availableQty` as any, 0);
                            }
                          }}
                          placeholder="Select Product"
                        />
                        {errors.items?.[index]?.articleNo && <p className="text-[11px] text-rose-500 mt-1">{errors.items[index]?.articleNo?.message}</p>}
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.uom`)}
                          className="h-9 bg-slate-50 border-slate-100 text-slate-500 text-xs font-bold font-mono text-center"
                          readOnly
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          {...register(`items.${index}.productName`)}
                          className="h-9 bg-white border-slate-200 text-xs font-medium"
                          placeholder="Product description"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.availableQty`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setValue(`items.${index}.availableQty`, val);
                            }
                          })}
                          className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                        />
                      </TableCell>
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          onKeyDown={blockNegativeKey}
                          onPaste={handlePastePositiveOnly}
                          {...register(`items.${index}.transferQty`, {
                            valueAsNumber: true,
                            onChange: (e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setValue(`items.${index}.transferQty`, val);
                            }
                          })}
                          className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.transferQty && "border-rose-500")}
                        />
                      </TableCell>
                      <TableCell className="text-center p-3">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn("h-8 w-8 text-slate-400 hover:text-rose-600 transition-colors", fields.length === 1 && "invisible")}
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding transfer items.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
