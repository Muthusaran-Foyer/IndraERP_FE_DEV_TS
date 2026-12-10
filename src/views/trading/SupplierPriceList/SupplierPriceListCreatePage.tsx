import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useQuery } from '@tanstack/react-query';
import {
  Save,
  ArrowLeft,
  Info,
  DollarSign,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from '@/components/ui/card';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useStore } from '@/store/useStore';
import { toast } from 'sonner';
import { dropdownService } from '@/services/dropdownService';
import { supplierPriceListService } from '@/services/trading/supplierPriceListService';

const toPk = (val: any, fallback: number): number => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'number') return !isNaN(val) && val > 0 ? val : fallback;
  if (typeof val === 'object') {
    const pk = val.id ?? val.pk ?? val.user_id ?? val.userId;
    if (pk !== undefined && pk !== null && pk !== '') {
      const parsed = parseInt(String(pk), 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return fallback;
  }
  const parsed = parseInt(String(val), 10);
  return !isNaN(parsed) && parsed > 0 ? parsed : fallback;
};

const priceListSchema = z.object({
  priceListCode: z.string().min(1, 'Code is required'),
  supplierName: z.string().min(1, 'Supplier is required'),
  status: z.string().min(1, 'Status is required'),
  items: z.array(z.object({
    productSelection: z.string().min(1, 'Product is required'),
    articleNo: z.string().optional(),
    uom: z.string().optional(),
    price: z.preprocess(
      (val) => (val === '' || val === undefined || val === null || (typeof val === 'number' && Number.isNaN(val)) ? undefined : Number(val)),
      z.number({ message: 'Unit price is required' })
        .min(0, 'Unit price cannot be negative')
    ),
  })).min(1, 'At least one product is required')
});

type FormValues = z.infer<typeof priceListSchema>;

export default function TradingSupplierPriceListCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load existing supplier price list details (if editing)
  const { data: priceListData, isLoading: loadingPriceList } = useQuery({
    queryKey: ['tradingSupplierPriceList', id],
    queryFn: () => supplierPriceListService.getPriceListById(id!),
    enabled: isEdit,
  });

  // Dropdowns fetching
  const { data: compData } = useQuery({
    queryKey: ['companies'],
    queryFn: () => dropdownService.getSuppliers()
  });

  const { data: prodData } = useQuery({
    queryKey: ['products'],
    queryFn: () => dropdownService.getProducts()
  });

  const companiesList = useMemo(() => {
    return Array.isArray(compData) ? compData : compData?.data || [];
  }, [compData]);

  const suppliers = useMemo(() => {
    return companiesList.map((item: any) => ({
      label: item.label || item.com_displayname || item.name || item.com_name || String(item.id),
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [companiesList]);

  const fullProducts = useMemo(() => {
    return Array.isArray(prodData) ? prodData : prodData?.data || [];
  }, [prodData]);

  const productsList = useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: `${item.p_name || item.name} (${item.p_code || item.code || 'N/A'})`,
      value: item.value !== undefined ? String(item.value) : String(item.id)
    }));
  }, [fullProducts]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(priceListSchema) as any,
    defaultValues: {
      priceListCode: 'Auto-generated',
      supplierName: '',
      status: '',
      items: [
        { productSelection: '', articleNo: '', uom: '', price: '' as any }
      ]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items'
  });

  const watchedItems = useWatch({ control, name: 'items' }) || [];

  const canAddRow = useMemo(() => {
    if (!watchedItems || watchedItems.length === 0) return false;
    return watchedItems.every((item: any) => {
      const hasProduct = Boolean(item?.productSelection && String(item.productSelection).trim() !== '');
      const pVal = item?.price;
      const isPriceBlank = pVal === undefined || pVal === null || String(pVal).trim() === '';
      const hasValidPrice = !isPriceBlank && !isNaN(Number(pVal)) && Number(pVal) >= 0;

      return hasProduct && hasValidPrice;
    });
  }, [watchedItems]);

  const handleAddRow = () => {
    if (!canAddRow) {
      toast.error("Please fill Product and Unit Price before adding a new row.");
      return;
    }
    append({ productSelection: '', articleNo: '', uom: '', price: '' as any });
  };

  const getAvailableProducts = (rowIndex: number) => {
    const currentVal = String(watchedItems?.[rowIndex]?.productSelection || '');
    const selectedOtherProductIds = new Set(
      (watchedItems || [])
        .map((item: any, idx: number) => (idx !== rowIndex ? String(item?.productSelection || '') : ''))
        .filter((val: string) => val !== '')
    );

    return productsList.filter(
      (prod: any) => String(prod.value) === currentVal || !selectedOtherProductIds.has(String(prod.value))
    );
  };

  const initialValuesRef = useRef<any>(null);

  // Sync edit data to form values
  useEffect(() => {
    if (isEdit && priceListData) {
      let data = priceListData?.data !== undefined ? priceListData.data : priceListData;
      if (data && typeof data === 'object' && Array.isArray(data.results)) {
        data = data.results[0];
      } else if (Array.isArray(data)) {
        data = data[0];
      }

      if (data) {
        const code = data.spl_code || data.code || 'Auto-generated';
        const supplierVal = String(data.spl_supplier_key?.id || data.spl_supplier_key || '');

        setValue('priceListCode', code);
        setValue('supplierName', supplierVal);

        const details = data.sld_idinTblSupplierpricelistTrading || data.details || data.items || [];
        let mappedItems: any[] = [];
        let statusVal = data.spl_status || 'Active';
        if (details) {
          const detailArray = Array.isArray(details) ? details : [details];
          mappedItems = detailArray.map((detail: any) => ({
            productSelection: String(detail.sld_product_id?.id || detail.sld_product_id || detail.product_id || ''),
            articleNo: detail.sld_article_no || detail.article_no || '',
            uom: detail.sld_uom || detail.uom || '',
            price: parseFloat(detail.sld_unit_price || detail.price || '0') || 0,
          }));

          setValue('items', mappedItems);
          if (!data.spl_status && detailArray[0]) {
            statusVal = detailArray[0].sld_status !== false ? 'Active' : 'Inactive';
          }
          setValue('status', statusVal);
        }

        const rawCreatedBy = data.created_by || data.spl_created_by;
        const createdBy = rawCreatedBy ? toPk(rawCreatedBy, 0) : null;
        const rawCreatedDate = data.created_date || data.spl_created_date;
        const createdDate = rawCreatedDate ? String(rawCreatedDate).split('T')[0] : null;

        if (!initialValuesRef.current) {
          initialValuesRef.current = {
            priceListCode: code,
            supplierName: supplierVal,
            status: statusVal,
            items: mappedItems,
            created_by: createdBy,
            created_date: createdDate
          };
        }
      }
    }
  }, [priceListData, isEdit, setValue]);

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      const userIdStr = localStorage.getItem('userId') || localStorage.getItem('user_id');
      const parsedUserId = userIdStr ? parseInt(userIdStr, 10) : 1;
      const userId = !isNaN(parsedUserId) && parsedUserId > 0 ? parsedUserId : 1;
      const today = new Date().toISOString().split('T')[0];

      if (isEdit) {
        const initial = initialValuesRef.current;
        const initialCreatedBy = initial?.created_by ? toPk(initial.created_by, userId) : userId;
        const initialCreatedDate = initial?.created_date ? String(initial.created_date).split('T')[0] : today;

        const patchPayload: any = {
          created_by: initialCreatedBy,
          created_date: initialCreatedDate,
          last_updated_by: userId,
          last_updated_date: today,
        };

        if (!initial) {
          if (data.priceListCode !== 'Auto-generated') patchPayload.code = data.priceListCode;
          patchPayload.spl_supplier_key = Number(data.supplierName);
          patchPayload.sld_idinTblSupplierpricelistTrading = data.items.map(item => ({
            sld_product_id: Number(item.productSelection),
            sld_article_no: item.articleNo || '',
            sld_unit_price: String(item.price ?? 0),
            sld_uom: item.uom || '',
            sld_status: data.status === 'Active',
            created_by: userId,
            created_date: today,
            last_updated_by: userId,
            last_updated_date: today,
          }));
        } else {
          if (data.supplierName !== initial.supplierName) {
            patchPayload.spl_supplier_key = Number(data.supplierName);
          }
          if (data.priceListCode !== 'Auto-generated' && data.priceListCode !== initial.priceListCode) {
            patchPayload.code = data.priceListCode;
          }

          const itemsChanged = JSON.stringify(data.items) !== JSON.stringify(initial.items) || data.status !== initial.status;
          if (itemsChanged) {
            patchPayload.sld_idinTblSupplierpricelistTrading = data.items.map(item => ({
              sld_product_id: Number(item.productSelection),
              sld_article_no: item.articleNo || '',
              sld_unit_price: String(item.price ?? 0),
              sld_uom: item.uom || '',
              sld_status: data.status === 'Active',
              created_by: userId,
              created_date: today,
              last_updated_by: userId,
              last_updated_date: today,
            }));
          }
        }

        await supplierPriceListService.updatePriceList(id!, patchPayload);
        toast.success('Supplier price list updated successfully!');
      } else {
        const payload = {
          code: data.priceListCode !== 'Auto-generated' ? data.priceListCode : undefined,
          spl_supplier_key: Number(data.supplierName),
          com_key: 1,
          created_by: userId,
          created_date: today,
          last_updated_by: userId,
          last_updated_date: today,
          sld_idinTblSupplierpricelistTrading: data.items.map(item => ({
            sld_product_id: Number(item.productSelection),
            sld_article_no: item.articleNo || '',
            sld_unit_price: String(item.price ?? 0),
            sld_uom: item.uom || '',
            sld_status: data.status === 'Active',
            created_by: userId,
            created_date: today,
            last_updated_by: userId,
            last_updated_date: today,
          }))
        };
        await supplierPriceListService.createPriceList(payload);
        toast.success('Supplier price list created successfully!');
      }

      navigate('/trading/price-list');
    } catch (error) {
      console.error('Error submitting supplier price list:', error);
      toast.error(isEdit ? 'Failed to update price list' : 'Failed to create price list');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEdit && loadingPriceList) {
    return (
      <div className="h-64 flex flex-col items-center justify-center gap-2 text-slate-500 py-12">
        <div className="h-8 w-8 border-4 border-slate-300 border-t-primary rounded-full animate-spin" style={{ borderTopColor: primaryColor }} />
        <span className="text-sm font-semibold tracking-wider uppercase animate-pulse">Loading Price List details...</span>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-4 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen">
      {/* Header & Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs">
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Indra</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/trading">Trading</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/trading/price-list">Supplier Price List</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{isEdit ? 'Edit Price List' : 'Create Price List'}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2 mt-2">
            <Save className="h-6 w-6 text-indigo-600" /> {isEdit ? 'Edit Price List' : 'Create Price List'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => navigate('/trading/price-list')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Back to list
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
            style={{ backgroundColor: 'var(--primary)' }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isEdit ? 'Save Changes' : 'Save Price List'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Main Info Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5 text-indigo-600" />
              General Information
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-4">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Price List Code</Label>
                <Input
                  {...register('priceListCode')}
                  readOnly
                  className="h-9 bg-slate-50/80 border-slate-200 text-sm shadow-none text-slate-400"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Supplier Name <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={suppliers}
                  value={watch('supplierName')}
                  onChange={(val) => setValue('supplierName', val)}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-red-500 mt-1">{errors.supplierName.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold text-slate-700">Status <span className="text-red-500">*</span></Label>
                <CustomSearchSelect
                  options={[
                    { label: 'Active', value: 'Active' },
                    { label: 'Inactive', value: 'Inactive' }
                  ]}
                  value={watch('status')}
                  onChange={(val) => setValue('status', val, { shouldValidate: true })}
                  placeholder="Select Status"
                />
                {errors.status && <p className="text-[11px] text-red-500 mt-1">{errors.status.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Price List Details Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-2.5 border-b border-slate-100 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              Price Catalog Details
            </CardTitle>
            <Button
              type="button"
              size="sm"
              disabled={!canAddRow}
              onClick={handleAddRow}
              className={cn(
                "gap-1.5 h-8 px-3 shadow-sm text-xs font-semibold rounded-md transition-all",
                !canAddRow
                  ? "bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed border border-slate-300 dark:border-slate-700"
                  : "text-white cursor-pointer hover:opacity-90"
              )}
              style={canAddRow ? { backgroundColor: 'var(--primary)', borderColor: 'var(--primary)' } : undefined}
              title={!canAddRow ? "Please select Product and enter Unit Price before adding more rows" : "Add Product"}
            >
              <Plus className="h-3.5 w-3.5" /> Add Product
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {/* Mobile View (<md) */}
            <div className="block md:hidden p-3 space-y-3">
              {fields.map((field, index) => {
                const hasProduct = !!watch(`items.${index}.productSelection`);
                const curPrice = watch(`items.${index}.price`);

                return (
                  <div
                    key={field.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="font-bold text-xs text-slate-700 dark:text-slate-300 font-mono">
                        Item #{index + 1}
                      </span>
                      <Button
                        variant="ghost"
                        type="button"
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

                    {/* Product */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Product <span className="text-red-500">*</span>
                      </label>
                      <CustomSearchSelect
                        options={getAvailableProducts(index)}
                        value={watch(`items.${index}.productSelection`) ?? ""}
                        onChange={(val) => {
                          setValue(`items.${index}.productSelection` as any, val, { shouldValidate: true, shouldDirty: true });
                          if (val) {
                            const selectedProd = fullProducts.find(p => String(p.id) === val);
                            if (selectedProd) {
                              setValue(`items.${index}.articleNo` as any, selectedProd.p_code || selectedProd.code || `PROD-${selectedProd.id}`, { shouldDirty: true });
                              setValue(`items.${index}.uom` as any, selectedProd.p_uom?.uom_name || selectedProd.uom_name || 'PCS', { shouldDirty: true });
                              const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                              if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice)) && Number(prodPrice) >= 0) {
                                setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true, shouldDirty: true });
                              }
                            }
                          } else {
                            setValue(`items.${index}.articleNo` as any, '', { shouldDirty: true });
                            setValue(`items.${index}.uom` as any, '', { shouldDirty: true });
                            setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                          }
                        }}
                        placeholder="Select Product"
                      />
                      {errors.items?.[index]?.productSelection && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.productSelection?.message}</p>}
                    </div>

                    {/* Article No & UOM */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Article No</label>
                        <Input
                          {...register(`items.${index}.articleNo`)}
                          readOnly
                          placeholder={hasProduct ? "Article No" : "Auto-filled"}
                          className="h-9 border-slate-200 text-sm shadow-none bg-slate-50 text-slate-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">UOM</label>
                        <Input
                          {...register(`items.${index}.uom`)}
                          readOnly
                          placeholder={hasProduct ? "UOM" : "Auto-filled"}
                          className="h-9 border-slate-200 text-sm shadow-none bg-slate-50 text-slate-500"
                        />
                      </div>
                    </div>

                    {/* Unit Price */}
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Unit Price <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <span className={cn("absolute left-3 top-2 text-xs font-semibold", hasProduct ? "text-slate-400" : "text-slate-300")}>$</span>
                        <Input
                          type="number"
                          step="0.0001"
                          min="0"
                          disabled={!hasProduct}
                          value={
                            !hasProduct
                              ? ''
                              : (curPrice !== undefined && curPrice !== null && (curPrice as any) !== '' && !isNaN(Number(curPrice)) ? curPrice : '')
                          }
                          onKeyDown={(e) => {
                            if (e.key === '-' || e.key === 'e' || e.key === 'E') {
                              e.preventDefault();
                            }
                          }}
                          {...register(`items.${index}.price`, {
                            valueAsNumber: true,
                            min: { value: 0, message: 'Unit price cannot be negative' }
                          })}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '') {
                              setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                              return;
                            }
                            const num = parseFloat(val);
                            if (isNaN(num) || num < 0) {
                              setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                            } else {
                              setValue(`items.${index}.price` as any, num, { shouldValidate: true, shouldDirty: true });
                            }
                          }}
                          className={cn(
                            "h-9 pl-6 text-right border-slate-200 text-sm shadow-none font-medium pr-3",
                            !hasProduct ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                            errors.items?.[index]?.price && "border-red-500 focus-visible:ring-red-500"
                          )}
                          placeholder={hasProduct ? "0.0000" : "Select Product first"}
                        />
                      </div>
                      {errors.items?.[index]?.price && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop View (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <Table className="w-full table-fixed min-w-[850px]">
                <TableHeader className="bg-slate-50/80 border-b border-slate-200">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[280px] min-w-[280px] px-4 py-3 text-xs font-semibold text-slate-600">Product <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-[240px] px-4 py-3 text-xs font-semibold text-slate-600">Article No</TableHead>
                    <TableHead className="w-[180px] px-4 py-3 text-xs font-semibold text-slate-600">UOM</TableHead>
                    <TableHead className="w-[150px] px-4 py-3 text-xs font-semibold text-slate-600 text-right">Unit Price <span className="text-red-500">*</span></TableHead>
                    <TableHead className="w-[60px] px-4 py-3 text-center"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => {
                    const hasProduct = !!watch(`items.${index}.productSelection`);
                    const curPrice = watch(`items.${index}.price`);

                    return (
                      <TableRow key={field.id} className="group border-b border-slate-100 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <TableCell className="p-3">
                          <CustomSearchSelect
                            options={getAvailableProducts(index)}
                            value={watch(`items.${index}.productSelection`) ?? ""}
                            onChange={(val) => {
                              setValue(`items.${index}.productSelection` as any, val, { shouldValidate: true, shouldDirty: true });
                              if (val) {
                                const selectedProd = fullProducts.find(p => String(p.id) === val);
                                if (selectedProd) {
                                  setValue(`items.${index}.articleNo` as any, selectedProd.p_code || selectedProd.code || `PROD-${selectedProd.id}`, { shouldDirty: true });
                                  setValue(`items.${index}.uom` as any, selectedProd.p_uom?.uom_name || selectedProd.uom_name || 'PCS', { shouldDirty: true });
                                  const prodPrice = selectedProd.p_base_price ?? selectedProd.price ?? selectedProd.base_price;
                                  if (prodPrice !== undefined && prodPrice !== null && prodPrice !== '' && !isNaN(Number(prodPrice)) && Number(prodPrice) >= 0) {
                                    setValue(`items.${index}.price` as any, Number(prodPrice), { shouldValidate: true, shouldDirty: true });
                                  }
                                }
                              } else {
                                setValue(`items.${index}.articleNo` as any, '', { shouldDirty: true });
                                setValue(`items.${index}.uom` as any, '', { shouldDirty: true });
                                setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                              }
                            }}
                            placeholder="Select Product"
                          />
                          {errors.items?.[index]?.productSelection && <p className="text-[11px] text-red-500 mt-1">{errors.items[index]?.productSelection?.message}</p>}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.articleNo`)}
                            readOnly
                            placeholder={hasProduct ? "Article No" : "Populated after product selection"}
                            title={!hasProduct ? "Populated after selecting a product" : undefined}
                            className={cn(
                              "h-9 border-slate-200 text-sm shadow-none text-slate-500",
                              !hasProduct ? "bg-slate-50/80 text-slate-400 placeholder:text-slate-400" : "bg-slate-50"
                            )}
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            {...register(`items.${index}.uom`)}
                            readOnly
                            placeholder={hasProduct ? "UOM" : "Populated after product selection"}
                            title={!hasProduct ? "Populated after selecting a product" : undefined}
                            className={cn(
                              "h-9 border-slate-200 text-sm shadow-none text-slate-500",
                              !hasProduct ? "bg-slate-50/80 text-slate-400 placeholder:text-slate-400" : "bg-slate-50"
                            )}
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <div>
                            <div className="relative">
                              <span className={cn("absolute left-3 top-2.5 text-xs font-semibold", hasProduct ? "text-slate-400" : "text-slate-300")}>$</span>
                              <Input
                                type="number"
                                step="0.0001"
                                min="0"
                                disabled={!hasProduct}
                                value={
                                  !hasProduct
                                    ? ''
                                    : (curPrice !== undefined && curPrice !== null && (curPrice as any) !== '' && !isNaN(Number(curPrice)) ? curPrice : '')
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
                                {...register(`items.${index}.price`, {
                                  valueAsNumber: true,
                                  min: { value: 0, message: 'Unit price cannot be negative' }
                                })}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === '') {
                                    setValue(`items.${index}.price` as any, '' as any, { shouldValidate: true, shouldDirty: true });
                                    return;
                                  }
                                  const num = parseFloat(val);
                                  if (isNaN(num) || num < 0) {
                                    setValue(`items.${index}.price` as any, 0, { shouldValidate: true, shouldDirty: true });
                                  } else {
                                    setValue(`items.${index}.price` as any, num, { shouldValidate: true, shouldDirty: true });
                                  }
                                }}
                                className={cn(
                                  "h-9 pl-6 text-right border-slate-200 text-sm shadow-none font-medium pr-4",
                                  !hasProduct ? "bg-slate-50/80 text-slate-400 cursor-not-allowed border-slate-200" : "bg-white",
                                  errors.items?.[index]?.price && "border-red-500 focus-visible:ring-red-500"
                                )}
                                placeholder={hasProduct ? "0.0000" : "Select Product first"}
                                title={!hasProduct ? "Please select a product first" : ""}
                              />
                            </div>
                            {errors.items?.[index]?.price && <p className="text-[11px] text-red-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                          </div>
                        </TableCell>
                        <TableCell className="text-center p-3">
                          <Button
                            variant="ghost"
                            type="button"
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
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
