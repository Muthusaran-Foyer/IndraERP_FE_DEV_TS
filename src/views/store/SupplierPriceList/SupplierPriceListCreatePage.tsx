import React, { useState, useEffect } from 'react';
import { useNavigate, NavLink, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDropdownsQuery } from '@/hooks/useDropdownsQuery';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  Plus, 
  Trash2, 
  Save, 
  ArrowLeft,
  Package,
  Info,
  DollarSign,
  FileText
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
import { motion } from 'motion/react';
import { storeSupplierPriceListService } from '@/services/store/storeServices';
import { dropdownService } from '@/services/dropdownService';
import { blockNegativeKey, handlePastePositiveOnly } from '@/utils/formValidationUtils';

const priceListSchema = z.object({
  priceListCode: z.string().optional(),
  supplierName: z.string().min(1, 'Supplier is required'),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Product/Article is required'),
    productName: z.string().optional(),
    uom: z.string().optional(),
    price: z.number({ message: 'Price is required' }).min(0, 'Price cannot be negative'),
  })).min(1, 'At least one item is required'),
});

type FormValues = z.infer<typeof priceListSchema>;

export default function StoreSupplierPriceListCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();

  // Fetch Supplier dropdown directly from /api/agencyapp/company/supplier-dropdown/
  const { data: supplierDropdownRes } = useQuery({
    queryKey: ['agencySupplierDropdown'],
    queryFn: () => dropdownService.getSupplierDropdown(),
  });

  const suppliers = React.useMemo(() => {
    const rawData =
      supplierDropdownRes?.data?.results ||
      supplierDropdownRes?.data ||
      supplierDropdownRes?.results ||
      supplierDropdownRes;
    const list = Array.isArray(rawData) ? rawData : [];

    if (list.length === 0) {
      const compRes = dropdownsData?.compRes;
      const compData = Array.isArray(compRes) ? compRes : compRes?.data || [];
      return compData.map((item: any) => ({
        label: item.name || item.com_name || item.company_name || String(item.id),
        value: String(item.id)
      }));
    }

    return list.map((item: any) => {
      const supId = item.value !== undefined && item.value !== null
        ? item.value
        : item.id || item.supplier_id || item.com_id || item.com_key;
      const labelName = item.label || item.com_displayname || item.com_name || item.name || item.company_name || item.com_legalname;
      return {
        label: String(labelName && labelName !== 'undefined' ? labelName : `Supplier #${supId}`),
        value: String(supId),
      };
    }).filter((s: any) => Boolean(s.value) && s.value !== 'undefined' && s.value !== 'null');
  }, [supplierDropdownRes, dropdownsData?.compRes]);

  const companies = suppliers;

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => {
      const codePart = item.p_code ? `${item.p_code} - ` : '';
      const namePart = item.p_name || item.name || `Product #${item.id}`;
      return {
        label: `${codePart}${namePart}`,
        value: String(item.id)
      };
    });
  }, [fullProducts]);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<FormValues>({
    resolver: zodResolver(priceListSchema),
    defaultValues: {
      priceListCode: '',
      supplierName: '',
      items: [{ articleNo: '', productName: '', uom: '', price: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchedItems = watch('items') || [];

  const rowProductOptionsMap = React.useMemo(() => {
    return fields.map((_, index) => {
      const currentItem = watchedItems[index];
      const currentVal = String(currentItem?.articleNo || '').trim();
      const otherSelectedIds = new Set<string>();

      watchedItems.forEach((it: any, i: number) => {
        if (i !== index) {
          const itId = String(it?.articleNo || '').trim();
          if (itId && itId !== 'undefined' && itId !== 'null') {
            otherSelectedIds.add(itId);
          }
        }
      });

      return products.filter((p: any) => {
        const pVal = String(p.value).trim();
        if (pVal === currentVal) return true;
        return !otherSelectedIds.has(pVal);
      });
    });
  }, [products, watchedItems, fields]);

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
    append({ articleNo: '', productName: '', uom: '', price: 0 });
  };

  // Query price list by ID when editing
  const { data: priceListRes } = useQuery({
    queryKey: ['storeSupplierPriceList', id],
    queryFn: () => storeSupplierPriceListService.getById(id!),
    enabled: isEdit && fullProducts.length > 0,
  });

  useEffect(() => {
    if (isEdit && priceListRes) {
      const pl = priceListRes?.data || priceListRes;
      if (pl && !Array.isArray(pl)) {
        setValue('priceListCode', pl.spl_code || '');
        if (pl.spl_supplier_key) setValue('supplierName', String(pl.spl_supplier_key?.id || pl.spl_supplier_key));
        
        const rawDet = pl.sld_idinTblSupplierpricelistStore || pl.items || [];
        const detList = Array.isArray(rawDet) ? rawDet : (rawDet ? [rawDet] : []);
        if (detList.length > 0) {
          setValue('items', detList.map((det: any) => {
            const prodId = String(det.sld_product_id?.id || det.sld_product_id || '');
            const matchedProd = fullProducts.find((p: any) => String(p.id) === prodId);
            return {
              id: det.id,
              articleNo: prodId,
              productName: det.sld_description || matchedProd?.p_description || det.sld_product_id?.p_description || '',
              uom: matchedProd?.p_uom?.name || det.sld_uom || 'PCS',
              price: Number(det.sld_unit_price || 0)
            };
          }));
        }
      }
    }
  }, [priceListRes, isEdit, setValue, fullProducts]);

  const updateMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const formattedItems = data.items.map(item => {
        const prod = fullProducts.find(p => String(p.id) === item.articleNo);
        return {
          ...(item.id ? { id: item.id } : {}),
          sld_product_id: prod ? prod.id : parseInt(item.articleNo),
          sld_unit_price: item.price.toString(),
          sld_article_no: prod ? prod.p_code : '',
          sld_uom: item.uom || 'PCS',
          sld_status: true,
          sld_description: item.productName || ''
        };
      });

      const payload = {
        spl_code: data.priceListCode || undefined,
        spl_supplier_key: parseInt(data.supplierName),
        com_key: 1,
        sld_idinTblSupplierpricelistStore: formattedItems
      };
      await storeSupplierPriceListService.update(id!, payload);
    },
    onSuccess: () => {
      toast.success('Supplier price list updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSupplierPriceLists'] });
      navigate('/store/price-list');
    },
    onError: (err: any) => {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to update supplier price list';
      toast.error(errMsg);
    },
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const formattedItems = data.items.map(item => {
        const prod = fullProducts.find(p => String(p.id) === item.articleNo);
        return {
          sld_product_id: prod ? prod.id : parseInt(item.articleNo),
          sld_unit_price: item.price.toString(),
          sld_article_no: prod ? prod.p_code : '',
          sld_uom: item.uom || 'PCS',
          sld_status: true,
          sld_description: item.productName || ''
        };
      });

      const payload = {
        spl_code: data.priceListCode || undefined,
        spl_supplier_key: parseInt(data.supplierName),
        com_key: 1,
        sld_idinTblSupplierpricelistStore: formattedItems
      };
      await storeSupplierPriceListService.create(payload);
    },
    onSuccess: () => {
      toast.success('Supplier price list created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeSupplierPriceLists'] });
      navigate('/store/price-list');
    },
    onError: (err: any) => {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to create supplier price list';
      toast.error(errMsg);
    },
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    try {
      // Validate unique product selection and non-negative price
      const seenProdIds = new Set<string>();
      for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        if (item.articleNo) {
          const pId = String(item.articleNo).trim();
          if (seenProdIds.has(pId)) {
            const prodObj = fullProducts.find((p: any) => String(p.id) === pId);
            const pName = prodObj?.p_name || prodObj?.name || item.productName || `Product #${pId}`;
            toast.error(`Duplicate product "${pName}" selected in row ${i + 1}. Each row must have a unique product.`);
            setIsSubmitting(false);
            return;
          }
          seenProdIds.add(pId);
        }
        if (Number(item.price) < 0) {
          toast.error(`Row ${i + 1}: Unit price cannot be negative`);
          setIsSubmitting(false);
          return;
        }
      }

      if (isEdit) {
        updateMutation.mutate(data);
      } else {
        createMutation.mutate(data);
      }
    } catch (error) {
      setIsSubmitting(false);
      toast.error('Failed to submit price list');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-[1600px] mx-auto space-y-6 pb-20 p-4 lg:p-6 bg-slate-50/30 min-h-screen text-left"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <Breadcrumb>
            <BreadcrumbList className="text-xs font-bold uppercase">
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store">Store</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/price-list">Supplier Price List</NavLink>} /></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Price List</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
            <FileText className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Supplier Price List' : 'Create Supplier Price List'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => navigate('/store/price-list')}
            className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs px-4 shadow-sm font-bold uppercase tracking-wider"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Price Lists
          </Button>
          <Button 
            type="button" 
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting}
            className="gap-2 h-9 text-xs px-5 shadow-sm text-white font-bold uppercase tracking-wider"
            style={{ backgroundColor: primaryColor }}
          >
            {isSubmitting ? (
              <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Price List
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 text-left">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm rounded-lg bg-white dark:bg-card">
          <CardHeader className="py-3.5 border-b border-slate-100 px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Info className="h-5 w-5" style={{ color: primaryColor }} /> Price List Info
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Price List Code</Label>
                <Input 
                  {...register('priceListCode')} 
                  className="h-9 bg-slate-50 border-slate-200 text-xs font-mono font-bold"
                  placeholder="Auto-generated"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supplier Name <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={companies}
                  value={watch('supplierName')}
                  onChange={(val) => setValue('supplierName' as any, val)}
                  placeholder="Select Supplier"
                />
                {errors.supplierName && <p className="text-[11px] text-rose-500 mt-1">{errors.supplierName.message}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pricing Detail Table */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Priced Item Detail (One-to-One)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto w-full">
              <Table className="min-w-[850px]">
              <TableHeader>
                <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                  <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                  <TableHead className="w-[350px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                  <TableHead className="w-28 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                  <TableHead className="min-w-[200px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product Description</TableHead>
                  <TableHead className="w-40 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Unit Price ($) <span className="text-rose-500">*</span></TableHead>
                  <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((field, index) => (
                  <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                    <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                    <TableCell className="p-3 w-[350px] max-w-[350px]">
                      <CustomSearchSelect
                        options={rowProductOptionsMap[index] ?? products}
                        value={watch(`items.${index}.articleNo`)}
                        onChange={(val) => {
                          const article = fullProducts.find(a => String(a.id) === val);
                          if (article) {
                            setValue(`items.${index}.articleNo` as any, String(article.id));
                            const productUom = (typeof article.p_uom === 'object' && article.p_uom !== null
                              ? (article.p_uom.uom_name || article.p_uom.name || article.p_uom.uom_code || '')
                              : (typeof article.p_uom === 'string' && isNaN(Number(article.p_uom))
                                  ? article.p_uom
                                  : '')) || article.uom_name || article.p_packing_quantity_uom || article.uom || 'PCS';
                            setValue(`items.${index}.uom` as any, productUom);
                            setValue(`items.${index}.productName` as any, article.p_description || article.p_name || '');
                          } else {
                            setValue(`items.${index}.articleNo` as any, '');
                            setValue(`items.${index}.uom` as any, '');
                            setValue(`items.${index}.productName` as any, '');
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
                        placeholder="-"
                        readOnly 
                      />
                    </TableCell>
                    <TableCell className="p-3">
                      <Input 
                        {...register(`items.${index}.productName`)} 
                        className="h-9 bg-white border-slate-200 text-xs font-medium" 
                      />
                    </TableCell>
                    <TableCell className="p-3">
                      <Input 
                        type="number"
                        step="any"
                        min="0"
                        onKeyDown={blockNegativeKey}
                        onPaste={handlePastePositiveOnly}
                        {...register(`items.${index}.price`, {
                          valueAsNumber: true,
                          onChange: (e) => {
                            if (Number(e.target.value) < 0) {
                              setValue(`items.${index}.price` as any, 0);
                            }
                          }
                        })} 
                        className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.price && "border-rose-500")}
                      />
                      {errors.items?.[index]?.price && <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.price?.message}</p>}
                    </TableCell>
                    <TableCell className="p-3 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(index)}
                        disabled={fields.length <= 1}
                        className="h-8 w-8 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-full"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-start">
              <Button
                type="button"
                size="sm"
                style={{ backgroundColor: primaryColor }}
                onClick={handleAddItem}
                className="gap-1.5 h-9 text-xs font-semibold text-white px-4 rounded-full shadow-sm hover:opacity-90 transition-all active:scale-95"
              >
                <Plus className="h-4 w-4" /> Add Item
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
