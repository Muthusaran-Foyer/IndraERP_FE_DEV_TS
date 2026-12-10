/**
 * STORE CREDIT NOTE CREATE / EDIT FORM
 * Note: Temporarily commented out from main navigation and routing for current stage.
 * Preserved for future implementation stages.
 */
import React, { useState, useEffect } from 'react';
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
import { storeCreditNoteService } from '@/services/store/storeServices';
import { storeMasterService } from '@/services/config/storeMasterService';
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

const scnSchema = z.object({
  scnCode: z.string().min(1, 'Code is required'),
  scnDate: z.date({ message: "Date is required." }),
  store: z.string().min(1, 'Store is required'),
  remarks: z.string().optional(),
  items: z.array(z.object({
    id: z.number().optional(),
    articleNo: z.string().min(1, 'Product is required'),
    uom: z.string().optional(),
    sign: z.string().min(1, 'Sign is required'),
    quantity: z.number().min(1, 'Quantity must be at least 1'),
    price: z.number().min(0, 'Price must be non-negative').optional(),
    description: z.string().optional()
  })).min(1, 'At least one item required'),
});

type FormValues = z.infer<typeof scnSchema>;

export default function StoreCreditNoteCreatePage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = !!id;
  const queryClient = useQueryClient();
  const { primaryColor } = useStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { data: dropdownsData } = useDropdownsQuery();
  const [stores, setStores] = useState<any[]>([]);

  const storeOptions = React.useMemo(() => {
    return stores.map((s: any) => ({
      label: s.sm_name || s.name || String(s.id),
      value: String(s.id)
    }));
  }, [stores]);

  const fullProducts = React.useMemo(() => {
    const prodRes = dropdownsData?.prodRes;
    return Array.isArray(prodRes) ? prodRes : prodRes?.data || [];
  }, [dropdownsData?.prodRes]);

  const products = React.useMemo(() => {
    return fullProducts.map((item: any) => ({
      label: `${item.p_code || item.p_article_no || ''} - ${item.p_name || item.name || String(item.id)}`.replace(/^- /, ''),
      value: String(item.id)
    }));
  }, [fullProducts]);

  const form = useForm<FormValues>({
    resolver: zodResolver(scnSchema),
    defaultValues: {
      scnCode: `SCN-${Math.floor(1000 + Math.random() * 9000)}`,
      scnDate: new Date(),
      store: '',
      remarks: '',
      items: [{ articleNo: '', uom: 'PCS', sign: '+', quantity: 1, price: 0, description: '' }]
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

      return products.filter((p: any) => {
        const pVal = String(p.value).trim().toLowerCase();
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
    append({ articleNo: '', uom: 'PCS', sign: '+', quantity: 1, price: 0, description: '' });
  };

  useEffect(() => {
    storeMasterService.getStores(1, '').then(res => setStores(res.results || [])).catch(console.error);
  }, []);

  const { data: scnRes } = useQuery({
    queryKey: ['storeCreditNote', id],
    queryFn: () => storeCreditNoteService.getById(id!),
    enabled: isEdit && !!id && fullProducts.length > 0,
  });

  useEffect(() => {
    if (isEdit && scnRes) {
      const scn = scnRes?.data || scnRes;
      if (scn) {
        setValue('scnCode', scn.scn_code || '');
        setValue('scnDate', scn.scn_date ? new Date(scn.scn_date) : new Date());
        setValue('store', String(scn.store_id?.id || scn.store_id || ''));
        setValue('remarks', scn.remarks || '');
        if (scn.TblScnheaderinTblScndetailsStore && scn.TblScnheaderinTblScndetailsStore.length > 0) {
          setValue('items', scn.TblScnheaderinTblScndetailsStore.map((det: any) => {
            const prodId = det.product_id?.id || det.product_id;
            const prodObj = fullProducts.find((p: any) => String(p.id) === String(prodId || ''));
            return {
              id: det.id,
              articleNo: String(prodId || ''),
              uom: det.scnd_uom || prodObj?.p_uom?.name || 'PCS',
              sign: det.sign || '+',
              quantity: Number(det.quantity || 0),
              price: Number(det.scnd_unit_price || 0),
              description: det.scnd_description || ''
            };
          }));
        }
      }
    }
  }, [id, isEdit, setValue, fullProducts, scnRes]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => storeCreditNoteService.update(id!, payload),
    onSuccess: () => {
      toast.success('Debit Note updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeCreditNotes'] });
      navigate('/store/credit-note');
    },
    onError: () => toast.error('Failed to update debit note'),
    onSettled: () => setIsSubmitting(false)
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => storeCreditNoteService.create(payload),
    onSuccess: () => {
      toast.success('Debit Note created successfully!');
      queryClient.invalidateQueries({ queryKey: ['storeCreditNotes'] });
      navigate('/store/credit-note');
    },
    onError: () => toast.error('Failed to create debit note'),
    onSettled: () => setIsSubmitting(false)
  });

  const onSubmit = async (data: FormValues) => {
    setIsSubmitting(true);
    const selectedArticles = data.items.map(it => String(it.articleNo).trim().toLowerCase()).filter(Boolean);
    if (new Set(selectedArticles).size !== selectedArticles.length) {
      setIsSubmitting(false);
      toast.error('Duplicate products are not allowed. Please select unique products for each row.');
      return;
    }

    for (let i = 0; i < data.items.length; i++) {
      const it = data.items[i];
      if (Number(it.quantity || 0) < 0 || Number(it.price || 0) < 0) {
        setIsSubmitting(false);
        toast.error(`Row ${i + 1}: Quantity and price cannot be negative.`);
        return;
      }
    }

    const storeIdNum = data.store ? Number(data.store) : 1;
    const payload = {
      scn_code: data.scnCode,
      scn_date: data.scnDate.toISOString(),
      store_id: isNaN(storeIdNum) ? 1 : storeIdNum,
      remarks: data.remarks || '',
      com_key: 1,
      deleted: false,
      created_at: new Date().toISOString(),
      TblScnheaderinTblScndetailsStore: data.items.map(item => {
        const prodObj = fullProducts.find((p: any) => String(p.id) === item.articleNo || p.p_code === item.articleNo || p.p_name === item.articleNo);
        const prodIdNum = prodObj ? Number(prodObj.id) : (Number(item.articleNo) || 1);
        return {
          ...(item.id ? { id: item.id } : {}),
          product_id: isNaN(prodIdNum) ? 1 : prodIdNum,
          quantity: String(item.quantity || 0),
          sign: item.sign || '+',
          scnd_uom: item.uom || 'PCS',
          scnd_unit_price: Number(item.price || 0),
          scnd_amount: Number((item.price || 0) * (item.quantity || 0)),
          scnd_description: item.description || '',
          deleted: false,
          created_at: new Date().toISOString()
        };
      })
    };

    if (isEdit) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const selectedDate = watch('scnDate');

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
                <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/store/credit-note">Store Debit Notes</NavLink>} /></BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'} Debit Note</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-2xl font-black text-slate-900 uppercase flex items-center gap-2 mt-2 tracking-tight">
              <FileText className="h-6 w-6" style={{ color: primaryColor }} /> {isEdit ? 'Edit Store Debit Note' : 'Create Store Debit Note'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/store/credit-note')}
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
              {isEdit ? 'Save Changes' : 'Save Debit Note'}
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
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Debit Note Code <span className="text-rose-500">*</span></Label>
                <Input
                  {...register('scnCode')}
                  className="h-9 bg-slate-50 border-slate-200 text-slate-700 text-xs font-bold font-mono"
                  readOnly
                  disabled
                />
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Debit Note Date <span className="text-rose-500">*</span></Label>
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
                      onSelect={(date) => date && setValue('scnDate', date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                {errors.scnDate && <p className="text-[11px] text-rose-500 mt-1">A date is required</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Target Store <span className="text-rose-500">*</span></Label>
                <CustomSearchSelect
                  options={storeOptions}
                  value={watch('store')}
                  onChange={(val) => setValue('store' as any, val)}
                  placeholder="Select store"
                />
                {errors.store && <p className="text-[11px] text-rose-500 mt-1">{errors.store.message}</p>}
              </div>

              <div className="space-y-1.5 text-left">
                <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Remarks / Reason</Label>
                <Input
                  {...register('remarks')}
                  className="h-9 bg-white border-slate-200 text-xs font-medium"
                  placeholder="Enter remarks or return reason"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Credit Note Items Table Card */}
        {/* Debit Note Items Table Card */}
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden bg-white dark:bg-card w-full max-w-full">
          <CardHeader className="py-3.5 border-b border-slate-100 px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800">
              <Package className="h-5 w-5" style={{ color: primaryColor }} /> Debit Note Items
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
              <Table className="min-w-[950px]">
                <TableHeader>
                  <TableRow className="bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-50/80 dark:bg-slate-800/60">
                    <TableHead className="w-16 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 text-center border-r tracking-tight">Sl.</TableHead>
                    <TableHead className="w-[300px] px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Product / Article <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-24 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">UOM</TableHead>
                    <TableHead className="w-28 px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider text-center">Sign (+/-)</TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Quantity <span className="text-rose-500">*</span></TableHead>
                    <TableHead className="w-32 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Unit Price ($)</TableHead>
                    <TableHead className="w-36 text-right px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Total Amount ($)</TableHead>
                    <TableHead className="w-16 text-center px-4 py-3 text-[10px] font-bold uppercase text-slate-500 tracking-wider">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {fields.map((field, index) => {
                    const currentQty = watch(`items.${index}.quantity`) || 0;
                    const currentPrice = watch(`items.${index}.price`) || 0;
                    const lineTotal = Number(currentQty) * Number(currentPrice);

                    return (
                      <TableRow key={field.id} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors border-b last:border-0">
                        <TableCell className="px-4 py-4 text-xs text-slate-400 font-bold text-center border-r font-mono">{index + 1}</TableCell>
                        <TableCell className="p-3 w-[300px] max-w-[300px]">
                          <CustomSearchSelect
                            options={rowProductOptionsMap[index] ?? products}
                            value={watch(`items.${index}.articleNo`)}
                            onChange={(val) => {
                              const article = fullProducts.find(a => String(a.id) === val);
                              if (article) {
                                setValue(`items.${index}.articleNo` as any, String(article.id));
                                setValue(`items.${index}.uom` as any, article.p_uom?.name || article.p_packing_quantity_uom || 'PCS');
                                setValue(`items.${index}.description` as any, article.p_description || article.p_name || '');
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
                          <CustomSearchSelect
                            options={[
                              { label: '+ Add to Stock', value: '+' },
                              { label: '- Deduct from Stock', value: '-' }
                            ]}
                            value={watch(`items.${index}.sign`)}
                            onChange={(val) => setValue(`items.${index}.sign` as any, val)}
                            placeholder="Sign"
                          />
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="any"
                            min="1"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.quantity`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.quantity`, val);
                              }
                            })}
                            className={cn("h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono", errors.items?.[index]?.quantity && "border-rose-500")}
                          />
                          {errors.items?.[index]?.quantity && <p className="text-[11px] text-rose-500 mt-1 text-right">{errors.items[index]?.quantity?.message}</p>}
                        </TableCell>
                        <TableCell className="p-3">
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            onKeyDown={blockNegativeKey}
                            onPaste={handlePastePositiveOnly}
                            {...register(`items.${index}.price`, {
                              valueAsNumber: true,
                              onChange: (e) => {
                                const val = Math.max(0, parseFloat(e.target.value) || 0);
                                setValue(`items.${index}.price`, val);
                              }
                            })}
                            className="h-9 text-right bg-white border-slate-200 font-bold text-xs font-mono"
                          />
                        </TableCell>
                        <TableCell className="p-3 text-right text-xs font-mono font-bold text-slate-800">
                          ${lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {fields.length === 0 && (
              <div className="flex flex-col items-center justify-center p-10 text-muted-foreground bg-slate-50/50">
                <Package className="h-10 w-10 mb-3 text-slate-300" />
                <p className="font-bold text-sm text-slate-500">No items added yet</p>
                <p className="text-xs text-slate-400 mt-1">Click "Add Item" to begin adding debit note items.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </motion.div>
  );
}
