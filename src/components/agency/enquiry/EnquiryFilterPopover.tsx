import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomMultiSearchSelect } from '@/components/ui/CustomMultiSearchSelect';
import { countActiveFilterValues } from '@/utils/agencyFilterUtils';
import { AgencyFilterTriggerContent, getFilterTriggerButtonClass } from '@/components/agency/AgencyFilterTriggerContent';
import { APPROVAL_STATUS_FILTER_OPTIONS } from '@/utils/approvalStatusUtils';

interface FilterField {
    label: string;
    value: string;
}

interface EnquiryFilterPopoverProps {
    fields: FilterField[];
    onApply: (filters: {
        filterField: string;
        dateFrom?: string;
        dateTo?: string;
        enquiryNo?: string;
        customerNames?: string[];
        contactName?: string;
        salesPersons?: string[];
        minQuantity?: string;
        maxQuantity?: string;
        status?: string;
    }) => void;
    onReset: () => void;
    initialFilters: {
        filterField?: string;
        dateFrom?: string;
        dateTo?: string;
        enquiryNo?: string;
        customerNames?: string[];
        contactName?: string;
        salesPersons?: string[];
        minQuantity?: string;
        maxQuantity?: string;
        status?: string;
    };
    primaryColor: string;
    customerOptions: { label: string; value: string }[];
    salesPersonOptions: { label: string; value: string }[];
}

