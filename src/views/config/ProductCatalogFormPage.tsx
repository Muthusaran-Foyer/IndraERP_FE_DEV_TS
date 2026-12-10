import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Input } from '@/components/ui/input';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { toast } from 'sonner';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { productCatalogService } from '@/services/config/productCatalogService';
import { checkCatalogDateExpired } from '@/utils/catalogValidation';

const catalogTypeOptions = [
    { label: 'Customer', value: 'Customer' },
    { label: 'Supplier', value: 'Supplier' }
];

const ArticleSelect = ({ subCategoryId, value, onChange, disabled, className }: { subCategoryId: string, value: string, onChange: (val: string) => void, disabled?: boolean, className?: string }) => {
    const { data: articleData } = useQuery({
        queryKey: ['articleOptions', subCategoryId],
        queryFn: () => productCatalogService.getProductDropdown(subCategoryId),
        enabled: !!subCategoryId,
    });

    const articleOptions = useMemo(() => {
        const data = articleData?.results || articleData?.data || articleData || [];
        return Array.isArray(data) ? data.map((c: any) => {
            const fallbackKey = Object.keys(c).find(k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('product') || k.toLowerCase().includes('article'));
            return {
                label: c.p_name || c.item_name || c.product_name || c.name || c.description || (fallbackKey ? c[fallbackKey] : String(c.id)),
                value: String(c.id)
            };
        }) : [];
    }, [articleData]);

    return (
        <CustomSearchSelect
            options={articleOptions}
            value={value}
            onChange={onChange}
            placeholder="-Article-"
            disabled={disabled}
            className={className}
        />
    );
};

const SubCategorySelect = ({ categoryId, value, onChange, disabled, className }: { categoryId: string, value: string, onChange: (val: string) => void, disabled?: boolean, className?: string }) => {
    const { data: subCategoryData } = useQuery({
        queryKey: ['subCategoryOptions', categoryId],
        queryFn: () => productCatalogService.getProductGroupDropdown(categoryId),
        enabled: !!categoryId,
    });

    const subCategoryOptions = useMemo(() => {
        const data = subCategoryData?.results || subCategoryData?.data || subCategoryData || [];
        return Array.isArray(data) ? data.map((c: any) => {
            const fallbackKey = Object.keys(c).find(k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('group') || k.toLowerCase().includes('sub'));
            return {
                label: c.pg_name || c.name || c.description || (fallbackKey ? c[fallbackKey] : String(c.id)),
                value: String(c.id)
            };
        }) : [];
    }, [subCategoryData]);

    return (
        <CustomSearchSelect
            options={subCategoryOptions}
            value={value}
            onChange={onChange}
            placeholder="-Sub Category-"
            disabled={disabled}
            className={className}
        />
    );
};

