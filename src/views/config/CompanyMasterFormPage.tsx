import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { ChevronLeft, Plus, Trash2, Loader2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { companyMasterService } from '@/services/config/companyMasterService';
import { CustomSearchSelect } from '@/components/ui/CustomSearchSelect';
import { Country, State, City } from 'country-state-city';
import { useQuery } from '@tanstack/react-query';
import { userService } from '@/services/admin/userService';

export default function CompanyMasterFormPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const isEdit = !!id;

    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [formData, setFormData] = useState<any>({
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

    const [contacts, setContacts] = useState<any[]>([]);
    const [banks, setBanks] = useState<any[]>([]);
    const [bankErrors, setBankErrors] = useState<Record<number, Record<string, string[]>>>({});

    const { data: usersData } = useQuery({
        queryKey: ['usersLookup'],
        queryFn: () => userService.getUsers(1, '', 'All', 1000),
    });

    const salesPersons = useMemo(() => {
        const res = usersData?.results || [];
        const arr = Array.isArray(res) ? res : [];
        return arr.map((u: any) => ({
            label: u.display_name || u.username || u.first_name || `User #${u.id}`,
            value: String(u.id)
        }));
    }, [usersData]);

    useEffect(() => {
        if (isEdit && id) {
            fetchData();
        } else {
            handleAddContact();
            handleAddBank();
        }
    }, [isEdit, id]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const res = await companyMasterService.getCompanyById(id as string);
            const data = res.data;
            if (data) {
                const company = Array.isArray(data) ? data[0] : data;
                if (company) {
                    setFormData({
                        com_code: company.com_code || '',
                        com_name: company.com_name || '',
                        com_displayname: company.com_displayname || '',
                        cust_supp: company.cust_supp?.toString() || '0',
                        com_ustid: company.com_ustid || '',
                        tax_no: company.tax_no || '',
                        com_credit_days: company.com_credit_days || '',
                        com_sales_person: company.com_sales_person?.toString() || '1',
                        com_no_tax: company.com_no_tax || '',
                        com_street: company.com_street || '',
                        com_state: company.com_state || '',
                        com_country: company.com_country?.toString() || '',
                        com_city: company.com_city || '',
                        com_zip: company.com_zip || '',
                        com_email: company.com_email || '',
                        com_fax: company.com_fax || '',
                        com_phone: company.com_phone || '',
                        com_mobile: company.com_mobile || '',
                        com_remarks: company.com_remarks || ''
                    });
                }
            }

            const contactsRes = await companyMasterService.getAllContacts();
            const allContacts = Array.isArray(contactsRes.data) ? contactsRes.data : contactsRes.data?.results || [];
            const companyContacts = allContacts.filter((c: any) => c.com === Number(id));
            setContacts(companyContacts);
            if (companyContacts.length === 0) handleAddContact();

            const banksRes = await companyMasterService.getAllBanks();
            const allBanks = Array.isArray(banksRes.data) ? banksRes.data : banksRes.data?.results || [];
            const companyBanks = allBanks.filter((b: any) => b.com === Number(id));
            setBanks(companyBanks);
            if (companyBanks.length === 0) handleAddBank();

        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch company details");
        } finally {
            setIsLoading(false);
        }
    };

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

    const handleRemoveContact = async (index: number) => {
        const contact = contacts[index];
        if (!contact.isNew && contact.id) {
            try {
                await companyMasterService.deleteContact(contact.id);
            } catch (error) {
                console.error("Failed to delete contact", error);
            }
        }
        const newContacts = [...contacts];
        newContacts.splice(index, 1);
        setContacts(newContacts);
    };

    const handleContactChange = (index: number, field: string, value: string) => {
        const newContacts = [...contacts];
        newContacts[index][field] = value;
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

    const handleRemoveBank = async (index: number) => {
        const bank = banks[index];
        if (!bank.isNew && bank.id) {
            try {
                await companyMasterService.deleteBank(bank.id);
            } catch (error) {
                console.error("Failed to delete bank", error);
            }
        }
        const newBanks = [...banks];
        newBanks.splice(index, 1);
        setBanks(newBanks);
    };

    const handleBankChange = (index: number, field: string, value: string) => {
        const newBanks = [...banks];
        newBanks[index][field] = value;
        setBanks(newBanks);
    };

    const handleSubmit = async () => {
        if ((isEdit && !formData.com_code) || !formData.com_name || !formData.com_displayname || !formData.com_ustid || !formData.tax_no || !formData.com_credit_days || !formData.com_street || !formData.com_state || !formData.com_country || !formData.com_city || !formData.com_zip || !formData.com_email) {
            toast.error("Please fill all required fields");
            return;
        }

        if (formData.com_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.com_email)) {
            toast.error("Please enter a valid email address");
            return;
        }

        setIsSaving(true);
        setBankErrors({});
        try {
            const payload = {
                ...formData,
                cust_supp: formData.cust_supp ? Number(formData.cust_supp) : null,
                com_credit_days: formData.com_credit_days ? Number(formData.com_credit_days) : null,
                com_sales_person: formData.com_sales_person ? Number(formData.com_sales_person) : null,
                // com_country: formData.com_country || null,
                created_date: new Date().toISOString(),
                deleted: false
            };

            let companyId = id;

            if (isEdit) {
                await companyMasterService.updateCompany({ id, ...payload });
                toast.success("Company updated successfully");
            } else {
                const res = await companyMasterService.createCompany(payload);
                companyId = res.data?.id;
                toast.success("Company created successfully");
            }

            if (!companyId) throw new Error("Could not retrieve Company ID");

            // Save Contacts
            for (const contact of contacts) {
                if (!contact.first_name) continue; // Skip empty
                const contactPayload = { ...contact, com: companyId };
                if (contact.isNew) {
                    delete contactPayload.id;
                    delete contactPayload.isNew;
                    await companyMasterService.createContact(contactPayload);
                } else {
                    await companyMasterService.updateContact(contactPayload);
                }
            }

            // Save Banks
            for (let i = 0; i < banks.length; i++) {
                const bank = banks[i];
                if (!bank.b_name && !bank.address && !bank.b_account_no) continue; // Skip empty
                const bankPayload = { ...bank, com: companyId };
                try {
                    if (bank.isNew) {
                        delete bankPayload.id;
                        delete bankPayload.isNew;
                        await companyMasterService.createBank(bankPayload);
                    } else {
                        await companyMasterService.updateBank(bankPayload);
                    }
                } catch (error: any) {
                    const backendErrors = error.response?.data?.errors;
                    if (backendErrors && Array.isArray(backendErrors) && backendErrors.length > 0) {
                        setBankErrors(prev => ({ ...prev, [i]: backendErrors[0] }));
                    } else if (backendErrors) {
                        setBankErrors(prev => ({ ...prev, [i]: backendErrors }));
                    }
                    throw error;
                }
            }

            navigate('/config/company-master');
        } catch (error: any) {
            console.error(error);
            toast.error(error.response?.data?.message || "Operation failed");
        } finally {
            setIsSaving(false);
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
        <div className="p-6 space-y-4 dark:bg-slate-950 min-h-screen">
            <div className='flex justify-between items-center'>
                <h1 className="text-2xl font-bold text-slate-700 dark:text-white">{isEdit ? 'Edit' : 'Create'} Company Master</h1>
                <Link to="/config/company-master" className={cn(buttonVariants({ variant: 'outline' }), 'bg-red-500 text-white')}>
                    <ChevronLeft className='mr-2 h-4 w-4' />Back
                </Link>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 p-6 space-y-4">
                <h2 className='text-lg font-bold dark:text-white'>Company Info</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Company Code <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Company Code" value={formData.com_code} onChange={e => setFormData({ ...formData, com_code: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" disabled />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Company Name <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Company Name" value={formData.com_name} onChange={e => setFormData({ ...formData, com_name: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Display Name <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Display Name" value={formData.com_displayname} onChange={e => setFormData({ ...formData, com_displayname: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Company Type</label>
                        <CustomSearchSelect
                            options={[{ label: 'Customer', value: '0' }, { label: 'Supplier', value: '1' }, { label: 'Both', value: '2' }]}
                            value={formData.cust_supp}
                            onChange={v => setFormData({ ...formData, cust_supp: v })}
                            placeholder="Select Company Type"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">
                            UstId <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(VAT Identification Number / GST)</span> <span className="text-red-500">*</span>
                        </label>
                        <Input placeholder="Enter UstId (e.g., VAT ID or GSTIN)" value={formData.com_ustid} onChange={e => setFormData({ ...formData, com_ustid: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Tax No <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Tax No" value={formData.tax_no} onChange={e => setFormData({ ...formData, tax_no: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Credit Days <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Credit Days" type="number" value={formData.com_credit_days} onChange={e => setFormData({ ...formData, com_credit_days: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Sales Person</label>
                        <CustomSearchSelect
                            options={salesPersons}
                            value={formData.com_sales_person}
                            onChange={v => setFormData({ ...formData, com_sales_person: v })}
                            placeholder="Select Sales Person"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">No Tax</label>
                        <Input placeholder="Enter No Tax" value={formData.com_no_tax} onChange={e => setFormData({ ...formData, com_no_tax: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                </div>

                <h2 className='text-lg font-bold dark:text-white'>Address Info</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Address <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Address" value={formData.com_street} onChange={e => setFormData({ ...formData, com_street: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Country <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                            options={countries}
                            value={formData.com_country}
                            onChange={v => setFormData({ ...formData, com_country: v, com_state: '', com_city: '' })}
                            placeholder="Select Country"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">State <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                            options={states}
                            value={formData.com_state}
                            onChange={v => setFormData({ ...formData, com_state: v, com_city: '' })}
                            placeholder="Select State"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">City <span className="text-red-500">*</span></label>
                        <CustomSearchSelect
                            options={cities}
                            value={formData.com_city}
                            onChange={v => setFormData({ ...formData, com_city: v })}
                            placeholder="Select City"
                        />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Zip <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Zip Code" value={formData.com_zip} onChange={e => setFormData({ ...formData, com_zip: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                </div>

                <h2 className='text-lg font-bold dark:text-white'>Contact Info</h2>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Email <span className="text-red-500">*</span></label>
                        <Input placeholder="Enter Email" value={formData.com_email} onChange={e => setFormData({ ...formData, com_email: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Fax</label>
                        <Input placeholder="Enter Fax" value={formData.com_fax} onChange={e => setFormData({ ...formData, com_fax: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Phone</label>
                        <Input placeholder="Enter Phone" value={formData.com_phone} onChange={e => setFormData({ ...formData, com_phone: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Mobile</label>
                        <Input placeholder="Enter Mobile" value={formData.com_mobile} onChange={e => setFormData({ ...formData, com_mobile: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                    <div className="col-span-2 space-y-1">
                        <label className="text-sm font-semibold dark:text-slate-300">Remarks</label>
                        <Input placeholder="Enter Remarks" value={formData.com_remarks} onChange={e => setFormData({ ...formData, com_remarks: e.target.value })} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white" />
                    </div>
                </div>

                <h2 className='text-lg font-bold dark:text-white'>Contact Details</h2>
                <Table className='border dark:border-slate-800'>
                    <TableHeader className='bg-slate-100 dark:bg-slate-800'>
                        <TableRow className='dark:border-slate-800'>
                            <TableHead className='dark:text-slate-300'>Title</TableHead>
                            <TableHead className='dark:text-slate-300'>First Name <span className="text-red-500">*</span></TableHead>
                            <TableHead className='dark:text-slate-300'>Last Name</TableHead>
                            <TableHead className='dark:text-slate-300'>Job Title</TableHead>
                            <TableHead className='dark:text-slate-300'>Phone</TableHead>
                            <TableHead className='dark:text-slate-300'>Fax</TableHead>
                            <TableHead className='dark:text-slate-300'>Mobile</TableHead>
                            <TableHead className='dark:text-slate-300'>Email</TableHead>
                            <TableHead className='dark:text-slate-300'>Remarks</TableHead>
                            <TableHead className='dark:text-slate-300 text-center'>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {contacts.map((contact, index) => (
                            <TableRow key={contact.id} className='dark:border-slate-800'>
                                <TableCell>
                                    <CustomSearchSelect
                                        options={[{ label: 'Mr.', value: 'mr' }, { label: 'Ms.', value: 'ms' }, { label: 'Mrs.', value: 'mrs' }]}
                                        value={contact.title}
                                        onChange={v => handleContactChange(index, 'title', v)}
                                        placeholder="Title"
                                    />
                                </TableCell>
                                <TableCell><Input placeholder="First Name" value={contact.first_name} onChange={e => handleContactChange(index, 'first_name', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Last Name" value={contact.last_name} onChange={e => handleContactChange(index, 'last_name', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Job Title" value={contact.job_title} onChange={e => handleContactChange(index, 'job_title', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Phone" value={contact.phone} onChange={e => handleContactChange(index, 'phone', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Fax" value={contact.fax} onChange={e => handleContactChange(index, 'fax', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Mobile" value={contact.mobile} onChange={e => handleContactChange(index, 'mobile', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Email" value={contact.email} onChange={e => handleContactChange(index, 'email', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell><Input placeholder="Remarks" value={contact.remarks} onChange={e => handleContactChange(index, 'remarks', e.target.value)} className="dark:bg-slate-800 dark:border-slate-700 dark:text-white w-32" /></TableCell>
                                <TableCell className='flex gap-3 justify-center items-center mt-2'>
                                    {index === contacts.length - 1 && (
                                        <Plus onClick={handleAddContact} className='h-5 w-5 text-blue-600 dark:text-blue-400 cursor-pointer hover:opacity-80' />
                                    )}
                                    {(contacts.length > 1 || contact.first_name) && (
                                        <Trash2 onClick={() => handleRemoveContact(index)} className='h-5 w-5 text-red-600 dark:text-red-400 cursor-pointer hover:opacity-80' />
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                <div className="flex justify-between items-center pt-2">
                    <h2 className='text-lg font-bold dark:text-white'>Bank Details</h2>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddBank}
                        className="text-xs h-8 flex items-center gap-1 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                        <Plus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Add Bank
                    </Button>
                </div>
                <Table className='border dark:border-slate-800 table-fixed w-full'>
                    <TableHeader className='bg-slate-100 dark:bg-slate-800'>
                        <TableRow className='dark:border-slate-800'>
                            <TableHead className='w-[18%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>Bank Name</TableHead>
                            <TableHead className='w-[20%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>Bank Address</TableHead>
                            <TableHead className='w-[16%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>Bank AccountNo</TableHead>
                            <TableHead className='w-[10%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>Swift</TableHead>
                            <TableHead className='w-[9%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>BLZ</TableHead>
                            <TableHead className='w-[9%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>BIC</TableHead>
                            <TableHead className='w-[13%] text-xs font-semibold px-2 py-2 dark:text-slate-300'>IBAN</TableHead>
                            <TableHead className='w-[5%] min-w-[48px] text-xs font-semibold px-1 py-2 dark:text-slate-300 text-center'>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {banks.map((bank, index) => (
                            <TableRow key={bank.id} className='dark:border-slate-800'>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="Bank Name"
                                        value={bank.b_name}
                                        onChange={e => handleBankChange(index, 'b_name', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                    {bankErrors[index]?.b_name && <p className="text-red-500 text-[10px] mt-0.5 truncate">{bankErrors[index].b_name[0]}</p>}
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="Address"
                                        value={bank.address}
                                        onChange={e => handleBankChange(index, 'address', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                    {bankErrors[index]?.address && <p className="text-red-500 text-[10px] mt-0.5 truncate">{bankErrors[index].address[0]}</p>}
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="Account No"
                                        value={bank.b_account_no}
                                        onChange={e => handleBankChange(index, 'b_account_no', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                    {bankErrors[index]?.b_account_no && <p className="text-red-500 text-[10px] mt-0.5 truncate">{bankErrors[index].b_account_no[0]}</p>}
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="Swift"
                                        value={bank.swift}
                                        onChange={e => handleBankChange(index, 'swift', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="BLZ"
                                        value={bank.blz}
                                        onChange={e => handleBankChange(index, 'blz', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="BIC"
                                        value={bank.bic}
                                        onChange={e => handleBankChange(index, 'bic', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                </TableCell>
                                <TableCell className='p-1.5 align-middle'>
                                    <Input
                                        placeholder="IBAN"
                                        value={bank.iban}
                                        onChange={e => handleBankChange(index, 'iban', e.target.value)}
                                        className="w-full min-w-0 text-xs h-8.5 px-2 dark:bg-slate-800 dark:border-slate-700 dark:text-white"
                                    />
                                </TableCell>
                                <TableCell className='p-1.5 text-center align-middle'>
                                    <div className='flex items-center justify-center gap-1'>
                                        {index === banks.length - 1 && (
                                            <button
                                                type="button"
                                                onClick={handleAddBank}
                                                className="p-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50 rounded transition-colors"
                                                title="Add Bank"
                                            >
                                                <Plus className='h-4 w-4' />
                                            </button>
                                        )}
                                        {(banks.length > 1 || bank.b_name) && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveBank(index)}
                                                className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 rounded transition-colors"
                                                title="Remove Bank"
                                            >
                                                <Trash2 className='h-4 w-4' />
                                            </button>
                                        )}
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                <div className='flex justify-center gap-4'>
                    <Button variant="outline" onClick={() => navigate('/config/company-master')} type="button">
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={isSaving} className="min-w-32">
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        Save
                    </Button>
                </div>
            </div>
        </div>
    );
}
