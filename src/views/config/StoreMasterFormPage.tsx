import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { ChevronLeft, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { toast } from 'sonner';
import { storeMasterService } from '@/services/config/storeMasterService';
import { dropdownService } from '@/services/dropdownService';
import { Country, State, City } from 'country-state-city';

export default function StoreMasterFormPage() {
    const navigate = useNavigate();
    const { id } = useParams();

    const [formData, setFormData] = useState({
        storeCode: '',
        storeName: '',
        storeUsers: '',
        addressLine1: '',
        addressLine2: '',
        country: '',
        state: '',
        city: '',
        zipcode: '',
        activeStatus: true
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState([
        { id: Date.now(), article: '', product_name: '', description: '', uom: '', opening_stock: '', opening_rate: '', current_stock: '' }
    ]);

    const { data: uomData } = useQuery({
        queryKey: ['uomDropdown'],
        queryFn: () => dropdownService.getUomDropdown()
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

    const { data: articleData } = useQuery({
        queryKey: ['articleDropdown'],
        queryFn: () => dropdownService.getProducts()
    });

    const rawProducts = useMemo(() => {
        const data = articleData?.results || articleData?.data || articleData || [];
        return Array.isArray(data) ? data : [];
    }, [articleData]);

    const productMap = useMemo(() => {
        const map = new Map<string, any>();
        rawProducts.forEach((p: any) => {
            map.set(String(p.id), p);
        });
        return map;
    }, [rawProducts]);

    const articleOptions = useMemo(() => {
        return rawProducts.map((c: any) => {
            const articleNo = (c.p_article_no || c.p_code || c.article_no || c.code || '').trim();
            const productName = (c.p_name || c.product_name || c.item_name || c.name || '').trim();
            const label = articleNo && productName ? `${articleNo} - ${productName}` : (articleNo || productName || String(c.id));
            return {
                label,
                value: String(c.id)
            };
        });
    }, [rawProducts]);

    const { data: usersData } = useQuery({
        queryKey: ['usersDropdown'],
        queryFn: () => dropdownService.getSalesPersons()
    });

    const { data: response } = useQuery({
        queryKey: ['store', id],
        queryFn: () => storeMasterService.getStoreById(id!),
        enabled: !!id,
    });

    const usersOptions = useMemo(() => {
        const data = usersData?.results || usersData?.data || usersData || [];
        const list = Array.isArray(data) ? data.map((u: any) => {
            const fallbackKey = Object.keys(u).find(k => k.toLowerCase().includes('name') || k.toLowerCase().includes('user') || k.toLowerCase().includes('email'));
            return {
                label: u.display_name || u.username || u.name || u.email || u.first_name || (fallbackKey ? u[fallbackKey] : String(u.id)),
                value: String(u.id)
            };
        }) : [];

        // Ensure user from current store response is available in dropdown
        const storeUserData = response?.data?.sm_store_user || response?.data?.store_user || response?.sm_store_user;
        if (storeUserData && typeof storeUserData === 'object' && storeUserData.id) {
            const exists = list.some(o => o.value === String(storeUserData.id));
            if (!exists) {
                list.unshift({
                    label: storeUserData.display_name || storeUserData.username || storeUserData.first_name || storeUserData.name || String(storeUserData.id),
                    value: String(storeUserData.id)
                });
            }
        }

        return list;
    }, [usersData, response]);

    const { data: storeItemsData } = useQuery({
        queryKey: ['storeItems', id],
        queryFn: () => storeMasterService.getStoreItems(id!),
        enabled: !!id,
    });

    useEffect(() => {
        if (response) {
            const data = response?.data || response?.results?.[0] || response;
            if (data) {
                const storeUserVal = data.sm_store_user_id !== undefined && data.sm_store_user_id !== null
                    ? String(data.sm_store_user_id)
                    : (data.sm_store_user && typeof data.sm_store_user === 'object'
                        ? String(data.sm_store_user.id ?? data.sm_store_user.value ?? '')
                        : (data.store_user && typeof data.store_user === 'object'
                            ? String(data.store_user.id ?? '')
                            : (data.sm_store_user ? String(data.sm_store_user) : '')));

                setFormData({
                    storeCode: data.sm_code || '',
                    storeName: data.sm_name || '',
                    storeUsers: storeUserVal,
                    addressLine1: data.sm_addressline1 || '',
                    addressLine2: data.sm_addressline2 || '',
                    country: data.sm_country || '',
                    state: data.sm_state || '',
                    city: data.sm_city || '',
                    zipcode: data.sm_zipcode || '',
                    activeStatus: data.sm_activeflag !== undefined ? data.sm_activeflag : true
                });

                // Also populate items if present in the store details response
                const rawDetails = data.SD_SM_IDinTblStoredetails || data.store_details || data.storedetails || data.details;
                if (Array.isArray(rawDetails) && rawDetails.length > 0 && (!storeItemsData || storeItemsData?.data?.length === 0)) {
                    const mappedItems = rawDetails.map((item: any) => {
                        const articleId = String(item.sd_itemcode?.id || item.sd_itemcode_id || item.product?.id || item.product_id || item.sd_itemcode || item.itemcode || '');
                        const matched = productMap.get(articleId);
                        const pName = item.sd_itemcode?.p_name || item.sd_itemcode?.name || item.product_name || item.product?.p_name || matched?.p_name || matched?.name || item.sd_item_description || item.item_description || '';
                        const opStock = String(item.sd_opening_stock ?? item.opening_stock ?? '');
                        const curStock = String(item.sd_current_stock ?? item.current_stock ?? opStock);
                        const uomVal = String(item.sd_uom?.id || item.uom_details?.id || item.sd_uom || item.uom || '');
                        return {
                            id: item.id || Date.now() + Math.random(),
                            article: articleId,
                            product_name: pName,
                            description: pName,
                            uom: uomVal,
                            opening_stock: opStock,
                            opening_rate: String(item.sd_opening_rate ?? item.opening_rate ?? '0'),
                            current_stock: curStock
                        };
                    });
                    if (mappedItems.length > 0) setItems(mappedItems);
                }
            }
        }
        
        if (storeItemsData) {
            const data = storeItemsData?.data || storeItemsData?.results || storeItemsData || [];
            if (Array.isArray(data) && data.length > 0) {
                const mappedItems = data
                    .map((item: any) => {
                        const articleId = String(item.sd_itemcode?.id || item.sd_itemcode_id || item.product?.id || item.product_id || item.sd_itemcode || item.itemcode || '');
                        const matched = productMap.get(articleId);
                        const pName = item.sd_itemcode?.p_name || item.sd_itemcode?.name || item.product_name || item.product?.p_name || matched?.p_name || matched?.name || item.sd_item_description || item.item_description || '';
                        const opStock = String(item.sd_opening_stock ?? item.opening_stock ?? '');
                        const curStock = String(item.sd_current_stock ?? item.current_stock ?? opStock);
                        const uomVal = String(item.sd_uom?.id || item.uom_details?.id || item.sd_uom || item.uom || '');
                        return {
                            id: item.id || Date.now() + Math.random(),
                            article: articleId,
                            product_name: pName,
                            description: pName,
                            uom: uomVal,
                            opening_stock: opStock,
                            opening_rate: String(item.sd_opening_rate ?? item.opening_rate ?? '0'),
                            current_stock: curStock
                        };
                    });
                if (mappedItems.length > 0) setItems(mappedItems);
            }
        }
    }, [response, storeItemsData, productMap]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
        if (errors[e.target.name]) {
            setErrors(prev => ({ ...prev, [e.target.name]: '' }));
        }
    };

    const handleArticleChange = (itemId: number, selectedId: string) => {
        const product = productMap.get(String(selectedId));
        const pName = product ? (product.p_name || product.product_name || product.item_name || product.name || '') : '';
        
        let matchedUom = '';
        if (product) {
            const rawUom = product.p_uom || product.uom || product.p_packing_quantity_uom || '';
            if (rawUom && typeof rawUom === 'object') {
                matchedUom = String(rawUom.id || '');
            } else if (rawUom) {
                const uomStr = String(rawUom).trim();
                const directMatch = uomOptions.find(o => o.value === uomStr);
                if (directMatch) {
                    matchedUom = directMatch.value;
                } else {
                    const labelMatch = uomOptions.find(o => o.label.toLowerCase() === uomStr.toLowerCase());
                    matchedUom = labelMatch ? labelMatch.value : uomStr;
                }
            }
        }

        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    article: selectedId,
                    product_name: pName,
                    description: pName,
                    uom: matchedUom || item.uom
                };
            }
            return item;
        }));
    };

    const handleOpeningStockChange = (itemId: number, value: string) => {
        if (value !== '' && Number(value) < 0) {
            toast.error('Opening Stock cannot be negative');
            return;
        }
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                return {
                    ...item,
                    opening_stock: value,
                    current_stock: value
                };
            }
            return item;
        }));
    };

    const handleItemChange = (id: number, field: string, value: string) => {
        if ((field === 'opening_stock' || field === 'opening_rate') && value !== '' && Number(value) < 0) {
            toast.error(`${field === 'opening_stock' ? 'Opening Stock' : 'Opening Rate'} cannot be negative`);
            return;
        }
        setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
    };

    const handleRemoveItem = (id: number) => {
        setItems(items.filter(item => item.id !== id));
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData(prev => {
            const newData = { ...prev, [name]: value };
            // Reset dependent fields when parent changes
            if (name === 'country') {
                newData.state = '';
                newData.city = '';
            } else if (name === 'state') {
                newData.city = '';
            }
            return newData;
        });
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const newErrors: Record<string, string> = {};
        const nameRegex = /^[a-zA-Z0-9\s]+$/;

        if (!formData.storeName.trim()) {
            newErrors.storeName = 'Store Name is required';
        } else if (!nameRegex.test(formData.storeName)) {
            newErrors.storeName = 'Store Name contains invalid characters';
        }

        if (!formData.storeUsers) newErrors.storeUsers = 'Store Users is required';
        if (!formData.addressLine1.trim()) newErrors.addressLine1 = 'Address Line 1 is required';
        if (!formData.country) newErrors.country = 'Country is required';
        if (!formData.state) newErrors.state = 'State is required';
        if (!formData.city) newErrors.city = 'City is required';

        // Validate item details opening stock and opening rate
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!item.article && items.length > 1) continue;
            if (item.opening_stock !== '' && Number(item.opening_stock) < 0) {
                toast.error(`Row #${i + 1}: Opening Stock cannot be negative`);
                return;
            }
            if (item.opening_rate !== '' && Number(item.opening_rate) < 0) {
                toast.error(`Row #${i + 1}: Opening Rate cannot be negative`);
                return;
            }
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        try {
            setLoading(true);

            const payload = {
                sm_name: formData.storeName,
                sm_store_user: Number(formData.storeUsers) || 1, // Ensure number based on json
                sm_addressline1: formData.addressLine1,
                sm_addressline2: formData.addressLine2,
                sm_country: formData.country,
                sm_state: formData.state,
                sm_city: formData.city,
                sm_zipcode: formData.zipcode,
                sm_activeflag: formData.activeStatus
            };

            let masterId = 0;
            if (id) {
                await storeMasterService.updateStore(id, payload);
                toast.success('Store updated successfully!');
            } else {
                const created = await storeMasterService.createStore(payload);
                masterId = created?.data?.id || created?.id || created?.data?.sm_id || created?.sm_id || created?.data?.data?.id || 0;
                toast.success('Store created successfully!');
            }

            const finalMasterId = id ? Number(id) : masterId;

            for (const item of items) {
                if (!item.article) continue; // skip empty rows
                const itemPayload = {
                    sd_sm_id: finalMasterId,
                    sd_itemcode: parseInt(item.article) || 0,
                    sd_item_description: item.product_name || item.description || '',
                    sd_uom: item.uom ? (parseInt(item.uom) || item.uom) : null,
                    sd_opening_stock: parseFloat(item.opening_stock) || 0,
                    sd_current_stock: parseFloat(item.current_stock || item.opening_stock) || 0,
                    sd_opening_rate: parseFloat(item.opening_rate || '0') || 0
                };
                if (id && item.id < 1000000000000) {
                    await storeMasterService.updateStoreItem(item.id, itemPayload);
                } else {
                    await storeMasterService.createStoreItem(itemPayload);
                }
            }
            navigate('/config/store-master');
        } catch (error: any) {
            toast.error(error?.data?.message || error?.message || 'Failed to save store');
        } finally {
            setLoading(false);
        }
    };

    const countries = Country.getAllCountries().map(c => ({
        label: c.name,
        value: c.isoCode
    }));

    const states = formData.country
        ? State.getStatesOfCountry(formData.country).map(s => ({
            label: s.name,
            value: s.isoCode
        }))
        : [];

    const cities = (formData.country && formData.state)
        ? City.getCitiesOfState(formData.country, formData.state).map(c => ({
            label: c.name,
            value: c.name
        }))
        : [];

    return (
        <div className="p-4 space-y-4 dark:bg-slate-950 min-h-screen">
            <div className='flex justify-between items-center'>
                <h1 className="text-2xl font-bold text-slate-700 dark:text-white">{id ? 'Edit Store' : 'Create Store'}</h1>
                <Link to="/config/store-master" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white border-none hover:bg-red-600 hover:text-white')}>
                    <ChevronLeft className='mr-2 h-4 w-4' />Back
                </Link>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                Store Code
                            </label>
                            <Input
                                placeholder="Auto-generated"
                                value={formData.storeCode}
                                className="h-9 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm shadow-none text-slate-500 dark:text-slate-400 cursor-not-allowed placeholder:text-slate-400"
                                readOnly
                                disabled
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                Store Name <span className="text-red-500">*</span>
                            </label>
                            <Input
                                name="storeName"
                                value={formData.storeName}
                                onChange={handleChange}
                                placeholder="Enter Store Name"
                                className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.storeName && "border-red-500")}
                            />
                            {errors.storeName && <p className="text-xs text-red-500">{errors.storeName}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                Store Users <span className="text-red-500">*</span>
                            </label>
                            <CustomSearchSelect
                                options={usersOptions}
                                value={formData.storeUsers}
                                onChange={(val) => handleSelectChange('storeUsers', val)}
                                placeholder="Select Store User"
                            />
                            {errors.storeUsers && <p className="text-xs text-red-500">{errors.storeUsers}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                Address Line 1 <span className="text-red-500">*</span>
                            </label>
                            <Input
                                name="addressLine1"
                                value={formData.addressLine1}
                                onChange={handleChange}
                                placeholder="Enter Address Line 1"
                                className={cn("dark:bg-slate-800 dark:border-slate-700 dark:text-white", errors.addressLine1 && "border-red-500")}
                            />
                            {errors.addressLine1 && <p className="text-xs text-red-500">{errors.addressLine1}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">Address Line 2</label>
                            <Input
                                name="addressLine2"
                                value={formData.addressLine2}
                                onChange={handleChange}
                                placeholder="Enter Address Line 2"
                                className="dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                Country <span className="text-red-500">*</span>
                            </label>
                            <CustomSearchSelect
                                options={countries}
                                value={formData.country}
                                onChange={(val) => handleSelectChange('country', val)}
                                placeholder="Select Country"
                            />
                            {errors.country && <p className="text-xs text-red-500">{errors.country}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                State <span className="text-red-500">*</span>
                            </label>
                            <CustomSearchSelect
                                options={states}
                                value={formData.state}
                                onChange={(val) => handleSelectChange('state', val)}
                                placeholder="Select State"
                                disabled={!formData.country}
                            />
                            {errors.state && <p className="text-xs text-red-500">{errors.state}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">
                                City <span className="text-red-500">*</span>
                            </label>
                            <CustomSearchSelect
                                options={cities}
                                value={formData.city}
                                onChange={(val) => handleSelectChange('city', val)}
                                placeholder="Select City"
                                disabled={!formData.state}
                            />
                            {errors.city && <p className="text-xs text-red-500">{errors.city}</p>}
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-semibold dark:text-slate-300">Zipcode</label>
                            <Input
                                name="zipcode"
                                value={formData.zipcode}
                                onChange={handleChange}
                                placeholder="Enter Zipcode"
                                className="dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                            />
                        </div>
                        <div className="space-y-2 flex items-center space-x-2 pt-6">
                            <Checkbox
                                id="active"
                                checked={formData.activeStatus}
                                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, activeStatus: checked === true }))}
                                className="dark:border-white"
                            />
                            <label htmlFor="active" className="text-sm font-semibold dark:text-slate-300">Active Status</label>
                        </div>
                    </div>

                    <div className='bg-teal-700 text-white p-2 font-bold dark:bg-emerald-800 rounded'>Item Details</div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                <tr>
                                    <th className="px-3 py-3 font-semibold w-[260px]">Article No</th>
                                    <th className="px-3 py-3 font-semibold w-[220px]">Product Name</th>
                                    <th className="px-3 py-3 font-semibold w-[140px]">UOM</th>
                                    <th className="px-3 py-3 font-semibold w-[170px]">Opening Stock / Opening Qty</th>
                                    <th className="px-3 py-3 font-semibold w-[150px]">Opening Rate</th>
                                    <th className="px-3 py-3 font-semibold w-[80px] text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item) => (
                                    <tr key={item.id} className="border-b dark:border-slate-800 last:border-0">
                                        <td className="px-2 py-2 align-top">
                                            <CustomSearchSelect
                                                options={articleOptions}
                                                value={item.article}
                                                onChange={(val) => handleArticleChange(item.id, val as string)}
                                                placeholder="-Select Article No-"
                                            />
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input
                                                value={item.product_name || item.description || ''}
                                                readOnly
                                                placeholder="Product Name"
                                                className="bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-not-allowed"
                                            />
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <CustomSearchSelect
                                                options={uomOptions}
                                                value={item.uom}
                                                onChange={(val) => handleItemChange(item.id, 'uom', val as string)}
                                                placeholder="-UOM-"
                                            />
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={item.opening_stock}
                                                onKeyDown={(e) => {
                                                    if (e.key === '-' || e.key === 'Minus') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                onChange={(e) => handleOpeningStockChange(item.id, e.target.value)}
                                                placeholder="Opening Stock"
                                                className={cn(
                                                    "dark:bg-slate-800 dark:text-white bg-white",
                                                    item.opening_stock !== '' && Number(item.opening_stock) < 0
                                                        ? "border-red-500 focus-visible:ring-red-500"
                                                        : "dark:border-slate-700"
                                                )}
                                            />
                                            {item.opening_stock !== '' && Number(item.opening_stock) < 0 && (
                                                <p className="text-red-500 text-[10px] mt-0.5">Cannot be negative</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top">
                                            <Input
                                                type="number"
                                                min="0"
                                                step="any"
                                                value={item.opening_rate}
                                                onKeyDown={(e) => {
                                                    if (e.key === '-' || e.key === 'Minus') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                onChange={(e) => handleItemChange(item.id, 'opening_rate', e.target.value)}
                                                placeholder="Opening Rate"
                                                className={cn(
                                                    "dark:bg-slate-800 dark:text-white bg-white",
                                                    item.opening_rate !== '' && Number(item.opening_rate) < 0
                                                        ? "border-red-500 focus-visible:ring-red-500"
                                                        : "dark:border-slate-700"
                                                )}
                                            />
                                            {item.opening_rate !== '' && Number(item.opening_rate) < 0 && (
                                                <p className="text-red-500 text-[10px] mt-0.5">Cannot be negative</p>
                                            )}
                                        </td>
                                        <td className="px-2 py-2 align-top text-center">
                                            <div className="flex justify-center gap-1">
                                                <Button
                                                    type="button"
                                                    variant='ghost'
                                                    size='sm'
                                                    onClick={() => handleRemoveItem(item.id)}
                                                    disabled={items.length === 1}
                                                    className='text-red-500 hover:text-red-700 dark:hover:text-red-400 disabled:opacity-30'
                                                >
                                                    <Trash2 className='h-4 w-4' />
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant='ghost'
                                                    size='sm'
                                                    onClick={() => setItems([...items, { id: Date.now(), article: '', product_name: '', description: '', uom: '', opening_stock: '', opening_rate: '', current_stock: '' }])}
                                                    className='dark:text-slate-400'
                                                >
                                                    <Plus className='h-4 w-4' />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className='flex justify-center gap-4 pt-4'>
                        <Button type="button" variant="outline" onClick={() => navigate('/config/store-master')} disabled={loading}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>{loading ? (id ? 'Updating...' : 'Saving...') : (id ? 'Update' : 'Save')}</Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