export default function ProductCatalogFormPage() {
    const navigate = useNavigate();
    const { id } = useParams();
    const location = useLocation();
    const isView = location.pathname.includes('overview');
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const [formData, setFormData] = useState({
        catalog_code: '',
        catalog_name: '',
        catalog_description: '',
        catalog_type: '',
        valid_until: ''
    });

    const [items, setItems] = useState([{ id: Date.now(), category: '', sub_category: '', article: '', uom: '', description: '', summer_price: '', winter_price: '' }]);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [itemErrors, setItemErrors] = useState<Record<number, Record<string, string>>>({});
    const [allowZeroPricing, setAllowZeroPricing] = useState<boolean>(false);

    const { data: categoryData } = useQuery({
        queryKey: ['categoryOptions'],
        queryFn: () => productCatalogService.getProductCategoryOptions()
    });

    const categoryOptions = useMemo(() => {
        const data = categoryData?.results || categoryData?.data || categoryData || [];
        return Array.isArray(data) ? data.map((c: any) => {
            const fallbackKey = Object.keys(c).find(k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('category'));
            return {
                label: c.pc_product_category || c.pc_category_name || c.category_name || c.product_category || c.category || c.pc_name || c.name || c.description || (fallbackKey ? c[fallbackKey] : String(c.id)),
                value: String(c.id)
            };
        }) : [];
    }, [categoryData]);

    const { data: uomData } = useQuery({
        queryKey: ['uomDropdown'],
        queryFn: () => productCatalogService.getUomOptions()
    });

    const uomOptions = useMemo(() => {
        const data = uomData?.results || uomData?.data || uomData || [];
        return Array.isArray(data) ? data.map((u: any) => {
            const fallbackKey = Object.keys(u).find(k => k.toLowerCase().includes('name') || k.toLowerCase().includes('desc') || k.toLowerCase().includes('uom'));
            return {
                label: u.uom_name || u.product_uom || u.uom || u.pc_name || u.name || u.description || (fallbackKey ? u[fallbackKey] : String(u.id)),
                value: String(u.id)
            };
        }) : [];
    }, [uomData]);

    const { data: catalogData } = useQuery({
        queryKey: ['catalogMaster', id],
        queryFn: () => productCatalogService.getCatalogMasterById(id!),
        enabled: !!id,
    });

    const { data: catalogItemsData } = useQuery({
        queryKey: ['catalogItems', id],
        queryFn: () => productCatalogService.getCatalogItemsByMasterId(id!),
        enabled: !!id,
    });

    useEffect(() => {
        if (catalogData) {
            const master = catalogData?.data || catalogData?.results?.[0] || catalogData;
            if (master) {
                setFormData({
                    catalog_code: master.pc_catalogue_code || '',
                    catalog_name: master.pc_name || '',
                    catalog_description: master.pc_description || '',
                    catalog_type: master.pc_catalog_type === 1 ? 'Supplier' : 'Customer',
                    valid_until: master.validity_date ? master.validity_date.split('T')[0] : ''
                });

                if (master.validity_date) {
                    const { isExpired, formattedDate } = checkCatalogDateExpired(master.validity_date);
                    if (isExpired) {
                        toast.error(`Product catalogue "${master.pc_name || ''}" has expired on ${formattedDate}. Validation date has passed.`);
                    }
                }
            }
        }

        if (catalogItemsData) {
            const itemsData = catalogItemsData?.data || catalogItemsData?.results || catalogItemsData || [];
            if (Array.isArray(itemsData) && itemsData.length > 0) {
                const mappedItems = itemsData.map((item: any) => ({
                    id: item.id || Date.now() + Math.random(),
                    category: String(item.product_category_code || item.pc_product_category || ''),
                    sub_category: String(item.product_subcategory_code || item.pc_sub_product_category || ''),
                    article: String(item.product_id || item.product_code || ''),
                    uom: String(item.product_uom || ''),
                    description: item.product_specification || item.description || '',
                    summer_price: String(item.summer_price || ''),
                    winter_price: String(item.winter_price || '')
                }));
                setItems(mappedItems);
            }
        }
    }, [catalogData, catalogItemsData]);

    const validate = () => {
        const newErrors: Record<string, string> = {};
        const newItemErrors: Record<number, Record<string, string>> = {};
        let hasItemErrors = false;
        let hasZeroPriceError = false;

        if (!formData.catalog_name.trim()) {
            newErrors.catalog_name = 'Catalog name is required';
        }
        if (!formData.catalog_type) newErrors.catalog_type = 'Catalog type is required';
        if (!formData.valid_until) {
            newErrors.valid_until = 'Valid until date is required';
        } else {
            const { isExpired, formattedDate } = checkCatalogDateExpired(formData.valid_until);
            if (isExpired) {
                newErrors.valid_until = 'Validation date has expired';
                toast.error(`Product catalogue has expired based on the validation date (${formattedDate}).`);
            }
        }

        if (items.length === 0) {
            newErrors.items = 'At least one catalog item is required';
        } else {
            items.forEach((item) => {
                const rowErrors: Record<string, string> = {};

                if (!item.category) {
                    rowErrors.category = 'Required';
                }
                if (!item.sub_category) {
                    rowErrors.sub_category = 'Required';
                }
                if (!item.article) {
                    rowErrors.article = 'Required';
                }
                if (!item.uom) {
                    rowErrors.uom = 'Required';
                }

                // Summer Price validation
                const summerPriceVal = parseFloat(item.summer_price);
                if (item.summer_price === '' || isNaN(summerPriceVal)) {
                    rowErrors.summer_price = 'Price is required';
                } else if (!allowZeroPricing && summerPriceVal <= 0) {
                    rowErrors.summer_price = 'Zero pricing not allowed';
                    hasZeroPriceError = true;
                }

                // Winter Price validation
                const winterPriceVal = parseFloat(item.winter_price);
                if (item.winter_price === '' || isNaN(winterPriceVal)) {
                    rowErrors.winter_price = 'Price is required';
                } else if (!allowZeroPricing && winterPriceVal <= 0) {
                    rowErrors.winter_price = 'Zero pricing not allowed';
                    hasZeroPriceError = true;
                }

                if (Object.keys(rowErrors).length > 0) {
                    newItemErrors[item.id] = rowErrors;
                    hasItemErrors = true;
                }
            });
        }

        setErrors(newErrors);
        setItemErrors(newItemErrors);

        if (hasZeroPriceError) {
            toast.error("Zero pricing is not allowed. All item prices must be greater than 0.");
        } else if (hasItemErrors) {
            toast.error("Please fill in all mandatory item fields.");
        }

        return Object.keys(newErrors).length === 0 && !hasItemErrors;
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
        if (errors[e.target.name]) {
            setErrors(prev => ({ ...prev, [e.target.name]: '' }));
        }
        if (e.target.name === 'valid_until' && e.target.value) {
            const { isExpired, formattedDate } = checkCatalogDateExpired(e.target.value);
            if (isExpired) {
                toast.error(`Warning: Selected product catalogue validation date has expired (${formattedDate}).`);
            }
        }
    };

    const handleItemChange = (id: number, field: string, value: string) => {
        setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
        if (itemErrors[id]?.[field]) {
            setItemErrors(prev => {
                const updatedRow = { ...prev[id] };
                delete updatedRow[field];
                return {
                    ...prev,
                    [id]: updatedRow
                };
            });
        }
    };

    const submitMutation = useMutation({
        mutationFn: async () => {
            const authUser = useAuthStore.getState().user;
            const currentUserId = Number(authUser?.id || (authUser as any)?.user_id || localStorage.getItem('userId') || localStorage.getItem('user_id')) || 30029;
            const nowIso = new Date().toISOString();

            const masterPayload: any = {
                pc_name: formData.catalog_name,
                pc_description: formData.catalog_description,
                pc_catalog_type: formData.catalog_type === 'Supplier' ? 1 : 2,
                validity_date: formData.valid_until,
                pc_product_category: parseInt(items[0]?.category || "0") || 0,
                pc_sub_product_category: parseInt(items[0]?.sub_category || "0") || 0,
                active_status: true,
                deleted: false,
                com_key: "1",
                last_updated_by: currentUserId,
                last_updated_date: nowIso
            };

            if (formData.catalog_code && formData.catalog_code.trim()) {
                masterPayload.pc_catalogue_code = formData.catalog_code;
            }

            let masterId = Number(id) || 0;
            let masterCode = formData.catalog_code;

            if (id) {
                await productCatalogService.updateCatalogMaster(id, masterPayload);
            } else {
                masterPayload.created_by = currentUserId;
                masterPayload.created_date = nowIso;
                const masterRes = await productCatalogService.createCatalogMaster(masterPayload);
                masterId = masterRes?.data?.id || masterRes?.id || 0;
                masterCode = masterRes?.data?.pc_catalogue_code || masterRes?.pc_catalogue_code || masterRes?.data?.code || formData.catalog_code;
            }

            // Save children
            for (const item of items) {
                const itemPayload: any = {
                    pc_code: masterCode || '',
                    product_code: item.article,
                    product_specification: item.description,
                    unit_price1: "0",
                    unit_price2: "0",
                    unit_price3: "0",
                    unit_price4: "0",
                    last_price_rewise_date: nowIso,
                    active_status: true,
                    last_updated_by: currentUserId,
                    last_updated_date: nowIso,
                    deleted_date: null,
                    deleted: false,
                    com_key: "1",
                    summer_price: item.summer_price || "0",
                    winter_price: item.winter_price || "0",
                    ProductCatalog_Master_id: masterId,
                    product_id: parseInt(item.article || "0") || 0,
                    product_uom: parseInt(item.uom || "0") || 0,
                    product_category_code: parseInt(item.category || "0") || 0,
                    product_subcategory_code: parseInt(item.sub_category || "0") || 0
                };

                if (id && item.id < 1000000000000) {
                    await productCatalogService.updateCatalogItem(item.id, itemPayload);
                } else {
                    itemPayload.created_by = currentUserId;
                    itemPayload.created_date = nowIso;
                    await productCatalogService.createCatalogItem(itemPayload);
                }
            }
        },
        onSuccess: () => {
            toast.success("Catalog saved successfully!");
            queryClient.invalidateQueries({ queryKey: ['catalogs'] });
            navigate('/config/product-catalog');
        },
        onError: (error) => {
            console.error("Error saving catalog:", error);
            toast.error("Failed to save product catalog");
        }
    });

    const handleSubmit = () => {
        if (validate()) {
            submitMutation.mutate();
        } else {
            toast.error("Please fix the validation errors");
        }
    };

    return (
        <div className="p-2 space-y-6 dark:bg-slate-950 min-h-screen text-left">
            <div className='flex justify-between items-center mb-1'>
                <h1 className="text-2xl font-bold text-slate-700 dark:text-white">
                    {isView ? 'View Product Catalog' : id ? 'Edit Product Catalog' : 'Create Product Catalog'}
                </h1>
                <Link to="/config/product-catalog" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white')}>
                    <ChevronLeft className='mr-2 h-4 w-4' />Back
                </Link>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold dark:text-slate-300">Catalog Code</label>
                        <Input
                            name="catalog_code"
                            value={formData.catalog_code}
                            onChange={handleChange}
                            placeholder="Auto-generated"
                            className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none text-slate-500 dark:text-slate-400 cursor-not-allowed placeholder:text-slate-400"
                            disabled
                            readOnly
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold dark:text-slate-300">Catalog Name <span className="text-red-500">*</span></label>
                        <Input name="catalog_name" value={formData.catalog_name} onChange={handleChange} placeholder="Enter Catalog Name" className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled={isView} />
                        {errors.catalog_name && <p className="text-xs text-red-500">{errors.catalog_name}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold dark:text-slate-300">Catalog Description</label>
                        <Input name="catalog_description" value={formData.catalog_description} onChange={handleChange} placeholder="Enter Catalog Description" className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled={isView} />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold dark:text-slate-300">Catalog Type <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                            options={catalogTypeOptions}
                            value={formData.catalog_type}
                            onChange={(val) => {
                                setFormData(prev => ({ ...prev, catalog_type: val as string }));
                                setErrors(prev => ({ ...prev, catalog_type: '' }));
                            }}
                            placeholder="-Select Catalog Type-"
                            disabled={isView}
                        />
                        {errors.catalog_type && <p className="text-xs text-red-500">{errors.catalog_type}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold dark:text-slate-300">Valid Until <span className="text-red-500">*</span></label>
                        <Input name="valid_until" type="date" value={formData.valid_until} onChange={handleChange} placeholder="Select Date" className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled={isView} />
                        {errors.valid_until && <p className="text-xs text-red-500">{errors.valid_until}</p>}
                    </div>
                    <div className="space-y-1.5 flex flex-col justify-center">
                        <label className="text-sm font-semibold dark:text-slate-300">Pricing Policy</label>
                        <div className="flex items-center gap-2 pt-1.5">
                            <input
                                type="checkbox"
                                id="allowZeroPricing"
                                checked={allowZeroPricing}
                                onChange={(e) => {
                                    setAllowZeroPricing(e.target.checked);
                                    if (e.target.checked) {
                                        setItemErrors(prev => {
                                            const updated = { ...prev };
                                            Object.keys(updated).forEach(rowId => {
                                                const row = { ...updated[Number(rowId)] };
                                                if (row.summer_price === 'Zero pricing not allowed') delete row.summer_price;
                                                if (row.winter_price === 'Zero pricing not allowed') delete row.winter_price;
                                                updated[Number(rowId)] = row;
                                            });
                                            return updated;
                                        });
                                    }
                                }}
                                disabled={isView}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            <label htmlFor="allowZeroPricing" className="text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none font-medium">
                                Allow Zero Pricing
                            </label>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {allowZeroPricing 
                                ? "Zero pricing is allowed for catalog items." 
                                : "Zero pricing is not allowed. Prices must be greater than 0."}
                        </p>
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between items-center px-1">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                            Fields marked with <span className="text-red-500 font-bold">*</span> are mandatory for each item.
                        </span>
                        {errors.items && <p className="text-xs text-red-500 font-semibold">{errors.items}</p>}
                    </div>

                    <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-slate-700 uppercase bg-slate-50 dark:bg-slate-800/50 dark:text-slate-300">
                                <tr>
                                    <th className="px-2 py-3 font-semibold">
                                        Product Category <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold">
                                        Sub Category <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold">
                                        Article <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold w-[110px]">
                                        UOM <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold">Description</th>
                                    <th className="px-2 py-3 font-semibold w-[120px]">
                                        Summer Price <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold w-[120px]">
                                        Winter Price <span className="text-red-500">*</span>
                                    </th>
                                    <th className="px-2 py-3 font-semibold w-[80px]">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => (
                                    <tr key={item.id} className="border-b dark:border-slate-800 last:border-0">
                                        <td className="px-2 py-2 align-top">
                                            <CustomSearchSelect
                                                options={categoryOptions}
                                                value={item.category}
                                                onChange={(val) => handleItemChange(item.id, 'category', val as string)}
                                                placeholder="-Category-"
                                                className={itemErrors[item.id]?.category ? "!border-red-500 ring-1 ring-red-500" : ""}
                                                disabled={isView}
                                            />
                                            {itemErrors[item.id]?.category && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight">{itemErrors[item.id].category}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <SubCategorySelect
                                                categoryId={item.category}
                                                value={item.sub_category}
                                                onChange={(val) => handleItemChange(item.id, 'sub_category', val as string)}
                                                className={itemErrors[item.id]?.sub_category ? "!border-red-500 ring-1 ring-red-500" : ""}
                                                disabled={isView || !item.category}
                                            />
                                            {itemErrors[item.id]?.sub_category && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight">{itemErrors[item.id].sub_category}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <ArticleSelect
                                                subCategoryId={item.sub_category}
                                                value={item.article}
                                                onChange={(val) => handleItemChange(item.id, 'article', val as string)}
                                                className={itemErrors[item.id]?.article ? "!border-red-500 ring-1 ring-red-500" : ""}
                                                disabled={isView || !item.sub_category}
                                            />
                                            {itemErrors[item.id]?.article && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight">{itemErrors[item.id].article}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <CustomSearchSelect
                                                options={uomOptions}
                                                value={item.uom}
                                                onChange={(val) => handleItemChange(item.id, 'uom', val as string)}
                                                placeholder="-UOM-"
                                                className={itemErrors[item.id]?.uom ? "!border-red-500 ring-1 ring-red-500" : ""}
                                                disabled={isView}
                                            />
                                            {itemErrors[item.id]?.uom && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight">{itemErrors[item.id].uom}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input value={item.description} onChange={e => handleItemChange(item.id, 'description', e.target.value)} placeholder="Enter Description" className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled={isView} />
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input
                                                value={item.summer_price}
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                onChange={e => handleItemChange(item.id, 'summer_price', e.target.value)}
                                                placeholder="0.00"
                                                className={cn(
                                                    "dark:bg-slate-800 dark:text-white",
                                                    itemErrors[item.id]?.summer_price ? "border-red-500 ring-1 ring-red-500" : "dark:border-slate-700"
                                                )}
                                                disabled={isView}
                                            />
                                            {itemErrors[item.id]?.summer_price && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight font-medium">{itemErrors[item.id].summer_price}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input
                                                value={item.winter_price}
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                onChange={e => handleItemChange(item.id, 'winter_price', e.target.value)}
                                                placeholder="0.00"
                                                className={cn(
                                                    "dark:bg-slate-800 dark:text-white",
                                                    itemErrors[item.id]?.winter_price ? "border-red-500 ring-1 ring-red-500" : "dark:border-slate-700"
                                                )}
                                                disabled={isView}
                                            />
                                            {itemErrors[item.id]?.winter_price && (
                                                <p className="text-[10px] text-red-500 mt-0.5 leading-tight font-medium">{itemErrors[item.id].winter_price}</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <div className='flex gap-1'>
                                                <Button variant='ghost' size='sm' onClick={() => setItems([...items, { id: Date.now(), category: '', sub_category: '', article: '', uom: '', description: '', summer_price: '', winter_price: '' }])} className='dark:text-slate-400' disabled={isView}><Plus className='h-4 w-4' /></Button>
                                                {items.length > 1 && (
                                                    <Button
                                                        variant='ghost'
                                                        size='sm'
                                                        className='text-red-500 dark:text-red-400'
                                                        onClick={() => {
                                                            setItems(items.filter(i => i.id !== item.id));
                                                            setItemErrors(prev => {
                                                                const updated = { ...prev };
                                                                delete updated[item.id];
                                                                return updated;
                                                            });
                                                        }}
                                                        disabled={isView}
                                                    >
                                                        <Trash2 className='h-4 w-4' />
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {!isView && (
                    <div className='flex justify-center gap-4 mt-6'>
                        <Button variant="outline" onClick={() => navigate('/config/product-catalog')} className="w-24">Cancel</Button>
                        <Button onClick={handleSubmit} style={{ backgroundColor: primaryColor, color: 'white' }} className="w-24 hover:opacity-90">Submit</Button>
                    </div>
                )}
            </div>
        </div>
    );
}