export function EnquiryFilterPopover({
    fields,
    onApply,
    onReset,
    initialFilters,
    primaryColor,
    customerOptions,
    salesPersonOptions,
}: EnquiryFilterPopoverProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedField, setSelectedField] = useState(initialFilters.filterField || fields[0]?.value || 'enquiryDate');

    const [startDate, setStartDate] = useState(initialFilters.dateFrom || '');
    const [endDate, setEndDate] = useState(initialFilters.dateTo || '');
    const [enquiryNo, setEnquiryNo] = useState(initialFilters.enquiryNo || '');
    const [customerNames, setCustomerNames] = useState<string[]>(initialFilters.customerNames || []);
    const [contactName, setContactName] = useState(initialFilters.contactName || '');
    const [salesPersons, setSalesPersons] = useState<string[]>(initialFilters.salesPersons || []);
    const [minQuantity, setMinQuantity] = useState(initialFilters.minQuantity || '');
    const [maxQuantity, setMaxQuantity] = useState(initialFilters.maxQuantity || '');
    const [status, setStatus] = useState(initialFilters.status || '');

    // Reset or Sync states when opening/closing or initialFilters change
    useEffect(() => {
        if (isOpen) {
            setSelectedField(initialFilters.filterField || fields[0]?.value || 'enquiryDate');
            setStartDate(initialFilters.dateFrom || '');
            setEndDate(initialFilters.dateTo || '');
            setEnquiryNo(initialFilters.enquiryNo || '');
            setCustomerNames(initialFilters.customerNames || []);
            setContactName(initialFilters.contactName || '');
            setSalesPersons(initialFilters.salesPersons || []);
            setMinQuantity(initialFilters.minQuantity || '');
            setMaxQuantity(initialFilters.maxQuantity || '');
            setStatus(initialFilters.status || '');
        }
    }, [isOpen, initialFilters, fields]);

    const handleReset = () => {
        setSelectedField('enquiryDate');
        setStartDate('');
        setEndDate('');
        setEnquiryNo('');
        setCustomerNames([]);
        setContactName('');
        setSalesPersons([]);
        setMinQuantity('');
        setMaxQuantity('');
        setStatus('');
        onReset();
        setIsOpen(false);
    };

    const handleApply = () => {
        onApply({
            filterField: selectedField,
            dateFrom: startDate || undefined,
            dateTo: endDate || undefined,
            enquiryNo: enquiryNo || undefined,
            customerNames: customerNames.length > 0 ? customerNames : undefined,
            contactName: contactName || undefined,
            salesPersons: salesPersons.length > 0 ? salesPersons : undefined,
            minQuantity: minQuantity || undefined,
            maxQuantity: maxQuantity || undefined,
            status: status || undefined,
        });
        setIsOpen(false);
    };

    const activeFilterCount = countActiveFilterValues({
        dateRange: { startDate: initialFilters.dateFrom, endDate: initialFilters.dateTo },
        enquiryNo: initialFilters.enquiryNo,
        customerNames: initialFilters.customerNames,
        contactName: initialFilters.contactName,
        salesPersons: initialFilters.salesPersons,
        quantityRange: { min: initialFilters.minQuantity, max: initialFilters.maxQuantity },
        status: initialFilters.status,
    });

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger render={
                <button
                    type="button"
                    className={getFilterTriggerButtonClass(activeFilterCount)}
                >
                    <AgencyFilterTriggerContent activeCount={activeFilterCount} primaryColor={primaryColor} />
                </button>
            } />
            <PopoverContent className="w-80 p-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl rounded-xl animate-in fade-in zoom-in-95 duration-100" align="start">
                <div className="flex items-center justify-between border-b pb-2 mb-3 border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Advanced Filter</span>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                        onClick={handleReset}
                        title="Reset all values"
                    >
                        <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                </div>
                <div className="space-y-3">
                    <div className="flex flex-col gap-1 text-left">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Field</label>
                        <select
                            value={selectedField}
                            onChange={(e) => setSelectedField(e.target.value)}
                            className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                        >
                            {fields?.length > 0 ? (
                                fields?.map((f) => (
                                    <option key={f.value} value={f.value}>
                                        {f.label}
                                    </option>
                                ))
                            ) : (
                                <option value="" disabled>No fields available</option>
                            )}
                        </select>
                    </div>

                    {/* Conditional rendering based on selected field */}
                    {selectedField === 'enquiryDate' && (
                        <>
                            <div className="flex flex-col gap-1 text-left">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Start Date</label>
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                                />
                            </div>
                            <div className="flex flex-col gap-1 text-left">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">End Date</label>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                                />
                            </div>
                        </>
                    )}

                    {selectedField === 'enquiryNo' && (
                        <div className="flex flex-col gap-1 text-left">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Enquiry No.</label>
                            <Input
                                type="text"
                                placeholder="Enter enquiry number..."
                                value={enquiryNo}
                                onChange={(e) => setEnquiryNo(e.target.value)}
                                className="h-9 text-sm text-slate-700 dark:text-slate-200"
                            />
                        </div>
                    )}

                    {selectedField === 'customerName' && (
                        <div className="flex flex-col gap-1 text-left">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Customer Name</label>
                            <CustomMultiSearchSelect
                                options={customerOptions}
                                value={customerNames}
                                onChange={setCustomerNames}
                                placeholder="Select customers..."
                            />
                        </div>
                    )}

                    {selectedField === 'contactName' && (
                        <div className="flex flex-col gap-1 text-left">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Contact Name</label>
                            <Input
                                type="text"
                                placeholder="Enter contact name..."
                                value={contactName}
                                onChange={(e) => setContactName(e.target.value)}
                                className="h-9 text-sm text-slate-700 dark:text-slate-200"
                            />
                        </div>
                    )}

                    {selectedField === 'salesPerson' && (
                        <div className="flex flex-col gap-1 text-left">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Sales Person</label>
                            <CustomMultiSearchSelect
                                options={salesPersonOptions}
                                value={salesPersons}
                                onChange={setSalesPersons}
                                placeholder="Select sales reps..."
                            />
                        </div>
                    )}

                    {selectedField === 'totalQuantity' && (
                        <>
                            <div className="flex flex-col gap-1 text-left">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Min Quantity</label>
                                <Input
                                    type="number"
                                    placeholder="Min quantity"
                                    value={minQuantity}
                                    onChange={(e) => setMinQuantity(e.target.value)}
                                    className="h-9 text-sm text-slate-700 dark:text-slate-200"
                                />
                            </div>
                            <div className="flex flex-col gap-1 text-left">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Max Quantity</label>
                                <Input
                                    type="number"
                                    placeholder="Max quantity"
                                    value={maxQuantity}
                                    onChange={(e) => setMaxQuantity(e.target.value)}
                                    className="h-9 text-sm text-slate-700 dark:text-slate-200"
                                />
                            </div>
                        </>
                    )}

                    {(selectedField === 'status' || selectedField === 'approvalstatus') && (
                        <div className="flex flex-col gap-1 text-left">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Approval Status</label>
                            <select
                                value={status}
                                onChange={(e) => setStatus(e.target.value)}
                                className="h-9 px-2 border rounded bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-sm font-medium w-full focus:outline-none text-slate-700 dark:text-slate-200"
                            >
                                <option value="">All Statuses</option>
                                {APPROVAL_STATUS_FILTER_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 mt-2">
                        <Button
                            variant="ghost"
                            onClick={() => setIsOpen(false)}
                            className="h-9 text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleApply}
                            className="h-9 text-white font-bold rounded-lg text-xs uppercase tracking-wider cursor-pointer"
                            style={{ backgroundColor: primaryColor }}
                        >
                            Apply
                        </Button>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
