import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, Loader2, Save, Building, Users, Landmark, ArrowLeft } from 'lucide-react';
import { useNavigate, useParams, NavLink } from 'react-router-dom';
import { toast } from 'sonner';
import { useStore, Account, AccountContact, AccountBank } from '@/store/useStore';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Country, State, City } from 'country-state-city';
import { motion } from 'motion/react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dropdownService } from '@/services/dropdownService';
import { companyMasterService } from '@/services/config/companyMasterService';
import AccountAttachmentsPanel from './AccountAttachmentsPanel';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle
} from '@/components/ui/card';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator
} from '@/components/ui/breadcrumb';
import { Label } from '@/components/ui/label';

export default function AccountFormPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = !!id;
    const { primaryColor } = useStore();
    const queryClient = useQueryClient();

    const { data: accountData, isLoading: isAccountLoading } = useQuery({
        queryKey: ['account', id],
        queryFn: async () => {
            if (!id) return null;
            const response = await companyMasterService.getCompanyById(id);
            return response?.data || response;
        },
        enabled: isEdit
    });

    const { data: salesPersonsData, isLoading: isSalesPersonsLoading } = useQuery({
        queryKey: ['salesPersons'],
        queryFn: dropdownService.getSalesPersons
    });

    const salesPersonOptions = React.useMemo(() => {
        const spData = Array.isArray(salesPersonsData) ? salesPersonsData : salesPersonsData?.data || [];
        return spData.map((item: any) => ({
            label: item.display_name || item.username || item.name || item.first_name || item.contact_person_name || String(item.id),
            value: String(item.id)
        }));
    }, [salesPersonsData]);

    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [formData, setFormData] = useState<Partial<Account>>({
        com_code: '',
        com_name: '',
        com_displayname: '',
        cust_supp: '0',
        com_ustid: '',
        tax_no: '',
        com_credit_days: '',
        com_sales_person: '1',
        com_no_tax: '',
        com_street: '',
        com_state: '',
        com_country: '',
        com_city: '',
        com_zip: '',
        com_email: '',
        com_fax: '',
        com_phone: '',
        com_mobile: '',
        com_remarks: ''
    });

    const [contacts, setContacts] = useState<AccountContact[]>([]);
    const [banks, setBanks] = useState<AccountBank[]>([]);
    const [bankErrors, setBankErrors] = useState<Record<number, Record<string, string[]>>>({});
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (isEdit && id) {
            if (accountData) {
                setFormData({
                    ...accountData
                });
                setContacts(accountData.contacts || []);
                setBanks(accountData.banks || []);
                if (!accountData.contacts || accountData.contacts.length === 0) handleAddContact();
                if (!accountData.banks || accountData.banks.length === 0) handleAddBank();
            }
        } else {
            handleAddContact();
            handleAddBank();
        }
    }, [isEdit, id, accountData]);

    const handleAddContact = () => {
        setContacts([...contacts, {
            id: Date.now() + Math.random(),
            isNew: true,
            title: 'mr',
            first_name: '',
            last_name: '',
            job_title: '',
            phone: '',
            fax: '',
            mobile: '',
            email: '',
            remarks: ''
        }]);
    };

    const handleRemoveContact = (index: number) => {
        const newContacts = [...contacts];
        newContacts.splice(index, 1);
        setContacts(newContacts);
    };

    const handleContactChange = (index: number, field: string, value: string) => {
        const newContacts = [...contacts];
        newContacts[index] = { ...newContacts[index], [field]: value };
        setContacts(newContacts);
    };

    const handleAddBank = () => {
        setBanks([...banks, {
            id: Date.now() + Math.random(),
            isNew: true,
            b_name: '',
            address: '',
            b_account_no: '',
            swift: '',
            blz: '',
            bic: '',
            iban: ''
        }]);
    };

    const handleRemoveBank = (index: number) => {
        const newBanks = [...banks];
        newBanks.splice(index, 1);
        setBanks(newBanks);
    };

    const handleBankChange = (index: number, field: string, value: string) => {
        const newBanks = [...banks];
        newBanks[index] = { ...newBanks[index], [field]: value };
        setBanks(newBanks);
    };

    const createMutation = useMutation({
        mutationFn: (data: any) => companyMasterService.createCompany(data),
        onSuccess: () => {
            toast.success(`Account created successfully!`);
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            navigate('/marketing/accounts');
        },
        onError: (error) => {
            console.error(error);
            toast.error('Failed to create account');
            setIsSaving(false);
        }
    });

    const updateMutation = useMutation({
        mutationFn: (data: any) => companyMasterService.updateCompany(data),
        onSuccess: () => {
            toast.success(`Account updated successfully!`);
            queryClient.invalidateQueries({ queryKey: ['accounts'] });
            queryClient.invalidateQueries({ queryKey: ['account', id] });
            navigate('/marketing/accounts');
        },
        onError: (error) => {
            console.error(error);
            toast.error('Failed to update account');
            setIsSaving(false);
        }
    });

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();

        const newErrors: Record<string, string> = {};

        if (!formData.com_name) newErrors.com_name = 'Company Name is required';
        if (!formData.com_displayname) newErrors.com_displayname = 'Display Name is required';
        if (!formData.com_street) newErrors.com_street = 'Address is required';
        if (!formData.com_country) newErrors.com_country = 'Country is required';

        if (formData.com_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.com_email)) {
            newErrors.com_email = 'Please enter a valid email address';
        }

        setFormErrors(newErrors);

        if (Object.keys(newErrors).length > 0) {
            toast.error('Please fix the errors before submitting');
            return;
        }

        setIsSaving(true);
        setBankErrors({});

        const validContacts = contacts.filter(c => c.first_name);
        const validBanks = banks.filter(b => b.b_name || b.address || b.b_account_no);

        const payload = {
            ...formData,
            contacts: validContacts,
            banks: validBanks
        };

        if (isEdit && id) {
            updateMutation.mutate({ ...payload, id });
        } else {
            createMutation.mutate(payload);
        }
    };

    const countries = Country.getAllCountries().map(country => ({
        label: country.name,
        value: country.isoCode
    }));

    const states = formData.com_country ? State.getStatesOfCountry(formData.com_country).map(state => ({
        label: state.name,
        value: state.isoCode
    })) : [];

    const cities = (formData.com_country && formData.com_state) ? City.getCitiesOfState(formData.com_country, formData.com_state).map(city => ({
        label: city.name,
        value: city.name
    })) : [];

    if (isLoading) {
        return <div className="p-6 flex justify-center items-center h-screen"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[1400px] mx-auto space-y-6 pb-14 text-left p-2"
        >
            <div className="flex flex-col gap-4 mb-2 md:flex-row md:items-center md:justify-between">
                <div className="space-y-1">
                    <Breadcrumb>
                        <BreadcrumbList>
                            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/">Indra</NavLink>} /></BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/marketing">Marketing</NavLink>} /></BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem><BreadcrumbLink render={<NavLink to="/marketing/accounts">Accounts</NavLink>} /></BreadcrumbItem>
                            <BreadcrumbSeparator />
                            <BreadcrumbItem><BreadcrumbPage>{isEdit ? 'Edit' : 'Create'}</BreadcrumbPage></BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{isEdit ? 'Edit Account' : 'Create Account'}</h1>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => navigate('/marketing/accounts')}
                        className="gap-2 h-9 border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-sm px-4 shadow-sm"
                    >
                        <ArrowLeft className="h-4 w-4" /> Back to Accounts
                    </Button>
                    <Button
                        type="button"
                        onClick={() => handleSubmit()}
                        disabled={isSaving}
                        className="gap-2 h-9 text-white text-sm px-5 shadow-sm"
                        style={{ backgroundColor: primaryColor }}
                    >
                        {isSaving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Save className="h-4 w-4" />
                        )}
                        Save Account
                    </Button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <Card className="border-slate-200 shadow-sm rounded-lg bg-white dark:bg-slate-950 dark:border-slate-800">
                    <CardHeader className="py-3.5 border-b border-slate-100 px-6 bg-slate-50/50 dark:bg-slate-900 dark:border-slate-800">
                        <CardTitle className="text-[15px] font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                            <Building className="h-5 w-5" style={{ color: primaryColor }} />
                            Company & Address Details
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6 pt-5 space-y-6">
                        {/* Company Info */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Company Code <span className="text-red-500">*</span></Label>
                                <Input placeholder="Enter Company Code" value={formData.com_code} onChange={e => setFormData({ ...formData, com_code: e.target.value })} className="h-9 bg-slate-50 border-slate-200 shadow-none text-sm dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Company Name <span className="text-red-500">*</span></Label>
                                <Input placeholder="Enter Company Name" value={formData.com_name || ''} onChange={e => setFormData({ ...formData, com_name: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                                {formErrors.com_name && <p className="text-[11px] text-red-500 mt-1">{formErrors.com_name}</p>}
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Display Name <span className="text-red-500">*</span></Label>
                                <Input placeholder="Enter Display Name" value={formData.com_displayname || ''} onChange={e => setFormData({ ...formData, com_displayname: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                                {formErrors.com_displayname && <p className="text-[11px] text-red-500 mt-1">{formErrors.com_displayname}</p>}
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Company Type</Label>
                                <CustomSearchSelect
                                    options={[{ label: 'Customer', value: '0' }, { label: 'Supplier', value: '1' }, { label: 'Both', value: '2' }]}
                                    value={formData.cust_supp}
                                    onChange={v => setFormData({ ...formData, cust_supp: v })}
                                    placeholder="Select Company Type"
                                />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                                    UstId <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(VAT Identification Number / GST)</span>
                                </Label>
                                <Input placeholder="Enter UstId (e.g., VAT ID or GSTIN)" value={formData.com_ustid || ''} onChange={e => setFormData({ ...formData, com_ustid: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Tax No</Label>
                                <Input placeholder="Enter Tax No" value={formData.tax_no || ''} onChange={e => setFormData({ ...formData, tax_no: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Credit Days</Label>
                                <Input placeholder="Enter Credit Days" type="number" value={formData.com_credit_days || ''} onChange={e => setFormData({ ...formData, com_credit_days: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Sales Person</Label>
                                <CustomSearchSelect
                                    options={salesPersonOptions}
                                    value={formData.com_sales_person}
                                    onChange={v => setFormData({ ...formData, com_sales_person: v })}
                                    placeholder={isSalesPersonsLoading ? "Loading..." : "Select Sales Person"}
                                />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">No Tax</Label>
                                <Input placeholder="Enter No Tax" value={formData.com_no_tax || ''} onChange={e => setFormData({ ...formData, com_no_tax: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                        </div>

                        <hr className="border-slate-200 shadow-sm rounded-lg bg-white dark:bg-slate-950 dark:border-slate-800" />

                        {/* Address & Contact Info */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                            <div className="md:col-span-2 lg:col-span-3 space-y-2">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Address <span className="text-red-500">*</span></Label>
                                <Input placeholder="Enter Address" value={formData.com_street || ''} onChange={e => setFormData({ ...formData, com_street: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                                {formErrors.com_street && <p className="text-[11px] text-red-500 mt-1">{formErrors.com_street}</p>}
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Country <span className="text-red-500">*</span></Label>
                                <CustomSearchSelect
                                    options={countries}
                                    value={formData.com_country}
                                    onChange={v => setFormData({ ...formData, com_country: v, com_state: '', com_city: '' })}
                                    placeholder="Select Country"
                                />
                                {formErrors.com_country && <p className="text-[11px] text-red-500 mt-1">{formErrors.com_country}</p>}
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">State</Label>
                                <CustomSearchSelect
                                    options={states}
                                    value={formData.com_state}
                                    onChange={v => setFormData({ ...formData, com_state: v, com_city: '' })}
                                    placeholder="Select State"
                                />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">City</Label>
                                <CustomSearchSelect
                                    options={cities}
                                    value={formData.com_city}
                                    onChange={v => setFormData({ ...formData, com_city: v })}
                                    placeholder="Select City"
                                />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Zip</Label>
                                <Input placeholder="Enter Zip Code" value={formData.com_zip || ''} onChange={e => setFormData({ ...formData, com_zip: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Email</Label>
                                <Input placeholder="Enter Email" value={formData.com_email || ''} onChange={e => setFormData({ ...formData, com_email: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                                {formErrors.com_email && <p className="text-[11px] text-red-500 mt-1">{formErrors.com_email}</p>}
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Phone</Label>
                                <Input placeholder="Enter Phone" value={formData.com_phone || ''} onChange={e => setFormData({ ...formData, com_phone: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Mobile</Label>
                                <Input placeholder="Enter Mobile" value={formData.com_mobile || ''} onChange={e => setFormData({ ...formData, com_mobile: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Fax</Label>
                                <Input placeholder="Enter Fax" value={formData.com_fax || ''} onChange={e => setFormData({ ...formData, com_fax: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                            <div className="lg:col-span-3 space-y-1.5 text-left">
                                <Label className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">Remarks</Label>
                                <Input placeholder="Enter Remarks" value={formData.com_remarks || ''} onChange={e => setFormData({ ...formData, com_remarks: e.target.value })} className="h-9 bg-white border-slate-200 shadow-none text-sm dark:bg-slate-950 dark:border-slate-800 dark:text-white" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-slate-200 dark:border-slate-800 overflow-hidden">
                    <CardHeader className="bg-[#609696] text-white py-3 flex flex-row items-center justify-between px-6">
                        <span className="flex items-center gap-2"><Users className="h-5 w-5" /> Contact Details</span>
                        <Button type="button" variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={handleAddContact}>
                            <Plus className="h-4 w-4" /> Add Contact
                        </Button>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 dark:bg-slate-800">
                                    <TableHead className="w-12 text-center dark:text-slate-300">Sl.</TableHead>
                                    <TableHead className="dark:text-slate-300">Title</TableHead>
                                    <TableHead className="dark:text-slate-300">First Name *</TableHead>
                                    <TableHead className="dark:text-slate-300">Last Name</TableHead>
                                    <TableHead className="dark:text-slate-300">Job Title</TableHead>
                                    <TableHead className="dark:text-slate-300">Phone</TableHead>
                                    <TableHead className="dark:text-slate-300">Fax</TableHead>
                                    <TableHead className="dark:text-slate-300">Mobile</TableHead>
                                    <TableHead className="dark:text-slate-300">Email</TableHead>
                                    <TableHead className="dark:text-slate-300">Remarks</TableHead>
                                    <TableHead className="w-12 dark:text-slate-300"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {contacts.map((contact, index) => (
                                    <TableRow key={contact.id || index} className="dark:border-slate-800">
                                        <TableCell className="text-center font-medium text-slate-400">{index + 1}</TableCell>
                                        <TableCell>
                                            <CustomSearchSelect
                                                options={[{ label: 'Mr.', value: 'mr' }, { label: 'Ms.', value: 'ms' }, { label: 'Mrs.', value: 'mrs' }]}
                                                value={contact.title}
                                                onChange={v => handleContactChange(index, 'title', v)}
                                                placeholder="Title"
                                            />
                                        </TableCell>
                                        <TableCell><Input placeholder="First Name" value={contact.first_name || ''} onChange={e => handleContactChange(index, 'first_name', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Last Name" value={contact.last_name || ''} onChange={e => handleContactChange(index, 'last_name', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Job Title" value={contact.job_title || ''} onChange={e => handleContactChange(index, 'job_title', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Phone" value={contact.phone || ''} onChange={e => handleContactChange(index, 'phone', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Fax" value={contact.fax || ''} onChange={e => handleContactChange(index, 'fax', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Mobile" value={contact.mobile || ''} onChange={e => handleContactChange(index, 'mobile', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="Email" value={contact.email || ''} onChange={e => handleContactChange(index, 'email', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[150px]" /></TableCell>
                                        <TableCell><Input placeholder="Remarks" value={contact.remarks || ''} onChange={e => handleContactChange(index, 'remarks', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell>
                                            <Button variant="ghost" size="icon" type="button" onClick={() => handleRemoveContact(index)} disabled={contacts.length === 1} className="text-slate-300 hover:text-rose-600">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                <Card className="border-slate-200 dark:border-slate-800 overflow-hidden">
                    <CardHeader className="bg-[#609696] text-white py-3 flex flex-row items-center justify-between px-6">
                        <span className="flex items-center gap-2"><Landmark className="h-5 w-5" /> Bank Details</span>
                        <Button type="button" variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={handleAddBank}>
                            <Plus className="h-4 w-4" /> Add Bank
                        </Button>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 dark:bg-slate-800">
                                    <TableHead className="w-12 text-center dark:text-slate-300">Sl.</TableHead>
                                    <TableHead className="dark:text-slate-300">Bank Name</TableHead>
                                    <TableHead className="dark:text-slate-300">Bank Address</TableHead>
                                    <TableHead className="dark:text-slate-300">Bank AccountNo</TableHead>
                                    <TableHead className="dark:text-slate-300">Swift</TableHead>
                                    <TableHead className="dark:text-slate-300">BLZ</TableHead>
                                    <TableHead className="dark:text-slate-300">BIC</TableHead>
                                    <TableHead className="dark:text-slate-300">IBAN</TableHead>
                                    <TableHead className="w-12 dark:text-slate-300"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {banks.map((bank, index) => (
                                    <TableRow key={bank.id || index} className="dark:border-slate-800">
                                        <TableCell className="text-center font-medium text-slate-400">{index + 1}</TableCell>
                                        <TableCell>
                                            <Input placeholder="Bank Name" value={bank.b_name || ''} onChange={e => handleBankChange(index, 'b_name', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[150px]" />
                                            {bankErrors[index]?.b_name && <p className="text-red-500 text-[10px] mt-1">{bankErrors[index].b_name[0]}</p>}
                                        </TableCell>
                                        <TableCell>
                                            <Input placeholder="Address" value={bank.address || ''} onChange={e => handleBankChange(index, 'address', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[200px]" />
                                            {bankErrors[index]?.address && <p className="text-red-500 text-[10px] mt-1">{bankErrors[index].address[0]}</p>}
                                        </TableCell>
                                        <TableCell>
                                            <Input placeholder="Account No" value={bank.b_account_no || ''} onChange={e => handleBankChange(index, 'b_account_no', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[150px]" />
                                            {bankErrors[index]?.b_account_no && <p className="text-red-500 text-[10px] mt-1">{bankErrors[index].b_account_no[0]}</p>}
                                        </TableCell>
                                        <TableCell><Input placeholder="Swift" value={bank.swift || ''} onChange={e => handleBankChange(index, 'swift', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="BLZ" value={bank.blz || ''} onChange={e => handleBankChange(index, 'blz', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="BIC" value={bank.bic || ''} onChange={e => handleBankChange(index, 'bic', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[120px]" /></TableCell>
                                        <TableCell><Input placeholder="IBAN" value={bank.iban || ''} onChange={e => handleBankChange(index, 'iban', e.target.value)} className="h-9 dark:bg-slate-800 dark:border-slate-700 dark:text-white min-w-[150px]" /></TableCell>
                                        <TableCell>
                                            <Button variant="ghost" size="icon" type="button" onClick={() => handleRemoveBank(index)} disabled={banks.length === 1} className="text-slate-300 hover:text-rose-600">
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {isEdit && id && (
                    <div className="pt-2">
                        <AccountAttachmentsPanel accountId={id} />
                    </div>
                )}
            </form>
        </motion.div>
    );
}
